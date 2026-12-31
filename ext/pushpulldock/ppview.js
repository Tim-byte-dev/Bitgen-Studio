/* bitGen Studio — ext/pushpulldock/ppview.js (2.619.0): THE PUSH/PULL 3D VIEW - drawing the model, the camera, picking and
 * SketchUp-style INFERENCE (window.PPView).
 *
 *   create(host) -> V      a three.js view (static/vendor/three-m3d.min.js) in host: Z up, metres
 *   V.setModel(M) / V.rebuild()     the faces (per colour), their edges, the stray lines, the grid + the red / green / blue axes
 *   V.ray(ev)               {o, d} the mouse ray;  V.screen(p) [x, y] a point on screen
 *   V.pick(ev, o)           {face, edge, point, n} what is under the mouse (o.group: inside that group only)
 *   V.snap(ev, o)           the INFERENCE: Endpoint > Midpoint > On Red / Green / Blue Axis (from o.from) > On Edge > On Face >
 *                           o.plane > On Ground -> {p, kind, label, color, face, n}; o.lock = an axis kept (arrows / Shift); o.free = no pull at all (Alt)
 *   V.preview({lines, dashed, marker, tip, faces})   the tool's rubber band, the inference marker + its words
 *   V.setSel(sel) / V.setHover(h)    the picked faces / lines in blue
 *   V.view(name)  iso | top | front | back | left | right;  V.ortho(on);  V.extents();  V.style(s): edges | shaded | wire | xray | mono
 *   V.shadows(on);  V.tri(F) the face as triangles (for .glb / .obj / .stl);  V.shot(w, h) -> canvas;  V.state() / V.restore(s) the camera
 */
