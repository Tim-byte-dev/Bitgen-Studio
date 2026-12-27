/* bitGen Studio — ext/pushpulldock/ppglb.js (2.619.0): the push/pull model OUT as .glb / .obj / .stl (window.PPOut / require()).
 * Tim: "can we add a final docker ... looks like a sketchup" - the model has to reach the rest of bitGen: the timeline's
 * 3D layers, the image editor's 3D layers (Blender), the House builder, Blender, Unreal - all take a .glb from the
 * project's 3D models (POST /api/tlcanvas/model).
 *   meshes(M, tri)  the faces triangulated (tri(face) -> [[a, b, c] vertex positions ...], the page's three.js ShapeUtils)
 *                   and grouped by colour -> [{color, pos, nrm, idx}] in Z up metres
 *   glb(meshes, name, lights) -> Uint8Array   glTF 2.0 binary: Y up (glTF's own: x, z, -y), a PBR material per colour, both sides;
 *                   2.620.0: a mesh's alpha < 1 (glass) = a see-through material; lights [{name, type: point | spot, color, cd, p, ang}]
 *                   = KHR_lights_punctual nodes (Blender / Unreal bring the rooms' lights in)
 *                   3.6.0: a mesh with uv + img {mime png | jpeg, bytes, key} (a 📽 projected picture - ppproject.js forGlb) =
 *                   TEXCOORD_0 + the picture inside the .glb as its base colour texture (clamped; one image per key)
 *   obj(meshes, name) -> {obj, mtl}   text, a material per colour
 *   stl(meshes, name) -> Uint8Array   binary STL (millimetres - what printers expect)
 *   3.236.0 (Forma idea 6 - "Unreal export extras: UCX_ collision hulls and LODs"): glb(…, o.hulls) adds a CONVEX HULL per solid
 *                   as a mesh + node "UCX_<model>_NN" (the name Unreal and other game engines read as collision, not drawn).
 *                   hull(points) is our own incremental 3D convex hull; hullSets(M) = the points of each solid (and of the loose faces).
 * Pure (Node: scripts/test-pushpull619.js, test-pp323600.js). */
