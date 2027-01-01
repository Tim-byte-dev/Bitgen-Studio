/* bitGen Studio — ext/pushpulldock/ppstresscalc.js (3.583.0): THE SKETCHER'S STRESS TEST, the sums (window.PPStressCalc / require() / its own worker; no page needed).
 * Tim (31 Dec, verbatim): "great - can you do the wind tunnel and stress tests in bitgen and film it?"
 *   MATS                 what it is made of: stiffness E (GPa), what it stands (MPa), kg a cubic metre - published, for a guide
 *   build(solids, o)     the model as small cubes: solid all through, or hollow: a skin so many mm thick with frames across it. What touches nothing that holds is left out
 *   run(B, o)            the push on it, what holds it, its own weight times g -> how far every place moves (conjugate gradients), the stress in every cube
 *   at(R, x, y, z)       how far a place moves (metres) and the share of what the material stands there
 * Ours, the textbook way: finite elements, cubes with 8 corners, linear. A skin thinner than its cube counts as a softer cube of the same stiffness, and its stress
 * is that of the real thickness. A thin skin that is pressed
 * together is also held against the stress at which a flat piece of it between two stiffeners would fold (the known 3.6 E (t / b)² of a long plate held at its edges). NOT in it: joints, holes smaller than a cube, wear, shocks. A guide - never the proof for anything that carries a person. */
