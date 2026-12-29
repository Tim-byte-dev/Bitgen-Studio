/* bitGen Studio — ext/pushpulldock/ppaerotint.js (3.576.0): THE TESTS SHOWN ON THE DRAWING (window.PPAeroTint / require(); its first half pure).
 * Tim (30 Dec, verbatim): "can you add the aerodynamic and stress tests for the a310. is it ready to fly?"
 *
 * The wind tunnel and the strength page showed their colours on an aircraft drawn from numbers. The A310 is drawn by hand (ppaerodrawn.js): its numbers were there, its picture not.
 *   shape(S)               the drawing's outside as one heap of triangles, and what every corner belongs to: which wing, how far out, how far back, top or bottom
 *   colours(G, S, mode, X, use, body)   "pressure": the air on every corner; "stress": the share of what it can carry (use(e) along the wing, body = [[x, share] …])
 *   hang(base, S, K, view) / bend(pos, base, S, K, n, fold, hang)   the wings of any aircraft at n times its weight; fold = degrees: broken there
 * Engines, wheels and what is not worked out stay grey. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, rq = (n, g) => (node ? require("./" + n + ".js") : root[g]), P = () => rq("ppaero", "PPAero"), DR = () => rq("ppaerodrawn", "PPAeroDrawn"), VW = () => rq("ppaeroview", "PPAeroView"), C = () => rq("ppaerocalc", "PPAeroCalc"), TS = () => rq("ppaerotests", "PPAeroTests"), F = () => rq("ppfoil", "PPFoil"), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
  const GREY = [0.72, 0.72, 0.7], CALM = [0.851, 0.839, 0.804]; let KEEP = null;
  /** front and back edge of a drawn wing at 60 places along its span */
  function edges(T, ax, a, b) { const n = 60, L = []; let was = null; for (let i = 0; i <= n; i++) { const s = a + (b - a) * (0.004 + 0.992 * i / n), e = DR().edges(T, ax, s); if (Number.isFinite(e.le) && e.c > 0.01) was = [e.le, e.te]; L.push(was); } for (let i = n; i >= 0; i--) if (!L[i]) L[i] = L[i + 1] || [0, 1]; return (s) => { const u = clamp((s - a) / (b - a), 0, 1) * n, i = Math.min(n - 1, Math.floor(u)), k = u - i; return [L[i][0] + (L[i + 1][0] - L[i][0]) * k, L[i][1] + (L[i + 1][1] - L[i][1]) * k]; }; }
  const on = (S) => !!(S && S.drawn && DR().on(S));
  function shape(S) {
    const R = DR().rig(S); if (KEEP && KEEP.rig === R) return KEEP.G; const st = DR().state().R.of, half = S.wing.span / 2, get = (n) => (st.get(n) || { T: [] }).T, r0 = S.body.w / 2; let f0 = Infinity, f1 = -Infinity; get("Fin").forEach((t) => t.p.forEach((p) => { f0 = Math.min(f0, p[2]); f1 = Math.max(f1, p[2]); }));
    const wing = edges(get("Wings"), 1, r0 * 1.02, half * 0.995), tail = edges(get("Tailplane"), 1, 0.4, S.tail.span / 2 * 0.99), fin = edges(get("Fin"), 2, f0, f1), kind = (p) => (/^(Tailplane|Elevator)/.test(p.name) ? "tail" : /^(Fin|Rudder)/.test(p.name) ? "fin" : p.k === "wing" || p.k === "flap" || /^(Aileron|Roll spoiler|Speed brake)/.test(p.name) ? "wing" : p.k === "body" && !/bay|cups?$/i.test(p.name) ? "body" : "");
    const L = R.parts.filter((p) => !(p.k === "body" && /wheel bay/i.test(p.name))), n = L.reduce((a, p) => a + p.pos.length / 3, 0), pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), k = new Uint8Array(n), e = new Float32Array(n), x = new Float32Array(n), up = new Int8Array(n), side = new Int8Array(n); let o = 0;
    L.forEach((p) => { const q = kind(p), id = { "": 0, wing: 1, tail: 2, fin: 3, body: 4 }[q], fair = /fairing/i.test(p.name); for (let i = 0; i < p.pos.length; i += 3, o++) { const X = p.pos[i], Y = p.pos[i + 1], Z = p.pos[i + 2]; pos[o * 3] = X; pos[o * 3 + 1] = Y; pos[o * 3 + 2] = Z; nrm[o * 3] = p.nrm[i]; nrm[o * 3 + 1] = p.nrm[i + 1]; nrm[o * 3 + 2] = p.nrm[i + 2]; k[o] = id; side[o] = Y >= 0 ? 1 : -1; if (id === 1 || id === 2) { const a = Math.abs(Y), h = id === 1 ? half : S.tail.span / 2, E = (id === 1 ? wing : tail)(a); e[o] = clamp(a / h, 0, 1); x[o] = clamp((X - E[0]) / (E[1] - E[0]), 0.004, 0.99); up[o] = fair ? -1 : p.nrm[i + 2] >= 0 ? 1 : -1; } else if (id === 3) { const E = fin(Z); e[o] = clamp((Z - f0) / (f1 - f0), 0, 1); x[o] = clamp((X - E[0]) / (E[1] - E[0]), 0.004, 0.99); up[o] = p.nrm[i + 1] >= 0 ? 1 : -1; side[o] = 1; } } });
    const G = { n, pos, nrm, k, e, x, up, side, z0: R.up, half }; KEEP = { rig: R, G }; return G;
  }
  /** the air along the body: worked out on a net round it, looked up in between */
  function round(S, X) {
    const nx = 72, na = 28, b = S.body, vel = C().velocity(X), o = [0, 0, 0], N = new Float32Array((nx + 1) * na); for (let i = 0; i <= nx; i++) { const xx = b.len * (0.004 + 0.992 * i / nx), u = P().bodyAt(S, xx); for (let j = 0; j < na; j++) { const t = j / na * 2 * Math.PI; vel(xx, Math.cos(t) * u.w * 1.07, u.mid + Math.sin(t) * u.h * 1.07, o); N[i * na + j] = clamp(1 - o[0] * o[0] - o[1] * o[1] - o[2] * o[2], -1.2, 1) * 0.8; } }
    return (px, py, pz) => { const q = clamp(px / b.len, 0, 1) * nx, i = Math.min(nx - 1, Math.floor(q)), k = q - i, u = P().bodyAt(S, clamp(px, 0, b.len)), t = (Math.atan2((pz - u.mid) / (u.h || 1), py / (u.w || 1)) / 2 / Math.PI * na + na) % na, j = Math.floor(t) % na, m = t - Math.floor(t), j1 = (j + 1) % na, at = (a) => N[a * na + j] * (1 - m) + N[a * na + j1] * m; return at(i) * (1 - k) + at(i + 1) * k; };
  }
  function colours(G, S, mode, X, use, body) {
    const V = VW(), c = new Float32Array(G.n * 3), put = (i, q) => { c[i * 3] = q[0]; c[i * 3 + 1] = q[1]; c[i * 3 + 2] = q[2]; }, SF = [null, "wing", "tail", "fin"]; if (mode === "pressure") { const cp = V.pressures(X), r = round(S, X); for (let i = 0; i < G.n; i++) { const k = G.k[i]; put(i, !k ? GREY : k === 4 ? V.cpColor(r(G.pos[i * 3], G.pos[i * 3 + 1], G.pos[i * 3 + 2])) : V.cpColor(cp(SF[k], G.side[i], G.e[i], G.x[i], G.up[i]))); } return c; }
    const bx = body && body.map((q) => q[0]), by = body && body.map((q) => q[1]); for (let i = 0; i < G.n; i++) { const k = G.k[i]; put(i, k === 1 ? V.useColor(use(G.e[i])) : k === 4 && body ? V.useColor(F().interp(bx, by, G.pos[i * 3])) : k ? CALM : GREY); } return c;
  }
  /** which corners hang on a wing, and how far each goes up at 1 g. base = the places at rest, in the aircraft's axes or (view = [x, y, z]: where its zero stands) the Sketcher's */
  function hang(base, S, K, view) {
    const half = S.wing.span / 2, y0 = S.body.w / 2 * 1.01, xt = S.tail.type === "none" ? Infinity : P().tailZ(S).x - 0.02 * S.body.len, n = base.length / 3, I = new Uint32Array(n), w = new Float32Array(n), N = 200, tab = Array.from({ length: N + 2 }, (_, i) => TS().lift(K, Math.min(1, i / N), 1)); let m = 0;
    for (let i = 0; i < n; i++) { const y = view ? view.x - base[i * 3] : base[i * 3 + 1], x = view ? base[i * 3 + 1] - view.y : base[i * 3], ay = Math.abs(y); if (ay < y0 || x > xt) continue; const u = Math.min(1, ay / half) * N, j = Math.floor(u); I[m] = i; w[m++] = tab[j] + (tab[j + 1] - tab[j]) * (u - j); } return { I: I.subarray(0, m), w: w.subarray(0, m), view: view || null };
  }
  /** the wings up by what the load bends them, everything on them goes along; fold = degrees they have folded where they broke */
  function bend(pos, base, S, K, n, fold, H) {
    const half = S.wing.span / 2, ef = Math.max(K.at, S.body.w / 2 * 1.06 / half), yf = ef * half, wf = TS().lift(K, ef, n), a = (fold || 0) * RAD, s = Math.sin(a), co = Math.cos(a), W = P().wingZ(S), v = H.view, zz = P().place(S.wing, ef, W, S.wing.brk, S.wing.dih, S.wing.dih2, 0, 0).z + wf + (v ? v.z : 0), { I, w } = H, c = v ? 0 : 1;
    for (let k = 0; k < I.length; k++) { const i = I[k] * 3, z = base[i + 2] + w[k] * n; if (a) { const y = v ? v.x - base[i] : base[i + 1], ay = Math.abs(y); if (ay > yf) { const dy = ay - yf, dz = z - zz, ny = (yf + dy * co - dz * s) * (y < 0 ? -1 : 1); pos[i + c] = v ? v.x - ny : ny; pos[i + 2] = zz + dy * s + dz * co; continue; } } pos[i + c] = base[i + c]; pos[i + 2] = z; } return I.length;
  }
  const api = { on, shape, colours, hang, bend, edges, state: () => KEEP }; if (node) { module.exports = api; return; }

  /* ================================ in the view ================================ */
  let GEO = null;
  /** the drawing coloured, as one mesh; its geometry is kept, only the colours change */
  function mesh(T, S, mode, X, use, body, alpha) {
    const G = shape(S), at = S.at, z0 = at[2] + G.z0; if (!GEO || GEO.G !== G || GEO.at !== at.join()) { const p = new Float32Array(G.n * 3), n = new Float32Array(G.n * 3); for (let i = 0; i < G.n * 3; i += 3) { p[i] = at[0] - G.pos[i + 1]; p[i + 1] = at[1] + G.pos[i]; p[i + 2] = z0 + G.pos[i + 2]; n[i] = -G.nrm[i + 1]; n[i + 1] = G.nrm[i]; n[i + 2] = G.nrm[i + 2]; } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("normal", new T.BufferAttribute(n, 3)); if (GEO) GEO.g.dispose(); GEO = { G, g, base: p.slice(), at: at.join(), key: "" }; }
    const key = mode + "|" + (alpha || 1); if (mode === "plain") { if (GEO.key !== key) { const c = new Float32Array(G.n * 3).fill(0.6); GEO.g.setAttribute("color", new T.BufferAttribute(c, 3)); GEO.key = key; } }
    else if (X && (GEO.key !== key || GEO.X !== X || GEO.use !== use)) { const c = colours(G, S, mode, X, use, body), k = new T.Color(), hot = new Map(); for (let i = 0; i < c.length; i += 3) { const id = (Math.round(c[i] * 255) << 16) | (Math.round(c[i + 1] * 255) << 8) | Math.round(c[i + 2] * 255); let v = hot.get(id); if (!v) { k.setRGB(c[i], c[i + 1], c[i + 2], T.SRGBColorSpace); hot.set(id, v = [k.r, k.g, k.b]); } c[i] = v[0]; c[i + 1] = v[1]; c[i + 2] = v[2]; } GEO.g.setAttribute("color", new T.BufferAttribute(c, 3)); GEO.key = key; GEO.X = X; GEO.use = use; }
    GEO.g.attributes.position.array.set(GEO.base); GEO.g.attributes.position.needsUpdate = true; const m = new T.Mesh(GEO.g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: T.DoubleSide, transparent: !!alpha && alpha < 1, opacity: alpha || 1, depthWrite: !alpha || alpha >= 1 })); m.castShadow = m.receiveShadow = true; m.raycast = () => {}; m.frustumCulled = false; m.userData.aero = "Your drawing"; m.userData.held = true; m.userData.base = GEO.base; return m;
  }
  root.PPAeroTint = Object.assign({ mesh }, api);
})(typeof window !== "undefined" ? window : globalThis);
