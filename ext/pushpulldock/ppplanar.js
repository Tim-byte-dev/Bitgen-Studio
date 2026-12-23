/* bitGen Studio — ext/pushpulldock/ppplanar.js (3.516.0): FACES ON ONE PLANE NEVER LIE ON EACH OTHER (window.PPPlanar / require()).
 *
 * Tim (23 Dec): "can you do a full audit of sketcher please". The push/pull core (ppgeo.js) knew a shape drawn wholly INSIDE a face; one that
 * touched the face's edge or a corner was laid over it, a wall pushed down left the old wall standing as a skin with no thickness, and a push
 * past the far side came out of it inside out. With static/vendor/polygon-clipping (the building's own) as exact 2D sums:
 *   draw(M, F)              F was just drawn: the faces of its group on its plane that it covers are split along it (SketchUp's rule)
 *                           -> the face to go on with
 *   settle(M, faces)        two faces back to back on one plane cancel where they meet (a push reached the far side, a notch in an edge)
 *   limit(M, F, n, d)       a push INTO a solid stops at the far face that covers it all -> d
 *   tidy(M, faces)          faces with no size gone; a solid pushed through itself turned the right way out
 * Without the library (it loads with the 3D view) every one of them leaves the model as it is. Pure - Node: scripts/test-planar516.js */
