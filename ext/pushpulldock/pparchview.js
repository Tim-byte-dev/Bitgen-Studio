/* bitGen Studio — ext/pushpulldock/pparchview.js (2.620.0): THE ARCHITECTURE IN THE 3D VIEW (window.PPArchView) - the rooms'
 * walls / floors / ceilings, the doors and windows, roofs, stairs, floors, and the LIGHTS (each a real three.js light + its
 * fixture: a recessed downlight, a ceiling light, a pendant, a chandelier, a spot, a wall light, a floor / table lamp).
 *
 *   attach(V) -> A   (async: loads static/vendor/polygon-clipping.umd.min.js)   V = the PushPull view (ppview.js)
 *   A.rebuild()      from V.M.arch (pparch.js build) - called by V.rebuild() (V.after)
 *   A.pick(ev)       {tag: {ak, id, part, room}, point, n, dist} the architecture under the mouse (null: none)
 *   A.setSel(t) / A.setHover(t)   a blue / orange outline round {ak, id}
 *   A.setNight(on)   🌙 the sun + sky turned down: the lights light the rooms;  A.cut(on) the roofs + ceilings hidden (a look in)
 *   A.exportMeshes() [{color, pos, nrm, idx, alpha}] (ppglb.js) - the walls, fixtures ...;  A.exportLights() for glTF's lights
 *   A.box()          its extents (for ⤢) */
