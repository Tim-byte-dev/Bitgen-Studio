/* pcrotobj.js — ROTATE OBJECT (3.69.0), window.PCRotObj.
 *
 * Tim: "lets do next first then the path" - IMAGE-EDITOR-GAP Round 3 item 13, the last row of it: Rotate Object (a 2D
 * thing turned to a new view in 3D, rendered back as a layer).
 *
 * Layer ▸ 🔄 Rotate Object… (or the layer's right-click) on a layer with an object on it (best cut out: its see-through
 * parts are not turned). The object shows on the picture; DRAG on it to turn it (left / right = Turn, up / down = Tilt,
 * Shift = Roll) or type the angles on the bar. Two ways:
 *   ⚡ Quick (2.5D, at once)   the object becomes a relief seen in perspective: its shape from Puffed (rounded from its
 *                              outline - no model), ✨ AI depth (Depth Anything, the optional download Relight uses) or
 *                              Flat (a card); Depth %, Perspective, Shade (light from the top left). Good for up to
 *                              about 60° - what was never in the picture (its back) cannot appear.
 *   🧊 3D model (AI)           🧊 Make the 3D model sends the object to Convert to 3D (Hunyuan3D 2.1 / TRELLIS.2 in
 *                              ComfyUI, the queue - lib/to3d.js) and turns the model it gives back, all the way round;
 *                              or pick a model already in the project's models3d/.
 * ✔ Apply (Enter) = a NEW layer "<name> (rotated)" in the object's place, the original hidden (kept) - one undo step;
 * ✕ Cancel (Esc). Rotate Object again on the rotated layer opens it from the original with its angles (L.rotObj).
 * three.js comes from static/m3d.js (H3M3D.load - the vendored build, never the internet).
 * Pure (Node: scripts/test-ie36900.js): clean, boxOf, puff, frameOf, gridDepth, camDist.
 */