(function (root) {
  "use strict";
  const G = () => root.PPGeo || (typeof require === "function" ? require("./ppgeo.js") : null);
  const PC = () => root.polygonClipping || null;
  const EPS = 1e-9, grid = (x) => Math.round(x * 1e7) / 1e7;
  const area = (mp) => mp.reduce((s, p) => s + p.reduce((t, r, i) => t + (i ? -1 : 1) * Math.abs(ring(r)), 0), 0);
  function ring(r) { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  const run = (op, a, b) => { try { return PC()[op](a, b); } catch (e) { return null; } };
  /** a plane's frame: n's 2D axes at the origin's foot */
  function frame(n, p) { const g = G(), B = g.basis(n), d = g.v3.dot(n, p); return { n, u: B.u, w: B.w, o: g.v3.mul(n, d), d }; }
  const to2 = (f, p) => { const g = G().v3, q = g.sub(p, f.o); return [grid(g.dot(q, f.u)), grid(g.dot(q, f.w))]; };
  const to3 = (f, q) => { const g = G().v3; return g.add(f.o, g.add(g.mul(f.u, q[0]), g.mul(f.w, q[1]))); };
  const poly = (M, F, f) => [F.loops.map((l) => l.map((i) => to2(f, M.v[i])))];
  const nOf = (M, F) => G().newell(F.loops[0].map((i) => M.v[i]));
  const flat = (M, F) => G().v3.len(nOf(M, F)) < 1e-9;
  const on = (M, F, f) => F.loops.every((l) => l.every((i) => Math.abs(G().v3.dot(f.n, M.v[i]) - f.d) < 1e-6));
  /** the faces of F's group on its plane (but F) that share some room with its box: way = 1 the same side up, -1 back to back, 0 either */
  function mates(M, F, f, way) {
    const g = G(), P = F.loops[0].map((i) => M.v[i]), lo = [0, 1, 2].map((k) => Math.min(...P.map((p) => p[k])) - 1e-6), hi = [0, 1, 2].map((k) => Math.max(...P.map((p) => p[k])) + 1e-6);
    return M.f.filter((H) => {
      if (H === F || (H.grp || null) !== (F.grp || null)) return false;
      const Q = H.loops[0].map((i) => M.v[i]);
      for (let k = 0; k < 3; k++) if (Q.every((p) => p[k] < lo[k]) || Q.every((p) => p[k] > hi[k])) return false;
      if (!on(M, H, f) || flat(M, H)) return false;
      return !way || Math.sign(g.v3.dot(nOf(M, H), f.n)) === way;
    });
  }
  /** F's room = mp (polygons in f, F facing n * side): the first piece stays F, the others are new faces; none = F goes -> the pieces */
  function put(M, F, mp, f, side) {
    const g = G(), out = [], old = new Set([].concat(...F.loops));
    const list = mp.map((p) => p.map((r) => r.slice(0, -1))).filter((p) => p[0] && p[0].length >= 3 && Math.abs(ring(p[0])) > EPS).sort((a, b) => Math.abs(ring(b[0])) - Math.abs(ring(a[0])));
    const loopsOf = (p) => p.map((r, i) => {
      if (i && Math.abs(ring(r)) <= EPS) return null;
      let L = r.map((q) => g.vAt(M, to3(f, q))); L = L.filter((v, k) => v !== L[(k + 1) % L.length]);
      const up = ring(r) > 0, want = (i === 0) === (side > 0); if (up !== want) L.reverse();
      return L.length >= 3 ? L : null;
    }).filter(Boolean);
    if (!list.length) { const k = M.f.indexOf(F); if (k >= 0) M.f.splice(k, 1); return out; }
    list.forEach((p, i) => {
      const loops = loopsOf(p); if (!loops.length) return;
      if (!i) { F.loops = loops; delete F.circ; out.push(F); } else { const N = Object.assign({}, F, { id: M.n++, loops }); delete N.circ; delete N.cr; M.f.push(N); out.push(N); }
    });
    // every corner on a neighbour's edge is a corner of that neighbour too - and a neighbour's corner that was on this face's edge still is
    // (the library leaves out points on a straight run)
    const seen = new Set(); out.forEach((x) => x.loops.forEach((l) => l.forEach((v) => seen.add(v))));
    const used = new Set(); M.f.forEach((x) => x.loops.forEach((l) => l.forEach((v) => { if (old.has(v)) used.add(v); }))); used.forEach((v) => seen.add(v));
    seen.forEach((v) => g.insertOnEdge(M, M.v[v]));
    return out;
  }
  function draw(M, F) {
    if (!PC() || !F || flat(M, F)) return F;
    const g = G(), n = g.faceNormal(M, F), f = frame(n, M.v[F.loops[0][0]]), P0 = poly(M, F, f), aP = area(P0);
    let left = P0, big = null, cut = false;
    for (const H of mates(M, F, f, 0)) {
      const h = poly(M, H, f), I = run("intersection", P0, h); if (!I || area(I) < EPS * 10 || area(I) < 1e-6 * Math.min(aP, area(h))) continue;
      const side = Math.sign(g.v3.dot(nOf(M, H), n)), aI = area(I), aH = area(h);
      const rest = run("difference", h, P0), mine = run("difference", left, h); if (!rest || !mine) continue;
      cut = true;
      if (aP - aI < 1e-7 * aP) { put(M, H, rest, f, side); if (side < 0) F.loops = F.loops.map((l) => l.slice().reverse()); if (!F.mat && H.mat) F.mat = H.mat; return finish(M, F, F.loops); }   // wholly on H: H round it
      left = mine;
      if (aH - aI < 1e-7 * aH) { big = big || H; continue; }          // H wholly under it: it stays, the new one round it
      const N = Object.assign({}, H, { id: M.n++, loops: [] }); delete N.circ; delete N.cr; M.f.push(N);
      put(M, H, rest, f, side); const got = put(M, N, I, f, side); if (!big && got[0]) big = got[0];
    }
    if (!cut) return F;
    // a pocket's or a hole's opening inside the new shape is no part of it: what is left must have some of the drawn border
    const B = P0[0][0], near = (q) => B.some((a, i) => { const b = B[(i + 1) % B.length], ab = [b[0] - a[0], b[1] - a[1]], L = ab[0] * ab[0] + ab[1] * ab[1]; if (L < 1e-14) return false; const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1]) / L)); return Math.hypot(q[0] - a[0] - ab[0] * t, q[1] - a[1] - ab[1] * t) < 1e-6; });
    left = left.filter((p) => p[0].slice(0, -1).some((a, i) => { const b = p[0][i + 1]; return near([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }));
    const R = put(M, F, left, f, 1)[0] || big, L = R ? part(M, [R]) : []; if (L.length && L.length < 4000) weld(M, L);
    return R;
  }
  function finish(M, F, loops) { const seen = new Set(); loops.forEach((l) => l.forEach((v) => seen.add(v))); seen.forEach((v) => G().insertOnEdge(M, M.v[v])); return F; }
  /** -> {cut, lost: Map(a face of the list that went or lost room -> the face it met)} */
  function settle(M, faces) {
    let cut = 0; const lost = new Map(); if (!PC()) return { cut, lost };
    for (const A0 of faces.slice()) {
      let todo = [A0];
      while (todo.length) {
        const A = todo.pop(); if (!M.f.includes(A) || flat(M, A)) continue;
        const n = G().faceNormal(M, A), f = frame(n, M.v[A.loops[0][0]]);
        for (const H of mates(M, A, f, -1)) {
          const a = poly(M, A, f), h = poly(M, H, f), I = run("intersection", a, h); if (!I || area(I) < EPS * 10 || area(I) < 1e-6 * Math.min(area(a), area(h))) continue;
          const ra = run("difference", a, h), rh = run("difference", h, a); if (!ra || !rh) continue;
          put(M, H, rh, f, -1); todo = todo.concat(put(M, A, ra, f, 1)); cut++; lost.set(A0, H); break;
        }
      }
    }
    return { cut, lost };
  }
  function limit(M, F, n, d) {
    if (!PC() || !(d < -1e-6)) return d;
    const g = G().v3, p = M.v[F.loops[0][0]], base = g.dot(n, p), f = frame(n, p), a = poly(M, F, f), aA = area(a); let best = d;
    M.f.forEach((H) => {
      if (H === F || (H.grp || null) !== (F.grp || null)) return;
      const t = g.dot(n, M.v[H.loops[0][0]]) - base; if (!(t < -1e-6 && t > best + 1e-9)) return;
      const nn = nOf(M, H), l = g.len(nn); if (l < 1e-9 || g.dot(nn, n) / l > -1 + 1e-9) return;
      const r = run("difference", a, poly(M, H, f)); if (r && area(r) < 1e-7 * aA) best = t;
    });
    return best;
  }
  /** how far along n every corner of the solid but F's lies */
  function depths(M, F, n) {
    const g = G().v3, mine = new Set([].concat(...F.loops)), base = g.dot(n, M.v[F.loops[0][0]]), out = [];
    part(M, [F]).forEach((H) => H.loops.forEach((l) => l.forEach((i) => { if (!mine.has(i)) out.push(g.dot(n, M.v[i]) - base); }))); return out;
  }
  /** a plain prism: every other corner on one plane (its end may be pushed past the other - it comes out below) */
  const prism = (M, F, n) => { const T = depths(M, F, n); return !!T.length && Math.max(...T) - Math.min(...T) < 1e-6; };
  /** may F simply move d along n with its sides stretching: no other corner of the solid lies between where it is and where it goes */
  const clear = (M, F, n, d) => d > 0 || !depths(M, F, n).some((t) => t < -1e-6 && t > d + 1e-6);
  /** the closed solid(s) with these faces: volume below 0 = inside out -> turned. was = the volume's sign before (only a flip is mended) */
  function part(M, seeds) {
    const by = new Map(); M.f.forEach((F) => F.loops.forEach((l) => l.forEach((i) => { if (!by.has(i)) by.set(i, []); by.get(i).push(F); })));
    const S = new Set(seeds.filter((F) => M.f.includes(F))), q = [...S];
    while (q.length) { const F = q.pop(); F.loops.forEach((l) => l.forEach((i) => by.get(i).forEach((H) => { if (!S.has(H)) { S.add(H); q.push(H); } }))); }
    return [...S];
  }
  const volume = (M, L) => { const g = G(); let s = 0; L.forEach((F) => F.loops.forEach((l) => { const P = l.map((i) => M.v[i]); s += g.v3.dot(P[0], g.newell(P)) / 6; })); return s; };
  function closed(L) { const c = new Map(); L.forEach((F) => F.loops.forEach((l) => l.forEach((a, i) => { const b = l[(i + 1) % l.length], k = a + ">" + b; c.set(k, (c.get(k) || 0) + 1); }))); for (const [k, n] of c) { const [a, b] = k.split(">"); if (c.get(b + ">" + a) !== n) return false; } return L.length > 0; }
  /** one solid's corners: two at one place are one (a push's new ones over old ones), one on another face's edge is a corner of that face */
  function weld(M, L) {
    const at = new Map(), to = new Map(), key = (p) => p.map((x) => Math.round(x * 1e5)).join(","), g = G().v3;
    L.forEach((F) => F.loops.forEach((l) => l.forEach((i) => { const k = key(M.v[i]); if (!at.has(k)) at.set(k, i); to.set(i, at.get(k)); })));
    L.forEach((F) => { F.loops = F.loops.map((l) => { const n = l.map((i) => to.get(i)); return n.filter((v, k) => v !== n[(k + 1) % n.length]); }); if (F.loops[0].length < 3) F.loops[0] = []; F.loops = F.loops.filter((l, k) => !k || l.length >= 3); });
    const gone = new Set(L.filter((F) => !F.loops[0].length)); if (gone.size) M.f = M.f.filter((F) => !gone.has(F));
    const V = [...at.values()];
    L.forEach((F) => { if (gone.has(F)) return; F.loops = F.loops.map((l) => {
      const out = [];
      l.forEach((a, k) => {
        const b = l[(k + 1) % l.length], A = M.v[a], ab = g.sub(M.v[b], A), len2 = g.dot(ab, ab); out.push(a); if (len2 < 1e-12) return;
        const mid = []; V.forEach((v) => { if (v === a || v === b) return; const ap = g.sub(M.v[v], A), t = g.dot(ap, ab) / len2; if (t > 1e-7 && t < 1 - 1e-7 && g.len(g.sub(ap, g.mul(ab, t))) < 1e-6) mid.push([t, v]); });
        mid.sort((x, y) => x[0] - y[0]).forEach((x) => out.push(x[1]));
      });
      return out;
    }); });
  }
  function tidy(M, seeds) {
    M.f = M.f.filter((F) => !flat(M, F));
    let L = part(M, seeds); if (L.length && L.length < 4000) { weld(M, L); L = part(M, seeds.concat(L)); }
    if (L.length && closed(L) && volume(M, L) < -EPS) { L.forEach((F) => { F.loops = F.loops.map((l) => l.slice().reverse()); }); return true; }
    return false;
  }
  const api = { draw, settle, limit, prism, clear, tidy, part, volume, closed };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPPlanar = api;
})(typeof window !== "undefined" ? window : globalThis);
