/* pcpath3d.js — A 3D PATH FOR TEXT (3.70.0), window.PCPath3D.
 *
 * Tim (verbatim): "is it possible to create a 3d path?" ... "lets do next first then the path".
 *
 * A text on a path (pctext.js t.path - a curve or a circle) can have its path lifted into 3D: t.path.d3 =
 * {on, shape, turn °, tilt °, lens °, wrap %, turns, height, radius, back "show" | "fade" | "hide", fade %}.
 *   shape "tilt"      the path as it is, on a flat sheet turned in space (a ring of text round a tilted circle - Turn /
 *                     Tilt - its far side behind)
 *   shape "cylinder"  the path wrapped round an upright cylinder (Wrap % = how much of the way round the path's width goes)
 *   shape "sphere"    the path wrapped round a ball (Wrap % the same; up / down follow the ball too)
 *   shape "helix"     a spiral round an upright axis (Turns - 0 = as many as the words need, Height, Radius), climbing
 *                     as it reads - the path's drawn shape is not used
 * Every letter stands on the 3D curve facing out from it (its up = the curve's direction × the outward normal), turned with
 * the whole and seen through a lens (0° = no perspective): further away = smaller; letters whose face turns away are shown
 * mirrored (Back: Show), faded or hidden; Fade % dims the far side. The far letters are drawn first.
 * pctext.js asks places(t, poly, widths, opts) when t.path.d3.on - {places [{i, x, y, a, w, m, on, z, alpha}], mid} -
 * so drawing, the box, the hit test, the Move tool's slide along the path and the subtext (the other side) all work.
 * stand (shape "tilt"): the letters stand up on the path (a crown / an orbit) instead of lying on it.
 * 3.71.0 (Tim: "finish the 3d path"): z [per control point, px towards you] - a curve with the Flat shape bends into depth
 * (catmull3 / depthPoly); ✋ Shape it on the canvas = the tool "path3d": drag a point's handle up / down (nearer / further),
 * drag anywhere else to turn the view (Turn / Tilt); one undo step per drag (liveSet / commitLive); ⟲ Flat; Enter / Esc.
 * Properties ▸ 🧊 3D path (a text on a path picked): ☐ 3D, Shape, Turn, Tilt, Lens, Wrap / Turns / Height / Radius, Back,
 * Fade far side - one undo step each.
 * Pure (Node: scripts/test-ie37000.js): clean, curve3d, rotate, project, places, SHAPES, BACKS.
 */