(function (root) {
  "use strict";
  const ENGINES = [["quick", "⚡ Quick (2.5D)"], ["model", "🧊 3D model (AI)"]];
  const SHAPES = [["puff", "Puffed"], ["ai", "✨ AI depth"], ["flat", "Flat"]];
  const n = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  const wrap = (a) => { let x = ((+a || 0) + 180) % 360; if (x < 0) x += 360; return x - 180; };
  /** the settings made safe; Quick holds Turn / Tilt within ±85° (past that a relief has nothing to show) */
  function clean(o) {
    const x = o || {}, engine = ENGINES.some(([v]) => v === x.engine) ? x.engine : "quick", lim = engine === "quick" ? 85 : 180;
    const ang = (v) => (engine === "quick" ? n(v, -lim, lim, 0) : wrap(v));
    return { engine, shape: SHAPES.some(([v]) => v === x.shape) ? x.shape : "puff", depth: n(x.depth, 0, 300, 60),
      yaw: ang(x.yaw), pitch: ang(x.pitch), roll: n(x.roll, -180, 180, 0), persp: n(x.persp, 0, 60, 18), shade: n(x.shade, 0, 100, 35),
      model: typeof x.model === "string" && /^[^/\\]+\.(glb|gltf)$/i.test(x.model) ? x.model : "" };
  }
  /** the box of what is drawn (alpha > thr) in RGBA w x h -> {x, y, w, h} | null */
  function boxOf(d, w, h, thr) {
    const t = thr == null ? 8 : thr; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > t) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  /** PUFFED: the shape from the outline - the distance in from the edge (chamfer 3-4), rounded like a cushion: 0 outside
   *  and at the edge, 1 at the deepest point. a = the coverage (0..1) on a gw x gh grid */
  function puff(a, gw, gh) {
    const INF = 1e9, d = new Float32Array(gw * gh);
    for (let i = 0; i < d.length; i++) d[i] = a[i] > 0.5 ? INF : 0;
    const at = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh ? 0 : d[y * gw + x]);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4); }
    for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const i = y * gw + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4); }
    let m = 0; for (let i = 0; i < d.length; i++) if (d[i] > m) m = d[i];
    if (m > 0) for (let i = 0; i < d.length; i++) { const t = d[i] / m; d[i] = Math.sqrt(Math.max(0, t * (2 - t))); }
    // the chamfer distance leaves creases along the middle lines (a pyramid's ridges): two soft passes inside the shape
    const r = Math.max(1, Math.round(Math.min(gw, gh) * 0.04));
    for (let pass = 0; pass < 2; pass++) for (const horiz of [true, false]) {
      const src = d.slice(), N = horiz ? gw : gh, M2 = horiz ? gh : gw;
      for (let j = 0; j < M2; j++) {
        let sum = 0, cnt = 0; const at = (k) => (horiz ? j * gw + k : k * gw + j);
        for (let k = -r; k <= r; k++) if (k >= 0 && k < N) { sum += src[at(k)]; cnt++; }
        for (let k = 0; k < N; k++) {
          const i = at(k); if (a[i] > 0.5) d[i] = sum / cnt;
          const o = k - r, ii = k + r + 1;
          if (o >= 0) { sum -= src[at(o)]; cnt--; } if (ii < N) { sum += src[at(ii)]; cnt++; }
        }
      }
    }
    m = 0; for (let i = 0; i < d.length; i++) if (d[i] > m) m = d[i];
    if (m > 0) for (let i = 0; i < d.length; i++) d[i] = a[i] > 0.5 ? d[i] / m : 0;
    return d;
  }
  /** a depth grid D (gw x gh, 0..1) at the mesh's (cols + 1) x (rows + 1) vertices (nearest; rows top -> bottom) */
  function gridDepth(D, gw, gh, cols, rows) {
    const out = new Float32Array((cols + 1) * (rows + 1));
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const x = Math.min(gw - 1, Math.round(c / cols * (gw - 1))), y = Math.min(gh - 1, Math.round(r / rows * (gh - 1)));
      out[r * (cols + 1) + c] = D[y * gw + x];
    }
    return out;
  }
  /** where the turned object is drawn: a square round the object's middle, room for it to turn (and for depth) */
  function frameOf(box, depthPx) {
    const side = Math.ceil(Math.max(box.w, box.h) * 1.5 + 2 * Math.max(0, depthPx || 0)) + 2;
    return { x: Math.round(box.x + box.w / 2 - side / 2), y: Math.round(box.y + box.h / 2 - side / 2), side };
  }
  /** a perspective camera (fov °) that sees `side` px at the object's plane: its distance */
  const camDist = (side, fov) => (side / 2) / Math.tan((fov * Math.PI / 180) / 2);
  const pure = { ENGINES, SHAPES, clean, boxOf, puff, gridDepth, frameOf, camDist };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, win = doc.defaultView || root;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const newCanvas = (w, h) => { const c = doc.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    let R = null;                       // the session: {src, target, box, crop, frame, k, opts, depth {shape, D, gw, gh}, model {name, obj}, out, prevTool, srcVis, drag, busy}
    let T = null, gl = null;            // three.js, its renderer
    const three = async () => { if (T) return T; if (!win.H3M3D || !win.H3M3D.load) throw new Error("the 3D renderer (static/m3d.js) is not loaded"); T = await win.H3M3D.load(); return T; };

    /* ---- the shape */
    async function depthFor(r) {
      const o = r.opts, key = o.shape + "|" + r.crop.width + "x" + r.crop.height;
      if (r.depth && r.depth.key === key) return r.depth;
      const gw = Math.min(256, r.crop.width), gh = Math.max(2, Math.round(r.crop.height * gw / r.crop.width));
      const t = newCanvas(gw, gh), g = ctx(t); g.drawImage(r.crop, 0, 0, gw, gh);
      const px = g.getImageData(0, 0, gw, gh).data, a = new Float32Array(gw * gh);
      for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3] / 255;
      let Dd = new Float32Array(gw * gh);
      if (o.shape === "puff") Dd = puff(a, gw, gh);
      else if (o.shape === "ai") {
        const res = E.depth && E.depth.ai ? await E.depth.ai(r.crop, "turning the object in 3D") : null;
        if (!res) { say("🔄 no AI depth - Puffed instead"); r.opts.shape = "puff"; return depthFor(r); }
        let lo = Infinity, hi = -Infinity; const v = new Float32Array(gw * gh);
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; const s = res.D[Math.min(res.h - 1, Math.round(y / (gh - 1 || 1) * (res.h - 1))) * res.w + Math.min(res.w - 1, Math.round(x / (gw - 1 || 1) * (res.w - 1)))]; v[i] = s; if (a[i] > 0.5) { lo = Math.min(lo, s); hi = Math.max(hi, s); } }
        for (let i = 0; i < v.length; i++) Dd[i] = a[i] > 0.5 && hi > lo ? (v[i] - lo) / (hi - lo) : 0;
      }
      r.depth = { key, D: Dd, gw, gh }; return r.depth;
    }

    /* ---- drawing the turned object: a canvas frame.side x frame.side (scaled by k for big objects) */
    const VS = "varying vec2 vUv; varying vec3 vN; void main() { vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
    const FS = "uniform sampler2D map; uniform float shade; uniform vec3 L; varying vec2 vUv; varying vec3 vN; void main() { vec4 c = texture2D(map, vUv); if (c.a < 0.02) discard;"
      + " vec3 nn = normalize(gl_FrontFacing ? vN : -vN); float l = max(dot(nn, normalize(L)), 0.0); float k = mix(1.0, 0.3 + 0.8 * l, shade); gl_FragColor = vec4(clamp(c.rgb * k, 0.0, 1.0), c.a); }";
    async function draw(r) {
      const o = r.opts, Tt = await three(), side = Math.max(16, Math.round(r.frame.side * r.k));
      if (!gl) { const c = newCanvas(side, side); gl = new Tt.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setClearColor(0x000000, 0); }
      gl.setPixelRatio(1); gl.setSize(side, side, false);
      const scene = new Tt.Scene(), bw = r.box.w * r.k, bh = r.box.h * r.k, grp = new Tt.Group();
      // the object's middle is the frame's middle (the box is centred in the frame)
      const off = [(r.box.x + r.box.w / 2 - (r.frame.x + r.frame.side / 2)) * r.k, -(r.box.y + r.box.h / 2 - (r.frame.y + r.frame.side / 2)) * r.k];
      if (o.engine === "model") {
        if (!r.model || !r.model.obj) return null;
        const m = r.model.obj.clone(true), bb = new Tt.Box3().setFromObject(m), c = bb.getCenter(new Tt.Vector3()), sz = bb.getSize(new Tt.Vector3());
        m.position.sub(c); const s = Math.max(bw, bh) / Math.max(1e-6, Math.max(sz.x, sz.y)); const holder = new Tt.Group(); holder.add(m); holder.scale.setScalar(s); grp.add(holder);
        gl.outputColorSpace = Tt.SRGBColorSpace; gl.toneMapping = Tt.NoToneMapping;
        scene.add(new Tt.HemisphereLight(0xffffff, 0x666666, 2.2 - o.shade / 100)); const dl = new Tt.DirectionalLight(0xffffff, 0.6 + 2 * o.shade / 100); dl.position.set(-0.5, 0.7, 1); scene.add(dl);
      } else {
        const dep = o.shape === "flat" ? null : await depthFor(r);
        const cols = Math.max(2, Math.min(220, Math.round(Math.max(bw, bh) / 3))), rows = Math.max(2, Math.round(cols * bh / Math.max(1, bw)));
        const geo = new Tt.PlaneGeometry(bw, bh, cols, rows), pos = geo.attributes.position, zmax = o.depth / 100 * 0.35 * Math.min(bw, bh);
        if (dep) { const z = gridDepth(dep.D, dep.gw, dep.gh, cols, rows); for (let i = 0; i < pos.count; i++) pos.setZ(i, z[i] * zmax); pos.needsUpdate = true; }
        geo.computeVertexNormals();
        const tex = new Tt.CanvasTexture(r.crop); tex.colorSpace = Tt.NoColorSpace; tex.minFilter = Tt.LinearFilter; tex.generateMipmaps = false;
        const mat = new Tt.ShaderMaterial({ uniforms: { map: { value: tex }, shade: { value: o.shade / 100 }, L: { value: new Tt.Vector3(-0.45, 0.55, 0.75) } }, vertexShader: VS, fragmentShader: FS, transparent: true, side: Tt.DoubleSide });
        grp.add(new Tt.Mesh(geo, mat));
        gl.outputColorSpace = Tt.LinearSRGBColorSpace; gl.toneMapping = Tt.NoToneMapping;
        r._dispose = () => { geo.dispose(); mat.dispose(); tex.dispose(); };
      }
      const D2R = Math.PI / 180; grp.rotation.order = "YXZ"; grp.rotation.set(o.pitch * D2R, o.yaw * D2R, -o.roll * D2R);
      grp.position.set(off[0], off[1], 0); scene.add(grp);
      let cam;
      if (o.persp > 0.5) { const dz = camDist(side, o.persp); cam = new Tt.PerspectiveCamera(o.persp, 1, Math.max(1, dz / 50), dz * 20); cam.position.set(0, 0, dz); }
      else { cam = new Tt.OrthographicCamera(-side / 2, side / 2, side / 2, -side / 2, -side * 20, side * 20); cam.position.set(0, 0, side * 5); }
      cam.lookAt(0, 0, 0);
      gl.render(scene, cam);
      const out = r.out && r.out.width === side ? r.out : newCanvas(side, side), g = out.getContext("2d");
      g.clearRect(0, 0, side, side); g.drawImage(gl.domElement, 0, 0);
      if (r._dispose) { r._dispose(); r._dispose = null; }
      r.out = out; return out;
    }
    let queued = false;
    function redraw() {
      if (!R || queued) return; queued = true;
      win.requestAnimationFrame(async () => {
        queued = false; if (!R) return;
        try { await draw(R); } catch (e) { say("🔄 " + (e.message || e)); }
        E.drawOverlay();
      });
    }
    E.overlayHooks.push((g, px) => {
      if (!R) return;
      if (R.out) { g.imageSmoothingQuality = "high"; g.drawImage(R.out, R.frame.x, R.frame.y, R.frame.side, R.frame.side); }
      else if (R.opts.engine === "model") { g.save(); g.globalAlpha = 0.5; g.drawImage(R.crop, R.box.x, R.box.y); g.restore(); }
      g.strokeStyle = "rgba(38,128,235,.7)"; g.lineWidth = px; g.setLineDash([5 * px, 4 * px]); g.strokeRect(R.frame.x, R.frame.y, R.frame.side, R.frame.side); g.setLineDash([]);
    });

    /* ---- open / close */
    async function open() {
      if (R) return;
      let L = E.layer(); if (!S.w || !L) return say("pick a layer with an object on it first");
      let target = null, opts0 = null;
      if (L.rotObj && L.rotObj.src != null) {                           // the rotated layer: again from its original
        const src = S.layers.find((x) => x.id === L.rotObj.src);
        if (src) { target = L; opts0 = L.rotObj.opts; L = src; } else say("🔄 the original of this rotated layer is gone - turning this picture instead");
      }
      if (!L.canvas || L.type === "group" || L.type === "adjust") return say("🔄 Rotate Object works on a layer with pixels (a picture, a text, a shape)");
      const c = L.canvas, box = boxOf(ctx(c).getImageData(0, 0, c.width, c.height).data, c.width, c.height, 8);
      if (!box) return say("🔄 that layer has nothing on it");
      const crop = newCanvas(box.w, box.h); crop.getContext("2d").drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
      const opts = clean(opts0 || {}), frame = frameOf(box, opts.depth / 100 * 0.35 * Math.min(box.w, box.h)), k = Math.min(1, 2048 / frame.side);
      R = { src: L, target, box, crop, frame, k, opts, depth: null, model: null, out: null, prevTool: S.tool, srcVis: L.visible !== false, targetVis: target ? target.visible !== false : true, drag: null };
      L.visible = false; if (target) target.visible = false; E.renderSoon();
      if (E.setTool) E.setTool("rotobj");
      const full = box.w * box.h, d = ctx(crop).getImageData(0, 0, box.w, box.h).data; let solid = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 250) solid++;
      say(solid > full * 0.97 ? "🔄 drag on the object to turn it - tip: cut the object out first (its background turns with it)" : "🔄 drag on the object to turn it (Shift = roll) · ✔ Apply puts the turned object on a new layer");
      if (opts.engine === "model" && opts.model) await useModel(opts.model, true);
      redraw();
    }
    function close(apply) {
      if (!R) return;
      const r = R; R = null;
      r.src.visible = r.srcVis; if (r.target) r.target.visible = r.targetVis;
      if (apply && r.out) {
        const N = E.makeLayer(r.target ? r.target.name : `${r.src.name} (rotated)`, S.w, S.h);
        N.canvas.getContext("2d").drawImage(r.out, r.frame.x, r.frame.y, r.frame.side, r.frame.side);
        N.rotObj = { src: r.src.id, opts: clean(r.opts) };
        E.structOp("Rotate Object", () => {
          if (r.target) { S.layers = D.insert(S.layers, N, r.target.id, false); S.layers = D.remove(S.layers, r.target.id); N.opacity = r.target.opacity; N.blend = r.target.blend; }
          else S.layers = D.insert(S.layers, N, r.src.id, false);
          r.src.visible = false; S.active = S.layers.indexOf(N);
        });
        if (E.renderLayersPanel) E.renderLayersPanel();
        say(`🔄 ${N.name}: turned ${Math.round(r.opts.yaw)}° / tilted ${Math.round(r.opts.pitch)}° - the original is hidden under it; Rotate Object on it turns it again`);
      } else if (!apply) say("🔄 Rotate Object cancelled");
      if (E.setTool) E.setTool(r.prevTool && r.prevTool !== "rotobj" ? r.prevTool : "move");
      E.renderSoon(); E.drawOverlay();
    }

    /* ---- the 3D model */
    async function loadModel(name) {
      const Tt = await three();
      return new Promise((ok, no) => { const l = new Tt.GLTFLoader(); l.load("/api/tlcanvas/model/" + encodeURIComponent(name), (g) => ok(g.scene || g.scenes[0]), undefined, (e) => no(new Error("could not read " + name + ": " + ((e && e.message) || e)))); });
    }
    async function useModel(name, quiet) {
      if (!R) return;
      try {
        const obj = await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("🔄 Reading the 3D model", () => loadModel(name)) : loadModel(name));
        if (!R) return; R.model = { name, obj }; R.opts.model = name; R.opts.engine = "model"; R.opts = clean(R.opts);
        if (!quiet) say(`🔄 ${name} - drag to turn it all the way round`);
        E.renderOptions(); redraw();
      } catch (e) { say("🔄 " + (e.message || e)); }
    }
    async function makeModel(engine) {
      if (!R) return;
      const r = R, blob = await new Promise((ok) => r.crop.toBlob(ok, "image/png")), nm = (r.src.name || "object").replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 40) || "object";
      const go = async () => {
        const res = await win.fetch(`/api/to3d/picture?name=${encodeURIComponent(nm + "_rotate")}&engine=${encodeURIComponent(engine || "auto")}`, { method: "POST", headers: { "Content-Type": "image/png" }, body: blob });
        const j = await res.json().catch(() => ({})); if (!res.ok) throw new Error(j.error || "Convert to 3D did not start (" + res.status + ")");
        say(`🔄 making the 3D model (job ${j.id}) - it shows here when the queue is done`);
        if (win.refreshJobs) { try { win.refreshJobs(); } catch (e) { /* fine */ } }
        if (win.H3To3D && win.H3To3D.follow) await win.H3To3D.follow(j.id);
        return j.model;
      };
      try {
        const model = await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("🧊 Making a 3D model of the object (the queue)", go) : go());
        if (R === r) await useModel(model); else say(`🧊 ${model} is ready in models3d/ - Rotate Object ▸ 🧊 3D model picks it`);
      } catch (e) { say("🧊 " + (e.message || e)); }
    }
    let models = null;
    async function listModels() { try { const j = await (await win.fetch("/api/tlcanvas/models")).json(); models = (j.models || []).map((m) => m.name).filter((x) => /\.(glb|gltf)$/i.test(x)); } catch (e) { models = []; } if (R) E.renderOptions(); }

    /* ---- the tool */
    const num = (id, v, lo, hi, w, tip) => `<input type="number" id="${id}" min="${lo}" max="${hi}" step="1" value="${Math.round(v)}" style="width:${w}px" title="${esc(tip)}">`;
    E.tools.rotobj = {
      id: "rotobj", name: "Rotate Object", cursor: "grab",
      options() {
        if (!R) return `<span style="color:var(--pc-dim)">Layer ▸ 🔄 Rotate Object… starts it</span>`;
        const o = R.opts;
        let h = `<b>🔄 Rotate Object</b><select id="roE" title="How it is turned">${ENGINES.map(([v, l]) => `<option value="${v}"${v === o.engine ? " selected" : ""}>${l}</option>`).join("")}</select>`;
        if (o.engine === "quick") h += `<select id="roS" title="The object's shape: Puffed = rounded from its outline; AI depth = the picture's own shape (the depth model); Flat = a card">${SHAPES.map(([v, l]) => `<option value="${v}"${v === o.shape ? " selected" : ""}>${l}</option>`).join("")}</select>`
          + (o.shape === "flat" ? "" : `<span>Depth</span>${num("roD", o.depth, 0, 300, 50, "How deep the shape is (%)")}<span>%</span>`);
        else {
          if (models == null) listModels();
          h += `<select id="roM" title="A model in the project's models3d/"><option value="">${o.model ? "" : "pick a model…"}</option>${(models || []).map((m) => `<option${m === o.model ? " selected" : ""}>${esc(m)}</option>`).join("")}</select>`
            + `<button class="ghost" id="roMake" title="Send the object to Convert to 3D (Hunyuan3D 2.1, the queue) and turn the model it gives back">🧊 Make the 3D model</button>`;
        }
        h += `<span>Turn</span>${num("roY", o.yaw, -180, 180, 52, "Turn left / right (°) - or drag left / right")}<span>Tilt</span>${num("roP", o.pitch, -180, 180, 52, "Tilt up / down (°) - or drag up / down")}<span>Roll</span>${num("roR", o.roll, -180, 180, 52, "Roll (°) - or Shift+drag")}`
          + `<span>Perspective</span>${num("roF", o.persp, 0, 60, 44, "Lens angle (°): 0 = none")}<span>Shade</span>${num("roH", o.shade, 0, 100, 44, "Light from the top left (%)")}`
          + `<button class="ghost" id="ro0" title="Back to the front view">⟲</button><span style="flex:1"></span><button class="ghost" id="roOk" title="The turned object on a new layer (Enter)">✔ Apply</button><button class="ghost" id="roNo" title="Esc">✕ Cancel</button>`;
        return h;
      },
      bindOptions(o) {
        if (!R) return;
        const q = (id) => o.querySelector("#" + id), set = (patch) => { R.opts = clean(Object.assign({}, R.opts, patch)); E.renderOptions(); redraw(); };
        if (q("roE")) q("roE").onchange = () => set({ engine: q("roE").value });
        if (q("roS")) q("roS").onchange = () => set({ shape: q("roS").value });
        for (const [id, k] of [["roD", "depth"], ["roY", "yaw"], ["roP", "pitch"], ["roR", "roll"], ["roF", "persp"], ["roH", "shade"]]) if (q(id)) q(id).onchange = () => set({ [k]: +q(id).value });
        if (q("roM")) q("roM").onchange = () => { if (q("roM").value) useModel(q("roM").value); };
        if (q("roMake")) q("roMake").onclick = () => makeModel("auto");
        q("ro0").onclick = () => set({ yaw: 0, pitch: 0, roll: 0 });
        q("roOk").onclick = () => close(true); q("roNo").onclick = () => close(false);
      },
      down(e, x, y) { if (!R) return false; R.drag = { x0: e.clientX, y0: e.clientY, yaw: R.opts.yaw, pitch: R.opts.pitch, roll: R.opts.roll, shift: e.shiftKey }; return true; },
      move(e) {
        const d = R && R.drag; if (!d) return;
        const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
        R.opts = clean(Object.assign({}, R.opts, d.shift ? { roll: d.roll + dx * 0.4 } : { yaw: d.yaw + dx * 0.4, pitch: d.pitch + dy * 0.4 }));
        redraw();
      },
      up() { if (R && R.drag) { R.drag = null; E.renderOptions(); } },
      key(e) { if (!R) return false; if (e.key === "Escape") { close(false); return true; } if (e.key === "Enter") { close(true); return true; } return false; },
      leave() { if (R) close(false); },
    };
    E.ui.addCmd("layer.rotobj", "🔄 Rotate Object…", "", () => { open().catch((e) => say("🔄 " + (e.message || e))); },
      { enabled: () => { const L = E.layer(); return !!(S.w && L && L.canvas && L.type !== "group" && L.type !== "adjust"); } }, ["Layer", null]);
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["layer.rotobj"]);
    E.ui.stageCtxItems = (E.ui.stageCtxItems || []).concat(["layer.rotobj"]);
    E.rotobj = { open, close, state: () => R, set: (o) => { if (R) { R.opts = clean(Object.assign({}, R.opts, o)); E.renderOptions(); redraw(); } }, useModel, makeModel, draw: () => (R ? draw(R) : null) };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PCRotObj = api;
})(typeof window !== "undefined" ? window : globalThis);
