/* bitGen Studio — ext/pushpulldock/ppnet.js (3.356.0): 📦 THE NET & MOCKUP of a sheet metal / card / paper solid (window.PPNet).
 * Tim: "real glue tab (a flap with its own fold), and add option for the fold on the flat 2d sheet. definitely the card and paper should
 * carry a printed picture and adjusted so when unfolded it can be printed on the stock before cutting. this will give us the box mockup
 * ready to print."
 *   The flat net (ppflat.js run: outlines, bend lines with their feature ids, seams) in a window with two views:
 *   - ▭ THE NET (2D): the artwork placed on it (🖼 from a file or the 🎨 image editor; drag to move, wheel to size, Fit / Fill, ⟳ 90°,
 *     which face it is printed on, bleed), the cut / bend / seam lines over it. A click on a bend line picks its fold (⌐ fold or ⌐ / 🧴
 *     flange) - its angle as a slider and Up / Down, or DRAG up / down on the line itself - the fold on the flat sheet; the model follows
 *     (one undo step when you let go).
 *   - 📦 THE MOCKUP (3D): the net folded on its bend lines (hinges - a sharp fold, right for card and paper; the model itself keeps the
 *     bend radius) with the artwork on its printed face, the stock's colour behind; drag to turn it, 0 - 100 % folded (▶ plays it).
 *   - 🖨 PRINT: the flat net at 1:1 with the artwork and its bleed, cut and crease lines and crop marks - a .pdf (vector lines over the
 *     picture, page = the net + bleed + a margin) or a 300 dpi .png - print it on the stock, then cut along the lines.
 *     3.412.0 (packaging step 5, part 1 - ppprepress.js): the .pdf's cut lines are the spot colour "Dieline" and its folds "Creases"
 *     (what a print shop's cutter reads); 🖨 ▸ .pdf over A4 / A3 / Letter tiles a big net (overlap band, crosses, A1 … labels).
 *     3.413.0: 🖨 ▸ several copies on A4 / A3 - the net nested as many to a sheet as fit (turned 90° when more fit), print(fmt, sheet, copies).
 *   The artwork lives on the solid (so.net {src, x, y, w, h, rot, side, bleed, stock}) - an undo step, no rebuild.
 *   Pure (Node: scripts/test-net356.js): splitNet, foldMats, apply, bboxOf, fitArt, pageOf, earClip, onBend.
 */