(function (root) {
  "use strict";
  const G = () => root.PPGeo, P = () => root.PPArch;
  let loading = null;
  function loadPC() {
    if (root.polygonClipping) return Promise.resolve();
    if (!loading) loading = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/static/vendor/polygon-clipping.umd.min.js"; s.onload = () => (root.polygonClipping ? ok() : no(new Error("polygon-clipping did not load"))); s.onerror = () => { loading = null; no(new Error("static/vendor/polygon-clipping.umd.min.js is missing")); }; document.head.appendChild(s); });
    return loading;
  }
  // lumens -> three.js candela, then a little lower: the view has no camera exposure, a 1-to-1 room is burnt white
  const CD = (lm) => (lm / (4 * Math.PI)) * 0.1;

  async function attach(V) {
    await loadPC();
    const T = V.T, scene = V.scene;
    const geo = new T.Group(); geo.name = "pp-arch"; scene.add(geo);           // the built geometry (rebuilt)
    const fix = new T.Group(); fix.name = "pp-fixtures"; scene.add(fix);       // the lights' fixtures + lights
    const selG = new T.Group(); scene.add(selG);
    const furn = new T.Group(); furn.name = "pp-furniture"; scene.add(furn);
    const camsG = new T.Group(); camsG.name = "pp-cameras"; scene.add(camsG); V.hideOnShot = (V.hideOnShot || []).concat([camsG]);   // 2.629.0: 📷 (never in a picture)   // 2.628.0: 🛋 the furniture (ppfurn.js - geometry cached there, never disposed here)
    const A = { V, isNight: false, cutaway: false, meshes: [], tags: [], built: null, sel: null, hover: null };
    V.archView = A;                                                    // 3.6.0: 📽 ppproject.js throws pictures on its meshes
    V.hideOnShot = (V.hideOnShot || []).concat([selG]);
    const mats = new Map();
    function clear2(g) { while (g.children.length) { const c = g.children.pop(); c.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); }); } }   // 2.650.0: tints share the pieces' geometry
    function clear(g) { while (g.children.length) { const c = g.children.pop(); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isLight && o.dispose) o.dispose(); }); } }
    function mat(col, alpha, emissive) {
      const sty = V.styleName, k = col + "|" + alpha + "|" + (emissive || "") + "|" + sty;
      if (mats.has(k)) return mats.get(k);
      const lk = root.PPFurn && sty !== "mono" ? root.PPFurn.look(T, col) : { color: root.PPFurn ? root.PPFurn.hex(col) : col, map: null };   // 2.629.0: a material
      const c = sty === "mono" && alpha >= 1 && !emissive ? "#f4f4f4" : lk.color;
      const m = new T.MeshStandardMaterial({ color: c, map: lk.map || null, roughness: alpha < 1 ? 0.05 : 0.85, metalness: 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
        transparent: alpha < 1 || sty === "xray", opacity: sty === "xray" ? Math.min(alpha, 0.4) : alpha, depthWrite: !(alpha < 1 || sty === "xray"),
        emissive: emissive ? new T.Color(emissive) : new T.Color(0), emissiveIntensity: emissive ? 1 : 0 });
      mats.set(k, m); return m;
    }
    /** a planar polygon (rings, normal) -> triangles facing n */
    function triPoly(pl) {
      const g = G(), n = pl.n, B = g.basis(n), o = pl.rings[0][0];
      const to = (r) => r.map((p) => { const q = g.to2(p, o, B); return new T.Vector2(q[0], q[1]); });
      let tr; try { tr = T.ShapeUtils.triangulateShape(to(pl.rings[0]), pl.rings.slice(1).map(to)); } catch (e) { tr = []; }
      const all = pl.rings.flat();
      return tr.map((t) => { const a = all[t[0]], b = all[t[1]], c = all[t[2]]; const nn = g.v3.cross(g.v3.sub(b, a), g.v3.sub(c, a)); return g.v3.dot(nn, n) >= 0 ? [a, b, c] : [a, c, b]; });
    }
    function rebuild() { rebuildAll(); if (V.reclip) V.reclip(); if (root.PPSection && root.PPSection.again) root.PPSection.again(V); }   // 3.570.0: the section cuts what is new as well
    function rebuildAll() {
      clear(geo); clear(fix); A.meshes = []; A.tags = [];
      if (root.PPFurn && root.PPFurn.setTex && V.M && V.M.arch) root.PPFurn.setTex(V.M.arch.tex);   // 2.651.0: the picture materials
      if (A.onBg) try { A.onBg(); } catch (e) { /* fine */ }              // 2.651.0: the background (ppmatpick.js)
      if (A.onRebuild) try { A.onRebuild(); } catch (e) { console.warn("Sketcher floorplan:", e); }   // 2.647.0: 📐 the floorplan (ppplan.js)
      while (furn.children.length) furn.remove(furn.children[0]);
      clear(camsG);
      const hid = V.M && V.M.arch ? P().hiddenOf(V.M.arch) : () => false;     // 2.639.0: the 🗂 outline docker's hidden things
      ((V.M && V.M.arch && V.M.arch.cams) || []).forEach((c) => {
        if (!root.PPCam || hid("cam:" + c.id) || ![c.x, c.y, c.z, c.yaw, c.pitch, c.fov].every(Number.isFinite)) return;
        const g = new T.Group(); g.userData.tag = { ak: "cam", id: c.id };
        // 2.632.0: a camera is a gizmo - drawn over everything (inside a room, through its walls / ceiling) and picked first
        const body = new T.Mesh(new T.BoxGeometry(0.26, 0.26, 0.26), new T.MeshBasicMaterial({ color: 0x2563eb, depthTest: false, transparent: true, opacity: 0.9 })); body.position.set(c.x, c.y, c.z); body.renderOrder = 20; g.add(body);
        const pos = []; root.PPCam.frustum(c, 0.6).forEach(([a, b]) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2]));
        const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); const ls = new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0x2563eb, depthTest: false })); ls.renderOrder = 20; ls.raycast = () => {}; g.add(ls);   // 2.641.0: its lines are never picked (a line picks within 1 m - it took clicks meant for what was near it)
        body.userData.camBody = true; g.userData.pos = [c.x, c.y, c.z];
        camsG.add(g);
      });
      ((V.M && V.M.arch && V.M.arch.items) || []).forEach((it) => { if (root.PPFurn && !hid("item:" + it.id) && [it.x, it.y, it.z, it.w, it.d, it.h].every(Number.isFinite)) try { furn.add(root.PPFurn.group(T, it)); } catch (e) { console.warn("Sketcher furniture:", e); } });
      mats.forEach((m) => m.dispose()); mats.clear();
      const M = V.M, Ar = M && M.arch;
      if (!Ar || !P().has(Ar)) { A.built = null; paintSel(); return; }
      let B; try { B = P().build(Ar); } catch (e) { console.warn("PushPull architecture:", e); A.built = null; return; }
      // 2.639.2: a piece with a corner that is not a number is left out (it blacked the whole view) - and said
      const okP = (q) => Number.isFinite(q[0]) && Number.isFinite(q[1]) && Number.isFinite(q[2]);
      const n0 = B.polys.length; B.polys = B.polys.filter((pl) => pl.rings.every((rg) => rg.every(okP)));
      const l0 = B.lights.length; B.lights = B.lights.filter((L) => okP(L.p));
      B.lines = (B.lines || []).filter((sg) => sg.every(okP)); B.roofLines = (B.roofLines || []).filter((sg) => sg.every(okP));
      if ((n0 - B.polys.length || l0 - B.lights.length) && V.diag) V.diag((n0 - B.polys.length) + " face(s) and " + (l0 - B.lights.length) + " light(s) of the building had a bad number and are not drawn");
      A.built = B;
      const sty = V.styleName, by = new Map();
      B.polys.forEach((pl) => {
        const alpha = pl.alpha || 1, key = pl.col + "|" + alpha + "|" + (pl.layer || "main");
        if (!by.has(key)) by.set(key, { col: pl.col, alpha, layer: pl.layer || "main", pos: [], t2: [] });
        const b = by.get(key); let ti = A.tags.indexOf(pl.tag);
        if (ti < 0) { A.tags.push(pl.tag); ti = A.tags.length - 1; }
        triPoly(pl).forEach((t) => { t.forEach((p) => b.pos.push(p[0], p[1], p[2])); b.t2.push(ti); });
      });
      by.forEach((b) => {
        if (!b.pos.length) return;
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(b.pos, 3)); g.computeVertexNormals();
        if (root.PPFurn && root.PPFurn.isMat(b.col)) g.setAttribute("uv", new T.Float32BufferAttribute(root.PPFurn.uvs(b.pos), 2));   // 2.629.0: a material's texture
        const mesh = new T.Mesh(g, mat(b.col, b.alpha)); mesh.userData = { t2: b.t2, layer: b.layer, alpha: b.alpha, col: b.col };
        mesh.castShadow = b.alpha >= 1; mesh.receiveShadow = true; mesh.visible = sty !== "wire"; mesh.renderOrder = b.alpha < 1 ? 2 : 0;
        geo.add(mesh); A.meshes.push(mesh);
      });
      if (sty !== "shaded") {
        [["main", B.lines], ["roof", B.roofLines]].forEach(([layer, L]) => {
          if (!L.length) return;
          const pos = []; L.forEach(([a, b]) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2]));
          const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
          const ls = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x1b1d21 })); ls.userData = { layer }; geo.add(ls);
        });
      }
      B.lights.forEach((L) => fixture(L));
      layers(); paintSel();
    }
    /** 3.569.0: a few pieces by themselves (a door that swings while somebody walks through, ppwalk.js) */
    function piece(out) { const G3 = new T.Group(), by = new Map(); out.polys.forEach((pl) => { const k = pl.col + "|" + (pl.alpha || 1); if (!by.has(k)) by.set(k, { col: pl.col, alpha: pl.alpha || 1, pos: [] }); triPoly(pl).forEach((t) => t.forEach((p) => by.get(k).pos.push(p[0], p[1], p[2]))); }); by.forEach((b) => { if (!b.pos.length) return; const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(b.pos, 3)); g.computeVertexNormals(); if (root.PPFurn && root.PPFurn.isMat(b.col)) g.setAttribute("uv", new T.Float32BufferAttribute(root.PPFurn.uvs(b.pos), 2)); const m = new T.Mesh(g, mat(b.col, b.alpha)); m.castShadow = b.alpha >= 1; m.receiveShadow = true; m.renderOrder = b.alpha < 1 ? 2 : 0; G3.add(m); }); return G3; }
    /* ---- the lights: a fixture + a three.js light each */
    function fixture(L) {
      const g = new T.Group(), tag = { ak: "light", id: L.id }, on = L.on, col = L.col;
      g.position.set(L.p[0], L.p[1], L.p[2] - ((P().LIGHTS[L.type] || {}).mount === "ceil" ? 0.004 : 0)); g.userData = { tag };   // just under the ceiling
      const body = mat(L.type === "chandelier" ? "#c9a74a" : "#e8e8e8", 1), bulb = mat("#ffffff", 1, on ? col : null), dark = mat("#2b2b2b", 1);
      const add = (geom, m, x, y, z, rx) => { const o = new T.Mesh(geom, m); o.position.set(x || 0, y || 0, z || 0); if (rx) o.rotation.x = rx; o.userData = { tag }; g.add(o); return o; };
      const cyl = (rt, rb, h, seg, open) => { const c = new T.CylinderGeometry(rt, rb, h, seg || 20, 1, !!open); c.rotateX(Math.PI / 2); return c; };   // three's Y up -> Z up
      const lights = [];
      const point = (z, k) => { const l = new T.PointLight(col, CD(L.lm) * (k || 1), 12, 2); l.position.set(0, 0, z); lights.push(l); };
      const spot = (z, ang) => { const l = new T.SpotLight(col, CD(L.lm) * 2.2, 12, (ang || L.ang) * Math.PI / 360, 0.55, 2); l.position.set(0, 0, z); l.target.position.set(0, 0, z - 3); g.add(l.target); lights.push(l); };
      switch (L.type) {
        case "downlight": add(cyl(0.055, 0.055, 0.012), bulb, 0, 0, -0.008); add(cyl(0.07, 0.07, 0.006, 24), body, 0, 0, -0.004); spot(-0.02); break;
        case "ceiling": { const d = new T.SphereGeometry(0.2, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); d.rotateX(Math.PI / 2); d.scale(1, 1, 0.35); add(d, bulb, 0, 0, 0); add(cyl(0.21, 0.21, 0.015, 28), body, 0, 0, -0.008); point(-0.12); break; }
        case "pendant": { const dr = L.drop; add(cyl(0.004, 0.004, dr, 6), dark, 0, 0, -dr / 2); add(cyl(0.04, 0.04, 0.02, 12), dark, 0, 0, -0.01);
          const shade = new T.ConeGeometry(0.2, 0.22, 28, 1, true); shade.rotateX(Math.PI / 2); add(shade, mat("#3a3f45", 1), 0, 0, -dr - 0.06); add(new T.SphereGeometry(0.045, 14, 10), bulb, 0, 0, -dr - 0.12); spot(-dr - 0.12, 110); point(-dr - 0.1, 0.35); break; }
        case "chandelier": { const dr = L.drop; add(cyl(0.006, 0.006, dr, 6), mat("#c9a74a", 1), 0, 0, -dr / 2); add(cyl(0.05, 0.02, 0.28, 16), body, 0, 0, -dr - 0.1);
          const arms = 6, r = 0.32;
          for (let i = 0; i < arms; i++) {
            const a = i / arms * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r;
            const arm = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, r, 6), body); arm.position.set(x / 2, y / 2, -dr - 0.18); arm.rotation.z = a - Math.PI / 2; arm.userData = { tag }; g.add(arm);
            add(cyl(0.03, 0.02, 0.03, 12), body, x, y, -dr - 0.165); add(cyl(0.012, 0.012, 0.08, 8), mat("#f7f2e2", 1), x, y, -dr - 0.11);
            add(new T.SphereGeometry(0.022, 10, 8), bulb, x, y, -dr - 0.055);
          }
          add(new T.TorusGeometry(r, 0.008, 6, 40), body, 0, 0, -dr - 0.18); point(-dr - 0.06); break; }
        case "spot": { add(cyl(0.02, 0.02, 0.04, 10), dark, 0, 0, -0.02); const h = add(cyl(0.045, 0.035, 0.13, 18), dark, 0, 0.03, -0.1, 0.5); void h; add(new T.CircleGeometry(0.034, 18), bulb, 0, 0.06, -0.155, Math.PI + 0.5); spot(-0.16); break; }
        case "wall": { const d = L.dir * Math.PI / 180; g.rotation.z = d; add(new T.BoxGeometry(0.03, 0.1, 0.22), body, -0.005, 0, 0);
          const sh = new T.CylinderGeometry(0.09, 0.07, 0.16, 20, 1, true); sh.rotateX(Math.PI / 2); add(sh, mat("#f3ead8", 1, on ? col : null), 0.09, 0, 0.02); const l = new T.PointLight(col, CD(L.lm), 12, 2); l.position.set(0.2, 0, 0.02); lights.push(l); break; }
        case "floorlamp": { add(cyl(0.16, 0.16, 0.025, 24), dark, 0, 0, 0.0125); add(cyl(0.012, 0.012, 1.45, 8), dark, 0, 0, 0.74);
          const sh = new T.CylinderGeometry(0.17, 0.22, 0.3, 28, 1, true); sh.rotateX(Math.PI / 2); add(sh, mat("#f3ead8", 1, on ? col : null), 0, 0, 1.52); point(1.5); break; }
        default: { add(cyl(0.08, 0.1, 0.03, 20), dark, 0, 0, 0.015); add(cyl(0.01, 0.01, 0.32, 8), dark, 0, 0, 0.18);   // a table lamp
          const sh = new T.CylinderGeometry(0.11, 0.15, 0.2, 24, 1, true); sh.rotateX(Math.PI / 2); add(sh, mat("#f3ead8", 1, on ? col : null), 0, 0, 0.4); point(0.38); }
      }
      if (on) lights.forEach((l) => { l.castShadow = false; l.userData = { light: true }; l.visible = A.isNight; g.add(l); });
      fix.add(g);
    }
    /* ---- what shows */
    function layers() {
      geo.children.forEach((o) => { const L = o.userData && o.userData.layer; if (L === "roof" || L === "ceil") o.visible = !A.cutaway && (o.isMesh ? V.styleName !== "wire" : true); });
      const hemi = V.hemi, sun = V.sun;
      if (hemi) hemi.intensity = A.isNight ? 0.12 : 0.9;
      // the rooms' lights light at night - by day the sun does (no light shines through a wall here: it would by day too)
      fix.traverse((o) => { if (o.isLight) o.visible = A.isNight; });
      if (sun) sun.intensity = A.isNight ? 0 : 1.6;
      const bg = A.isNight ? 0x0b0d12 : new T.Color((V.theme && V.theme.bg) || "#14120f").getHex(); V.R.setClearColor(bg, 1); V.clear = bg; V.nightOn = A.isNight; if (V.lookCfg && V.look && !A.isNight) V.look(V.lookCfg); else if (A.isNight && V.gradTex && V.scene.background === V.gradTex) V.scene.background = null;   /* 3.194.0: ⚙ view colours by day */   // 2.624.0: the theme's sky by day
      if (A.onLayers) A.onLayers();                                       // 2.647.0: the floorplan keeps its paper
      V.draw();
    }
    function setNight(on) { A.isNight = !!on; layers(); }
    function cut(on) { A.cutaway = !!on; layers(); paintSel(); }

    /* ---- picking */
    const rc = new T.Raycaster();
    function pick(ev) {
      const r = V.canvas.getBoundingClientRect();
      // 2.641.0: a camera is picked where its eye is on screen (within 14 px - drawn over everything, so picked over everything)
      if (camsG.visible) {
        let best = null;
        camsG.children.forEach((g) => { const p = g.userData.pos; if (!p) return; const s = V.screen(p); if (!(s[2] < 1)) return; const d = Math.hypot(s[0] - (ev.clientX - r.left), s[1] - (ev.clientY - r.top)); if (d < 14 && (!best || d < best.d)) best = { d, g, p }; });
        if (best) { const cp = V.cam().position; return { tag: best.g.userData.tag, point: best.p.slice(), n: [0, 0, 1], dist: Math.hypot(cp.x - best.p[0], cp.y - best.p[1], cp.z - best.p[2]) }; }
      }
      if (A.planPick) { const h = A.planPick(ev); if (h !== undefined) return h; }   // 2.647.0: 📐 a click on the floorplan picks its symbol
      V.cam().updateMatrixWorld(); rc.setFromCamera(new T.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), V.cam());
      const objs = A.meshes.filter((m) => m.visible || V.styleName === "wire").concat(fix.children, furn.children, camsG.children);
      let hits = rc.intersectObjects(objs, true);
      // 2.628.0: a piece of furniture under a ceiling / a roof is what a click means (from above the ceiling hides it)
      const tagOf = (h) => { if (h.object.userData && h.object.userData.t2) return A.tags[h.object.userData.t2[h.faceIndex]]; let o = h.object; while (o && !(o.userData && o.userData.tag)) o = o.parent; return o && o.userData.tag; };
      const firstTag = hits.length ? tagOf(hits[0]) : null;
      if (firstTag && (firstTag.ak === "roof" || firstTag.part === "ceil")) { const it = hits.find((h) => { const t = tagOf(h); return t && t.ak === "item"; }); if (it) hits = [it].concat(hits); }
      const ch = hits.find((h) => { const t = tagOf(h); return t && t.ak === "cam"; }); if (ch) hits = [ch].concat(hits);   // 2.632.0: a camera is always on top
      if (V.clip) hits = hits.filter((h) => V.kept([h.point.x, h.point.y, h.point.z]));   // 3.570.0: what the section cut away is not there to be clicked
      for (const h of hits) {
        let tag = null;
        if (h.object.userData && h.object.userData.t2) tag = A.tags[h.object.userData.t2[h.faceIndex]];
        else { let o = h.object; while (o && !(o.userData && o.userData.tag)) o = o.parent; tag = o && o.userData.tag; }
        if (!tag) continue;
        const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new T.Vector3(0, 0, 1);
        const d = [rc.ray.direction.x, rc.ray.direction.y, rc.ray.direction.z]; if (n.x * d[0] + n.y * d[1] + n.z * d[2] > 0) n.negate();
        return { tag, point: [h.point.x, h.point.y, h.point.z], n: [n.x, n.y, n.z], dist: h.distance };
      }
      return null;
    }
    /** the thing a click means: a wall face -> the room it faces (outside: the nearest wall's room) */
    function resolve(hit) {
      if (!hit) return null;
      const t = hit.tag, Ar = V.M.arch;
      if (t.ak !== "wall") return { ak: t.ak, id: t.id, part: t.ak === "room" ? t.part || null : null };   // 2.640.0: a door's frame = the door
      const at = [hit.point[0] - hit.n[0] * 0.05, hit.point[1] - hit.n[1] * 0.05];
      if (t.room) {                                                     // 2.624.0: + which of its walls
        const R = P().room(Ar, t.room); let edge = t.edge != null ? t.edge : null;
        if (R && edge == null) { let bd = Infinity; P().edgesOf(R).forEach((e) => { if (P().isGone(R, e.i)) return; const d = P().segDist(at, e.a, e.b).d; if (d < bd) { bd = d; edge = e.i; } }); }
        return { ak: "room", id: t.room, part: "wall", edge };
      }
      const w = P().nearestWall(Ar, at, 0.6, hit.point[2]);
      return w ? { ak: "room", id: w.room, part: "wall", edge: w.edge } : null;
    }
    /* ---- the outline of what is picked */
    function outline(t, color, out) {
      const Ar = V.M && V.M.arch; if (!t || !Ar) return;
      const segs = [];
      const loop = (pts, z) => pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; segs.push([[p[0], p[1], z], [q[0], q[1], z]]); });
      if (t.ak === "wpt" || t.ak === "wtop") {                         // 2.624.0: a cut / a top edge of a wall
        const pts = P().topPoints(Ar, t.room, t.edge); const R = P().room(Ar, t.room); if (!pts.length || !R) return;
        if (t.ak === "wpt") { const q = pts[t.k]; if (!q) return; segs.push([[q[0], q[1], R.z], q]); const d = 0.12; segs.push([[q[0] - d, q[1], q[2]], [q[0] + d, q[1], q[2]]], [[q[0], q[1] - d, q[2]], [q[0], q[1] + d, q[2]]], [[q[0], q[1], q[2] - d], [q[0], q[1], q[2] + d]]); }
        else { const a = pts[t.k], b = pts[t.k + 1]; if (!a || !b) return; segs.push([a, b], [[a[0], a[1], a[2] + 0.02], [b[0], b[1], b[2] + 0.02]]); }
      } else if (t.ak === "room" && t.part === "wall" && t.edge != null) {   // 2.640.0: one wall - its own box
        const R = P().room(Ar, t.id), q = R && P().wallQuads(R).find((w) => w.i === t.edge); if (!q) return;
        const top = R.z + Math.max(...P().profile(R, t.edge).map((p) => p[1]));
        loop(q.quad, R.z); loop(q.quad, top); q.quad.forEach((p) => segs.push([[p[0], p[1], R.z], [p[0], p[1], top]]));
      } else if (t.ak === "room" && t.part) {                            // 2.640.0: a floor / ceiling / skirting / cornice / slab - round its own faces
        const box = new T.Box3(), v = new T.Vector3();
        A.meshes.forEach((m) => { const pos = m.geometry.attributes.position, t2 = m.userData.t2; for (let i = 0; i < t2.length; i++) { const tg = A.tags[t2[i]]; if (tg.ak === "room" && tg.id === t.id && tg.part === t.part) for (let k = 0; k < 3; k++) box.expandByPoint(v.fromBufferAttribute(pos, i * 3 + k)); } });
        if (box.isEmpty()) return; box.expandByScalar(0.02);
        const a = box.min, b = box.max, c = [[a.x, a.y], [b.x, a.y], [b.x, b.y], [a.x, b.y]];
        loop(c, a.z); loop(c, b.z); c.forEach((p) => segs.push([[p[0], p[1], a.z], [p[0], p[1], b.z]]));
      } else if (t.ak === "room") {
        const R = P().room(Ar, t.id); if (!R) return;
        const Q = P().wallQuads(R);
        Q.forEach((q) => { [R.z, R.z + R.h].forEach((z) => loop(q.quad, z)); });
        R.pts.forEach((p) => segs.push([[p[0], p[1], R.z], [p[0], p[1], R.z + R.h]]));
      } else if (t.ak === "op") {
        const op = Ar.ops.find((x) => x.id === t.id), I = op && P().opInfo(Ar, op); if (!I) return;
        loop(I.rect, I.z0); loop(I.rect, I.z1); I.rect.forEach((p) => segs.push([[p[0], p[1], I.z0], [p[0], p[1], I.z1]]));
        const g = 0.06;                                                 // 2.625.0: its grips - small squares on each face
        P().opHandles(Ar, op).forEach((h) => h.sides.forEach((q) => { const c = [[-g, -g], [g, -g], [g, g], [-g, g]].map(([x, z]) => [q[0] + I.u[0] * x, q[1] + I.u[1] * x, q[2] + z]); c.forEach((p, i) => segs.push([p, c[(i + 1) % 4]])); }));
      } else {
        const box = new T.Box3();
        if (t.ak === "light") fix.children.forEach((g) => { if (g.userData.tag && g.userData.tag.id === t.id) box.expandByObject(g); });
        else if (t.ak === "item") furn.children.forEach((g) => { if (g.userData.tag.id === t.id) box.expandByObject(g); });
        else if (t.ak === "cam") return;                                // 2.641.0: no box round a camera - it lights up itself (+ its move arrows / rotate rings)
        else A.meshes.forEach((m) => { const pos = m.geometry.attributes.position, t2 = m.userData.t2, v = new T.Vector3(); for (let i = 0; i < t2.length; i++) { const tg = A.tags[t2[i]]; if (tg.ak === t.ak && tg.id === t.id) for (let k = 0; k < 3; k++) box.expandByPoint(v.fromBufferAttribute(pos, i * 3 + k)); } });
        if (box.isEmpty()) return; box.expandByScalar(0.03);
        const a = box.min, b = box.max, c = [[a.x, a.y], [b.x, a.y], [b.x, b.y], [a.x, b.y]];
        loop(c, a.z); loop(c, b.z); c.forEach((p) => segs.push([[p[0], p[1], a.z], [p[0], p[1], b.z]]));
      }
      if (!segs.length) return;
      const pos = []; segs.forEach(([p, q]) => pos.push(p[0], p[1], p[2], q[0], q[1], q[2]));
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      const ls = new T.LineSegments(g, new T.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 })); ls.renderOrder = 12; out.add(ls);
    }
    /* 2.650.0 (Tim: "when an object is selected like a wall etc, highlight it so user knows they have selected the object same
       in floorplan view, hover over object highlights the object in a different color unless it is selected"): the picked
       thing's own faces tinted (the accent), the one under the pointer tinted blue - over the faces they sit on (no depth
       write, pulled forward); a wall = the faces inside its own footprint, a room = its walls + its floor / ceiling ... */
    const HOVER = 0x3b82f6;
    function tagMatch(t) {
      const Ar = V.M && V.M.arch; if (!t || !Ar) return null;
      const inQ = (q, R) => (tg, c) => tg.ak === "wall" && c[2] >= R.z - 0.02 && c[2] <= R.z + R.h + 3 && (P().inPoly([c[0], c[1]], q) || P().segDist([c[0], c[1]], q[0], q[1]).d < 0.03 || P().segDist([c[0], c[1]], q[2], q[3]).d < 0.03);
      if (t.ak === "room" && t.part === "wall" && t.edge != null) { const R = P().room(Ar, t.id), q = R && P().wallQuads(R).find((w) => w.i === t.edge); return q ? inQ(q.quad, R) : null; }
      if (t.ak === "joint") { const R = P().room(Ar, t.room), j = R && P().joints ? P().joints(R).find((x) => x.k === t.k) : null; if (!j) return null;   // 2.664.0: a corner / an end piece
        return (tg, c) => tg.ak === "wall" && c[2] >= R.z - 0.02 && c[2] <= R.z + R.h + 3 && (P().inPoly([c[0], c[1]], j.poly) || j.poly.some((p, k) => P().segDist([c[0], c[1]], p, j.poly[(k + 1) % j.poly.length]).d < 0.01)); }
      if (t.ak === "room" && t.part) return (tg) => tg.ak === "room" && tg.id === t.id && tg.part === t.part;
      if (t.ak === "room") { const R = P().room(Ar, t.id); if (!R) return null; const W = P().wallQuads(R).map((q) => inQ(q.quad, R)).concat((P().joints ? P().joints(R) : []).map((j) => (tg, c) => tg.ak === "wall" && c[2] >= R.z - 0.02 && c[2] <= R.z + R.h + 3 && (P().inPoly([c[0], c[1]], j.poly) || j.poly.some((p, k) => P().segDist([c[0], c[1]], p, j.poly[(k + 1) % j.poly.length]).d < 0.03)))); return (tg, c) => (tg.ak === "room" && tg.id === t.id) || W.some((f) => f(tg, c)); }
      if (t.ak === "wpt" || t.ak === "wtop" || t.ak === "cam") return null;
      return (tg) => tg.ak === t.ak && tg.id === t.id;
    }
    function tint(t, color, opacity, out) {
      if (!t) return;
      const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      if (t.ak === "item" || t.ak === "light") {                       // a piece / a light: its own meshes, tinted
        (t.ak === "item" ? furn : fix).children.forEach((g) => { if (!g.userData.tag || g.userData.tag.id !== t.id) return; g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh || !o.geometry) return; const m = new T.Mesh(o.geometry, mat); m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); m.renderOrder = 11; m.raycast = () => {}; m.userData.shared = true; out.add(m); }); });
        return;
      }
      const ok = tagMatch(t); if (!ok) return;
      const pos = [];
      A.meshes.forEach((m) => {
        const a = m.geometry.attributes.position.array, t2 = m.userData.t2;
        for (let i = 0; i < t2.length; i++) {
          const tg = A.tags[t2[i]], o = i * 9, c = [(a[o] + a[o + 3] + a[o + 6]) / 3, (a[o + 1] + a[o + 4] + a[o + 7]) / 3, (a[o + 2] + a[o + 5] + a[o + 8]) / 3];
          if (tg && ok(tg, c)) for (let k = 0; k < 9; k++) pos.push(a[o + k]);
        }
      });
      if (!pos.length) return;
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      const mesh = new T.Mesh(g, mat); mesh.renderOrder = 11; mesh.raycast = () => {}; out.add(mesh);
    }
    /** 2.633.0: a picked camera / piece of furniture - its rotate rings (yaw blue, pitch red, roll green), over everything */
    const RING_COL = { yaw: 0x3b82f6, pitch: 0xef4444, roll: 0x22c55e };
    function rings(t, out) {
      if (!t || (t.ak !== "cam" && t.ak !== "item") || !root.PPCam || !V.M || !V.M.arch) return;
      if (t.ak === "cam" && A.gizmo !== "rotate") return;               // 2.641.0: a camera shows its rings after a double-click
      const o = P().find(V.M.arch, t.ak, t.id); if (!o) return;
      root.PPCam.rings(t.ak, o, t.ak === "cam" && A.through === t.id ? root.PPCam.widgetAt(o) : null).rings.forEach((rg) => {   // 2.643.0: seen through it - ahead
        const pos = []; rg.pts.forEach((p) => pos.push(p[0], p[1], p[2]));
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        const L = new T.LineLoop(g, new T.LineBasicMaterial({ color: RING_COL[rg.key], depthTest: false, transparent: true, opacity: A.ringHot === rg.key ? 1 : 0.85 }));
        L.renderOrder = 30; L.userData.ring = rg.key; out.add(L);
      });
    }
    /** 2.641.0: a picked camera's 3D move arrows (x red, y green, z blue; the one under the pointer yellow) - over everything */
    const AXIS_COL = { x: 0xef4444, y: 0x22c55e, z: 0x3b82f6 };
    function moveWidget(t, out) {
      if (!t || t.ak !== "cam" || A.gizmo === "rotate" || !root.PPCam || !V.M || !V.M.arch) return;
      const o = P().find(V.M.arch, "cam", t.id); if (!o) return;
      const W = root.PPCam.moveAxes(o, A.through === t.id ? root.PPCam.widgetAt(o) : null);   // 2.643.0: seen through it - ahead of the eye
      W.axes.forEach((ax) => {
        const col = A.axisHot === ax.key ? 0xfacc15 : AXIS_COL[ax.key], a = W.c.map((v, k) => v + ax.dir[k] * 0.1), b = W.c.map((v, k) => v + ax.dir[k] * W.len);
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(a.concat(b), 3));
        const L = new T.LineSegments(g, new T.LineBasicMaterial({ color: col, depthTest: false, transparent: true })); L.renderOrder = 31; L.raycast = () => {}; L.userData.axis = ax.key; out.add(L);
        const cone = new T.Mesh(new T.ConeGeometry(0.035, 0.11, 12), new T.MeshBasicMaterial({ color: col, depthTest: false, transparent: true }));
        cone.position.set(b[0] + ax.dir[0] * 0.05, b[1] + ax.dir[1] * 0.05, b[2] + ax.dir[2] * 0.05);
        cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(ax.dir[0], ax.dir[1], ax.dir[2]));
        cone.renderOrder = 31; cone.raycast = () => {}; cone.userData.axis = ax.key; out.add(cone);
      });
    }
    /** 2.641.0: the camera bodies lit - picked = the accent, under the pointer = lighter */
    function camColours() {
      const th = V.theme || {}, acc = new T.Color(th.accent || "#f59e2c").getHex();
      camsG.children.forEach((g) => { const id = g.userData.tag.id, on = A.sel && A.sel.ak === "cam" && A.sel.id === id, hv = A.hover && A.hover.ak === "cam" && A.hover.id === id; const col = on ? acc : hv ? 0x60a5fa : 0x2563eb; g.children.forEach((m) => { if (m.material && m.material.color) m.material.color.setHex(col); }); });
    }
    /** 2.643.0: the camera the view looks through (its widget is drawn ahead of the eye) - null = none */
    function setThrough(id) { A.through = id == null ? null : id; paintSel(); }
    function setGizmo(m) { A.gizmo = m === "rotate" ? "rotate" : "move"; paintSel(); }
    function setAxisHot(k) { if ((A.axisHot || null) === (k || null)) return; A.axisHot = k || null; paintSel(); }
    function paintSel() {
      clear2(selG); const th = V.theme || {}; camColours();
      const acc = new T.Color(th.accent || "#f59e2c").getHex(), plan = !!(A.planOnNow && A.planOnNow());
      const key = (t) => [t.ak, t.id, t.room, t.part || null, t.edge == null ? null : t.edge, t.k == null ? null : t.k].join("|");   // field order does not matter
      const picked = [A.sel].concat(A.more || []).filter(Boolean), isPicked = (t) => picked.some((p) => key(p) === key(t));
      const hov = A.hover && !isPicked(A.hover) ? A.hover : null;     // 2.650.0: no hover colour over what is picked
      if (!plan) { picked.forEach((t) => tint(t, acc, 0.38, selG)); if (hov) tint(hov, HOVER, 0.3, selG); }   // 2.650.0: the floorplan highlights its own symbols
      outline(A.sel, acc, selG); (A.more || []).forEach((t) => outline(t, acc, selG)); rings(A.sel, selG); moveWidget(A.sel, selG);
      if (hov) outline(hov, HOVER, selG);
      if (A.onPaint) A.onPaint(selG, { sel: A.sel, more: A.more || [], hover: hov, accent: th.accent || "#f59e2c", hoverCol: "#3b82f6" }); V.draw(); }   // 2.624.0: the theme's accent; 2.650.0: blue hover, tints
    function setSel(t) { A.sel = t ? Object.assign({}, t) : null; paintSel(); }
    function setMore(list) { A.more = (list || []).map((t) => Object.assign({}, t)); paintSel(); }   // 2.648.0: Ctrl+click - the others picked
    function setHover(t) { const k = JSON.stringify(t || null); if (k === JSON.stringify(A.hover)) return; A.hover = t || null; paintSel(); }

    /* ---- out: the model's files */
    function exportMeshes() {
      const by = new Map(), v = new T.Vector3(), w = new T.Vector3(), x = new T.Vector3();
      const take = (o, col, alpha) => {
        const pos = o.geometry.index ? o.geometry.toNonIndexed().attributes.position : o.geometry.attributes.position; o.updateMatrixWorld(true);
        const k = col + "|" + alpha; if (!by.has(k)) by.set(k, { color: col, alpha, pos: [], nrm: [], idx: [] });
        const b = by.get(k);
        for (let i = 0; i + 2 < pos.count; i += 3) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); w.fromBufferAttribute(pos, i + 1).applyMatrix4(o.matrixWorld); x.fromBufferAttribute(pos, i + 2).applyMatrix4(o.matrixWorld);
          const n = new T.Vector3().subVectors(w, v).cross(new T.Vector3().subVectors(x, v)); if (n.lengthSq() < 1e-20) continue; n.normalize();
          const base = b.pos.length / 3; [v, w, x].forEach((p) => { b.pos.push(p.x, p.y, p.z); b.nrm.push(n.x, n.y, n.z); }); b.idx.push(base, base + 1, base + 2);
        }
      };
      A.meshes.forEach((m) => { if (m.visible) take(m, "#" + m.material.color.getHexString(), m.userData.alpha || 1); });
      fix.traverse((o) => { if (o.isMesh) take(o, "#" + o.material.color.getHexString(), 1); });
      furn.traverse((o) => { if (o.isMesh) take(o, "#" + o.material.color.getHexString(), o.material.transparent ? o.material.opacity : 1); });   // 2.629.0: the furniture exported too
      return [...by.values()].filter((b) => b.idx.length);
    }
    /** 2.631.0: the cameras' glyphs hidden while the view looks through one */
    function camsShown(on) { camsG.visible = !!on; V.draw(); }
    function exportLights() {
      const B = A.built; if (!B) return [];
      return B.lights.filter((L) => L.on).map((L) => {
        const spotty = L.type === "downlight" || L.type === "spot", dz = { downlight: -0.02, ceiling: -0.12, pendant: -L.drop - 0.1, chandelier: -L.drop - 0.06, spot: -0.16, wall: 0.02, floorlamp: 1.5, tablelamp: 0.38 }[L.type] || 0;
        return { name: (P().LIGHTS[L.type] || {}).label || L.type, type: spotty ? "spot" : "point", color: L.col, cd: L.lm / (4 * Math.PI) * (spotty ? 2.2 : 1), p: [L.p[0], L.p[1], L.p[2] + dz], ang: L.ang };
      });
    }
    function box() { const Ar = V.M && V.M.arch; return Ar && P().has(Ar) ? P().bbox(Ar) : null; }
    Object.assign(A, { piece, setThrough, setGizmo, setAxisHot, rebuild, pick, resolve, setSel, setMore, setHover, setNight, cut, exportMeshes, exportLights, camsShown, box, layers, group: geo, fixtures: fix });
    return A;
  }
  root.PPArchView = { attach, loadPC, CD };
})(typeof window !== "undefined" ? window : globalThis);