(function (root) {
  "use strict";
  const SHAPES = [["tilt", "Flat, turned in space"], ["cylinder", "Round a cylinder"], ["sphere", "Round a ball"], ["helix", "A spiral (helix)"]];
  const BACKS = [["show", "Show (mirrored)"], ["fade", "Fade"], ["hide", "Hide"]];
  const n = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  /** d3 made safe (shape defaults to "tilt": a ring of text round a circle seen at 60°) */
  function clean(d) {
    const x = d && typeof d === "object" ? d : {};
    return { on: !!x.on, shape: SHAPES.some(([v]) => v === x.shape) ? x.shape : "tilt", turn: n(x.turn, -180, 180, 0), tilt: n(x.tilt, -180, 180, x.shape === "helix" ? 15 : 60),
      lens: n(x.lens, 0, 120, 35), wrap: n(x.wrap, 5, 100, 50), turns: n(x.turns, 0, 20, 0), height: n(x.height, 0, 20000, 0), radius: n(x.radius, 0, 20000, 0),
      back: BACKS.some(([v]) => v === x.back) ? x.back : "fade", fade: n(x.fade, 0, 100, 50), stand: !!x.stand,
      z: Array.isArray(x.z) ? x.z.slice(0, 400).map((v) => n(v, -20000, 20000, 0)) : [] };
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  /** the path in 3D round its own middle: [{p: [x, y, z], nrm: [x, y, z] (outward / towards the viewer)}] (y down, z towards
   *  the viewer); poly = the 2D path (picture px), mid its middle */
  function curve3d(poly, d, mid, textLen) {
    const o = clean(d), out = [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const W = Math.max(1, x1 - x0), Hh = Math.max(1, y1 - y0), c = mid || { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    if (o.shape === "helix") {
      let L = 0; const acc = [0]; for (let i = 1; i < poly.length; i++) { L += Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); acc.push(L); }
      // the spiral is the shape (the path's own drawing is not used): Radius (0 = half the path's width), Height (0 = 1.2 x
      // the radius), Turns (0 = as many as the words need - textLen from places(), else the path's length)
      const R = o.radius || Math.max(20, W / 2), need = (textLen || L) * 1.04, H = o.height || R * 1.2;
      const turns = o.turns > 0.05 && !o.autoTurns ? o.turns : Math.max(0.25, need / (2 * Math.PI * R)), N = Math.max(48, Math.round(turns * 96));
      for (let k = 0; k <= N; k++) { const u = k / N, th = turns * 2 * Math.PI * u; out.push({ p: [R * Math.sin(th), (0.5 - u) * H, R * Math.cos(th)], nrm: [Math.sin(th), 0, Math.cos(th)] }); }
      return out;
    }
    if (o.shape === "cylinder" || o.shape === "sphere") {
      const ang = o.wrap / 100 * 2 * Math.PI, R = W / ang;
      // a straight path is two points: wrapped as they are, the curve would be a chord through the cylinder - every few px
      for (const q of resample(poly, Math.max(1, W / 240))) {
        const lon = (q[0] - c.x) / R, y = q[1] - c.y;
        if (o.shape === "cylinder") out.push({ p: [R * Math.sin(lon), y, R * Math.cos(lon)], nrm: [Math.sin(lon), 0, Math.cos(lon)] });
        else { const lat = Math.max(-1.55, Math.min(1.55, y / R)); const v = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]; out.push({ p: [R * v[0], R * v[1], R * v[2]], nrm: v }); }
      }
      return out;
    }
    for (const q of poly) out.push({ p: [q[0] - c.x, q[1] - c.y, +q[2] || 0], nrm: [0, 0, 1] });   // 3.71.0: + each point's depth
    return out;
  }
  /** 3.71.0: a Catmull-Rom curve through 3D points (pctext.js's catmull with z) */
  function catmull3(pts, steps) {
    const P = (pts || []).filter((p) => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]));
    const z = (p) => (isFinite(p[2]) ? +p[2] : 0);
    if (P.length < 3) return P.map((p) => [p[0], p[1], z(p)]);
    const nn = Math.max(2, steps || 12), out = [], cr = (a, b, c, d, t, t2, t3) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < nn; k++) { const t = k / nn, t2 = t * t, t3 = t2 * t; out.push([cr(p0[0], p1[0], p2[0], p3[0], t, t2, t3), cr(p0[1], p1[1], p2[1], p3[1], t, t2, t3), cr(z(p0), z(p1), z(p2), z(p3), t, t2, t3)]); }
    }
    const L = P[P.length - 1]; out.push([L[0], L[1], z(L)]);
    return out;
  }
  /** 3.71.0: a curve path's points with their DEPTH (d3.z[i], px towards you) as a 3D polyline in picture px (the same
   *  direction as pctext.js polyOf - flip / mirror reverse it) | null (no depths, not a curve) */
  function depthPoly(t) {
    const p = t && t.path, d = p && p.d3;
    if (!p || p.kind !== "curve" || !d || !Array.isArray(d.z) || !d.z.some((v) => +v) || !Array.isArray(p.pts) || p.pts.length < 2) return null;
    const out = catmull3(p.pts.map((q, i) => [t.x + q[0], t.y + q[1], +d.z[i] || 0]), 16);
    return !!p.flip !== !!p.mirror ? out.reverse() : out;
  }
  /** the path with a point every `step` px (its own points kept) */
  function resample(poly, step) {
    const out = [poly[0]];
    for (let i = 1; i < poly.length; i++) {
      const a = poly[i - 1], b = poly[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / step));
      for (let j = 1; j <= k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
    }
    return out;
  }
  /** turned: Tilt round the X axis (the top goes away for a positive tilt), then Turn round the upright axis */
  function rotate(v, o) {
    const t = (o.tilt || 0) * Math.PI / 180, y = (o.turn || 0) * Math.PI / 180, ct = Math.cos(t), st = Math.sin(t), cy = Math.cos(y), sy = Math.sin(y);
    const a = [v[0], v[1] * ct - v[2] * st, v[1] * st + v[2] * ct];
    return [a[0] * cy + a[2] * sy, a[1], -a[0] * sy + a[2] * cy];
  }
  /** seen through the lens: f = the camera's distance; 0 lens = no perspective. -> [x, y, scale] (round the middle) */
  function project(v, f) { if (!(f > 0)) return [v[0], v[1], 1]; const s = f / Math.max(f * 0.05, f - v[2]); return [v[0] * s, v[1] * s, s]; }
  function lensDist(o, ext) { return o.lens > 0.5 ? (ext / 2) / Math.tan((o.lens * Math.PI / 180) / 2) + ext / 2 : 0; }
  /**
   * the letters' places on the 3D path: widths (px), opts {offset %, align left | center | right, closed, size (the font
   * px, for the up vector's length)} -> {places, mid, f}
   */
  function places(t, poly, widths, opts) {
    const o = clean(t.path && t.path.d3), op = opts || {};
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, dp = o.shape === "tilt" ? depthPoly(t) : null;
    const C = curve3d(dp || poly, o, mid, widths.reduce((a, w) => a + w, 0));
    // STAND UP (a flat path turned in space): the letters stand on it - their up is the sheet's normal - instead of lying
    // on it; a closed path then runs the other way round, so the side nearest you reads the right way
    const stand = o.shape === "tilt" && o.stand;
    if (stand && op.closed) C.reverse();
    // arc length along the 3D curve (before turning - the letters keep their size on it)
    const len = [0]; for (let i = 1; i < C.length; i++) len.push(len[i - 1] + Math.hypot(...sub(C[i].p, C[i - 1].p)));
    const T = len[len.length - 1] || 1, total = widths.reduce((s, w) => s + w, 0), closed = !!op.closed && o.shape !== "helix";   // a spiral has two ends
    const anchor = (op.offset == null ? 0 : +op.offset) / 100 * T;
    let s = anchor - (op.align === "center" ? total / 2 : op.align === "right" ? total : 0);
    let ext = 0; for (const c of C) ext = Math.max(ext, Math.hypot(c.p[0], c.p[1], c.p[2]));
    const f = lensDist(o, Math.max(1, ext * 2));
    const at = (q) => {
      let qq = closed ? ((q % T) + T) % T : Math.max(0, Math.min(T, q)), lo = 0, hi = len.length - 1;
      while (hi - lo > 1) { const mm = (lo + hi) >> 1; if (len[mm] <= qq) lo = mm; else hi = mm; }
      const seg = len[hi] - len[lo] || 1, u = (qq - len[lo]) / seg, A = C[lo], B = C[hi];
      const tan = norm(sub(B.p, A.p)), nr = [A.nrm[0] + (B.nrm[0] - A.nrm[0]) * u, A.nrm[1] + (B.nrm[1] - A.nrm[1]) * u, A.nrm[2] + (B.nrm[2] - A.nrm[2]) * u];
      const dn = nr[0] * tan[0] + nr[1] * tan[1] + nr[2] * tan[2];          // 3.71.0: square to the curve (a path going into depth)
      return { p: [A.p[0] + (B.p[0] - A.p[0]) * u, A.p[1] + (B.p[1] - A.p[1]) * u, A.p[2] + (B.p[2] - A.p[2]) * u], nrm: norm([nr[0] - dn * tan[0], nr[1] - dn * tan[1], nr[2] - dn * tan[2]]), tan };
    };
    const zs = []; for (const c of C) zs.push(rotate(c.p, o)[2]);
    const zmin = Math.min(...zs), zmax = Math.max(...zs), h = Math.max(1, +op.size || 40) * 0.5;
    const out = [];
    widths.forEach((w, i) => {
      const midS = s + w / 2, on = closed || (midS >= 0 && midS <= T), k = at(midS);
      const up = stand ? k.nrm : norm(crossV(k.tan, k.nrm));          // the letter's up (canvas y is its down)
      let face = stand ? norm(crossV(k.tan, k.nrm)) : k.nrm;           // which way its face looks: standing - out from the middle
      if (stand && face[0] * k.p[0] + face[1] * k.p[1] + face[2] * k.p[2] < 0) face = [-face[0], -face[1], -face[2]];
      const P = rotate(k.p, o), Tn = rotate(k.tan, o), U = rotate(up, o), N = rotate(face, o);
      const p0 = project(P, f), pa = project([P[0] + Tn[0] * h, P[1] + Tn[1] * h, P[2] + Tn[2] * h], f), pd = project([P[0] - U[0] * h, P[1] - U[1] * h, P[2] - U[2] * h], f);
      const m = [(pa[0] - p0[0]) / h, (pa[1] - p0[1]) / h, (pd[0] - p0[0]) / h, (pd[1] - p0[1]) / h];
      const facing = N[2] >= 0, far = zmax > zmin ? (zmax - P[2]) / (zmax - zmin) : 0;
      let alpha = 1 - (o.fade / 100) * far;
      if (!facing) { if (o.back === "hide") alpha = 0; else if (o.back === "fade") alpha *= 0.35; }
      out.push({ i, x: mid.x + p0[0], y: mid.y + p0[1], a: Math.atan2(m[1], m[0]), w, m, on: on && alpha > 0.01, z: P[2], alpha: Math.max(0, Math.min(1, alpha)), facing });
      s += w;
    });
    return { places: out, mid, f };
  }
  /** 3.71.0: where a curve path's control points are seen (picture px) - the canvas handles. poly = pctext.js polyOf(t) */
  function handles(t, poly) {
    const o = clean(t.path && t.path.d3), p = t.path; if (!p || p.kind !== "curve" || !Array.isArray(p.pts) || !poly || !poly.length) return [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, dp = depthPoly(t), C = curve3d(dp || poly, o, mid, 0);
    let ext = 0; for (const c of C) ext = Math.max(ext, Math.hypot(c.p[0], c.p[1], c.p[2]));
    const f = lensDist(o, Math.max(1, ext * 2)), z = Array.isArray(o.z) ? o.z : [];
    return p.pts.map((q, i) => { const P = rotate([t.x + q[0] - mid.x, t.y + q[1] - mid.y, +z[i] || 0], o), s0 = project(P, f), base = project(rotate([t.x + q[0] - mid.x, t.y + q[1] - mid.y, 0], o), f);
      return { i, x: mid.x + s0[0], y: mid.y + s0[1], bx: mid.x + base[0], by: mid.y + base[1], z: +z[i] || 0 }; });
  }
  const pure = { SHAPES, BACKS, clean, curve3d, rotate, project, lensDist, places, catmull3, depthPoly, handles };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ Properties ▸ 🧊 3D path ================================ */
  function install(E) {
    const doc = root.document;
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    let openWanted = null;
    const onPath = (A) => !!(A && A.type === "text" && A.text && A.text.path && (A.text.path.kind === "curve" || A.text.path.kind === "circle"));
    function set(A, label, patch) { E.setLayer(A, label, (x) => { x.text.path.d3 = Object.assign(clean(x.text.path.d3), patch); }); if (E.ui.props) E.ui.props(); }
    E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => {
      if (!onPath(A)) return;
      const o = clean(A.text.path.d3), $ = (id) => doc.getElementById(id);
      const num = (id, v, lo, hi, w, tip) => `<input type="number" id="${id}" min="${lo}" max="${hi}" step="any" value="${Math.round((+v || 0) * 100) / 100}" style="width:${w}px" title="${esc(tip)}">`;
      const d = doc.createElement("details"); d.id = "pp3dPath"; d.style.marginTop = "6px"; d.open = openWanted == null ? o.on : openWanted;
      const more = o.shape === "helix" ? `<span>Turns</span>${num("pp3N", o.turns, 0, 20, 46, "How many times round - 0 = as many as the words need")}<span>Height</span>${num("pp3H", o.height, 0, 20000, 56, "The spiral's height (px) - 0 = from the path")}<span>Radius</span>${num("pp3R", o.radius, 0, 20000, 56, "The spiral's radius (px) - 0 = half the path's width")}`
        : o.shape === "tilt" ? "" : `<span title="How much of the way round the path's width goes">Wrap</span>${num("pp3W", o.wrap, 5, 100, 46, "Wrap (%)")}<span>%</span>`;
      d.innerHTML = `<summary style="cursor:pointer" title="The text's path lifted into 3D - turned, tilted, seen in perspective"><b>🧊 3D path</b> <span style="color:var(--pc-dim)">${o.on ? esc((SHAPES.find(([v]) => v === o.shape) || SHAPES[0])[1]) : "off"}</span></summary>
        <div class="kxrow"><label><input type="checkbox" id="pp3On"${o.on ? " checked" : ""}> 3D</label><select id="pp3S" title="How the path goes into 3D">${SHAPES.map(([v, l]) => `<option value="${v}"${v === o.shape ? " selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="kxrow"><span>Turn</span>${num("pp3T", o.turn, -180, 180, 50, "Turn round the upright axis (°)")}<span>Tilt</span>${num("pp3I", o.tilt, -180, 180, 50, "Tilt - the top away from you (°)")}<span>Lens</span>${num("pp3L", o.lens, 0, 120, 44, "The lens angle (°): 0 = no perspective, more = stronger")}</div>
        ${more ? `<div class="kxrow">${more}</div>` : ""}
        ${o.shape === "tilt" ? `<div class="kxrow"><label title="The letters stand up on the path (a crown, an orbit) instead of lying on it (writing round a plate)"><input type="checkbox" id="pp3U"${o.stand ? " checked" : ""}> Letters stand up</label></div>` : ""}
        <div class="kxrow"><button class="ghost" id="pp3Edit" title="On the canvas: drag a curve's points nearer / further (Flat shape), drag elsewhere to turn the view">✋ Shape it on the canvas</button>${o.z.some((v) => v) ? `<span style="color:var(--pc-dim)">${o.z.filter((v) => v).length} point(s) in depth</span>` : ""}</div>
        <div class="kxrow"><span>Back</span><select id="pp3B" title="The letters whose face turns away from you">${BACKS.map(([v, l]) => `<option value="${v}"${v === o.back ? " selected" : ""}>${l}</option>`).join("")}</select>
          <span title="The far side dimmer">Fade far side</span>${num("pp3F", o.fade, 0, 100, 44, "Fade (%)")}<span>%</span></div>`;
      box.appendChild(d);
      d.addEventListener("toggle", () => { openWanted = d.open; });
      $("pp3On").onchange = () => set(A, $("pp3On").checked ? "3D path on" : "3D path off", { on: $("pp3On").checked });
      $("pp3S").onchange = () => set(A, "3D path shape", { shape: $("pp3S").value, on: true });
      for (const [id, k] of [["pp3T", "turn"], ["pp3I", "tilt"], ["pp3L", "lens"], ["pp3W", "wrap"], ["pp3N", "turns"], ["pp3H", "height"], ["pp3R", "radius"], ["pp3F", "fade"]]) if ($(id)) $(id).onchange = () => set(A, "3D path", { [k]: +$(id).value });
      $("pp3B").onchange = () => set(A, "3D path back", { back: $("pp3B").value });
      $("pp3Edit").onclick = () => editStart(A);
      if ($("pp3U")) $("pp3U").onchange = () => set(A, "3D path: letters stand up", { stand: $("pp3U").checked });
    }]);
    /* ---- 3.71.0: ✋ on the canvas - drag a curve's points nearer / further, drag elsewhere to turn the view */
    const S = E.S, say = (x) => (E.say ? E.say(x) : null);
    let ed = null;                       // {A, prevTool, drag}
    const curA = () => (ed ? E.S.layers.find((l) => l.id === ed.A) : null);
    function editStart(A) {
      if (!onPath(A)) return say("🧊 pick a text on a path first");
      if (!clean(A.text.path.d3).on) set(A, "3D path on", { on: true });
      ed = { A: A.id, prevTool: S.tool, drag: null }; if (E.setTool) E.setTool("path3d");
      say(A.text.path.kind === "curve" && clean(A.text.path.d3).shape === "tilt" ? "🧊 drag a point up = nearer, down = further · drag anywhere else to turn the view · Enter / Esc when done" : "🧊 drag to turn the view (point depths are for a curve with the Flat shape) · Enter / Esc when done");
    }
    function editStop() { const e = ed; ed = null; if (e && E.setTool) E.setTool(e.prevTool && e.prevTool !== "path3d" ? e.prevTool : "move"); if (E.ui.props) E.ui.props(); E.drawOverlay(); }
    const handlesOf = (A) => { const TX = root.PCText; return A && TX && TX.polyOf ? handles(A.text, TX.polyOf(A.text)) : []; };
    E.tools.path3d = {
      id: "path3d", name: "3D path", cursor: "grab",
      options: () => `<b>🧊 3D path</b><span style="color:var(--pc-dim)">drag a point: up = nearer, down = further · drag elsewhere: turn the view</span><button class="ghost" id="p3Flat" title="Every point back to depth 0">⟲ Flat</button><span style="flex:1"></span><button class="ghost" id="p3Done" title="Enter / Esc">✔ Done</button>`,
      bindOptions(o) {
        const q = (id) => o.querySelector("#" + id);
        q("p3Done").onclick = () => editStop();
        q("p3Flat").onclick = () => { const A = curA(); if (A) set(A, "3D path: flat", { z: [] }); E.drawOverlay(); };
      },
      down(e, x, y) {
        const A = curA(); if (!A) { editStop(); return false; }
        const r = 10 / (S.zoom || 1), h = handlesOf(A).find((k) => Math.hypot(k.x - x, k.y - y) <= r);
        const o = clean(A.text.path.d3);
        ed.drag = h ? { kind: "z", i: h.i, y0: e.clientY, z0: h.z, n: A.text.path.pts.length } : { kind: "orbit", x0: e.clientX, y0: e.clientY, turn: o.turn, tilt: o.tilt };
        return true;
      },
      move(e) {
        const A = curA(), d = ed && ed.drag; if (!A || !d) return;
        E.liveSet(A, (L) => {
          const d3 = L.text.path.d3 = Object.assign(clean(L.text.path.d3), {});
          if (d.kind === "z") { const z = d3.z.slice(); while (z.length < d.n) z.push(0); z[d.i] = Math.round((d.z0 - (e.clientY - d.y0) / (S.zoom || 1) * 1.5) * 10) / 10; d3.z = z; }
          else { d3.turn = Math.max(-180, Math.min(180, d.turn + (e.clientX - d.x0) * 0.4)); d3.tilt = Math.max(-180, Math.min(180, d.tilt + (e.clientY - d.y0) * 0.4)); }
        });
      },
      up() { const d = ed && ed.drag; if (!d) return; ed.drag = null; E.commitLive(d.kind === "z" ? "3D path: a point's depth" : "3D path: turned"); E.drawOverlay(); },
      key(e) { if (!ed) return false; if (e.key === "Escape" || e.key === "Enter") { editStop(); return true; } return false; },
      leave() { ed = null; },
    };
    E.overlayHooks.push((g, px) => {
      if (!ed || S.tool !== "path3d") return;
      for (const h of handlesOf(curA())) {
        g.strokeStyle = "rgba(38,128,235,.6)"; g.lineWidth = px; g.setLineDash([3 * px, 3 * px]); g.beginPath(); g.moveTo(h.bx, h.by); g.lineTo(h.x, h.y); g.stroke(); g.setLineDash([]);
        g.fillStyle = h.z > 0 ? "#ff8a00" : h.z < 0 ? "#2680eb" : "#fff"; g.strokeStyle = "#1a1a1a"; g.lineWidth = 1.5 * px;
        g.beginPath(); g.arc(h.x, h.y, 6 * px, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    });
    E.path3d = { clean, set: (A, patch) => set(A, "3D path", patch), edit: editStart, stop: editStop, handles: (A) => handlesOf(A || curA()), editing: () => !!ed };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PCPath3D = api;
})(typeof window !== "undefined" ? window : globalThis);
