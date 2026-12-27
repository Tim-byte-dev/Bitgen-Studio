/* bitGen Studio — ext/pushpulldock/pppanel.js (3.558.0): ✂ A PANEL TO LASER CUT OR 3D PRINT (window.PPPanel / require()).
 *
 * Tim (27 Dec): "is it possible to make the cockpit 3d printable or lasercut for sim panels?" - yes: a real panel is a flat board with openings
 * for the displays and gauges, round holes for the shafts of knobs and switches, and engraved words. All of it is in the drawing already: the board
 * is a flat face, and what stands on it says where the openings are.
 *   frame(n, p)               the board seen from the front: u right, w up
 *   boards(tris, fr)          the flat faces on the frame's plane -> [{o, h}] outlines with holes (mm)
 *   things(bodies, fr, B)     what stands on them -> [{name, kind, h, foot {o, h}, c, d}]; kindOf: cut · hole · mark · line · off
 *   plan(o)                   {boards, things, modes, ...} -> pieces that fit the bed: {poly, holes, marks, lines, w, h} (splits run where they cross least)
 *   pack(pieces, W, H)        the pieces on sheets
 *   svg(sheet) / dxf(sheet)   CUT (red), ENGRAVE (black, filled), SCORE (blue); 1:1 mm
 *   solid(piece, o)           the board as a closed body {plate, letters}: words sunk in, or flush in a second colour
 * All in mm. Pure - Node: scripts/test-panel558.js. The window: PPPanel.open(). */