(function (root) {
  "use strict";
  const DEF = "#d8d2c4";
  function meshes(M, tri) {
    const by = new Map(), hg = new Set((M.g || []).filter((g) => g.hidden).map((g) => g.id));
    for (const F of M.f) {
      if (F.hid || (F.grp != null && hg.has(F.grp))) continue;           // 3.8.0: 👁 hidden in the outline - not exported
      const col = F.mat || DEF, T = tri(F); if (!T || !T.length) continue;
      if (!by.has(col)) by.set(col, { color: col, pos: [], nrm: [], idx: [] });
      const g = by.get(col);
      for (const t of T) {
        const a = t[0], b = t[1], c = t[2];
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-14) continue;
        n = [n[0] / l, n[1] / l, n[2] / l];
        const base = g.pos.length / 3;
        [a, b, c].forEach((p) => { g.pos.push(p[0], p[1], p[2]); g.nrm.push(n[0], n[1], n[2]); });
        g.idx.push(base, base + 1, base + 2);
      }
    }
    return [...by.values()].filter((g) => g.idx.length);
  }
  /** 3.236.0: the 3D convex hull of points [[x, y, z] …] -> {v: [[x, y, z]], f: [[a, b, c]] (outward, counter-clockwise)} | null (flat / too few) */
  function hull(pts0) {
    const seen = new Set(), pts = [];
    for (const p of pts0 || []) { if (!p || !p.every(Number.isFinite)) continue; const k = p.map((x) => Math.round(x * 1e7)).join(","); if (!seen.has(k)) { seen.add(k); pts.push(p); } }
    if (pts.length < 4) return null;
    if (pts.length > 4000) {                                            // a big mesh: its extreme points in 1500 directions (the hull of those is the hull, to collision's needs)
      const keep = new Set(), n = 1500, ga = Math.PI * (3 - Math.sqrt(5));
      for (let k = 0; k < n; k++) { const z = 1 - (2 * k + 1) / n, r = Math.sqrt(1 - z * z), d = [r * Math.cos(ga * k), r * Math.sin(ga * k), z]; let bi = 0, bv = -Infinity; pts.forEach((p, i) => { const v = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; if (v > bv) { bv = v; bi = i; } }); keep.add(bi); }
      const kept = [...keep].map((i) => pts[i]); pts.length = 0; pts.push(...kept);
      if (pts.length < 4) return null;
    }
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    let lo = pts[0], hi = pts[0]; for (const p of pts) { if (p[0] < lo[0]) lo = p; if (p[0] > hi[0]) hi = p; }
    let span = 0; for (const p of pts) span = Math.max(span, Math.abs(p[0] - lo[0]), Math.abs(p[1] - lo[1]), Math.abs(p[2] - lo[2]));
    const eps = Math.max(1e-12, span * 1e-9);
    let i0 = pts.indexOf(lo), i1 = pts.indexOf(hi); if (i0 === i1) { let bd = -1; pts.forEach((p, i) => { const d = Math.hypot(...sub(p, lo)); if (d > bd) { bd = d; i1 = i; } }); }
    const A = pts[i0], B = pts[i1], AB = sub(B, A); let i2 = -1, bd = eps;
    pts.forEach((p, i) => { const d = Math.hypot(...cr(AB, sub(p, A))); if (d > bd) { bd = d; i2 = i; } }); if (i2 < 0) return null;
    const N0 = cr(AB, sub(pts[i2], A)); let i3 = -1; bd = eps * Math.hypot(...N0);
    pts.forEach((p, i) => { const d = Math.abs(dt(N0, sub(p, A))); if (d > bd) { bd = d; i3 = i; } }); if (i3 < 0) return null;
    const C = [0, 1, 2].map((k) => (pts[i0][k] + pts[i1][k] + pts[i2][k] + pts[i3][k]) / 4);   // inside
    let F = [];
    const mk = (a, b, c) => { let f = [a, b, c], n = cr(sub(pts[b], pts[a]), sub(pts[c], pts[a])); if (dt(n, sub(pts[a], C)) < 0) { f = [a, c, b]; n = [-n[0], -n[1], -n[2]]; } const l = Math.hypot(...n) || 1; return { v: f, n: [n[0] / l, n[1] / l, n[2] / l], d: 0 }; };
    const fin = (f) => { f.d = dt(f.n, pts[f.v[0]]); return f; };
    F = [mk(i0, i1, i2), mk(i0, i1, i3), mk(i0, i2, i3), mk(i1, i2, i3)].map(fin);
    const used = new Set([i0, i1, i2, i3]);
    for (let i = 0; i < pts.length; i++) {
      if (used.has(i)) continue;
      const p = pts[i], vis = F.filter((f) => dt(f.n, p) - f.d > eps); if (!vis.length) continue;
      const cnt = new Map(); for (const f of vis) for (let k = 0; k < 3; k++) { const a = f.v[k], b = f.v[(k + 1) % 3], key = a < b ? a + "_" + b : b + "_" + a; const e = cnt.get(key); if (e) e.n++; else cnt.set(key, { a, b, n: 1 }); }
      const vs = new Set(vis); F = F.filter((f) => !vs.has(f));
      for (const e of cnt.values()) if (e.n === 1) F.push(fin(mk(e.a, e.b, i)));
      used.add(i);
    }
    const map = new Map(), v = [], f = F.map((x) => x.v.map((k) => { if (!map.has(k)) { map.set(k, v.length); v.push(pts[k].slice()); } return map.get(k); }));
    return { v, f };
  }
  /** 3.236.0: the points of each solid's faces (M.f grouped by their group - a 🧊 solid / a drawn group) + the loose faces' -> [{name, pts}] (Z up m) */
  function hullSets(M) {
    const hg = new Set((M.g || []).filter((g) => g.hidden).map((g) => g.id)), by = new Map();
    for (const F of M.f || []) { if (F.hid || (F.grp != null && hg.has(F.grp))) continue; const k = F.grp == null ? "loose" : "g" + F.grp; if (!by.has(k)) by.set(k, []); const L = by.get(k); for (const loop of F.loops || []) for (const i of loop) if (M.v[i]) L.push(M.v[i]); }
    const nameOf = (k) => { const so = (M.solids || []).find((x) => "g" + x.gid === k); return so ? so.name : k === "loose" ? "loose" : k; };
    return [...by.entries()].map(([k, pts]) => ({ name: nameOf(k), pts })).filter((x) => x.pts.length >= 4);
  }
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const rgb = (hex0) => { const hex = root.PPFurn && root.PPFurn.hex ? root.PPFurn.hex(hex0) : hex0; const h = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex : DEF; return [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255); };
  const yUp = (a) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { o[i] = a[i]; o[i + 1] = a[i + 2]; o[i + 2] = -a[i + 1]; } return o; };
  function glb(list, name, lights, opt) {
    const views = [], accessors = [], materials = [], primitives = [], chunks = [], images = [], textures = [], imgIx = new Map();
    let off = 0;
    const view = (bytes, target) => { const pad = (4 - (bytes.length % 4)) % 4; const b = new Uint8Array(bytes.length + pad); b.set(bytes); views.push({ buffer: 0, byteOffset: off, byteLength: bytes.length, target }); chunks.push(b); off += b.length; return views.length - 1; };
    (list || []).forEach((g) => {
      const P = yUp(g.pos), N = yUp(g.nrm), I = new Uint32Array(g.idx);
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
      const vp = view(new Uint8Array(P.buffer), 34962), vn = view(new Uint8Array(N.buffer), 34962), vi = view(new Uint8Array(I.buffer), 34963);
      accessors.push({ bufferView: vp, componentType: 5126, count: P.length / 3, type: "VEC3", min: mn, max: mx }, { bufferView: vn, componentType: 5126, count: N.length / 3, type: "VEC3" },
        { bufferView: vi, componentType: 5125, count: I.length, type: "SCALAR" });
      const a = accessors.length - 3, c = rgb(g.color).map(lin);
      const pm = root.PPMaterials && root.PPMaterials.parse(g.color);   // 3.321.0: a ◈ solid material - its metal / roughness / see-through in the glTF
      const al = pm && pm.m.opacity < 1 ? pm.m.opacity : g.alpha != null && g.alpha < 1 ? g.alpha : 1;
      materials.push(Object.assign({ name: pm ? "pp_" + pm.m.id + (pm.tint ? "_" + pm.tint.slice(1) : "") : "pp_" + String(g.color).replace("#", "") + (al < 1 ? "_glass" : ""), doubleSided: true,
        pbrMetallicRoughness: { baseColorFactor: c.concat([al]), metallicFactor: pm ? pm.m.metal : 0, roughnessFactor: pm ? pm.m.rough : al < 1 ? 0.05 : 0.85 } }, al < 1 ? { alphaMode: "BLEND" } : {}, pm && pm.m.glow ? { emissiveFactor: c.slice(0, 3) } : {}));   // 3.559.0: a lamp glows there too
      const att = { POSITION: a, NORMAL: a + 1 };
      if (g.img && g.img.bytes && g.uv && g.uv.length === P.length / 3 * 2) {   // 3.6.0: 📽 a projected picture
        const U = new Float32Array(g.uv); accessors.push({ bufferView: view(new Uint8Array(U.buffer), 34962), componentType: 5126, count: U.length / 2, type: "VEC2" }); att.TEXCOORD_0 = accessors.length - 1;
        const k = g.img.key || g.src || ("img" + textures.length);
        if (!imgIx.has(k)) { images.push({ bufferView: view(g.img.bytes), mimeType: g.img.mime === "image/jpeg" ? "image/jpeg" : "image/png", name: String(g.name || "picture").slice(0, 80) }); textures.push({ sampler: 0, source: images.length - 1 }); imgIx.set(k, textures.length - 1); }
        const m = materials[materials.length - 1]; m.name = "pp_projected_" + imgIx.get(k); m.pbrMetallicRoughness.baseColorTexture = { index: imgIx.get(k) }; m.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, 1];
      }
      primitives.push({ attributes: att, indices: a + 2, material: materials.length - 1, mode: 4 });
    });
    let bin = new Uint8Array(off), binOut = null; let p = 0; chunks.forEach((b) => { bin.set(b, p); p += b.length; });
    const nm = String(name || "model");
    const json = { asset: { version: "2.0", generator: "bitGen Studio Sketcher" }, scene: 0, scenes: [{ name: nm, nodes: [0] }], nodes: [{ name: nm, mesh: 0 }],
      meshes: [{ name: nm, primitives }], materials, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] };
    // 3.236.0: UCX_ collision hulls (one per solid) - meshes the game engines read as collision (Y up, as the model)
    const HS = (opt && opt.hulls) || []; let nh = 0;
    HS.forEach((h) => {
      const H = hull(h.pts); if (!H) return;
      const P = yUp(new Float32Array([].concat(...H.v))), I = new Uint32Array([].concat(...H.f));
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
      const vp = view(new Uint8Array(P.buffer), 34962), vi = view(new Uint8Array(I.buffer), 34963);
      accessors.push({ bufferView: vp, componentType: 5126, count: P.length / 3, type: "VEC3", min: mn, max: mx }, { bufferView: vi, componentType: 5125, count: I.length, type: "SCALAR" });
      const hn = "UCX_" + nm + "_" + String(nh++).padStart(2, "0");
      json.meshes.push({ name: hn, primitives: [{ attributes: { POSITION: accessors.length - 2 }, indices: accessors.length - 1, mode: 4 }] });
      json.nodes.push({ name: hn, mesh: json.meshes.length - 1, extras: { collision: true, from: String(h.name || "") } }); json.scenes[0].nodes.push(json.nodes.length - 1);
    });
    if (nh) { const bin2 = new Uint8Array(off); let q = 0; chunks.forEach((b) => { bin2.set(b, q); q += b.length; }); json.buffers[0].byteLength = bin2.length; binOut = bin2; }
    if (images.length) Object.assign(json, { images, textures, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }] });   // 3.6.0: linear, clamped
    const LL = (lights || []).filter((L) => L && Array.isArray(L.p));
    if (LL.length) {
      json.extensionsUsed = ["KHR_lights_punctual"];
      json.extensions = { KHR_lights_punctual: { lights: LL.map((L) => Object.assign({ name: String(L.name || "light"), type: L.type === "spot" ? "spot" : "point", color: rgb(L.color).map(lin), intensity: +L.cd || 1 },
        L.type === "spot" ? { spot: { innerConeAngle: Math.max(0, (L.ang || 40) * Math.PI / 360 * 0.45), outerConeAngle: Math.min(Math.PI / 2, (L.ang || 40) * Math.PI / 360) } } : {})) } };
      LL.forEach((L, i) => { json.nodes.push(Object.assign({ name: String(L.name || "light") + " " + (i + 1), translation: [L.p[0], L.p[2], -L.p[1]], extensions: { KHR_lights_punctual: { light: i } } }, L.type === "spot" ? { rotation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2] } : {})); json.scenes[0].nodes.push(json.nodes.length - 1); });
    }
    if (binOut) bin = binOut;
    let jb = new TextEncoder().encode(JSON.stringify(json)); const jp = (4 - (jb.length % 4)) % 4;
    if (jp) { const t = new Uint8Array(jb.length + jp); t.set(jb); t.fill(0x20, jb.length); jb = t; }
    const out = new Uint8Array(12 + 8 + jb.length + 8 + bin.length), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
    dv.setUint32(12, jb.length, true); dv.setUint32(16, 0x4e4f534a, true); out.set(jb, 20);
    dv.setUint32(20 + jb.length, bin.length, true); dv.setUint32(24 + jb.length, 0x004e4942, true); out.set(bin, 28 + jb.length);
    return out;
  }
  function obj(list, name) {
    const nm = String(name || "model").replace(/[^\w-]+/g, "_");
    let o = "# bitGen Studio Sketcher\nmtllib " + nm + ".mtl\no " + nm + "\n", m = "", base = 1;
    (list || []).forEach((g) => {
      const mat = "pp_" + String(g.color).replace("#", ""), c = rgb(g.color);
      const al = g.alpha != null && g.alpha < 1 ? g.alpha : 1, mat2 = mat + (al < 1 ? "_glass" : "");
      if (!m.includes("newmtl " + mat2 + "\n")) m += "newmtl " + mat2 + "\nKd " + c.map((x) => x.toFixed(4)).join(" ") + "\nKa 0 0 0\nd " + al + "\n\n";
      for (let i = 0; i < g.pos.length; i += 3) o += "v " + g.pos[i] + " " + g.pos[i + 2] + " " + (-g.pos[i + 1]) + "\n";   // Y up
      o += "usemtl " + mat2 + "\n";
      for (let i = 0; i < g.idx.length; i += 3) o += "f " + (g.idx[i] + base) + " " + (g.idx[i + 1] + base) + " " + (g.idx[i + 2] + base) + "\n";
      base += g.pos.length / 3;
    });
    return { obj: o, mtl: m };
  }
  function stl(list, name) {
    let n = 0; (list || []).forEach((g) => { n += g.idx.length / 3; });
    const out = new Uint8Array(84 + n * 50), dv = new DataView(out.buffer);
    const head = new TextEncoder().encode(("bitGen Studio Sketcher " + String(name || "")).slice(0, 79)); out.set(head, 0);
    dv.setUint32(80, n, true);
    let p = 84;
    (list || []).forEach((g) => {
      for (let i = 0; i < g.idx.length; i += 3) {
        const a = g.idx[i] * 3; dv.setFloat32(p, g.nrm[a], true); dv.setFloat32(p + 4, g.nrm[a + 1], true); dv.setFloat32(p + 8, g.nrm[a + 2], true); p += 12;
        for (let k = 0; k < 3; k++) { const q = g.idx[i + k] * 3; for (let j = 0; j < 3; j++) { dv.setFloat32(p, g.pos[q + j] * 1000, true); p += 4; } }
        p += 2;
      }
    });
    return out;
  }
  /** 3.204.0: a zip of {name: Uint8Array | string} kept as they are (stored, no packing) - what a .3mf is */
  let CRC = null;
  function crc32(u) {
    if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0;
  }
  function zipStore(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const [name, data] of Object.entries(files)) {
      const nb = enc.encode(name), d = typeof data === "string" ? enc.encode(data) : data, crc = crc32(d);
      const h = new Uint8Array(30 + nb.length), dv = new DataView(h.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(8, 0, true); dv.setUint16(10, 0, true); dv.setUint16(12, 0x21, true);
      dv.setUint32(14, crc, true); dv.setUint32(18, d.length, true); dv.setUint32(22, d.length, true); dv.setUint16(26, nb.length, true); h.set(nb, 30);
      const c = new Uint8Array(46 + nb.length), cv = new DataView(c.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(14, 0x21, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, d.length, true); cv.setUint32(24, d.length, true); cv.setUint16(28, nb.length, true); cv.setUint32(42, off, true); c.set(nb, 46);
      parts.push(h, d); cen.push(c); off += h.length + d.length;
    }
    const csz = cen.reduce((a, c) => a + c.length, 0), e = new Uint8Array(22), ev = new DataView(e.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, cen.length, true); ev.setUint16(10, cen.length, true); ev.setUint32(12, csz, true); ev.setUint32(16, off, true);
    const all = parts.concat(cen, [e]), out = new Uint8Array(all.reduce((a, x) => a + x.length, 0)); let p = 0; for (const x of all) { out.set(x, p); p += x.length; } return out;
  }
  /** 3.204.0 (claude/PROPOSAL-FORMA-IDEAS.md 4): the model as .3mf - ONE mesh in millimetres (the corners joined, so a slicer
      gets a closed body), each triangle its colour (basematerials) -> Uint8Array (a zip) */
  function threemf(list, name) {
    const key = new Map(), V = [], T = [], cols = [];
    const xml = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || "")); return "#" + (m ? m[1].toUpperCase() : "BBBBBB") + "FF"; };
    (list || []).forEach((g) => {
      let ci = cols.indexOf(hex(g.color)); if (ci < 0) { cols.push(hex(g.color)); ci = cols.length - 1; }
      const vid = (q) => { const x = +(g.pos[q] * 1000).toFixed(4), y = +(g.pos[q + 1] * 1000).toFixed(4), z = +(g.pos[q + 2] * 1000).toFixed(4), k = x + "," + y + "," + z; let i = key.get(k); if (i == null) { i = V.length; V.push([x, y, z]); key.set(k, i); } return i; };
      for (let i = 0; i < g.idx.length; i += 3) { const a = vid(g.idx[i] * 3), b = vid(g.idx[i + 1] * 3), c = vid(g.idx[i + 2] * 3); if (a !== b && b !== c && a !== c) T.push([a, b, c, ci]); }
    });
    const model = '<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n' +
      ' <metadata name="Title">' + xml(name || "bitGen Studio") + '</metadata>\n <metadata name="Application">bitGen Studio Sketcher</metadata>\n <resources>\n' +
      '  <basematerials id="1">\n' + cols.map((c, i) => '   <base name="colour ' + (i + 1) + '" displaycolor="' + c + '"/>').join("\n") + '\n  </basematerials>\n' +
      '  <object id="2" type="model" pid="1" pindex="0" name="' + xml(name || "model") + '">\n   <mesh>\n    <vertices>\n' +
      V.map((v) => '     <vertex x="' + v[0] + '" y="' + v[1] + '" z="' + v[2] + '"/>').join("\n") + '\n    </vertices>\n    <triangles>\n' +
      T.map((t) => '     <triangle v1="' + t[0] + '" v2="' + t[1] + '" v3="' + t[2] + '"' + (t[3] ? ' pid="1" p1="' + t[3] + '"' : "") + '/>').join("\n") + '\n    </triangles>\n   </mesh>\n  </object>\n </resources>\n' +
      ' <build>\n  <item objectid="2"/>\n </build>\n</model>\n';
    return zipStore({
      "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>\n',
      "_rels/.rels": '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>\n',
      "3D/3dmodel.model": model,
    });
  }
  const api = { meshes, glb, obj, stl, threemf, zipStore, crc32, DEF, hull, hullSets };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPOut = api;
})(typeof window !== "undefined" ? window : globalThis);
