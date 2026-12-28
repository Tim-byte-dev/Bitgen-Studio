/* pclightrt.js — ✨ THE 💡 LIGHTS, RAY TRACED (3.563.0), window.PCLightRT.
 *
 * Tim (28 Dec): "can we add raytracing idea to lighting in image editor too?"
 *   A 💡 Lighting layer works out how bright each lamp makes each spot of the picture (pclights lightMap2: quick, while you drag). With
 *   ✨ Ray traced on, the same lamps are followed as real light once you stop: shadows from the picture's shape as soft as the lamp is big,
 *   light bouncing off what it lands on in its colour, corners darker, a room's walls lighting each other, daylight in through its windows.
 *   What comes out is the same thing the quick way makes - a map of how much light falls where, multiplied into the picture at its full size -
 *   so everything else (shine, signs, glow, beams, fixtures) stays as it was. It is kept in the layer (params.rt), so a saved picture opens the
 *   same, on a slower computer too; a change of anything it depends on makes it stale, the quick light shows until the new one is ready.
 * Two worlds, both seen from exactly where the picture was taken:
 *   relief - no 📦 room box: the picture's depth as a relief (lightMap2's own: a pixel = 1 / M, depth x shape), looked at straight on;
 *   room   - a 📦 box and its camera: the box in metres, the furniture (🧱 Surfaces) standing on the floor where it meets it, 🧱 drawn blockers,
 *            windows as holes with the sky behind them. What the photo does not show of the room (behind the camera) is there too, plain.
 * Pure (Node: scripts/test-lightrt563.js): QUALITY, pack / unpack, albedoOf, reliefMesh, cardMesh, reliefLights, envMap, roomPixels, roomMesh,
 *   hullMesh, blockMesh, roomLights, mix, snap, steep, rim. Page: ask(L, key, job, done), traceMap(job, o), stop(L), busy(L). The tracer is static/raytrace.js. */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const CAM = () => root.PCLightCam || (isNode ? require("./pclightcam.js") : null), RB = () => root.PCRoomBox || (isNode ? require("./pcroombox.js") : null);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), PI = Math.PI, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const QUALITY = { draft: { t: "Draft (24 rays)", n: 24 }, good: { t: "Good (96 rays)", n: 96 }, fine: { t: "Fine (400 rays)", n: 400 } };
  const raysOf = (k) => (QUALITY[k] || QUALITY.good).n;

  /* ---- the map in the layer: 16 bits a number, finer in the dark */
  const TOP = 16;
  function pack(F) { const b = new Uint8Array(F.length * 2); for (let i = 0; i < F.length; i++) { const v = Math.round(Math.sqrt(clamp(F[i] || 0, 0, TOP) / TOP) * 65535); b[i * 2] = v & 255; b[i * 2 + 1] = v >> 8; } let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return isNode ? Buffer.from(b).toString("base64") : root.btoa(s); }
  function unpack(t) { const s = isNode ? null : root.atob(t), b = isNode ? new Uint8Array(Buffer.from(t, "base64")) : new Uint8Array(s.length); if (s) for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); const F = new Float32Array(b.length >> 1); for (let i = 0; i < F.length; i++) { const v = (b[i * 2] | (b[i * 2 + 1] << 8)) / 65535; F[i] = v * v * TOP; } return F; }

  /** what the light bounces off: the picture's own colours (sRGB bytes), softened - the sharp picture comes back when the map is multiplied into it */
  function albedoOf(src, w, h, r) {
    const out = new Uint8Array(w * h * 4), n = w * h, R = Math.max(1, Math.round(r == null ? Math.max(w, h) * 0.008 : r));
    for (let c = 0; c < 3; c++) {
      let A = new Float32Array(n); for (let j = 0; j < n; j++) A[j] = src[j * 4 + c];
      for (let pass = 0; pass < 2; pass++) for (const across of [true, false]) { const B = new Float32Array(n), L = across ? w : h, K = across ? h : w, st = across ? 1 : w, sk = across ? w : 1; for (let k = 0; k < K; k++) { let s = 0; const o = k * sk; for (let i = -R; i <= R; i++) s += A[o + clamp(i, 0, L - 1) * st]; for (let i = 0; i < L; i++) { B[o + i * st] = s / (2 * R + 1); s += A[o + Math.min(L - 1, i + R + 1) * st] - A[o + Math.max(0, i - R) * st]; } } A = B; }
      for (let j = 0; j < n; j++) out[j * 4 + c] = clamp(Math.round(A[j]), 60, 232);   // never black (nothing would tell the light there), never whiter than paint
    }
    for (let j = 0; j < n; j++) out[j * 4 + 3] = 255; return out;
  }
  const at = (D, w, h, fx, fy) => { const x = clamp(fx * w - 0.5, 0, w - 1), y = clamp(fy * h - 0.5, 0, h - 1), x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), a = x - x0, b = y - y0; return (D[y0 * w + x0] * (1 - a) + D[y0 * w + x1] * a) * (1 - b) + (D[y1 * w + x0] * (1 - a) + D[y1 * w + x1] * a) * b; };
  /** a depth kept in 256 steps, without its steps: each point averaged with what is about as far away round it (an edge stays an edge) */
  function calm(D, w, h, tol) { const o = new Float32Array(w * h), e = tol || 0.03; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = D[y * w + x]; let s = 0, n = 0; for (let b = Math.max(0, y - 3); b <= Math.min(h - 1, y + 3); b++) for (let a = Math.max(0, x - 3); a <= Math.min(w - 1, x + 3); a++) { const v = D[b * w + a], q = Math.min(1, 2 - 2 * Math.abs(v - d) / e); if (q > 0) { s += v * q; n += q; } } o[y * w + x] = s / n; } return o; }
  const cells = (w, h, max) => { const k = Math.min(1, (max || 512) / Math.max(w, h)); return [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))]; };

  /* ================ the relief: x right, y up, z toward the eye; the picture's longer side = 1 */
  const relief = (gw, gh) => { const M = Math.max(gw, gh); return { M, hx: gw / M / 2, hy: gh / M / 2 }; };
  /** the picture's shape as a mesh. D 0..1 (1 = near), zs in grid pixels (lightMap2's), N its normals (y down) -> {pos, nor, uv, idx}; keep(fx, fy) = false leaves a cell out */
  function reliefMesh(D, N, gw, gh, zs, max, keep) {
    const S = relief(gw, gh), [mx, my] = cells(gw, gh, max), n = (mx + 1) * (my + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
    const n1 = [0, 1, 2].map((c) => { const q = new Float32Array(gw * gh); for (let j = 0; j < q.length; j++) q[j] = N[j * 3 + c]; return q; });
    for (let y = 0, k = 0; y <= my; y++) for (let x = 0; x <= mx; x++, k++) {
      const fx = x / mx, fy = y / my; pos[k * 3] = (fx - 0.5) * 2 * S.hx; pos[k * 3 + 1] = (0.5 - fy) * 2 * S.hy; pos[k * 3 + 2] = at(D, gw, gh, fx, fy) * zs / S.M; uv[k * 2] = fx; uv[k * 2 + 1] = fy;
      const a = at(n1[0], gw, gh, fx, fy), b = -at(n1[1], gw, gh, fx, fy), c = at(n1[2], gw, gh, fx, fy), l = Math.hypot(a, b, c) || 1; nor[k * 3] = a / l; nor[k * 3 + 1] = b / l; nor[k * 3 + 2] = c / l;
      if (x < mx && y < my && (!keep || keep((x + 0.5) / mx, (y + 0.5) / my))) { const q = k + mx + 1; idx.push(k, q, k + 1, k + 1, q, q + 1); }
    }
    return { pos, nor, uv, idx: Uint32Array.from(idx) };
  }
  /** a layer standing in front: a card floating at its height, light passes under it */
  const cardMesh = (D, N, alpha, gw, gh, zs, max) => reliefMesh(D, N, gw, gh, zs, max, (fx, fy) => at(alpha, gw, gh, fx, fy) > 0.5);
  /** pclights' emitters -> lamps in the relief: {P, dir, half, k (its light, 1 = as bright as the picture), R (reach), size, rgb}; soft 0..100 */
  function reliefLights(E, soft, gw, gh) { const S = relief(gw, gh), size = 0.004 + 0.11 * clamp(soft == null ? 20 : +soft, 0, 100) / 100; return E.map((e) => ({ P: [(e.x + 0.5) / S.M - S.hx, S.hy - (e.y + 0.5) / S.M, e.z / S.M], dir: e.dir ? [e.dir[0], -e.dir[1], e.dir[2]] : null, half: e.dir ? Math.acos(clamp(e.cosOut, -1, 1)) : null, k: e.I * 1.6, R: e.R / S.M, size, rgb: [e.r, e.g, e.b] })); }
  /** light from all round as a picture of directions, w x h, the bottom row first; at(d) -> [r, g, b] for a world direction, dirOf = the tracer's */
  function envMap(w, h, dirOf, light) { const D = new Float32Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = light(dirOf((x + 0.5) / w, (y + 0.5) / h)), i = (y * w + x) * 4; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 1; } return D; }

  /* ================ the room: x right, y up from the floor, z toward the eye (pclightcam's z, turned round); metres */
  const toT = (w) => [w[0], w[1], -w[2]];
  /** the room under every point of the picture. cam {fov, tilt, hc}, bx the box, W H the picture, furn = the furniture's mask (0..1) or null, ops = the glass openings
   *  -> {t (how far along its ray), kind: 0 none, 1 the room, 2 furniture, 3 the view out of a window; run (which piece), nor}; the ray's direction is rayW(fx, fy) */
  function roomPixels(cam, bx, W, H, gw, gh, furn, ops, max) {
    const C = CAM(), B = RB(), b = B.norm(bx), K = C.camera({ fov: cam.fov, tilt: cam.tilt, W, H }), A = B.axes(b.turn), hc = +cam.hc, x1 = b.x0 + b.L, z1 = b.z0 + b.W;
    const rayW = (fx, fy) => { const R = C.ray(K, fx, fy); return [dot(R, K.rt), dot(R, K.up), dot(R, K.fw)]; };
    /** where a ray leaves the box: {t, face, u, v, n (into the room)} */
    const hit = (d) => {
      const o = [0, 0, hc], v = [d[0] * A.u[0] + d[2] * A.u[1], d[0] * A.n[0] + d[2] * A.n[1], d[1]], lo = [b.x0, b.z0, 0], hi = [x1, z1, b.H]; let t0 = 0, t1 = Infinity, ax = -1, up = false;
      for (let i = 0; i < 3; i++) { if (Math.abs(v[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return null; continue; } let p = (lo[i] - o[i]) / v[i], q = (hi[i] - o[i]) / v[i]; const big = q > p; if (!big) [p, q] = [q, p]; if (p > t0) t0 = p; if (q < t1) { t1 = q; ax = i; up = big; } }
      if (!(t1 > t0) || ax < 0 || !Number.isFinite(t1)) return null; const P = [v[0] * t1, v[1] * t1, hc + v[2] * t1];
      const face = ax === 2 ? (up ? "ceiling" : "floor") : ax === 1 ? (up ? "back" : "front") : up ? "right" : "left";
      return { t: t1, face, u: ax === 0 ? (P[1] - b.z0) / b.W : (P[0] - b.x0) / b.L, v: ax === 2 ? (P[1] - b.z0) / b.W : P[2] / b.H, n: face === "front" ? [A.n[0], 0, A.n[1]] : B.inward(b, face) };
    };
    const glass = (h) => h && (ops || []).some((q) => q.glass !== false && q.face === h.face && h.u >= q.u0 && h.u <= q.u1 && h.v >= q.v0 && h.v <= q.v1);
    // the furniture: each unbroken run of a column stands upright where its foot meets the floor
    const Fh = furn ? new Float32Array(gw * gh) : null; let top = 0; if (furn) for (let j = 0; j < furn.length; j++) if (furn[j] > top) top = furn[j]; const cut = top > 1.5 ? 128 : 0.5;
    if (furn) for (let i = 0; i < gw; i++) for (let j = gh - 1; j >= 0; j--) { if (!(furn[j * gw + i] >= cut)) continue; let a = j; while (a > 0 && furn[(a - 1) * gw + i] >= cut) a--; const G = C.onLevel(K, hc, (i + 0.5) / gw, Math.min(1, (j + 1) / gh), 0), d = G ? Math.hypot(G[0], G[2]) : 0; for (let q = a; q <= j; q++) Fh[q * gw + i] = d; j = a; }
    const [mx, my] = cells(gw, gh, max), n = (mx + 1) * (my + 1), t = new Float32Array(n), kind = new Uint8Array(n), face = new Array(n), dir = new Float32Array(n * 3);
    for (let y = 0, k = 0; y <= my; y++) for (let x = 0; x <= mx; x++, k++) {
      const fx = x / mx, fy = y / my, d = rayW(fx, fy), h = hit(d); dir.set(d, k * 3); if (!h) continue; t[k] = h.t; kind[k] = glass(h) ? 3 : 1; face[k] = h;
      if (Fh) { const q = Fh[clamp(Math.floor(fy * gh), 0, gh - 1) * gw + clamp(Math.floor(fx * gw), 0, gw - 1)], g = Math.hypot(d[0], d[2]); if (q > 0 && g > 1e-9 && q / g < h.t * 0.999) { t[k] = q / g; kind[k] = 2; } }
    }
    return { K, hc, b, mx, my, t, kind, face, dir, hit, glass, rayW };
  }
  /** … as a mesh (its furniture apart: only that stands in the light's way when the room is open). N = the picture's normals (for the furniture) */
  function roomMesh(R, N, gw, gh) {
    const { mx, my, t, kind, face, dir, hc, K } = R, C = CAM(), n = t.length, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), out = [];
    for (let y = 0, k = 0; y <= my; y++) for (let x = 0; x <= mx; x++, k++) { pos.set([dir[k * 3] * t[k], hc + dir[k * 3 + 1] * t[k], -dir[k * 3 + 2] * t[k]], k * 3); uv[k * 2] = x / mx; uv[k * 2 + 1] = y / my; }
    for (const want of [1, 2]) {
      const idx = [], nor = new Float32Array(n * 3);
      for (let y = 0; y < my; y++) for (let x = 0; x < mx; x++) {
        const k = y * (mx + 1) + x, q = [k, k + 1, k + mx + 1, k + mx + 2]; if (q.some((i) => kind[i] !== want)) continue; const T = q.map((i) => t[i]), lo = Math.min(...T), hi = Math.max(...T);
        if (want === 2 && hi > lo * 1.12) continue; if (want === 1 && q.some((i) => face[i].face !== face[k].face)) continue;   // a corner of the room, a step from one piece to the next: the plain room behind shows there
        idx.push(k, k + mx + 1, k + 1, k + 1, k + mx + 1, k + mx + 2);
      }
      for (let k = 0; k < n; k++) {
        if (kind[k] !== want) continue; let w;
        if (want === 1) w = toT(face[k].n); else { const x = clamp(Math.floor(uv[k * 2] * gw), 0, gw - 1), y = clamp(Math.floor(uv[k * 2 + 1] * gh), 0, gh - 1), i = (y * gw + x) * 3, v = [N[i], N[i + 1], -N[i + 2]]; w = toT([dot(v, K.rt), dot(v, K.up), dot(v, K.fw)]); }
        const l = Math.hypot(...w) || 1; nor.set(w.map((v) => v / l), k * 3);
      }
      out.push({ pos, nor, uv, idx: Uint32Array.from(idx) });
    }
    return { room: out[0], furniture: out[1] };
  }
  const quadMesh = () => { const pos = [], nor = [], idx = []; return { quad(P, n) { const k = pos.length / 3; P.forEach((p) => { pos.push(...p); nor.push(...n); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }, done: () => ({ pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: null, idx: Uint32Array.from(idx) }) }; };
  /** the whole room, a centimetre outside what the picture shows of it, with its windows cut out */
  function hullMesh(bx, ops, gap) {
    const B = RB(), b = B.norm(bx), g = gap == null ? 0.01 : gap, Q = quadMesh(), glass = (ops || []).filter((q) => q.glass !== false);
    for (const face of ["floor", "ceiling", "back", "left", "right"]) {
      const n = toT(B.inward(b, face)), H = glass.filter((q) => q.face === face), cuts = (a, c) => [...new Set([0, 1, ...H.flatMap((q) => [q[a], q[c]])])].sort((x, y) => x - y), U = cuts("u0", "u1"), V = cuts("v0", "v1");
      for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < V.length; j++) { const u = (U[i] + U[i + 1]) / 2, v = (V[j] + V[j + 1]) / 2; if (H.some((q) => u > q.u0 && u < q.u1 && v > q.v0 && v < q.v1)) continue; Q.quad([[U[i], V[j]], [U[i + 1], V[j]], [U[i + 1], V[j + 1]], [U[i], V[j + 1]]].map(([p, q]) => { const c = (x, m) => (x <= 0 ? -g / m : x >= 1 ? 1 + g / m : x), [fu, fv] = face === "floor" || face === "ceiling" ? [b.L, b.W] : face === "back" ? [b.L, b.H] : [b.W, b.H]; return toT(B.onPoint(b, { face, u: c(p, fu), v: c(q, fv) }, -g)); }), n); }   // its sides a little longer too, so that they meet: no slit for the sun
    }
    const A = B.axes(b.turn), z = b.z0 - g; Q.quad([[b.x0 - g, -g], [b.x0 + b.L + g, -g], [b.x0 + b.L + g, b.H + g], [b.x0 - g, b.H + g]].map(([a, h]) => toT(B.world(b, a, z, h))), toT([A.n[0], 0, A.n[1]]));
    return Q.done();
  }
  /** pclightcam's / pcblockers' ground height grid as solid columns, never seen by the camera; back = how far behind the face the picture shows */
  function blockMesh(G, back, max) {
    if (!G || !G.grid) return null; const s = Math.max(1, Math.ceil(Math.max(G.nx, G.nz) / (max || 140))), nx = Math.ceil(G.nx / s), nz = Math.ceil(G.nz / s), h = new Float32Array(nx * nz), c = G.cell * s, Q = quadMesh(); let n = 0;
    for (let b = 0; b < G.nz; b++) for (let a = 0; a < G.nx; a++) { const v = G.grid[b * G.nx + a], i = Math.floor(b / s) * nx + Math.floor(a / s); if (v > h[i]) h[i] = v; }
    const H = (a, b) => (a < 0 || b < 0 || a >= nx || b >= nz ? 0 : h[b * nx + a]), P = (a, b, y) => { const x = G.x0 + a * c, z = G.z0 + b * c, l = Math.hypot(x, z) || 1, k = back || 0; return [x + x / l * k, y, -(z + z / l * k)]; };
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const v = H(a, b); if (!(v > 0)) continue; n++; Q.quad([P(a, b, v), P(a + 1, b, v), P(a + 1, b + 1, v), P(a, b + 1, v)], [0, 1, 0]);
      for (const [da, db, p, q] of [[-1, 0, [0, 0], [0, 1]], [1, 0, [1, 0], [1, 1]], [0, -1, [0, 0], [1, 0]], [0, 1, [0, 1], [1, 1]]]) { const w = H(a + da, b + db); if (w >= v) continue; Q.quad([P(a + p[0], b + p[1], w), P(a + q[0], b + q[1], w), P(a + q[0], b + q[1], v), P(a + p[0], b + p[1], v)], [da, 0, -db]); }
    }
    return n ? Q.done() : null;
  }
  /** pclightcam cone lights -> lamps in the room; soft 0..100 = 4 to 40 cm across */
  const roomLights = (L, soft) => L.map((q) => ({ P: toT(q.P), dir: toT(q.dir), half: Math.acos(clamp(q.cosOut, -1, 1)), k: q.I * 1.6, R: q.R, size: 0.02 + 0.18 * clamp(soft == null ? 20 : +soft, 0, 100) / 100, rgb: q.rgb }));

  /** what the tracer saw, as the light layer's map: the picture's own light (base) + the lamps'. T = light by point (RGBA), quick = the quick map (kept where there is nothing to
   *  light: the view out of a window); extra = what else falls on it */
  function mix(T, quick, base, n, extra) { const f = new Float32Array(n * 3); for (let j = 0; j < n; j++) { const a = T[j * 4 + 3], k = a > 0.02 ? clamp(a * 1.5, 0, 1) : 0; for (let c = 0; c < 3; c++) f[j * 3 + c] = clamp(Math.max(0, base + Math.max(0, T[j * 4 + c]) + (extra ? extra[j * 3 + c] : 0)) * k + quick[j * 3 + c] * (1 - k), 0, TOP); } return f; }

  /** where a shape ends (bad = 1: the steep side of a step, the rim of a mask) the light is taken from round about, from where the PICTURE has the same colour - so
   *  shadow and light end where the thing in the picture ends, not in the shape's own little steps. f is changed; -> how many points */
  function snap(f, src, w, h, bad, r) {
    const R = r || 5, o = Float32Array.from(f), nb = Uint8Array.from(bad); let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bad[y * w + x]) for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) nb[b * w + a] = 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const j = y * w + x; if (!nb[j]) continue;
      let W = 0, c0 = 0, c1 = 0, c2 = 0; for (let b = Math.max(0, y - R); b <= Math.min(h - 1, y + R); b++) for (let a = Math.max(0, x - R); a <= Math.min(w - 1, x + R); a++) { const q = b * w + a; if (nb[q]) continue; const d0 = src[q * 4] - src[j * 4], d1 = src[q * 4 + 1] - src[j * 4 + 1], d2 = src[q * 4 + 2] - src[j * 4 + 2], k = Math.exp(-(d0 * d0 + d1 * d1 + d2 * d2) / 900 - ((a - x) * (a - x) + (b - y) * (b - y)) / (R * R)) + 1e-9; W += k; c0 += o[q * 3] * k; c1 += o[q * 3 + 1] * k; c2 += o[q * 3 + 2] * k; }
      if (W > 1e-7) { f[j * 3] = c0 / W; f[j * 3 + 1] = c1 / W; f[j * 3 + 2] = c2 / W; n++; }
    }
    return n;
  }
  /** the steep places of a relief; the rim of a mask */
  const steep = (N, n, z) => { const b = new Uint8Array(n); for (let j = 0; j < n; j++) if (N[j * 3 + 2] < (z || 0.3)) b[j] = 1; return b; };
  function rim(M, w, h) { let top = 0; for (let j = 0; j < M.length; j++) if (M[j] > top) top = M[j]; const cut = top > 1.5 ? 128 : 0.5, on = (x, y) => M[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)] >= cut, b = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = on(x, y); if (on(x - 1, y) !== v || on(x + 1, y) !== v || on(x, y - 1) !== v || on(x, y + 1) !== v) b[y * w + x] = 1; } return b; }

  const pure = { QUALITY, raysOf, pack, unpack, albedoOf, calm, reliefMesh, cardMesh, reliefLights, envMap, roomPixels, roomMesh, hullMesh, blockMesh, roomLights, mix, snap, steep, rim, cells };
  if (isNode) { module.exports = pure; return; }

  /* ================ the page */
  const X = () => root.H3RayTrace; let studio = null, idle = 0, running = null, body = null; const wait = new Map(), jobs = new WeakMap(), maps = new WeakMap();   // body = the shape last traced: another lamp in the same picture does not sort it again
  function release() { root.clearTimeout(idle); idle = root.setTimeout(() => { if (!running && studio) { studio.free(); studio = null; } if (!running && body) { body.free(); body = null; } }, 60000); }
  function geo(T, m) { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(m.pos, 3)); g.setAttribute("normal", new T.BufferAttribute(m.nor, 3)); g.setAttribute("uv", new T.BufferAttribute(m.uv || new Float32Array(m.pos.length / 3 * 2), 2)); g.setIndex(new T.BufferAttribute(m.idx, 1)); return g; }
  /** the job's shape: {things, cam, mats, tris, hidden, r, free}; J.shape names it (the same name = the same shape) */
  function shapeOf(T, J) {
    if (body && J.shape && body.key === J.shape) return body; if (body) body.free(); const things = new T.Group(), mats = [], bin = [], hidden = []; let tris = 0;
    const tex = new T.DataTexture(J.albedo, J.gw, J.gh, T.RGBAFormat); tex.colorSpace = T.SRGBColorSpace; tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true; bin.push(tex);
    const mat = (o) => { const m = new T.MeshPhysicalMaterial(Object.assign({ roughness: 1, metalness: 0, specularIntensity: 0, side: T.DoubleSide }, o)); mats.push(m); bin.push(m); return m; };
    const add = (m, q, o) => { if (!m || !m.idx.length) return null; const g = geo(T, m), x = new T.Mesh(g, q); bin.push(g); if (o && o.unseen) { q.matte = true; q.opacity = -1; hidden.push(x); } if (o && o.lets) q.castShadow = false; things.add(x); tris += m.idx.length / 3; return x; };
    const lin = (c, r, g, b) => c.setRGB(r, g, b, T.LinearSRGBColorSpace);
    let cam, radius = 1;
    if (J.kind === "room") {
      const R = roomPixels(J.cam, J.box, J.W, J.H, J.gw, J.gh, J.furn, J.ops), M = roomMesh(R, J.N, J.gw, J.gh); add(M.room, mat({ map: tex }), { lets: J.open }); add(M.furniture, mat({ map: tex }));
      const g = J.grey || [0.55, 0.53, 0.5]; const hull = mat({}); lin(hull.color, ...g); add(hullMesh(J.box, J.ops), hull, { lets: J.open }); if (J.block) add(blockMesh(J.block, 0.1), mat({ color: 0x8a8580 }), { unseen: true });
      cam = new T.PerspectiveCamera(2 * Math.atan(R.K.t * R.K.A) * 180 / PI, J.W / J.H, 0.02, 1000); cam.position.set(0, R.hc, 0); const f = CAM().toWorld(R.K, [0, 0, 1], R.hc); cam.lookAt(...toT(f)); radius = Math.hypot(R.b.L, R.b.W, R.b.H) / 2;
    } else {
      const S = relief(J.gw, J.gh); add(reliefMesh(J.D, J.N, J.gw, J.gh, J.zs), mat({ map: tex })); if (J.card) add(cardMesh(J.card.D, J.N, J.card.alpha, J.gw, J.gh, J.zs), mat({ map: tex }));
      cam = new T.OrthographicCamera(-S.hx, S.hx, S.hy, -S.hy, 0.1, 20); cam.position.set(0, 0, 10); cam.lookAt(0, 0, 0); radius = 0.5;
    }
    return (body = { key: J.shape, things, cam, mats, tris, hidden, r: radius, free: () => bin.forEach((q) => q.dispose()) });
  }
  /** … and its light, new for every job: {scene, cam, mats, tris, hidden, r, free} */
  function build(T, J) {
    const S = shapeOf(T, J), sc = new T.Scene(), bin = [], lin = (c, r, g, b) => c.setRGB(r, g, b, T.LinearSRGBColorSpace); sc.add(S.things);
    const lamp = (q) => {
      const c = Math.max(1e-6, ...q.rgb);
      if (q.dir) { const s = new root.H3THREERT.PhysicalSpotLight(0xffffff, PI * q.k * c, 0, Math.min(q.half, 88 * PI / 180), 0.3, -q.R); lin(s.color, ...q.rgb.map((v) => v / c)); s.radius = q.size; s.position.set(...q.P); s.target.position.set(...q.P.map((v, i) => v + q.dir[i])); if (Math.abs(q.dir[1]) > 0.99) s.up.set(0, 0, 1); sc.add(s, s.target); return; }
      const n = q.size > 0.006 ? 20 : 1; for (let i = 0; i < n; i++) { const p = new T.PointLight(0xffffff, PI * q.k * c / n, 0, -q.R), y = n > 1 ? 1 - 2 * (i + 0.5) / n : 0, h = Math.sqrt(1 - y * y), a = i * 2.399963; lin(p.color, ...q.rgb.map((v) => v / c)); p.position.set(q.P[0] + (n > 1 ? Math.cos(a) * h * q.size : 0), q.P[1] + (n > 1 ? y * q.size : 0), q.P[2] + (n > 1 ? Math.sin(a) * h * q.size : 0)); sc.add(p); }   // a ball of light: soft shadows on every side
    };
    J.lights.forEach(lamp);
    if (J.sun) { const d = J.sun.dir, n = 16, half = (0.3 + 0.055 * clamp(J.sun.soft == null ? 15 : +J.sun.soft, 0, 100)) * PI / 180, u = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]], lu = Math.hypot(...u) || 1, U = u.map((v) => v / lu), V = [d[1] * U[2] - d[2] * U[1], d[2] * U[0] - d[0] * U[2], d[0] * U[1] - d[1] * U[0]], c = Math.max(1e-6, ...J.sun.rgb); for (let i = 0; i < n; i++) { const r = Math.sqrt((i + 0.5) / n) * Math.tan(half), a = i * 2.399963, s = new T.DirectionalLight(0xffffff, PI * J.sun.I * c / n); lin(s.color, ...J.sun.rgb.map((v) => v / c)); s.position.set(...d.map((v, k) => (v + (U[k] * Math.cos(a) + V[k] * Math.sin(a)) * r) * 100)); sc.add(s, s.target); } }
    for (const w of J.windows || []) { const c = Math.max(1e-6, ...w.rgb), l = new root.H3THREERT.ShapedAreaLight(0xffffff, w.I * c, w.w, w.h); lin(l.color, ...w.rgb.map((v) => v / c)); l.position.set(...w.P); l.lookAt(w.P[0] + w.n[0], w.P[1] + w.n[1], w.P[2] + w.n[2]); sc.add(l); }
    if (J.env) { const w = 256, h = 128, e = new T.DataTexture(envMap(w, h, X().dirOf, J.env), w, h, T.RGBAFormat, T.FloatType); e.mapping = T.EquirectangularReflectionMapping; e.minFilter = e.magFilter = T.LinearFilter; e.wrapS = T.RepeatWrapping; e.needsUpdate = true; sc.environment = e; bin.push(e); }
    sc.updateMatrixWorld(true); return Object.assign({}, S, { scene: sc, free: () => { sc.remove(S.things); bin.forEach((q) => q.dispose()); } });
  }
  /** follow the light for one job -> the map f (Float32, gw x gh x 3), or null when stopped */
  async function traceMap(J, o) {
    const T = await X().load(), stopped = (o && o.stopped) || (() => false); root.clearTimeout(idle); if (studio && studio.lost.on) { studio.free(); studio = null; } if (!studio) { studio = X().studio(T); if (body) { body.free(); body = null; } } const B = build(T, J); let G = null;
    try {
      const r = await X().trace({ studio, scene: B.scene, camera: B.cam, w: J.gw, h: J.gh, samples: (o && o.samples) || 96, background: null, mats: B.mats, tris: B.tris, bounces: 5, stopped, onProgress: o && o.onProgress }); if (stopped() || !r.samples) return null;
      B.hidden.forEach((x) => { x.visible = false; }); G = X().guides(studio, B.scene, B.cam, J.gw, J.gh); const E = X().denoise(studio, r.data, J.gw, J.gh, G, { r: B.r, k: Math.min(1.6, 9 / Math.sqrt(r.samples) + 0.35), light: true, steps: [1, 2, 4, 8] });
      const f = mix(E, J.quick, J.base, J.gw * J.gh, J.extra), n = J.gw * J.gh; if (J.src) snap(f, J.src, J.gw, J.gh, J.kind === "relief" ? steep(J.N, n) : J.furn ? rim(J.furn, J.gw, J.gh) : new Uint8Array(n)); return { f, samples: r.samples, ms: r.ms, raw: E };
    } finally { B.hidden.forEach((x) => { x.visible = true; }); if (G) G.dispose(); B.free(); release(); }
  }

  /** the last few maps traced: ↷, or a lamp put back, has its light again at once */
  const recent = new Map(), keep = (Q) => { recent.delete(Q.key); recent.set(Q.key, Q); if (recent.size > 8) recent.delete(recent.keys().next().value); return Q; };
  /** the map kept in a layer, if it is the one for this key */
  function mapOf(P, key, gw, gh) { let Q = P && P.rt; if (P && (!Q || Q.key !== key) && recent.has(key)) Q = P.rt = recent.get(key); if (!Q || Q.key !== key || Q.w !== gw || Q.h !== gh || !Q.b64) return null; let F = maps.get(Q); if (!F) maps.set(Q, (F = unpack(Q.b64))); return F.length === gw * gh * 3 ? F : null; }
  /** a layer wants its light traced: after a short rest (you may still be changing it), one at a time; job() is made when its turn comes, done({key, w, h, b64, n}) gets it */
  function ask(L, key, job, done, o) {
    const now = jobs.get(L); if (now && now.key === key) return false; if (now) { now.off = true; root.clearTimeout(now.timer); }
    const q = { L, key, job, done, o: o || {}, off: false, p: 0 }; jobs.set(L, q); q.timer = root.setTimeout(() => { wait.set(L, q); pump(); }, q.o.rest == null ? 700 : q.o.rest); say(q, "waiting"); return true;
  }
  const say = (q, what, p) => { q.p = p || 0; q.what = what; if (q.o.onState) q.o.onState(what, p || 0); };
  async function pump() {
    if (running) return; const q = wait.values().next().value; if (!q) return; wait.delete(q.L); if (q.off) return pump(); running = q;
    try {
      say(q, "tracing", 0); const J = q.job(), t = performance.now(), r = await traceMap(J, { samples: raysOf(q.o.rays), stopped: () => q.off, onProgress: (p) => { if (!q.off) say(q, "tracing", p); } });
      if (!q.off && r) { jobs.delete(q.L); say(q, "done", 1); q.done(keep({ key: q.key, w: J.gw, h: J.gh, n: r.samples, s: Math.round((performance.now() - t) / 100) / 10, b64: pack(r.f) })); }
    } catch (e) { if (!q.off) { q.failed = true; q.what = "failed"; if (q.o.onState) q.o.onState("failed", 0, String((e && e.message) || e)); } } finally { running = null; pump(); }   // a failed one stays in `jobs`: not asked again until something changes
  }
  function stop(L) { const q = jobs.get(L); if (q) { q.off = true; root.clearTimeout(q.timer); jobs.delete(L); } }
  const busy = (L) => { const q = jobs.get(L); return q && !q.off ? { what: q.what, p: q.p } : null; };
  root.PCLightRT = Object.assign({}, pure, { ask, stop, busy, mapOf, forget: () => recent.clear(), traceMap, build });
})(typeof window !== "undefined" ? window : globalThis);
