/* pcroombox.js — 📦 THE ROOM BOX (3.279.0 - B1 of claude/PROPOSAL-ROOM-BOX.md), window.PCRoomBox. Pure (Node: scripts/test-ie327900.js).
 *
 * Tim (9 Dec): "can we add a perspective grid cube with the front hidden, vertices will change the position of each perspective plane
 * on the cube, it's properties will have length, height and width, we move the vertices to each position" + "we will go with your
 * suggestions": ONE box replaces the separate ceiling plane (3.271) and the fitted grids (3.275 / 3.276) - one source of truth, one
 * camera, metres. Its corners drive a REAL box: dragging one re-solves the box AND the camera (lens, tilt, turn, L / W / H) and it
 * stays square - it is a box, not four free planes.
 *
 *   The world is pclightcam.js's: x right, h up from the floor, z away along the ground, the camera at (0, hc, 0) looking along +z
 *   (tilted by `tilt`, no roll). The box stands on the floor TURNED by `turn` (°): its own axes u (across - along its back wall) and
 *   n (away - toward its back wall), u = [cos turn, -sin turn], n = [sin turn, cos turn] (turn 0: u = +x, n = +z - pclightcam's
 *   solve() names a room's turn the same way). In that frame the box is a from x0 to x0 + L across, b from z0 to z0 + W away, h from 0
 *   to H. box = {turn, x0, z0, L, W, H, src: "fit" | "drawn" | "edited", lock: {L, W, H} (typed - the re-solve keeps them)}.
 *   Corners: 0 near-left, 1 near-right, 2 far-right, 3 far-left on the floor, 4 - 7 the same on the ceiling.
 *   Faces (as the light layer's grids, so every consumer keeps working): floor, ceiling (pts near-left, near-right, far-right, far-left
 *   - 3.271's light plane), back / left / right walls ({n, d, s} as pclightcam's walls: n.x + n.z = d, n pointing away from the camera,
 *   s its extent along [n.z, -n.x]; pts bottom-left, bottom-right, top-right, top-left). The FRONT face (the camera's side) is hidden;
 *   a wall the camera is outside of is left out; the near edge is pulled in until every corner is in front of the lens. Each face
 *   carries `map` - its (u, v) in the box's frame - so a light keeps its place in the room when the box changes.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const CAM = () => root.PCLightCam || (isNode ? require("./pclightcam.js") : null);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), DEG = Math.PI / 180, r4 = (v) => Math.round(v * 1e4) / 1e4, r3 = (v) => Math.round(v * 1e3) / 1e3;
  const CORNERS = ["near-left floor", "near-right floor", "far-right floor", "far-left floor", "near-left ceiling", "near-right ceiling", "far-right ceiling", "far-left ceiling"];
  const MIN = { L: 0.3, W: 0.3, H: 0.5 };
  /** the box's axes on the ground */
  const axes = (turn) => { const t = (+turn || 0) * DEG; return { u: [Math.cos(t), -Math.sin(t)], n: [Math.sin(t), Math.cos(t)] }; };
  /** a box with sane numbers (missing = a 4 x 5 x 2.7 m room round the camera) */
  function norm(b) {
    const o = Object.assign({ turn: 0, x0: -2, z0: -0.5, L: 4, W: 5, H: 2.7 }, b || {});
    for (const k of ["turn", "x0", "z0", "L", "W", "H"]) { o[k] = +o[k]; if (!Number.isFinite(o[k])) o[k] = { turn: 0, x0: -2, z0: -0.5, L: 4, W: 5, H: 2.7 }[k]; }
    o.L = Math.max(MIN.L, o.L); o.W = Math.max(MIN.W, o.W); o.H = Math.max(MIN.H, o.H); o.turn = ((o.turn + 540) % 360) - 180;
    return o;
  }
  /** (a across, b away, h up) in the box's frame -> world [x, h, z] */
  const world = (bx, a, b, h) => { const A = axes(bx.turn); return [a * A.u[0] + b * A.n[0], h, a * A.u[1] + b * A.n[1]]; };
  /** world [x, h, z] -> the box's frame [a, b, h] */
  const local = (bx, w) => { const A = axes(bx.turn); return [w[0] * A.u[0] + w[2] * A.u[1], w[0] * A.n[0] + w[2] * A.n[1], w[1]]; };
  /** the 8 corners in the world */
  function corners(bx) {
    const b = norm(bx), x1 = b.x0 + b.L, z1 = b.z0 + b.W, f = [[b.x0, b.z0], [x1, b.z0], [x1, z1], [b.x0, z1]];
    return f.map(([a, c]) => world(b, a, c, 0)).concat(f.map(([a, c]) => world(b, a, c, b.H)));
  }
  /** the camera (pclightcam's) for {fov, tilt, hc} and a W x H picture */
  const camOf = (cam, W, H) => CAM().camera({ fov: cam.fov, tilt: cam.tilt, W, H });
  /** world -> the picture (0..1), null behind the lens */
  const px = (K, hc, w) => { const C = CAM(), P = C.toCam(K, w, hc); return P[2] > 1e-4 ? C.project(K, P) : null; };
  /** the corners on the picture (null = behind the lens) */
  function cornersPx(bx, cam, W, H) { const K = camOf(cam, W, H); return corners(bx).map((w) => px(K, cam.hc, w)); }
  /** the near edge in use: z0, or pulled in (toward the back wall) until the near corners are 0.25 m in front of the lens */
  function nearB(b, K, hc) {
    const z1 = b.z0 + b.W, x1 = b.x0 + b.L, C = CAM(), ok = (c) => [b.x0, x1].every((a) => [0, b.H].every((h) => C.toCam(K, world(b, a, c, h), hc)[2] > 0.25));
    if (![b.x0, x1].every((a) => [0, b.H].every((h) => C.toCam(K, world(b, a, z1, h), hc)[2] > 0.25))) return null;   // its back wall is behind the lens
    if (ok(b.z0)) return b.z0;
    let lo = b.z0, hi = z1; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
    return hi;
  }
  /** the box's faces as the light layer's grids -> {grids, plane (the ceiling's pts = 3.271's light plane), near} or null (not in view) */
  function faces(bx, cam, W, H) {
    const b = norm(bx), K = camOf(cam, W, H), hc = +cam.hc, b0 = nearB(b, K, hc); if (b0 == null) return null;
    const x1 = b.x0 + b.L, z1 = b.z0 + b.W, A = axes(b.turn), P = (a, c, h) => px(K, hc, world(b, a, c, h)), grids = [];
    const quad = (Q) => (Q.some((p) => !p) ? null : Q.map((p) => [r4(p[0]), r4(p[1])]));
    const level = (kind, h) => { const q = quad([P(b.x0, b0, h), P(x1, b0, h), P(x1, z1, h), P(b.x0, z1, h)]); if (q) grids.push({ kind, face: kind, pts: q, box: [r3(b.x0), r3(b0), r3(x1), r3(z1)], map: { u: ["a", r3(b.x0), r3(x1)], v: ["b", r3(b0), r3(z1)] } }); };
    if (hc > 0.02) level("floor", 0);
    if (b.H > hc + 0.02) level("ceiling", b.H);
    // a wall: its outward normal (away from the camera inside), d, the two ends along it (in the box's frame: which axis + where)
    const wall = (face, nrm, d, ax, e0, e1) => {
      if (!(d > 0.05)) return;   // the camera is outside it - it faces the camera (a front face): hidden
      const w = { u: [nrm[1], -nrm[0]] }, at = (e, h) => (ax === "a" ? world(b, e, face === "back" ? z1 : 0, h) : world(b, face === "left" ? b.x0 : x1, e, h));
      const sOf = (e) => { const p = at(e, 0); return p[0] * w.u[0] + p[2] * w.u[1]; };
      let s0 = sOf(e0), s1 = sOf(e1), m0 = e0, m1 = e1, p0 = px(K, hc, at(e0, 0)), p1 = px(K, hc, at(e1, 0));
      if (p0 && p1 && p0[0] > p1[0]) { [s0, s1] = [s1, s0]; [m0, m1] = [m1, m0]; }   // u runs left -> right on the picture (as fitWalls)
      const q = quad([px(K, hc, at(m0, 0)), px(K, hc, at(m1, 0)), px(K, hc, at(m1, b.H)), px(K, hc, at(m0, b.H))]); if (!q) return;
      grids.push({ kind: "wall", face, pts: q, n: [r4(nrm[0]), r4(nrm[1])], d: r3(d), s: [r3(s0), r3(s1)], map: { u: [ax, r3(m0), r3(m1)], v: ["h", 0, r3(b.H)] } });
    };
    wall("back", A.n, z1, "a", b.x0, x1);
    wall("left", [-A.u[0], -A.u[1]], -b.x0, "b", b0, z1);
    wall("right", A.u, x1, "b", b0, z1);
    const ce = grids.find((g) => g.kind === "ceiling");
    return { grids, plane: ce ? { pts: ce.pts.map((p) => p.slice()) } : null, near: r3(b0) };
  }
  /** a face's (u, v) -> the box's frame [a, b, h] (h: the floor 0, the ceiling H) */
  function faceToBox(g, u, v, bx) {
    const b = norm(bx), m = g.map, o = { a: null, b: null, h: g.kind === "floor" ? 0 : g.kind === "ceiling" ? b.H : null };
    o[m.u[0]] = m.u[1] + u * (m.u[2] - m.u[1]); o[m.v[0]] = m.v[1] + v * (m.v[2] - m.v[1]);
    if (o.a == null) o.a = g.face === "left" ? b.x0 : b.x0 + b.L;
    if (o.b == null) o.b = b.z0 + b.W;   // the back wall
    return [o.a, o.b, o.h];
  }
  /** the box's frame -> relative to the box (0..1 across, away, up) and back: a light keeps its place in the room as the box changes */
  const rel = (bx, p) => { const b = norm(bx); return [(p[0] - b.x0) / b.L, (p[1] - b.z0) / b.W, p[2] / b.H]; };
  const unrel = (bx, r) => { const b = norm(bx); return [b.x0 + r[0] * b.L, b.z0 + r[1] * b.W, r[2] * b.H]; };
  /** where a point relative to the old box lands on a face of the new one -> [u, v] */
  function boxToFace(g, p) { const m = g.map, val = { a: p[0], b: p[1], h: p[2] }, f = (k) => (m[k][2] - m[k][1]) || 1; return [(val[m.u[0]] - m.u[1]) / f("u"), (val[m.v[0]] - m.v[1]) / f("v")]; }
  /** a face's (u, v) on the OLD box -> the same place in the room on the NEW box's same face -> [u, v] */
  const carry = (gOld, bOld, gNew, bNew, u, v) => boxToFace(gNew, unrel(bNew, rel(bOld, faceToBox(gOld, u, v, bOld))));
  /** ✨ Fit grids -> a box: the floor's (else the ceiling's) rectangle - bounded by the walls found - turned with the room, the room's
   *  height; the near side reaches behind the camera when the camera is between the side walls (the room goes on behind you). null
   *  when nothing says it is a room (no ceiling, no wall: outdoors) */
  function fromFit(r) {
    if (!r || !r.grids) return null;
    const indoors = (r.walls && r.walls.length) || r.grids.some((g) => g.kind === "ceiling" && !g.from); if (!indoors) return null;
    const g = r.grids.find((q) => q.kind === "floor" && q.box) || r.grids.find((q) => q.kind === "ceiling" && q.box); if (!g) return null;
    const ax = g.axis || ((r.from || {}).turn != null ? [Math.cos(r.from.turn * DEG), -Math.sin(r.from.turn * DEG)] : [1, 0]);
    const turn = Math.atan2(-ax[1], ax[0]) / DEG, [a0, b0, a1, b1] = g.box;
    const z0 = a0 < 0 && a1 > 0 ? Math.min(b0, -0.5) : b0;
    return norm({ turn: Math.round(turn * 100) / 100, x0: r3(a0), z0: r3(z0), L: r3(a1 - a0), W: r3(b1 - z0), H: r3(+r.hceil || 2.7), src: "fit" });
  }
  /** 📦 drawn: two clicks on the floor = the back wall's foot (left, then right) -> a box from it toward (and past) the camera */
  function fromFloor(cam, W, H, p1, p2, room) {
    const C = CAM(), K = camOf(cam, W, H), A = C.onLevel(K, cam.hc, p1[0], p1[1], 0), B = C.onLevel(K, cam.hc, p2[0], p2[1], 0);
    if (!A || !B) return null;
    let dx = B[0] - A[0], dz = B[2] - A[2]; const l = Math.hypot(dx, dz); if (l < 0.3) return null;
    if (dx < 0) { dx = -dx; dz = -dz; }   // across = left -> right
    const turn = Math.atan2(-dz / l, dx / l) / DEG, bx0 = norm({ turn, H: room || cam.hceil || 2.7 }), la = local(bx0, A), lb = local(bx0, B);
    const x0 = Math.min(la[0], lb[0]), x1 = Math.max(la[0], lb[0]), z1 = (la[1] + lb[1]) / 2, z0 = Math.min(-0.5, z1 - 0.5);
    if (!(z1 > 0.3)) return null;
    return norm({ turn: Math.round(turn * 100) / 100, x0: r3(x0), z0: r3(z0), L: r3(Math.max(MIN.L, x1 - x0)), W: r3(z1 - z0), H: r3(bx0.H), src: "drawn" });
  }
  /* ---- the re-solve: a corner dragged -> the box + the camera that put the corners where they are (least squares, Levenberg-
     Marquardt with a numeric Jacobian). p = [fov, tilt, turn, x0, z0, x1, z1, H]; the camera's height stays (it sets the scale). A
     weak pull back to where each value was keeps what the corners do not decide; typed values (lens, tilt, L, W, H) are kept. ---- */
  const KEYS = ["fov", "tilt", "turn", "x0", "z0", "x1", "z1", "H"], STEP = [0.02, 0.02, 0.02, 0.002, 0.002, 0.002, 0.002, 0.002];
  const PRIOR = [0.25, 0.25, 0.25, 1.5, 1.5, 1.5, 1.5, 1.5];
  const toP = (b, cam) => [+cam.fov, +cam.tilt, b.turn, b.x0, b.z0, b.x0 + b.L, b.z0 + b.W, b.H];
  const fromP = (p, src) => ({ turn: p[2], x0: p[3], z0: p[4], L: p[5] - p[3], W: p[6] - p[4], H: p[7] });
  function linsolve(A, y) {   // Gaussian elimination with pivoting (n <= 8)
    const n = y.length, M = A.map((r, i) => r.slice().concat([y[i]]));
    for (let c = 0; c < n; c++) {
      let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      if (Math.abs(M[piv][c]) < 1e-14) return null; [M[c], M[piv]] = [M[piv], M[c]];
      for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    const x = new Array(n).fill(0); for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
    return x;
  }
  /** targets: [{c (corner 0..7), x, y (0..1), w (weight, 1)}]; opt = {freeze: ["fov", "tilt", ...], lock: {L, W, H}, iters} ->
   *  {box, cam: {fov, tilt, hc}, err (the worst target's miss, 0..1 of the picture), it} */
  function solve(bx, cam, W, H, targets, opt) {
    const o = opt || {}, b0 = norm(bx), hc = +cam.hc, p0 = toP(b0, cam), fr = new Set(o.freeze || []), lock = Object.assign({}, b0.lock, o.lock);
    const free = KEYS.map((k, i) => i).filter((i) => !fr.has(KEYS[i])), sc = 1000 / Math.max(W, H);
    const resid = (p) => {
      const out = [], K = CAM().camera({ fov: p[0], tilt: p[1], W, H }), b = norm(fromP(p)), C = corners(b);
      for (const t of targets) { const q = px(K, hc, C[t.c]), w = t.w == null ? 1 : t.w; if (!q) { out.push(50 * w, 50 * w); continue; } out.push((q[0] - t.x) * W * sc * w, (q[1] - t.y) * H * sc * w); }
      for (const i of free) out.push((p[i] - p0[i]) * PRIOR[i]);
      if (lock.L != null) out.push((p[5] - p[3] - lock.L) * 600); if (lock.W != null) out.push((p[6] - p[4] - lock.W) * 600); if (lock.H != null) out.push((p[7] - lock.H) * 600);
      // stay a real room: not inside out, the camera under the ceiling, a lens 10 - 150°, a tilt within ±70°
      const bad = (v) => (v > 0 ? v * 200 : 0);
      out.push(bad(MIN.L - (p[5] - p[3])), bad(MIN.W - (p[6] - p[4])), bad(hc + 0.1 - p[7]), bad(10 - p[0]), bad(p[0] - 150), bad(Math.abs(p[1]) - 70));
      return out;
    };
    const cost = (r) => r.reduce((s, v) => s + v * v, 0);
    let p = p0.slice(), r = resid(p), c = cost(r), lam = 1e-2, it = 0, done = false;
    for (; it < (o.iters || 40) && free.length && !done; it++) {
      const J = free.map((i) => { const a = p.slice(), b = p.slice(); a[i] += STEP[i]; b[i] -= STEP[i]; const ra = resid(a), rb = resid(b); return ra.map((v, k) => (v - rb[k]) / (2 * STEP[i])); });
      const n = free.length, A = [...Array(n)].map((_, i) => [...Array(n)].map((__, j) => J[i].reduce((s, v, k) => s + v * J[j][k], 0))), g = J.map((col) => col.reduce((s, v, k) => s + v * r[k], 0));
      let took = false;
      for (let tries = 0; tries < 8; tries++) {
        const Ad = A.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lam) + 1e-9 : v))), d = linsolve(Ad, g.map((v) => -v)); if (!d) { lam *= 10; continue; }
        const q = p.slice(); free.forEach((i, k) => { q[i] += d[k]; });
        const rq = resid(q), cq = cost(rq);
        if (cq < c) { const gain = c - cq; p = q; r = rq; c = cq; lam = Math.max(1e-7, lam / 3); took = true; if (gain < 1e-9) done = true; break; }
        lam *= 4;
      }
      if (!took) break;
    }
    const b = norm(Object.assign(fromP(p), { src: b0.src, lock: b0.lock })), K = CAM().camera({ fov: p[0], tilt: p[1], W, H }), C = corners(b);
    let err = 0; for (const t of targets) { const q = px(K, hc, C[t.c]); err = Math.max(err, q ? Math.hypot(q[0] - t.x, q[1] - t.y) : 1); }
    for (const k of ["turn", "x0", "z0", "L", "W", "H"]) b[k] = k === "turn" ? Math.round(b[k] * 100) / 100 : r3(b[k]);
    if (!b.lock) delete b.lock; if (!b.src) delete b.src;
    return { box: b, cam: { fov: Math.round(p[0] * 100) / 100, tilt: Math.round(p[1] * 100) / 100, hc }, err, it };
  }
  /** the targets for a corner drag: every corner in view where it is now, the dragged one where the pointer is (weighted) */
  function dragTargets(bx, cam, W, H, c, x, y) { return held(bx, cam, W, H, c).concat([{ c, x, y, w: 4 }]); }
  /** a corner dragged to (x, y) -> solve(). keep (Shift): the camera AND the turn stay - a floor corner moves its two walls (the height
   *  kept), a ceiling corner the height (the floor corner under it held); otherwise every corner in view is held and the box + the camera
   *  re-solve. freeze = typed camera values ("fov", "tilt") */
  function dragSolve(bx, cam, W, H, c, x, y, keep, freeze) {
    const fr = (freeze || []).slice();
    if (!keep) return solve(bx, cam, W, H, dragTargets(bx, cam, W, H, c, x, y), { freeze: fr });
    fr.push("fov", "tilt", "turn"); if (c < 4) fr.push("H");
    const T = [{ c, x, y, w: 4 }]; if (c >= 4) { const q = cornersPx(bx, cam, W, H)[c - 4]; if (q) T.push({ c: c - 4, x: q[0], y: q[1], w: 4 }); }
    return solve(bx, cam, W, H, T, { freeze: fr });
  }
  /** the corners held where they are: those on the picture or near it (a third of it round - one just off the edge still counts) */
  function held(bx, cam, W, H, skip) {
    const out = []; cornersPx(bx, cam, W, H).forEach((q, i) => { if (i !== skip && q && q[0] > -0.3 && q[0] < 1.3 && q[1] > -0.3 && q[1] < 1.3) out.push({ c: i, x: q[0], y: q[1], w: 1 }); });
    return out;
  }
  /** the camera scaled with the room (a typed camera / ceiling height with the picture kept: every length x k) */
  function scale(bx, k) { const b = norm(bx); return Object.assign({}, bx, { x0: r3(b.x0 * k), z0: r3(b.z0 * k), L: r3(b.L * k), W: r3(b.W * k), H: r3(b.H * k) }); }
  /* ---- 3.280.0 (B2): a thing ON a face + an OFFSET into the room - on = {face, u, v, off}: u / v the share of the WHOLE face (0..1 - the
     floor / ceiling: across, away; the back wall: across, up; a side wall: away, up), off metres into the room along the face's inward
     normal (a pendant 0.6 m below the ceiling, a sconce 0.08 m off its wall, a floor lamp's height). The box changing keeps it in its
     place in the room by itself (shares, not metres). ---- */
  const FACES = ["floor", "ceiling", "back", "left", "right"];
  /** a face's inward normal (into the room) in the world */
  function inward(bx, face) {
    const A = axes(norm(bx).turn);
    return face === "floor" ? [0, 1, 0] : face === "ceiling" ? [0, -1, 0] : face === "back" ? [-A.n[0], 0, -A.n[1]] : face === "left" ? [A.u[0], 0, A.u[1]] : [-A.u[0], 0, -A.u[1]];
  }
  /** (u, v) of a face -> the box's frame [a, b, h] */
  function faceLocal(b, face, u, v) {
    if (face === "floor" || face === "ceiling") return [b.x0 + u * b.L, b.z0 + v * b.W, face === "floor" ? 0 : b.H];
    if (face === "back") return [b.x0 + u * b.L, b.z0 + b.W, v * b.H];
    return [face === "left" ? b.x0 : b.x0 + b.L, b.z0 + u * b.W, v * b.H];
  }
  /** the box's frame -> (u, v) of a face (the coordinate across it ignored) */
  function localFace(b, face, l) {
    if (face === "floor" || face === "ceiling") return [(l[0] - b.x0) / b.L, (l[1] - b.z0) / b.W];
    if (face === "back") return [(l[0] - b.x0) / b.L, l[2] / b.H];
    return [(l[1] - b.z0) / b.W, l[2] / b.H];
  }
  /** on -> the world point (off: override the offset - 0 = where it is fixed to the face) */
  function onPoint(bx, on, off) {
    const b = norm(bx), l = faceLocal(b, on.face, +on.u || 0, +on.v || 0), w = world(b, l[0], l[1], l[2]), n = inward(b, on.face), o = off == null ? +on.off || 0 : +off;
    return [w[0] + n[0] * o, w[1] + n[1] * o, w[2] + n[2] * o];
  }
  /** a world point -> on for that face (its distance into the room = off) */
  function onFrom(bx, face, P) {
    const b = norm(bx), l = local(b, P), uv = localFace(b, face, l), w0 = onPoint(b, { face, u: uv[0], v: uv[1] }, 0), n = inward(b, face);
    return { face, u: r4(uv[0]), v: r4(uv[1]), off: r3((P[0] - w0[0]) * n[0] + (P[1] - w0[1]) * n[1] + (P[2] - w0[2]) * n[2]) };
  }
  /** the picture's ray through (x, y) (0..1) met by the face's plane moved `off` into the room -> {face, u, v, off, P, t} (u / v may run
   *  past 0..1) or null (it does not meet it in front of the lens) */
  function hitOn(bx, cam, W, H, face, off, x, y) {
    const C = CAM(), K = camOf(cam, W, H), R = C.ray(K, x, y), D = [R[0] * K.rt[0] + R[1] * K.rt[1] + R[2] * K.rt[2], R[0] * K.up[0] + R[1] * K.up[1] + R[2] * K.up[2], R[0] * K.fw[0] + R[1] * K.fw[1] + R[2] * K.fw[2]];
    const b = norm(bx), n = inward(b, face), Q = onPoint(b, { face, u: 0, v: 0 }, off || 0), O = [0, +cam.hc, 0], dn = n[0] * D[0] + n[1] * D[1] + n[2] * D[2]; if (Math.abs(dn) < 1e-9) return null;
    const t = (n[0] * (Q[0] - O[0]) + n[1] * (Q[1] - O[1]) + n[2] * (Q[2] - O[2])) / dn; if (!(t > 1e-4) || t > 1e4) return null;
    const P = [O[0] + D[0] * t, O[1] + D[1] * t, O[2] + D[2] * t], uv = localFace(b, face, local(b, P));
    return { face, u: r4(uv[0]), v: r4(uv[1]), off: off || 0, P, t };
  }
  /** the first face (of `list`, default all but the hidden front) the ray through (x, y) meets inside it -> hitOn's answer or null */
  function faceAt(bx, cam, W, H, x, y, list) {
    let best = null;
    for (const f of list || FACES) { const h = hitOn(bx, cam, W, H, f, 0, x, y); if (h && h.u >= -0.001 && h.u <= 1.001 && h.v >= -0.001 && h.v <= 1.001 && (!best || h.t < best.t)) best = h; }
    return best;
  }
  /** where a thing on a face shows on the picture: its point (with the offset) and where it is fixed (no offset) -> {x, y, ax, ay, z, az}
   *  (z / az = how far in front of the lens) or null (behind it) */
  function onPx(bx, cam, W, H, on) {
    const C = CAM(), K = camOf(cam, W, H), P = C.toCam(K, onPoint(bx, on), +cam.hc), A = C.toCam(K, onPoint(bx, on, 0), +cam.hc);
    if (!(P[2] > 1e-3) || !(A[2] > 1e-3)) return null;
    const p = C.project(K, P), a = C.project(K, A); return { x: p[0], y: p[1], ax: a[0], ay: a[1], z: P[2], az: A[2] };
  }
  const PCRoomBox = { CORNERS, MIN, axes, norm, world, local, corners, cornersPx, nearB, faces, faceToBox, boxToFace, rel, unrel, carry, fromFit, fromFloor, solve, dragTargets, dragSolve, held, scale, FACES, inward, onPoint, onFrom, hitOn, faceAt, onPx };
  if (isNode) module.exports = PCRoomBox;
  else root.PCRoomBox = PCRoomBox;
})(typeof window !== "undefined" ? window : globalThis);
