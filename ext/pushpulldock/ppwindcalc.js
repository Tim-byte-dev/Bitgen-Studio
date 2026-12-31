/* bitGen Studio — ext/pushpulldock/ppwindcalc.js (3.583.0): THE SKETCHER'S WIND TUNNEL, the sums (window.PPWindCalc / require() / its own workers; no page needed).
 * Tim (31 Dec, verbatim): "great - can you do the wind tunnel and stress tests in bitgen and film it?" - of a helicopter drawn in the Sketcher. The tunnel of
 * ✈ Aerospace knows wings only; this one takes ANY model: the air is a box of small cells, and what the air does in each is worked out step by step.
 *
 *   voxels(solids, box)     solids = [Float32Array: 9 numbers a triangle]: which cells are inside one of them. Rays along x, y and z; a part thinner than a cell
 *                           keeps one cell (a fin is not lost)
 *   plan(solids, o)         the box round the model, the size of a cell, the scales; half of it when both sides are the same
 *   Slab(o)                 a slice of the box: step(), edges out and in (the slices run in workers beside each other, or one after the other here)
 *   run(p, o)               all of it without workers (tests, small ones)
 *   finish(p, F)            the mean air and pressure, drag / lift / side force in newtons
 * The method is ours: a lattice Boltzmann method with 19 directions (the textbook one), the collision made of the second moments only (steady at the thin air a real
 * speed needs) and Smagorinsky's eddies smaller than a cell. The wall is half way between two cells. A rotor is a disc that pushes the air down.
 * What it can and cannot say: the pressure and the wake of a shape - and which of two shapes is better - well; the drag of a blunt shape within some 15 %; of a very
 * smooth one too high (its air is thicker than the real one, so it lets go earlier). The skin friction is not taken from the cells: it is the known
 * one of a smooth turbulent skin at the real speed. Below about Mach 0.3 only: it does not know the squeezing of fast air. */