(function (root) {
  "use strict";
  const EPS = 1e-6;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], dot = (a, b) => a[0] * b[0] + a[1] * b[1], crz = (a, b) => a[0] * b[1] - a[1] * b[0];
  const keyOf = (p) => Math.round(p[0] * 1e4) + "," + Math.round(p[1] * 1e4);
  /** a simple polygon (no holes) as triangles of its own indices - ear clipping (the page uses three.js's triangulator, holes too) */
  function earClip(P) {
    const n = P.length; if (n < 3) return [];
    let A = 0; for (let i = 0; i < n; i++) A += crz(P[i], P[(i + 1) % n]);
    const idx = [...Array(n).keys()]; if (A < 0) idx.reverse();
    const out = []; let guard = 0;
    const inside = (p, a, b, c) => crz(sub(b, a), sub(p, a)) >= -EPS && crz(sub(c, b), sub(p, b)) >= -EPS && crz(sub(a, c), sub(p, c)) >= -EPS;
    while (idx.length > 3 && guard++ < n * n) {
      let cut = false;
      for (let i = 0; i < idx.length; i++) {
        const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length], a = P[ia], b = P[ib], c = P[ic];
        if (crz(sub(b, a), sub(c, b)) <= EPS) continue;
        if (idx.some((j) => j !== ia && j !== ib && j !== ic && inside(P[j], a, b, c))) continue;
        out.push([ia, ib, ic]); idx.splice(i, 1); cut = true; break;
      }
      if (!cut) break;
    }
    if (idx.length === 3) out.push(idx.slice());
    return out;
  }
  /** is p on bend b (on its line, within its length)? */
  function onBend(p, b) {
    const d = sub(b.b, b.a), L = Math.hypot(d[0], d[1]); if (L < EPS) return false;
    const u = [d[0] / L, d[1] / L], w = sub(p, b.a), t = dot(w, u), s = crz(u, w);
    return Math.abs(s) < 1e-4 && t > -1e-4 && t < L + 1e-4;
  }
  /** the net cut into triangles on its bend lines, the triangles grouped into PANELS (regions) - one per piece between bends - and which
      bend joins which two panels. polys [{outer, holes}] (x, y mm), bends [{a, b, up, angle}], tri(outer, holes) -> [[i, j, k]] (indices
      into outer.concat(...holes)) -> {V, T, reg, nReg, links [{k, neg, pos}], area[], root} */
  function splitNet(polys, bends, tri) {
    const V = [], vk = new Map(), vid = (p) => { const k = keyOf(p); if (!vk.has(k)) { vk.set(k, V.length); V.push([p[0], p[1]]); } return vk.get(k); };
    let T = [];
    (polys || []).forEach((pl) => {
      const all = pl.outer.concat(...(pl.holes || [])), tr = tri ? tri(pl.outer, pl.holes || []) : earClip(pl.outer);
      tr.forEach((t) => { const ids = t.map((i) => vid(all[i])); if (ids[0] !== ids[1] && ids[1] !== ids[2] && ids[0] !== ids[2]) T.push(ids); });
    });
    // cut every triangle a bend line crosses (within the bend's length) into the pieces on each side
    (bends || []).forEach((b) => {
      const d = sub(b.b, b.a), L = Math.hypot(d[0], d[1]); if (L < EPS) return;
      const u = [d[0] / L, d[1] / L], sd = (p) => crz(u, sub(p, b.a)), tt = (p) => dot(sub(p, b.a), u), next = [];
      T.forEach((t) => {
        const P = t.map((i) => V[i]), s = P.map(sd);
        if (!(s.some((x) => x > 1e-7) && s.some((x) => x < -1e-7))) { next.push(t); return; }
        const pos = [], neg = [], cross = [];
        for (let i = 0; i < 3; i++) {
          const j = (i + 1) % 3, a = P[i], c = P[j], sa = s[i], sc = s[j];
          if (sa >= -1e-7) pos.push(a); if (sa <= 1e-7) neg.push(a);
          if ((sa > 1e-7 && sc < -1e-7) || (sa < -1e-7 && sc > 1e-7)) { const f = sa / (sa - sc), q = [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f]; pos.push(q); neg.push(q); cross.push(q); }
        }
        const mid = cross.length ? tt([(cross[0][0] + cross[cross.length - 1][0]) / 2, (cross[0][1] + cross[cross.length - 1][1]) / 2]) : -1;
        if (mid < -1e-4 || mid > L + 1e-4) { next.push(t); return; }         // the line runs past this triangle, not the bend
        [pos, neg].forEach((pg) => { const ids = pg.map(vid); for (let i = 1; i + 1 < ids.length; i++) if (ids[0] !== ids[i] && ids[i] !== ids[i + 1] && ids[0] !== ids[i + 1]) next.push([ids[0], ids[i], ids[i + 1]]); });
      });
      T = next;
    });
    T = T.map((t) => { const [a, b, c] = t.map((i) => V[i]); return crz(sub(b, a), sub(c, a)) < 0 ? [t[0], t[2], t[1]] : t; });   // all counter-clockwise (facing +z)
    // panels: triangles sharing a corner that is on no bend line belong together
    const par = T.map((x, i) => i), find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    const onAny = V.map((p) => (bends || []).some((b) => onBend(p, b))), byV = V.map(() => []);
    T.forEach((t, i) => t.forEach((v) => byV[v].push(i)));
    const join = (i, j) => { const a = find(i), c = find(j); if (a !== c) par[a] = c; };
    byV.forEach((ts, v) => { if (onAny[v]) return; for (let i = 1; i < ts.length; i++) join(ts[0], ts[i]); });
    // and across every shared edge that does not lie along a bend (a panel's own corners can all be bend ends)
    const byE = new Map();
    T.forEach((t, i) => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]].forEach(([a, c]) => { const k = a < c ? a + ":" + c : c + ":" + a; if (!byE.has(k)) byE.set(k, []); byE.get(k).push(i); }));
    byE.forEach((ts, k) => { if (ts.length < 2) return; const [a, c] = k.split(":").map(Number), m = [(V[a][0] + V[c][0]) / 2, (V[a][1] + V[c][1]) / 2]; if ((bends || []).some((b) => onBend(V[a], b) && onBend(V[c], b) && onBend(m, b))) return; for (let i = 1; i < ts.length; i++) join(ts[0], ts[i]); });
    const rid = new Map(), reg = T.map((t, i) => { const r = find(i); if (!rid.has(r)) rid.set(r, rid.size); return rid.get(r); });
    const nReg = rid.size, area = new Array(nReg).fill(0);
    T.forEach((t, i) => { const [a, b, c] = t.map((k) => V[k]); area[reg[i]] += crz(sub(b, a), sub(c, a)) / 2; });
    // which panels each bend joins: the triangles with an edge on it, by side
    const links = [];
    (bends || []).forEach((b, k) => {
      const d = sub(b.b, b.a), L = Math.hypot(d[0], d[1]); if (L < EPS) return;
      const u = [d[0] / L, d[1] / L], cnt = { pos: new Map(), neg: new Map() };
      T.forEach((t, i) => {
        if (t.filter((v) => onBend(V[v], b)).length < 2) return;
        const c = [(V[t[0]][0] + V[t[1]][0] + V[t[2]][0]) / 3, (V[t[0]][1] + V[t[1]][1] + V[t[2]][1]) / 3], side = crz(u, sub(c, b.a)) > 0 ? "pos" : "neg";
        cnt[side].set(reg[i], (cnt[side].get(reg[i]) || 0) + 1);
      });
      const best = (m) => [...m.entries()].sort((x, y) => y[1] - x[1])[0];
      const p = best(cnt.pos), q = best(cnt.neg); if (p && q && p[0] !== q[0]) links.push({ k, pos: p[0], neg: q[0] });
    });
    let rootR = 0; area.forEach((a, i) => { if (a > area[rootR]) rootR = i; });
    return { V, T, reg, nReg, links, area, root: rootR };
  }
  // 4 x 4 matrices, column-major like three.js (m[12..14] = the move)
  const I4 = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  function mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }
  /** turning by ang (radians) round the axis u (unit, in the sheet's plane) through the point p (x, y, 0) */
  function turn(u, ang, p) {
    const c = Math.cos(ang), s = Math.sin(ang), t = 1 - c, [x, y, z] = u;
    const R = [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1];
    const Tp = I4(); Tp[12] = p[0]; Tp[13] = p[1]; const Tm = I4(); Tm[12] = -p[0]; Tm[13] = -p[1];
    return mul(Tp, mul(R, Tm));
  }
  const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * (p[2] || 0) + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * (p[2] || 0) + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * (p[2] || 0) + m[14]];
  /** each panel's place when folded frac (0..1) of the way: the biggest panel stays, every other turns on the bend it hangs from - up =
      out of the printed (top) face (a valley seen from it), down = away - angle° (or angleOf(k) - a fold being dragged) -> [mat4 per panel] */
  function foldMats(net, bends, frac, angleOf) {
    const M = new Array(net.nReg).fill(null), q = [net.root]; M[net.root] = I4();
    while (q.length) {
      const P = q.shift();
      net.links.forEach((ln) => {
        const C = ln.pos === P ? ln.neg : ln.neg === P ? ln.pos : -1; if (C < 0 || M[C]) return;
        const b = bends[ln.k], d = sub(b.b, b.a), L = Math.hypot(d[0], d[1]), nrm = [-d[1] / L, d[0] / L], s = C === ln.pos ? nrm : [-nrm[0], -nrm[1]];
        const deg = angleOf ? angleOf(ln.k, b) : b.angle, ang = (b.up === false ? -1 : 1) * (+deg || 0) * Math.PI / 180 * frac;
        M[C] = mul(M[P], turn([s[1], -s[0], 0], ang, b.a)); q.push(C);
      });
    }
    return M.map((m) => m || I4());
  }
  /* 3.358.0 (Tim: "Folds show as sharp hinges ... please fix these"): ROUNDED FOLDS. A bend uses its allowance L (mm of sheet in the
     bend - (inner radius + k·t) × angle) as a strip centred on its line; the strip rolls round a radius L / angle (so it opens flat at
     0 % and is the sheet's own radius when folded), the panel past it is carried rigidly. The panels' triangles are sliced into thin
     strips across each band so the curve shows. -> {pos [x,y,z …], flat [[x,y] …] (per vertex, for uv), reg [per triangle], M} */
  function bandOf(net, bends, k, P, C) {
    const b = bends[k], d = sub(b.b, b.a), Ln = Math.hypot(d[0], d[1]) || 1, t = [d[0] / Ln, d[1] / Ln], n = [-t[1], t[0]];
    const ref = net.links.find((l) => l.k === k), s = ref && C === ref.pos ? n : [-n[0], -n[1]];
    return { b, t, s, len: Ln, P, C };
  }
  function cutPoly(poly, o, s, d0) {   // split a convex polygon by the line (p - o)·s = d0 -> [below, above]
    const A = [], B = [], f = (p) => (p[0] - o[0]) * s[0] + (p[1] - o[1]) * s[1] - d0;
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
      if (fp <= 0) A.push(p); if (fp >= 0) B.push(p);
      if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { const u = fp / (fp - fq), m = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; A.push(m); B.push(m); } }
    return [A.length >= 3 ? A : null, B.length >= 3 ? B : null];
  }
  function foldMesh(net, bends, frac, o) {
    const opt = o || {}, steps = opt.steps || 8, allow = opt.allow || (() => 0), angleOf = opt.angleOf;
    const M = new Array(net.nReg).fill(null), q = [net.root], bands = [], byReg = Array.from({ length: net.nReg }, () => []);
    M[net.root] = I4();
    while (q.length) {
      const P = q.shift();
      net.links.forEach((ln) => {
        const C = ln.pos === P ? ln.neg : ln.neg === P ? ln.pos : -1; if (C < 0 || M[C]) return;
        const bd = bandOf(net, bends, ln.k, P, C), b = bd.b, deg = angleOf ? angleOf(ln.k, b) : +b.angle || 0, sg = b.up === false ? -1 : 1;
        const th = sg * deg * Math.PI / 180 * frac, L = Math.max(0, +allow(ln.k, b, deg) || 0), ax = [bd.s[1], -bd.s[0], 0];
        bd.th = th; bd.L = Math.abs(th) > 1e-6 && L > 1e-3 ? L : 0; bd.sg = sg; bd.R = bd.L ? bd.L / Math.abs(th) : 0;
        let T;
        if (!bd.L) T = turn(ax, th, b.a);
        else {   // carry the panel past the band: slide back by L, then turn round the axis R above (below for down) the band's start
          const A0 = [b.a[0] - bd.s[0] * bd.L / 2, b.a[1] - bd.s[1] * bd.L / 2], c = [A0[0], A0[1], sg * bd.R];
          const Tm = I4(); Tm[12] = -bd.s[0] * bd.L; Tm[13] = -bd.s[1] * bd.L;
          const Rr = turn(ax, th, [0, 0]), To = I4(); To[12] = c[0]; To[13] = c[1]; To[14] = c[2]; const Ti = I4(); Ti[12] = -c[0]; Ti[13] = -c[1]; Ti[14] = -c[2];
          T = mul(To, mul(Rr, mul(Ti, Tm)));
        }
        M[C] = mul(M[P], T); bands.push(bd); if (bd.L) { byReg[P].push(bd); byReg[C].push(bd); } q.push(C);
      });
    }
    for (let r = 0; r < net.nReg; r++) if (!M[r]) M[r] = I4();
    const dist = (bd, p) => (p[0] - bd.b.a[0]) * bd.s[0] + (p[1] - bd.b.a[1]) * bd.s[1];
    const along = (bd, p) => (p[0] - bd.b.a[0]) * bd.t[0] + (p[1] - bd.b.a[1]) * bd.t[1];
    const place = (p, r) => {
      for (const bd of byReg[r]) {
        const d = dist(bd, p), a = along(bd, p); if (d < -bd.L / 2 - 1e-9 || d > bd.L / 2 + 1e-9 || a < -bd.L || a > bd.len + bd.L) continue;
        const u = d + bd.L / 2, ph = bd.th * (u / bd.L), Bp = [p[0] - bd.s[0] * u, p[1] - bd.s[1] * u];
        const loc = [Bp[0] + bd.s[0] * bd.R * Math.sin(Math.abs(ph)), Bp[1] + bd.s[1] * bd.R * Math.sin(Math.abs(ph)), bd.sg * bd.R * (1 - Math.cos(ph))];
        return apply(M[bd.P], loc);
      }
      return apply(M[r], [p[0], p[1], 0]);
    };
    const pos = [], flat = [], reg = [];
    net.T.forEach((t, i) => {
      const r = net.reg[i]; let polys = [t.map((v) => net.V[v])];
      for (const bd of byReg[r]) for (let j = 0; j <= steps; j++) { const d0 = -bd.L / 2 + bd.L * j / steps, out = []; polys.forEach((pl) => cutPoly(pl, bd.b.a, bd.s, d0).forEach((x) => x && out.push(x))); polys = out; }
      polys.forEach((pl) => { for (let k = 1; k + 1 < pl.length; k++) { let tri = [pl[0], pl[k], pl[k + 1]];
        if ((tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[2][0] - tri[0][0]) * (tri[1][1] - tri[0][1]) < 0) tri = [tri[0], tri[2], tri[1]];
        tri.forEach((p) => { const w = place(p, r); pos.push(w[0], w[1], w[2]); flat.push(p); }); reg.push(r); } });
    });
    return { pos, flat, reg, M, bands };
  }
  /** a bend's allowance (mm): (inner radius + k·t) × the angle in radians - the sheet's numbers (the net's sheet), 0 = a hinge */
  const allowOf = (sheet) => (k, b, deg) => { const sh = sheet || {}, t = +sh.t || 0, kk = sh.k != null ? +sh.k : 0.44, r = b.radius != null ? +b.radius : (+sh.r || 0); return (r + kk * t) * Math.abs(+deg || 0) * Math.PI / 180; };
  const bboxOf = (polys) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; (polys || []).forEach((pl) => pl.outer.forEach((p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); })); return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; };
  /** the artwork over the net's box: "fill" covers it (cropping), "fit" shows it all - centred, its aspect kept; rot 90 / 270 swaps it */
  function fitArt(box, aspect, mode, rot) {
    const sw = rot === 90 || rot === 270, a = sw ? 1 / aspect : aspect, bw = box.w, bh = box.h;
    let w = bw, h = bw / a; if ((mode === "fit") === (h > bh)) { h = bh; w = bh * a; }
    return { x: box.x0 + bw / 2, y: box.y0 + bh / 2, w: sw ? h : w, h: sw ? w : h, rot: rot || 0 };
  }
  /** the print page round the net: bleed beyond the cut lines, a margin for the crop marks -> {w, h, ox, oy} (mm; page x = x + ox) */
  const pageOf = (box, bleed, margin) => { const m = (+bleed || 0) + (margin == null ? 10 : +margin); return { w: box.w + 2 * m, h: box.h + 2 * m, ox: m - box.x0, oy: m - box.y0 }; };
  /** 3.357.0: the face of the stock that ends up outside - bends folded up (valleys) bring the top face inside (pcboxview.js's outsideFace) */
  function outsideOf(bends) { let up = 0, dn = 0; (bends || []).forEach((b) => (b.up === false ? dn++ : up++)); return up >= dn ? "under" : "top"; }
  /** 3.357.0: what the image editor needs to design the box (plain data - it is kept with the editor's document) */
  function linkOf(so, raw, net, art, ang) {
    return { sid: so.id, name: so.name, polys: raw.polys, seams: raw.seams || [], bends: raw.bends.map((b, i) => Object.assign({ a: b.a, b: b.b, up: b.up !== false, angle: ang && ang[i] != null ? ang[i] : +b.angle || 0 }, b.radius != null ? { radius: +b.radius } : {})), sheet: raw.sheet ? { t: +raw.sheet.t || 0, r: +raw.sheet.r || 0, k: raw.sheet.k != null ? +raw.sheet.k : 0.44 } : null, labels: raw.labels || null,
      net: { V: net.V, T: net.T, reg: net.reg, nReg: net.nReg, links: net.links, root: net.root }, bleed: +art.bleed || 0, stock: art.stock || "#f4efe4", faces: art.faces || null };
  }
  const pure = { splitNet, foldMats, foldMesh, allowOf, cutPoly, apply, turn, mul, bboxOf, fitArt, pageOf, earClip, onBend, outsideOf, linkOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  /* ---------------- the page ---------------- */
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const el = (t, c, txt) => { const e = doc.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const P = () => root.H3PushPull, SO = () => root.PPSolid, say = (m) => { try { P().say(m); } catch (e) { /* fine */ } };
  const ST = { so: null, net: null, raw: null, img: null, imgSrc: "", art: null, sel: -1, ang: {}, frac: 1, three: null, play: 0, drag: null };
  const DEFART = { side: "top", bleed: 3, stock: "#f4efe4" };
  const artOf = (so) => Object.assign({}, DEFART, (so && so.net) || {});
  function loadImg(src) { return new Promise((ok, no) => { if (!src) { ok(null); return; } const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("the picture could not be read")); i.src = String(src).replace(/^\/passets\/images\/(.*)$/, (m, n) => "/passets/images/" + encodeURIComponent(n)); }); }
  async function keepPic(blob, name) {
    const fd = new FormData(); fd.append("file", blob, String(name || "artwork.png").replace(/[^\w.\- ]+/g, "_"));
    const r = await fetch("/api/passets?scope=project", { method: "POST", body: fd }), j = await r.json();
    if (!r.ok || !j.name) throw new Error(j.error || "the picture was not saved"); return "/passets/images/" + j.name;
  }
  /** keep the artwork on the solid - an undo step, nothing rebuilt */
  function saveArt(label) { const so = ST.so; if (!so) return; const a = Object.assign({}, ST.art); SO().now(so.id, (x) => { x.net = a; }, label || "artwork", false); }
  /** the solid now (after an undo / a rebuild the object is a new one) */
  const soNow = () => (ST.so && P().state.M.solids.find((x) => x.id === ST.so.id)) || ST.so;

  /** draw the net in mm onto a 2D context: k px per mm, page {ox, oy, w, h}; o.art / o.lines / o.crop / o.mirror / o.sel */
  function drawNet(g, k, pg, o) {
    if (o.face) o = Object.assign({}, o, { mirror: o.face === "under" });
    const face = o.mirror ? "under" : "top", net = ST.raw, A = ST.art, H = pg.h * k, X = (x) => (o.mirror ? pg.w - (x + pg.ox) : x + pg.ox) * k, Y = (y) => H - (y + pg.oy) * k;
    g.fillStyle = o.paper || "#fff"; g.fillRect(0, 0, pg.w * k, H);
    const box = bboxOf(net.polys), bl = +A.bleed || 0;
    if (o.stock) { g.fillStyle = A.stock || DEFART.stock; net.polys.forEach((pl) => { g.beginPath(); [pl.outer].concat(pl.holes || []).forEach((L) => { L.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.closePath(); }); g.fill("evenodd"); }); }
    const fimg = ST.faces && ST.faces[face];   // 3.357.0: a face designed in the image editor - its page covers the net + bleed, as printed
    if (o.art && fimg) { const xa = X(box.x0 - bl), xb = X(box.x1 + bl); g.drawImage(fimg, Math.min(xa, xb), Y(box.y1 + bl), (box.w + 2 * bl) * k, (box.h + 2 * bl) * k); }
    else if (o.art && !ST.faces && ST.img && A.w > 0 && (o.anyFace || (A.side || "top") === face)) {
      g.save(); g.beginPath(); g.rect(X(box.x0 - bl) - (o.mirror ? (box.w + 2 * bl) * k : 0), Y(box.y1 + bl), (box.w + 2 * bl) * k, (box.h + 2 * bl) * k); g.clip();
      g.translate(X(A.x), Y(A.y)); if (o.mirror) g.scale(-1, 1); g.rotate(-(A.rot || 0) * Math.PI / 180);
      const sw = A.rot === 90 || A.rot === 270, w = (sw ? A.h : A.w) * k, h = (sw ? A.w : A.h) * k; g.drawImage(ST.img, -w / 2, -h / 2, w, h); g.restore();
    }
    if (!o.lines) return;
    const line = (pts, col, wpx, dash) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.strokeStyle = col; g.lineWidth = wpx; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
    net.polys.forEach((pl) => [pl.outer].concat(pl.holes || []).forEach((L) => line(L.concat([L[0]]), "#111", Math.max(1, k * 0.25))));
    net.bends.forEach((b, i) => line([b.a, b.b], i === o.sel ? "#f5a623" : b.up === false ? "#d03030" : "#2060d0", Math.max(1, k * (i === o.sel ? 0.6 : 0.25)), b.up === false ? [k * 2, k * 1.2] : [k * 3, k * 1, k * 0.6, k * 1]));
    const SC = { slit: "#9b30d9", glue: "#2e9e44", score: "#e07a10" };
    (net.seams || []).forEach((sm) => line(sm.pts, SC[sm.kind] || "#e07a10", Math.max(1, k * 0.3), sm.kind === "score" ? [k * 2, k] : null));
    if (o.crop) { g.strokeStyle = "#000"; g.lineWidth = Math.max(1, k * 0.15); const m = 5 * k, gap = (bl + 1) * k;
      [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]].forEach(([x, y]) => { const px = X(x), py = Y(y), sx = (x === box.x0) !== !!o.mirror ? -1 : 1, sy = y === box.y0 ? 1 : -1; g.beginPath(); g.moveTo(px + sx * gap, py); g.lineTo(px + sx * (gap + m), py); g.moveTo(px, py + sy * gap); g.lineTo(px, py + sy * (gap + m)); g.stroke(); }); }
  }
  /* ---- 2D view */
  function view2d() {
    const c = $("pnNet2d"); if (!c || !ST.raw) return;
    const r = c.getBoundingClientRect(), dpr = root.devicePixelRatio || 1; c.width = Math.max(10, r.width * dpr); c.height = Math.max(10, r.height * dpr);
    const box = bboxOf(ST.raw.polys), bl = (+ST.art.bleed || 0) + 6, pg = { w: box.w + 2 * bl, h: box.h + 2 * bl, ox: bl - box.x0, oy: bl - box.y0 };
    const k = Math.min(c.width / pg.w, c.height / pg.h); ST.v2 = { k, pg, dpr, offx: (c.width - pg.w * k) / 2, offy: (c.height - pg.h * k) / 2 };
    const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#2a2622"; g.fillRect(0, 0, c.width, c.height);
    g.translate(ST.v2.offx, ST.v2.offy); drawNet(g, k, pg, { art: true, lines: true, stock: true, sel: ST.sel, paper: "#3a352e", mirror: ST.art.side === "under" });
  }
  /** a pointer on the 2D view -> net mm */
  function toMm(e) { const c = $("pnNet2d"), r = c.getBoundingClientRect(), v = ST.v2, px = (e.clientX - r.left) * v.dpr - v.offx, py = (e.clientY - r.top) * v.dpr - v.offy; let x = px / v.k - v.pg.ox; if (ST.art.side === "under") x = (v.pg.w - px / v.k) - v.pg.ox; return [x, (v.pg.h - py / v.k) - v.pg.oy]; }
  function bendAt(p) { let best = -1, bd = 8 / ST.v2.k * ST.v2.dpr; ST.raw.bends.forEach((b, i) => { const d = sub(b.b, b.a), L = Math.hypot(d[0], d[1]) || 1, t = Math.max(0, Math.min(L, dot(sub(p, b.a), d) / L)), q = [b.a[0] + d[0] / L * t, b.a[1] + d[1] / L * t], dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd < bd) { bd = dd; best = i; } }); return best; }
  function featOf(i) { const b = ST.raw.bends[i], so = soNow(); return b && b.id && so ? so.body.features.find((f) => f.id === b.id) : null; }
  function foldBar() {
    const bar = $("pnFoldBar"); if (!bar) return; bar.innerHTML = "";
    const b = ST.raw.bends[ST.sel], f = featOf(ST.sel);
    if (!b) { bar.appendChild(el("span", "pnhint", "Click a bend line on the net to fold it here - or drag up / down on it")); return; }
    const ang = ST.ang[ST.sel] != null ? ST.ang[ST.sel] : +b.angle;
    bar.appendChild(el("b", "", (b.tab ? "🧴 " : "⌐ ") + (f ? f.name : "a bend") + " "));
    const sl = el("input"); sl.type = "range"; sl.min = "0"; sl.max = "180"; sl.step = "1"; sl.value = String(ang); sl.id = "pnFoldAng"; sl.style.width = "200px";
    const nb = el("input"); nb.type = "number"; nb.min = "0"; nb.max = "180"; nb.value = String(ang); nb.id = "pnFoldNum"; nb.style.width = "56px";
    const live = (v) => { ST.ang[ST.sel] = v; nb.value = String(v); sl.value = String(v); mockup(); };
    sl.oninput = () => live(+sl.value); sl.onchange = () => commitFold(ST.sel, +sl.value); nb.onchange = () => { const v = Math.max(0, Math.min(180, +nb.value || 0)); live(v); commitFold(ST.sel, v); };
    const ud = el("select"); ud.id = "pnFoldSide"; [["up", "Up (valley, from the printed face)"], ["down", "Down (mountain)"]].forEach(([v, t]) => { const op = el("option", "", t); op.value = v; ud.appendChild(op); }); ud.value = b.up === false ? "down" : "up";
    ud.onchange = () => commitFold(ST.sel, ST.ang[ST.sel] != null ? ST.ang[ST.sel] : +b.angle, ud.value);
    bar.append(sl, nb, el("span", "", "° "), ud);
    if (!f) bar.appendChild(el("span", "pnhint", " (a bend made by another step - set it there)"));
  }
  /** the fold set on the flat net -> its feature in the model (one undo step, rebuilt) */
  function commitFold(i, v, side) {
    const b = ST.raw.bends[i], f = featOf(i), so = soNow(); if (!b || !f || !so) return;
    b.angle = v; if (side) b.up = side !== "down"; delete ST.ang[i];
    SO().now(so.id, (x) => { const g = x.body.features.find((q) => q.id === f.id); if (!g) return false; g.angle = String(v); if (side) g.side = side; }, (b.tab ? "glue tab" : "fold") + " " + v + "° on the net", true);
    view2d(); mockup(); foldBar();
  }
  /* ---- 3D mockup */
  /** three.js - the page's own copy (H3THREE, /static/vendor/three-m3d.min.js - as ppscene.js loads it) */
  function three() {
    if (root.H3THREE) return Promise.resolve(root.H3THREE);
    return new Promise((ok, no) => { const sc = el("script"); sc.src = "/static/vendor/three-m3d.min.js"; sc.onload = () => (root.H3THREE ? ok(root.H3THREE) : no(new Error("three.js did not load"))); sc.onerror = () => no(new Error("three.js did not load")); doc.head.appendChild(sc); });
  }
  function mockup() {
    const T = root.H3THREE, c = $("pnNet3d"); if (!T || !c || !ST.net) return;
    if (!ST.three) {
      const R = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(root.devicePixelRatio || 1);
      const sc = new T.Scene(); sc.background = new T.Color(0x2a2622); sc.add(new T.HemisphereLight(0xffffff, 0x554433, 1.1)); const dl = new T.DirectionalLight(0xffffff, 1.4); dl.position.set(0.6, -0.8, 1.2); sc.add(dl);
      const cam = new T.PerspectiveCamera(35, 1, 0.1, 100000), grp = new T.Group(); sc.add(grp);
      ST.three = { R, sc, cam, grp, rx: -0.95, rz: 0.55, dist: 1, tex: null };
      c.addEventListener("pointerdown", (e) => { const t3 = ST.three, x0 = e.clientX, y0 = e.clientY, a = t3.rx, b = t3.rz; c.setPointerCapture(e.pointerId); const mv = (ev) => { t3.rz = b + (ev.clientX - x0) * 0.01; t3.rx = Math.max(-3.1, Math.min(0.2, a + (ev.clientY - y0) * 0.01)); render3(); }; const up = () => { c.removeEventListener("pointermove", mv); c.removeEventListener("pointerup", up); }; c.addEventListener("pointermove", mv); c.addEventListener("pointerup", up); });
      c.addEventListener("wheel", (e) => { e.preventDefault(); ST.three.dist *= e.deltaY > 0 ? 1.1 : 0.9; render3(); }, { passive: false });
    }
    const t3 = ST.three, net = ST.net, box = bboxOf(ST.raw.polys), bl = +ST.art.bleed || 0;
    // the face texture: the net's own page (the artwork + the stock colour), the same drawing as the print
    const pg = { w: box.w + 2 * bl, h: box.h + 2 * bl, ox: bl - box.x0, oy: bl - box.y0 }, k = Math.min(8, 4096 / Math.max(pg.w, pg.h));
    if (!t3.tex || t3.texKey !== ST.texKey) {   // 3.357.0: a texture per face - the top face and the underside (drawn mirrored, as printed - it reads right from below)
      if (t3.tex) { t3.tex.top.dispose(); t3.tex.under.dispose(); } t3.tex = {};
      for (const f of ["top", "under"]) {
        const cv = doc.createElement("canvas"); cv.width = Math.round(pg.w * k); cv.height = Math.round(pg.h * k);
        drawNet(cv.getContext("2d"), k, pg, { art: true, lines: false, stock: true, paper: ST.art.stock || DEFART.stock, face: f });
        t3.tex[f] = new T.CanvasTexture(cv); if (T.SRGBColorSpace) t3.tex[f].colorSpace = T.SRGBColorSpace;
      }
      t3.texKey = ST.texKey;
    }
    // 3.358.0: rounded folds - each bend rolls its allowance round the sheet's radius (foldMesh)
    const fm = foldMesh(net, ST.raw.bends, ST.frac, { angleOf: (k2, b) => (ST.ang[k2] != null ? ST.ang[k2] : b.angle), allow: allowOf(ST.raw.sheet) });
    const pos = fm.pos, uvT = [], uvU = [];
    fm.flat.forEach((p) => { const u = (p[0] + pg.ox) / pg.w, v = (p[1] + pg.oy) / pg.h; uvT.push(u, v); uvU.push(1 - u, v); });
    const mk = (uv) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
    const geo = mk(uvT), topM = new T.MeshStandardMaterial({ map: t3.tex.top, roughness: 0.75, side: T.FrontSide }), undM = new T.MeshStandardMaterial({ map: t3.tex.under, roughness: 0.8, side: T.BackSide });
    t3.grp.children.slice().forEach((m) => { t3.grp.remove(m); if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
    t3.grp.add(new T.Mesh(geo, topM), new T.Mesh(mk(uvU), undM));
    geo.computeBoundingSphere(); t3.center = geo.boundingSphere.center.clone(); t3.radius = geo.boundingSphere.radius || 50;
    render3();
  }
  function render3() {
    const t3 = ST.three, c = $("pnNet3d"); if (!t3 || !c) return;
    const r = c.getBoundingClientRect(); t3.R.setSize(r.width, r.height, false); t3.cam.aspect = r.width / Math.max(1, r.height); t3.cam.updateProjectionMatrix();
    const d = t3.radius * 3.2 * t3.dist, cx = t3.center;
    t3.cam.position.set(cx.x + d * Math.sin(t3.rx) * Math.sin(t3.rz) * -1, cx.y - d * Math.sin(-t3.rx) * Math.cos(t3.rz), cx.z + d * Math.cos(t3.rx)); t3.cam.up.set(0, 0, 1); t3.cam.lookAt(cx);
    t3.R.render(t3.sc, t3.cam);
  }
  /* ---- artwork */
  async function setArtSrc(src, name) {
    ST.img = await loadImg(src); const box = bboxOf(ST.raw.polys); ST.faces = null;
    ST.art = Object.assign({}, ST.art, { faces: undefined }, fitArt(box, ST.img.naturalWidth / Math.max(1, ST.img.naturalHeight), "fill", 0), { src, name: name || "" }); ST.texKey = (ST.texKey || 0) + 1;
    saveArt("artwork"); view2d(); mockup(); say("🖼 the artwork covers the net - drag it, wheel to size it, ⟳ to turn it; 🖨 Print when it sits right");
  }
  async function fromFile(f) { if (!f) return; const B = root.H3Busy, w = async () => setArtSrc(await keepPic(f, f.name), f.name); try { await (B && B.task ? B.task("🖼 Saving the artwork", w) : w()); } catch (e) { say("🖼 " + (e.message || e)); } }
  async function fromEditor() {
    const ie = root.imageEditorInstance, E = ie && ie.E; if (!E || !E.S || !E.S.w) { say("🎨 open a picture in the Image editor first (its box art) - then 🖼 From the image editor"); return; }
    const cv = E.flatten(), blob = await new Promise((ok) => cv.toBlob(ok, "image/png")), B = root.H3Busy, w = async () => setArtSrc(await keepPic(blob, (E.S.name || "box art") + ".png"), E.S.name);
    try { await (B && B.task ? B.task("🖼 Taking the artwork from the image editor", w) : w()); } catch (e) { say("🖼 " + (e.message || e)); }
  }
  function artMenu(btn) {
    const fi = el("input"); fi.type = "file"; fi.accept = "image/png,image/jpeg,image/webp"; fi.onchange = () => fromFile(fi.files && fi.files[0]);
    P().menu(btn, [{ head: "🖼 The artwork printed on the stock" }, { label: "From a picture file…", run: () => fi.click() }, { label: "🎨 From the image editor (the picture open there)", run: fromEditor },
      { label: "Fill the net (crop)", run: () => refit("fill") }, { label: "Fit inside the net (all of it)", run: () => refit("fit") }, { label: "✕ No artwork", run: () => { ST.img = null; ST.faces = null; ST.art = Object.assign({}, DEFART, { side: ST.art.side, bleed: ST.art.bleed, stock: ST.art.stock }); ST.texKey++; saveArt("no artwork"); view2d(); mockup(); } }]);
  }
  function refit(mode, rot) { if (!ST.img) return; const r = rot != null ? rot : ST.art.rot || 0; ST.art = Object.assign({}, ST.art, fitArt(bboxOf(ST.raw.polys), ST.img.naturalWidth / Math.max(1, ST.img.naturalHeight), mode, r)); ST.texKey++; saveArt("artwork " + mode); view2d(); mockup(); }
  /* ---- 3.357.0: the image editor designs both faces */
  async function loadFaces() {
    const f = ST.art.faces; ST.faces = null; if (!f || (!f.top && !f.under)) return;
    ST.faces = { top: f.top ? await loadImg(f.top).catch(() => null) : null, under: f.under ? await loadImg(f.under).catch(() => null) : null };
  }
  function editor() {
    const d = doc.getElementById("imageeditdock"); if (!d) throw new Error("the image editor is not installed (its extension)");
    try { if (d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse("imageeditdock"); } catch (e) { /* shown anyway */ }
    if (typeof root.mountImageEditor === "function") try { root.mountImageEditor(); } catch (e) { /* fine */ }
    const E = root.imageEditorInstance && root.imageEditorInstance.E; if (!E) throw new Error("the image editor did not start");
    if (!E.boxView) throw new Error("this image editor has no 📦 box design (update the image editor extension)");
    return E;
  }
  /** 🎨 Design in the image editor: the net, its folds and both faces' artwork -> a two-page document there */
  async function designInEditor() {
    if (!ST.so || !ST.net) return null;
    try {
      const link = linkOf(soNow(), ST.raw, ST.net, ST.art, ST.ang), B = root.H3Busy, name = ST.so.name;
      close();   // the window sits over the page - the image editor has to be seen
      const pd = doc.getElementById("pushpulldock"); if (pd && pd.classList.contains("maxed") && $("ppMaxBtn")) $("ppMaxBtn").click();
      const E = editor(), ied = doc.getElementById("imageeditdock");
      // the canvas and the box preview side by side want room: a short editor docker is maximized (⇲ Dock puts it back)
      try { if (ied.getBoundingClientRect().height < 420 && typeof root.toggleMax === "function" && ied.classList.contains("bdock")) root.toggleMax("imageeditdock", true); else ied.scrollIntoView({ block: "start" }); } catch (e) { /* fine */ }
      const r = await (B && B.task ? B.task("🎨 Sending the box to the image editor", () => E.boxView.design(link)) : E.boxView.design(link));
      say("🎨 " + name + " is in the image editor: " + r.w + " × " + r.h + " px at " + r.dpi + " dpi - design the Outside and Inside pages; 📤 Put on the box (or 💾) brings them back here");
      return r;
    } catch (e) { say("🎨 " + (e.message || e)); return null; }
  }
  /** the image editor's 📤: the faces' pictures onto solid sid (one undo step, nothing rebuilt); the window shows them if it is open */
  function applyFaces(sid, f) {
    const so = P().state.M.solids.find((x) => x.id === sid); if (!so) return false;
    const faces = { top: String(f.top || ""), under: String(f.under || "") };
    SO().now(sid, (x) => { x.net = Object.assign({}, DEFART, x.net || {}, { faces, bleed: f.bleed != null ? +f.bleed : ((x.net || {}).bleed ?? DEFART.bleed) }); }, "📦 box artwork from the image editor", false);
    if (ST.so && ST.so.id === sid && $("pnWin")) { ST.art = Object.assign({}, ST.art, { faces, bleed: f.bleed != null ? +f.bleed : ST.art.bleed }); loadFaces().then(() => { ST.texKey++; view2d(); mockup(); }); }
    return true;
  }
  /* ---- print */
  /** the faces a print sheet has: both when the image editor designed them (3.357.0: the outside, then the inside), else the artwork's face */
  function printFaces() { if (ST.faces) { const o = outsideOf(ST.raw.bends), i = o === "top" ? "under" : "top"; return [o, i].filter((f) => ST.faces[f]); } return [ST.art.side === "under" ? "under" : "top"]; }
  async function print(fmt, sheetIn, copiesIn) {
    const copies = Math.max(1, Math.min(500, Math.round(+copiesIn || 1)));   // 3.413.0: nested copies on a sheet
    const sheet = ["a4", "a3", "letter"].includes(sheetIn) ? sheetIn : "fit";   // 3.412.0: tiled sheets
    const box = bboxOf(ST.raw.polys), pg = pageOf(box, ST.art.bleed, 10), faces = printFaces(), name = String(ST.so.name).replace(/[^\p{L}\p{N} ._-]+/gu, "_") + " print";
    const out = ST.faces ? outsideOf(ST.raw.bends) : null, word = (f) => (out ? (f === out ? " outside" : " inside") : "");
    const B = root.H3Busy, work = async () => {
      if (fmt === "png") {
        const k = Math.min(300 / 25.4, 12000 / Math.max(pg.w, pg.h));
        for (const f of faces) { const cv = doc.createElement("canvas"); cv.width = Math.round(pg.w * k); cv.height = Math.round(pg.h * k);
          drawNet(cv.getContext("2d"), k, pg, { art: true, lines: true, crop: true, face: f });
          const blob = await new Promise((ok) => cv.toBlob(ok, "image/png")); dl(blob, name + word(f) + ".png"); }
        return { w: pg.w, h: pg.h, dpi: Math.round(k * 25.4), pages: faces.length };
      }
      const PL = root.PDFLib || (await new Promise((ok, no) => { const s = el("script"); s.src = "/static/vendor/pdf-lib.min.js"; s.onload = () => ok(root.PDFLib); s.onerror = () => no(new Error("pdf-lib could not load")); doc.head.appendChild(s); }));
      const pt = 72 / 25.4, pdf = await PL.PDFDocument.create(), RP = root.PPPrepress;
      // 3.412.0: one page the size of the net, or tiled over A4 / A3 / Letter (ppprepress.js tiles)
      // 3.413.0: copies > 1 on A4 / A3 / Letter = the net NESTED several times a sheet (ppprepress.js nest), else tiles
      const NE = copies > 1 && sheet !== "fit" && RP ? RP.nest({ w: pg.w, h: pg.h }, sheet, copies, { gap: 4, margin: 8 }) : null;
      if (NE && NE.error) throw new Error(NE.error);
      const TL = !NE && sheet !== "fit" && RP ? RP.tiles(pg, sheet, { overlap: 10, margin: 8 }) : null, spots = [], pngs = {};
      for (const face of faces) for (const tt of (NE ? Array.from({ length: NE.sheets }, (_, i) => ({ nestSheet: i })) : TL ? TL.tiles : [null])) {
      const pw = NE ? NE.sheet.w : TL ? TL.sheet.w : pg.w, ph = NE ? NE.sheet.h : TL ? TL.sheet.h : pg.h, dx = TL ? TL.margin - tt.x0 : 0, dy = TL ? TL.margin - tt.y0 : 0;
      const page = pdf.addPage([pw * pt, ph * pt]), mir = face === "under", stroke = RP ? RP.spots(PL, pdf, page) : null;
      if ((ST.img || (ST.faces && ST.faces[face])) && !pngs[face]) {   // the artwork + its bleed as a 300 dpi picture under the vector lines (embedded once a face)
        const k = Math.min(300 / 25.4, 9000 / Math.max(pg.w, pg.h)), cv = doc.createElement("canvas"); cv.width = Math.round(pg.w * k); cv.height = Math.round(pg.h * k);
        drawNet(cv.getContext("2d"), k, pg, { art: true, lines: false, face });
        pngs[face] = await pdf.embedPng(await (await new Promise((ok) => cv.toBlob(ok, "image/png"))).arrayBuffer());
      }
      for (const pl of (NE ? NE.place.filter((q) => q.sheet === tt.nestSheet) : [null])) {
      const png = pngs[face];
      if (png) page.drawImage(png, !pl ? { x: dx * pt, y: dy * pt, width: pg.w * pt, height: pg.h * pt } : pl.rot ? { x: (pl.x + pg.h) * pt, y: pl.y * pt, width: pg.w * pt, height: pg.h * pt, rotate: PL.degrees(90) } : { x: pl.x * pt, y: pl.y * pt, width: pg.w * pt, height: pg.h * pt });
      // the net page's (u, v) mm -> the sheet's: shifted into a tile, or a nested copy's cell (turned 90° counter-clockwise)
      const T2 = (u, v) => (pl ? (pl.rot ? [pl.x + pg.h - v, pl.y + u] : [pl.x + u, pl.y + v]) : [u + dx, v + dy]);
      const P2 = (q) => { const m = T2(mir ? pg.w - (q[0] + pg.ox) : q[0] + pg.ox, q[1] + pg.oy); return [m[0] * pt, m[1] * pt]; }, rgb = (h) => PL.rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
      const seg = (a, b, col, w, dash) => page.drawLine({ start: { x: P2(a)[0], y: P2(a)[1] }, end: { x: P2(b)[0], y: P2(b)[1] }, thickness: w * pt, color: rgb(col), dashArray: dash ? dash.map((d) => d * pt) : undefined });
      // 3.412.0: the cut lines as the spot colour "Dieline", the folds as "Creases" (a print shop's cutter reads them; ppprepress.js spots)
      const cuts = [];
      ST.raw.polys.forEach((pl) => [pl.outer].concat(pl.holes || []).forEach((L) => L.forEach((p, i) => cuts.push([P2(p), P2(L[(i + 1) % L.length])]))));
      if (stroke) {
        stroke("Dieline", cuts, 0.25 * pt, null);
        const up = ST.raw.bends.filter((x) => x.up !== false).map((x) => [P2(x.a), P2(x.b)]), dn = ST.raw.bends.filter((x) => x.up === false).map((x) => [P2(x.a), P2(x.b)]);
        if (up.length) stroke("Creases", up, 0.25 * pt, [3, 1, 0.6, 1].map((d) => d * pt));
        if (dn.length) stroke("Creases", dn, 0.25 * pt, [2, 1.2].map((d) => d * pt));
        spots.push(cuts.length);
      } else {
        ST.raw.polys.forEach((pl) => [pl.outer].concat(pl.holes || []).forEach((L) => L.forEach((p, i) => seg(p, L[(i + 1) % L.length], "#000000", 0.25))));
        ST.raw.bends.forEach((b) => seg(b.a, b.b, b.up === false ? "#d03030" : "#2060d0", 0.25, b.up === false ? [2, 1.2] : [3, 1, 0.6, 1]));
      }
      const SC = { slit: "#9b30d9", glue: "#2e9e44", score: "#e07a10" }; (ST.raw.seams || []).forEach((sm) => { for (let i = 0; i + 1 < sm.pts.length; i++) seg(sm.pts[i], sm.pts[i + 1], SC[sm.kind] || "#e07a10", 0.3, sm.kind === "score" ? [2, 1] : null); });
      const bl = +ST.art.bleed || 0; [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]].forEach(([x, y]) => { const sx = x === box.x0 ? -1 : 1, sy = y === box.y0 ? -1 : 1; seg([x + sx * (bl + 1), y], [x + sx * (bl + 6), y], "#000000", 0.15); seg([x, y + sy * (bl + 1)], [x, y + sy * (bl + 6)], "#000000", 0.15); });
      }
      if (NE) page.drawText(copies + " copies of " + ST.so.name + " - " + NE.perSheet + " a sheet, sheet " + (tt.nestSheet + 1) + " of " + NE.sheets + (faces.length > 1 ? " (" + face + ")" : "") + " - print at 100 %, cut each one on its lines", { x: 8 * pt, y: 3 * pt, size: 6 });
      else if (TL) {                                     // a tile: the overlap band, registration crosses, its label
        const ln = (x1, y1, x2, y2, col, w, dash) => page.drawLine({ start: { x: x1 * pt, y: y1 * pt }, end: { x: x2 * pt, y: y2 * pt }, thickness: w * pt, color: PL.rgb(parseInt(col.slice(1, 3), 16) / 255, parseInt(col.slice(3, 5), 16) / 255, parseInt(col.slice(5, 7), 16) / 255), dashArray: dash });
        const m = TL.margin, A = TL.area, ov = TL.overlap;
        [[m, m], [m + A.w, m], [m, m + A.h], [m + A.w, m + A.h]].forEach(([x, y]) => { ln(x - 4, y, x + 4, y, "#000000", 0.15); ln(x, y - 4, x, y + 4, "#000000", 0.15); });
        if (tt.col < TL.cols - 1) ln(m + A.w - ov, m, m + A.w - ov, m + A.h, "#999999", 0.15, [2 * pt, 2 * pt]);
        if (tt.row < TL.rows - 1) ln(m, m + ov, m + A.w, m + ov, "#999999", 0.15, [2 * pt, 2 * pt]);
        page.drawText(tt.label + " (" + TL.cols + " × " + TL.rows + " sheets" + (faces.length > 1 ? ", " + face : "") + ") - print at 100 %; lay the next sheet over the grey band, line up the crosses, tape", { x: m * pt, y: (m * 0.3) * pt, size: 6 });
      } else
      page.drawText(ST.so.name + (out ? (face === out ? " - OUTSIDE" : " - INSIDE (print on the back: turn the sheet over side to side)") : "") + " - print at 100 % (actual size) on the stock, then cut on the black lines; blue = fold up (valley), red = fold down (mountain)" + (mir ? " - mirrored: this is the underside" : ""), { x: 4 * pt, y: 3 * pt, size: 6 });
      }
      pdf.setTitle(ST.so.name + " print"); dl(new Blob([await pdf.save()], { type: "application/pdf" }), name + ".pdf");
      return { w: pg.w, h: pg.h, pages: pdf.getPageCount(), sheet, tiles: TL ? { cols: TL.cols, rows: TL.rows, landscape: TL.landscape } : null, nest: NE ? { perSheet: NE.perSheet, sheets: NE.sheets, copies } : null, spots: spots.length > 0 };
    };
    try { const r = await (B && B.task ? B.task("🖨 Making the print sheet", work) : work()); ST.lastPrint = Object.assign({ fmt }, r); say("🖨 " + name + "." + fmt + " - " + Math.round(r.w) + " × " + Math.round(r.h) + " mm at 1:1" + (r.dpi ? ", " + r.dpi + " dpi" : "") + (r.pages > 1 ? ", " + r.pages + " sides (outside + inside)" : "") + " (the net + " + (+ST.art.bleed || 0) + " mm bleed + crop marks) - print at 100 %, then cut"); return r; }
    catch (e) { say("🖨 " + (e.message || e)); return null; }
  }
  /** 3.413.0: 🖨 ▸ several copies: how many (the app's own box), then nested on the sheets */
  function copiesPrint(sheet) {
    const ask = root.H3Ask ? root.H3Ask.text("🖨 Several copies", "How many boxes? (nested as many to a sheet as fit)", "4") : Promise.resolve("4");
    return ask.then((v) => { const n = Math.round(+v); if (!(n >= 1)) return null; return print("pdf", sheet, n); });
  }
  function dl(blob, name) { const a = el("a"); a.href = URL.createObjectURL(blob); a.download = name; doc.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  /* ---- the window */
  function css() { if ($("pnCss")) return; const s = el("style"); s.id = "pnCss"; s.textContent = "#pnWin{position:fixed;inset:4vh 3vw;z-index:2147483300;background:var(--panel,#1d1a15);color:var(--text,#e8e2d6);border:1px solid var(--line,#3a342a);border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.6);display:flex;flex-direction:column;font-size:13px}"
    + "#pnWin .pnhead,#pnWin .pnbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px 10px;border-bottom:1px solid var(--line,#3a342a)}#pnWin .pnbody{flex:1;display:flex;min-height:0}#pnWin .pnbody>div{flex:1;display:flex;flex-direction:column;min-width:0}"
    + "#pnWin canvas{flex:1;width:100%;min-height:0;display:block}#pnWin .pnhint{color:var(--dim,#9a917f);font-size:12px}#pnWin button{cursor:pointer}#pnWin select{width:auto;max-width:260px}#pnWin label{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}"; doc.head.appendChild(s); }
  async function open(so) {
    if (!so || !root.PPSheet || !root.PPSheet.rulesOf(so)) { say("📦 the net & mockup is for sheet metal, card or paper - ▤ Sheet metal ▸ Make it sheet metal first"); return null; }
    close(); css();
    const B = root.H3Busy, r = await (B && B.heavy ? B.heavy("Unfolding the sheet", () => root.PPFlat.run(so)) : root.PPFlat.run(so)).catch((e) => { say("📦 " + (e.message || e)); return null; });
    if (!r || !r.net || !r.net.polys.length) { if (r) say("📦 the sheet did not unfold"); return null; }
    ST.so = so; ST.raw = r.net; ST.sel = -1; ST.ang = {}; ST.frac = 1; ST.three = null; ST.texKey = 1; ST.art = artOf(so);
    const T = await three().catch(() => null), tri = T && T.ShapeUtils ? (o, h) => T.ShapeUtils.triangulateShape(o.map((p) => new T.Vector2(p[0], p[1])), h.map((L) => L.map((p) => new T.Vector2(p[0], p[1])))) : null;
    ST.net = splitNet(r.net.polys, r.net.bends, tri);
    ST.img = ST.art.src ? await loadImg(ST.art.src).catch(() => null) : null;
    await loadFaces();
    const w = el("div"); w.id = "pnWin"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", "Net and mockup");
    const box = bboxOf(r.net.polys);
    w.innerHTML = `<div class="pnhead"><b>📦 ${so.name} - the net & mockup</b><span class="pnhint">${Math.round(box.w)} × ${Math.round(box.h)} mm flat · ${r.net.bends.length} bend${r.net.bends.length === 1 ? "" : "s"} · ${ST.net.nReg} panel${ST.net.nReg === 1 ? "" : "s"}</span><span style="flex:1"></span>`
      + `<button type="button" id="pnArt">🖼 Artwork ▾</button><button type="button" id="pnRot" title="Turn the artwork 90°">⟳ 90°</button>`
      + `<label title="Which face of the stock the artwork is printed on - the underside prints mirrored">Printed on <select id="pnSide"><option value="top">the top face</option><option value="under">the underside</option></select></label>`
      + `<label title="How far the artwork runs past the cut lines (so a slightly off cut shows no white edge)">Bleed <input id="pnBleed" type="number" min="0" max="20" step="0.5" style="width:52px"> mm</label>`
      + `<label title="The stock's own colour - where no artwork is, and the inside">Stock <input id="pnStock" type="color"></label>`
      + `<button type="button" id="pnDesign" title="The net in the image editor at its exact size - two pages, the outside and the inside, the dieline on top; a split view folds the box as you design it">🎨 Design in the image editor</button>`
      + `<button type="button" id="pnPrint">🖨 Print ▾</button><button type="button" id="pnClose" title="Close (Esc)">✕</button></div>`
      + `<div class="pnbar" id="pnFoldBar"></div><div class="pnbody"><div><canvas id="pnNet2d" title="The net - drag the artwork, wheel to size it; click a bend line to fold it, drag up / down on it"></canvas></div>`
      + `<div><canvas id="pnNet3d" title="The mockup - drag to turn it, wheel to zoom"></canvas><div class="pnbar"><span>Folded</span><input id="pnFrac" type="range" min="0" max="100" value="100" style="flex:1"><button type="button" id="pnPlay" title="Watch it fold up">▶</button></div></div></div>`;
    doc.body.appendChild(w);
    $("pnSide").value = ST.art.side; $("pnBleed").value = String(ST.art.bleed); $("pnStock").value = ST.art.stock;
    $("pnClose").onclick = close; $("pnDesign").onclick = () => designInEditor(); $("pnArt").onclick = () => artMenu($("pnArt")); $("pnRot").onclick = () => refit("fill", ((ST.art.rot || 0) + 90) % 360);
    $("pnSide").onchange = () => { ST.art.side = $("pnSide").value; ST.texKey++; saveArt("artwork on the " + (ST.art.side === "under" ? "underside" : "top face")); view2d(); mockup(); };
    $("pnBleed").onchange = () => { ST.art.bleed = Math.max(0, Math.min(20, +$("pnBleed").value || 0)); ST.texKey++; saveArt("bleed " + ST.art.bleed + " mm"); view2d(); mockup(); };
    $("pnStock").onchange = () => { ST.art.stock = $("pnStock").value; ST.texKey++; saveArt("stock colour"); view2d(); mockup(); };
    $("pnPrint").onclick = () => P().menu($("pnPrint"), [{ head: "🖨 Print on the stock - 1:1, then cut" }, { label: ".pdf - artwork + bleed, cut / fold lines, crop marks (print at 100 %)", run: () => print("pdf") }, { label: ".pdf over A4 sheets - a big net in tiles to tape together (home printing)", run: () => print("pdf", "a4") }, { label: ".pdf over A3 sheets (tiled)", run: () => print("pdf", "a3") }, { label: ".pdf over Letter sheets (tiled)", run: () => print("pdf", "letter") }, { label: ".pdf - several copies on A4 sheets… (small boxes, nested)", run: () => copiesPrint("a4") }, { label: ".pdf - several copies on A3 sheets…", run: () => copiesPrint("a3") }, { label: ".png - the same at 300 dpi", run: () => print("png") }, { label: "▭ Flat pattern only (lines - .dxf / .svg for a cutter)…", run: () => root.PPFlat.menu($("pnPrint"), soNow()) }]);
    $("pnFrac").oninput = () => { ST.frac = +$("pnFrac").value / 100; mockup(); };
    $("pnPlay").onclick = () => { cancelAnimationFrame(ST.play); const t0 = performance.now(), D = 2600; const f = (t) => { const k = Math.min(1, (t - t0) / D); ST.frac = k; $("pnFrac").value = String(Math.round(k * 100)); mockup(); if (k < 1 && $("pnWin")) ST.play = requestAnimationFrame(f); }; ST.play = requestAnimationFrame(f); };
    const c2 = $("pnNet2d");
    c2.addEventListener("pointerdown", (e) => {
      const p = toMm(e), bi = bendAt(p); c2.setPointerCapture(e.pointerId);
      if (bi >= 0) { ST.sel = bi; const b = ST.raw.bends[bi], a0 = ST.ang[bi] != null ? ST.ang[bi] : +b.angle; ST.drag = { kind: "fold", y0: e.clientY, a0, moved: false }; foldBar(); view2d(); return; }
      if (ST.img) ST.drag = { kind: "art", p0: p, x0: ST.art.x, y0: ST.art.y };
    });
    c2.addEventListener("pointermove", (e) => {
      const d = ST.drag; if (!d) return;
      if (d.kind === "fold") { const v = Math.max(0, Math.min(180, Math.round(d.a0 + (d.y0 - e.clientY) * 0.6))); if (v !== d.a0) d.moved = true; ST.ang[ST.sel] = v; if ($("pnFoldAng")) { $("pnFoldAng").value = String(v); $("pnFoldNum").value = String(v); } mockup(); return; }
      const p = toMm(e); ST.art.x = d.x0 + (p[0] - d.p0[0]); ST.art.y = d.y0 + (p[1] - d.p0[1]); ST.texKey++; view2d(); mockup();
    });
    c2.addEventListener("pointerup", () => { const d = ST.drag; ST.drag = null; if (!d) return; if (d.kind === "fold" && d.moved) commitFold(ST.sel, ST.ang[ST.sel]); else if (d.kind === "art" && (ST.art.x !== d.x0 || ST.art.y !== d.y0)) saveArt("artwork moved"); });
    c2.addEventListener("wheel", (e) => { if (!ST.img) return; e.preventDefault(); const f = e.deltaY > 0 ? 1 / 1.06 : 1.06; ST.art.w *= f; ST.art.h *= f; ST.texKey++; view2d(); mockup(); clearTimeout(ST.wt); ST.wt = setTimeout(() => saveArt("artwork size"), 500); }, { passive: false });
    ST.key = (e) => { if (e.key === "Escape" && $("pnWin")) { e.stopPropagation(); close(); } }; doc.addEventListener("keydown", ST.key, true);
    ST.rs = () => { view2d(); render3(); }; root.addEventListener("resize", ST.rs);
    foldBar(); view2d(); mockup();
    say("📦 the net of " + so.name + " - 🖼 put the artwork on it, click a bend line to fold it, 🖨 Print the sheet to cut");
    return w;
  }
  function close() { const w = $("pnWin"); if (!w) return; cancelAnimationFrame(ST.play); if (ST.three) { try { ST.three.R.dispose(); } catch (e) { /* fine */ } } ST.three = null; if (ST.key) doc.removeEventListener("keydown", ST.key, true); if (ST.rs) root.removeEventListener("resize", ST.rs); w.remove(); }
  root.PPNet = Object.assign({}, pure, { open, close, print, copiesPrint, state: ST, setArtSrc, fromEditor, commitFold, mockup, designInEditor, applyFaces });
})(typeof window !== "undefined" ? window : globalThis);
