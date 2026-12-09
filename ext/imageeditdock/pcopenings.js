/* pcopenings.js — 🚪 OPENINGS IN THE ROOM BOX (3.284.0 - B4 of claude/PROPOSAL-ROOM-BOX.md), window.PCOpenings.
 *
 * Tim (9 Dec): "user can add vertices to a plane to cut sections for a door or window as examples so things can't go on them" + "we
 * will go with your suggestions" (B4: nothing placed there, light passes through = L7, windows reflect, SAM 3's windows seed them).
 *   params.openings = [{id, face: back | left | right, kind: door | window, u0, v0, u1, v1, glass, src: drawn | sam}] - a rectangle on a
 *   wall of the 💡 Lighting layer's 📦 box in SHARES of the face (as on = {face, u, v}: the back wall u across, the side walls u away;
 *   v up), so the box changing keeps each opening in its place on its wall. They sit beside the box (not in it): the box's re-solve
 *   builds a new box object each drag.
 * What they do:
 *   - nothing goes on them: a light on a wall (pclights placeOn) and a text / shape on a wall (pcboxlayers) are pushed just off the
 *     opening (the shortest way) - snapPoint / snapBox;
 *   - daylight comes IN through the glass ones (L7): the sky's light from each window (its area seen from each floor / wall / ceiling
 *     cell, a soft fall-off) and, with the ☀ sun on, the sun's patch - the window's shape thrown onto the floor / the far wall along the
 *     sun's direction (daylight);
 *   - 3.292.0 (L7 rest): the sun's patch BOUNCES back into the room (patchBounce - a warm fill from a wooden floor) and its BEAM shows
 *     in the air between the glass and the patch (beams / slices = a soft haze, dust = the specks in it; pclights beamIn draws them);
 *   - the window glass mirrors the room's lights where a mirror would put them (mirror: across the wall's plane) - pclights drawReflect;
 *   - ✨ Fit grids seeds them from SAM 3's 🪟 window surfaces (fromMask: each patch of the mask laid on the wall it is on).
 * Pure (Node: scripts/test-ie328400.js). install(E): the 📦 tool draws (🚪 Door / 🪟 Window, then drag a rectangle on a wall - a click =
 * a standard one), picks, moves, resizes (its corners) and deletes them; the top bar (W / H / Sill m, kind, glass); the overlay. */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const RB = () => root.PCRoomBox || (isNode ? require("./pcroombox.js") : null);
  const CAMm = () => root.PCLightCam || (isNode ? require("./pclightcam.js") : null);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), r4 = (v) => Math.round(v * 1e4) / 1e4, r2 = (v) => Math.round(v * 100) / 100;
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const WALLS = ["back", "left", "right"];
  /** the standard sizes (m): a door from the floor, a window at sill height */
  const KINDS = { door: { label: "🚪 Door", w: 0.9, h: 2.05, sill: 0, glass: false }, window: { label: "🪟 Window", w: 1.2, h: 1.2, sill: 0.9, glass: true } };
  const MINM = 0.1;   // the smallest side (m)
  /** a face's size in metres: [along u, along v] */
  function faceM(bx, face) { const b = RB().norm(bx); return face === "floor" || face === "ceiling" ? [b.L, b.W] : face === "back" ? [b.L, b.H] : [b.W, b.H]; }
  let ids = 0;
  const newId = () => "op" + Date.now().toString(36) + (++ids).toString(36);
  /** an opening tidied: on a wall, u0 < u1, v0 < v1, inside the face, at least MINM a side; a door stands on the floor */
  function tidy(bx, op) {
    if (!op || !WALLS.includes(op.face)) return null;
    const [fu, fv] = faceM(bx, op.face), o = Object.assign({}, op), kind = KINDS[o.kind] ? o.kind : "window";
    let u0 = Math.min(+o.u0, +o.u1), u1 = Math.max(+o.u0, +o.u1), v0 = Math.min(+o.v0, +o.v1), v1 = Math.max(+o.v0, +o.v1);
    if (![u0, u1, v0, v1].every(Number.isFinite)) return null;
    const mu = Math.min(1, MINM / fu), mv = Math.min(1, MINM / fv);
    if (u1 - u0 < mu) { const c = (u0 + u1) / 2; u0 = c - mu / 2; u1 = c + mu / 2; }
    if (v1 - v0 < mv) { const c = (v0 + v1) / 2; v0 = c - mv / 2; v1 = c + mv / 2; }
    const wu = Math.min(1, u1 - u0), wv = Math.min(1, v1 - v0);   // shifted back inside the face, its size kept
    u0 = clamp(u0, 0, 1 - wu); u1 = u0 + wu; v0 = clamp(v0, 0, 1 - wv); v1 = v0 + wv;
    if (kind === "door") { v1 = Math.min(1, v1 - v0); v0 = 0; }
    o.kind = kind; o.u0 = r4(u0); o.u1 = r4(u1); o.v0 = r4(v0); o.v1 = r4(v1); o.glass = o.glass == null ? KINDS[kind].glass : !!o.glass;
    if (!o.id) o.id = newId();
    return o;
  }
  /** the openings of a light layer's params that are on a wall of its box (tidied copies) */
  const list = (P) => (P && P.box && Array.isArray(P.openings) ? P.openings.map((o) => tidy(P.box, o)).filter(Boolean) : []);
  /** a standard opening of `kind` centred where (u, v) is on the face (a door from the floor under it) */
  function make(bx, face, kind, u, v) {
    const K = KINDS[kind] || KINDS.window, [fu, fv] = faceM(bx, face), w = Math.min(K.w, fu * 0.9) / fu, h = Math.min(K.h, fv * 0.95) / fv;
    const v0 = kind === "door" ? 0 : (v == null ? K.sill / fv : +v - h / 2);
    return tidy(bx, { face, kind, u0: +u - w / 2, u1: +u + w / 2, v0, v1: v0 + h, glass: K.glass, src: "drawn" });
  }
  /** a rectangle dragged on a face from a to b ({u, v} each) -> an opening; too small to be meant (a click) = a standard one at b */
  function fromDrag(bx, face, kind, a, b) {
    const [fu, fv] = faceM(bx, face);
    if (Math.abs(b.u - a.u) * fu < 0.2 || Math.abs(b.v - a.v) * fv < 0.2) return make(bx, face, kind, b.u, b.v);
    return tidy(bx, { face, kind, u0: clamp(Math.min(a.u, b.u), 0, 1), u1: clamp(Math.max(a.u, b.u), 0, 1), v0: clamp(Math.min(a.v, b.v), 0, 1), v1: clamp(Math.max(a.v, b.v), 0, 1), glass: (KINDS[kind] || KINDS.window).glass, src: "drawn" });
  }
  /** its size in metres: {w, h, sill (bottom above the floor), left (from the face's start)} */
  function sizeM(bx, op) { const [fu, fv] = faceM(bx, op.face); return { w: r2((op.u1 - op.u0) * fu), h: r2((op.v1 - op.v0) * fv), sill: r2(op.v0 * fv), left: r2(op.u0 * fu) }; }
  /** typed metres -> the opening (w / h about its middle; sill moves it up keeping its height) */
  function setM(bx, op, k, m) {
    const [fu, fv] = faceM(bx, op.face), o = Object.assign({}, op), x = Math.max(MINM, +m);
    if (!Number.isFinite(+m)) return tidy(bx, o);
    if (k === "w") { const c = (o.u0 + o.u1) / 2, h = x / fu / 2; o.u0 = c - h; o.u1 = c + h; }
    if (k === "h") { if (o.kind === "door") o.v1 = o.v0 + x / fv; else { const c = (o.v0 + o.v1) / 2, h = x / fv / 2; o.v0 = c - h; o.v1 = c + h; } }
    if (k === "sill") { const hh = o.v1 - o.v0; o.v0 = Math.max(0, +m) / fv; o.v1 = o.v0 + hh; }
    if (k === "left") { const ww = o.u1 - o.u0; o.u0 = Math.max(0, +m) / fu; o.u1 = o.u0 + ww; }
    return tidy(bx, o);
  }
  /** moved by (du, dv) shares, kept on the face (a door stays on the floor) */
  function moveBy(bx, op, du, dv) { const o = Object.assign({}, op), w = o.u1 - o.u0, h = o.v1 - o.v0, u0 = clamp(o.u0 + du, 0, 1 - w), v0 = o.kind === "door" ? 0 : clamp(o.v0 + dv, 0, 1 - h); return tidy(bx, Object.assign(o, { u0, u1: u0 + w, v0, v1: v0 + h })); }
  /** a corner (0 bottom-left, 1 bottom-right, 2 top-right, 3 top-left) dragged to (u, v) - the opposite corner stays */
  function cornerTo(bx, op, c, u, v) {
    const o = Object.assign({}, op), U = c === 0 || c === 3 ? "u0" : "u1", V = c === 0 || c === 1 ? "v0" : "v1";
    o[U] = clamp(u, 0, 1); if (!(o.kind === "door" && V === "v0")) o[V] = clamp(v, 0, 1);
    return tidy(bx, o);
  }
  /* ---- nothing goes on them ---- */
  /** a box (half-widths hw / hh in metres, 0 = a point) on a wall at on {face, u, v} pushed off every opening there (gap m round it), the
   *  shortest way that stays on the face -> a new on (or the same object when it is clear) */
  function snapBox(bx, ops, on, hw, hh, gap) {
    if (!on || !WALLS.includes(on.face) || !ops || !ops.length) return on;
    const [fu, fv] = faceM(bx, on.face), g = gap == null ? 0.05 : +gap, a = +hw || 0, b = +hh || 0, mine = ops.filter((o) => o.face === on.face);
    if (!mine.length) return on;
    let u = (+on.u || 0) * fu, v = (+on.v || 0) * fv, moved = false;
    const over = (o, x, y) => x > o.u0 * fu - g - a && x < o.u1 * fu + g + a && y > o.v0 * fv - g - b && y < o.v1 * fv + g + b;
    for (let pass = 0; pass < 6; pass++) {
      const o = mine.find((q) => over(q, u, v)); if (!o) break;
      const c = [[o.u0 * fu - g - a - 1e-4, v], [o.u1 * fu + g + a + 1e-4, v], [u, o.v0 * fv - g - b - 1e-4], [u, o.v1 * fv + g + b + 1e-4]]
        .filter(([x, y]) => x >= Math.min(a, fu / 2) - 1e-6 && x <= fu - Math.min(a, fu / 2) + 1e-6 && y >= Math.min(b, fv / 2) - 1e-6 && y <= fv - Math.min(b, fv / 2) + 1e-6 && !mine.some((q) => q !== o && over(q, x, y)))
        .sort((p, q) => Math.hypot(p[0] - u, p[1] - v) - Math.hypot(q[0] - u, q[1] - v));
      if (!c.length) break;
      [u, v] = c[0]; moved = true;
    }
    return moved ? Object.assign({}, on, { u: r4(u / fu), v: r4(v / fv) }) : on;
  }
  const snapPoint = (bx, ops, on, gap) => snapBox(bx, ops, on, 0, 0, gap);
  /** which opening a face point is in (none = -1) */
  const at = (ops, face, u, v) => (ops || []).findIndex((o) => o.face === face && u >= o.u0 && u <= o.u1 && v >= o.v0 && v <= o.v1);
  /* ---- on the picture ---- */
  /** its four corners on the picture (0..1; bottom-left, bottom-right, top-right, top-left - as the face's grid) or null (behind the lens) */
  function cornersPx(bx, cam, W, H, op) {
    const out = []; for (const [u, v] of [[op.u0, op.v0], [op.u1, op.v0], [op.u1, op.v1], [op.u0, op.v1]]) { const p = RB().onPx(bx, cam, W, H, { face: op.face, u, v, off: 0 }); if (!p) return null; out.push([p.x, p.y]); }
    return out;
  }
  /** the opening under (x, y) (0..1) on the wall seen there -> {i, face, u, v} or null; `hit` = the wall seen (or null) */
  function hit(bx, cam, W, H, ops, x, y) {
    const h = RB().faceAt(bx, cam, W, H, x, y, WALLS); if (!h) return null;
    const i = at(ops, h.face, h.u, h.v); return { i, face: h.face, u: h.u, v: h.v };
  }
  /** ✨ SAM 3's window mask (0..1 a cell, gw x gh over the picture) -> openings: each patch laid on the wall it is on (its middle 94 % of
   *  cells - stray pixels left out); a patch from the floor up and over 1.7 m tall is a (glass) door. Up to `max` (8), the biggest first */
  function fromMask(bx, cam, W, H, M, gw, gh, max) {
    if (!M || !gw || !gh) return [];
    const n = gw * gh, lab = new Int32Array(n).fill(-1), comps = [], minN = Math.max(6, Math.round(n * 0.0012));
    for (let s = 0; s < n; s++) {
      if (lab[s] >= 0 || !(M[s] > 0.5)) continue;
      const cells = [s], id = comps.length; lab[s] = id;
      for (let k = 0; k < cells.length; k++) { const q = cells[k], x = q % gw, y = (q - x) / gw; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue; const r = Y * gw + X; if (lab[r] < 0 && M[r] > 0.5) { lab[r] = id; cells.push(r); } } }
      comps.push(cells);
    }
    const out = [];
    for (const cells of comps.filter((c) => c.length >= minN).sort((a, b) => b.length - a.length)) {
      let sx = 0, sy = 0; for (const q of cells) { sx += (q % gw) + 0.5; sy += Math.floor(q / gw) + 0.5; }
      const f = RB().faceAt(bx, cam, W, H, sx / cells.length / gw, sy / cells.length / gh, WALLS); if (!f) continue;
      const us = [], vs = []; for (const q of cells) { const h = RB().hitOn(bx, cam, W, H, f.face, 0, ((q % gw) + 0.5) / gw, (Math.floor(q / gw) + 0.5) / gh); if (h) { us.push(h.u); vs.push(h.v); } }
      if (us.length < minN) continue;
      us.sort((a, b) => a - b); vs.sort((a, b) => a - b); const pc = (A, p) => A[clamp(Math.round(p * (A.length - 1)), 0, A.length - 1)];
      const [fu, fv] = faceM(bx, f.face), u0 = clamp(pc(us, 0.03), 0, 1), u1 = clamp(pc(us, 0.97), 0, 1), v0 = clamp(pc(vs, 0.03), 0, 1), v1 = clamp(pc(vs, 0.97), 0, 1);
      if ((u1 - u0) * fu < 0.25 || (v1 - v0) * fv < 0.25) continue;
      const door = v0 * fv < 0.12 && (v1 - v0) * fv > 1.7;
      const o = tidy(bx, { face: f.face, kind: door ? "door" : "window", u0, u1, v0: door ? 0 : v0, v1, glass: true, src: "sam" }); if (o) out.push(o);
      if (out.length >= (max || 8)) break;
    }
    return out;
  }
  /** a world point mirrored in the opening's wall (where a light shows in its glass) */
  function mirror(bx, op, P) {
    const n = RB().inward(bx, op.face), Q = RB().onPoint(bx, { face: op.face, u: 0, v: 0 }, 0), d = (P[0] - Q[0]) * n[0] + (P[1] - Q[1]) * n[1] + (P[2] - Q[2]) * n[2];
    return [P[0] - 2 * d * n[0], P[1] - 2 * d * n[1], P[2] - 2 * d * n[2]];
  }
  /* ---- L7: DAYLIGHT THROUGH THE WINDOWS ---- */
  const SURF = new Map();
  /** a world point -> (u, v) shares of a face (straight from the box's frame - no allocation-heavy calls: it runs per cell) */
  function uvOf(b, A, face, X, Z, Y) {
    const a = X * A.u[0] + Z * A.u[1], c = X * A.n[0] + Z * A.n[1];
    if (face === 0 || face === 1) return [(a - b.x0) / b.L, (c - b.z0) / b.W];   // floor, ceiling
    if (face === 2) return [(a - b.x0) / b.L, Y / b.H];                          // back
    return [(c - b.z0) / b.W, Y / b.H];                                          // left, right
  }
  /** what each cell of a gw x gh grid sees of the box: the nearest face (FACES index, -1 none), the point there and its (u, v) on that face
   *  - each face a plane met by the cell's ray, kept when the point is inside the face (cached per box + camera + grid) */
  function surfaces(bx, cam, W, H, gw, gh) {
    const b = RB().norm(bx), key = JSON.stringify([b.turn, b.x0, b.z0, b.L, b.W, b.H, cam.fov, cam.tilt, cam.hc, W, H, gw, gh]);
    if (SURF.has(key)) return SURF.get(key);
    const C = CAMm(), K = C.camera({ fov: cam.fov, tilt: cam.tilt, W, H }), hc = +cam.hc, A = RB().axes(b.turn), FC = RB().FACES;
    const pl = FC.map((f) => { const n = RB().inward(b, f), Q = RB().onPoint(b, { face: f, u: 0, v: 0 }, 0); return { n, d: n[0] * Q[0] + n[1] * (Q[1] - hc) + n[2] * Q[2] }; });   // n . (P - O) = d, O the camera
    const n = gw * gh, f = new Int8Array(n).fill(-1), P = new Float32Array(n * 3), UV = new Float32Array(n * 2), e = 1e-4;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const R = C.ray(K, (i + 0.5) / gw, (j + 0.5) / gh), D = [R[0] * K.rt[0] + R[1] * K.up[0] + R[2] * K.fw[0], R[0] * K.rt[1] + R[1] * K.up[1] + R[2] * K.fw[1], R[0] * K.rt[2] + R[1] * K.up[2] + R[2] * K.fw[2]];
      let best = Infinity, bf = -1, bu = 0, bv = 0;
      for (let k = 0; k < 5; k++) {
        const q = pl[k], dn = q.n[0] * D[0] + q.n[1] * D[1] + q.n[2] * D[2]; if (Math.abs(dn) < 1e-9 || q.d > -0.02) continue;   // a face the camera is outside of hides nothing
        const t = q.d / dn; if (!(t > 1e-4) || t >= best) continue;
        const uv = uvOf(b, A, k, D[0] * t, D[2] * t, hc + D[1] * t); if (uv[0] < -e || uv[0] > 1 + e || uv[1] < -e || uv[1] > 1 + e) continue;
        best = t; bf = k; bu = uv[0]; bv = uv[1];
      }
      if (bf < 0) continue;
      const q = j * gw + i; f[q] = bf; P[q * 3] = D[0] * best; P[q * 3 + 1] = hc + D[1] * best; P[q * 3 + 2] = D[2] * best; UV[q * 2] = bu; UV[q * 2 + 1] = bv;
    }
    const out = { f, P, UV }; SURF.set(key, out); if (SURF.size > 6) SURF.delete(SURF.keys().next().value); return out;
  }
  /** the light coming IN through the glass openings, added into F (gw x gh x 3, pcrelight's multipliers): o = {sky: {I, rgb}, sun: {S
   *  (toward the sun, world), I, rgb} | null, k, B (pclightcam blockers, optional)}. Sky: each window as a soft area light (16 patches)
   *  on every floor / wall / ceiling cell that faces it - cos at the cell x cos at the window x area / (pi d^2), full where its light
   *  runs down (from the sky), a fifth where it runs up (the ground outside bouncing it). Sun: the window's
   *  shape thrown along the sun's direction - a cell is lit when the line from it toward the sun passes through the opening (soft
   *  edges of 3 cm). -> {cells, sun (cells in the sun's patch)} */
  function daylight(F, gw, gh, cam, W, H, bx, ops, o) {
    const out = { cells: 0, sun: 0 }, glass = (ops || []).filter((q) => q.glass !== false); if (!glass.length || !o) return out;
    const b = RB().norm(bx), FC = RB().FACES, NRM = FC.map((f) => RB().inward(b, f)), Sf = surfaces(b, cam, W, H, gw, gh), k = o.k == null ? 1 : +o.k, A = RB().axes(b.turn);
    const sky = o.sky && o.sky.I > 0 ? o.sky : null, sun = o.sun && o.sun.I > 0 && o.sun.S && o.sun.S[1] > 0.01 ? o.sun : null, C = CAMm();
    const kb = clamp(o.bounce == null ? 0 : +o.bounce, 0, 3), SE = sun && kb > 0 ? new Float32Array(gw * gh * 3) : null;   // 3.292.0: the sun's patch kept for its bounce
    const wins = glass.map((op) => {
      const nw = RB().inward(b, op.face), [fu, fv] = faceM(b, op.face), pts = [], N = 4, dA = (op.u1 - op.u0) * fu * (op.v1 - op.v0) * fv / (N * N);
      for (let a = 0; a < N; a++) for (let c = 0; c < N; c++) pts.push(RB().onPoint(b, { face: op.face, u: op.u0 + (a + 0.5) / N * (op.u1 - op.u0), v: op.v0 + (c + 0.5) / N * (op.v1 - op.v0) }, 0));
      const Q0 = RB().onPoint(b, { face: op.face, u: 0, v: 0 }, 0), sdn = sun ? sun.S[0] * nw[0] + sun.S[1] * nw[1] + sun.S[2] * nw[2] : 0;
      return { op, fi: FC.indexOf(op.face), nw, pts, dA, Q0, fu, fv, sunIn: sun && sdn < -0.02 ? sdn : 0 };
    });
    for (let q = 0; q < gw * gh; q++) {
      const fi = Sf.f[q]; if (fi < 0) continue;
      if (fi >= 2 && glass.some((op) => op.face === FC[fi] && Sf.UV[q * 2] >= op.u0 && Sf.UV[q * 2] <= op.u1 && Sf.UV[q * 2 + 1] >= op.v0 && Sf.UV[q * 2 + 1] <= op.v1)) continue;   // the glass itself (the view out)
      const n = NRM[fi], X = Sf.P[q * 3], Y = Sf.P[q * 3 + 1], Z = Sf.P[q * 3 + 2]; let r = 0, g = 0, bl = 0, lit = false;
      for (const w of wins) {
        if (fi === w.fi) continue;   // its own wall
        if (sky) {
          let E = 0;
          for (const p of w.pts) { const vx = p[0] - X, vy = p[1] - Y, vz = p[2] - Z, d2 = vx * vx + vy * vy + vz * vz, d = Math.sqrt(d2) || 1e-6, cq = (n[0] * vx + n[1] * vy + n[2] * vz) / d, cw = -(w.nw[0] * vx + w.nw[1] * vy + w.nw[2] * vz) / d; if (cq > 0 && cw > 0) E += cq * cw * (0.2 + 0.8 * smooth(-0.05, 0.35, vy / d)) / (Math.PI * Math.max(d2, 0.04)); }   // the sky's light comes DOWN through a window (from above the horizon); upward only the ground's bounce (a fifth)
          E *= w.dA * sky.I * k; r += sky.rgb[0] * E; g += sky.rgb[1] * E; bl += sky.rgb[2] * E;
        }
        if (w.sunIn) {
          const S = sun.S, ndl = n[0] * S[0] + n[1] * S[1] + n[2] * S[2]; if (ndl <= 0) continue;
          const t = ((w.Q0[0] - X) * w.nw[0] + (w.Q0[1] - Y) * w.nw[1] + (w.Q0[2] - Z) * w.nw[2]) / w.sunIn; if (!(t > 0)) continue;
          const uv = uvOf(b, A, w.fi, X + S[0] * t, Z + S[2] * t, Y + S[1] * t), e = Math.min((uv[0] - w.op.u0) * w.fu, (w.op.u1 - uv[0]) * w.fu, (uv[1] - w.op.v0) * w.fv, (w.op.v1 - uv[1]) * w.fv);
          let a = smooth(-0.03, 0.03, e); if (!(a > 0)) continue;
          if (o.B && C && C.seen) a *= C.seen(o.B, [X + S[0] * 30, Y + S[1] * 30, Z + S[2] * 30], [X, Y, Z], 0.03);
          const v = sun.I * ndl * a * k; r += sun.rgb[0] * v; g += sun.rgb[1] * v; bl += sun.rgb[2] * v; if (a > 0.5) lit = true;
          if (SE) { SE[q * 3] += sun.rgb[0] * v; SE[q * 3 + 1] += sun.rgb[1] * v; SE[q * 3 + 2] += sun.rgb[2] * v; }
        }
      }
      if (r || g || bl) { F[q * 3] += r; F[q * 3 + 1] += g; F[q * 3 + 2] += bl; out.cells++; if (lit) out.sun++; }
    }
    if (SE && out.sun) out.bounce = patchBounce(F, SE, Sf, NRM, gw, gh, kb, o.alb || null);
    return out;
  }
  /** 3.292.0 (L7 rest): THE SUN'S PATCH BOUNCED BACK INTO THE ROOM - the lit cells gathered into up to 16 x 12 tiles per face (each a
   *  soft area light at its lit cells' middle, its power = the light landing x the picture's colour there (the floor's albedo - a
   *  wooden floor bounces warm) x the cells' area in m²), lighting every other face's cells cos x cos / (pi (d² + 0.3²)), x kb. No
   *  shadowing (a soft fill). -> how many tiles bounced */
  function patchBounce(F, SE, Sf, NRM, gw, gh, kb, alb) {
    const TX = 16, TY = 12, T = new Map(), at = (i, j) => j * gw + i;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const q = at(i, j), e = SE[q * 3] + SE[q * 3 + 1] + SE[q * 3 + 2], fi = Sf.f[q]; if (!(e > 1e-6) || fi < 0) continue;
      const nb = (a, c) => (a >= 0 && a < gw && c >= 0 && c < gh && Sf.f[at(a, c)] === fi ? at(a, c) : -1);
      const qx = nb(i + 1, j) >= 0 ? nb(i + 1, j) : nb(i - 1, j), qy = nb(i, j + 1) >= 0 ? nb(i, j + 1) : nb(i, j - 1); if (qx < 0 || qy < 0) continue;
      const d = (a, c) => Math.hypot(Sf.P[a * 3] - Sf.P[c * 3], Sf.P[a * 3 + 1] - Sf.P[c * 3 + 1], Sf.P[a * 3 + 2] - Sf.P[c * 3 + 2]), A = d(q, qx) * d(q, qy);
      const al = alb ? [0, 1, 2].map((c) => 0.15 + 0.75 * alb[q * 4 + c] / 255) : [0.5, 0.5, 0.5];
      const key = fi * 1e4 + Math.floor(j * TY / gh) * TX + Math.floor(i * TX / gw);
      let t = T.get(key); if (!t) T.set(key, (t = { fi, w: 0, p: [0, 0, 0], phi: [0, 0, 0] }));
      for (let c = 0; c < 3; c++) { t.phi[c] += SE[q * 3 + c] * al[c] * A; t.p[c] += Sf.P[q * 3 + c] * e; }
      t.w += e;
    }
    const tiles = [...T.values()].filter((t) => t.w > 0).map((t) => Object.assign(t, { p: t.p.map((v) => v / t.w), n: NRM[t.fi] }));
    if (!tiles.length) return 0;
    for (let q = 0; q < gw * gh; q++) {
      const fi = Sf.f[q]; if (fi < 0) continue;
      const n = NRM[fi], X = Sf.P[q * 3], Y = Sf.P[q * 3 + 1], Z = Sf.P[q * 3 + 2]; let r = 0, g = 0, b = 0;
      for (const t of tiles) {
        if (t.fi === fi) continue;
        const vx = t.p[0] - X, vy = t.p[1] - Y, vz = t.p[2] - Z, d2 = vx * vx + vy * vy + vz * vz, d = Math.sqrt(d2) || 1e-6;
        const cr = (n[0] * vx + n[1] * vy + n[2] * vz) / d, cs = -(t.n[0] * vx + t.n[1] * vy + t.n[2] * vz) / d; if (!(cr > 0 && cs > 0)) continue;
        const f = kb * cr * cs / (Math.PI * (d2 + 0.09)); r += t.phi[0] * f; g += t.phi[1] * f; b += t.phi[2] * f;
      }
      F[q * 3] += r; F[q * 3 + 1] += g; F[q * 3 + 2] += b;
    }
    return tiles.length;
  }
  /** 3.292.0 (L7 rest): THE SUN'S BEAM through each glass opening - the opening's corners and the distance each runs along the sun's
   *  light (-S) before it meets the room (the floor / a wall / the ceiling; 8 m at most - out of the open front). -> [{op, P (4
   *  corners: u0 v0, u1 v0, u1 v1, u0 v1), D, T (4 lengths)}] - only openings the sun shines in through (S toward the sun, S[1] > 0) */
  function beams(bx, ops, S) {
    if (!S || !(S[1] > 0.01)) return [];
    const b = RB().norm(bx), D = [-S[0], -S[1], -S[2]], FC = RB().FACES, PL = FC.map((f) => ({ f, n: RB().inward(b, f), Q: RB().onPoint(b, { face: f, u: 0, v: 0 }, 0) }));
    const out = [];
    for (const op of (ops || []).filter((q) => q.glass !== false)) {
      const nw = RB().inward(b, op.face); if (!(nw[0] * S[0] + nw[1] * S[1] + nw[2] * S[2] < -0.02)) continue;   // the sun is outside this wall
      const P = [[op.u0, op.v0], [op.u1, op.v0], [op.u1, op.v1], [op.u0, op.v1]].map(([u, v]) => RB().onPoint(b, { face: op.face, u, v }, 0));
      const T = P.map((p) => {
        let best = 8;
        for (const pl of PL) {
          if (pl.f === op.face) continue; const dn = pl.n[0] * D[0] + pl.n[1] * D[1] + pl.n[2] * D[2]; if (!(dn < -1e-6)) continue;
          const t = (pl.n[0] * (pl.Q[0] - p[0]) + pl.n[1] * (pl.Q[1] - p[1]) + pl.n[2] * (pl.Q[2] - p[2])) / dn; if (t > 1e-4 && t < best) best = t;
        }
        return best;
      });
      out.push({ op, P, D, T });
    }
    return out;
  }
  /** a point of a beam: (u, v) across the opening (0..1), s along it (0 = the glass, 1 = where it lands) */
  function beamPt(bm, u, v, s) {
    const w = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], o = [0, 0, 0]; let t = 0;
    for (let c = 0; c < 4; c++) { for (let k = 0; k < 3; k++) o[k] += bm.P[c][k] * w[c]; t += bm.T[c] * w[c]; }
    return [o[0] + bm.D[0] * t * s, o[1] + bm.D[1] * t * s, o[2] + bm.D[2] * t * s];
  }
  /** a world point -> the picture [x, y (0..1), z (its distance in front of the camera)] or null behind it */
  function pxOf(cam, W, H, Pw) { const C = CAMm(), K = C.camera({ fov: cam.fov, tilt: cam.tilt, W, H }), c = C.toCam(K, Pw, +cam.hc); if (!(c[2] > 1e-3)) return null; const p = C.project(K, c); return [p[0], p[1], c[2]]; }
  /** the beam's dust: n specks spread through it (the same ones every time - seeded by the opening's id), each [x, y, z, a] in the
   *  picture (a = its own brightness 0.35..1); `slices` (ns) = the opening's outline at ns steps along the beam (the haze) */
  function dust(cam, W, H, bm, n, seed) {
    let h = 2166136261 >>> 0; for (const ch of String(seed || bm.op.id || "b")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const rnd = () => { h = (h + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const out = [];
    for (let i = 0; i < n; i++) { const p = pxOf(cam, W, H, beamPt(bm, rnd(), rnd(), 0.03 + 0.94 * rnd())); const a = 0.35 + 0.65 * rnd(); if (p) out.push([p[0], p[1], p[2], a]); }
    return out;
  }
  function slices(cam, W, H, bm, ns) {
    const out = [];
    for (let i = 0; i < ns; i++) { const s = (i + 0.5) / ns, q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => pxOf(cam, W, H, beamPt(bm, u, v, s))); if (q.every(Boolean)) out.push({ s, pts: q }); }
    return out;
  }
  const api = { WALLS, KINDS, MINM, faceM, tidy, list, make, fromDrag, sizeM, setM, moveBy, cornerTo, snapBox, snapPoint, at, cornersPx, hit, fromMask, mirror, uvOf, surfaces, daylight, patchBounce, beams, beamPt, pxOf, dust, slices };
  if (isNode) { module.exports = api; return; }

  /* ---------------- the page: the 📦 tool draws / edits them ---------------- */
  function install(E) {
    const S = E.S, doc = root.document; if (!RB() || !E.lights) return;
    const say = (t) => (E.say ? E.say(t) : null), esc = (t) => String(t == null ? "" : t).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
    let arm = null, pick = -1, drag = null;
    const st = () => (E.lights.state ? E.lights.state() : null);
    const LP = () => { const s = st(); return (s && s.L && s.L.adj && s.L.adj.params) || {}; };
    const camOf = (P) => ({ fov: +P.camfit.fov, tilt: +P.camfit.tilt, hc: +P.camfit.hc });
    const ready = () => { const P = LP(); return !!(P.box && P.camfit); };
    const ops = () => list(LP());
    const tol = () => 12 / (S.zoom || 1);
    const NM = { back: "the back wall", left: "the left wall", right: "the right wall" };
    function set(L2, label, final) { E.lights.openingsSet(L2, label, final); }
    /** the 📦 tool's press (a box exists; its corners were not hit) -> true when it was ours */
    function down(fx, fy) {
      if (!ready()) return false;
      const P = LP(), cam = camOf(P), O = ops(), x = fx / S.w, y = fy / S.h, t = tol();
      if (pick >= 0 && O[pick]) {   // the picked one's corners first
        const C = cornersPx(P.box, cam, S.w, S.h, O[pick]);
        if (C) for (let c = 0; c < 4; c++) if (Math.hypot(C[c][0] * S.w - fx, C[c][1] * S.h - fy) <= t) { drag = { k: "corner", i: pick, c, op0: O[pick] }; return true; }
      }
      const h = hit(P.box, cam, S.w, S.h, O, x, y);
      if (arm) {
        if (!h) { say(`${KINDS[arm].label} goes on a WALL of the box (the back or a side wall) - press on one and drag its rectangle (a click = a standard ${arm})`); return true; }
        drag = { k: "new", face: h.face, a: { u: h.u, v: h.v }, b: { u: h.u, v: h.v }, kind: arm }; E.drawOverlay(); return true;
      }
      if (h && h.i >= 0) { pick = h.i; drag = { k: "move", i: h.i, face: h.face, a: { u: h.u, v: h.v }, op0: O[h.i] }; E.renderOptions(); E.drawOverlay(); return true; }
      if (pick >= 0) { pick = -1; E.renderOptions(); E.drawOverlay(); }
      return false;
    }
    function move(fx, fy) {
      if (!drag || !ready()) return;
      const P = LP(), cam = camOf(P), face = drag.k === "corner" ? drag.op0.face : drag.face, hh = RB().hitOn(P.box, cam, S.w, S.h, face, 0, fx / S.w, fy / S.h); if (!hh) return;
      if (drag.k === "new") { drag.b = { u: clamp(hh.u, 0, 1), v: clamp(hh.v, 0, 1) }; E.drawOverlay(); return; }
      const O = ops(); let op = null;
      if (drag.k === "move") op = moveBy(P.box, drag.op0, hh.u - drag.a.u, hh.v - drag.a.v);
      else op = cornerTo(P.box, drag.op0, drag.c, hh.u, hh.v);
      if (!op || !O[drag.i]) return; O[drag.i] = op; drag.moved = true; set(O, null, false);
    }
    function up() {
      const d = drag; drag = null; if (!d || !ready()) return;
      const P = LP();
      if (d.k === "new") {
        const op = fromDrag(P.box, d.face, d.kind, d.a, d.b); if (!op) { E.drawOverlay(); return; }
        const O = ops().concat([op]); pick = O.length - 1; arm = null; set(O, `${KINDS[op.kind].label} on ${NM[op.face]}`, true);
        const m = sizeM(P.box, op); say(`${KINDS[op.kind].label} ${m.w} × ${m.h} m on ${NM[op.face]}${op.kind === "window" ? ", sill " + m.sill + " m" : ""} - nothing goes on it${op.glass ? ", daylight comes in through it" : ""}; drag it to move it, its corners to size it (W / H / Sill on the top bar), Del removes it`);
        E.renderOptions(); return;
      }
      if (d.moved) { set(ops(), d.k === "move" ? "🚪 move an opening" : "🚪 size an opening", true); E.renderOptions(); }
    }
    function key(e) {
      if (e.key === "Escape" && (arm || drag)) { arm = null; drag = null; say("🚪 nothing drawn"); E.renderOptions(); E.drawOverlay(); return true; }
      if ((e.key === "Delete" || e.key === "Backspace") && pick >= 0 && ready()) { remove(pick); return true; }
      if (e.key === "Escape" && pick >= 0) { pick = -1; E.renderOptions(); E.drawOverlay(); return true; }
      return false;
    }
    function remove(i) { const O = ops(); if (!O[i]) return; const k = O[i].kind; O.splice(i, 1); pick = -1; set(O, `🗑 ${KINDS[k].label.toLowerCase()} removed`, true); E.renderOptions(); }
    /** ✨ from SAM 3's window surfaces (the ones from SAM replaced; drawn ones kept) */
    function fromSam(A) {
      const L = A || (st() && st().L), P = (L && L.adj.params) || {}; if (!P.box || !P.camfit) return 0;
      const ws = (P.surfaces || []).filter((q) => q && q.kind === "window" && q.mask && q.mask.b64); if (!ws.length) { say("🪟 no 🪟 window surfaces yet - 🧱 ✨ Surfaces finds them (or ＋ selection as 🪟 Window), then ✨ from windows"); return 0; }
      const M = E.lights.maskOf ? E.lights.maskOf(ws) : null; if (!M) return 0;
      const got = fromMask(P.box, camOf(P), S.w, S.h, M.m, M.w, M.h), O = list(P).filter((o) => o.src !== "sam").concat(got);
      set(O, "🪟 ✨ openings from the windows", true); pick = -1; E.renderOptions();
      say(got.length ? `🪟 ${got.length} opening${got.length === 1 ? "" : "s"} from SAM 3's windows (${got.map((o) => KINDS[o.kind].label).join(", ")}) - fix any with the 📦 tool` : "🪟 the windows found are not on a wall of the box");
      return got.length;
    }
    /** the overlay: each opening (picked: its corners), the one being drawn */
    function draw(g, px) {
      if (!ready()) return;
      const P = LP(), cam = camOf(P), O = ops(), poly = (C) => { g.beginPath(); C.forEach((q, k) => (k ? g.lineTo(q[0] * S.w, q[1] * S.h) : g.moveTo(q[0] * S.w, q[1] * S.h))); g.closePath(); };
      const one = (op, i, ghost) => {
        const C = cornersPx(P.box, cam, S.w, S.h, op); if (!C) return;
        const door = op.kind === "door", col = door ? "240,170,90" : "90,220,240";
        poly(C); g.fillStyle = `rgba(${col},${ghost ? 0.18 : 0.14})`; g.fill(); g.setLineDash(ghost ? [5 * px, 4 * px] : []); g.lineWidth = (i === pick ? 2.5 : 1.6) * px; g.strokeStyle = `rgba(${col},0.95)`; g.stroke(); g.setLineDash([]);
        if (!door && op.glass) { g.lineWidth = 1 * px; g.strokeStyle = `rgba(${col},0.6)`; const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t = m(C[2], C[3]), bt = m(C[0], C[1]), l = m(C[0], C[3]), r = m(C[1], C[2]); g.beginPath(); g.moveTo(t[0] * S.w, t[1] * S.h); g.lineTo(bt[0] * S.w, bt[1] * S.h); g.moveTo(l[0] * S.w, l[1] * S.h); g.lineTo(r[0] * S.w, r[1] * S.h); g.stroke(); }
        const m = sizeM(P.box, op), lab = `${door ? "🚪" : "🪟"} ${m.w} × ${m.h} m`, tx = Math.min(C[2][0], C[3][0]) * S.w + 3 * px, ty = Math.min(C[2][1], C[3][1]) * S.h - 4 * px;
        g.font = `${10 * px}px sans-serif`; g.lineWidth = 3 * px; g.strokeStyle = "rgba(0,0,0,0.7)"; g.fillStyle = "#fff"; g.strokeText(lab, tx, ty); g.fillText(lab, tx, ty);
        if (i === pick) C.forEach((q) => { g.fillStyle = `rgb(${col})`; g.fillRect(q[0] * S.w - 4 * px, q[1] * S.h - 4 * px, 8 * px, 8 * px); g.strokeStyle = "#000"; g.lineWidth = 1 * px; g.strokeRect(q[0] * S.w - 4 * px, q[1] * S.h - 4 * px, 8 * px, 8 * px); });
      };
      g.save(); O.forEach((op, i) => one(op, i, false));
      if (drag && drag.k === "new") { const op = fromDrag(P.box, drag.face, drag.kind, drag.a, drag.b); if (op) one(op, -2, true); }
      g.restore();
    }
    /** the 📦 tool's top bar (with a box): draw a door / a window; the picked one's size */
    function optionsHtml() {
      if (!ready()) return "";
      const P = LP(), O = ops(), o = O[pick], n = (k, label, v, tip) => `<label title="${tip}">${label} <input type="number" data-op="${k}" min="0" max="50" step="0.05" value="${v}" style="width:44px"></label>`;
      let h = `<span class="sep"></span><button class="${arm === "door" ? "" : "ghost"}" data-op="arm_door" title="🚪 A door: press on a wall of the box and drag its rectangle (it stands on the floor) - a click = a standard 0.9 × 2.05 m door. Nothing goes on it">🚪 Door</button>`
        + `<button class="${arm === "window" ? "" : "ghost"}" data-op="arm_window" title="🪟 A window: press on a wall of the box and drag its rectangle - a click = a standard 1.2 × 1.2 m window there. Daylight comes in through it (🪟 Daylight on a light tool's bar), the room's lights show in its glass, nothing goes on it">🪟 Window</button>`;
      if (o) {
        const m = sizeM(P.box, o);
        h += `<span class="sep"></span><label title="What it is: a door stands on the floor">${o.kind === "door" ? "🚪" : "🪟"} <select data-op="kind"><option value="door"${o.kind === "door" ? " selected" : ""}>door</option><option value="window"${o.kind === "window" ? " selected" : ""}>window</option></select></label>`
          + n("w", "W m", m.w, "Its width (m) - about its middle") + n("h", "H m", m.h, "Its height (m)") + (o.kind === "door" ? "" : n("sill", "Sill m", m.sill, "How high its bottom is above the floor (m)"))
          + `<label title="Glass: daylight comes in through it and the room's lights show in it"><input type="checkbox" data-op="glass"${o.glass ? " checked" : ""}> glass</label><button class="ghost" data-op="del" title="Remove it (Del)">🗑</button>`;
      } else if (O.length) h += `<span style="color:var(--pc-dim)"> ${O.length} opening${O.length === 1 ? "" : "s"} - click one to change it</span>`;
      if ((P.surfaces || []).some((q) => q.kind === "window")) h += `<button class="ghost" data-op="sam" title="🪟 ✨ The openings from SAM 3's 🪟 window surfaces (each laid on its wall; drawn ones kept)">🪟 ✨ from windows</button>`;
      return h;
    }
    function bind(o) {
      o.querySelectorAll("[data-op]").forEach((el) => {
        const k = el.dataset.op;
        if (/^arm_/.test(k)) { el.onclick = () => { const a = k.slice(4); arm = arm === a ? null : a; pick = -1; if (arm) { S.lightGridShow = true; say(`${KINDS[arm].label}: press on a wall of the box and drag its rectangle (a click = a standard one) - Esc cancels`); } E.renderOptions(); E.drawOverlay(); }; return; }
        if (k === "del") { el.onclick = () => remove(pick); return; }
        if (k === "sam") { el.onclick = () => fromSam(); return; }
        el.onkeydown = (ev) => ev.stopPropagation();
        el.onchange = () => {
          const O = ops(), op = O[pick], P = LP(); if (!op || !P.box) return;
          if (k === "kind") O[pick] = tidy(P.box, Object.assign({}, op, { kind: el.value, glass: KINDS[el.value].glass, v1: el.value === "door" ? op.v1 - op.v0 : op.v1, v0: el.value === "door" ? 0 : op.v0 }));
          else if (k === "glass") O[pick] = Object.assign({}, op, { glass: el.checked });
          else { const v = +el.value; if (!Number.isFinite(v)) return; O[pick] = setM(P.box, op, k, v); }
          set(O, "🚪 " + ({ kind: "kind", glass: "glass", w: "width", h: "height", sill: "sill", left: "place" }[k] || k), true); E.renderOptions();
        };
      });
    }
    E.openings = { down, move, up, key, draw, optionsHtml, bind, fromSam, active: () => !!(drag || arm), state: () => ({ arm, pick, drag }), pick: (i) => { pick = i; E.renderOptions(); E.drawOverlay(); } };
  }
  api.install = install;
  root.PCOpenings = api;
})(typeof window !== "undefined" ? window : globalThis);