(function (root) {
  "use strict";
  const CX = [0, 1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0], CY = [0, 0, 0, 1, -1, 0, 0, 1, -1, -1, 1, 0, 0, 0, 0, 1, -1, 1, -1], CZ = [0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, 1, -1, -1, 1, 1, -1, -1, 1];
  const W = CX.map((x, i) => { const n = Math.abs(x) + Math.abs(CY[i]) + Math.abs(CZ[i]); return n === 0 ? 1 / 3 : n === 1 ? 1 / 18 : 1 / 36; }), OPP = CX.map((x, i) => CX.findIndex((q, j) => q === -x && CY[j] === -CY[i] && CZ[j] === -CZ[i])), MY = CX.map((x, i) => CX.findIndex((q, j) => q === x && CY[j] === -CY[i] && CZ[j] === CZ[i]));
  const EAST = [1, 7, 9, 11, 13], WEST = [2, 8, 10, 12, 14], CS2 = 1 / 3, NU = 1.48e-5, RHO = 1.225;   // sea level, 15 °C

  /** box = {o: [x, y, z] of the corner, h, n: [nx, ny, nz]} -> Uint8Array, 1 = inside */
  function voxels(solids, box) {
    const [nx, ny, nz] = box.n, h = box.h, V = new Uint8Array(nx * ny * nz), N = [nx, ny, nz], ST = [1, nx, nx * ny], eps = [0.0137, 0.0071, 0.0113];
    for (const P of solids) for (let ax = 0; ax < 3; ax++) {
      const a = (ax + 1) % 3, b = (ax + 2) % 3, hit = new Map();
      for (let i = 0; i < P.length; i += 9) {
        const p = [0, 3, 6].map((k) => [(P[i + k + ax] - box.o[ax]) / h, (P[i + k + a] - box.o[a]) / h - 0.5 + eps[a], (P[i + k + b] - box.o[b]) / h - 0.5 + eps[b]]), [A, B, C] = p, d = (B[1] - A[1]) * (C[2] - A[2]) - (C[1] - A[1]) * (B[2] - A[2]); if (Math.abs(d) < 1e-12) continue;
        const u0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), u1 = Math.min(N[a] - 1, Math.floor(Math.max(A[1], B[1], C[1]))), v0 = Math.max(0, Math.ceil(Math.min(A[2], B[2], C[2]))), v1 = Math.min(N[b] - 1, Math.floor(Math.max(A[2], B[2], C[2])));
        for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const s = ((u - A[1]) * (C[2] - A[2]) - (C[1] - A[1]) * (v - A[2])) / d, t = ((B[1] - A[1]) * (v - A[2]) - (u - A[1]) * (B[2] - A[2])) / d; if (s < 0 || t < 0 || s + t > 1) continue; const k = v * N[a] + u; let L = hit.get(k); if (!L) hit.set(k, L = []); L.push(A[0] + s * (B[0] - A[0]) + t * (C[0] - A[0])); }
      }
      hit.forEach((L, k) => { if (L.length < 2) return; L.sort((x, y) => x - y); const u = k % N[a], v = (k - u) / N[a], at = u * ST[a] + v * ST[b];
        for (let i = 0; i + 1 < L.length; i += 2) { let q0 = Math.ceil(L[i] - 0.5), q1 = Math.floor(L[i + 1] - 0.5); if (L[i + 1] - L[i] < 0.02) continue; if (q1 < q0) q0 = q1 = Math.round((L[i] + L[i + 1]) / 2 - 0.5); for (let q = Math.max(0, q0); q <= Math.min(N[ax] - 1, q1); q++) V[at + q * ST[ax]] = 1; } });
    }
    return V;
  }
  function bounds(solids) { const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (const P of solids) for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < a[k]) a[k] = P[i]; if (P[i] > b[k]) b[k] = P[i]; } return [a, b]; }

  /** o = {speed m/s, n: cells along the model, rotor: {c: [x, y, z], r, thrust N} | null, full: never half}. The air comes along +x (the caller turns the model) */
  function plan(solids, o) {
    const [lo, hi] = bounds(solids), L = hi[0] - lo[0], n = Math.max(10, Math.min(400, Math.round(o.n || 120))), rt = o.rotor || null; let h = Math.max(L, (hi[1] - lo[1]) * 0.8, (hi[2] - lo[2]) * 0.8) / n; const U = Math.max(0, +o.speed || 0);
    const w1 = Math.max(hi[1], rt ? rt.c[1] + rt.r : -Infinity), w0 = Math.min(lo[1], rt ? rt.c[1] - rt.r : Infinity), wide = (w1 - w0) / 2, mid = (lo[1] + hi[1]) / 2, tall = hi[2] - lo[2], cross = Math.sqrt((hi[1] - lo[1]) * tall);
    // room round it: in front a little, behind more (the wake), beside and above enough for the air to get out of the way
    const pad = Math.max(cross * (o.room || 1), tall * 1.1, (hi[1] - lo[1]) * 0.35), front = Math.max(0.35 * L, pad * 0.8), back = Math.max(0.75 * L, pad * 1.6), x0 = Math.min(lo[0] - (U ? front : pad), rt ? rt.c[0] - rt.r - pad * 0.4 : Infinity), x1 = Math.max(hi[0] + (U ? back : pad), rt ? rt.c[0] + rt.r + pad * 0.4 : -Infinity), z0 = lo[2] - (rt ? Math.max(pad * 1.3, rt.r * 0.7) : pad), z1 = Math.max(hi[2], rt ? rt.c[2] : -Infinity) + Math.max(pad, rt ? rt.r * 0.5 : 0), half0 = Math.max((hi[1] - lo[1]) / 2 + pad * 0.8, rt ? wide + pad * 0.25 : 0);
    const N = [Math.ceil((x1 - x0) / h / 4) * 4, 2 * Math.ceil(half0 / h), Math.ceil((z1 - z0) / h)]; let box = { o: [x0, mid - N[1] / 2 * h, z0], h, n: N }, V = seal(voxels(solids, box), N), half = false;
    if (!o.full && (!rt || Math.abs(rt.c[1] - mid) < h)) { let same = 0, all = 0; const [nx, ny] = N; for (let i = 0; i < V.length; i++) if (V[i]) { all++; const x = i % nx, r = (i - x) / nx, y = r % ny; if (V[i - y * nx + (ny - 1 - y) * nx]) same++; } half = all > 0 && same / all > 0.965; }
    if (half) { const [nx, ny, nz] = N, m = ny / 2, H = new Uint8Array(nx * m * nz); for (let z = 0; z < nz; z++) for (let y = 0; y < m; y++) for (let x = 0; x < nx; x++) H[x + nx * (y + m * z)] = V[x + nx * (y + m + ny * z)] | V[x + nx * (m - 1 - y + ny * z)]; V = H; box = { o: [x0, mid, z0], h, n: [nx, m, nz] }; }
    const vi = rt ? Math.sqrt(Math.abs(rt.thrust) / (2 * RHO * Math.PI * rt.r * rt.r)) : 0, top = Math.max(U, vi * 1.9), lat = 0.1, k = top > 0 ? lat / top : 1, u0 = U * k, tau0 = 0.5 + 3 * Math.max(8e-4, NU / h * k);
    // the disc: a push down in each of its cells, together the thrust
    let disc = null; if (rt) { const kz = Math.round((rt.c[2] - box.o[2]) / h - 0.5), cells = []; for (let y = 0; y < box.n[1]; y++) for (let x = 0; x < box.n[0]; x++) { const X = box.o[0] + (x + 0.5) * h - rt.c[0], Y = box.o[1] + (y + 0.5) * h - rt.c[1], r = Math.hypot(X, Y) / rt.r; if (r > 1 || r < 0.12) continue; const i = x + box.n[0] * (y + box.n[1] * kz); if (!V[i]) cells.push([i, Math.sqrt(Math.min(1, r / 0.75)) * (r > 0.95 ? 0.6 : 1)]); } const all = cells.reduce((a, c) => a + c[1], 0) * (half ? 2 : 1), F = rt.thrust * k * k / (RHO * h * h); disc = { i: Uint32Array.from(cells, (c) => c[0]), f: Float32Array.from(cells, (c) => -c[1] / all * F) }; }
    const flow = box.n[0] / Math.max(u0, lat * 0.45), steps = Math.round(flow * (o.long || (U ? 0.9 : 1.6)));
    let front_ = 0; { const [nx, ny, nz] = box.n; for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (V[x + nx * (y + ny * z)]) { front_++; break; } }
    return { box, V, half, U, vi, k, u0, tau0, disc, rotor: rt, steps, L, mid, lo, hi, frontal: front_ * h * h * (half ? 2 : 1), wet: skin(V, box.n, half) * h * h / 1.5 * (half ? 2 : 1), cells: V.length };
  }
  /** closed rooms inside are not air: only what the wind can reach stays open */
  function seal(V, N) { const [nx, ny, nz] = N, o = new Uint8Array(V.length), st = [0], S = [1, nx, nx * ny]; o[0] = 1; const go = (j) => { if (!V[j] && !o[j]) { o[j] = 1; st.push(j); } }; while (st.length) { const i = st.pop(), x = i % nx, q = (i - x) / nx, y = q % ny, z = (q - y) / ny; if (x) go(i - 1); if (x < nx - 1) go(i + 1); if (y) go(i - S[1]); if (y < ny - 1) go(i + S[1]); if (z) go(i - S[2]); if (z < nz - 1) go(i + S[2]); } for (let i = 0; i < V.length; i++) if (!o[i]) V[i] = 1; return V; }
  /** the sides of cells that air touches (a slanting skin counts 1.5 times: plan() takes that off) */
  function skin(V, N, half) { const [nx, ny, nz] = N, S = [1, nx, nx * ny]; let a = 0; for (let z = 1; z < nz - 1; z++) for (let y = half ? 0 : 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = x + nx * (y + ny * z); if (!V[i]) continue; a += (V[i - 1] ? 0 : 1) + (V[i + 1] ? 0 : 1) + (V[i + S[1]] ? 0 : 1) + (V[i - S[2]] ? 0 : 1) + (V[i + S[2]] ? 0 : 1) + (y ? (V[i - S[1]] ? 0 : 1) : half ? 0 : 1); } return a; }

  /** the inner loop, written out: pull, collide, put. T: where a neighbour's part comes from */
  function kernel() {
    const Q = CX.length, c = []; c.push("const {f,g,fl,nx,ny,nz,sx,sy,sz,rho,ux,uy,uz,avg}=S;");
    for (let q = 0; q < Q; q++) c.push(`const f${q}=f[${q}],g${q}=g[${q}],d${q}=${CX[q]}+${CY[q]}*sy+${CZ[q]}*sz;`);
    c.push("let fx=0,fy=0,fz=0,px=0,py=0,pz=0,far=0;const om0=S.om,CS=S.cs;for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++){let i=1+sy*y+sz*z;for(let x=1;x<nx-1;x++,i++){const t=fl[i];if(t>=2)continue;");
    c.push(`let ${CX.map((_, q) => `a${q}=f${q}[i-d${q}]`).join(",")};`);
    c.push("if(t===1){const r=rho[i];"); for (let q = 1; q < Q; q++) { c.push(`if(fl[i-d${q}]===2){const b=f${OPP[q]}[i];a${q}=b;fx-=${-2 * CX[q]}*b*-1;`.replace(/fx-=.*$/, "") + `${CX[q] ? `fx+=${-2 * CX[q]}*b;px+=${(-2 * CX[q] * W[q]).toFixed(12)}*(r-1);` : ""}${CY[q] ? `fy+=${-2 * CY[q]}*b;py+=${(-2 * CY[q] * W[q]).toFixed(12)}*(r-1);` : ""}${CZ[q] ? `fz+=${-2 * CZ[q]}*b;pz+=${(-2 * CZ[q] * W[q]).toFixed(12)}*(r-1);` : ""}}`); } c.push("}");
    c.push(`const r=${CX.map((_, q) => "a" + q).join("+")},ir=1/r;`);
    const sum = (C) => { const p = [], m = []; C.forEach((v, q) => { if (v > 0) p.push("a" + q); else if (v < 0) m.push("a" + q); }); return `(${p.join("+")}-${m.join("-")})`; };
    c.push(`const u=${sum(CX)}*ir,v=${sum(CY)}*ir,w=${sum(CZ)}*ir;`);
    const two = (A, B) => { const p = [], m = []; A.forEach((v, q) => { const k = v * B[q]; if (k > 0) p.push("a" + q); else if (k < 0) m.push("a" + q); }); return p.join("+") + (m.length ? "-" + m.join("-") : ""); };
    c.push(`const pxx=${two(CX, CX)}-r*(1/3+u*u),pyy=${two(CY, CY)}-r*(1/3+v*v),pzz=${two(CZ, CZ)}-r*(1/3+w*w),pxy=${two(CX, CY)}-r*u*v,pxz=${two(CX, CZ)}-r*u*w,pyz=${two(CY, CZ)}-r*v*w;`);
    c.push("const pi=Math.sqrt(pxx*pxx+pyy*pyy+pzz*pzz+2*(pxy*pxy+pxz*pxz+pyz*pyz)),t0=S.sp?S.tau+S.sp[x]:S.tau,te=.5*(t0+Math.sqrt(t0*t0+CS*pi*ir)),k=1-1/te,uu=1-1.5*(u*u+v*v+w*w),tr=(pxx+pyy+pzz)/3;");
    c.push("rho[i]=r;ux[i]=u;uy[i]=v;uz[i]=w;");
    for (let q = 0; q < Q; q++) { const cu = [CX[q] ? (CX[q] > 0 ? "+u" : "-u") : "", CY[q] ? (CY[q] > 0 ? "+v" : "-v") : "", CZ[q] ? (CZ[q] > 0 ? "+w" : "-w") : ""].join("").replace(/^\+/, ""), pp = [[CX[q] * CX[q], "pxx"], [CY[q] * CY[q], "pyy"], [CZ[q] * CZ[q], "pzz"]].filter((e) => e[0]).map((e) => e[1]).concat([[2 * CX[q] * CY[q], "pxy"], [2 * CX[q] * CZ[q], "pxz"], [2 * CY[q] * CZ[q], "pyz"]].filter((e) => e[0]).map((e) => `${e[0]}*${e[1]}`)).join("+").replace(/\+-/g, "-") || "0";
      c.push(`${q ? `{const e=${cu};` : "{"}g${q}[i]=${W[q].toFixed(14)}*(r*(uu${q ? "+3*e+4.5*e*e" : ""})+k*4.5*(${pp}-tr));}`); }
    c.push("}}S.F[0]=fx;S.F[1]=fy;S.F[2]=fz;S.P[0]=px;S.P[1]=py;S.P[2]=pz;"); return new Function("S", c.join("\n"));
  }
  let STEP = null, WASM = null;
  /** the compiled loop (ppwindkernel.js), or null: then the written-out one runs */
  function compiled() { if (WASM !== null) return WASM || null; WASM = false; try { const t = typeof module !== "undefined" && module.exports ? require("./ppwindkernel.js") : root.PPWindKernel; if (t && root.PPWindKernelOff !== true) { const b = typeof Buffer !== "undefined" ? Buffer.from(t, "base64") : Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); WASM = new WebAssembly.Module(b); } } catch (e) { WASM = false; } return WASM || null; }
  /** one slice of the box, x from a to b (cells), with a layer of guests all round it. p = plan() (without V) and V = the slice's own cells */
  function Slab(p, V, a, b) {
    const [NX, NY, NZ] = p.box.n, nx = b - a + 2, ny = NY + 2, nz = NZ + 2, sy = nx, sz = nx * ny, n = nx * ny * nz, S = { nx, ny, nz, sy, sz, a, b, tau: p.tau0, cs: 18 * Math.SQRT2 * 0.16 * 0.16, F: [0, 0, 0], P: [0, 0, 0], t: 0, p };
    // all of it in one piece of memory, which the compiled loop shares
    const mod = compiled(), X = mod ? new WebAssembly.Instance(mod, { env: { abort() { throw new Error("the tunnel's loop stopped"); } } }).exports : null, n4 = n * 4, base = 65536; let mem, off = base; const F32 = (c) => { const o = off; off += Math.ceil(c * 4 / 16) * 16; const v = new Float32Array(mem, o, c); v.at0 = o; return v; }; const need = base + n4 * (38 + 4 + 4) + 64 * 60 + n + nx * 4 + 65536; if (X) { X.room(need); mem = X.memory.buffer; } else mem = new ArrayBuffer(need);
    const many = () => { const o = off, L = CX.map((_, q) => new Float32Array(mem, o + q * n4, n)); off += Math.ceil(n4 * 19 / 16) * 16; L.at0 = o; return L; }; S.f = many(); S.g = many(); S.rho = F32(n).fill(1); S.ux = F32(n); S.uy = F32(n); S.uz = F32(n); const mean = [F32(n), F32(n), F32(n), F32(n)], sp = F32(nx); S.fl = new Uint8Array(mem, off, n).fill(3); off += n; S.quick = !!X;
    const at = (x, y, z) => x + sy * y + sz * z; S.at = at;
    for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = a - 1; x <= b; x++) { const i = at(x - a + 1, y + 1, z + 1); if (x < 0 || x >= NX) continue; S.fl[i] = V[x - (a - 1) + (b - a + 2) * (y + NY * z)] ? 2 : 0; }
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = at(x, y, z); if (S.fl[i]) continue; for (let q = 1; q < 19; q++) if (S.fl[i - CX[q] - CY[q] * sy - CZ[q] * sz] === 2) { S.fl[i] = 1; break; } }
    const eq = (q, r, u, v, w) => { const e = CX[q] * u + CY[q] * v + CZ[q] * w; return W[q] * r * (1 + 3 * e + 4.5 * e * e - 1.5 * (u * u + v * v + w * w)); }; for (let q = 0; q < 19; q++) { S.f[q].fill(eq(q, 1, p.u0, 0, 0)); S.g[q].fill(eq(q, 1, p.u0, 0, 0)); }
    // the last tenth before the outlet is thicker air: the wake leaves without an echo
    S.sp = sp; for (let x = 0; x < nx; x++) { const X = a + x - 1, k = (X - NX * 0.9) / (NX * 0.1); S.sp[x] = k > 0 && p.u0 ? 0.25 * k * k : 0; }
    const sum = { n: 0, rho: mean[0], u: mean[1], v: mean[2], w: mean[3], F: [0, 0, 0], P: [0, 0, 0] }; S.sum = sum;
    const disc = []; if (p.disc) for (let k = 0; k < p.disc.i.length; k++) { const i = p.disc.i[k], x = i % NX, r = (i - x) / NX, y = r % NY, z = (r - y) / NY; if (x >= a && x < b) disc.push([at(x - a + 1, y + 1, z + 1), p.disc.f[k]]); }
    /** the guests on the outside of the box: the free air, always the same - what comes in is undisturbed, what comes out (sound too) is gone; the middle of a half: a mirror */
    const free = (f) => { for (let q = 0; q < 19; q++) { const e = eq(q, 1, p.u0, 0, 0), F = f[q]; for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (z === 0 || z === nz - 1 || y === 0 || y === ny - 1 || (x === 0 && a === 0) || (x === nx - 1 && b === NX)) F[at(x, y, z)] = e; } }; free(S.f); free(S.g);
    const wall = () => { const f = S.f; if (p.half) for (let q = 0; q < 19; q++) { const D = f[q], M = f[MY[q]]; for (let z = 1; z < nz - 1; z++) { const i = at(0, 0, z), j = at(0, 1, z); for (let x = 0; x < nx; x++) D[i + x] = M[j + x]; } } };
    S.step = (keep) => { wall(); if (X) { X.step(S.f.at0, S.g.at0, S.rho.at0, S.ux.at0, S.uy.at0, S.uz.at0, S.fl.byteOffset, sp.at0, nx, ny, nz, S.tau, S.cs); for (let k = 0; k < 3; k++) { S.F[k] = X.force(k); S.P[k] = X.force(k + 3); } } else { if (!STEP) STEP = kernel(); STEP(S); } for (const [i, F] of disc) for (let q = 1; q < 19; q++) if (CZ[q]) S.g[q][i] += 3 * W[q] * CZ[q] * F * Math.min(1, S.t / 400); const o = S.f; S.f = S.g; S.g = o; S.t++;
      if (keep) { sum.n++; for (let k = 0; k < 3; k++) { sum.F[k] += S.F[k]; sum.P[k] += S.P[k]; } if (S.t % 4 === 0) { sum.m = (sum.m || 0) + 1; const A = [[sum.rho, S.rho], [sum.u, S.ux], [sum.v, S.uy], [sum.w, S.uz]]; for (const [d, s] of A) if (X) X.add(d.at0, s.at0, n); else for (let i = 0; i < n; i++) d[i] += s[i]; } } };
    // what a neighbour needs: the parts that move its way, from the outermost own layer
    S.out = (east) => { const D = east ? EAST : WEST, x = east ? nx - 2 : 1, o = new Float32Array(D.length * ny * nz); let k = 0; for (const q of D) for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) o[k++] = S.f[q][at(x, y, z)]; return o; };
    S.in = (east, o) => { const D = east ? WEST : EAST, x = east ? nx - 1 : 0; let k = 0; for (const q of D) for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) S.f[q][at(x, y, z)] = o[k++]; };
    S.mean = () => { const m = Math.max(1, sum.m || 0), nn = (b - a) * NY * NZ, o = { a, b, rho: new Float32Array(nn), u: new Float32Array(nn), v: new Float32Array(nn), w: new Float32Array(nn), F: sum.F.map((v) => v / Math.max(1, sum.n)), P: sum.P.map((v) => v / Math.max(1, sum.n)) }; let k = 0; for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++, k++) { const i = at(x, y, z); if (S.fl[i] >= 2) continue; o.rho[k] = sum.rho[i] / m; o.u[k] = sum.u[i] / m; o.v[k] = sum.v[i] / m; o.w[k] = sum.w[i] / m; } return o; };
    return S;
  }
  /** the slice of the cells a slab needs: its own and one beside */
  function cut(p, a, b) { const [NX, NY, NZ] = p.box.n, w = b - a + 2, o = new Uint8Array(w * NY * NZ); for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < w; x++) { const X = a - 1 + x; if (X >= 0 && X < NX) o[x + w * (y + NY * z)] = p.V[X + NX * (y + NY * z)]; } return o; }
  function lean(p) { const o = Object.assign({}, p); delete o.V; return o; }
  /** the slices' means put together -> the air, and the forces. u in m/s, cp (or for a hover: pascals), D / Y / L in newtons */
  function finish(p, parts) {
    const [nx, ny, nz] = p.box.n, n = nx * ny * nz, R = { nx, ny, nz, rho: new Float32Array(n), u: new Float32Array(n), v: new Float32Array(n), w: new Float32Array(n) }, F = [0, 0, 0], P = [0, 0, 0];
    for (const q of parts) { const m = q.b - q.a; for (let r = 0; r < ny * nz; r++) for (const k of ["rho", "u", "v", "w"]) R[k].set(q[k].subarray(r * m, r * m + m), r * nx + q.a); for (let k = 0; k < 3; k++) { F[k] += q.F[k]; P[k] += q.P[k]; } }
    const s = 1 / p.k, h = p.box.h, two = p.half ? 2 : 1, N = RHO * h * h * s * s * two; for (let i = 0; i < n; i++) { R.u[i] *= s; R.v[i] *= s; R.w[i] *= s; R.rho[i] = p.V[i] ? 0 : (R.rho[i] - 1) * CS2 * RHO * s * s; } R.p = R.rho; delete R.rho;
    const q = 0.5 * RHO * p.U * p.U, Re = p.U * p.L / NU, cf = p.U ? 0.455 / Math.pow(Math.log10(Math.max(1e4, Re)), 2.58) : 0, fr = q * cf * p.wet, form = P[0] * N, D = form + fr;
    return Object.assign(R, { box: p.box, half: p.half, U: p.U, q, form, friction: fr, drag: D, cells: F.map((v) => v * N), side: p.half ? 0 : P[1] * N, lift: P[2] * N, cda: q ? D / q : 0, frontal: p.frontal, cd: q ? D / q / p.frontal : 0, Re, vi: p.vi, mid: p.mid });
  }
  /** everything here, one slice. o.each(k 0..1) may stop it (return false) */
  function run(p, o) { const S = Slab(lean(p), cut(p, 0, p.box.n[0]), 0, p.box.n[0]), from = Math.round(p.steps * 0.5); for (let i = 0; i < p.steps; i++) { S.step(i >= from); if (o && o.each && i % 20 === 0 && o.each(i / p.steps, S) === false) return null; } return finish(p, [S.mean()]); }

  /** the air at a place (metres): [u, v, w, p]; outside the box null */
  function sample(R, x, y, z, out) {
    const b = R.box, h = b.h, o = out || [0, 0, 0, 0]; let s = 1, Y = y; if (R.half && y < R.mid) { Y = 2 * R.mid - y; s = -1; }
    const fx = (x - b.o[0]) / h - 0.5, fy = Math.max(0, (Y - b.o[1]) / h - 0.5), fz = (z - b.o[2]) / h - 0.5; if (fx < 0 || fz < 0 || fx > R.nx - 1.001 || fy > R.ny - 1.001 || fz > R.nz - 1.001) return null; const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, c = fy - j, d = fz - k; let U = 0, V = 0, Q = 0, pr = 0, wp = 0;
    for (let q = 0; q < 8; q++) { const m = i + (q & 1) + R.nx * (j + (q >> 1 & 1) + R.ny * (k + (q >> 2))), w = (q & 1 ? a : 1 - a) * (q & 2 ? c : 1 - c) * (q & 4 ? d : 1 - d); U += w * R.u[m]; V += w * R.v[m]; Q += w * R.w[m]; if (R.solid ? !R.solid[m] : R.p[m]) { pr += w * R.p[m]; wp += w; } }
    o[0] = U; o[1] = V * s; o[2] = Q; o[3] = wp > 0.05 ? pr / wp : 0; o[4] = wp; return o;
  }
  /** a line through the air from a place, both ways or one -> [[x, y, z, speed] …] */
  function line(R, at, o) { const L = [], st = R.box.h * 0.8, max = (o && o.max) || 900, q = [0, 0, 0, 0, 0], one = (dir) => { let p = at.slice(); const l = [], nr = o && o.near; for (let i = 0; i < max; i++) { if (nr && (p[0] < nr[0] || p[0] > nr[1])) break; let s = sample(R, p[0], p[1], p[2], q); if (!s) break; let v = Math.hypot(s[0], s[1], s[2]); if (v < 1e-4 * (R.U || R.vi || 1) || s[4] < 0.05) break; const m = [p[0] + dir * s[0] / v * st / 2, p[1] + dir * s[1] / v * st / 2, p[2] + dir * s[2] / v * st / 2]; l.push([p[0], p[1], p[2], v]); s = sample(R, m[0], m[1], m[2], q); if (!s) break; v = Math.hypot(s[0], s[1], s[2]); if (v < 1e-9) break; p = [p[0] + dir * s[0] / v * st, p[1] + dir * s[1] / v * st, p[2] + dir * s[2] / v * st]; } return l; }; if (!o || o.back !== false) L.push(...one(-1).reverse()); L.pop(); L.push(...one(1)); return L; }

  const api = { voxels, bounds, plan, Slab, cut, lean, finish, run, sample, line, seal, skin, CX, CY, CZ, W, RHO, NU }; if (typeof module !== "undefined" && module.exports) { module.exports = api; return; } root.PPWindCalc = api;

  /* ================================ a worker of the page (ppwindui.js) ================================ */
  if (typeof root.importScripts === "function" && typeof root.document === "undefined" && !root.PPStressCalc) {
    try { if (!root.PPWindKernel) root.importScripts("ppwindkernel.js" + (root.location.search || "")); } catch (e) { /* the written-out loop, then */ }
    let S = null, L = null, R = null, inL = [], inR = [], p = null, from = 0, stop = false;
    const go = () => { let n = 0; const t0 = performance.now(); while (S.t < p.steps && !stop) { if ((L && !inL.length) || (R && !inR.length)) return; if (L) S.in(false, inL.shift()); if (R) S.in(true, inR.shift()); S.step(S.t >= from); if (L) { const o = S.out(false); L.postMessage(o, [o.buffer]); } if (R) { const o = S.out(true); R.postMessage(o, [o.buffer]); } if (S.a === 0 && S.t % 25 === 0) root.postMessage({ k: "at", t: S.t, of: p.steps }); if (++n > 40 || performance.now() - t0 > 60) { setTimeout(go, 0); return; } }
      if (!stop && S.t >= p.steps) { const m = S.mean(); root.postMessage({ k: "done", m }, [m.rho.buffer, m.u.buffer, m.v.buffer, m.w.buffer]); } };
    root.onmessage = (e) => { const d = e.data; if (d.k === "start") { p = d.p; from = Math.round(p.steps * 0.5); S = Slab(p, d.V, d.a, d.b); [L, R] = [d.L, d.R]; if (L) L.onmessage = (m) => { inL.push(m.data); go(); }; if (R) R.onmessage = (m) => { inR.push(m.data); go(); }; if (L) { const o = S.out(false); L.postMessage(o, [o.buffer]); } if (R) { const o = S.out(true); R.postMessage(o, [o.buffer]); } go(); } if (d.k === "stop") stop = true; };
  }
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : globalThis);