(function (root) {
  "use strict";
  const WC = () => (typeof module !== "undefined" && module.exports ? require("./ppwindcalc.js") : root.PPWindCalc), G = 9.81;
  const MATS = [
    { k: "carbon", t: "Carbon fibre, laid all ways", E: 55, nu: 0.3, s: 400, rho: 1580 }, { k: "al6061", t: "Aluminium 6061-T6", E: 68.9, nu: 0.33, s: 276, rho: 2700 }, { k: "al7075", t: "Aluminium 7075-T6", E: 71.7, nu: 0.33, s: 503, rho: 2810 },
    { k: "steel", t: "Steel, structural", E: 200, nu: 0.29, s: 250, rho: 7850 }, { k: "steel4130", t: "Steel 4130, heat treated", E: 205, nu: 0.29, s: 670, rho: 7850 }, { k: "ti64", t: "Titanium 6Al-4V", E: 114, nu: 0.34, s: 830, rho: 4430 },
    { k: "glass", t: "Glass fibre", E: 18, nu: 0.28, s: 180, rho: 1850 }, { k: "pine", t: "Pine, along the grain", E: 10, nu: 0.35, s: 30, rho: 500 }, { k: "pla", t: "PLA, 3D printed", E: 2.6, nu: 0.35, s: 35, rho: 1240 }, { k: "petg", t: "PETG, 3D printed", E: 1.8, nu: 0.38, s: 32, rho: 1270 }, { k: "abs", t: "ABS, 3D printed", E: 1.9, nu: 0.37, s: 28, rho: 1040 }];
  const mat = (k) => MATS.find((m) => m.k === k) || MATS[1];

  /** 3.601.0: A CLOSED SKIN. A slanted wall one cube thick is a staircase whose steps touch at their edges only - it folded like a row of hinges (a bicycle's tubes did). So the
      cubes behind those edges belong to the skin too, and share its material: as much as the real wall has (the cubes' sides counted, less what a slant shows too many of) */
  function closed(V, f, N, S, t) {
    const [nx, ny, nz] = N, at = (x, y, z) => (V[x + S[1] * y + S[2] * z] ? 1 : 0), shell = new Uint8Array(V.length), side = [-1, 1, -S[1], S[1], -S[2], S[2]];
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = x + S[1] * y + S[2] * z; if (!V[i]) continue; let air = 0; for (let c = -1; c <= 1 && !air; c++) for (let b = -1; b <= 1 && !air; b++) for (let a = -1; a <= 1; a++) if (!V[i + a + S[1] * b + S[2] * c]) { air = 1; break; } shell[i] = air; }
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const i = x + S[1] * y + S[2] * z; if (!V[i]) continue; let out = 0; for (const s of side) if (!V[i + s]) out++; if (!out) continue;
      let gx = 0, gy = 0, gz = 0; for (let c = -2; c <= 2; c++) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = x + a, Y = y + b, Z = z + c; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz || !at(X, Y, Z)) continue; gx -= a; gy -= b; gz -= c; }
      const l = Math.hypot(gx, gy, gz), thin = l < 12 ? 1 : (Math.abs(gx) + Math.abs(gy) + Math.abs(gz)) / l, L = [i]; for (const s of side) if (shell[i + s]) L.push(i + s); const v = out * t / thin / L.length; for (const k of L) f[k] += v;
    }
    for (let i = 0; i < f.length; i++) if (f[i] > 1) f[i] = 1;
  }
  /** o = {n: cubes along the longest side, skin: mm (0 = solid), frame: mm, bay: m between the frames} */
  function build(solids, o) {
    const C = WC(), [lo, hi] = C.bounds(solids), L = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), n = Math.max(8, Math.min(320, Math.round(o.n || 80))), h = L / n, N = [0, 1, 2].map((k) => Math.max(1, Math.round((hi[k] - lo[k]) / h)) + 2), box = { o: [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2 - N[k] * h / 2), h, n: N }, V = C.voxels(solids, box), S = [1, N[0], N[0] * N[1]], f = new Float32Array(V.length), skin = (+o.skin || 0) / 1000, fr = (+o.frame || 0) / 1000, bay = +o.bay || 0;
    if (!skin) for (let i = 0; i < V.length; i++) f[i] = V[i] ? 1 : 0; else closed(V, f, N, S, skin / h);
    if (skin && fr && bay) for (let z = 1; z < N[2] - 1; z++) for (let y = 1; y < N[1] - 1; y++) for (let x = 1; x < N[0] - 1; x++) { const i = x + S[1] * y + S[2] * z; if (V[i] && Math.floor((box.o[0] + x * h - lo[0]) / bay) !== Math.floor((box.o[0] + (x + 1) * h - lo[0]) / bay)) f[i] = Math.min(1, f[i] + fr / h); }
    return { box, V, f, N, S, h, lo, hi, skin, gap: skin ? Math.min(bay || Infinity, +o.stiff || Infinity) : 0 };
  }
  /** the cubes a surface runs through (a single face is no body: nothing is inside it) */
  function touch(B, solids, V) { const o = B.box.o, h = B.h, [nx, ny, nz] = B.N; for (const P of solids) for (let i = 0; i < P.length; i += 9) { const a = [P[i], P[i + 1], P[i + 2]], u = [P[i + 3] - a[0], P[i + 4] - a[1], P[i + 5] - a[2]], v = [P[i + 6] - a[0], P[i + 7] - a[1], P[i + 8] - a[2]], n = Math.max(1, Math.min(400, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])) / h * 1.6))); for (let p = 0; p <= n; p++) for (let q = 0; q <= n - p; q++) { const s = p / n, t = q / n, x = Math.floor((a[0] + s * u[0] + t * v[0] - o[0]) / h), y = Math.floor((a[1] + s * u[1] + t * v[1] - o[1]) / h), z = Math.floor((a[2] + s * u[2] + t * v[2] - o[2]) / h); if (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz) V[x + nx * (y + ny * z)] = 1; } } }
  /** the cubes at a part: those it is in or beside; none = the nearest ones */
  function near(B, solids) {
    const V = WC().voxels(solids, B.box), [nx, ny, nz] = B.N; touch(B, solids, V);
    for (let R = 0; R <= 2; R++) { const L = []; for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = x + nx * (y + ny * z); if (!B.f[i]) continue; let hit = V[i]; for (let c = -R; c <= R && !hit; c++) for (let b = -R; b <= R && !hit; b++) for (let a = -R; a <= R && !hit; a++) { const X = x + a, Y = y + b, Z = z + c; if (X >= 0 && Y >= 0 && Z >= 0 && X < nx && Y < ny && Z < nz) hit = V[X + nx * (Y + ny * Z)]; } if (hit) L.push(i); } if (L.length) return L; }
    const [lo, hi] = WC().bounds(solids), m = [0, 1, 2].map((k) => ((lo[k] + hi[k]) / 2 - B.box.o[k]) / B.h - 0.5), D = []; for (let i = 0; i < B.f.length; i++) if (B.f[i]) { const x = i % nx, q = (i - x) / nx, y = q % ny, z = (q - y) / ny; D.push([Math.hypot(x - m[0], y - m[1], z - m[2]), i]); } D.sort((a, b) => a[0] - b[0]); return D.slice(0, 40).map((d) => d[1]);
  }
  /** the stiffness of one cube, side 1, E = 1 */
  function cube(nu) {
    const c = 1 / ((1 + nu) * (1 - 2 * nu)), a = c * (1 - nu), b = c * nu, g = 1 / (2 * (1 + nu)), D = [[a, b, b], [b, a, b], [b, b, a]], K = new Float64Array(576), q = 0.5 - 0.5 / Math.sqrt(3), P = [q, 1 - q], X = [0, 1, 0, 1, 0, 1, 0, 1], Y = [0, 0, 1, 1, 0, 0, 1, 1], Z = [0, 0, 0, 0, 1, 1, 1, 1], dN = (x, y, z) => X.map((_, i) => { const fx = X[i] ? x : 1 - x, fy = Y[i] ? y : 1 - y, fz = Z[i] ? z : 1 - z; return [(X[i] ? 1 : -1) * fy * fz, (Y[i] ? 1 : -1) * fx * fz, (Z[i] ? 1 : -1) * fx * fy]; });
    for (const x of P) for (const y of P) for (const z of P) { const N = dN(x, y, z); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) { let s = D[u][v] * N[i][u] * N[j][v]; if (u === v) for (let w = 0; w < 3; w++) { if (w !== u) s += g * N[i][w] * N[j][w]; } else s += g * N[i][v] * N[j][u]; K[(i * 3 + u) * 24 + j * 3 + v] += s / 8; } }
    return { K, mid: dN(0.5, 0.5, 0.5), a, b, g };
  }
  /** 3.601.0: WHOLE BLOCKS MOVE TOO. Cube by cube a push creeps along: a bicycle's tubes are two hundred cubes long and one thin, and 6000 rounds were not enough. The thing is
      cut into some 200 connected blocks; how they shift and turn against each other as stiff pieces is a small sum, worked out exactly in every round beside the fine one
      (the textbook's coarse correction). The answer is the same one, a great deal sooner. -> (r, z) adds the blocks' part of the answer to z, or null */
  function blocks(B, el, con, nn, node, mx, my, K, sc, fix) {
    const [nx, ny, nz] = B.N, most = 230, pos = new Int32Array(nn * 3); for (let j = 0; j < node.length; j++) if (node[j] >= 0) { const x = j % mx, q = (j - x) / mx, y = q % my, n = node[j] * 3; pos[n] = x; pos[n + 1] = y; pos[n + 2] = (q - y) / my; }
    if (nn < 1500) return null; let b = Math.max(3, Math.floor(Math.max(nx, ny, nz) / 40)), own = null, cnt = 0;
    for (; b < 200; b = Math.ceil(b * 1.25)) {                       // connected pieces inside a grid of blocks; too many: bigger blocks
      const key = (n) => Math.floor(pos[n * 3] / b) + 1024 * (Math.floor(pos[n * 3 + 1] / b) + 1024 * Math.floor(pos[n * 3 + 2] / b)), par = new Int32Array(nn).map((_, i) => i), top = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, kk = new Float64Array(nn); for (let n = 0; n < nn; n++) kk[n] = key(n);
      for (let c = 0; c < con.length; c += 8) for (let q = 1; q < 8; q++) for (let m = 0; m < q; m++) { const i = con[c + q] / 3, j = con[c + m] / 3; if (kk[i] === kk[j]) { const u = top(i), v = top(j); if (u !== v) par[u] = v; } }
      const id = new Map(); own = new Int32Array(nn); for (let n = 0; n < nn; n++) { const t = top(n); let k = id.get(t); if (k === undefined) id.set(t, k = id.size); own[n] = k; } cnt = id.size; if (cnt <= most) break;
    }
    if (cnt < 4 || cnt > most) return null; const m = cnt * 6, mid = new Float64Array(cnt * 3), num = new Float64Array(cnt); for (let n = 0; n < nn; n++) { const g = own[n]; num[g]++; for (let k = 0; k < 3; k++) mid[g * 3 + k] += pos[n * 3 + k]; } for (let g = 0; g < cnt; g++) for (let k = 0; k < 3; k++) mid[g * 3 + k] /= num[g];
    const sz = b / 2, arm = new Float64Array(nn * 3); for (let n = 0; n < nn; n++) for (let k = 0; k < 3; k++) arm[n * 3 + k] = (pos[n * 3 + k] - mid[own[n] * 3 + k]) / sz;
    const Zn = (n) => { const x = arm[n * 3], y = arm[n * 3 + 1], w = arm[n * 3 + 2], f0 = fix[n * 3] ? 0 : 1; return [[f0, 0, 0, 0, w * f0, -y * f0], [0, f0, 0, -w * f0, 0, x * f0], [0, 0, f0, y * f0, -x * f0, 0]]; };
    const A = new Float64Array(m * m), KZ = new Float64Array(24 * 48);
    for (let e = 0, c = 0; c < con.length; e++, c += 8) {
      const g0 = own[con[c] / 3]; let plain = true; for (let q = 0; q < 8 && plain; q++) { const n = con[c + q] / 3; if (own[n] !== g0 || fix[n * 3]) plain = false; } if (plain) continue;   // a cube wholly in one block: a stiff move does not strain it
      const Z = []; for (let q = 0; q < 8; q++) Z.push(Zn(con[c + q] / 3)); KZ.fill(0);
      for (let i = 0; i < 24; i++) for (let q = 0; q < 8; q++) for (let v = 0; v < 3; v++) { const kv = K[i * 24 + q * 3 + v] * sc[e]; for (let w = 0; w < 6; w++) KZ[i * 48 + q * 6 + w] += kv * Z[q][v][w]; }
      for (let p = 0; p < 8; p++) { const gp = own[con[c + p] / 3] * 6; for (let q = 0; q < 8; q++) { const gq = own[con[c + q] / 3] * 6; for (let u = 0; u < 6; u++) for (let w = 0; w < 6; w++) { let s = 0; for (let v = 0; v < 3; v++) s += Z[p][v][u] * KZ[(p * 3 + v) * 48 + q * 6 + w]; A[(gp + u) * m + gq + w] += s; } } }
    }
    let big = 0; for (let i = 0; i < m; i++) big = Math.max(big, A[i * m + i]); for (let i = 0; i < m; i++) A[i * m + i] += big * 1e-9;
    for (let j = 0; j < m; j++) { for (let k = 0; k < j; k++) { const a = A[j * m + k]; if (a) for (let i = j; i < m; i++) A[i * m + j] -= A[i * m + k] * a; } const d = A[j * m + j]; if (!(d > 0)) return null; const s = Math.sqrt(d); for (let i = j; i < m; i++) A[i * m + j] /= s; }   // Cholesky
    const y = new Float64Array(m);
    return (r, z) => {
      y.fill(0); for (let n = 0, i = 0; n < nn; n++, i += 3) { if (fix[i]) continue; const g = own[n] * 6, a = r[i], c = r[i + 1], e = r[i + 2], X = arm[i], Y = arm[i + 1], W = arm[i + 2]; y[g] += a; y[g + 1] += c; y[g + 2] += e; y[g + 3] += Y * e - W * c; y[g + 4] += W * a - X * e; y[g + 5] += X * c - Y * a; }
      for (let i = 0; i < m; i++) { let s = y[i]; for (let k = 0, q = i * m; k < i; k++) s -= A[q + k] * y[k]; y[i] = s / A[i * m + i]; } for (let i = m - 1; i >= 0; i--) { const s = y[i] / A[i * m + i]; y[i] = s; for (let k = 0, q = i * m; k < i; k++) y[k] -= A[q + k] * s; }
      for (let n = 0, i = 0; n < nn; n++, i += 3) { if (fix[i]) continue; const g = own[n] * 6, X = arm[i], Y = arm[i + 1], W = arm[i + 2]; z[i] += y[g] + W * y[g + 4] - Y * y[g + 5]; z[i + 1] += y[g + 1] - W * y[g + 3] + X * y[g + 5]; z[i + 2] += y[g + 2] + Y * y[g + 3] - X * y[g + 4]; }
    };
  }
  /** o = {mat, hold: [cubes], push: [{at: [cubes], F: [x, y, z] newtons}], own: g its own weight counts, down: [0,0,-1], each(k)} */
  function* solve(B, o) {
    const M = typeof o.mat === "object" ? o.mat : mat(o.mat), [nx, ny, nz] = B.N, E = M.E * 1e9, h = B.h, S = B.S, f = B.f, T = cube(M.nu);
    // what hangs on what holds it
    const seen = new Uint8Array(f.length), st = []; for (const i of o.hold) if (f[i] && !seen[i]) { seen[i] = 1; st.push(i); } while (st.length) { const i = st.pop(); for (let k = 0; k < 3; k++) for (const j of [i - S[k], i + S[k]]) if (f[j] && !seen[j]) { seen[j] = 1; st.push(j); } } let lost = 0; const el = []; for (let i = 0; i < f.length; i++) if (f[i]) { if (seen[i]) el.push(i); else lost++; } if (!el.length) throw new Error("nothing holds it");
    const mx = nx + 1, my = ny + 1, node = new Int32Array(mx * my * (nz + 1)).fill(-1), off = [0, 1, mx, mx + 1, mx * my, mx * my + 1, mx * my + mx, mx * my + mx + 1], corner = (i) => { const x = i % nx, r = (i - x) / nx, y = r % ny; return x + mx * (y + my * ((r - y) / ny)); }; let nn = 0; const con = new Int32Array(el.length * 8), sc = new Float64Array(el.length);
    el.forEach((i, e) => { const c = corner(i); sc[e] = f[i] * E * h; for (let q = 0; q < 8; q++) { const j = c + off[q]; if (node[j] < 0) node[j] = nn++; con[e * 8 + q] = node[j] * 3; } });
    const nd = nn * 3, fix = new Uint8Array(nd), F = new Float64Array(nd), d = new Float64Array(nd), used = new Set(el); for (const i of o.hold) if (used.has(i)) { const c = corner(i); for (let q = 0; q < 8; q++) { const j = node[c + off[q]] * 3; fix[j] = fix[j + 1] = fix[j + 2] = 1; } }
    const put = (i, v) => { const c = corner(i); for (let q = 0; q < 8; q++) { const j = node[c + off[q]] * 3; F[j] += v[0] / 8; F[j + 1] += v[1] / 8; F[j + 2] += v[2] / 8; } }; for (const p of o.push || []) { const L = p.at.filter((i) => used.has(i)); L.forEach((i) => put(i, p.F.map((v) => v / L.length))); }
    let mass = 0; const dn = o.down || [0, 0, -1]; for (const i of el) { const m = f[i] * h * h * h * M.rho; mass += m; if (o.own) put(i, dn.map((v) => v * m * G * o.own)); }
    const K = T.K, diag = new Float64Array(24).map((_, i) => K[i * 25]), ne = el.length; for (let e = 0; e < ne; e++) for (let q = 0; q < 8; q++) for (let k = 0; k < 3; k++) d[con[e * 8 + q] + k] += sc[e] * diag[q * 3 + k]; for (let i = 0; i < nd; i++) if (fix[i]) { F[i] = 0; d[i] = 1; }
    const u = new Float64Array(nd), r = Float64Array.from(F), z = new Float64Array(nd), p = new Float64Array(nd), Ap = new Float64Array(nd), a = new Float64Array(24); let rz = 0, r0 = 0; for (let i = 0; i < nd; i++) { z[i] = r[i] / d[i]; r0 += r[i] * r[i]; } if (!r0) throw new Error("nothing pushes on it"); const BL = blocks(B, el, con, nn, node, mx, my, K, sc, fix); if (BL) BL(r, z); for (let i = 0; i < nd; i++) { p[i] = z[i]; rz += r[i] * z[i]; }
    const max = o.max || 6000, tol = o.tol || 1e-4; let it = 0, err = 1; for (; it < max && err > tol; it++) {
      Ap.fill(0); for (let e = 0, c = 0; e < ne; e++, c += 8) { for (let q = 0; q < 8; q++) { const j = con[c + q]; a[q * 3] = p[j]; a[q * 3 + 1] = p[j + 1]; a[q * 3 + 2] = p[j + 2]; } const s = sc[e]; for (let q = 0, w = 0; q < 8; q++) { const j = con[c + q]; for (let k = 0; k < 3; k++, w += 24) { let v = 0; for (let m = 0; m < 24; m += 4) v += K[w + m] * a[m] + K[w + m + 1] * a[m + 1] + K[w + m + 2] * a[m + 2] + K[w + m + 3] * a[m + 3]; Ap[j + k] += s * v; } } }
      let pa = 0; for (let i = 0; i < nd; i++) { if (fix[i]) Ap[i] = 0; pa += p[i] * Ap[i]; } const al = rz / pa; let rr = 0, rn = 0; for (let i = 0; i < nd; i++) { u[i] += al * p[i]; r[i] -= al * Ap[i]; rr += r[i] * r[i]; z[i] = r[i] / d[i]; } if (BL) BL(r, z); for (let i = 0; i < nd; i++) rn += r[i] * z[i]; const be = rn / rz; rz = rn; for (let i = 0; i < nd; i++) p[i] = z[i] + be * p[i]; err = Math.sqrt(rr / r0); if (it % 15 === 0) yield { it, err, k: Math.min(1, Math.log(err) / Math.log(tol)) };
    }
    // the stress in the middle of every cube, of the real thickness
    const fold = B.gap && Number.isFinite(B.gap) ? 3.6 * M.E * 1000 * (B.skin / B.gap) ** 2 : 0, folds = new Uint8Array(f.length), share = new Float32Array(f.length), U = new Float32Array(node.length * 3), vm = new Float32Array(f.length); for (let j = 0; j < node.length; j++) if (node[j] >= 0) for (let k = 0; k < 3; k++) U[j * 3 + k] = u[node[j] * 3 + k]; let big = 0; for (let i = 0; i < nd; i += 3) big = Math.max(big, Math.hypot(u[i], u[i + 1], u[i + 2]));
    el.forEach((i, e) => { const g = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let q = 0; q < 8; q++) { const j = con[e * 8 + q]; for (let k = 0; k < 3; k++) for (let m = 0; m < 3; m++) g[k * 3 + m] += T.mid[q][m] * u[j + k] / h; } const x = T.a * g[0] + T.b * (g[4] + g[8]), y = T.a * g[4] + T.b * (g[0] + g[8]), w = T.a * g[8] + T.b * (g[0] + g[4]), xy = T.g * (g[1] + g[3]), xz = T.g * (g[2] + g[6]), yz = T.g * (g[5] + g[7]); vm[i] = E * Math.sqrt(0.5 * ((x - y) ** 2 + (y - w) ** 2 + (w - x) ** 2) + 3 * (xy * xy + xz * xz + yz * yz)) / 1e6; share[i] = vm[i] / M.s; if (fold) { const low = least(x, y, w, xy, xz, yz) * E / 1e6, k = -low / fold; if (k > share[i]) { share[i] = k; folds[i] = 1; } } });
    // the worst place - not right where it is held or pushed: there the cubes make a sharp corner that the real part has not
    const by = new Uint8Array(f.length), mark = (L) => L.forEach((i) => { const x = i % nx, q = (i - x) / nx, y = q % ny, Z = (q - y) / ny; for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let k = -1; k <= 1; k++) { const X = x + k, Y = y + b, W = Z + c; if (X >= 0 && Y >= 0 && W >= 0 && X < nx && Y < ny && W < nz) by[X + nx * (Y + ny * W)] = 1; } }); mark(o.hold); (o.push || []).forEach((q) => mark(q.at));
    const list = el.filter((i) => !by[i]).sort((x, y) => share[y] - share[x]), top = list.length ? list : el.slice().sort((x, y) => share[y] - share[x]), k = Math.min(top.length - 1, Math.floor(top.length * 0.0005)), w = top[k], X = w % nx, q = (w - X) / nx, Y = q % ny;
    return { N: B.N, S, box: B.box, h, f, share, vm, U, node, mx, my, mat: M, worst: share[w], mpa: vm[w], folds: !!folds[w], fold, at: [B.box.o[0] + (X + 0.5) * h, B.box.o[1] + (Y + 0.5) * h, B.box.o[2] + ((q - Y) / ny + 0.5) * h], moves: big, mass, cubes: ne, lost, it, err, ok: err <= tol * 1.01 };
  }
  /** the strongest pressing-together in a stress (its smallest main value) */
  function least(x, y, z, a, b, c) { const m = (x + y + z) / 3, X = x - m, Y = y - m, Z = z - m, j = Math.sqrt((X * X + Y * Y + Z * Z + 2 * (a * a + b * b + c * c)) / 6); if (j < 1e-30) return m; const d = (X * (Y * Z - c * c) - a * (a * Z - c * b) + b * (a * c - Y * b)) / (2 * j * j * j), t = Math.acos(Math.max(-1, Math.min(1, d))) / 3; return m + 2 * j * Math.cos(t + 2 * Math.PI / 3); }
  function run(B, o) { const g = solve(B, o); for (;;) { const s = g.next(); if (s.done) return s.value; if (o.each) o.each(s.value); } }
  /** [moves x, y, z (metres), share] at a place: of the cube it is in, or the nearest one a step or two away */
  function at(R, x, y, z, out) {
    const o = out || [0, 0, 0, 0], h = R.h, b = R.box.o, X = (x - b[0]) / h, Y = (y - b[1]) / h, Z = (z - b[2]) / h, [nx, ny, nz] = R.N; let best = -1, bd = 1e9; const i0 = Math.floor(X), j0 = Math.floor(Y), k0 = Math.floor(Z); for (let r = 0; r <= 3 && best < 0; r++) for (let k = Math.max(0, k0 - r); k <= Math.min(nz - 1, k0 + r); k++) for (let j = Math.max(0, j0 - r); j <= Math.min(ny - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i0 + r); i++) { const c = i + nx * (j + ny * k); if (!R.vm[c]) continue; const d = (i + 0.5 - X) ** 2 + (j + 0.5 - Y) ** 2 + (k + 0.5 - Z) ** 2; if (d < bd) { bd = d; best = c; } }
    if (best < 0) { o[0] = o[1] = o[2] = 0; o[3] = -1; return o; } const i = best % nx, q = (best - i) / nx, j = q % ny, k = (q - j) / ny, cl = (v) => Math.max(-0.5, Math.min(1.5, v)), fx = cl(X - i), fy = cl(Y - j), fz = cl(Z - k), n0 = i + R.mx * (j + R.my * k); o[0] = o[1] = o[2] = 0; for (let c = 0; c < 8; c++) { const w = (c & 1 ? fx : 1 - fx) * (c & 2 ? fy : 1 - fy) * (c & 4 ? fz : 1 - fz), m = (n0 + (c & 1) + (c & 2 ? R.mx : 0) + (c & 4 ? R.mx * R.my : 0)) * 3; for (let e = 0; e < 3; e++) o[e] += w * R.U[m + e]; } o[3] = R.share[best]; return o;
  }
  const api = { MATS, mat, build, near, touch, least, cube, solve, run, at }; if (typeof module !== "undefined" && module.exports) { module.exports = api; return; } root.PPStressCalc = api;
  if (typeof root.importScripts === "function" && typeof root.document === "undefined") {
    root.importScripts("ppwindcalc.js" + (root.location.search || "")); let stop = 0;
    root.onmessage = (e) => { const d = e.data, my = ++stop; if (d.k !== "start") return; try { const B = build(d.solids, d.o), g = solve(B, Object.assign({}, d.o, { hold: [].concat(...d.hold.map((s) => near(B, [s]))), push: d.push.map((p) => ({ at: near(B, [p.at]), F: p.F })) })), go = () => { if (my !== stop) return; const t0 = performance.now(); try { for (;;) { const s = g.next(); if (s.done) { root.postMessage({ k: "done", R: s.value }); return; } if (performance.now() - t0 > 120) { root.postMessage({ k: "at", v: s.value }); setTimeout(go, 0); return; } } } catch (x) { root.postMessage({ k: "bad", t: String(x.message || x) }); } }; go(); } catch (x) { root.postMessage({ k: "bad", t: String(x.message || x) }); } };
  }
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : globalThis);
