/* bitGen Studio — ext/pushpulldock/ppaerodrawn.js (3.568.0): THE DRAWING IS THE AIRCRAFT (window.PPAeroDrawn / require() - pure).
 * Tim (29 Dec, verbatim): "can you make the a310 flyable in ms flightsim 2024"
 *
 * ✈ Aerospace draws its aircraft from numbers. The A310 was drawn by hand, with the Sketcher's own tools: a hull, wings, a wheel bay that opens, a cockpit. When the
 * aircraft of a model says drawn (S.drawn), what flies is that drawing: the numbers say how it flies, the solids what it looks like.
 *   use(M)                 the model that is open (its aircraft is M.aero); on(S): is there a drawing for S?
 *   rig(S)                 -> {parts, box, up} as ppaerorig.js gives them, in the aircraft's axes (x back, y right, z up, metres):
 *       flaps, slats, ailerons, spoilers, elevators and rudder are cut out of the drawn wings and tail where the numbers have them, and closed where they were cut;
 *       wheels and doors go by the drawing's own joints and its landing-gear slider; the fans turn; pictures thrown onto the drawing (M.arch.proj) come along (part.tex, part.uv)
 *   cockpit(S, panel)      -> as ppaeropit.js build(): the drawn cockpit with live screens where the drawn ones are, both yokes, levers
 *   lights(S, L)           the lamps where they are drawn
 * Left out: fuel tanks (inside), and what the live screens cover. Pure (Node: scripts/test-a310fly568.js). */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, rq = (n, g) => (node ? require("./" + n + ".js") : root[g]), P = () => rq("ppaero", "PPAero"), NM = () => rq("ppnormals", "PPNormals"), IN = () => rq("ppinst", "PPInst"), PJ = () => (node ? require("./ppproject.js") : root.PPProject), G = () => rq("ppgauges", "PPGauges"), RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  let CUR = null, KEEP = null;
  const LIFT = (S) => S.body.h / 2 + S.gear.h + S.gear.wheel / 2;   // the drawing stands on its wheels at z = 0; the aircraft's axes begin in the middle of the body
  const NEED = ["Wings", "Fuselage", "Tailplane", "Fin"];
  /** the open model, or null; what was made of the one before goes */
  function use(M) { if (M !== CUR) { CUR = M || null; KEEP = null; } return !!(M && M.aero && M.aero.drawn && fits(M)); }
  const fits = (M) => !!M && NEED.every((n) => (M.solids || []).some((s) => s.name === n));
  /** in the page the open model is looked up again each time; a change to the drawing is noticed by its counts and its slider */
  const stamp = (M) => [M.v.length, M.f.length, M.n, JSON.stringify([M.joints, M.slides, M.inst]).length, (M.joints || []).map((j) => j.value).join(), ((M.arch || {}).proj || []).map((p) => p.id + p.src + p.on).join()].join("|");
  function on(S) { if (!S || !S.drawn) return false; if (!node && root.H3PushPull && root.H3PushPull.state && root.H3PushPull.state.M) use(root.H3PushPull.state.M); return fits(CUR); }
  const hex = (m, d) => { const q = /#[0-9a-f]{6}\b/i.exec(String(m || "")); return q ? q[0].toLowerCase() : d || "#9aa3ad"; };
  const seen = (M) => { const g = new Map((M.g || []).map((x) => [x.id, x])); return (s) => { const q = g.get(s.gid); return !(q && q.hidden) && !s.hidden; }; };

  /* ================================ the drawing as triangles: {p: [3 places], n: [3 directions] | null, c colour, t which picture (-1 none)} ================================ */
  function read(M, z0) {
    const by = new Map(), out = new Map(), comp = new Map(); M.f.forEach((F) => { if (F.hid || F.loops.length !== 1 || F.loops[0].length !== 3) return; let L = by.get(F.grp); if (!L) by.set(F.grp, L = []); L.push(F); });
    (M.comps || []).forEach((c) => (c.solids || []).forEach((id) => comp.set(id, c.id))); const pj = PJ().live(M.arch), eye = seen(M);
    M.solids.forEach((s) => {
      if (/^Cabin: /.test(s.name)) return;   // 3.570.0: the passengers' cabin is behind the cockpit door: seats, bins and linings are nothing for the pilots' eyes, nor for the simulator
      const L = by.get(s.gid) || [], N = NM().turned(M, L, s), T = L.map((F) => ({ p: F.loops[0].map((i) => M.v[i]), n: N ? N.get(F.id) : null, c: hex(F.mat, s.col && hex(s.col)), t: -1, np: !!F.np }));
      pj.forEach((q, k) => { if (!q.parts.includes("s:" + s.id)) return; const cam = PJ().movedCam(q.cam, q.at && q.at[s.id], s.fr && { o: s.fr.o, R: s.fr.R }), pos = new Float64Array(T.length * 9); T.forEach((t, i) => t.p.forEach((v, j) => v.forEach((x, m) => { pos[i * 9 + j * 3 + m] = x; }))); PJ().skinOf(cam, pos).forEach((h) => { if (h.all && !T[h.i].np) { T[h.i].t = k; T[h.i].cam = cam; } }); });
      T.forEach((t) => { if (t.t >= 0) { t.uv = t.p.map((v) => PJ().uvOf(t.cam, v)); delete t.cam; } t.p = t.p.map((v) => [v[0], v[1], v[2] - z0]); });
      out.set(s.name, { s, T, comp: comp.get(s.id), hidden: !eye(s) });
    });
    return { of: out, pics: pj.map((q) => ({ src: q.src, name: q.name, aspect: q.cam.aspect || 1 })) };
  }

  /* ================================ cutting ================================ */
  /** one triangle at the plane h >= 0: [inside, outside], each a list of triangles that keep their directions and picture places */
  function slice(t, h) {
    const d = t.p.map(h), E = 1e-7; if (d.every((v) => v >= -E)) return [[t], []]; if (d.every((v) => v <= E)) return [[], [t]];
    const A = [], B = [], at = (i) => ({ p: t.p[i], n: t.n && t.n[i], uv: t.uv && t.uv[i] }); for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, a = at(i), b = at(j); if (d[i] >= -E) A.push(a); if (d[i] <= E) B.push(a); if ((d[i] > E && d[j] < -E) || (d[i] < -E && d[j] > E)) { const k = d[i] / (d[i] - d[j]), m = { p: mix(a.p, b.p, k), n: a.n && unit(mix(a.n, b.n, k)), uv: a.uv && mix(a.uv, b.uv, k) }; A.push(m); B.push(m); } }
    const fan = (Q) => { const o = []; for (let i = 1; i + 1 < Q.length; i++) { const V = [Q[0], Q[i], Q[i + 1]], q = cross(sub(V[1].p, V[0].p), sub(V[2].p, V[0].p)); if (Math.hypot(...q) < 1e-12) continue; o.push(Object.assign({}, t, { p: V.map((v) => v.p), n: t.n ? V.map((v) => v.n) : null }, t.uv ? { uv: V.map((v) => v.uv) } : null)); } return o; }; return [fan(A), fan(B)];
  }
  /** the triangles over a region bounded by lines, taken out: H = [{f(p) >= 0 inside, u: the direction along the line, up: the axis across the skin (1 y, 2 z), n: outward}] -> {in, out}, both closed at the cuts */
  function carve(T, H) {
    let IN = T; const OUT = []; H.forEach((h) => { const next = []; IN.forEach((t) => { const [a, b] = slice(t, h.f); next.push(...a); OUT.push(...b); }); IN = next; }); if (!IN.length) return { in: [], out: T };
    const caps = []; H.forEach((h) => {
      const S = []; IN.forEach((t) => { const d = t.p.map((p) => Math.abs(h.f(p)) < 2e-6); for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] && d[j]) { const a = t.p[i], b = t.p[j], u = (p) => p[0] * h.u[0] + p[1] * h.u[1] + p[2] * h.u[2]; S.push(u(a) < u(b) ? [u(a), a, u(b), b] : [u(b), b, u(a), a]); } } }); if (!S.length) return;
      const U = [...new Set(S.flatMap((s) => [s[0], s[2]]).map((v) => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b), col = hex(IN[0].c);
      for (let i = 1; i < U.length; i++) { if (U[i] - U[i - 1] < 2e-4) continue; const m = (U[i] + U[i - 1]) / 2, at = (s, u) => mix(s[1], s[3], clamp((u - s[0]) / (s[2] - s[0] || 1), 0, 1)); let lo = null, hi = null, zl = Infinity, zh = -Infinity; for (const s of S) { if (s[0] > m || s[2] < m || s[2] - s[0] < 1e-5) continue; const z = at(s, m)[h.up]; if (z < zl) { zl = z; lo = s; } if (z > zh) { zh = z; hi = s; } } if (!lo || zh - zl < 1e-4) continue;
        const q = [at(lo, U[i - 1]), at(lo, U[i]), at(hi, U[i]), at(hi, U[i - 1])]; [[0, 1, 2], [0, 2, 3]].forEach((k) => { const p = k.map((j) => q[j]), g = cross(sub(p[1], p[0]), sub(p[2], p[0])); if (Math.hypot(...g) < 1e-12) return; const good = g[0] * h.n[0] + g[1] * h.n[1] + g[2] * h.n[2] > 0; caps.push({ p: good ? p : [p[0], p[2], p[1]], n: null, c: col, t: -1 }); }); }
    });
    return { in: IN.concat(caps), out: OUT.concat(caps.map((t) => ({ p: [t.p[0], t.p[2], t.p[1]], n: null, c: t.c, t: -1 }))) };
  }
  /** front and back edge of a surface at the place s along it (ax: 1 = a wing, along y; 2 = a fin, along z) */
  function edges(T, ax, s) { let a = Infinity, b = -Infinity, za = 0, zb = 0; const o = ax === 1 ? 2 : 1; T.forEach((t) => { for (let i = 0; i < 3; i++) { const p = t.p[i], q = t.p[(i + 1) % 3]; if ((p[ax] - s) * (q[ax] - s) > 0 || p[ax] === q[ax]) continue; const k = (s - p[ax]) / (q[ax] - p[ax]), x = lerp(p[0], q[0], k), z = lerp(p[o], q[o], k); if (x < a) { a = x; za = z; } if (x > b) { b = x; zb = z; } } }); return { le: a, te: b, c: b - a, z: (za + zb) / 2, zle: za, zte: zb }; }
  /** a region of a wing from s0 to s1 (both on the same side): behind the line x0 → x1 (front = true: in front of it) */
  function region(ax, s0, s1, x0, x1, front) {
    const l = s1 - s0, line = (p) => lerp(x0, x1, (p[ax] - s0) / l), k = (x1 - x0) / l, w = Math.hypot(1, k), sg = front ? -1 : 1, lo = Math.min(s0, s1), hi = Math.max(s0, s1), up = ax === 1 ? 2 : 1, along = [0, 0, 0], nx = [0, 0, 0], e = [0, 0, 0]; along[0] = k / w; along[ax] = 1 / w; nx[0] = -sg / w; nx[ax] = sg * k / w; e[ax] = 1;
    return [{ f: (p) => sg * (p[0] - line(p)) / w, u: along, up, n: nx }, { f: (p) => p[ax] - lo, u: [1, 0, 0], up, n: e.map((v) => -v) }, { f: (p) => hi - p[ax], u: [1, 0, 0], up, n: e }];
  }

  /* ================================ the parts ================================ */
  /** triangles -> parts, one for each colour and picture */
  function pack(name, k, T, q) { const by = new Map(); T.forEach((t) => { const id = t.t + "|" + t.c; let b = by.get(id); if (!b) by.set(id, b = []); b.push(t); }); return [...by.values()].map((L) => { const n = L.length, pos = new Float64Array(n * 9), round = L.some((t) => t.n), nrm = new Float32Array(n * 9), uv = L[0].t >= 0 ? new Float32Array(n * 6) : null; L.forEach((t, i) => { const g = unit(cross(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0]))); for (let j = 0; j < 3; j++) for (let m = 0; m < 3; m++) { pos[i * 9 + j * 3 + m] = t.p[j][m]; nrm[i * 9 + j * 3 + m] = (t.n && t.n[j] ? t.n[j] : g)[m]; } if (uv) t.uv.forEach((v, j) => { uv[i * 6 + j * 2] = v[0]; uv[i * 6 + j * 2 + 1] = v[1]; }); }); void round; return Object.assign({ k, name, color: L[0].c, alpha: 1, pos, idx: Array.from({ length: n * 3 }, (_, i) => i), nrm, spin: null, moves: {} }, uv ? { uv, tex: L[0].t } : null, q); }); }
  /** the way a joint goes while the slider goes from its first end (wheels down) to the other: a turn with keys [[slider, share]] */
  function byKeys(M, comp, z0) { const J = (M.joints || []).find((j) => j.a === comp), W = (M.slides || []).find((s) => /gear/i.test(s.name || "")), r = J && W && (W.joints || []).find((x) => x.j === J.id); if (!r) return null; const v0 = +J.value || 0, L = r.keys.map(([s, v]) => [s, v - v0]), far = L.reduce((a, q) => (Math.abs(q[1]) > Math.abs(a) ? q[1] : a), 0); if (!far) return null; return { a: unit(J.axis), p: [J.o[0], J.o[1], J.o[2] - z0], ang: far * RAD, keys: L.map(([s, v]) => [s, v / far]) }; }
  /** groups of triangles that hang together */
  function pieces(T) { const id = new Map(), up = [], f = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; }, at = (p) => { const k = Math.round(p[0] * 2e4) + "," + Math.round(p[1] * 2e4) + "," + Math.round(p[2] * 2e4); let i = id.get(k); if (i == null) { i = up.length; up.push(i); id.set(k, i); } return i; }; T.forEach((t) => { const k = t.p.map(at); up[f(k[1])] = f(k[0]); up[f(k[2])] = f(k[0]); }); const by = new Map(); T.forEach((t) => { const r = f(at(t.p[0])); if (!by.has(r)) by.set(r, []); by.get(r).push(t); }); return [...by.values()].map((L) => { const c = [0, 0, 0]; L.forEach((t) => t.p.forEach((p) => p.forEach((v, i) => { c[i] += v / L.length / 3; }))); return { T: L, c }; }); }

  function rig(S) {
    const key = JSON.stringify([S.wing.span, S.ail, S.flap, S.tail, S.fin, S.gear.h, S.gear.wheel, S.body.h, stamp(CUR)].map((q) => (q && typeof q === "object" ? Object.assign({}, q, { stick: 0, d: 0, up: 0 }) : q))); if (KEEP && KEEP.key === key) return KEEP.rig;
    const M = CUR, z0 = LIFT(S), R = read(M, z0), get = (n) => { const q = R.of.get(n); return q && !q.hidden ? q.T : []; }, parts = [], put = (n, k, T, q) => { if (T.length) parts.push(...pack(n, k, T, q)); }, half = S.wing.span / 2, done = new Set();
    const mir = (h, s) => (s > 0 ? h : { a: [h.a[0], -h.a[1], h.a[2]], p: [h.p[0], -h.p[1], h.p[2]], ang: h.ang, ...(h.keys ? { keys: h.keys } : null) });
    // the wings: flaps, slats, ailerons and the plates on top
    let W = get("Wings"), F = new Map(["Fairing", "Fairing 2", "Fairing 3", "Fairing 4"].map((n) => [n, get(n)])); const W0 = W, E = (y) => edges(W0, 1, y), a = S.ail, f = S.flap; done.add("Wings"); F.forEach((_, n) => done.add(n));
    const line = (y0, y1, c) => { const p = E(y0), q = E(y1); return { x0: p.te - c * p.c, x1: q.te - c * q.c, z0: lerp(p.zte, p.zle, c), z1: lerp(q.zte, q.zle, c), c: c * (p.c + q.c) / 2, p, q }; };
    const cutW = (name, k, y0, y1, c, move, front, also) => [1, -1].forEach((s) => { const L = line(y0, y1, c), A = front ? { x0: L.p.le + c * L.p.c, x1: L.q.le + c * L.q.c, z0: L.p.zle, z1: L.q.zle } : L, H = region(1, s * y0, s * y1, A.x0, A.x1, front), mid = [(A.x0 + A.x1) / 2, s * (y0 + y1) / 2, (A.z0 + A.z1) / 2], dir = unit([A.x1 - A.x0, s * (y1 - y0), A.z1 - A.z0]).map((v) => v * s), r = carve(W, H), side = s > 0 ? ", right" : ", left"; W = r.out; let T = r.in; if (also) F.forEach((Q, n) => { const g = carve(Q, H); if (g.in.length) { T = T.concat(g.in); F.set(n, g.out); } }); put(name + side, k, T, { moves: move({ s, a: dir, p: mid, c: L.c }) }); });
    const pivot = (o, d) => [o.p[0], o.p[1], o.p[2] - d];
    if (f.on) { const run = a.on && a.mid ? [["Inner flap", f.from, a.from], ["Outer flap", a.to, f.to]] : [["Flap", f.from, f.to]]; run.forEach(([n, u, v]) => { const y0 = Math.max(u * half, S.body.w / 2 + 0.06); cutW(n, "flap", y0, v * half - 0.012, f.c, (o) => ({ flap: { a: o.a, p: pivot(o, (f.type === "fowler" ? 0.42 : f.type === "slotted" ? 0.2 : 0) * o.c), ang: f.max * RAD } }), false, true); });
      if (f.slat) { const pod = P().podAt ? Math.abs(P().podAt(S).y || S.wing.span * 0.178) : S.wing.span * 0.178; [["Inner slat", S.body.w / 2 + 0.9, pod - 0.95], ["Outer slat", pod + 0.95, half * 0.965]].forEach(([n, y0, y1]) => cutW(n, "flap", y0, y1, 0.11, (o) => ({ flap: { a: o.a, p: pivot(o, 0.5), ang: -24 * RAD, keys: [[0, 0], [0.375, 0.8], [1, 1]] } }), true)); } }
    if (a.on) cutW("Aileron", "ctl", a.from * half + 0.012, a.to * half - 0.012, a.c, (o) => { const up = -a.max * RAD, dn = (a.type === "diff" ? a.max / a.ratio : a.max) * RAD; return o.s > 0 ? { rollR: { a: o.a, p: o.p, ang: up }, rollL: { a: o.a, p: o.p, ang: dn } } : { rollR: { a: o.a, p: o.p, ang: dn }, rollL: { a: o.a, p: o.p, ang: up } }; });
    // the plates on top of the wing: the roll spoilers open with the aileron on the side that goes down, all of them with the speed brake lever
    { const plate = (name, y0, y1, c0, c1, roll) => [1, -1].forEach((s) => { const p = E(y0), q = E(y1), x = (e, c) => e.te - c * e.c, H = region(1, s * y0, s * y1, x(p, c0), x(q, c0)).concat([region(1, s * y0, s * y1, x(p, c1), x(q, c1), true)[0]]); let T = W0.filter((t) => cross(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0]))[2] > 0); H.forEach((h) => { T = T.flatMap((t) => slice(t, h.f)[0]); }); if (!T.length) return; const up = (t, d) => Object.assign({}, t, { c: "#a3abb4", p: t.p.map((v) => [v[0], v[1], v[2] + d]) }), top = T.map((t) => up(t, 0.006)), low = T.map((t) => { const u = up(t, -0.016); return Object.assign(u, { p: [u.p[0], u.p[2], u.p[1]], n: null }); }), rim = []; H.forEach((h) => T.forEach((t) => { for (let i = 0; i < 3; i++) { const g = t.p[i], b = t.p[(i + 1) % 3]; if (Math.abs(h.f(g)) < 2e-6 && Math.abs(h.f(b)) < 2e-6) { const v = [g, b].flatMap((w) => [[w[0], w[1], w[2] + 0.006], [w[0], w[1], w[2] - 0.016]]); rim.push({ p: [v[0], v[1], v[2]], n: null, c: "#8d959e", t: -1 }, { p: [v[2], v[1], v[3]], n: null, c: "#8d959e", t: -1 }); } } }));
        let z = -1e9; T.forEach((t) => t.p.forEach((v) => { if (Math.abs(H[0].f(v)) < 2e-6) z = Math.max(z, v[2]); })); const P0 = [(x(p, c0) + x(q, c0)) / 2, s * (y0 + y1) / 2, z], d = unit([x(q, c0) - x(p, c0), s * (y1 - y0), q.z - p.z]).map((v) => v * s), h = (g) => ({ a: d, p: P0, ang: -g * RAD }), m = {}; if (roll && a.roll) m[s > 0 ? "rollR" : "rollL"] = h(Math.min(35, a.max * 1.2)); m.spoil = h(roll ? 50 : 40); put(name + (s > 0 ? ", right" : ", left"), "ctl", top.concat(low, rim).map((t) => Object.assign(t, { t: -1, uv: undefined })), { moves: m, hand: !roll }); });
      const c = f.on ? f.c : 0.26, r = P().ROLL || [0.5, 0.8], n = 3, y0 = r[0] * half, y1 = Math.min(r[1], f.to) * half; for (let i = 0; i < n; i++) plate("Roll spoiler " + (i + 1), lerp(y0, y1, i / n) + 0.02, lerp(y0, y1, (i + 1) / n) - 0.02, c + 0.17, c + 0.012, true); plate("Speed brake 1", 0.178 * half, 0.25 * half, c + 0.13, c + 0.012, false); plate("Speed brake 2", 0.253 * half, 0.3235 * half, c + 0.13, c + 0.012, false); }
    put("Wing", "wing", W); F.forEach((T, n) => put(n === "Fairing" ? "Flap fairing 1" : n.replace("Fairing", "Flap fairing"), "wing", T));
    // the tail
    { const t = S.tail; let H = get("Tailplane"); const H0 = H; done.add("Tailplane"); if (H.length && !t.all) [1, -1].forEach((s) => { const y0 = 1.25, y1 = t.span / 2 - 0.25, p = edges(H0, 1, y0), q = edges(H0, 1, y1), c = t.c, x0 = p.te - c * p.c, x1 = q.te - c * q.c, r = carve(H, region(1, s * y0, s * y1, x0, x1)), d = unit([x1 - x0, s * (y1 - y0), q.z - p.z]).map((v) => v * s), at = [(x0 + x1) / 2, s * (y0 + y1) / 2, (p.z + q.z) / 2]; H = r.out; put("Elevator" + (s > 0 ? ", right" : ", left"), "ctl", r.in, { moves: { pull: { a: d, p: at, ang: -t.max * RAD }, push: { a: d, p: at, ang: t.max * RAD } } }); }); put("Tailplane", "tail", H); }
    { const q = S.fin; let V = get("Fin"); const V0 = V; done.add("Fin"); if (V.length) { let lo = Infinity, hi = -Infinity; V0.forEach((t) => t.p.forEach((p) => { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); })); const s0 = lo + 0.09 * (hi - lo), s1 = hi - 0.05 * (hi - lo), a0 = edges(V0, 2, s0), a1 = edges(V0, 2, s1), x0 = a0.te - q.c * a0.c, x1 = a1.te - q.c * a1.c, r = carve(V, region(2, s0, s1, x0, x1)), d = unit([x1 - x0, 0, s1 - s0]), at = [(x0 + x1) / 2, 0, (s0 + s1) / 2]; V = r.out; put("Rudder", "ctl", r.in, { moves: { yawR: { a: d, p: at, ang: q.max * RAD }, yawL: { a: d, p: at, ang: -q.max * RAD } } }); } put("Fin", "fin", V); }
    // the fans, one on each side
    { const T = get("Fans"); done.add("Fans"); [1, -1].forEach((s) => { const Q = T.filter((t) => t.p[0][1] * s > 0); if (!Q.length) return; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; Q.forEach((t) => t.p.forEach((p) => p.forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }))); put("Fan" + (s > 0 ? ", right" : ", left"), "eng", Q, { spin: { at: lo.map((v, i) => (v + hi[i]) / 2) } }); }); }
    // everything else as it was drawn: what hangs on the landing gear moves by its own joint
    const C = new Map((M.comps || []).map((c) => [c.id, c])), chain = (id) => { const L = []; while (id != null && C.has(id) && L.length < 20) { L.push(C.get(id)); id = C.get(id).parent; } return L; }, isIn = (id, n) => chain(id).some((c) => c.name === n), LAMP = { "Red nav light": "navL", "Green nav light": "navR", "Left strobe": "strobeL", "Right strobe": "strobeR", "White tail light": "tail", "Top beacon": "beacon", "Belly beacon": "beacon", "Landing lights": "landL1", "Taxi and take-off lights": "landR1" }, inner = [];
    R.of.forEach((q, n) => {
      if (done.has(n) || q.hidden || !q.T.length || isIn(q.comp, "Fuel tanks")) return; if (isIn(q.comp, "Cockpit") || isIn(q.comp, "Cabin")) { inner.push([n, q]); return; }
      const mv = byKeys(M, q.comp, z0), wheel = isIn(q.comp, "Landing gear"), glass = /glass/i.test(n) && !/light/i.test(n), k = LAMP[n] ? "light" : wheel ? "gear" : isIn(q.comp, "Engines") ? "eng" : "body"; put(n === "Cockpit glass" ? "Window" : n, k, q.T, Object.assign({}, mv ? { moves: { gear: mv } } : null, LAMP[n] ? { light: LAMP[n] } : null, glass ? { alpha: 0.55, clear: true } : null));
    });
    const box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; parts.forEach((p) => { for (let i = 0; i < p.pos.length; i++) { const k = i % 3; box.min[k] = Math.min(box.min[k], p.pos[i]); box.max[k] = Math.max(box.max[k], p.pos[i]); } }); void mir;
    KEEP = { key, rig: { parts, box, up: z0, drawn: true, pics: R.pics }, R, inner, z0 }; return KEEP.rig;
  }

  /* ================================ the cockpit ================================ */
  // what the live screens show instead
  const COVERED = new Set(["Sky", "Earth", "Screen lines", "Pitch lines", "Screen words", "Yellow marks", "Engine page words", "Door page", "Door page middle", "Yellow words", "Captain's needles", "Airspeed ticks", "Altimeter ticks", "Bearing ticks", "Counters", "Engine ticks", "Engine digits", "Engine needles", "Engine gauges"]);
  const WHEEL = (n) => /^(Yoke($| )|Control columns$|Column screws$)/.test(n), MOVES = new Set(["Lever stems", "Lever handles", "Gear lever stem", "Gear lever wheel"]);
  // the pieces of the board's drawing (ppgauges.js PITS.a310) and where on the drawn panel they are: middle across, bottom and top of the drawn screen
  const SCR = { pfdl: [-0.6245, 5.098, 5.255, 0.163], navl: [-0.6245, 4.908, 5.065, 0.163], pfdr: [0.603, 5.098, 5.255, 0.163], navr: [0.603, 4.908, 5.065, 0.163], engp: [-0.1815, 4.885, 5.042, 0.163], sysp: [0.1615, 4.885, 5.042, 0.163], dials: [-0.0095, 4.906, 5.249, 0.134], asil: [-0.783, 5.148, 5.236, 0.088], altl: [-0.467, 5.148, 5.236, 0.088], hdgl: [-0.467, 4.949, 5.037, 0.088], vsil: [-0.4665, 5.056, 5.128, 0.072], asir: [0.4455, 5.148, 5.236, 0.088], altr: [0.761, 5.148, 5.236, 0.088], hdgr: [0.761, 4.949, 5.037, 0.088], vsir: [0.761, 5.056, 5.128, 0.072] };
  function cockpit(S, panel) {
    rig(S); const { inner, z0, R } = KEEP, M = CUR, parts = [], put = (n, T, q) => { if (T.length) parts.push(...pack(n, "cockpit", T, q)); }, piece = (n) => { const q = R.of.get(n); return q && !q.hidden ? pieces(q.T) : []; };
    // the panel leans: its face at the height z (read off the drawn screens)
    const face = (z) => 2.4585 + (5.255 - z) * (2.5525 - 2.4585) / (5.255 - 4.908), up = unit([face(5.2) - face(5.0), 0, 0.2]), nf = cross([0, 1, 0], up);
    const FC = G().PITS.a310 ? G().PITS.a310.faces : [], faces = FC.filter((f) => SCR[f.id]).map((f) => { const [y, a, b, w] = SCR[f.id], z = (a + b) / 2; return { id: f.id, x: f.x, y: f.y, w: f.w, h: f.h, c: [face(z) + nf[0] * 0.0045, y, z - z0 + nf[2] * 0.0045], right: [0, 1, 0], up, W: w, H: (b - a) / up[2] }; });
    const yk = (s) => { const y = s * 0.614, piv = R.of.has("Yoke plate") ? [2.871, y, 5.1 - z0] : [2.857, y, 5.155 - z0], base = [2.85, y, 4.3 - z0]; return { roll: { rollR: { a: [1, 0, 0], p: piv, ang: -1.25 }, rollL: { a: [1, 0, 0], p: piv, ang: 1.25 } }, tilt: { pull: { a: [0, 1, 0], p: base, ang: 0.15 }, push: { a: [0, 1, 0], p: base, ang: -0.1 } } }; };
    inner.map(([n]) => n).filter(WHEEL).forEach((n) => { const q = R.of.get(n); if (!q || q.hidden) return; [-1, 1].forEach((s) => { const T = q.T.filter((t) => t.p[0][1] * s > 0), m = yk(s); put(n + (s < 0 ? ", left" : ", right"), T, { moves: !/^Yoke/.test(n) ? m.tilt : Object.assign({}, m.roll, m.tilt), grab: "yoke" }); }); });
    // the levers: throttles in the middle, speed brake on the left, flaps on the right, the two fuel levers behind
    const LEV = (y) => (Math.abs(y + 0.0365) < 0.02 || Math.abs(y - 0.022) < 0.02 ? "thr" : y < -0.1 ? "brake" : y > 0.12 ? "flap" : ""), turned = (T, a) => { const c = Math.cos(a), s = Math.sin(a), px = 2.99, pz = 4.62 - z0, rt = (v) => [px + (v[0] - px) * c + (v[2] - pz) * s, v[1], pz - (v[0] - px) * s + (v[2] - pz) * c]; return T.map((t) => Object.assign({}, t, { p: t.p.map(rt), n: null })); }, piv = (y) => [2.99, y, 4.62 - z0];
    ["Lever stems", "Lever handles"].forEach((n) => piece(n).forEach((q) => { const k = q.c[0] > 3.08 ? "" : LEV(q.c[1]); if (k === "thr") put("Thrust lever", turned(q.T, 0.32), { moves: { throttle: { a: [0, 1, 0], p: piv(q.c[1]), ang: -0.85 } }, grab: "throttle" }); else if (k === "flap") put("Flap lever", q.T, { moves: { flap: { a: [0, 1, 0], p: [2.93, q.c[1], 4.62 - z0], ang: 0.75 } }, grab: "flaplever" }); else if (k === "brake") put("Speed brake lever", q.T, { moves: { spoil: { a: [0, 1, 0], p: [2.93, q.c[1], 4.62 - z0], ang: 0.7 } } }); else put("Fuel lever", q.T); }));
    ["Gear lever stem", "Gear lever wheel"].forEach((n) => { const q = R.of.get(n); if (q && !q.hidden) put("Gear lever", q.T, { moves: { gear: { slide: up.map((v) => v * 0.055) } }, grab: "gearlever" }); });
    const still = inner.filter(([n]) => !MOVES.has(n) && !WHEEL(n) && !COVERED.has(n)); still.forEach(([n, q]) => put(n, q.T, /^(Lettering|Button words|Amber words|Green words)/.test(n) ? { fine: true } : null));
    // the second seat: drawn once, standing twice
    const CM = new Map((M.comps || []).map((c) => [c.id, c])), inPit = (id) => { for (let k = 0; id != null && CM.has(id) && k < 20; k++) { if (CM.get(id).name === "Cockpit") return true; id = CM.get(id).parent; } return false; };
    (M.inst || []).forEach((I) => { const D = IN().placeOf(M, I); if (!D || I.hidden || (I.in != null && !inPit(I.in))) return; const own = new Set(); const C = new Map((M.comps || []).map((c) => [c.id, c])), walk = (id) => { own.add(id); C.forEach((c) => { if (c.parent === id) walk(c.id); }); }; walk(I.of); const at = (v) => { const q = [v[0], v[1], v[2] + z0], r = [0, 1, 2].map((i) => D.R[i][0] * q[0] + D.R[i][1] * q[1] + D.R[i][2] * q[2] + D.t[i]); r[2] -= z0; return r; }, tn = (v) => [0, 1, 2].map((i) => D.R[i][0] * v[0] + D.R[i][1] * v[1] + D.R[i][2] * v[2]); R.of.forEach((q, n) => { if (q.hidden || !own.has(q.comp)) return; put(n + ", " + (I.name || "2"), q.T.map((t) => Object.assign({}, t, { p: t.p.map(at), n: t.n && t.n.map((v) => v && tn(v)) }))); }); });
    const eye = [3.42, -0.6, 5.56 - z0], to = (p, z) => { const d = sub(p, eye); return { a: Math.atan2(-d[1], -d[0]), e: Math.atan2(d[2], Math.hypot(d[0], d[1])) + 0.2, z }; };
    return { eye, k: 1, board: { c: [face(5.08), 0, 5.08 - z0], right: [0, 1, 0], up, w: 1.78, h: 0.36 }, faces, parts, sort: "yoke", drawn: true, looks: { radios: to([3.3, 0, 4.69 - z0], 0.5), levers: to([2.98, 0, 4.76 - z0], 0.5), breakers: to([3.3, 0, 6.15 - z0], 0.75), fuel: to([2.7, 0, 4.82 - z0], 0.35) } };
  }
  /** the big pieces of the cockpit, for somebody who looks in through the windscreen */
  const rough = (S, K) => { void S; return K.parts.filter((p) => p.pos.length / 9 < 900 && !p.fine && !Object.keys(p.moves).length && !/knob|button|words|lines|needle|light|key/i.test(p.name)); };

  function lights(S, L) {
    if (!on(S)) return L; rig(S); const at = {}; KEEP.rig.parts.forEach((p) => { if (!p.light) return; const T = p.pos, add = (id, f) => { const c = [0, 0, 0]; let n = 0; for (let i = 0; i < T.length; i += 3) if (f(T[i + 1])) { c[0] += T[i]; c[1] += T[i + 1]; c[2] += T[i + 2]; n++; } if (n && !at[id]) at[id] = c.map((v) => v / n); }; if (p.name === "Landing lights") { add("landL1", (y) => y < 0); add("landR1", (y) => y > 0); } else if (p.name === "Taxi and take-off lights") { add("landL2", (y) => y < 0); add("landR2", (y) => y > 0); } else if (p.name !== "Belly beacon") add(p.light, () => true); });
    return L.filter((l) => l.kind !== "land" || at[l.id]).map((l) => (at[l.id] ? Object.assign({}, l, { at: at[l.id], r: l.r * (l.kind === "land" ? 1 : 0.8) }) : l));
  }
  const api = { use, on, fits, rig, cockpit, rough, lights, carve, region, edges, slice, pieces, COVERED, SCR, state: () => KEEP, model: () => CUR };
  if (node) module.exports = api; if (root && typeof root === "object") root.PPAeroDrawn = api;
  const doc = root.document; if (node || !doc) return;

  /* ================================ in the page: the pictures on it ================================ */
  const COAT = new Map(), IMG = new Map();
  const image = (src) => { if (!IMG.has(src)) IMG.set(src, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { IMG.delete(src); ok(null); }; i.src = root.PPProject.urlOf(src); })); return IMG.get(src); };
  /** the picture over the colour the drawing has there (a livery may be see-through) */
  async function sheet(pic, base, w, h) { const i = await image(pic.src), c = doc.createElement("canvas"); if (!i) return null; c.width = w || i.naturalWidth; c.height = h || i.naturalHeight; const g = c.getContext("2d"); g.fillStyle = base || "#f4f4f4"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(i, 0, 0, c.width, c.height); return c; }
  function coat(T, pic, base) { const k = pic.src + "|" + base, had = COAT.get(k); if (had) return had; const m = new T.MeshStandardMaterial({ color: base, roughness: 0.32, metalness: 0, side: T.DoubleSide }); COAT.set(k, m); m.userData.ready = sheet(pic, base).then((c) => { if (!c) return; const t = new T.CanvasTexture(c); if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.color.set("#ffffff"); m.needsUpdate = true; }); return m; }
  /** for the flight simulator: PNG files with sides it can halve (4096 x 2048 …), in the order of rig().pics */
  async function sheets(S) { const A = rig(S), out = []; for (let i = 0; i < A.pics.length; i++) { const p = A.parts.find((q) => q.tex === i), a = A.pics[i].aspect, h = a > 2.9 ? 1024 : 2048; const c = p ? await sheet(A.pics[i], p.color, 4096, h) : null; out.push(c ? await new Promise((ok) => c.toBlob(async (b) => { c.width = c.height = 1; ok(b ? new Uint8Array(await b.arrayBuffer()) : null); }, "image/png")) : null); } return out; }
  /** once every picture is there */
  const ready = (S) => { const A = rig(S); return Promise.all(A.pics.map((q) => image(q.src))).then(() => Promise.all([...COAT.values()].map((m) => m.userData.ready))); };
  root.PPAeroDrawnView = { coat, sheets, ready, sheet };
})(typeof window !== "undefined" ? window : globalThis);
