/* pclightcam.js — 3.275.0: 📷 THE LIGHT LAYER'S CAMERA + ✨ FIT GRIDS (S2 of claude/PROPOSAL-LIGHT-SURFACES.md), window.PCLightCam.
 *
 * Tim (9 Dec): "a depth map to draw the grids might be a good option as well?", "can we pick a point, like the furthest wall to
 * calculate the depth using the distance to the wall from the camera?", "lets give the option for ceiling height, camera height,
 * camera angle so we can triangulate to position so it can be used indoors or outdoors".
 *
 *   The camera: a pinhole with a horizontal field of view (fov °, or a 35 mm-equivalent focal length), tilted up (+) / down (-) by
 *   `tilt` °, no roll (the horizon is level), `hc` m above the floor; indoors the ceiling is `hceil` m above the floor.
 *   World: x right, h up from the floor, z away along the ground. Camera space: x right, y down (as the picture), z out of the lens.
 *
 *   The depth (✨ AI depth - Depth Anything, 0..1, nearer = bigger) is right only up to a SCALE and an OFFSET of inverse depth:
 *   1 / z = alpha D + beta. On a flat floor 1 / z is a straight line in the picture's y (no roll), on a flat ceiling too, with the
 *   other sign; both reach 0 on the horizon. So:
 *     - floor + ceiling (SAM 3's masks): the two lines (D against y) CROSS on the horizon -> the tilt; their slopes' ratio = the
 *       eye height / the room height (the reflections' Eye %);
 *     - a known height (camera or ceiling) or a 📏 distance to a clicked point -> metres; any value left blank is estimated and
 *       said; outdoors (no ceiling) works from the camera height + tilt alone;
 *     - then the floor and ceiling are exact planes, each wall's pixels back-projected to 3D (RANSAC: a vertical plane per wall),
 *       and every surface gets a GRID: a rectangle on its plane round what is seen of it, projected back onto the picture -
 *       pts = [near-left, near-right, far-right, far-left] as 3.271's light plane (a wall: bottom-left, bottom-right, top-right,
 *       top-left).
 *     - 3.275.1 (Tim's own room): the walls come first from the CEILING's lower edge laid on the ceiling plane (the room's outline
 *       seen from above - no depth needed), and the floor / ceiling grids are turned to run along the far wall (a room seen at an
 *       angle: its grid follows the floorboards, not the lens).
 *
 * 3.276.0: wallWash - a downlight's cone met by a wall (a scallop), a sconce's up / down cones on its own wall (Node:
 *   scripts/test-ie327600.js); onLevel / onWall / wallAt - picture <-> the floor, ceiling and walls in metres.
 * 3.277.0 (S3): blockers (the furniture mask -> a top-down height map in metres, standing where it meets the floor), seen (how much of a
 *   light gets past it), floorShade (the floor's light blocked - shadows with the furniture's outline); wallWash takes the blockers too
 *   (Node: scripts/test-ie327700.js).
 * Pure (Node: scripts/test-ie327500.js): DEFAULTS, focalToFov, fovToFocal, camera, ray, project, toCam, toWorld, horizonOf,
 *   tiltAt, maskPts, fitLine, solve, wallsFrom, gridOf.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), DEG = Math.PI / 180;
  const DEFAULTS = { fov: 60, hc: 1.6, hceil: 2.7 };
  /** a 35 mm-equivalent focal length (mm) <-> the horizontal field of view (°) - a full frame is 36 mm wide */
  const focalToFov = (mm) => 2 * Math.atan(18 / Math.max(1, +mm)) / DEG;
  const fovToFocal = (fov) => 18 / Math.tan(clamp(+fov, 5, 170) / 2 * DEG);
  /** the camera for a W x H picture: {t (tan of half the fov), A (H / W), th (tilt, radians), up, fw, rt (world axes in camera space)} */
  function camera(o) {
    const fov = clamp(o && o.fov != null ? +o.fov : DEFAULTS.fov, 5, 170), th = clamp(o && o.tilt != null ? +o.tilt : 0, -80, 80) * DEG;
    return { fov, t: Math.tan(fov / 2 * DEG), A: (o && o.H && o.W) ? o.H / o.W : 0.75, th, up: [0, -Math.cos(th), Math.sin(th)], fw: [0, Math.sin(th), Math.cos(th)], rt: [1, 0, 0] };
  }
  /** the ray through (x, y) of the picture (0..1) in camera space, z = 1 */
  const ray = (K, x, y) => [(2 * x - 1) * K.t, (2 * y - 1) * K.t * K.A, 1];
  /** camera space -> the picture (0..1), null behind the lens */
  const project = (K, P) => (P[2] > 1e-6 ? [0.5 + P[0] / P[2] / (2 * K.t), 0.5 + P[1] / P[2] / (2 * K.t * K.A)] : null);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** world [x, h, z] -> camera space (the camera hc above the floor) */
  const toCam = (K, w, hc) => [0, 1, 2].map((i) => K.rt[i] * w[0] + K.up[i] * (w[1] - hc) + K.fw[i] * w[2]);
  /** camera space -> world [x, h, z] */
  const toWorld = (K, P, hc) => [dot(P, K.rt), dot(P, K.up) + hc, dot(P, K.fw)];
  /** where the horizon is on the picture (y, 0..1) - level, so one y */
  const horizonOf = (K) => 0.5 + Math.tan(K.th) / (2 * K.t * K.A);
  /** the tilt (°) that puts the horizon at y (0..1) - dragging the horizon line */
  const tiltAt = (K, y) => Math.atan((2 * y - 1) * K.t * K.A) / DEG;
  /** a seeded random (the fits come out the same every time) */
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pct = (a, p) => { if (!a.length) return 0; const s = Float64Array.from(a).sort(); return s[clamp(Math.round(p * (s.length - 1)), 0, s.length - 1)]; };
  /** the pixels of a mask (0..1 or 0..255, gw x gh) well inside it (2 cells from its edge - SAM's edges and the depth's blur at
   *  corners lie), with their depth -> {x, y (0..1), D}; at most `max` of them, spread evenly */
  function maskPts(M, D, gw, gh, max) {
    const out = { x: [], y: [], D: [] }; if (!M) return out;
    let top = 0; for (let j = 0; j < M.length; j++) if (M[j] > top) top = M[j];
    const cut = top > 1.5 ? 128 : 0.5, on = (i, j) => i >= 0 && j >= 0 && i < gw && j < gh && M[j * gw + i] >= cut, idx = [];
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (on(i, j) && on(i - 2, j) && on(i + 2, j) && on(i, j - 2) && on(i, j + 2)) { const d = D[j * gw + i]; if (d > 0.002 && d < 0.998) idx.push(j * gw + i); }
    const step = Math.max(1, idx.length / (max || 4000));
    for (let k = 0; k < idx.length; k += step) { const q = idx[Math.floor(k)], i = q % gw, j = (q - i) / gw; out.x.push((i + 0.5) / gw); out.y.push((j + 0.5) / gh); out.D.push(D[q]); }
    return out;
  }
  /** D = q Y + r through the samples, robust (RANSAC then least squares on what agrees) -> {q, r, n, of} or null (too few / no spread) */
  function fitLine(Y, Dv, tol) {
    const n = Y.length; if (n < 20) return null;
    if (pct(Y, 0.95) - pct(Y, 0.05) < 0.03) return null;
    const rnd = rng(n * 7919 + 17), T = tol || 0.015;
    let best = null, bc = -1;
    for (let it = 0; it < 160; it++) {
      const a = Math.floor(rnd() * n), b = Math.floor(rnd() * n); if (Math.abs(Y[a] - Y[b]) < 0.01) continue;
      const q = (Dv[b] - Dv[a]) / (Y[b] - Y[a]), r = Dv[a] - q * Y[a]; let c = 0;
      for (let k = 0; k < n; k++) if (Math.abs(Dv[k] - q * Y[k] - r) < T) c++;
      if (c > bc) { bc = c; best = [q, r]; }
    }
    if (!best || bc < Math.max(12, n * 0.25)) return null;
    let q = best[0], r = best[1], m = 0;
    for (let pass = 0; pass < 3; pass++) {   // least squares on the inliers, twice re-picked
      let sy = 0, sd = 0, syy = 0, syd = 0; m = 0;
      for (let k = 0; k < n; k++) if (Math.abs(Dv[k] - q * Y[k] - r) < T * (pass ? 1.5 : 1)) { sy += Y[k]; sd += Dv[k]; syy += Y[k] * Y[k]; syd += Y[k] * Dv[k]; m++; }
      const den = m * syy - sy * sy; if (m < 12 || Math.abs(den) < 1e-12) break;
      q = (m * syd - sy * sd) / den; r = (sd - q * sy) / m;
    }
    return { q, r, n: m, of: n };
  }
  /** a grid on a plane: world points of what is seen of it -> the rectangle round them (1 - 99 %), as picture corners. axis = the
   *  room's "across" direction [ux, uz] on the ground (from its far wall - the grid's lines then run along the room, not along the
   *  lens); none = across the picture. The near edge moves away until every corner is in front of the lens. */
  function rectPts(K, hc, xs, zs, h, axis, walls) {
    const u = axis || [1, 0], n = [-u[1], u[0]], A = xs.map((x, i) => x * u[0] + zs[i] * u[1]), B = xs.map((x, i) => x * n[0] + zs[i] * n[1]);
    let a0 = pct(A, 0.01), a1 = pct(A, 0.99), b0 = pct(B, 0.01), b1 = Math.max(b0 + 0.3, pct(B, 0.99));
    for (const w of walls || []) {   // the walls found bound the room: the far edge ON the far wall, the sides on the side walls
      const cu = w.n[0] * u[0] + w.n[1] * u[1], cn = w.n[0] * n[0] + w.n[1] * n[1];
      if (cn > 0.9 && w.d / cn > b0 + 0.3) b1 = w.d / cn;
      else if (cu < -0.9 && -w.d / -cu < a1 - 0.3) a0 = w.d / cu;
      else if (cu > 0.9 && w.d / cu > a0 + 0.3) a1 = w.d / cu;
    }
    const corner = (a, b) => [a * u[0] + b * n[0], h, a * u[1] + b * n[1]];
    let C = null;
    for (let k = 0; k < 60; k++) {
      C = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => toCam(K, corner(a, b), hc));
      if (C.every((P) => P[2] > 0.25)) break; b0 += (b1 - b0) / 60; C = null;
    }
    if (!C) return null;
    const P = C.map((q) => project(K, q));
    return { pts: P.map((p) => [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4]), box: [a0, b0, a1, b1], axis: u, corner };
  }
  /** the lowest pixel of a mask in each column (with no mask under it, not at the picture's bottom) -> {x, y} (0..1): a ceiling's
   *  lower edge = where it meets the walls (holes in it - a ceiling fan - do not count) */
  function lowEdge(M, gw, gh) {
    const out = { x: [], y: [] }; if (!M) return out;
    let top = 0; for (let j = 0; j < M.length; j++) if (M[j] > top) top = M[j];
    const cut = top > 1.5 ? 128 : 0.5;
    for (let i = 2; i < gw - 2; i++) for (let j = gh - 1; j >= 0; j--) if (M[j * gw + i] >= cut) { if (j < gh - 3 && j > 1) { out.x.push((i + 0.5) / gw); out.y.push((j + 1) / gh); } break; }
    return out;
  }
  /** the walls: their pixels in 3D (the calibrated depth) -> up to `max` vertical planes, each n.x + n.z = d in the world's ground
   *  plane, its extent along it and its grid (bottom on the floor, top at the ceiling) */
  function wallsFrom(K, wp, hc, hceil, alpha, beta, max) {
    const X = [], Z = [];
    for (let k = 0; k < wp.x.length; k++) {
      const inv = alpha * wp.D[k] + beta; if (!(inv > 1e-4)) continue;
      const R = ray(K, wp.x[k], wp.y[k]), z = 1 / inv, W = toWorld(K, [R[0] * z, R[1] * z, z], hc); if (W[2] < 0.2) continue;
      X.push(W[0]); Z.push(W[2]);
    }
    return fitWalls(K, X, Z, hc, hceil, Math.max(0.05, 0.035 * pct(Z, 0.5)), max || 3, 30, 0.1);
  }
  /** 3.275.1: the walls WITHOUT a depth: the ceiling's lower edge laid on the ceiling plane = the room's outline seen from above -
   *  each straight run of it is a wall's top (exact, given the camera) */
  function wallsFromCeiling(K, M, gw, gh, hc, hceil, max) {
    const e = lowEdge(M, gw, gh), X = [], Z = [];
    for (let k = 0; k < e.x.length; k++) {
      const R = ray(K, e.x[k], e.y[k]), u = dot(R, K.up); if (u <= 1e-4) continue;
      const t = (hceil - hc) / u, W = toWorld(K, [R[0] * t, R[1] * t, t], hc); if (W[2] > 0.2 && W[2] < 100) { X.push(W[0]); Z.push(W[2]); }
    }
    return fitWalls(K, X, Z, hc, hceil, Math.max(0.04, 0.025 * pct(Z, 0.5)), max || 4, 6, 0.03);
  }
  /** vertical planes through world ground points (x, z): sequential RANSAC lines (spread = how far off a line a point may be), each
   *  refitted on its main axis -> [{n, d, s, px, pts}] (the grid from the floor up to the ceiling) */
  function fitWalls(K, X, Z, hc, hceil, spread, max, minN, minFrac) {
    const out = [], rnd = rng(X.length * 31 + 5); let pool = X.map((v, i) => i);
    for (let w = 0; w < max && pool.length >= minN; w++) {
      let best = null, bc = 0;
      for (let it = 0; it < 200; it++) {
        const a = pool[Math.floor(rnd() * pool.length)], b = pool[Math.floor(rnd() * pool.length)], dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz); if (l < 0.2) continue;
        const nx = -dz / l, nz = dx / l, d = nx * X[a] + nz * Z[a]; let c = 0;
        for (const i of pool) if (Math.abs(nx * X[i] + nz * Z[i] - d) < spread) c++;
        if (c > bc) { bc = c; best = [nx, nz, d]; }
      }
      if (!best || bc < Math.max(minN, X.length * minFrac)) break;
      let [nx, nz, d] = best, ins = pool.filter((i) => Math.abs(nx * X[i] + nz * Z[i] - d) < spread);
      for (let pass = 0; pass < 2; pass++) {   // the line through them (the main axis of the inliers)
        let mx = 0, mz = 0; for (const i of ins) { mx += X[i]; mz += Z[i]; } mx /= ins.length; mz /= ins.length;
        let sxx = 0, sxz = 0, szz = 0; for (const i of ins) { const a = X[i] - mx, b = Z[i] - mz; sxx += a * a; sxz += a * b; szz += b * b; }
        const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz); nx = -Math.sin(ang); nz = Math.cos(ang); d = nx * mx + nz * mz;
        ins = pool.filter((i) => Math.abs(nx * X[i] + nz * Z[i] - d) < spread * 1.2);
      }
      if (d < 0) { nx = -nx; nz = -nz; d = -d; }   // its normal points away from the camera (the camera on the d < 0 side)
      const ux = nz, uz = -nx, S = ins.map((i) => ux * X[i] + uz * Z[i]); let s0 = pct(S, 0.02), s1 = pct(S, 0.98);
      const at = (s, h) => project(K, toCam(K, [nx * d + ux * s, h, nz * d + uz * s], hc));
      let a0 = at(s0, 0), a1 = at(s1, 0);
      if (a0 && a1 && a0[0] > a1[0]) { const t = s0; s0 = s1; s1 = t; a0 = at(s0, 0); a1 = at(s1, 0); }   // u runs left -> right on the picture
      const P = [a0, a1, at(s1, hceil), at(s0, hceil)];
      if (!P.some((p) => !p) && Math.abs(s1 - s0) > 0.2) out.push({ n: [nx, nz], d, s: [s0, s1], px: ins.length, pts: P.map((p) => [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4]) });
      const used = new Set(ins); pool = pool.filter((i) => !used.has(i));
    }
    out.sort((a, b) => b.px - a.px);
    return out.filter((w, i) => !out.slice(0, i).some((v) => v.n[0] * w.n[0] + v.n[1] * w.n[1] > 0.98 && Math.abs(v.d - w.d) < 0.12 * v.d));   // the same wall twice (a step in its edge): the stronger kept
  }
  /** everything at once. inp = {W, H, D (0..1, nearer bigger, gw x gh) | null, gw, gh, masks: {floor, ceiling, wall} (gw x gh, 0..1 or
   *  0..255) | {}, set: {fov, tilt, hc, hceil, dist: {x, y, m}} (what was typed; null / missing = estimate it), ground (no floor mask = the picture
   *  below the horizon is the ground)} ->
   *  {fov, tilt, hc, hceil, eye (hc / hceil), alpha, beta, horizon (y), est: {fov, tilt, hc, hceil} (true = estimated), from: {...}
   *  (how), check (the 📏 point's distance by the fit, m), fits {floor, ceiling}, grids [{kind, pts}], walls [...], notes [] } */
  function solve(inp) {
    const set = (inp && inp.set) || {}, W = inp.W || 1, H = inp.H || 1, gw = inp.gw, gh = inp.gh, D = inp.D, M = inp.masks || {}, notes = [];
    const has = (k) => set[k] != null && set[k] !== "" && Number.isFinite(+set[k]);
    const est = { fov: !has("fov"), tilt: !has("tilt"), hc: !has("hc"), hceil: !has("hceil") }, from = {};
    const K0 = camera({ fov: has("fov") ? +set.fov : DEFAULTS.fov, tilt: 0, W, H });
    const lineOf = (Kl, mask) => { if (!D || !mask) return null; const p = maskPts(mask, D, gw, gh); return fitLine(p.y.map((y) => (2 * y - 1) * Kl.t * Kl.A), p.D); };
    let fl = lineOf(K0, M.floor), ce = lineOf(K0, M.ceiling); const both = !!(fl && ce && fl.q > 1e-4 && ce.q < -1e-4);
    if (fl && !(fl.q > 1e-4)) notes.push("the floor's depth does not come nearer toward the bottom - its grid is from the camera alone");
    if (ce && !(ce.q < -1e-4)) notes.push("the ceiling's depth does not come nearer toward the top - its grid is from the camera alone");
    let yh = null;   // where the horizon is on the picture (0..1) - the lens does not move it; the tilt follows from it and the lens
    if (!has("tilt")) {
      if (both) { const Yh = (ce.r - fl.r) / (fl.q - ce.q), t = Math.atan(Yh) / DEG; if (Math.abs(t) <= 40) { yh = 0.5 + Yh / (2 * K0.t * K0.A); from.tilt = "floor + ceiling"; } else notes.push("floor and ceiling put the horizon too far off - level assumed: type the tilt or drag the horizon"); }
      else { from.tilt = "level"; notes.push("the tilt is a guess (level) - type it or drag the horizon line" + (D ? "; with the floor AND the ceiling found it comes from the depth" : "")); }
    }
    const tiltFor = (fov) => (has("tilt") ? +set.tilt : yh != null ? tiltAt(camera({ fov, W, H }), yh) : 0);
    // 3.275.1: the lens, when not typed - the one that makes the walls found from the ceiling's outline SQUARE (rooms are)
    let fov = K0.fov;
    if (!has("fov") && M.ceiling) {
      const score = (f) => { const Kf = camera({ fov: f, tilt: tiltFor(f), W, H }), ws = wallsFromCeiling(Kf, M.ceiling, gw, gh, 1, 2, 4); let best = null; for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) { const c0 = Math.abs(ws[i].n[0] * ws[j].n[0] + ws[i].n[1] * ws[j].n[1]); if (c0 < 0.6) { const sc = c0 / Math.min(1, Math.min(ws[i].px, ws[j].px) / 20); if (best == null || sc < best) best = sc; } } return best; };
      let bf = null, bs = Infinity;
      for (let f = 40; f <= 110; f += 2) { const sc = score(f); if (sc != null && sc < bs) { bs = sc; bf = f; } }
      if (bf != null) for (let f = bf - 1.5; f <= bf + 1.5; f += 0.25) { const sc = score(f); if (sc != null && sc < bs) { bs = sc; bf = f; } }
      if (bf != null && bs < 0.1) { fov = Math.round(bf * 10) / 10; from.fov = "the walls square"; }
      else notes.push("the lens is a guess (60°) - type it (° or mm)");
    }
    const tilt = tiltFor(fov);
    const K = camera({ fov, tilt, W, H }), c = Math.cos(K.th), s = Math.sin(K.th);
    if (fov !== K0.fov) { fl = lineOf(K, M.floor); ce = lineOf(K, M.ceiling); }   // the depth lines in this lens' units
    const e = both ? clamp(-ce.q / (fl.q - ce.q), 0.05, 0.95) : null;
    let hc = has("hc") ? +set.hc : null, hceil = has("hceil") ? +set.hceil : null;
    if (hc == null && hceil == null) { if (e) { hceil = DEFAULTS.hceil; hc = e * hceil; from.hc = "eye / room from the depth, the room 2.7 m"; } else { hc = DEFAULTS.hc; hceil = DEFAULTS.hceil; } }
    else if (hceil == null) hceil = e ? hc / e : Math.max(hc + 0.3, DEFAULTS.hceil);
    else if (hc == null) { hc = e ? e * hceil : Math.min(DEFAULTS.hc, hceil * 0.6); if (e) from.hc = "eye / room from the depth"; }
    hc = clamp(hc, 0.05, 500); hceil = Math.max(hc + 0.05, hceil);
    // the depth's scale + offset: 1 / z = alpha D + beta, least squares over what the floor / ceiling lines say
    let alpha = null, beta = null;
    const rows = []; const add = (a, b, y, w) => rows.push([a, b, y, w]);
    if (fl && fl.q > 1e-4) { const w = fl.n; add(fl.q, 0, c / hc, w); add(fl.r, 1, -s / hc, w); }
    if (ce && ce.q < -1e-4) { const w = ce.n, hh = hceil - hc; add(ce.q, 0, -c / hh, w); add(ce.r, 1, s / hh, w); }
    if (rows.length) {
      let a11 = 0, a12 = 0, a22 = 0, b1 = 0, b2 = 0; for (const [p, q, y, w] of rows) { a11 += w * p * p; a12 += w * p * q; a22 += w * q * q; b1 += w * p * y; b2 += w * q * y; }
      const det = a11 * a22 - a12 * a12; if (Math.abs(det) > 1e-12) { alpha = (b1 * a22 - b2 * a12) / det; beta = (a11 * b2 - a12 * b1) / det; }
    }
    let check = null; const dist = set.dist && Number.isFinite(+set.dist.m) && +set.dist.m > 0 && set.dist.x != null ? set.dist : null;
    if (dist && D) {
      const i = clamp(Math.floor(+dist.x * gw), 0, gw - 1), j = clamp(Math.floor(+dist.y * gh), 0, gh - 1), Dp = D[j * gw + i], R = ray(K, +dist.x, +dist.y), Rl = Math.hypot(...R);
      if (alpha != null && alpha * Dp + beta > 1e-6) {
        const r = Rl / (alpha * Dp + beta);
        if (!has("hc") && !has("hceil")) { const k = +dist.m / r; hc *= k; hceil *= k; alpha /= k; beta /= k; est.hc = est.hceil = false; from.hc = from.hceil = "📏 the distance"; check = +dist.m; }
        else check = r;
      } else if (alpha == null && Dp > 1e-4) { beta = 0; alpha = Rl / (+dist.m * Dp); from.depth = "📏 the distance (no floor / ceiling: the offset taken as 0)"; check = +dist.m; }
    }
    if (alpha == null && D) notes.push("the depth is not in metres (no floor, ceiling or 📏 distance) - the walls cannot be placed");
    const grids = []; let planeGridAxis = null, planeGridWalls = null;
    const planeGrid = (kind, mask, h, sideUp) => {   // the floor (h 0) / ceiling (h hceil): exact planes - the mask's pixels laid on it
      const xs = [], zs = [];
      if (mask) {
        let top = 0; for (let j = 0; j < mask.length; j++) if (mask[j] > top) top = mask[j];
        const cut = top > 1.5 ? 128 : 0.5, step = Math.max(1, Math.round(Math.sqrt(gw * gh / 6000)));
        for (let j = 0; j < gh; j += step) for (let i = 0; i < gw; i += step) {
          if (mask[j * gw + i] < cut) continue; const R = ray(K, (i + 0.5) / gw, (j + 0.5) / gh), u = dot(R, K.up);
          if (sideUp ? u <= 1e-4 : u >= -1e-4) continue;
          const t = (h - hc) / u, P = [R[0] * t, R[1] * t, t], w = toWorld(K, P, hc); if (w[2] > 0.1 && w[2] < 200) { xs.push(w[0]); zs.push(w[2]); }
        }
      }
      if (xs.length < 8) return null; const r = rectPts(K, hc, xs, zs, h, planeGridAxis, planeGridWalls); if (r) grids.push({ kind, pts: r.pts, box: r.box, axis: r.axis }); return r;   // 3.279.0: + the room's axis (📦 the box is built from it)
    };
    let floorM = M.floor;
    if (!floorM && inp.ground) {   // no floor found (outdoors: SAM's "floor" misses a road or a lawn): the picture below the horizon
      const yh = horizonOf(K) + 0.03; floorM = new Uint8Array(gw * gh);
      for (let j = 0; j < gh; j++) if ((j + 0.5) / gh > yh) floorM.fill(255, j * gw, (j + 1) * gw);
      from.floor = "below the horizon";
    }
    // the walls: from the ceiling's outline (exact, no depth needed), else from the depth
    let walls = M.ceiling ? wallsFromCeiling(K, M.ceiling, gw, gh, hc, hceil, 4) : [];
    if (walls.length) from.walls = "the ceiling's outline";
    else if (alpha != null && D && M.wall) { walls = wallsFrom(K, maskPts(M.wall, D, gw, gh, 6000), hc, hceil, alpha, beta, 3); if (walls.length) from.walls = "the depth"; }
    const far = walls.slice().sort((a, b) => b.n[1] - a.n[1])[0], axis = far ? [far.n[1], -far.n[0]] : null;   // the room's turn: along its far wall
    if (axis) from.turn = Math.round(Math.atan2(-axis[1], axis[0]) / DEG * 10) / 10;
    planeGridAxis = axis; planeGridWalls = walls;
    const fg = planeGrid("floor", floorM, 0, false), cg = planeGrid("ceiling", M.ceiling, hceil, true);
    if (!cg && fg && M.ceiling == null) {   // no ceiling seen: the floor's area at the ceiling height (the 📐 light plane needs one indoors)
      const b = fg.box, P = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([a, c]) => { const w = fg.corner(a, c); w[1] = hceil; return project(K, toCam(K, w, hc)); });
      if (!P.some((p) => !p)) grids.push({ kind: "ceiling", from: "floor", pts: P.map((p) => [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4]), box: b });
    }
    walls.forEach((w) => grids.push({ kind: "wall", pts: w.pts, n: w.n, d: Math.round(w.d * 1000) / 1000, s: w.s.map((v) => Math.round(v * 1000) / 1000) }));
    const r3 = (v) => (v == null ? null : Math.round(v * 1000) / 1000);
    return { fov: r3(K.fov), focal: r3(fovToFocal(K.fov)), tilt: r3(tilt), hc: r3(hc), hceil: r3(hceil), eye: r3(hc / hceil), alpha, beta, horizon: r3(horizonOf(K)), est, from, check: r3(check), fits: { floor: fl, ceiling: ce }, grids, walls, notes };
  }
  /* ---------------- 3.276.0 (S2 part 2): light ON the walls, in metres ----------------
   * Tim (9 Dec): "downlights should appear flat", the AI picture's arcs on the walls - a downlight near a wall washes it in a
   * SCALLOP: its cone met by the wall's plane (a sharp arc on top, fading down); a wall light (sconce) sits flat on its wall and
   * throws a cone up and one down along it. Everything from the fitted camera (camfit: fov, tilt, hc, hceil) and the wall grids
   * ({n, d, s}: n.x + n.z = d on the ground, s = its extent along it). */
  const camOf = (cf, W, H) => camera({ fov: cf.fov, tilt: cf.tilt, W, H });
  /** a point of the picture (0..1) on the level plane h (world) -> world [x, h, z], or null (it does not meet it in front) */
  function onLevel(K, hc, x, y, h) {
    const R = ray(K, x, y), u = dot(R, K.up); if (Math.abs(u) < 1e-6) return null;
    const t = (h - hc) / u; if (!(t > 0) || t > 500) return null;
    return toWorld(K, [R[0] * t, R[1] * t, t], hc);
  }
  /** a point of the picture (0..1) on a wall's plane -> {P world, u (0..1 along its grid), v (0..1 up to the ceiling)} or null */
  function onWall(K, hc, hceil, w, x, y) {
    const R = ray(K, x, y), D = [dot(R, K.rt), dot(R, K.up), dot(R, K.fw)], dn = w.n[0] * D[0] + w.n[1] * D[2]; if (dn <= 1e-6) return null;
    const t = w.d / dn, P = [D[0] * t, hc + D[1] * t, D[2] * t], ax = [w.n[1], -w.n[0]], sv = ax[0] * P[0] + ax[1] * P[2];
    return { P, u: (sv - w.s[0]) / ((w.s[1] - w.s[0]) || 1), v: P[1] / (hceil || 1) };
  }
  /** a wall at (u along its grid, v up) -> world [x, h, z] */
  function wallAt(w, u, v, hceil) { const ax = [w.n[1], -w.n[0]], sv = w.s[0] + u * (w.s[1] - w.s[0]); return [w.n[0] * w.d + ax[0] * sv, v * hceil, w.n[1] * w.d + ax[1] * sv]; }
  /** a cone light: P (world), dir (unit), half (cone half-angle, radians), I, R (m: where it is at half strength), rgb 0..1 */
  const coneLight = (P, dir, half, I, R, rgb) => ({ P, dir, cosOut: Math.cos(half), cosIn: Math.cos(half * 0.7), I, R, rgb });
  /** WALL WASH: the cone lights landing on the walls -> added into F (Float32 gw x gh x 3, multipliers as lightMap2's). Each grid cell
   *  whose ray meets a wall inside its grid gets, from each light in front of that wall: cone (smooth between its full and outer
   *  angle) x Lambert on the wall (n . the light's direction) x 1 / (1 + (dist / R)^2) x I x k. mask(j) = how much of the cell IS
   *  wall (0..1; windows / furniture out) - none = all. -> how many cells were lit */
  function wallWash(F, gw, gh, cf, W, H, walls, lights, k, mask, B) {
    if (!cf || !walls || !walls.length || !lights || !lights.length) return 0;
    const K = camOf(cf, W, H), hc = cf.hc, hceil = cf.hceil; let n = 0;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const q = j * gw + i, m = mask ? (mask[q] > 1.001 ? mask[q] / 255 : mask[q]) : 1; if (!(m > 0.02)) continue;
      let best = null;   // the nearest wall this cell's ray meets inside its grid
      for (const w of walls) { const o = onWall(K, hc, hceil, w, (i + 0.5) / gw, (j + 0.5) / gh); if (o && o.u >= -0.02 && o.u <= 1.02 && o.v >= -0.02 && o.v <= 1.02) { const dd = Math.hypot(o.P[0], o.P[1] - hc, o.P[2]); if (!best || dd < best.dd) best = { o, w, dd }; } }
      if (!best) continue;
      const Q = best.o.P, w = best.w; let r = 0, g = 0, b = 0;
      for (const L of lights) {
        const vx = Q[0] - L.P[0], vy = Q[1] - L.P[1], vz = Q[2] - L.P[2], dist = Math.hypot(vx, vy, vz) || 1e-6;
        const ndl = (w.n[0] * vx + w.n[1] * vz) / dist; if (ndl <= 0) continue;   // the light is behind this wall
        const ca = (vx * L.dir[0] + vy * L.dir[1] + vz * L.dir[2]) / dist, cone = ca >= L.cosIn ? 1 : ca <= L.cosOut ? 0 : (ca - L.cosOut) / (L.cosIn - L.cosOut);
        if (!cone) continue;
        let a = L.I * cone * cone * (3 - 2 * cone) * ndl / (1 + (dist / L.R) * (dist / L.R)) * k * m;
        if (B && a > 1e-4) a *= seen(B, L.P, Q, 0.08);   // 3.277.0: furniture in front of the wall shades it
        r += L.rgb[0] * a; g += L.rgb[1] * a; b += L.rgb[2] * a;
      }
      if (r || g || b) { F[q * 3] += r; F[q * 3 + 1] += g; F[q * 3 + 2] += b; n++; }
    }
    return n;
  }
  /* ---------------- 3.277.0 (S3): FURNITURE BLOCKS THE LIGHT ----------------
   * Each column of the furniture mask stands on the floor where its lowest pixel is (laid on the exact floor plane - no depth needed)
   * and rises to where its highest pixel's ray meets that spot's vertical (a card facing the camera; the top of a box seen from above
   * reads a little high), `thick` m deep behind it along the line of sight. Together: a top-down height map (cell m) of what stands
   * in the room. A floor / wall point is lit by a light only where the line to it passes over that map. */
  function blockers(cf, W, H, M, gw, gh, o) {
    if (!cf || !M) return null;
    const opt = o || {}, K = camOf(cf, W, H), hc = cf.hc, cell = opt.cell || 0.05, thick = opt.thick == null ? 0.6 : +opt.thick, minH = opt.minH == null ? 0.12 : +opt.minH;
    let top = 0; for (let j = 0; j < M.length; j++) if (M[j] > top) top = M[j];
    const cut = top > 1.5 ? 128 : 0.5, on = (i, j) => M[j * gw + i] >= cut, slabs = [];
    for (let i = 0; i < gw; i++) {
      for (let j = gh - 1; j >= 0; j--) {
        if (!on(i, j)) continue;
        let j0 = j; while (j0 > 0 && on(i, j0 - 1)) j0--;   // one run of the column: j0 (top) .. j (bottom)
        const x = (i + 0.5) / gw, C = onLevel(K, hc, x, Math.min(1, (j + 1) / gh), 0);
        if (C) {
          const R = ray(K, x, j0 / gh), D = [dot(R, K.rt), dot(R, K.up), dot(R, K.fw)], hd = Math.hypot(C[0], C[2]), dh = Math.hypot(D[0], D[2]);
          const t = dh > 1e-9 ? hd / dh : 0, h = hc + D[1] * t;
          if (t > 0 && h > minH) slabs.push({ x: C[0], z: C[2], h: Math.min(h, (cf.hceil || 3) - 0.05), w: Math.max(cell, hd * 2 * K.t / gw) });
        }
        j = j0;
      }
    }
    if (!slabs.length) return null;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, maxH = 0;
    for (const q of slabs) { x0 = Math.min(x0, q.x - thick - q.w); x1 = Math.max(x1, q.x + thick + q.w); z0 = Math.min(z0, q.z - q.w); z1 = Math.max(z1, q.z + thick + q.w); maxH = Math.max(maxH, q.h); }
    const nx = Math.min(1200, Math.ceil((x1 - x0) / cell) + 1), nz = Math.min(1200, Math.ceil((z1 - z0) / cell) + 1), grid = new Float32Array(nx * nz);
    const put = (x, z, h) => { const a = Math.floor((x - x0) / cell), b = Math.floor((z - z0) / cell); if (a >= 0 && b >= 0 && a < nx && b < nz && h > grid[b * nx + a]) grid[b * nx + a] = h; };
    for (const q of slabs) {   // the card, `thick` deep away from the camera, its column's width across
      const l = Math.hypot(q.x, q.z) || 1, ax = q.x / l, az = q.z / l, px = -az, pz = ax;
      for (let d = 0; d <= thick; d += cell * 0.5) for (let s2 = -q.w / 2; s2 <= q.w / 2; s2 += cell * 0.5) put(q.x + ax * d + px * s2, q.z + az * d + pz * s2, q.h);
    }
    return { grid, x0, z0, nx, nz, cell, maxH, n: slabs.length, slabs };
  }
  /** how much of a light at P reaches Q past the blockers B: 1 = all, 0 = none (r = the light's size: 5 points across it) */
  function seen(B, P, Q, r) {
    if (!B) return 1;
    const pts = r > 0 ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]; let v = 0;
    for (const [ox, oz] of pts) {
      const Px = P[0] + ox, Pz = P[2] + oz, dx = Px - Q[0], dy = P[1] - Q[1], dz = Pz - Q[2], len = Math.hypot(dx, dz), N = Math.max(4, Math.min(160, Math.ceil(len / (B.cell * 1.5))));
      let hit = false;
      for (let k = 1; k < N; k++) {
        const t = k / N, h = Q[1] + dy * t; if (dy > 0 && h > B.maxH) break;   // above everything that stands (heading up to the light)
        const a = Math.floor((Q[0] + dx * t - B.x0) / B.cell), b = Math.floor((Q[2] + dz * t - B.z0) / B.cell);
        if (a < 0 || b < 0 || a >= B.nx || b >= B.nz) continue;
        if (h < B.grid[b * B.nx + a] - 0.01) { hit = true; break; }
      }
      if (!hit) v++;
    }
    return v / pts.length;
  }
  /** the FLOOR's light blocked: for each floor cell (mask, else below the horizon) and each cone light, the part the blockers stop is
   *  taken off F (its own estimate: cone x the floor's Lambert x 1 / (1 + (d / R)^2) x I x k x (1 - seen)) - a shadow with the
   *  furniture's own outline, soft by the light's size. -> how many cells darkened */
  function floorShade(F, gw, gh, cf, W, H, lights, B, k, mask, soft) {
    if (!B || !cf || !lights || !lights.length || !k) return 0;
    const K = camOf(cf, W, H), yh = horizonOf(K); let n = 0;
    for (let j = 0; j < gh; j++) {
      if ((j + 0.5) / gh <= yh + 0.005) continue;
      for (let i = 0; i < gw; i++) {
        const q = j * gw + i, m = mask ? (mask[q] > 1.001 ? mask[q] / 255 : mask[q]) : 1; if (!(m > 0.02)) continue;
        const Q = onLevel(K, cf.hc, (i + 0.5) / gw, (j + 0.5) / gh, 0); if (!Q) continue;
        let r = 0, g = 0, b = 0;
        for (const L of lights) {
          const vx = L.P[0] - Q[0], vy = L.P[1] - Q[1], vz = L.P[2] - Q[2], dist = Math.hypot(vx, vy, vz) || 1e-6; if (vy <= 0) continue;
          const ca = -(vx * L.dir[0] + vy * L.dir[1] + vz * L.dir[2]) / dist, cone = ca >= L.cosIn ? 1 : ca <= L.cosOut ? 0 : (ca - L.cosOut) / (L.cosIn - L.cosOut); if (!cone) continue;
          const a = L.I * cone * (vy / dist) / (1 + (dist / L.R) * (dist / L.R)) * k * m; if (a < 1e-4) continue;
          const vis = seen(B, L.P, Q, soft == null ? 0.12 : soft); if (vis >= 1) continue;
          const o = a * (1 - vis); r += L.rgb[0] * o; g += L.rgb[1] * o; b += L.rgb[2] * o;
        }
        if (r || g || b) { F[q * 3] = Math.max(0.03, F[q * 3] - r); F[q * 3 + 1] = Math.max(0.03, F[q * 3 + 1] - g); F[q * 3 + 2] = Math.max(0.03, F[q * 3 + 2] - b); n++; }
      }
    }
    return n;
  }
  /* ---------------- 3.278.0 (L6 of claude/PROPOSAL-LIGHTS-TOOL.md): ☀ THE SUN IN 3D ----------------
   * The sun as a direction in the fitted room: elevation (0..90) + az (the light layer's "horizon": 0 = behind you, 90 = from the
   * right, 180 = behind the subject) - or worked out from a place and a time (latitude, the day of the year, the hour, the way the
   * camera faces). Its shadows on the ground come from the blockers (the furniture / objects standing on the floor), exact in
   * direction; the walls facing it catch it. */
  const wrap180 = (a) => { let x = ((a + 180) % 360 + 360) % 360 - 180; return x === -180 ? 180 : x; };
  /** toward the sun in the world (x right, h up, z away from the camera) */
  function sunDir(el, az) { const e = clamp(+el, -10, 90) * DEG, a = (+az || 0) * DEG; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; }
  /** the sun at latitude lat (°, south < 0) on day (1..366) at hours (local solar time) -> {el (°), bearing (° from north, clockwise)} */
  function solar(lat, day, hours) {
    const p = clamp(+lat || 0, -89.9, 89.9) * DEG, d = -23.44 * Math.cos(2 * Math.PI * ((+day || 172) + 10) / 365) * DEG, H = 15 * ((+hours || 12) - 12) * DEG;
    const el = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H));
    const A = Math.atan2(-Math.sin(H), Math.tan(d) * Math.cos(p) - Math.sin(p) * Math.cos(H)) / DEG;
    return { el: el / DEG, bearing: ((A % 360) + 360) % 360 };
  }
  /** a compass bearing of the sun -> the light layer's az, the camera facing `facing` (° from north) */
  const azOf = (bearing, facing) => wrap180(180 - ((+bearing || 0) - (+facing || 0)));
  /** el / az back from a world direction toward the sun */
  const elAz = (S) => ({ el: Math.asin(clamp(S[1], -1, 1)) / DEG, az: Math.atan2(S[0], -S[2]) / DEG });
  /** the sun's light on the floor / ground blocked: per ground cell (mask, else below the horizon) its part I x S.h x k taken off where a
   *  blocker stands between it and the sun (seen along S, a small penumbra) - the shadows of what stands there, in the sun's direction */
  function sunShade(F, gw, gh, cf, W, H, S, I, rgb, B, k, mask) {
    if (!B || !cf || !(S[1] > 0.02) || !k || !I) return 0;
    const K = camOf(cf, W, H), yh = horizonOf(K), len = (B.maxH + 0.05) / S[1]; let n = 0;
    for (let j = 0; j < gh; j++) {
      if ((j + 0.5) / gh <= yh + 0.005) continue;
      for (let i = 0; i < gw; i++) {
        const q = j * gw + i, m = mask ? (mask[q] > 1.001 ? mask[q] / 255 : mask[q]) : 1; if (!(m > 0.02)) continue;
        const Q = onLevel(K, cf.hc, (i + 0.5) / gw, (j + 0.5) / gh, 0); if (!Q) continue;
        const vis = seen(B, [Q[0] + S[0] * len, Q[1] + S[1] * len, Q[2] + S[2] * len], Q, 0.03); if (vis >= 1) continue;
        const a = I * S[1] * k * m * (1 - vis);
        F[q * 3] = Math.max(0.03, F[q * 3] - rgb[0] * a); F[q * 3 + 1] = Math.max(0.03, F[q * 3 + 1] - rgb[1] * a); F[q * 3 + 2] = Math.max(0.03, F[q * 3 + 2] - rgb[2] * a); n++;
      }
    }
    return n;
  }
  /** the walls facing the sun catch it: per wall cell + I x (the wall's room-side normal . S) x k (x seen past the blockers) */
  function sunWalls(F, gw, gh, cf, W, H, walls, S, I, rgb, k, mask, B) {
    if (!cf || !walls || !walls.length || !k || !I || !(S[1] > -0.05)) return 0;
    const K = camOf(cf, W, H); let n = 0;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const q = j * gw + i, m = mask ? (mask[q] > 1.001 ? mask[q] / 255 : mask[q]) : 1; if (!(m > 0.02)) continue;
      let best = null;
      for (const w of walls) { const o = onWall(K, cf.hc, cf.hceil, w, (i + 0.5) / gw, (j + 0.5) / gh); if (o && o.u >= -0.02 && o.u <= 1.02 && o.v >= -0.02 && o.v <= 1.02) { const dd = Math.hypot(o.P[0], o.P[1] - cf.hc, o.P[2]); if (!best || dd < best.dd) best = { o, w, dd }; } }
      if (!best) continue;
      const ndl = -(best.w.n[0] * S[0] + best.w.n[1] * S[2]); if (ndl <= 0) continue;
      let a = I * ndl * k * m; if (B) { const Q = best.o.P, l2 = 30; a *= seen(B, [Q[0] + S[0] * l2, Q[1] + S[1] * l2, Q[2] + S[2] * l2], Q, 0.03); }
      if (a > 0) { F[q * 3] += rgb[0] * a; F[q * 3 + 1] += rgb[1] * a; F[q * 3 + 2] += rgb[2] * a; n++; }
    }
    return n;
  }
  /** the grid lines of a quad (pts as a light plane's), n x n -> [[[x, y], [x, y]]] - the overlay draws them */
  function gridOf(pts, n, H) {
    const m = H || (root.PCMesh || (typeof module !== "undefined" && module.exports ? require("./pcmesh.js") : null));
    const Hm = m && m.homography([[0, 0], [1, 0], [1, 1], [0, 1]], pts); if (!Hm) return [];
    const N = n || 8, out = [];
    for (let i = 0; i <= N; i++) { out.push([m.applyH(Hm, i / N, 0), m.applyH(Hm, i / N, 1)]); out.push([m.applyH(Hm, 0, i / N), m.applyH(Hm, 1, i / N)]); }
    return out;
  }
  const PCLightCam = { DEFAULTS, focalToFov, fovToFocal, camera, ray, project, toCam, toWorld, horizonOf, tiltAt, maskPts, fitLine, lowEdge, wallsFrom, wallsFromCeiling, fitWalls, solve, gridOf, camOf, onLevel, onWall, wallAt, coneLight, wallWash, blockers, seen, floorShade, sunDir, solar, azOf, elAz, sunShade, sunWalls, wrap180 };
  if (typeof module !== "undefined" && module.exports) module.exports = PCLightCam;
  else root.PCLightCam = PCLightCam;
})(typeof window !== "undefined" ? window : globalThis);
