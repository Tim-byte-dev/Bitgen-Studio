/* bitGen Studio — ext/pushpulldock/pplitho.js (3.411.0): 💡 THE LITHOPHANE MAKER, window.PPLitho.
 *
 * Tim (verbatim): "please add a lithophane maker to sketcher".
 * A lithophane is a thin print whose THICKNESS is the picture: held against a light, thin = bright, thick = dark. Pick a picture,
 * a shape and the sizes -> a watertight solid for the 3D printer (white PLA, 100 % infill, printed standing up):
 *   SHAPES  flat     a panel (a stand-up frame round it - the border)
 *           curved   a panel bent round the viewer (an arc of 30 … 180°)
 *           cylinder a lamp shade - the picture round a full circle (its width = the circumference), open top and bottom
 *   SIZES   width (mm - the picture's; its height follows the picture), thinnest (the brightest pixel, 0.6 - 0.8 mm is usual),
 *           thickest (the darkest, ~3 mm), a border (mm) at its own thickness, the detail (mm per point - 0.2 is a 0.4 mm nozzle's
 *           best), invert (a negative), the relief on the back (a smooth face to the viewer) or the front
 *   OUT     ⬇ Save .stl (millimetres, the full detail - for Bambu Studio / any slicer) · ➕ Into the model (a coarser copy as a
 *           group in the Sketcher, ≤ 40 000 triangles - to place it with the rest of a model)
 *   The dialog draws it LIT FROM BEHIND (light through the plastic: brightness = e^(-k·(t - thinnest)), k 1.4 /mm for white PLA)
 *   beside the picture, and says its size, points and triangles.
 * Pure (Node: scripts/test-litho411.js): DEF, SHAPES, clean, check, gridOf, build, stl, obj, backlit, sample.
 */