(function (root) {
  "use strict";
  const req = (p) => { try { return typeof require === "function" ? require(p) : null; } catch (e) { return null; } };
  const SP = () => root.PPSplit || req("./ppsplit.js"), PC = () => root.polygonClipping || req("../../static/vendor/polygon-clipping.umd.min.js");
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  const r4 = (x) => Math.round(x * 1e4) / 1e4;
  function frame(n0, p) { const n = unit(n0), up = Math.hypot(n[0], n[1]) > 0.02 ? [0, 0, 1] : null, u = up ? unit(cross(up, n)) : [1, 0, 0]; return { n, u, w: cross(n, u), p }; }
  const flat = (fr, q) => { const d = sub(q, fr.p); return [dot(d, fr.u), dot(d, fr.w), dot(d, fr.n)]; };
  const bb = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; P.forEach((p) => { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; }); return [a, b, c, d]; };
  const meet = (a, b, g) => a[0] < b[2] + g && b[0] < a[2] + g && a[1] < b[3] + g && b[1] < a[3] + g;
  const inShape = (p, s) => SP().inPoly(p, s.o) && !s.h.some((h) => SP().inPoly(p, h));
  /** triangles (as point ids) -> their outer edges as loops, seen from the front counter-clockwise outside */
  function rim(T, at) {
    const E = new Map(); T.forEach((q) => { for (let i = 0; i < 3; i++) { const a = q[i], b = q[(i + 1) % 3], k = b + "_" + a; if (E.has(k)) E.delete(k); else E.set(a + "_" + b, [a, b]); } });
    const nx = new Map(); E.forEach(([a, b]) => { if (!nx.has(a)) nx.set(a, []); nx.get(a).push(b); }); const loops = [];
    for (const [a, L] of nx) while (L.length) { const l = [a]; let b = L.shift(), g = 0; while (b !== a && b != null && g++ < 1e6) { l.push(b); const N = nx.get(b); b = N && N.length ? N.shift() : null; } if (b === a && l.length > 2) loops.push(l.map(at)); }
    return loops;
  }
  /** points on a straight run taken out */
  function lean(P, near, off) { const out = []; for (let i = 0; i < P.length; i++) { const a = out.length ? out[out.length - 1] : P[(i - 1 + P.length) % P.length], b = P[i], c = P[(i + 1) % P.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < (near || 1e-4)) continue; if (l > 1e-6 && Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l < (off || 2e-4) && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0) continue; out.push([b[0], b[1]]); } return out; }
  /** loops -> shapes {o (counter-clockwise), h [clockwise]} */
  function shapes(loops) {
    const L = loops.map((l) => lean(l)).filter((l) => l.length > 2).map((P) => ({ P, a: SP().area2(P) })).filter((x) => Math.abs(x.a) > 1e-3), O = L.filter((x) => x.a > 0).map((x) => ({ o: x.P, h: [], a: x.a, b: bb(x.P) }));
    L.filter((x) => x.a < 0).forEach((x) => { const b = bb(x.P), q = O.filter((s) => s.a > -x.a && meet(s.b, b, 0) && (SP().inPoly(x.P[0], s.o) || SP().inPoly(x.P[Math.floor(x.P.length / 2)], s.o))).sort((p, r) => p.a - r.a)[0]; if (q) q.h.push(x.P); });
    return O.map((s) => ({ o: s.o, h: s.h }));
  }
  const toPC = (s) => [s.o].concat(s.h).map((l) => l.map((p) => [r4(p[0]), r4(p[1])]));
  const fromPC = (mp) => (mp || []).map((p) => { const L = p.map((r) => { const l = r.slice(0, -1); return l; }); const o = SP().area2(L[0]) >= 0 ? L[0] : L[0].slice().reverse(); return { o, h: L.slice(1).map((h) => (SP().area2(h) <= 0 ? h : h.slice().reverse())) }; }).filter((s) => s.o.length > 2 && Math.abs(SP().area2(s.o)) > 1e-3);
  const op = (k, a, ...b) => { try { return fromPC(PC()[k](a.map(toPC), ...b.map((x) => x.map(toPC)))); } catch (e) { return null; } };
  /** a round outline -> {c, r} | null */
  function round(P) {
    if (P.length < 10) return null; const b = bb(P), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], r = (b[2] - b[0] + b[3] - b[1]) / 4; if (Math.abs(b[2] - b[0] - (b[3] - b[1])) > r * 0.03) return null;
    const D = P.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])); if (Math.max(...D) - Math.min(...D) > r * 0.03) return null; return { c, r: Math.max(...D) };
  }
  const ring = (c, r, n) => Array.from({ length: n || 48 }, (_, i) => { const a = i / (n || 48) * 2 * Math.PI; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });
  /** an outline grown by g (corners kept, no spike longer than twice g) */
  function grow(P, g) {
    if (!g) return P; const n = P.length, L = P.map((a, i) => { const b = P[(i + 1) % n], d = unit([b[0] - a[0], b[1] - a[1]]); return { p: [a[0] + d[1] * g, a[1] - d[0] * g], q: [b[0] + d[1] * g, b[1] - d[0] * g], d }; }), out = [];
    for (let i = 0; i < n; i++) { const a = L[(i - 1 + n) % n], b = L[i], x = a.d[0] * b.d[1] - a.d[1] * b.d[0]; if (Math.abs(x) < 1e-6) { out.push(b.p); continue; } const t = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / x, m = [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t]; if (Math.hypot(m[0] - P[i][0], m[1] - P[i][1]) > Math.abs(g) * 2) out.push(a.q, b.p); else out.push(m); }
    return out;
  }
  /** a body's triangles on the frame's plane, facing you -> shapes */
  function boards(bodies, fr) {
    const out = []; bodies.forEach((b) => {
      const q = b.v.map((p) => flat(fr, p)), T = b.t.filter((t) => t.every((i) => Math.abs(q[i][2]) < 0.05) && faces(q, t, -1)); if (T.length) out.push(...shapes(rim(T, (i) => q[i])));
    }); return out.sort((a, b) => Math.abs(SP().area2(b.o)) - Math.abs(SP().area2(a.o)));
  }
  /** does a triangle look at you? A wall seen edge-on, a hair out of square, does not. A needle-thin one has no direction of its own: it counts when it lies flat
   *  in the upper half (left out, a letter's outline had a crack there and the letter was lost) */
  function faces(q, t, mid) {
    const [x, y, z] = t.map((i) => q[i]), a = sub(y, x), b = sub(z, x), c = cross(a, b), l = Math.hypot(c[0], c[1], c[2]), long = Math.max(Math.hypot(...a), Math.hypot(...b), Math.hypot(z[0] - y[0], z[1] - y[1], z[2] - y[2]));
    const h = l / (long || 1); if (h > 0.06) return c[2] > Math.max(0.05, 0.03 / h) * l; return Math.max(x[2], y[2], z[2]) - Math.min(x[2], y[2], z[2]) < 0.01 && x[2] > mid;
  }
  /** its outline from the front */
  function foot(b, q, mid) { const T = b.t.filter((t) => faces(q, t, mid)), S = shapes(rim(T, (i) => q[i])); if (S.length < 2) return S; return op("union", [S[0]], ...S.slice(1).map((s) => [s])) || S; }
  /** what stands on the boards: whole on one of them, starting within 12 mm of it and no higher than 160 mm */
  function things(bodies, fr, B, but) {
    const box = B.map((s) => bb(s.o)), out = [];
    bodies.forEach((b) => {
      if (but && but(b)) return; let lo = Infinity, hi = -Infinity; const q = b.v.map((p) => { const f = flat(fr, p); if (f[2] < lo) lo = f[2]; if (f[2] > hi) hi = f[2]; return f; });
      if (lo > 12 || hi < 0.02 || hi > 160 || lo < -60) return; const x = bb(q), k = box.findIndex((s, i) => x[0] > s[0] - 1 && x[1] > s[1] - 1 && x[2] < s[2] + 1 && x[3] < s[3] + 1 && SP().inPoly([(x[0] + x[2]) / 2, (x[1] + x[3]) / 2], B[i].o)); if (k < 0) return;
      const F = foot(b, q, (lo + hi) / 2); if (!F.length) return; F.sort((s, t) => SP().area2(t.o) - SP().area2(s.o));
      out.push({ name: b.name, gid: b.gid, col: b.col, board: k, lo, hi, h: hi - Math.max(lo, 0), box: x, c: [(x[0] + x[2]) / 2, (x[1] + x[3]) / 2], w: x[2] - x[0], d: x[3] - x[1], foot: F });
    });
    // slim = how wide its strokes are: a letter, a needle, a tick; a plate carries a screen, a gauge or a knob: its outline is a line, not an opening
    out.forEach((t) => { let a = 0, l = 0; t.foot.forEach((f) => [f.o].concat(f.h).forEach((p) => { a += SP().area2(p); p.forEach((q, i) => { const r = p[(i + 1) % p.length]; l += Math.hypot(r[0] - q[0], r[1] - q[1]); }); })); t.slim = l ? 2 * a / l : 0; t.thin = t.hi - t.lo; });
    const real = out.filter((t) => t.thin > 1.2 && t.slim > 4), by = new Map(); out.forEach((t) => { if (!by.has(t.name)) by.set(t.name, []); by.get(t.name).push(t); });
    out.forEach((t) => { const A = t.w * t.d; t.on = A < 1500 || t.thin > Math.min(t.w, t.d) * 0.2 ? 0 : real.filter((r) => r !== t && r.name !== t.name && r.hi > t.hi + 0.3 && r.w * r.d < A * 0.92 && r.box[0] > t.box[0] - 0.5 && r.box[1] > t.box[1] - 0.5 && r.box[2] < t.box[2] + 0.5 && r.box[3] < t.box[3] + 0.5).length; });
    const list = [...by].map(([name, L]) => { const n = L.length, half = (f) => L.filter(f).length * 2 > n, s = L.map((t) => Math.min(t.w, t.d)).sort((a, b) => a - b)[Math.floor(n / 2)];
      const kind = half((t) => t.on > 0) ? "line" : half((t) => t.thin <= 1.7 && t.slim <= 4) ? "mark" : half((t) => t.thin >= 7 && Math.min(t.w, t.d) <= 48 && t.thin > Math.min(t.w, t.d) * 0.28) ? "hole" : "cut";
      return { name, n, kind, size: s, col: L[0].col, high: Math.max(...L.map((t) => t.hi)) }; });
    return { items: out, list };
  }
  const KINDS = [["cut", "✂ Cut it out"], ["hole", "⌀ Round hole"], ["mark", "✎ Engrave"], ["line", "┄ Outline only"], ["off", "Leave out"]];
  const DEF = { gap: 0.3, hole: 7, screw: 4, inset: 8, t: 3, deep: 0.6, letters: "sunk", W: 310, H: 250, ink: "#f2f2ea" };
  /** the openings: round ones stay round, one inside another goes, touching ones become one */
  function openings(L) {
    let O = L.map((x) => Object.assign({ b: bb(x.o) }, x)).sort((a, b) => (b.b[2] - b.b[0]) * (b.b[3] - b.b[1]) - (a.b[2] - a.b[0]) * (a.b[3] - a.b[1])); const out = [];
    O.forEach((x) => {
      const near = out.filter((y) => meet(x.b, y.b, 0)); if (near.some((y) => x.o.every((p) => SP().inPoly(p, y.o)))) return;
      const hit = near.filter((y) => x.o.some((p) => SP().inPoly(p, y.o)) || y.o.some((p) => SP().inPoly(p, x.o)) || crossing(x.o, y.o)); if (!hit.length) { out.push(x); return; } const ax = Math.abs(SP().area2(x.o)); if (hit.some((y) => ax < 0.35 * Math.abs(SP().area2(y.o)))) return;   // a lamp or a word that sticks out of its button: no notch
      const U = op("union", [{ o: x.o, h: [] }], ...hit.map((y) => [{ o: y.o, h: [] }])); if (!U) { out.push(x); return; }
      hit.forEach((y) => out.splice(out.indexOf(y), 1)); U.forEach((s) => out.push({ o: s.o, b: bb(s.o), board: x.board }));
    }); return out;
  }
  function crossing(P, Q) { const s = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; for (let j = 0; j < Q.length; j++) { const c = Q[j], d = Q[(j + 1) % Q.length]; if (s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0) return true; } } return false; }
  /** where to cut a length into pieces of at most `bed`: as few as can be, each cut where it crosses the least */
  function lines(a, b, bed, cost) {
    const n = Math.max(1, Math.ceil((b - a) / bed - 1e-6)), out = []; let p = a;
    for (let i = 1; i < n; i++) { const lo = Math.max(p + Math.min(20, bed / 4), b - (n - i) * bed), hi = p + bed, mid = a + (b - a) * i / n; let best = null; for (let x = lo; x <= hi + 1e-9; x += Math.max(0.5, (hi - lo) / 600)) { const c = cost(x) + Math.abs(x - mid) * 0.02; if (!best || c < best.c) best = { x, c }; } if (!best) best = { x: hi }; out.push(best.x); p = best.x; }
    return out;
  }
  function plan(o) {
    const s = Object.assign({}, DEF, o), mode = (t) => { const m = (s.modes || {})[t.name]; return m || { kind: "off" }; }, pieces = [], th = s.things || [];
    let O = []; th.forEach((t) => { const m = mode(t); if (m.kind === "cut") t.foot.slice(0, 1).forEach((f) => { const c = round(f.o); O.push(c ? { o: ring(c.c, c.r + s.gap), c: c.c, r: c.r + s.gap, board: t.board } : { o: grow(f.o, s.gap), board: t.board }); }); else if (m.kind === "hole") { const r = (m.d || s.hole) / 2; O.push({ o: ring(t.c, r), c: t.c, r, board: t.board }); } });
    O = openings(O);
    const M = [], S = []; th.forEach((t) => { const m = mode(t); if (m.kind !== "mark" && m.kind !== "line") return; const near = O.filter((x) => meet(x.b, t.box, 0.3));
      if (near.some((x) => t.foot.every((f) => f.o.every((p) => SP().inPoly(p, x.o))))) return;
      if (m.kind === "line") { S.push({ o: t.foot[0].o, b: bb(t.foot[0].o), board: t.board }); return; }
      const F = near.length ? op("difference", t.foot, near.map((x) => ({ o: grow(x.o, 0.25), h: [] }))) || [] : t.foot; M.push(...F.map((f) => Object.assign({ b: bb(f.o), board: t.board }, f))); });
    (s.boards || []).forEach((B, k) => {
      const box = bb(B.o), mine = O.filter((x) => meet(x.b, box, 0) && inShape([(x.b[0] + x.b[2]) / 2, (x.b[1] + x.b[3]) / 2], B)), mk = M.filter((x) => x.o.every((p) => inShape(p, B)) && meet(x.b, box, 0)), ln = S.filter((x) => meet(x.b, box, 0));
      if (!mine.length && !mk.length && !ln.length && s.boards.length > 1 && (box[2] - box[0]) * (box[3] - box[1]) < 100) return;
      const fits = (w, h) => w <= s.W + 1e-6 && h <= s.H + 1e-6, W0 = box[2] - box[0], H0 = box[3] - box[1], turn = !fits(W0, H0) && (fits(H0, W0) || Math.ceil(W0 / s.H) * Math.ceil(H0 / s.W) < Math.ceil(W0 / s.W) * Math.ceil(H0 / s.H)), bw = turn ? s.H : s.W, bh = turn ? s.W : s.H;
      const cost = (i, lim) => (x) => { let c = 0; mine.concat(mk.map((m) => ({ b: m.b, f: 0.5 }))).forEach((q) => { if (q.b[i] < x + 0.6 && q.b[i + 2] > x - 0.6 && (!lim || (q.b[1 - i] < lim[1] && q.b[3 - i] > lim[0]))) c += (q.b[3 - i] - q.b[1 - i]) * (q.f || 1) + 3; }); return c; };
      const xs = [box[0]].concat(lines(box[0], box[2], bw, cost(0)), [box[2]]);
      for (let i = 0; i + 1 < xs.length; i++) { const ys = [box[1]].concat(lines(box[1], box[3], bh, cost(1, [xs[i], xs[i + 1]])), [box[3]]); for (let j = 0; j + 1 < ys.length; j++) {
        const R = [xs[i], ys[j], xs[i + 1], ys[j + 1]], whole = xs.length === 2 && ys.length === 2, inR = (b) => b[0] >= R[0] + 0.05 && b[1] >= R[1] + 0.05 && b[2] <= R[2] - 0.05 && b[3] <= R[3] - 0.05, rect = [{ o: [[R[0], R[1]], [R[2], R[1]], [R[2], R[3]], [R[0], R[3]]], h: [] }];
        const edge = mine.filter((x) => meet(x.b, R, 0) && (!inR(x.b) || !x.o.every((p) => inShape(p, B)))); let P = [{ o: B.o, h: B.h }];
        if (!whole) P = op("intersection", P, rect) || []; if (edge.length) P = op("difference", P, edge.map((x) => ({ o: x.o, h: [] }))) || P;
        const clip = (L) => { const a = []; L.filter((x) => meet(x.b, R, 0)).forEach((x) => { if (whole || inR(x.b)) a.push(x); else a.push(...(op("intersection", [{ o: x.o, h: x.h }], rect) || [])); }); return a; }, mr = clip(mk);
        P.filter((p) => Math.abs(SP().area2(p.o)) > 25).forEach((p) => {
          const b = bb(p.o), holes = mine.filter((x) => !edge.includes(x) && meet(x.b, b, 0) && inShape(x.o[0], p)), pc = { board: k, at: [i, j], of: [xs.length - 1, ys.length - 1], poly: p, holes, marks: mr.filter((m) => inShape(m.o[0], p)), lines: [], x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1], turn };
          const E = edges(p, holes); E.H = holes.map((h) => h.o); ln.filter((x) => meet(x.b, b, 0)).forEach((x) => pc.lines.push(...score(x.o, E, p)));
          pc.sr = s.screw / 2; pc.screws = s.screw > 0 ? screws(pc, s) : []; pieces.push(pc);
        });
      } }
    });
    return { pieces, openings: O.length, marks: M.length };
  }
  const edges = (p, holes) => [].concat(...[p.o].concat(p.h, holes.map((h) => h.o)).map((l) => l.map((a, i) => [a, l[(i + 1) % l.length]])));
  /** a plate's outline as lines on the piece: not over an opening, not along the piece's own edge -> [[points]] */
  function score(o, E, p) {
    const out = [], hs = E.length; let run = null; if (!hs) return out;
    o.forEach((a, i) => {
      const b = o[(i + 1) % o.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), T = [0, 1]; if (l < 1e-6) return;
      E.forEach(([c, d]) => { const ex = d[0] - c[0], ey = d[1] - c[1], x = dx * ey - dy * ex; if (Math.abs(x) < 1e-12) return; const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / x, u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / x; if (t > 1e-6 && t < 1 - 1e-6 && u > -1e-6 && u < 1 + 1e-6) T.push(t); }); T.sort((x, y) => x - y);
      for (let k = 0; k + 1 < T.length; k++) {
        if ((T[k + 1] - T[k]) * l < 0.05) continue; const at = (t) => [a[0] + dx * t, a[1] + dy * t], m = at((T[k] + T[k + 1]) / 2), ok = inShape(m, { o: p.o, h: p.h }) && !E.H.some((h) => SP().inPoly(m, h)) && E.every(([c, d]) => SP().segDist(m, c, d) > 0.1);
        if (!ok) { run = null; continue; } const q = at(T[k]), r = at(T[k + 1]); if (run && Math.hypot(run[run.length - 1][0] - q[0], run[run.length - 1][1] - q[1]) < 1e-6) run.push(r); else { run = [q, r]; out.push(run); }
      }
    }); return out;
  }
  /** a screw hole near each corner, moved along the edge until it is free */
  function screws(p, s) {
    const r = s.screw / 2, out = [], e = s.inset, A = [p.x, p.y, p.x + p.w, p.y + p.h], MB = p.marks.map((m) => m.b || bb(m.o)); if (p.w < e * 2 + r * 6 || p.h < e * 2 + r * 4) return out;
    const free = (c) => inShape(c, p.poly) && [p.poly.o].concat(p.poly.h).every((l) => SP().loopDist(c, l) > r + 2) && p.holes.every((h) => !SP().inPoly(c, h.o) && SP().loopDist(c, h.o) > r + 2) && MB.every((b) => c[0] < b[0] - r - 0.6 || c[0] > b[2] + r + 0.6 || c[1] < b[1] - r - 0.6 || c[1] > b[3] + r + 0.6) && out.every((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) > r * 4);
    [[0, 1, 1, 1], [2, 1, -1, 1], [2, 3, -1, -1], [0, 3, 1, -1]].forEach(([i, j, sx, sy]) => { for (let d = 0; d < Math.min(60, Math.min(p.w, p.h) / 3); d += 1) { const c = [[A[i] + sx * (e + d), A[j] + sy * e], [A[i] + sx * e, A[j] + sy * (e + d)], [A[i] + sx * (e + d / 2), A[j] + sy * (e + d / 2)]].find(free); if (c) { out.push(c); break; } } });
    return out;
  }
  /** the pieces side by side on sheets of W x H (tallest first, in rows) -> [[{p, x, y, turn}]] */
  function pack(pieces, W, H, gap) {
    const g = gap == null ? 4 : gap, Q = pieces.map((p) => { const fit = p.w <= W + 1e-6 && p.h <= H + 1e-6, turn = !fit || (p.h > p.w && p.h <= W && p.w <= H && p.h > H / 2); return { p, turn, w: turn ? p.h : p.w, h: turn ? p.w : p.h }; }).sort((a, b) => b.h - a.h || b.w - a.w), sheets = [];
    Q.forEach((q) => { for (const S of sheets) { for (const r of S.rows) if (r.x + q.w <= W + 1e-6 && q.h <= r.h + 1e-6) { S.on.push({ p: q.p, turn: q.turn, x: r.x, y: r.y }); r.x += q.w + g; return; } const y = S.rows.reduce((m, r) => Math.max(m, r.y + r.h + g), 0); if (y + q.h <= H + 1e-6) { S.rows.push({ x: q.w + g, y, h: q.h }); S.on.push({ p: q.p, turn: q.turn, x: 0, y }); return; } }
      sheets.push({ rows: [{ x: q.w + g, y: 0, h: q.h }], on: [{ p: q.p, turn: q.turn, x: 0, y: 0 }] }); });
    return sheets.map((s) => s.on);
  }
  /** a piece's point on its sheet (y up) */
  const spot = (q) => (p) => { const x = p[0] - q.p.x, y = p[1] - q.p.y; return q.turn ? [q.x + q.p.h - y, q.y + x] : [q.x + x, q.y + y]; };
  const f3 = (x) => (Math.round(x * 1000) / 1000).toString();
  function paths(sheet, W, H) {
    const cut = [], mark = [], line = [], dots = []; sheet.forEach((q) => { const at = spot(q), L = (l) => l.map(at); [q.p.poly.o].concat(q.p.poly.h).forEach((l) => cut.push(L(l))); q.p.holes.forEach((h) => (h.r ? dots.push([at(h.c), h.r]) : cut.push(L(h.o)))); q.p.screws.forEach((c) => dots.push([at(c), q.p.sr])); q.p.marks.forEach((m) => mark.push([m.o].concat(m.h).map(L))); q.p.lines.forEach((l) => line.push(L(l))); });
    const all = [].concat(...cut); return { cut, mark, line, dots, w: W || Math.max(...all.map((p) => p[0])), h: H || Math.max(...all.map((p) => p[1])) };
  }
  function svg(sheet, name) {
    const P = paths(sheet), M = 2, w = P.w + 2 * M, h = P.h + 2 * M, d = (l) => "M" + l.map((p) => f3(p[0] + M) + " " + f3(P.h - p[1] + M)).join("L") + "Z", esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + f3(w) + 'mm" height="' + f3(h) + 'mm" viewBox="0 0 ' + f3(w) + " " + f3(h) + '"><title>' + esc(name || "panel") + "</title>\n"
      + '<g id="ENGRAVE" fill="#000000" fill-rule="evenodd" stroke="none">' + P.mark.map((m) => '<path d="' + m.map(d).join("") + '"/>').join("") + "</g>\n"
      + '<g id="SCORE" fill="none" stroke="#0000ff" stroke-width="0.1">' + P.line.map((l) => '<path d="' + d(l).slice(0, -1) + '"/>').join("") + "</g>\n"
      + '<g id="CUT" fill="none" stroke="#ff0000" stroke-width="0.1">' + P.dots.map(([c, r]) => '<circle cx="' + f3(c[0] + M) + '" cy="' + f3(P.h - c[1] + M) + '" r="' + f3(r) + '"/>').join("") + P.cut.map((l) => '<path d="' + d(l) + '"/>').join("") + "</g>\n</svg>\n";
  }
  function dxf(sheet) {
    const P = paths(sheet), o = [], g = (c, v) => o.push(String(c), String(v)), LY = [["0", 7], ["CUT", 1], ["ENGRAVE", 7], ["SCORE", 5]];
    g(0, "SECTION"); g(2, "HEADER"); g(9, "$ACADVER"); g(1, "AC1009"); g(9, "$INSUNITS"); g(70, 4); g(9, "$MEASUREMENT"); g(70, 1); g(9, "$EXTMIN"); g(10, 0); g(20, 0); g(30, 0); g(9, "$EXTMAX"); g(10, f3(P.w)); g(20, f3(P.h)); g(30, 0); g(0, "ENDSEC");
    g(0, "SECTION"); g(2, "TABLES"); g(0, "TABLE"); g(2, "LTYPE"); g(70, 1); g(0, "LTYPE"); g(2, "CONTINUOUS"); g(70, 0); g(3, "Solid line"); g(72, 65); g(73, 0); g(40, 0); g(0, "ENDTAB"); g(0, "TABLE"); g(2, "LAYER"); g(70, LY.length); LY.forEach(([n, c]) => { g(0, "LAYER"); g(2, n); g(70, 0); g(62, c); g(6, "CONTINUOUS"); }); g(0, "ENDTAB"); g(0, "ENDSEC");
    g(0, "SECTION"); g(2, "ENTITIES"); const poly = (l, L, open) => { g(0, "POLYLINE"); g(8, L); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, open ? 0 : 1); l.forEach((p) => { g(0, "VERTEX"); g(8, L); g(10, f3(p[0])); g(20, f3(p[1])); g(30, 0); }); g(0, "SEQEND"); g(8, L); };
    P.mark.forEach((m) => m.forEach((l) => poly(l, "ENGRAVE"))); P.line.forEach((l) => poly(l, "SCORE", true)); P.dots.forEach(([c, r]) => { g(0, "CIRCLE"); g(8, "CUT"); g(10, f3(c[0])); g(20, f3(c[1])); g(30, 0); g(40, f3(r)); }); P.cut.forEach((l) => poly(l, "CUT")); g(0, "ENDSEC"); g(0, "EOF");
    return o.join("\n") + "\n";
  }
  /** a flat shape between two heights, closed: rings = [{l (as it runs), z0, z1}], lids = [{o, h, z, up}] */
  function body(rings, lids) {
    const v = [], t = [], K = new Map(), id = (p, z) => { const s = Math.round(p[0] * 1e6) + "," + Math.round(p[1] * 1e6) + "," + Math.round(z * 1e4); let i = K.get(s); if (i == null) { i = v.length; K.set(s, i); v.push([p[0], p[1], z]); } return i; }, add = (a, b, c) => { if (a !== b && b !== c && a !== c) t.push([a, b, c]); };
    rings.forEach(({ l, z0, z1 }) => l.forEach((a, i) => { const b = l[(i + 1) % l.length]; add(id(a, z0), id(b, z0), id(b, z1)); add(id(a, z0), id(b, z1), id(a, z1)); }));
    lids.forEach(({ o, h, z, up }) => { const all = o.concat(...h); SP().fill(o, h).forEach((q) => { const e = q.map((i) => id(all[i], z)); if (up) add(e[0], e[1], e[2]); else add(e[0], e[2], e[1]); }); });
    return { v, t };
  }
  /** a piece as a body: the board t thick, its words sunk in by `deep` (sunk) or filled flush with a second body (inlay) */
  function solid(p, o) {
    const s = Object.assign({}, DEF, o), t = s.t, z = Math.max(0.2, t - Math.min(s.deep, t - 0.4)), back = (l) => l.slice().reverse(), at = (l) => l.map((q) => [q[0] - p.x, q[1] - p.y]);
    // the board less its openings and the words as clean, separate shapes (polygon-clipping), a word that touches an edge left out: every side has its partner then
    const A = op("difference", [{ o: at(p.poly.o), h: p.poly.h.map(at) }], ...p.holes.map((h) => [{ o: at(h.r ? ring(h.c, h.r, 64) : h.o), h: [] }]).concat(p.screws.map((c) => [{ o: at(ring(c, p.sr || s.screw / 2, 32)), h: [] }]))) || [{ o: at(p.poly.o), h: p.poly.h.map(at) }];
    const edges = [].concat(...A.map((x) => [x.o].concat(x.h))).map((l) => ({ l, b: bb(l) })), W0 = s.letters === "off" ? [] : p.marks.map((m) => ({ o: lean(at(m.o), 0.03, 0.004), h: m.h.map((l) => lean(at(l), 0.03, 0.004)).filter((l) => l.length > 2) })).filter((m) => m.o.length > 2), U = W0.length ? op("union", [W0[0]], ...W0.slice(1).map((m) => [m])) || W0 : [];
    const K = U.filter((m) => { const b = bb(m.o); m.b = b; return b[2] - b[0] > 0.25 && b[3] - b[1] > 0.25 && edges.every((e) => !(e.b[0] < b[0] - 0.2 && e.b[1] < b[1] - 0.2 && e.b[2] > b[2] + 0.2 && e.b[3] > b[3] + 0.2) && !meet(e.b, b, 0.2) ? true : m.o.every((q) => SP().loopDist(q, e.l) > 0.05)) && A.some((x) => inShape(m.o[0], x)); });
    const rings = [], lids = []; A.forEach((x) => { rings.push({ l: x.o, z0: 0, z1: t }, ...x.h.map((l) => ({ l, z0: 0, z1: t }))); lids.push({ o: x.o, h: x.h, z: 0, up: false }, { o: x.o, h: x.h.concat(K.filter((m) => inShape(m.o[0], x)).map((m) => back(m.o))), z: t, up: true }); });
    K.forEach((m) => { rings.push({ l: back(m.o), z0: z, z1: t }); m.h.forEach((h) => { rings.push({ l: back(h), z0: z, z1: t }); lids.push({ o: back(h), h: [], z: t, up: true }); }); lids.push({ o: m.o, h: m.h, z, up: true }); });
    const plate = body(rings, lids); let letters = null;
    if (s.letters === "inlay" && K.length) letters = body([].concat(...K.map((m) => [{ l: m.o, z0: z, z1: t }].concat(m.h.map((l) => ({ l, z0: z, z1: t }))))), [].concat(...K.map((m) => [{ o: m.o, h: m.h, z, up: false }, { o: m.o, h: m.h, z: t, up: true }])));
    return { plate, letters, words: K.length };
  }
  const pure = { frame, flat, boards, things, plan, pack, svg, dxf, solid, grow, round, lines, openings, shapes, KINDS, DEF };

  /* ================================ the page ================================ */
  const doc = root.document; if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }
  const $ = (id) => doc.getElementById(id), P = () => root.H3PushPull, say = (t) => { try { P().msg(t); } catch (e) { /* fine */ } };
  const kept = new Map(), load = () => { try { return Object.assign({}, DEF, JSON.parse(root.localStorage.getItem("pp.panel") || "{}")); } catch (e) { return Object.assign({}, DEF); } }, keep = (o) => { try { const { gap, hole, screw, t, deep, letters, W, H } = o; root.localStorage.setItem("pp.panel", JSON.stringify({ gap, hole, screw, t, deep, letters, W, H })); } catch (e) { /* fine */ } };
  /** the flat sides of a solid worth a panel: the biggest ones, those with the most standing on them first -> [{n, p, on}] */
  function sides(me, rest) {
    const by = new Map(); me.forEach((b) => b.t.forEach((t) => { const p = b.v[t[0]], c = cross(sub(b.v[t[1]], p), sub(b.v[t[2]], p)), a = Math.hypot(...c); if (a < 1) return; const n = c.map((x) => x / a), d = dot(n, p), k = n.map((x) => Math.round(x * 50)).join() + "|" + Math.round(d * 2), o = by.get(k) || { n, p, a: 0 }; o.a += a / 2; by.set(k, o); }));
    const L = [...by.values()].sort((x, y) => y.a - x.a).filter((x, i, A) => x.a > A[0].a * 0.2).slice(0, 8);
    L.forEach((s) => { const fr = frame(s.n, s.p), q = [].concat(...me.map((b) => b.v.map((p) => flat(fr, p)))), x = bb(q); s.on = rest.reduce((m, b) => { let c = [0, 0, 0], lo = Infinity; const e = Math.max(1, Math.floor(b.v.length / 24)); let k = 0; for (let i = 0; i < b.v.length; i += e) { const f = flat(fr, b.v[i]); c = [c[0] + f[0], c[1] + f[1], c[2] + f[2]]; k++; if (f[2] < lo) lo = f[2]; } c = c.map((y) => y / k); return m + (c[2] > 0 && lo > -3 && lo < 12 && c[0] > x[0] && c[1] > x[1] && c[0] < x[2] && c[1] < x[3] ? 1 : 0); }, 0); });
    return L.sort((x, y) => y.on - x.on || y.a - x.a);
  }
  /** o {gid, n, p}: the solid (n, p = the face that was clicked, metres); nothing = the picked one */
  function open(o) {
    const h = P(), S = h && h.state; if (!S || !S.V) return null; let gid = o && o.gid; const M = S.M;
    if (gid == null) { const F = (S.sel && S.sel.f || []).map((id) => M.f.find((x) => x.id === id)).find((x) => x && x.grp != null); if (F) gid = F.grp; }
    if (gid == null) { say("✂ click the panel first (the flat board the instruments stand on), then ⤓ Export ▸ ✂ A panel… - or right-click its face ▸ ✂ Make this panel"); return null; }
    const n = root.PPScale ? root.PPScale.n() : 1, all = SP().bodies(root.PPScale.items("model"), 1000 / n), me = all.filter((b) => b.gid === gid), rest = all.filter((b) => b.gid !== gid), title = (me[0] || {}).name || "Panel"; if (!me.length) { say("✂ that solid is hidden"); return null; }
    const SD = sides(me, rest); if (!SD.length) { say("✂ " + title + " has no flat face to make a panel from"); return null; } let at = 0, only = -1;
    if (o && o.n && o.p) { const p = o.p.map((x) => x * 1000 / n), k = SD.findIndex((s) => dot(s.n, unit(o.n)) > 0.999 && Math.abs(dot(s.n, sub(p, s.p))) < 0.2); if (k >= 0) at = k; else { SD.unshift({ n: unit(o.n), p, a: 0, on: 0 }); at = 0; } }
    const s = load(), old = $("ppPanelDlg"); if (old) old.remove(); const num = (k, v, mn, mx, sp) => '<input data-k="' + k + '" type="number" min="' + mn + '" max="' + mx + '" step="' + sp + '" value="' + v + '" style="width:56px">';
    const wrap = doc.createElement("div"); wrap.innerHTML = '<dialog id="ppPanelDlg" class="ppmake ppwide"><b id="ppPnT"></b><div class="mcols"><div><canvas id="ppPnCv" width="760" height="430" title="Wheel: closer / further · drag: move · double-click: all of it"></canvas><div id="ppPnInfo" class="minfo"></div></div><div class="mside"><div class="mrow"><button type="button" class="ghost" id="ppPnSide" title="Another flat side of this solid">⇄ Other side</button><label id="ppPnOnlyL"><input type="checkbox" id="ppPnOnly"> Only the plate I clicked</label></div>'
      + '<div class="mrow"><label title="The biggest piece your laser or printer takes. A longer panel is cut into pieces, where the cut crosses the fewest openings">Sheet ' + num("W", s.W, 50, 3000, 5) + " × " + num("H", s.H, 50, 3000, 5) + ' mm</label></div><div class="mrow"><label title="How much wider an opening is than the thing that goes into it, on each side">Gap ' + num("gap", s.gap, 0, 3, 0.05) + '</label><label title="A round hole for each knob or switch, unless its row says otherwise. 6 - 7 mm: most encoders and pots · 12 mm: a big toggle switch">Hole ⌀ ' + num("hole", s.hole, 1, 60, 0.5) + '</label><label title="A screw hole near every corner of every piece; 0 = none">Screws ⌀ ' + num("screw", s.screw, 0, 12, 0.5) + "</label></div>"
      + '<div class="mrow"><span title="Only for the 3D print">Print:</span><label title="The board\'s thickness">' + num("t", s.t, 0.8, 20, 0.5) + ' mm thick</label><label>words <select data-k="letters"><option value="sunk">sunk in</option><option value="inlay">second colour, flush</option><option value="off">left out</option></select></label><label title="How deep the words go">' + num("deep", s.deep, 0.2, 5, 0.1) + ' mm deep</label></div><div id="ppPnList"></div></div></div><div class="mrow mend"><button type="button" class="ghost" id="ppPnNo">Close</button><button type="button" data-f="svg" title="For a laser: red = cut, black = engrave, blue = score">⤓ .svg</button><button type="button" data-f="dxf" title="For a laser or a router: layers CUT, ENGRAVE, SCORE">⤓ .dxf</button><button type="button" data-f="stl" title="The boards for a 3D printer">⤓ .stl</button><button type="button" data-f="3mf" title="The boards for a 3D printer, each its own object; the words can be a second colour">⤓ .3mf</button></div></dialog>';
    const d = wrap.firstElementChild; doc.body.appendChild(d); d.querySelector('[data-k="letters"]').value = s.letters; d.addEventListener("keydown", (e) => e.stopPropagation()); $("ppPnT").textContent = "✂ " + title + " as a panel to laser cut or 3D print";
    let fr = null, B = [], T = null, R = null, modes = null, hot = null, view = null;
    function side() {
      const sd = SD[at]; fr = frame(sd.n, sd.p); B = boards(me, fr); const all0 = B; only = -1; if (o && o.p) { const q = flat(fr, o.p.map((x) => x * 1000 / n)); if (Math.abs(q[2]) < 0.3) only = all0.findIndex((b) => inShape(q, b)); }
      $("ppPnOnlyL").style.display = only >= 0 && B.length > 1 ? "" : "none"; if (only >= 0 && $("ppPnOnly").checked) B = [all0[only]]; $("ppPnSide").style.display = SD.length > 1 ? "" : "none";
      T = things(rest, fr, B); const k = gid + "|" + at; modes = kept.get(k) || {}; kept.set(k, modes); T.list.forEach((x) => { if (!modes[x.name]) modes[x.name] = { kind: x.kind }; }); view = null; list(); calc();
    }
    function list() {
      const box = $("ppPnList"); box.textContent = ""; if (!T.list.length) { box.textContent = "Nothing stands on this side: a plain board. ⇄ Other side?"; return; }
      T.list.forEach((x) => {
        const r = doc.createElement("div"), nm = doc.createElement("span"), se = doc.createElement("select"), hi = doc.createElement("input"), m = modes[x.name]; r.className = "mthing"; nm.textContent = x.name; nm.title = x.n + " × · about " + r1(x.size) + " mm"; const c = doc.createElement("i"); c.textContent = " " + x.n + "×"; nm.appendChild(c);
        KINDS.forEach(([k, t]) => { const op1 = doc.createElement("option"); op1.value = k; op1.textContent = t; se.appendChild(op1); }); se.value = m.kind; se.setAttribute("aria-label", x.name); hi.type = "number"; hi.min = "1"; hi.max = "200"; hi.step = "0.5"; hi.placeholder = String(s.hole); hi.value = m.d || ""; hi.title = "Its own hole, mm (empty = the size above)"; hi.style.visibility = m.kind === "hole" ? "" : "hidden";
        se.onchange = () => { m.kind = se.value; hi.style.visibility = m.kind === "hole" ? "" : "hidden"; calc(); }; hi.oninput = () => { m.d = parseFloat(hi.value) || 0; calc(); }; r.onmouseenter = () => { hot = x.name; draw(); }; r.onmouseleave = () => { hot = null; draw(); }; r.append(nm, se, hi); box.appendChild(r);
      });
    }
    const r1 = (x) => Math.round(x * 10) / 10;
    function calc() {
      d.querySelectorAll("[data-k]").forEach((e) => { const v = e.type === "number" ? parseFloat(e.value) : e.value; if (e.type !== "number" || Number.isFinite(v)) s[e.dataset.k] = v; }); s.W = Math.max(50, s.W); s.H = Math.max(50, s.H); s.t = Math.max(0.6, s.t); keep(s);
      R = plan(Object.assign({}, s, { boards: B, things: T.items, modes })); R.sheets = pack(R.pieces, s.W, s.H); const b = bb([].concat(...B.map((x) => x.o))), off = T.list.filter((x) => modes[x.name].kind === "off").length;
      $("ppPnInfo").textContent = (n === 1 ? "Real size" : "At " + root.PPScale.word(n)) + ": " + r1(b[2] - b[0]) + " × " + r1(b[3] - b[1]) + " mm" + (B.length > 1 ? " over " + B.length + " plates" : "") + " · " + R.pieces.length + " piece" + (R.pieces.length === 1 ? "" : "s") + " on " + R.sheets.length + " sheet" + (R.sheets.length === 1 ? "" : "s") + " of " + s.W + " × " + s.H + " · " + R.openings + " openings, " + R.marks + " markings" + (off ? " · " + off + " left out" : ""); draw();
    }
    function draw() {
      const c = $("ppPnCv"), g = c.getContext("2d"), b = bb([].concat(...B.map((x) => x.o))); if (!view) { const k = Math.min((c.width - 24) / (b[2] - b[0]), (c.height - 24) / (b[3] - b[1])); view = { k, x: c.width / 2 - (b[0] + b[2]) / 2 * k, y: c.height / 2 + (b[1] + b[3]) / 2 * k }; }
      const X = (p) => [view.x + p[0] * view.k, view.y - p[1] * view.k], loop = (l, shut) => { l.forEach((p, i) => { const q = X(p); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (shut !== false) g.closePath(); }; g.fillStyle = "#14120f"; g.fillRect(0, 0, c.width, c.height);
      R.pieces.forEach((p) => { g.beginPath(); loop(p.poly.o); p.poly.h.forEach((l) => loop(l)); p.holes.forEach((x) => loop(x.o)); p.screws.forEach((q) => loop(ring(q, p.sr, 20))); g.fillStyle = "#4a5862"; g.fill("evenodd"); g.lineWidth = 1; g.strokeStyle = "#ff6b5e"; g.stroke(); g.fillStyle = "#f2f2ea"; g.beginPath(); p.marks.forEach((m) => { loop(m.o); m.h.forEach((l) => loop(l)); }); g.fill("evenodd"); g.strokeStyle = "#7db4ff"; g.beginPath(); p.lines.forEach((l) => loop(l, false)); g.stroke(); });
      if (hot) { g.fillStyle = "#f59e2caa"; g.beginPath(); T.items.filter((t) => t.name === hot).forEach((t) => t.foot.forEach((f) => loop(f.o))); g.fill(); }
    }
    const cv = $("ppPnCv"); cv.addEventListener("wheel", (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(), q = cv.width / r.width, x = (e.clientX - r.left) * q, y = (e.clientY - r.top) * q, f = e.deltaY < 0 ? 1.25 : 0.8; view = { k: view.k * f, x: x - (x - view.x) * f, y: y - (y - view.y) * f }; draw(); }, { passive: false });
    cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); let x = e.clientX, y = e.clientY; const q = cv.width / cv.getBoundingClientRect().width, mv = (v) => { view.x += (v.clientX - x) * q; view.y += (v.clientY - y) * q; x = v.clientX; y = v.clientY; draw(); }, up = () => { cv.removeEventListener("pointermove", mv); cv.removeEventListener("pointerup", up); }; cv.addEventListener("pointermove", mv); cv.addEventListener("pointerup", up); }); cv.addEventListener("dblclick", () => { view = null; draw(); });
    d.querySelectorAll("[data-k]").forEach((e) => { e.addEventListener("input", () => { if (e.dataset.k === "hole") d.querySelectorAll(".mthing input").forEach((i) => { i.placeholder = e.value; }); calc(); }); }); $("ppPnSide").onclick = () => { at = (at + 1) % SD.length; side(); }; $("ppPnOnly").onchange = side; $("ppPnNo").onclick = () => { d.close(); d.remove(); };
    d.querySelectorAll("[data-f]").forEach((b) => { b.onclick = () => { try { save(b.dataset.f); } catch (e) { say("✂ " + (e.message || e)); } }; });
    function save(f) {
      if (!R.pieces.length) { say("✂ nothing to make - the board is gone, all of it is openings"); return; }
      const tg = root.PPScale ? root.PPScale.tag(n) : "", base = (title + " panel" + tg).replace(/[^\p{L}\p{N} ._-]+/gu, "_"), files = {}, N = R.sheets.length, put = (nm, x) => { files[nm] = x; };
      if (f === "svg" || f === "dxf") R.sheets.forEach((sh, i) => put(base + (N > 1 ? " " + (i + 1) + " of " + N : "") + "." + f, (f === "svg" ? svg : dxf)(sh, base)));
      else {
        const obs = []; let words = 0; R.sheets.forEach((sh, i) => sh.forEach((q) => { const b = solid(q.p, s), tr = (m) => m.v.map((p) => { const w = spot(q)([p[0] + q.p.x, p[1] + q.p.y]); return [w[0] - q.x, w[1] - q.y, p[2]]; }), parts = [{ name: "board", color: "#3a464d", v: tr(b.plate), t: b.plate.t }]; if (b.letters) parts.push({ name: "words", color: s.ink || DEF.ink, v: tr(b.letters), t: b.letters.t }); words += b.words; obs.push({ name: title + " " + (obs.length + 1), parts, move: [q.x + i * (s.W + 40), q.y, 0] }); }));
        PN.words = words; PN.objects = obs; if (f === "3mf") put(base + ".3mf", SP().threemf(obs, title)); else obs.forEach((x, i) => put(base + (obs.length > 1 ? " " + (i + 1) + " of " + obs.length : "") + ".stl", SP().stl(x.parts.slice(0, 1), x.name)));
      }
      const K = Object.keys(files), T1 = { svg: "image/svg+xml", dxf: "image/vnd.dxf", stl: "model/stl", "3mf": "model/3mf" }; if (K.length === 1) P().download(K[0], files[K[0]], T1[f]); else P().download(base + " " + f + ".zip", root.PPOut.zipStore(files), "application/zip"); PN.last = { fmt: f, files, pieces: R.pieces.length, sheets: N, openings: R.openings, marks: R.marks };
      const told = "✂ " + base + " - " + R.pieces.length + " piece" + (R.pieces.length === 1 ? "" : "s") + ", " + (f === "svg" || f === "dxf" ? N + " sheet" + (N === 1 ? "" : "s") + " of " + s.W + " × " + s.H + " mm: red / CUT, black / ENGRAVE, blue / SCORE" : s.t + " mm thick" + (s.letters === "inlay" ? ", the words a second part to give their own filament" : "")) + " · measure your real switches before you cut the good sheet"; say(told); $("ppPnInfo").textContent = told; try { if (root.H3TestEvent) root.H3TestEvent("pp_panel", f); } catch (e) { /* fine */ }
    }
    side(); d.showModal(); PN.now = { set: (k) => { at = k; side(); }, get: () => ({ R, B, T, modes, s, SD, at }) }; return d;
  }
  const PN = Object.assign({}, pure, { sides, open, last: null });
  root.PPPanel = PN;
})(typeof window !== "undefined" ? window : globalThis);