(function (root) {
  "use strict";
  const G = () => root.PPGeo;
  let loading = null;
  function three() {
    if (root.H3THREE) return Promise.resolve(root.H3THREE);
    if (!loading) loading = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/static/vendor/three-m3d.min.js"; s.onload = () => (root.H3THREE ? ok(root.H3THREE) : no(new Error("three.js did not load"))); s.onerror = () => { loading = null; no(new Error("static/vendor/three-m3d.min.js is missing")); }; document.head.appendChild(s); });
    return loading;
  }
  const AX = [{ dir: [1, 0, 0], color: "#e0302c", label: "On Red Axis" }, { dir: [0, 1, 0], color: "#2ca02c", label: "On Green Axis" }, { dir: [0, 0, 1], color: "#2c6ce0", label: "On Blue Axis" }];
  const SNAP = { Origin: "#f59e2c", Endpoint: "#16a34a", Midpoint: "#06b6d4", "On Edge": "#dc2626", "On Face": "#2563eb", "On Ground": "#9ca3af", "On Plane": "#9ca3af", Center: "#a855f7", "On Guide": "#4f86c6", "Guide Crossing": "#4f86c6" };   // 2.667.0: construction lines

  async function create(host) {
    const T = await three();
    const V = { T, host, M: null, sel: { f: [], e: [] }, hover: null, group: null, styleName: "edges", isOrtho: false };
    host.style.position = host.style.position || "relative";
    const R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false, stencil: true });   // 3.164.0: stencil - the section's filled cut faces
    R.localClippingEnabled = true;
    // 2.624.0 (Tim: "in push/pull docker make it the same theme colors as bitgen"): the sky, the grid and the tip take the theme's
    // colours (--ink / --panel / --line / --dim / --text / --tiger) - read again when the theme changes (h3theme)
    const css = (k, d) => { try { const v = getComputedStyle(document.documentElement).getPropertyValue(k).trim(); return v || d; } catch (e) { return d; } };
    const hexOf = (c, d) => { try { const x = new T.Color(c); return "#" + x.getHexString(); } catch (e) { return d; } };
    function themeCols() {
      const bg = hexOf(css("--ink", css("--bg", "#14120f")), "#14120f"), pan = hexOf(css("--panel-2", "#26221b"), "#26221b");
      const line = hexOf(css("--line", "#3a342a"), "#3a342a"), dim = hexOf(css("--dim", "#9a917f"), "#9a917f");
      return { bg, pan, line, dim, text: hexOf(css("--text", "#e8e2d6"), "#e8e2d6"), accent: hexOf(css("--tiger", "#f59e2c"), "#f59e2c") };
    }
    V.theme = themeCols();
    R.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
    R.setClearColor(new T.Color(V.theme.bg), 1); V.clear = new T.Color(V.theme.bg).getHex();
    R.shadowMap.enabled = false; R.shadowMap.type = T.PCFSoftShadowMap;
    R.domElement.style.cssText = "display:block;width:100%;height:100%;outline:none;touch-action:none";
    R.domElement.tabIndex = 0;
    host.appendChild(R.domElement);
    const scene = new T.Scene();
    const persp = new T.PerspectiveCamera(35, 1, 0.01, 5000); persp.up.set(0, 0, 1); persp.position.set(9, -12, 8);
    const ortho = new T.OrthographicCamera(-10, 10, 10, -10, -5000, 5000); ortho.up.set(0, 0, 1); ortho.position.copy(persp.position);
    let cam = persp;
    const controls = new T.OrbitControls(cam, R.domElement);
    controls.enableDamping = false; controls.zoomToCursor = true; controls.screenSpacePanning = true;
    controls.mouseButtons = { LEFT: -1, MIDDLE: T.MOUSE.ROTATE, RIGHT: T.MOUSE.PAN };
    controls.target.set(0, 0, 0);
    const hemi = new T.HemisphereLight(0xffffff, 0x8a8f99, 0.9); hemi.position.set(0, 0, 1); scene.add(hemi);   // 3.557.0: the sky is up (blue) - it lay along green, so what faced you in the front view got the ground's grey
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(8, -6, 14); scene.add(sun); scene.add(sun.target); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.mapSize.set(2048, 2048);   // 2.627.0: no shadow acne (stripes) on the faces
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -30; sun.shadow.camera.right = 30; sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30; sun.shadow.camera.far = 200;
    // 3.557.0: 🔦 the light from where you look (⚙ - 0 = off, as before): the sun never reaches a face that looks away from it, the inside of a cabin was near black
    const lamp = new T.DirectionalLight(0xffffff, 0); scene.add(lamp); scene.add(lamp.target);
    function setLamp() { if (!lamp.intensity) return; const d = cam.getWorldDirection(new T.Vector3()); lamp.position.copy(cam.position); lamp.target.position.copy(cam.position).add(d); }
    // the ground grid on the XY plane + the axes (solid on the + side, dotted on the - side)
    const grid = new T.GridHelper(40, 40, new T.Color(V.theme.dim), new T.Color(V.theme.line)); grid.rotation.x = Math.PI / 2; grid.position.z = -0.0005; scene.add(grid); V.grid = grid;   // 3.470.0: ⊕ Origin's 👁 (ppbrowser.js)
    // 2.620.0: the grid is drawn first and writes no depth - a floor on the ground always covers it (no lines through floors)
    (Array.isArray(grid.material) ? grid.material : [grid.material]).forEach((m) => { m.depthWrite = false; }); grid.renderOrder = -1;
    /* 3.194.0 bug fix: three.js's GridHelper keeps its colours PER VERTEX (one vertex-coloured material), so setting
       material[0] / [1].color (2.624.0's retheme) did nothing - the grid never followed the theme. gridColors(centre, lines)
       writes the colour attribute: GridHelper's line i (4 vertices) is the centre line when i = divisions / 2. */
    function gridColors(c1, c2, alpha) {
      const at = grid.geometry.getAttribute("color"); if (!at) return;
      const a = new T.Color(c1), b = new T.Color(c2), mid = 20;
      for (let v = 0; v < at.count; v++) { const c = Math.floor(v / 4) === mid ? a : b; at.setXYZ(v, c.r, c.g, c.b); }
      at.needsUpdate = true;
      const m = Array.isArray(grid.material) ? grid.material[0] : grid.material;
      m.transparent = alpha != null && alpha < 1; m.opacity = alpha != null ? alpha : 1; m.needsUpdate = true;
    }
    gridColors(V.theme.dim, V.theme.line);
    const axes = new T.Group(); scene.add(axes); V.axesGroup = axes;
    AX.forEach((a) => {
      const pos = new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, 0), new T.Vector3(...a.dir.map((x) => x * 1000))]);
      axes.add(new T.Line(pos, new T.LineBasicMaterial({ color: a.color })));
      const neg = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, 0), new T.Vector3(...a.dir.map((x) => -x * 1000))]), new T.LineDashedMaterial({ color: a.color, dashSize: 0.25, gapSize: 0.18 }));
      neg.computeLineDistances(); axes.add(neg);
    });
    const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: 0.18 })); ground.receiveShadow = true; ground.position.z = -0.001; ground.visible = false; scene.add(ground);
    const model = new T.Group(); scene.add(model);
    /** 3.576.0: the drawing out of sight while something else stands in its place (the coloured one of the Aerospace tests); nothing of the model changes */
    V.away = (off) => { const pj = root.PPProject && root.PPProject.state ? root.PPProject.state().group : null; model.visible = !off; over.visible = !off; if (pj) pj.visible = !off; V.isAway = !!off; };
    const over = new T.Group(); scene.add(over);              // selection / hover
    const prev = new T.Group(); prev.name = "pp-preview"; scene.add(prev);              // the tool's rubber band
    const tip = document.createElement("div");
    tip.style.cssText = "position:absolute;pointer-events:none;font:11px var(--mono,monospace);padding:1px 6px;border-radius:3px;background:var(--panel-2,#26221b);color:var(--text,#e8e2d6);border:1px solid var(--tiger,#f59e2c);display:none;white-space:nowrap;z-index:3";
    function retheme() {
      V.theme = themeCols();
      gridColors(V.theme.dim, V.theme.line);
      if (!V.nightOn) { V.clear = new T.Color(V.theme.bg).getHex(); R.setClearColor(V.clear, 1); }
      if (V.lookCfg) look(V.lookCfg); else draw();         // 3.194.0: ⚙ View colours win over the theme's
    }
    /* 3.194.0 (Tim: "add a settings button, for background color/gradient, grid color and color for each axis. make the ui look
       more like blender"): THE VIEW'S COLOURS (ppviewlook.js keeps them) - cfg = {bg: "theme" | "color" | "gradient", color,
       top, bottom, grid, axes: [x, y, z]} (missing = the theme's / the old red-green-blue). A gradient is the scene's
       background (a 2 x 256 canvas, top -> bottom) unless a 🖼 backdrop / sky is shown (ppmatpick.js keeps that) or 🌙 night
       is on; a single colour is the clear colour. The axes recolour the lines AND PPView.AX (the inference tips read it). */
    let gradTex = null, gradKey = "";
    function look(cfg) {
      const c = cfg || {}; V.lookCfg = c; lamp.intensity = Math.max(0, Math.min(100, +c.lamp || 0)) / 100 * 2.2;
      const gcol = c.grid || null;
      if (gcol) { const k = new T.Color(gcol), lighter = k.clone().lerp(new T.Color(0xffffff), 0.18); gridColors("#" + lighter.getHexString(), gcol, 0.85); }
      else gridColors(V.theme.dim, V.theme.line);
      const ax = Array.isArray(c.axes) ? c.axes : [];
      AX.forEach((a, i) => { if (!a.color0) a.color0 = a.color; a.color = ax[i] || a.color0; });
      axes.children.forEach((ln, k) => { const a = AX[Math.floor(k / 2)]; if (a && ln.material && ln.material.color) ln.material.color.set(a.color); });
      const backdrop = !!scene.userData.ppBg;
      if (c.bg === "gradient" && c.top && c.bottom) {
        const key = c.top + c.bottom;
        if (!gradTex || gradKey !== key) {
          const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256;
          const g = cv.getContext("2d"), lg = g.createLinearGradient(0, 0, 0, 256); lg.addColorStop(0, c.top); lg.addColorStop(1, c.bottom);
          g.fillStyle = lg; g.fillRect(0, 0, 2, 256);
          if (gradTex) gradTex.dispose();
          gradTex = new T.CanvasTexture(cv); if (T.SRGBColorSpace) gradTex.colorSpace = T.SRGBColorSpace; gradKey = key;
        }
        V.gradTex = gradTex;
        if (!backdrop) scene.background = V.nightOn ? null : gradTex;
        V.clear = new T.Color(c.bottom).getHex();
      } else {
        V.gradTex = null;
        if (!backdrop && scene.background && scene.background === gradTex) scene.background = null;
        V.clear = new T.Color(c.bg === "color" && c.color ? c.color : V.theme.bg).getHex();
      }
      if (!V.nightOn) R.setClearColor(V.clear, 1);
      draw();
    }
    root.addEventListener("h3theme", () => setTimeout(retheme, 30));
    host.appendChild(tip);
    let faceMeshes = [], edges = [], dirty = true, raf = 0;
    // 3.371.0 (Tim: "smooth 3d operations in sketcher it is getting slow with just 1 box"): materials made ONCE per look and kept -
    // a disposed material took its compiled shader program with it, so every drag step / hover compiled the shaders again (ppmatcache.js)
    const MC = root.PPMatCache ? root.PPMatCache.create(T) : null, mat = (kind, params) => (MC ? MC.get(kind, params) : new T[kind](params));
    let regs = null;                                                   // 3.196.0: a soft group's real faces (ppsolface.js regions) - made when asked, per rebuild
    /* 3.164.0: THE SECTION (ppsection.js) - V.clip = the planes that cut the model open (three.js Planes; what is kept is on
       their + side); every material in the model and the selection is clipped by them, a cut-away point cannot be picked or
       snapped to, and V.hooks run after each rebuild (the caps are drawn again from the new model) */
    V.clip = null; V.hooks = [];
    const kept = (p) => !V.clip || V.clip.every((pl) => pl.normal.x * p[0] + pl.normal.y * p[1] + pl.normal.z * p[2] + pl.constant >= -1e-6);
    function clipMats(g) {
      const L = V.clip && V.clip.length ? V.clip : null;
      g.traverse((o) => { if (!o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        if (m.userData.noClip) return;
        const n = L ? L.length : 0; m.clippingPlanes = L; if ((m.userData.nclip || 0) !== n) { m.userData.nclip = n; m.needsUpdate = true; }
      }); });
    }
    /** 3.566.3 (Tim: "in the a310 model, i think the shell caused issues with sketchers section slider"): the pictures laid over the
     *  model (ppproject.js - a livery is a skin of its own) are cut with it; they stood there whole */
    function clipSkins() { const pj = root.PPProject && root.PPProject.state ? root.PPProject.state().group : null; if (pj) clipMats(pj); }
    /** 3.570.0 (Tim: "can we section view the house like we can with the plane?"): the building, its fittings and furniture are cut too, and light falls in where it was cut */
    const buildings = () => scene.children.filter((g) => /^pp-(arch|fixtures|furniture)$/.test(g.name));
    function reclip() { buildings().forEach((g) => { clipMats(g); g.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.clipShadows = !!V.clip; }); }); }); }
    function setClip(planes) { V.clip = planes && planes.length ? planes : null; clipMats(model); clipMats(over); clipSkins(); reclip(); draw(); }

    function size() {
      const w = Math.max(10, host.clientWidth), h = Math.max(10, host.clientHeight);
      R.setSize(w, h, false); persp.aspect = w / h; persp.updateProjectionMatrix();
      const k = ortho.userData.k || 10; ortho.left = -k * w / h; ortho.right = k * w / h; ortho.top = k; ortho.bottom = -k; ortho.updateProjectionMatrix();
      draw();
    }
    /* 2.639.2 (Tim: "it's still black, in fullscreen and normal view"): one bad number (a NaN in a corner, a light, a box)
       turned the camera / the whole frame black and nothing said why. Now: a camera that is not a number is put back
       (Iso, round what can be seen), a render that throws is caught, and the reason shows on the view itself (diag) */
    const fin = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
    let diagEl = null, diagT = 0;
    function diag(t) {
      if (!diagEl) { diagEl = document.createElement("div"); diagEl.className = "ppdiag"; diagEl.style.cssText = "position:absolute;left:8px;bottom:8px;right:8px;z-index:5;font-size:11px;color:#fff;background:#b91c1cdd;border-radius:5px;padding:5px 8px;display:none;cursor:pointer"; diagEl.title = "click: hide"; diagEl.onclick = () => { diagEl.style.display = "none"; }; host.appendChild(diagEl); }
      diagEl.textContent = "⚠ 3D view: " + t; diagEl.style.display = "";
      clearTimeout(diagT); diagT = setTimeout(() => { if (diagEl) diagEl.style.display = "none"; }, 20000);
      try { console.warn("Sketcher 3D view:", t); } catch (e) { /* fine */ }
      V.lastProblem = t;
    }
    function safeCam() {
      if (fin(cam.position) && fin(controls.target)) return true;
      controls.target.set(0, 0, 0); [persp, ortho].forEach((k) => { k.position.set(9, -12, 8); k.lookAt(0, 0, 0); });
      try { view("iso"); } catch (e) { /* the default place */ }
      diag("the camera was not a number (a bad size somewhere in the model) - put back to Iso");
      return fin(cam.position);
    }
    /** 3.556.0: how near the perspective starts - 1 cm always left 2 cm of depth at 60 m: windows and a fin's far side came through in
     *  spots. Outside of the model it starts a third of the way to it (1 % of the way to what you look at, at most); inside, 1 cm as before */
    let whole = null;
    function setNear() {
      if (!whole) whole = fitBox();
      if (cam === ortho) {
        // 3.557.0: the parallel view reached 5 km each way: two faces less than a millimetre apart (a word on a screen, a line on a panel) came out mixed
        const o = ortho, H = Math.max(60, 4 * whole.r + Math.hypot(o.position.x - whole.c[0], o.position.y - whole.c[1], o.position.z - whole.c[2]), (o.top - o.bottom) / (o.zoom || 1) * 30);
        if (H > o.far || H < o.far / 2) { o.near = -H * 1.4; o.far = H * 1.4; o.updateProjectionMatrix(); }
        return;
      }
      if (cam !== persp) return; const p = persp.position, d = Math.hypot(p.x - whole.c[0], p.y - whole.c[1], p.z - whole.c[2]) - whole.r;
      const n = d > 0 ? Math.max(0.01, Math.min(d * 0.3, p.distanceTo(controls.target) * 0.01, 1)) : Math.max(0.01, Math.min(whole.r > 200 ? Math.max(0.1, p.distanceTo(controls.target) * 0.004) : 0.1, p.distanceTo(controls.target) * 0.02));   // 3.591.0: over a whole airfield (always inside its box) 10 cm mixed grass and concrete 400 m away
        // 3.557.0: inside a cabin 2 % of the way to what you look at, 10 cm at most (thin lines on a screen 2.5 m away were lost)
      if (Math.abs(n - persp.near) > persp.near * 0.05) { persp.near = n; persp.updateProjectionMatrix(); }
    }
    function draw() {
      if (raf) return;
      raf = root.requestAnimationFrame(() => {
        raf = 0;
        try { safeCam(); setNear(); setLamp(); if (V.soft) V.soft(scene, cam); else R.render(scene, cam); }
        catch (e) { diag("could not draw - " + String((e && e.message) || e).slice(0, 200)); }
      });
    }
    R.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); diag("the graphics card dropped the 3D view (WebGL context lost) - it comes back by itself; if not, close and open the Sketcher"); });
    R.domElement.addEventListener("webglcontextrestored", () => { if (diagEl) diagEl.style.display = "none"; rebuild(); });
    controls.addEventListener("change", () => { if (cam === ortho) syncOrthoZoom(); draw(); });
    try { new root.ResizeObserver(size).observe(host); } catch (e) { root.addEventListener("resize", size); }

    function syncOrthoZoom() { /* the orthographic camera keeps its own zoom (OrbitControls zooms it) */ }
    function clear(g) { while (g.children.length) { const c = g.children.pop(); if (c.isInstancedMesh) c.dispose(); if (c.geometry && !c.geometry.userData.kept) c.geometry.dispose(); if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => { if (!m.userData.cached) m.dispose(); }); } }   // 3.371.0: cached materials stay
    /** a face as triangles (positions) - its plane's 2D outline through three.js's triangulator (holes too) */
    function tri(F) {
      if (F.loops.length === 1 && F.loops[0].length === 3) { const l = F.loops[0]; return [[V.M.v[l[0]], V.M.v[l[1]], V.M.v[l[2]]]]; }   // 3.556.0: a triangle is one (a solid is made of them)
      const M = V.M, g = G(), P = g.facePlane(M, F), B = g.basis(P.n), o = P.p;
      const to = (l) => l.map((i) => { const q = g.to2(M.v[i], o, B); return new T.Vector2(q[0], q[1]); });
      const outer = to(F.loops[0]), holes = F.loops.slice(1).map(to);
      let tris; try { tris = T.ShapeUtils.triangulateShape(outer, holes); } catch (e) { tris = []; }
      const all = F.loops.flat();
      // three wants the outline counter-clockwise; its triangles come back in the points' order - kept facing the normal
      return tris.map((t) => {
        const a = M.v[all[t[0]]], b = M.v[all[t[1]]], c = M.v[all[t[2]]];
        const n = g.v3.cross(g.v3.sub(b, a), g.v3.sub(c, a));
        return g.v3.dot(n, P.n) >= 0 ? [a, b, c] : [a, c, b];
      });
    }
    /** 3.556.0: a 🧊 solid's round faces are shaded round (they were flat triangles - a fuselage looked crumpled): each corner of a
     *  triangle takes the mean of the faces round it that turn less than the crease, by the angle they have there -> Map face id -> 3 normals */
    function smoothNormals(M, crease) {
      const g = G(), v = g.v3, at = new Map(), out = new Map(); if (!crease.size) return out;
      M.f.forEach((F) => {
        if (!crease.has(F.grp) || F.loops.length !== 1 || F.loops[0].length !== 3) return;
        const L = F.loops[0], P = L.map((i) => M.v[i]), c = v.cross(v.sub(P[1], P[0]), v.sub(P[2], P[0])), l = v.len(c); if (!(l > 0)) return; const n = v.mul(c, 1 / l), wide = Math.min(1, l * 4 / Math.max(...P.map((p, k) => { const q = v.sub(P[(k + 1) % 3], p); return v.dot(q, q); })));
        L.forEach((i, k) => { const a = v.norm(v.sub(P[(k + 1) % 3], P[k])), b = v.norm(v.sub(P[(k + 2) % 3], P[k])), w = Math.acos(Math.max(-1, Math.min(1, v.dot(a, b)))) * wide; (at.get(i) || at.set(i, []).get(i)).push({ g: F.grp, n, w }); });
        out.set(F.id, { n, L, c: crease.get(F.grp), g: F.grp });
      });
      out.forEach((x, id) => { out.set(id, x.L.map((i) => { let s = [0, 0, 0]; at.get(i).forEach((q) => { if (q.g === x.g && v.dot(q.n, x.n) >= x.c) s = v.add(s, v.mul(q.n, q.w)); }); return v.len(s) > 1e-9 ? v.norm(s) : x.n; })); });
      return out;
    }
    /** 3.557.0: each 🧊 solid's drawing (its triangles, smooth normals, edge lines) is kept and used again until ITS faces change - with 50 000
     *  triangles in the model every line you drew waited most of a second for all the others to be worked out again */
    const drawn = new Map(), NUM = new Float64Array(1), BITS = new Int32Array(NUM.buffer);
    function sigOf(M, L) {   // (its so.vn goes with its faces: a rebuilt solid has new face ids)
      let h = 17, q = L.length, mat0 = null, mh = 0;
      const put = (x) => { h = Math.imul(h, 31) + x | 0; q = Math.imul(q, 16777619) ^ x; };
      for (const F of L) { put(F.id); put(F.s == null ? -1 : F.s | 0); if (F.mat !== mat0) { mat0 = F.mat; mh = 7; for (const ch of String(mat0 || "")) mh = Math.imul(mh, 31) + ch.charCodeAt(0) | 0; } put(mh); for (const l of F.loops) { put(l.length); for (const i of l) { put(i); for (const x of M.v[i]) { NUM[0] = x; put(BITS[0]); put(BITS[1]); } } } }
      return h + "_" + q + "_" + L.length;
    }
    function freeDrawn(r) { r.lgeo.dispose(); r.meshes.forEach((m) => m.geo.dispose()); }   // (on its own: written inside drawSolid it kept the whole model of that moment)
    function drawSolid(M, L, c, sty) {
      const g = G(), sig = sigOf(M, L) + (sty === "wire" ? "w" : sty === "mono" ? "m" : ""), gid = L[0].grp, was = drawn.get(gid);
      if (was && was.sig === sig) return was;
      if (was) freeDrawn(was);
      const cr = new Map([[gid, c]]), mine = { v: M.v, f: L }, so = root.PPNormals && (M.solids || []).find((x) => x.gid === gid), smooth = sty === "wire" ? new Map() : (so && root.PPNormals.turned(M, L, so)) || smoothNormals(mine, cr), by = new Map(), byKey = new Map(), seen = new Set(), lines = [], pts = [];
      L.forEach((F) => F.loops.forEach((l) => g.loopEdges(l).forEach(([a, b]) => { const k = g.edgeKey(a, b); (byKey.get(k) || byKey.set(k, []).get(k)).push(F); })));
      L.forEach((F) => {
        const col = sty === "mono" ? "#f4f4f4" : (F.mat || "#d8d2c4"); if (!by.has(col)) by.set(col, { col, pos: [], nor: [], tri2f: [] });
        const b = by.get(col), sn = smooth.get(F.id), Lv = sn ? F.loops[0].map((i) => M.v[i]) : null, n = sn ? null : g.faceNormal(M, F);
        tri(F).forEach((t) => { t.forEach((p, k) => { b.pos.push(p[0], p[1], p[2]); const i = sn ? Lv.indexOf(p) : -1, m = sn ? sn[i < 0 ? k : i] : n; b.nor.push(m[0], m[1], m[2]); }); b.tri2f.push(F.id); });
        F.loops.forEach((l) => g.loopEdges(l).forEach(([a, b2]) => { const k = g.edgeKey(a, b2); if (seen.has(k)) return; seen.add(k); if (creased(M, byKey, k, cr)) return; lines.push({ a, b: b2, key: k, face: F.id, grp: gid }); const A = M.v[a], B = M.v[b2]; pts.push(A[0], A[1], A[2], B[0], B[1], B[2]); }));
      });
      const keep = (o) => { const x = new T.BufferGeometry(); Object.keys(o).forEach((k) => x.setAttribute(k, new T.Float32BufferAttribute(o[k], 3))); x.userData.kept = true; return x; };
      const r = { sig, lines, lgeo: keep({ position: pts }), meshes: [...by.values()].map((b) => ({ col: b.col, dim: false, ghost: false, pos: b.pos, tri2f: b.tri2f, geo: keep({ position: b.pos, normal: b.nor }) })) };
      drawn.set(gid, r); return r;
    }
    /** no line between two triangles of a solid: nearly flat there, or both of one curved face of it */
    function creased(M, byKey, k, crease) {
      const g = G(), L = byKey.get(k); if (!L || L.length !== 2) return false;
      const c = L[0].grp === L[1].grp && crease.has(L[0].grp) ? crease.get(L[0].grp) : 0.9995, d = g.v3.dot(g.faceNormal(M, L[0]), g.faceNormal(M, L[1])); if (d > c) return true;
      if (d > 0.5 && L[0].s != null && L[0].s === L[1].s && L[0].grp === L[1].grp) return true;
      const a = g.trueNormal(M, byKey, L[0], k, c), b = g.trueNormal(M, byKey, L[1], k, c); return !!(a || b) && g.v3.dot(a || g.faceNormal(M, L[0]), b || g.faceNormal(M, L[1])) > c;
    }
    /** 3.557.0: after a step each solid's frame follows where its triangles are now - after a ✥ Move / ⟳ Rotate, ✏ Draw on it, ◇ Pick and their
     *  highlight worked where the solid HAD been. Only then: while a face is dragged its triangles are not a solid that moved */
    function refitAll() { const SO = root.PPSolid; if (SO && SO.refit && V.M && Array.isArray(V.M.solids)) V.M.solids.forEach((so) => { try { SO.refit(V.M, so); } catch (e) { /* no anchor */ } }); }
    function rebuild() { whole = null;
      const SO = root.PPSolid;
      clear(model); faceMeshes = []; edges = []; regs = null;
      const M = V.M; if (!M) { draw(); return; }
      if (root.PPFurn && root.PPFurn.setTex && M.arch) root.PPFurn.setTex(M.arch.tex);   // 2.651.0: a face painted with a picture
      const g = G(), by = new Map(), seen = new Set();
      const sty = V.styleName;
      // an imported group (soft) draws no line between two flat neighbours (its triangles read as one surface)
      const crease = new Map((M.g || []).filter((x) => x.soft && x.crease > 0).map((x) => [x.id, Math.cos(x.crease * Math.PI / 180)]));
      const soft = new Set((M.g || []).filter((x) => x.soft).map((x) => x.id)), byKey = new Map();
      // 3.557.0: the solids drawn from what was kept (drawSolid); the rest is worked out here, as before
      const own = new Map();
      // 3.136.0: a 🧊 solid's group (crease = degrees) also hides the lines across its curved faces - only its real edges show
      // 3.556.0: F.s = which face of the solid the triangle belongs to (ppsolid.js placeMesh): inside one there is no edge, however its triangles sit
      const hidden = (k) => creased(M, byKey, k, crease);
      const hg = g.hiddenGroups ? g.hiddenGroups(M, V.group) : new Set(), gone = (x) => (g.isHidden ? g.isHidden(M, x, hg) : false);   // 3.8.0: 👁 hidden in the outline
      // 3.167.0: V.only (a Set of group ids) = 👁 isolate - nothing else is drawn; V.ghost = groups drawn see-through (✎ Path)
      const out = (x) => !!(V.only && !V.only.has(x.grp));
      const solid = new Set((M.g || []).filter((x) => x.solid && crease.has(x.id) && !V.group && !hg.has(x.id) && !(V.ghost && V.ghost.has(x.id))).map((x) => x.id));
      M.f.forEach((F) => { if (solid.has(F.grp)) { if (F.hid) solid.delete(F.grp); else (own.get(F.grp) || own.set(F.grp, []).get(F.grp)).push(F); } });
      [...own.keys()].forEach((id) => { if (!solid.has(id)) own.delete(id); });
      [...drawn.keys()].forEach((id) => { if (!own.has(id)) { freeDrawn(drawn.get(id)); drawn.delete(id); } });
      if (soft.size) M.f.forEach((F) => { if (soft.has(F.grp) && !own.has(F.grp)) F.loops.forEach((l) => g.loopEdges(l).forEach(([a, c]) => { const k = g.edgeKey(a, c); (byKey.get(k) || byKey.set(k, []).get(k)).push(F); })); });
      const rest = own.size ? M.f.filter((F) => !own.has(F.grp)) : M.f;
      const smooth = sty === "wire" ? new Map() : smoothNormals({ v: M.v, f: rest }, crease);
      const put = (b, geo, count) => {
        const lk = root.PPFurn ? root.PPFurn.look(T, b.col) : { color: b.col, map: null, rough: 0.9 };      // 2.629.0: "mat:<key>" = the House builder's material
        if (lk.map) geo.setAttribute("uv", new T.Float32BufferAttribute(root.PPFurn.uvs(b.pos), 2));
        const see = lk.opacity != null && lk.opacity < 1;   // 3.321.0: ◈ materials - metal (+ a studio reflection), see-through
        const env = lk.env && root.PPMaterials ? root.PPMaterials.envMap(T, R) : null;
        const fm = mat("MeshStandardMaterial", Object.assign({ color: lk.color, map: lk.map || null, roughness: lk.rough, metalness: lk.metal || 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
          transparent: sty === "xray" || b.dim || b.ghost || see, opacity: b.ghost ? 0.22 : sty === "xray" ? 0.45 : b.dim ? 0.35 : see ? lk.opacity : 1, depthWrite: !(sty === "xray" || b.ghost || see) }, lk.glow && sty !== "mono" ? { emissive: lk.color, emissiveIntensity: lk.glow } : {}, env ? { envMap: env, envMapIntensity: 1 } : {}));
        const mesh = count ? new T.InstancedMesh(geo, fm, count) : new T.Mesh(geo, fm); if (!count) mesh.userData.tri2f = b.tri2f; mesh.castShadow = !see && !lk.glow;   // 3.559.0: glass lets the sun in
        mesh.receiveShadow = true;
        mesh.visible = sty !== "wire";
        model.add(mesh); if (count) return mesh; faceMeshes.push(mesh); if (b.gid != null) mesh.userData.gid = b.gid;
      };
      let lineGeo = []; const fine = new Set((M.solids || []).filter((so) => (SO && SO.isFine ? SO.isFine(so) : so.atol > 0)).map((so) => so.gid));   // lettering and thin markings have no black outline
      own.forEach((L, id) => {
        if (V.only && !V.only.has(id)) return;
        const r = drawSolid(M, L, crease.get(id), sty); r.lines.forEach((E) => { seen.add(E.key); edges.push(E); }); r.meshes.forEach((b) => { b.gid = id; put(b, b.geo); }); if (!fine.has(id)) lineGeo.push([r.lgeo, id]);
      });
      V.instMeshes = []; if (root.PPInst && Array.isArray(M.inst) && M.inst.length) {   // 3.560.0: ⧉ instances (ppinst.js)
        const F2 = new Map(), of = (gid) => { if (own.has(gid)) return drawn.get(gid); if (!F2.size) M.f.forEach((F) => { if (F.grp) (F2.get(F.grp) || F2.set(F.grp, []).get(F.grp)).push(F); }); const L = F2.get(gid); return L ? drawSolid(M, L, crease.get(gid) || 0.9, sty) : null; };
        const add = (b, n) => put(b, b.geo, n); add.line = (g, gid, m) => { if (!fine.has(gid)) lineGeo.push([g, null, m]); }; try { root.PPInst.draw(V, M, of, add); } catch (e) { console.warn("Sketcher instances:", e); }
      }
      rest.forEach((F) => {
        if (gone(F) || out(F)) return;
        const col = sty === "mono" ? "#f4f4f4" : (F.mat || "#d8d2c4");
        const dim = V.group && F.grp !== V.group, ghost = !!(V.ghost && V.ghost.has(F.grp));
        const key = col + (dim ? "_d" : "") + (ghost ? "_g" : "");
        if (!by.has(key)) by.set(key, { col, dim, ghost, pos: [], tri2f: [], nor: [] });
        const b = by.get(key), sn = smooth.get(F.id), Lv = sn ? F.loops[0].map((i) => M.v[i]) : null;
        tri(F).forEach((t) => { t.forEach((p) => b.pos.push(p[0], p[1], p[2])); if (sn) t.forEach((p, k) => { const i = Lv.indexOf(p); b.nor.push([b.pos.length / 3 - 3 + k, sn[i < 0 ? k : i]]); }); b.tri2f.push(F.id); });
        F.loops.forEach((l) => g.loopEdges(l).forEach(([a, c]) => { const k = g.edgeKey(a, c); if (seen.has(k)) return; seen.add(k); if (soft.has(F.grp) && hidden(k)) return; edges.push({ a, b: c, key: k, face: F.id, grp: F.grp }); }));
      });
      M.e.forEach((E) => { if (gone(E) || out(E)) return; const k = g.edgeKey(E.a, E.b); if (seen.has(k)) return; seen.add(k); edges.push({ a: E.a, b: E.b, key: k, line: E.id, grp: E.grp }); });
      by.forEach((b) => {
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(b.pos, 3)); geo.computeVertexNormals();
        if (b.nor.length) { const na = geo.getAttribute("normal"); b.nor.forEach(([i, n]) => na.setXYZ(i, n[0], n[1], n[2])); na.needsUpdate = true; }
        put(b, geo);
      });
      if (sty !== "shaded") {
        const pts = [], dpts = [], lm = mat("LineBasicMaterial", { color: 0x1b1d21 });
        lineGeo.forEach(([x, id, at]) => { const q = new T.LineSegments(x, lm); q.userData.gid = id; if (at) { q.matrixAutoUpdate = false; q.matrix.copy(at); q.userData.inst = true; } model.add(q); });
        edges.forEach((E) => { if (own.has(E.grp) || fine.has(E.grp)) return; const A = M.v[E.a], Bv = M.v[E.b]; (V.group && E.grp !== V.group ? dpts : pts).push(A[0], A[1], A[2], Bv[0], Bv[1], Bv[2]); });
        const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
        model.add(new T.LineSegments(lg, lm));
        if (dpts.length) { const dg = new T.BufferGeometry(); dg.setAttribute("position", new T.Float32BufferAttribute(dpts, 3)); model.add(new T.LineSegments(dg, mat("LineBasicMaterial", { color: 0x9aa0a8, transparent: true, opacity: 0.6 }))); }
      }
      if (V.after) try { V.after(); } catch (e) { console.warn("PushPull architecture:", e); }   // 2.620.0: pparchview.js
      if (root.PPProject && root.PPProject.paint) try { root.PPProject.paint(V); clipSkins(); } catch (e) { console.warn("Sketcher projections:", e); }   // 3.6.0: 📽 the pictures thrown on the model (ppproject.js)
      clipMats(model); V.hooks.forEach((fn) => { try { fn(V); } catch (e) { console.warn("Sketcher view hook:", e); } }); if (root.PPBrep && root.PPBrep.state && root.PPBrep.state.group) root.PPBrep.draw();   // 3.164.0
      fitSun(); paintSel(); draw();
    }
    /** 3.560.0: solids shown somewhere else for the moment, the model untouched (🎚 a slider being dragged): Map(group id -> {R, t}) | null = as they are */
    function pose(m) { const pj = root.PPProject && root.PPProject.state ? root.PPProject.state().group : null; model.children.concat(pj ? pj.children : []).forEach((o) => {   // (+ the paint on them, ppproject.js)
       const g = o.userData.gid; if (g == null) return; const d = m && m.get(g); if (d) { o.matrixAutoUpdate = false; o.matrix.set(d.R[0][0], d.R[0][1], d.R[0][2], d.t[0], d.R[1][0], d.R[1][1], d.R[1][2], d.t[1], d.R[2][0], d.R[2][1], d.R[2][2], d.t[2], 0, 0, 0, 1); o.matrixWorldNeedsUpdate = true; o.frustumCulled = false; } else if (!o.matrixAutoUpdate) { o.matrixAutoUpdate = true; o.updateMatrix(); } }); draw(); }
    /** 3.196.0: the whole face a face belongs to - a solid's / an import's triangles between its drawn lines; any other face = itself */
    function region(fid) {
      const M = V.M, PS = root.PPSolFace; if (!M || !PS) return [fid];
      if (!regs) regs = PS.regions(M, new Set(edges.map((x) => x.key)), G());
      return regs.get(fid) || [fid];
    }
    function paintSel() {
      clear(over);
      const M = V.M; if (!M) return;
      const fs = new Set(V.sel.f || []), es = new Set(V.sel.e || []), hov = V.hover;
      const add = (ids, color, opacity) => {
        const pos = []; M.f.forEach((F) => { if (ids.has(F.id)) tri(F).forEach((t) => t.forEach((p) => pos.push(p[0], p[1], p[2]))); });
        if (!pos.length) return;
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        over.add(new T.Mesh(geo, mat("MeshBasicMaterial", { color, transparent: true, opacity, side: T.DoubleSide, depthTest: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
      };
      const softSel = new Set(), sg0 = new Set((M.g || []).filter((x) => x.soft).map((x) => x.id));   // 3.163.0: a picked solid tinted lighter - its shape stays readable
      if (sg0.size) M.f.forEach((F) => { if (fs.has(F.id) && sg0.has(F.grp)) softSel.add(F.id); });
      add(softSel.size ? new Set([...fs].filter((id) => !softSel.has(id))) : fs, new T.Color(V.theme.accent).getHex(), 0.35);   // 2.624.0: the theme's accent
      const parts = !!(root.PPBrep && root.PPBrep.picked().length);   // 3.197.0: a face / edge / corner picked (➤ Select) - only that lights up, not the whole solid
      if (softSel.size && !parts) add(softSel, new T.Color(V.theme.accent).getHex(), 0.16);
      if (hov && hov.face && (!fs.has(hov.face) || softSel.has(hov.face))) add(new Set(region(hov.face)), new T.Color(V.theme.text).getHex(), 0.18);   // 3.196.0: the whole face lit, not one triangle (a picked solid's too)
      const lp = [], lps = [];
      // 3.163.0: a picked SOFT group (a 🧊 solid, an import) outlines only its drawn edges, hidden ones behind it - not every triangle
      const softG = new Set((M.g || []).filter((x) => x.soft).map((x) => x.id)), shown = softG.size ? new Set(edges.map((x) => x.key)) : null;
      if (!parts) M.f.forEach((F) => { if (fs.has(F.id)) { const sf = softG.has(F.grp); F.loops.forEach((l) => G().loopEdges(l).forEach(([a, b]) => { if (sf && !shown.has(G().edgeKey(a, b))) return; const A = M.v[a], B = M.v[b]; (sf ? lps : lp).push(A[0], A[1], A[2], B[0], B[1], B[2]); })); } });
      if (lps.length) { const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(lps, 3)); over.add(new T.LineSegments(lg, mat("LineBasicMaterial", { color: new T.Color(V.theme.accent).getHex(), depthTest: true }))); }
      M.e.forEach((E) => { if (es.has(E.id)) { const A = M.v[E.a], B = M.v[E.b]; lp.push(A[0], A[1], A[2], B[0], B[1], B[2]); } });
      if (hov && hov.edge) { const E = edges.find((x) => x.key === hov.edge); if (E) { const A = M.v[E.a], B = M.v[E.b]; lp.push(A[0], A[1], A[2], B[0], B[1], B[2]); } }
      (V.sel.k || []).forEach((k) => { const [a, b] = String(k).split("_").map(Number), A = M.v[a], B = M.v[b]; if (A && B) lp.push(A[0], A[1], A[2], B[0], B[1], B[2]); });   // 2.625.0: picked edges
      const vp = []; (V.sel.p || []).forEach((i) => { const q = M.v[i]; if (q) vp.push(q[0], q[1], q[2]); });                                                        // picked corners
      if (hov && hov.vertex != null && M.v[hov.vertex]) { const q = M.v[hov.vertex]; vp.push(q[0], q[1], q[2]); }
      if (vp.length) { const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(vp, 3)); over.add(new T.Points(pg, mat("PointsMaterial", { color: new T.Color(V.theme.accent).getHex(), size: 9, sizeAttenuation: false, depthTest: false }))); }
      if (lp.length) { const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(lp, 3)); over.add(new T.LineSegments(lg, mat("LineBasicMaterial", { color: new T.Color(V.theme.accent).getHex(), depthTest: false }))); }
      clipMats(over);                                                    // 3.164.0: the selection is cut with the model
    }

    /* ---- the mouse in the scene */
    const rc = new T.Raycaster();
    function ndc(ev) { const r = R.domElement.getBoundingClientRect(); return new T.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); }
    function ray(ev) { cam.updateMatrixWorld(); rc.setFromCamera(ndc(ev), cam); const o = rc.ray.origin, d = rc.ray.direction; return { o: [o.x, o.y, o.z], d: [d.x, d.y, d.z] }; }
    // 3.559.0: the canvas's place is asked for once in 30 ms, not for every edge of the model (0.7 s a click on an airliner)
    let box0 = null, boxT = 0; const boxNow = () => { const t = performance.now(); if (!box0 || t - boxT > 30) { box0 = R.domElement.getBoundingClientRect(); boxT = t; cam.updateMatrixWorld(); } return box0; };
    function screen(p) { const r = boxNow(), v = new T.Vector3(p[0], p[1], p[2]).project(cam); return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height, v.z]; }
    function mouse(ev) { const r = R.domElement.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
    function hitFace(ev, grp) {
      cam.updateMatrixWorld(); rc.setFromCamera(ndc(ev), cam);      // 2.624.0: a camera moved since the last frame (not drawn yet) is picked where it is now
      const hits = rc.intersectObjects(faceMeshes.filter((m) => m.visible || V.styleName === "wire"), false);
      let first = null;
      for (const h of hits) {
        if (!kept([h.point.x, h.point.y, h.point.z])) continue;           // 3.164.0: cut away by the section - not there to click
        const fid = h.object.userData.tri2f[h.faceIndex]; const F = G().face(V.M, fid); if (!F) continue;
        if (grp !== undefined && grp !== null && F.grp !== grp) continue;
        const r = { face: fid, point: [h.point.x, h.point.y, h.point.z], n: G().faceNormal(V.M, F), dist: h.distance, grp: F.grp };
        if (!first) { first = r; if (F.grp == null) break; continue; }
        // 3.205.0 (Tim: "if a shape is drawn on a face in sketcher it is not selectable i can only select the complete face"): a
        // shape drawn ON a solid's / a group's face lies at the same depth - the drawn (loose) face wins the tie
        if (h.distance - first.dist > Math.max(1e-6, first.dist * 1e-6)) break;
        if (F.grp == null) { first = r; break; }
      }
      if (first) delete first.grp;
      return first;
    }
    const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    /** 3.180.0: is the point in sight - no face of the model in front of it (see-through styles: always) */
    function seen(p) {
      if (V.styleName === "wire" || V.styleName === "xray") return true;
      const r = R.domElement.getBoundingClientRect(), s = screen(p), e = { clientX: r.left + s[0], clientY: r.top + s[1] }, h = hitFace(e);
      if (!h) return true;
      const o = rc.ray.origin, dv = rc.ray.direction, t = (p[0] - o.x) * dv.x + (p[1] - o.y) * dv.y + (p[2] - o.z) * dv.z;
      return h.dist >= t - (1e-3 * Math.abs(t) + 1e-5);
    }
    function segScreenDist(m, A, B) {
      const a = screen(A), b = screen(B); if (a[2] > 1 || b[2] > 1) return { d: Infinity, t: 0 };
      const ab = [b[0] - a[0], b[1] - a[1]], L = ab[0] * ab[0] + ab[1] * ab[1]; let t = L ? ((m[0] - a[0]) * ab[0] + (m[1] - a[1]) * ab[1]) / L : 0; t = Math.max(0, Math.min(1, t));
      return { d: d2(m, [a[0] + ab[0] * t, a[1] + ab[1] * t]), t };
    }
    function closestOnSegToRay(A, B, r) {
      const g = G(), d1 = g.v3.sub(B, A), L = g.v3.len(d1); if (L < 1e-12) return A;
      const c = g.linesClosest(A, d1, r.o, r.d); const t = Math.max(0, Math.min(1, c.t)); return g.v3.add(A, g.v3.mul(d1, t));
    }
    const inGroup = (x, o) => !(o && o.group !== undefined && o.group !== null) || x.grp === o.group;
    function pick(ev, o) {
      const M = V.M, m = mouse(ev);
      let best = null;
      edges.forEach((E) => { if (!inGroup(E, o)) return; const s = segScreenDist(m, M.v[E.a], M.v[E.b]); if (s.d < 6 && (!best || s.d < best.d) && kept(G().v3.add(M.v[E.a], G().v3.mul(G().v3.sub(M.v[E.b], M.v[E.a]), s.t)))) best = { d: s.d, E }; });
      const hf = hitFace(ev, o && o.group);
      if (best) {                                        // a line near the mouse - unless a face is clearly in front of it
        const r = ray(ev), p = closestOnSegToRay(M.v[best.E.a], M.v[best.E.b], r);
        if (!hf || G().v3.len(G().v3.sub(p, r.o)) <= hf.dist + 1e-3) return { edge: best.E.key, line: best.E.line || null, faceOfEdge: best.E.face || null, point: p, grp: best.E.grp };
      }
      if (hf) { const F = G().face(M, hf.face); return { face: hf.face, point: hf.point, n: hf.n, grp: F ? F.grp : null }; }
      return null;
    }
    function planeHit(r, n, p) { const g = G(), den = g.v3.dot(n, r.d); if (Math.abs(den) < 1e-9) return null; const t = g.v3.dot(g.v3.sub(p, r.o), n) / den; return t > 0 ? g.v3.add(r.o, g.v3.mul(r.d, t)) : null; }
    /** 3.556.0: looking straight from the front or the side (level) the ground is only a line: what is drawn there goes on the
     *  upright plane that faces you (through the last point, else through the origin), not edge-on onto the ground */
    function levelPlane(from) {
      const d = cam.getWorldDirection(new T.Vector3()); if (Math.abs(d.z) > 0.005) return null;
      const side = Math.abs(d.x) > Math.abs(d.y); if (Math.max(Math.abs(d.x), Math.abs(d.y)) < 0.9999) { const n = G().v3.norm([-d.x, -d.y, 0]); return { n, p: from || [0, 0, 0], name: "Upright plane" }; }
      return { n: side ? [d.x > 0 ? -1 : 1, 0, 0] : [0, d.y > 0 ? -1 : 1, 0], p: from || [0, 0, 0], name: side ? "Side plane" : "Front plane" };
    }
    function snap(ev, o) {
      const opt = o || {}, M = V.M, g = G(), m = mouse(ev), r = ray(ev);
      const found = (p, kind, extra) => Object.assign({ p, kind, label: kind, color: SNAP[kind] || "#444" }, extra || {});
      if (opt.lock != null && opt.from) {                                      // an axis kept: the point on it
        const a = AX[opt.lock], c = g.linesClosest(opt.from, a.dir, r.o, r.d);
        return found(c.point, a.label, { color: a.color, axis: opt.lock });
      }
      // 3.557.0: free (Alt held) - no corner, middle, axis or edge pulls: small things close together could not be drawn apart
      if (opt.free) {
        if (opt.plane) { const p = planeHit(r, opt.plane.n, opt.plane.p); if (p) return found(p, "On Plane", { n: opt.plane.n }); }
        const h = hitFace(ev, opt.group), F = h && opt.skip && g.face(M, h.face); if (h && !(F && F.loops.some((l) => l.some((i) => opt.skip.has(i))))) return found(h.point, "On Face", { face: h.face, n: h.n });
        const L = levelPlane(opt.from), a = L && planeHit(r, L.n, L.p); if (a && (V.isOrtho || !planeHit(r, [0, 0, 1], [0, 0, 0]))) return found(a, "On " + L.name, { n: L.n });
        return found(planeHit(r, [0, 0, 1], [0, 0, 0]) || g.v3.add(r.o, g.v3.mul(r.d, 10)), "On Ground", { n: [0, 0, 1] });
      }
      // endpoints + midpoints
      let best = null;
      const usedV = new Set(); edges.forEach((E) => { if (inGroup(E, opt)) { usedV.add(E.a); usedV.add(E.b); } });
      // 3.180.0: only a corner / middle you can SEE - one hidden behind a face (the far side of a box) took the click from the
      // face you were drawing on (Tim: "drawing tools fail after first use" - a rect on a pushed box's top went nowhere)
      const near = (list) => { list.sort((x, y) => x.d - y.d); for (let k = 0; k < list.length && k < 6; k++) if (seen(list[k].p)) return list[k]; return null; };
      let cand = [];
      const skip = opt.skip || null, skipE = (E) => !!(skip && (skip.has(E.a) || skip.has(E.b)));   // 3.198.0: what is being moved live never snaps to itself
      usedV.forEach((i) => { if (skip && skip.has(i)) return; const s = screen(M.v[i]); if (s[2] > 1 || !kept(M.v[i])) return; const d = d2(m, s); if (d < 10) cand.push({ d, p: M.v[i], kind: "Endpoint" }); });
      best = near(cand);
      if (!best) { cand = []; edges.forEach((E) => { if (!inGroup(E, opt) || skipE(E)) return; const mid = g.v3.mul(g.v3.add(M.v[E.a], M.v[E.b]), 0.5), s = screen(mid); if (s[2] > 1 || !kept(mid)) return; const d = d2(m, s); if (d < 9) cand.push({ d, p: mid, kind: "Midpoint" }); }); best = near(cand); }
      if (!best) { const so = screen([0, 0, 0]), d0 = d2(m, so); if (so[2] <= 1 && d0 < 10) best = { d: d0, p: [0, 0, 0], kind: "Origin" }; }
      (opt.extra || []).forEach((x) => { const s = screen(x.p); const d = d2(m, s); if (d < 10 && (!best || d < best.d)) best = { d, p: x.p, kind: x.kind || "Center" }; });
      if (best) return found(best.p, best.kind);
      // the red / green / blue axes through the last point
      if (opt.from) {
        let ax = null;
        AX.forEach((a, i) => { const c = g.linesClosest(opt.from, a.dir, r.o, r.d), s = screen(c.point), d = d2(m, s); if (d < 12 && Math.abs(c.t) > 1e-6 && (!ax || d < ax.d)) ax = { d, p: c.point, i }; });
        if (ax) return found(ax.p, AX[ax.i].label, { color: AX[ax.i].color, axis: ax.i });
      }
      // on an edge / a face
      let be = null;
      edges.forEach((E) => { if (!inGroup(E, opt) || skipE(E)) return; const s = segScreenDist(m, M.v[E.a], M.v[E.b]); if (s.d < 6 && (!be || s.d < be.d)) be = { d: s.d, E }; });
      let hf = hitFace(ev, opt.group); if (hf && skip) { const F = g.face(M, hf.face); if (F && F.loops.some((l) => l.some((i) => skip.has(i)))) hf = null; }
      if (be) { const p = closestOnSegToRay(M.v[be.E.a], M.v[be.E.b], r); if (!hf || g.v3.len(g.v3.sub(p, r.o)) <= hf.dist + 1e-3) return found(p, "On Edge", { edge: be.E.key }); }
      // 2.667.0: onto a construction line (ppcons.js sets V.guides) - where two meet first
      if (V.guides && V.guides.length) {
        let bg = null;
        V.guides.forEach((L) => { const c = g.linesClosest(L.a, L.d, r.o, r.d), sc = screen(c.point); if (sc[2] > 1) return; const d = d2(m, sc); if (d < 7 && (!bg || d < bg.d)) bg = { d, p: c.point, L }; });
        if (bg) {
          let x = null;
          V.guides.forEach((L2) => { if (L2 === bg.L || x || Math.abs(g.v3.dot(L2.d, bg.L.d)) > 0.9999) return; const c1 = g.linesClosest(bg.L.a, bg.L.d, L2.a, L2.d).point, c2 = g.linesClosest(L2.a, L2.d, bg.L.a, bg.L.d).point; if (g.v3.len(g.v3.sub(c1, c2)) < 1e-4) { const sc = screen(c1); if (sc[2] <= 1 && d2(m, sc) < 10) x = c1; } });
          if (x) return found(x, "Guide Crossing");
          if (!hf || g.v3.len(g.v3.sub(bg.p, r.o)) <= hf.dist + 1e-3) return found(bg.p, "On Guide");
        }
      }
      if (opt.plane) { const p = planeHit(r, opt.plane.n, opt.plane.p); if (p) return found(p, "On Plane", { n: opt.plane.n }); }
      if (hf) return found(hf.point, "On Face", { face: hf.face, n: hf.n });
      const LP = levelPlane(opt.from), q = LP && planeHit(r, LP.n, LP.p); if (q && (V.isOrtho || !planeHit(r, [0, 0, 1], [0, 0, 0]))) return found(q, "On " + LP.name, { n: LP.n });
      const p = planeHit(r, [0, 0, 1], [0, 0, 0]) || g.v3.add(r.o, g.v3.mul(r.d, 10));
      return found(p, "On Ground", { n: [0, 0, 1] });
    }

    /* ---- the tool's rubber band */
    function preview(o) {
      clear(prev);
      const p = o || {};
      const seg = (list, color, dashed) => {
        if (!list || !list.length) return;
        const pos = []; list.forEach(([a, b]) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2]));
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        const L = new T.LineSegments(geo, dashed ? mat("LineDashedMaterial", { name: "pp-prev", color, dashSize: 0.08, gapSize: 0.06, depthTest: false }) : mat("LineBasicMaterial", { name: "pp-prev", color, depthTest: false }));
        if (dashed) L.computeLineDistances(); L.renderOrder = 10; prev.add(L);
      };
      seg(p.lines, p.color || 0x111111, false);
      (p.dashed || []).forEach((d) => seg([d.seg], d.color || 0x888888, true));
      if (p.faces && p.faces.length) {
        const pos = []; p.faces.forEach((t) => t.forEach((q) => pos.push(q[0], q[1], q[2])));
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        const mesh = new T.Mesh(geo, mat("MeshBasicMaterial", { name: "pp-prev", color: p.faceColor || 0x2563eb, transparent: true, opacity: 0.25, side: T.DoubleSide, depthTest: false })); mesh.renderOrder = 9; prev.add(mesh);
      }
      if (p.marker) {
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(p.marker.p, 3));
        const pts = new T.Points(geo, mat("PointsMaterial", { name: "pp-prev", color: p.marker.color || "#16a34a", size: 9, sizeAttenuation: false, depthTest: false })); pts.renderOrder = 11; prev.add(pts);
      }
      if (p.tip && p.tipAt) { const s = screen(p.tipAt); tip.textContent = p.tip; tip.style.left = Math.round(s[0] + 14) + "px"; tip.style.top = Math.round(s[1] + 10) + "px"; tip.style.display = "block"; }
      else tip.style.display = "none";
      draw();
    }

    /* ---- the camera */
    function fitBox() {
      const M = V.M; let xb = V.extraBox ? V.extraBox() : null;
      // 2.985.0: + what other parts put in the scene (the DAZ characters - ppdazscene.js) - Zoom extents and the ✨ Photo's depth reach them
      for (const f of V.moreBoxes || []) { let b2 = null; try { b2 = f(); } catch (e) { /* fine */ } if (b2 && b2.min.every(Number.isFinite) && b2.max.every(Number.isFinite)) xb = xb ? { min: [0, 1, 2].map((k) => Math.min(xb.min[k], b2.min[k])), max: [0, 1, 2].map((k) => Math.max(xb.max[k], b2.max[k])) } : b2; }
      let b = M && M.v.length ? G().bbox(M) : xb || { min: [-2, -2, 0], max: [2, 2, 2] };
      if (xb && M && M.v.length) b = { min: [0, 1, 2].map((k) => Math.min(b.min[k], xb.min[k])), max: [0, 1, 2].map((k) => Math.max(b.max[k], xb.max[k])) };
      const c = G().v3.mul(G().v3.add(b.min, b.max), 0.5), r = Math.max(0.02, G().v3.len(G().v3.sub(b.max, b.min)) / 2);   // 3.367.0: was 1 m at least - a 10 cm sheet metal part stayed a speck; 2 cm (the near plane is 1 cm)
      if (!c.every(Number.isFinite) || !Number.isFinite(r)) { diag("the model's size is not a number (a bad corner / light / piece) - framed round the origin instead"); return { c: [0, 0, 1], r: 6 }; }   // 2.639.2
      return { c, r };
    }
    function view(name) {
      const { c, r } = fitBox(), vf = persp.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * persp.aspect), D = r / Math.sin(Math.min(vf, hf) / 2) * 1.2;
      const dirs = { iso: [1, -1.3, 0.9], top: [0, -1e-4, 1], bottom: [0, -1e-4, -1], front: [0, -1, 0], back: [0, 1, 0], left: [-1, 0, 0], right: [1, 0, 0] };   // 3.194.0: + bottom (the gizmo's -Z)
      const d = G().v3.norm(dirs[name] || dirs.iso);
      controls.target.set(c[0], c[1], c[2]);
      [persp, ortho].forEach((k) => { k.position.set(c[0] + d[0] * D, c[1] + d[1] * D, c[2] + d[2] * D); k.lookAt(c[0], c[1], c[2]); });
      ortho.userData.k = r * 1.3 / Math.min(1, persp.aspect); ortho.zoom = 1; size();
      controls.update(); draw();
    }
    /** 2.663.0: ⊥ Look at - straight at a plane: the eye along its normal d from the centre c, r (m) round it filling the view */
    function lookAlong(d0, c, r) {
      let d = G().v3.norm(d0); if (Math.abs(d[2]) > 0.999) d = G().v3.norm([0, -1e-4 * Math.sign(d[2] || 1), d[2]]);
      const vf = persp.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * persp.aspect), rr = Math.max(0.3, +r || 2), D = rr / Math.sin(Math.min(vf, hf) / 2) * 1.2;
      controls.target.set(c[0], c[1], c[2]);
      [persp, ortho].forEach((k) => { k.position.set(c[0] + d[0] * D, c[1] + d[1] * D, c[2] + d[2] * D); k.lookAt(c[0], c[1], c[2]); });
      ortho.userData.k = rr * 1.3 / Math.min(1, persp.aspect); ortho.zoom = 1; size();
      controls.update(); draw();
    }
    /** 2.648.0: ⊡ the box {min, max} fills the view (the way it looks now kept) */
    function frameBox(b) {
      if (!b || !b.min || !b.max) return extents();
      const c = G().v3.mul(G().v3.add(b.min, b.max), 0.5), r = Math.max(b.least || 0.4, G().v3.len(G().v3.sub(b.max, b.min)) / 2);   // 3.542.0: least - a calibrated picture may be 5 cm
      if (!c.every(Number.isFinite) || !Number.isFinite(r)) return extents();
      return extents({ c, r });
    }
    /** 2.648.0 (Tim: "shift + drag foward = zoom in, shift + drag back = zoom out"): f > 1 = closer, round the screen point
        (sx, sy px from the view's top-left) - it stays under the pointer (perspective: the eye moves toward it; parallel /
        the floorplan: the zoom) */
    // 2.984.0: ← / → turn the view around the up (Z) axis through what it looks at - the "orbit on the xy plane" of the arrow keys
    function orbitZ(rad) {
      if (!Number.isFinite(rad) || !rad) return;
      const t = controls.target, c = Math.cos(rad), s = Math.sin(rad);
      const turn = (v) => { const x = v.x - t.x, y = v.y - t.y; v.x = t.x + x * c - y * s; v.y = t.y + x * s + y * c; };
      turn(persp.position); if (ortho.position) turn(ortho.position);
      if (Math.hypot(cam.position.x - t.x, cam.position.y - t.y) < 1e-6) cam.up.applyAxisAngle(new T.Vector3(0, 0, 1), rad);   // straight down: turn the picture
      controls.update(); draw();
    }
    // 2.986.0: the arrow keys' pan - the view slides a fraction of its own height / width (fx right, fy up), camera + target together
    function panBy(fx, fy) {
      if (!Number.isFinite(fx) || !Number.isFinite(fy) || (!fx && !fy)) return;
      cam.updateMatrixWorld();
      const r = R.domElement.getBoundingClientRect(), asp = r.width && r.height ? r.width / r.height : 1;
      const h = cam === persp ? 2 * cam.position.distanceTo(controls.target) * Math.tan(cam.fov * Math.PI / 360) : (cam.top - cam.bottom) / (cam.zoom || 1);
      const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      const d = right.multiplyScalar(fx * h * asp).add(up.multiplyScalar(fy * h));
      cam.position.add(d); controls.target.add(d); if (cam !== persp) persp.position.add(d); else ortho.position.add(d);
      controls.update(); draw();
    }
    function zoomAt(f, sx, sy) {
      if (!(f > 0) || !Number.isFinite(f)) return;
      const r = R.domElement.getBoundingClientRect(), x = sx == null ? r.width / 2 : sx, y = sy == null ? r.height / 2 : sy;
      cam.updateMatrixWorld(); rc.setFromCamera(new T.Vector2(x / r.width * 2 - 1, -(y / r.height) * 2 + 1), cam);
      const dir = new T.Vector3(); cam.getWorldDirection(dir);
      const t0 = controls.target.clone(), den = rc.ray.direction.dot(dir);
      let P = t0.clone();
      if (Math.abs(den) > 1e-6) { const k = t0.clone().sub(rc.ray.origin).dot(dir) / den; if (k > 0) P = rc.ray.origin.clone().add(rc.ray.direction.clone().multiplyScalar(k)); }
      if (cam === persp) {
        const d0 = cam.position.distanceTo(t0), d1 = d0 / f;
        if ((f > 1 && d1 < 0.05) || (f < 1 && d1 > 5000)) return;                          // not through the target, not lost in the sky
      } else {
        const z1 = cam.zoom * f; if (z1 < 0.002 || z1 > 2000) return;
        ortho.zoom = z1; ortho.updateProjectionMatrix();
      }
      const toP = (v) => v.sub(P).multiplyScalar(1 / f).add(P);
      if (cam === persp) { toP(cam.position); toP(controls.target); }
      else { const d = controls.target.clone(); toP(controls.target); cam.position.add(controls.target.clone().sub(d)); }
      controls.update(); draw();
    }
    /** left = pixels of the view a panel covers on its left: the model is put into the middle of what is free (3.576.0) */
    function extents(fixed, left) {
      let { c, r } = fixed || fitBox(); const dir = G().v3.norm(G().v3.sub([cam.position.x, cam.position.y, cam.position.z], [controls.target.x, controls.target.y, controls.target.z]));
      const vf = persp.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * persp.aspect);   // a narrow docker: its width decides
      let D = r / Math.sin(Math.min(vf, hf) / 2) * 1.15; const vw = (V.canvas && V.canvas.clientWidth) || 0, in0 = left > 0 && vw > 0 ? Math.min(left, 0.6 * vw) : 0;
      if (in0) { const fr = 1 - in0 / vw, hf1 = 2 * Math.atan(Math.tan(hf / 2) * fr); D = r / Math.sin(Math.min(vf, hf1) / 2) * 1.02; const n = Math.hypot(dir[0], dir[1]) || 1, off = Math.tan(hf / 2) * D * in0 / vw; if (Math.hypot(dir[0], dir[1]) > 1e-3) c = [c[0] + dir[1] / n * off, c[1] - dir[0] / n * off, c[2]]; }
      controls.target.set(c[0], c[1], c[2]);
      [persp, ortho].forEach((k) => k.position.set(c[0] + dir[0] * D, c[1] + dir[1] * D, c[2] + dir[2] * D));
      ortho.userData.k = r * 1.2 / Math.min(1, persp.aspect); ortho.zoom = 1; size(); controls.update(); draw();
    }
    function setOrtho(on) {
      V.isOrtho = !!on; const from = cam, to = on ? ortho : persp;
      to.position.copy(from.position); to.quaternion.copy(from.quaternion);
      if (on) { const dist = from.position.distanceTo(controls.target); ortho.userData.k = Math.max(0.5, dist * Math.tan((persp.fov * Math.PI / 180) / 2)); ortho.zoom = 1; }
      cam = to; controls.object = cam; size(); controls.update(); draw();
    }
    function setStyle(s) { V.styleName = ["edges", "shaded", "wire", "xray", "mono"].includes(s) ? s : "edges"; rebuild(); }
    /** 3.556.0: the shadows reach a model that is bigger than a house (the sun stood 17 m up and lit 60 m round the middle: a 46 m
     *  airliner had half a shadow) - the same direction, further away, its light as wide as the model */
    function fitSun() {
      if (!R.shadowMap.enabled) return; const { c, r } = fitBox(), big = Math.hypot(c[0], c[1], c[2]) + r > 25, w = big ? r * 1.15 + 2 : 30, D = big ? r * 2 + 20 : 1, o = big ? c : [0, 0, 0], q = big ? G().v3.norm([8, -6, 14]) : [8, -6, 14], cam0 = sun.shadow.camera;
      sun.position.set(o[0] + q[0] * D, o[1] + q[1] * D, o[2] + q[2] * D); sun.target.position.set(o[0], o[1], o[2]); sun.target.updateMatrixWorld();
      cam0.left = cam0.bottom = -w; cam0.right = cam0.top = w; cam0.far = big ? D + r * 3 + 50 : 200; cam0.updateProjectionMatrix(); sun.shadow.normalBias = big ? Math.max(0.03, w / 1024) : 0.03;
    }
    function shadows(on) { R.shadowMap.enabled = !!on; sun.castShadow = !!on; ground.visible = !!on; fitSun(); faceMeshes.forEach((m) => { m.material.needsUpdate = true; }); rebuild(); }
    /** 3.559.0: which groups / 🧊 solids are to be seen from here: Map(group id -> how many of a 256-wide picture's pixels are it) - ✨ Photo names only
     *  those (an airliner's fuel tanks and cabin floor are in the model and not in the picture) */
    function inView() {
      const out = new Map(), M = V.M; if (!M || !faceMeshes.length) return out;
      const grp = new Map(M.f.map((F) => [F.id, F.grp || 0])), ids = [], ix = new Map(), S2 = new T.Scene(), W = 256, H = Math.max(16, Math.round(W * (R.domElement.height || 9) / (R.domElement.width || 16)));
      const mt = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: "attribute vec3 who; varying vec3 vW; void main(){ vW = who; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec3 vW; void main(){ gl_FragColor = vec4(vW, 1.0); }" }), geos = [];
      faceMeshes.forEach((m) => {
        if (!m.visible || !m.userData.tri2f) return;
        const who = new Float32Array(m.userData.tri2f.length * 9);
        m.userData.tri2f.forEach((f, t) => { const g = grp.get(f) || 0; if (!ix.has(g)) { ids.push(g); ix.set(g, ids.length); } const n = ix.get(g), a = (n & 255) / 255, b = (n >> 8) / 255; for (let k = 0; k < 9; k += 3) { who[9 * t + k] = a; who[9 * t + k + 1] = b; } });
        const g2 = new T.BufferGeometry(); g2.setAttribute("position", m.geometry.getAttribute("position")); g2.setAttribute("who", new T.BufferAttribute(who, 3)); const x = new T.Mesh(g2, mt); x.frustumCulled = false; x.applyMatrix4(m.matrixWorld); S2.add(x); geos.push(g2);
      });
      (V.instMeshes || []).forEach((im) => { const g = im.userData.gid0, n0 = im.geometry.getAttribute("position").count, who = new Float32Array(n0 * 3); if (!ix.has(g)) { ids.push(g); ix.set(g, ids.length); } const n = ix.get(g); for (let k = 0; k < who.length; k += 3) { who[k] = (n & 255) / 255; who[k + 1] = (n >> 8) / 255; } const g2 = new T.BufferGeometry(); g2.setAttribute("position", im.geometry.getAttribute("position")); g2.setAttribute("who", new T.BufferAttribute(who, 3)); geos.push(g2); for (let i = 0; i < im.count; i++) { const x = new T.Mesh(g2, mt), q = new T.Matrix4(); im.getMatrixAt(i, q); x.frustumCulled = false; x.applyMatrix4(q); S2.add(x); } });
      const rt = new T.WebGLRenderTarget(W, H), px = new Uint8Array(W * H * 4), was = R.getRenderTarget(), cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha();
      try { setNear(); R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(S2, cam); R.readRenderTargetPixels(rt, 0, 0, W, H, px); } finally { R.setRenderTarget(was); R.setClearColor(cc, ca); rt.dispose(); mt.dispose(); geos.forEach((g) => { g.deleteAttribute("position"); g.dispose(); }); draw(); }
      for (let i = 0; i < px.length; i += 4) { const n = px[i] + 256 * px[i + 1]; if (px[i + 3] && n) { const g = ids[n - 1]; out.set(g, (out.get(g) || 0) + 1); } }
      return out;
    }
    /** 3.570.0 (Tim: "is there a way to prompt the image editor with only what's visible … it is putting random unwanted furniture that is not in the drawings into the generated image"): what of the
     *  building is to be seen from here -> {n: Map("item:12" / "op:3" / "room:2:floor" … -> pixels of a 512-wide picture), cols: Map(colour or material -> pixels), all}. Window glass counts as closed:
     *  what stands behind it is not named. The section's cut is taken into account */
    function archSeen() {
      const A = V.archView, B = A && A.meshes, out = { n: new Map(), cols: new Map(), all: 0 }; if (!B || !B.length) return out;
      const ids = [], ix = new Map(), S2 = new T.Scene(), W = 512, H = Math.max(16, Math.round(W * (R.domElement.height || 9) / (R.domElement.width || 16))), own = [], geos = [], idOf = (key, col) => { const k = key + "\n" + (col || ""); if (!ix.has(k)) { ids.push([key, col]); ix.set(k, ids.length); } return ix.get(k); };
      const mk = (one) => { const m = new T.ShaderMaterial({ side: T.DoubleSide, clipping: true, clippingPlanes: V.clip || null, uniforms: { one: { value: one ? new T.Vector3((one & 255) / 255, (one >> 8) / 255, 0) : new T.Vector3(-1, 0, 0) } }, vertexShader: "#include <clipping_planes_pars_vertex>\nattribute vec3 who; varying vec3 vW; void main(){ vW = who; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <clipping_planes_vertex>\n}", fragmentShader: "#include <clipping_planes_pars_fragment>\nuniform vec3 one; varying vec3 vW; void main(){\n#include <clipping_planes_fragment>\ngl_FragColor = vec4(one.x < 0.0 ? vW : one, 1.0); }" }); own.push(m); return m; };
      const all = mk(0), put = (geo, mt, mx) => { const x = new T.Mesh(geo, mt); x.frustumCulled = false; x.matrixAutoUpdate = false; x.matrix.copy(mx); S2.add(x); };
      B.forEach((m) => { if (!m.visible) return; const t2 = m.userData.t2, who = new Float32Array(t2.length * 9); t2.forEach((t, i) => { const g = A.tags[t] || {}, n = idOf([g.ak, g.ak === "wall" ? g.room : g.id, g.part].filter((x) => x != null).join(":"), m.userData.col); for (let k = 0; k < 9; k += 3) { who[9 * i + k] = (n & 255) / 255; who[9 * i + k + 1] = (n >> 8) / 255; } }); const g2 = new T.BufferGeometry(); g2.setAttribute("position", m.geometry.getAttribute("position")); g2.setAttribute("who", new T.BufferAttribute(who, 3)); geos.push(g2); put(g2, all, m.matrixWorld); });
      buildings().forEach((g) => { if (g.name === "pp-arch") return; g.children.forEach((c) => { const t = c.userData.tag; if (!t || !c.visible) return; const mt = mk(idOf(t.ak + ":" + t.id, "")); c.updateMatrixWorld(true); c.traverse((o) => { if (o.isMesh && o.visible && o.geometry && !o.isInstancedMesh) put(o.geometry, mt, o.matrixWorld); }); }); });
      faceMeshes.forEach((m) => { if (m.visible) put(m.geometry, mk(idOf("shape", "")), m.matrixWorld); });
      const rt = new T.WebGLRenderTarget(W, H), px = new Uint8Array(W * H * 4), was = R.getRenderTarget(), cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha();
      try { setNear(); R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(S2, cam); R.readRenderTargetPixels(rt, 0, 0, W, H, px); } finally { R.setRenderTarget(was); R.setClearColor(cc, ca); rt.dispose(); own.forEach((m) => m.dispose()); geos.forEach((g) => { g.deleteAttribute("position"); g.dispose(); }); draw(); }
      for (let i = 0; i < px.length; i += 4) { const n = px[i] + 256 * px[i + 1]; if (!px[i + 3] || !n || !ids[n - 1]) continue; const [k, c] = ids[n - 1]; out.all++; out.n.set(k, (out.n.get(k) || 0) + 1); if (c) out.cols.set(c, (out.cols.get(c) || 0) + 1); } return out;
    }
    function shot(w, h, o) {
      o = o || {};
      const keep = new T.Vector2(); R.getSize(keep);
      const showGrid = !o.clean && !V.originHidden;
      grid.visible = showGrid; axes.visible = showGrid; prev.visible = false; over.visible = !o.clean;
      const hid = (V.hideOnShot || []).filter((x) => x.visible); if (o.clean) hid.forEach((x) => { x.visible = false; });
      const pa = persp.aspect, ol = [ortho.left, ortho.right];
      R.setSize(w, h, false); persp.aspect = w / h; persp.updateProjectionMatrix();
      const k = ortho.userData.k || 10; ortho.left = -k * w / h; ortho.right = k * w / h; ortho.updateProjectionMatrix();
      // 2.629.0: o.camera - a camera of the model's (its own pose / lens), else the view's
      const C = o.camera || cam; if (o.camera) { C.aspect = w / h; C.updateProjectionMatrix(); C.updateMatrixWorld(); }
      // 2.989.0: a clear background = no sky / backdrop and no ground either (the model alone, for the image editor)
      const tr0 = o.transparent ? { bg: scene.background, gr: ground.visible } : null;
      if (o.transparent) { R.setClearColor(0x000000, 0); scene.background = null; ground.visible = false; }
      const fill0 = o.fill != null ? { bg: scene.background, gr: ground.visible } : null;   // 2.990.0: a flat colour round the model (no sky / backdrop / ground)
      // 2.627.0: a PHOTO source (no lines, shadows, a daylight sky) / a DEPTH map (near = white, far = black) for the edit model
      // 2.629.0: + a NORMAL map; o.camera's depth is linear (0.3 m .. the model's size) - the House builder's shader
      setNear(); const lines = [], hadSh = R.shadowMap.enabled, fit = { near: persp.near, far: persp.far };
      // 2.652.0: the model's backdrop / 360° sky (ppmatpick.js) - in the photo (fitted to the shot's shape), never in a depth / normal map
      const bg0 = scene.background; if (o.depth || o.normal || o.mask) scene.background = null; else if (bg0 && V.bgFit) V.bgFit(w / h);
      if (o.photo && bg0 && bg0 === gradTex) scene.background = null;   // 3.194.0: a ✨ photo keeps its own sky, not the view's gradient
      if (o.photo) { if (!hadSh) shadows(true); if (o.clear != null) scene.background = null; R.setClearColor(o.clear != null ? o.clear : 0xc9dcec, 1); }   // 3.322.0: o.clear - a studio colour (🎥 Render) instead of the sky
      if (fill0) { scene.background = null; ground.visible = false; R.setClearColor(o.fill, 1); }      // (shadows() rebuilds - the lines are hidden after it)
      if (o.photo || o.depth || o.normal || o.mask) scene.traverse((x) => { if ((x.isLine || x.isLineSegments || x.isPoints || x.isSprite) && x.visible) { lines.push(x); x.visible = false; } });
      const { c: bc, r: br } = fitBox();
      if (o.depth) {
        ground.visible = false; R.setClearColor(0x000000, 1);
        // 3.570.0: standing in or close to the model the depth picture was black all over (a perspective's depth from 1 cm on is all "far"): the same straight-line depth as a camera's then
        const dc = cam.position.distanceTo(new T.Vector3(bc[0], bc[1], bc[2])), close = !o.camera && cam === persp && dc < br * 2;
        if (o.camera || close) scene.overrideMaterial = new T.ShaderMaterial({ uniforms: { near: { value: close ? Math.max(0.3, dc - br) : 0.3 }, far: { value: close ? dc + br : Math.max(8, br * 2.4) } }, side: T.DoubleSide,
          vertexShader: "#include <common>\n#include <morphtarget_pars_vertex>\n#include <skinning_pars_vertex>\nvarying float vZ; void main(){\n#include <skinbase_vertex>\n#include <morphinstance_vertex>\n#include <begin_vertex>\n#include <morphtarget_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\nvZ = -mvPosition.z; }",   // 2.985.0: posed (skinned) DAZ characters too
          fragmentShader: "uniform float near; uniform float far; varying float vZ; void main(){ float d = clamp((vZ - near) / (far - near), 0.0, 1.0); float v = 1.0 - pow(d, 0.6); gl_FragColor = vec4(vec3(v), 1.0); }" });
        else {
          scene.overrideMaterial = new T.MeshDepthMaterial();
          const d = cam.position.distanceTo(new T.Vector3(bc[0], bc[1], bc[2]));
          if (cam === persp) { persp.near = Math.max(0.01, d - br * 1.05); persp.far = d + br * 1.05; persp.updateProjectionMatrix(); }
        }
      }
      if (o.normal) { ground.visible = false; scene.overrideMaterial = new T.MeshNormalMaterial({ side: T.DoubleSide }); R.setClearColor(0x8080ff, 1); }
      // 2.995.0: a SILHOUETTE (the model white on black) - the renderer has no alpha channel (alpha: false), so on a real GPU a
      // "transparent" clear came back opaque black; the model's coverage now comes from this, never from the drawing buffer's alpha
      const gr0 = ground.visible;
      if (o.mask) { ground.visible = false; R.setClearColor(0x000000, 1); scene.overrideMaterial = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }); }
      // 3.570.0: a cut model is cut in its depth, normals and outline as well (they showed it whole); the filled faces are the picture's alone
      const over1 = scene.overrideMaterial, secG = over1 ? scene.children.filter((x) => x.name === "pp-section" && x.visible) : []; if (over1 && V.clip) { over1.clippingPlanes = V.clip; if (over1.isShaderMaterial && !over1.clipping) { over1.clipping = true; over1.vertexShader = over1.vertexShader.replace("varying float vZ;", "#include <clipping_planes_pars_vertex>\nvarying float vZ;").replace("vZ = -mvPosition.z;", "\n#include <clipping_planes_vertex>\nvZ = -mvPosition.z;"); over1.fragmentShader = "#include <clipping_planes_pars_fragment>\n" + over1.fragmentShader.replace("void main(){", "void main(){\n#include <clipping_planes_fragment>\n"); } secG.forEach((x) => { x.visible = false; }); }
      R.render(scene, C); if (V.clip) secG.forEach((x) => { x.visible = true; });
      if (tr0) { scene.background = tr0.bg; ground.visible = tr0.gr; }
      if (fill0) { scene.background = fill0.bg; ground.visible = fill0.gr; }
      if (o.depth || o.normal || o.mask) { if (scene.overrideMaterial && scene.overrideMaterial.dispose) scene.overrideMaterial.dispose(); scene.overrideMaterial = null; persp.near = fit.near; persp.far = fit.far; persp.updateProjectionMatrix(); ground.visible = R.shadowMap.enabled; }
      if (o.mask) ground.visible = gr0;   // (the depth / normal clean-up above ties the ground to the shadows - the silhouette leaves it as it was)
      if (o.photo && !hadSh) shadows(false);
      scene.background = bg0; if (bg0 && V.bgFit) V.bgFit();
      lines.forEach((x) => { x.visible = true; });
      const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(R.domElement, 0, 0, w, h);
      R.setClearColor(V.clear != null ? V.clear : new T.Color(V.theme.bg).getHex(), 1); grid.visible = !V.originHidden; axes.visible = !V.originHidden; prev.visible = true; over.visible = true; hid.forEach((x) => { x.visible = true; });
      persp.aspect = pa; ortho.left = ol[0]; ortho.right = ol[1];
      R.setSize(keep.x, keep.y, false); size();
      if (o.transparent && !o.mask) {   // 2.995.0: the alpha from the silhouette (works with or without a drawing-buffer alpha)
        const m = shot(w, h, { clean: o.clean, camera: o.camera, mask: true }), g = c.getContext("2d"), d = g.getImageData(0, 0, w, h), md = m.getContext("2d").getImageData(0, 0, w, h).data;
        for (let i = 3; i < d.data.length; i += 4) d.data[i] = md[i - 3];
        g.putImageData(d, 0, 0);
      }
      return c;
    }
    /** 2.629.0: a 360° panorama (equirectangular W × W/2) from p, its middle facing yaw (degrees, clockwise seen from above) -
        the photo look (no lines, shadows, a daylight sky); the House builder's way (a cube camera + its shader), Z up */
    function pano(p, yaw, W) {
      W = W || 4096; const H = W / 2, keep = new T.Vector2(); R.getSize(keep);
      grid.visible = false; axes.visible = false; prev.visible = false; over.visible = false;
      const hid = (V.hideOnShot || []).filter((x) => x.visible); hid.forEach((x) => { x.visible = false; });
      const hadSh = R.shadowMap.enabled; if (!hadSh) shadows(true);
      const lines = []; scene.traverse((x) => { if ((x.isLine || x.isLineSegments || x.isPoints || x.isSprite) && x.visible) { lines.push(x); x.visible = false; } });
      const bg0 = scene.background; scene.background = new T.Color(0xc9dcec);
      const rt = new T.WebGLCubeRenderTarget(Math.min(2048, W / 4), { generateMipmaps: false }), cc = new T.CubeCamera(0.05, 500, rt);
      cc.position.set(p[0], p[1], p[2]); scene.add(cc); cc.update(R, scene); scene.remove(cc);
      const mat = new T.ShaderMaterial({ uniforms: { tCube: { value: rt.texture }, yaw: { value: (yaw || 0) * Math.PI / 180 } }, depthTest: false, depthWrite: false,
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: "uniform samplerCube tCube; uniform float yaw; varying vec2 vUv;"
          + "vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }"
          + "void main(){ float lon = -yaw - (vUv.x - 0.5) * 6.28318530718; float lat = (vUv.y - 0.5) * 3.14159265359;"
          + " vec3 d = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)); vec4 c = textureCube(tCube, d); gl_FragColor = vec4(toSRGB(c.rgb), 1.0); }" });
      const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat), sc = new T.Scene(); sc.add(quad);
      R.setSize(W, H, false); R.render(sc, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1));
      const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(R.domElement, 0, 0, W, H);
      rt.dispose(); mat.dispose(); quad.geometry.dispose(); scene.background = bg0;
      if (!hadSh) shadows(false);
      lines.forEach((x) => { x.visible = true; }); hid.forEach((x) => { x.visible = true; });
      grid.visible = !V.originHidden; axes.visible = !V.originHidden; prev.visible = true; over.visible = true;
      R.setSize(keep.x, keep.y, false); size();
      return c;
    }
    function state() { return { p: cam.position.toArray(), t: controls.target.toArray(), ortho: V.isOrtho, k: ortho.userData.k || 10, zoom: ortho.zoom }; }
    function restore(s) {
      if (!s || !Array.isArray(s.p)) return;
      if (!!s.ortho !== V.isOrtho) setOrtho(!!s.ortho);
      cam.position.fromArray(s.p); controls.target.fromArray(s.t || [0, 0, 0]); ortho.userData.k = s.k || 10; ortho.zoom = s.zoom || 1; size(); controls.update(); draw();
    }
    function leftDrag(mode) { controls.mouseButtons.LEFT = mode === "orbit" ? T.MOUSE.ROTATE : mode === "pan" ? T.MOUSE.PAN : mode === "zoom" ? T.MOUSE.DOLLY : -1; }   // 2.985.0: + 🔍 zoom

    V.parts = { model, over, prev, ground, axes, grid };   // 3.562.0: what the ray tracer leaves out (pprayrender.js)
    Object.assign(V, {
      R, scene, controls, canvas: R.domElement, cam: () => cam, hemi, sun, grid, ground, axes,   // 2.647.0: + axes (the floorplan hides them)
      setModel(M) { V.M = M; refitAll(); rebuild(); }, pano, rebuild, setSel(s) { V.sel = s || { f: [], e: [] }; paintSel(); draw(); }, inView, archSeen, reclip, pose, draw3: draw, setHover(h) { V.hover = h; paintSel(); draw(); },
      setGroup(gid) { V.group = gid || null; rebuild(); },
      ray, screen, pick, snap, levelPlane, seen, preview, tri, region, setClip, kept, model3: model, look, faceMeshes: () => faceMeshes, view, lookAlong, extents: (f, left) => extents(f, left), frameBox, zoomAt, orbitZ, panBy, diag, ortho: setOrtho, style: setStyle, shadows, shot, state, restore, leftDrag, size, draw, edges: () => edges,
    });
    size(); view("iso");
    return V;
  }
  root.PPView = { create, three, AX, SNAP };
})(typeof window !== "undefined" ? window : globalThis);