(function (root) {
  "use strict";
  const SHAPES = [["flat", "Flat panel"], ["curved", "Curved panel"], ["cylinder", "Cylinder (lamp shade)"]];
  const DEF = { shape: "flat", width: 100, tmin: 0.8, tmax: 3.0, border: 3, frame: 3.5, arc: 120, invert: false, relief: "back", detail: 0.25 };
  const MAX_STL = 160000, MAX_MODEL = 9500, K_PLA = 1.4;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = (x) => Math.round(x * 1000) / 1000;
  const num = (v, d) => { const x = Number(v); return v === "" || v === null || v === undefined || !Number.isFinite(x) ? d : x; };
  function clean(o) {
    const s = Object.assign({}, DEF, o || {});
    return { shape: SHAPES.some((x) => x[0] === s.shape) ? s.shape : "flat", width: r3(clamp(num(s.width, 100), 10, 600)),
      tmin: r3(clamp(num(s.tmin, 0.8), 0.3, 5)), tmax: r3(clamp(num(s.tmax, 3), 0.5, 10)), border: r3(clamp(num(s.border, 3), 0, 30)),
      frame: r3(clamp(num(s.frame, 3.5), 0.5, 15)), arc: r3(clamp(num(s.arc, 120), 30, 180)), invert: s.invert === true || s.invert === "true",
      relief: s.relief === "front" ? "front" : "back", detail: r3(clamp(num(s.detail, 0.25), 0.1, 2)) };
  }
  function check(o) { const s = clean(o); return s.tmax - s.tmin < 0.3 ? "the thickest must be at least 0.3 mm more than the thinnest" : ""; }
  /** grey bytes (w × h, 0 black … 255 white) sampled at (x, y) in pixels, bilinear */
  function sample(g, w, h, x, y) {
    x = clamp(x, 0, w - 1); y = clamp(y, 0, h - 1);
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), fx = x - x0, fy = y - y0;
    const a = g[y0 * w + x0], b = g[y0 * w + x1], c = g[y1 * w + x0], d = g[y1 * w + x1];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }
  /** the thickness grid: nx × ny points (mm), the border round the picture at s.frame; maxCells caps the points */
  function gridOf(grey, gw, gh, o, maxCells) {
    const s = clean(o), cyl = s.shape === "cylinder";
    const PW = s.width, PH = s.width * gh / gw, bx = cyl ? 0 : s.border, TW = PW + 2 * bx, TH = PH + 2 * s.border;
    let step = s.detail;
    const cellsAt = (st) => Math.ceil(TW / st) * Math.ceil(TH / st);
    while (cellsAt(step) > (maxCells || MAX_STL)) step *= 1.05;
    const nx = cyl ? Math.max(8, Math.round(TW / step)) : Math.max(2, Math.round(TW / step) + 1), ny = Math.max(2, Math.round(TH / step) + 1);
    const dx = cyl ? TW / nx : TW / (nx - 1), dy = TH / (ny - 1), T = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = i * dx - bx, v = (ny - 1 - j) * dy - s.border;           // j = 0 the TOP row (the picture's first row)
      let t;
      if (u < -1e-9 || u > PW + 1e-9 || v < -1e-9 || v > PH + 1e-9) t = s.frame;
      else {
        let l = sample(grey, gw, gh, u / PW * (gw - 1), (PH - v) / PH * (gh - 1)) / 255;
        if (s.invert) l = 1 - l;
        t = s.tmin + (1 - l) * (s.tmax - s.tmin);
      }
      T[j * nx + i] = t;
    }
    return { nx, ny, dx, dy, T, TW, TH, s, cyl };
  }
  /** the solid: {pos (mm, Float32Array xyz), idx (Uint32Array), tris, size {w, d, h}} - watertight, outward normals. x = across,
      z = up (standing), the viewer on -y. Flat: the viewer face at y 0, the relief behind it (relief back) or toward the viewer. */
  function build(grey, gw, gh, o, maxCells) {
    const G = gridOf(grey, gw, gh, o, maxCells), { nx, ny, dx, dy, T, TW, TH, s, cyl } = G;
    const R = s.shape === "flat" ? 0 : cyl ? TW / (2 * Math.PI) : TW / (s.arc * Math.PI / 180);
    const pos = new Float32Array(nx * ny * 2 * 3);
    const at = (i, j, off) => {                                          // a point on the viewer face (off 0) or pushed back by off
      const u = i * dx, z = (ny - 1 - j) * dy;
      if (!R) return [u - TW / 2, off, z];
      const ph = cyl ? u / R : (u - TW / 2) / R, r = R + off;            // curved: the viewer at the centre of the arc
      return cyl ? [r * Math.sin(ph), -r * Math.cos(ph), z] : [r * Math.sin(ph), R - r * Math.cos(ph), z];
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const t = T[j * nx + i], a = s.relief === "front" ? -t : 0, b = s.relief === "front" ? 0 : t;
      // cylinder: the viewer is OUTSIDE (a lamp shade) - the outer face is the smooth one
      const A = cyl ? at(i, j, s.relief === "front" ? -a : -b) : at(i, j, a), B = cyl ? at(i, j, s.relief === "front" ? -b : -a) : at(i, j, b);
      const k = (j * nx + i) * 3, k2 = (nx * ny + j * nx + i) * 3;
      pos[k] = A[0]; pos[k + 1] = A[1]; pos[k + 2] = A[2]; pos[k2] = B[0]; pos[k2 + 1] = B[1]; pos[k2 + 2] = B[2];
    }
    const iA = (i, j) => j * nx + (i % nx), iB = (i, j) => nx * ny + j * nx + (i % nx), out = [];
    const quad = (a, b, c, d) => { out.push(a, b, c, a, c, d); };      // a b c d counter-clockwise seen from outside
    const cols = cyl ? nx : nx - 1;
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < cols; i++) {
      quad(iA(i, j), iA(i, j + 1), iA(i + 1, j + 1), iA(i + 1, j));      // A: seen from the viewer side
      quad(iB(i, j), iB(i + 1, j), iB(i + 1, j + 1), iB(i, j + 1));      // B: the other way round
    }
    for (let i = 0; i < cols; i++) {                                      // the top (j 0) and bottom (j ny-1) edges
      quad(iA(i, 0), iA(i + 1, 0), iB(i + 1, 0), iB(i, 0));
      quad(iA(i, ny - 1), iB(i, ny - 1), iB(i + 1, ny - 1), iA(i + 1, ny - 1));
    }
    if (!cyl) for (let j = 0; j < ny - 1; j++) {                          // the left (i 0) and right (i nx-1) edges
      quad(iA(0, j), iB(0, j), iB(0, j + 1), iA(0, j + 1));
      quad(iA(nx - 1, j), iA(nx - 1, j + 1), iB(nx - 1, j + 1), iB(nx - 1, j));
    }
    let idx = Uint32Array.from(out);
    if (volume(pos, idx) < 0) for (let t = 0; t < idx.length; t += 3) { const x = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = x; }
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < pos.length; k += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], pos[k + c]); mx[c] = Math.max(mx[c], pos[k + c]); }
    for (let k = 0; k < pos.length; k += 3) { pos[k] -= (mn[0] + mx[0]) / 2; pos[k + 1] -= (mn[1] + mx[1]) / 2; pos[k + 2] -= mn[2]; }   // centred, on the bed
    return { pos, idx, tris: idx.length / 3, nx, ny, step: r3(dx), size: { w: r3(mx[0] - mn[0]), d: r3(mx[1] - mn[1]), h: r3(mx[2] - mn[2]) }, shape: s.shape, T, dims: { TW: r3(TW), TH: r3(TH) } };
  }
  function volume(pos, idx) {
    let v = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      v += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
    }
    return v / 6;
  }
  /** binary STL (mm) */
  function stl(m, name) {
    const n = m.tris, buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf), head = ("bitGen Studio lithophane " + (name || "")).slice(0, 79);
    for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 0x7f);
    dv.setUint32(80, n, true);
    let o = 84;
    for (let t = 0; t < n; t++) {
      const P = [0, 1, 2].map((k) => { const q = m.idx[t * 3 + k] * 3; return [m.pos[q], m.pos[q + 1], m.pos[q + 2]]; });
      const u = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], w = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
      const nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(nn[0], nn[1], nn[2]) || 1;
      for (let c = 0; c < 3; c++) dv.setFloat32(o + c * 4, nn[c] / L, true);
      P.forEach((p, k) => { for (let c = 0; c < 3; c++) dv.setFloat32(o + 12 + k * 12 + c * 4, p[c], true); });
      o += 50;
    }
    return new Uint8Array(buf);
  }
  /** .obj text in METRES, Y up (what the Sketcher's importer reads: three.js OBJLoader, Y up -> Z up) */
  function obj(m) {
    const L = ["# bitGen Studio lithophane"];
    for (let k = 0; k < m.pos.length; k += 3) L.push("v " + r3(m.pos[k]) / 1000 + " " + r3(m.pos[k + 2]) / 1000 + " " + r3(-m.pos[k + 1]) / 1000);
    for (let t = 0; t < m.idx.length; t += 3) L.push("f " + (m.idx[t] + 1) + " " + (m.idx[t + 1] + 1) + " " + (m.idx[t + 2] + 1));
    return L.join("\n") + "\n";
  }
  /** what it looks like LIT FROM BEHIND: RGBA (nx × ny) - light through t mm of white PLA */
  function backlit(G, k) {
    const { nx, ny, T, s } = G, px = new Uint8ClampedArray(nx * ny * 4), kk = k || K_PLA;
    for (let i = 0; i < nx * ny; i++) { const b = Math.exp(-kk * (T[i] - s.tmin)), r = 255 * b, g = 236 * b, bl = 200 * b; px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = bl; px[i * 4 + 3] = 255; }
    return px;
  }
  const pure = { SHAPES, DEF, MAX_STL, MAX_MODEL, K_PLA, clean, check, sample, gridOf, build, volume, stl, obj, backlit };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const P = () => root.H3PushPull, say = (m) => { try { P().status(m); } catch (e) { try { root.PPSolid.say(m); } catch (x) { /* fine */ } } };
  const TOOL = ["litho", "💡", "Lithophane maker"], HINT = "💡 a lithophane from a picture - its thickness is the picture (thin = bright against a light): a flat or curved panel or a lamp shade, ⬇ .stl for the printer or ➕ into the model";
  const PICPX = 600;
  let cur = null;                                                      // {grey, gw, gh, name}
  /** a picture (an <img>) -> grey bytes at ≤ 600 px */
  function greyOfImg(img) {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.min(1, PICPX / Math.max(W, H)), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
    const c = doc.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) out[i] = Math.round(0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]);
    return { grey: out, gw: w, gh: h };
  }
  function loadUrl(url, name) {
    return new Promise((ok, no) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { cur = Object.assign(greyOfImg(im), { name: String(name || "picture").replace(/\.[^.]+$/, "").slice(0, 60) }); ok(cur); }; im.onerror = () => no(new Error("that picture did not load")); im.src = url; });
  }
  const readFields = (d) => { const o = {}; d.querySelectorAll("[data-li]").forEach((e) => { o[e.dataset.li] = e.type === "checkbox" ? e.checked : e.value; }); return clean(o); };
  function paint(d) {
    const s = readFields(d), cv = $("liLit"), info = $("liInfo"), why = check(s);
    d.querySelector(".liarc").hidden = s.shape !== "curved"; d.querySelector(".liborder").hidden = s.shape === "cylinder";
    const g = cv.getContext("2d"); g.fillStyle = "#1a1714"; g.fillRect(0, 0, cv.width, cv.height);
    if (!cur) { g.fillStyle = "#9a917f"; g.font = "13px sans-serif"; g.fillText("pick a picture", 14, 26); info.textContent = ""; $("liStl").disabled = $("liModel").disabled = true; return; }
    if (why) { info.textContent = "⚠ " + why; $("liStl").disabled = $("liModel").disabled = true; return; }
    const G = gridOf(cur.grey, cur.gw, cur.gh, s, 60000), lit = backlit(G), c2 = doc.createElement("canvas"); c2.width = G.nx; c2.height = G.ny;
    c2.getContext("2d").putImageData(new ImageData(lit, G.nx, G.ny), 0, 0);
    const k = Math.min(cv.width / G.nx, cv.height / G.ny), w = G.nx * k, h = G.ny * k;
    g.imageSmoothingEnabled = true; g.drawImage(c2, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
    const full = gridOf(cur.grey, cur.gw, cur.gh, s, MAX_STL), cells = full.cyl ? full.nx * (full.ny - 1) : (full.nx - 1) * (full.ny - 1);
    const r1 = (x) => Math.round(x * 10) / 10;
    info.textContent = `lit from behind · ${r1(G.TW)} × ${r1(G.TH)} mm${s.shape === "cylinder" ? " round (Ø " + r1(G.TW / Math.PI) + " mm)" : ""} · ${s.tmin} - ${s.tmax} mm thick · the .stl: a point every ${r3(full.dx)} mm, about ${Math.round(cells * 4 / 1000)}k triangles`;
    $("liStl").disabled = $("liModel").disabled = false;
    if (root.H3TestEvent) root.H3TestEvent("litho_preview", G.nx + "x" + G.ny);
  }
  function download(name, bytes) {
    const a = doc.createElement("a"), url = URL.createObjectURL(new Blob([bytes], { type: "model/stl" }));
    a.href = url; a.download = name; doc.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function saveStl(s) {
    const m = build(cur.grey, cur.gw, cur.gh, s, MAX_STL), name = "lithophane_" + cur.name.replace(/[^\w-]+/g, "_") + "_" + s.shape + ".stl";
    download(name, stl(m, cur.name));
    say(`💡 ${name} - ${m.size.w} × ${m.size.d} × ${m.size.h} mm, ${m.tris} triangles. Print it standing up in white PLA, 100 % infill, 0.1 - 0.12 mm layers`);
    if (root.H3TestEvent) root.H3TestEvent("litho_stl", m.tris);
    return m;
  }
  async function intoModel(s) {
    const m = build(cur.grey, cur.gw, cur.gh, s, MAX_MODEL), url = URL.createObjectURL(new Blob([obj(m)], { type: "text/plain" }));
    try { await P().importModel("Lithophane " + cur.name + ".obj", url); } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
    say(`💡 the lithophane is in the model as a group (a point every ${m.step} mm - ⬇ Save .stl prints the full detail)`);
    if (root.H3TestEvent) root.H3TestEvent("litho_model", m.tris);
    return m;
  }
  function fieldsHtml(s) {
    const opt = (L, v) => L.map((x) => `<option value="${x[0]}"${x[0] === v ? " selected" : ""}>${x[1]}</option>`).join(""), n = (k, v, mn, mx, st, w, tip) => `<input data-li="${k}" type="number" min="${mn}" max="${mx}" step="${st}" value="${v}" style="width:${w || 58}px" title="${tip || ""}">`;
    return `<label>Shape <select data-li="shape">${opt(SHAPES, s.shape)}</select></label>`
      + `<label title="The picture's width (a lamp shade: round it)">Width ${n("width", s.width, 10, 600, 1, 62)} mm</label>`
      + `<label class="liarc" title="How far the panel bends round the viewer">Arc ${n("arc", s.arc, 30, 180, 5)}°</label>`
      + `<label title="The brightest pixel's thickness - 0.6 - 0.8 mm is usual">Thinnest ${n("tmin", s.tmin, 0.3, 5, 0.1)} mm</label>`
      + `<label title="The darkest pixel's thickness - ~3 mm">Thickest ${n("tmax", s.tmax, 0.5, 10, 0.1)} mm</label>`
      + `<span class="liborder"><label title="A frame round the picture (0 = none)">Border ${n("border", s.border, 0, 30, 0.5)} mm</label> <label title="The frame's thickness">at ${n("frame", s.frame, 0.5, 15, 0.1)} mm</label></span>`
      + `<label title="Millimetres between the points of the .stl - 0.2 suits a 0.4 mm nozzle">Detail ${n("detail", s.detail, 0.1, 2, 0.05)} mm</label>`
      + `<label title="Which side the relief is on - the back gives the viewer a smooth face">Relief <select data-li="relief"><option value="back"${s.relief === "back" ? " selected" : ""}>on the back</option><option value="front"${s.relief === "front" ? " selected" : ""}>on the front</option></select></label>`
      + `<label title="A negative - dark parts thin"><input data-li="invert" type="checkbox"${s.invert ? " checked" : ""}> Invert</label>`;
  }
  /** 💡 the dialog */
  async function open() {
    let d = $("liDlg"); if (d) d.remove();
    d = doc.createElement("dialog"); d.id = "liDlg"; d.style.cssText = "background:var(--panel,#1d1a15);color:var(--text,#e8e2d6);border:1px solid var(--line,#3a342a);border-radius:10px;padding:12px;max-width:680px";
    const last = (() => { try { return JSON.parse(root.localStorage.getItem("pplitho.last") || "null"); } catch (e) { return null; } })(), s = clean(last || {});
    d.innerHTML = `<b>💡 Lithophane maker</b> <span style="color:#9a917f;font-size:12px">- the picture becomes the thickness: thin = bright against a light</span>`
      + `<div style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;align-items:center"><button type="button" id="liFile">📁 A picture…</button>`
      + `<label>or the project's <select id="liProj"><option value="">pictures…</option></select></label><span id="liName" style="color:#9a917f;font-size:12px"></span>`
      + `<input type="file" id="liInput" accept="image/*" hidden></div>`
      + `<div class="lif" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">${fieldsHtml(s)}</div>`
      + `<canvas id="liLit" width="640" height="320" style="display:block;border-radius:6px;margin-top:10px;background:#1a1714"></canvas><div id="liInfo" style="color:#cfc6b4;font-size:12px;margin-top:4px"></div>`
      + `<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button type="button" id="liCancel">Close</button><button type="button" id="liModel" title="A coarser copy into the Sketcher model, as a group">➕ Into the model</button><button type="button" id="liStl" title="The full detail, millimetres - for the slicer">⬇ Save .stl</button></div>`;
    doc.body.appendChild(d);
    const f = d.querySelector(".lif"), keep = () => { try { root.localStorage.setItem("pplitho.last", JSON.stringify(readFields(d))); } catch (e) { /* fine */ } };
    f.addEventListener("input", () => paint(d)); f.addEventListener("change", () => { keep(); paint(d); });
    const got = (name) => { $("liName").textContent = name; paint(d); };
    $("liFile").onclick = () => $("liInput").click();
    $("liInput").onchange = (e) => { const file = e.target.files[0]; if (!file) return; const u = URL.createObjectURL(file); loadUrl(u, file.name).then(() => got(file.name), (er) => say("💡 " + er.message)).then(() => URL.revokeObjectURL(u)); };
    root.fetch("/api/passets").then((r) => r.json()).then((j) => { const sel = $("liProj"); if (!sel) return; (j.images || []).map((x) => x.name).filter((n) => /\.(png|jpe?g|webp)$/i.test(n)).forEach((n) => { const o = doc.createElement("option"); o.value = n; o.textContent = n; sel.appendChild(o); }); }).catch(() => { /* offline */ });
    $("liProj").onchange = (e) => { const n = e.target.value; if (!n) return; loadUrl("/passets/images/" + encodeURIComponent(n), n).then(() => got(n), (er) => say("💡 " + er.message)); };
    $("liCancel").onclick = () => { d.close(); d.remove(); };
    $("liStl").onclick = () => { keep(); saveStl(readFields(d)); };
    $("liModel").onclick = async () => { keep(); const sv = readFields(d); d.close(); d.remove(); await intoModel(sv); };
    paint(d); d.showModal(); return d;
  }
  root.PPLitho = Object.assign({}, pure, { TOOL, HINT, open, loadUrl, saveStl, intoModel, current: () => cur });
})(typeof window !== "undefined" ? window : globalThis);
