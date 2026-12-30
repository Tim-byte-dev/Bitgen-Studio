/* ext/slidesdock/slidemorph.js — 🎞 SLIDES (3.578.0): MORPH, and every transition drawn on a canvas - window.SlideMorph / require() (all but show / preview pure).
 *
 * Tim (30 Dec, verbatim): "can you add morph transitions to slides. create a slideshow for bitgen studio presentation. make it dynamic and exciting."
 * What is on both slides goes from its old place to its new one: it moves, grows, turns, changes its colour and its shape; words fly to where they stand on the next slide, also when the
 * sentence is a different one; what is only on one of the two fades. For the show (slideshow.js), the ▷ try-out on the page and the 🎬 film (slidefilm.js).
 *
 *   pairs(a, b, deck)     -> [{a, b, z}]  which item of the slide before is which on this one (one of the two may be null). In this order: the same name (as "!!name" does it in PowerPoint),
 *                            a copy of the other (item.k: a slide or an item that was duplicated), both the title / the same placeholder, the same words, the same picture, a like shape nearby
 *   mix(a, b, e)          -> {x, y, w, h, rot} on the way; turning goes the short way round
 *   outline(kind)         -> 96 points of a shape, from its top, clockwise: any shape can become any other
 *   words(ctx, it, deck)  -> every word of a text and where it stands (slidedraw.js lines), measured from the middle of its box
 *   draw(ctx, A, B, deck, t, scale, images)              the morph at t (0 … 1)
 *   between(ctx, A, B, kind, t, deck, scale, images, back)   any transition at t: morph, fade, push, wipe, zoom, none
 *   secs(slide)           how long it takes: its own time, else 1.2 s for a morph and 0.45 s for the others
 *   names(deck)           -> Map(item id -> the name PowerPoint needs to do the same)
 *   show(host, …) / preview(…)   (page) played over an element */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, K = () => (node ? require("./slidecore.js") : root.SlideCore), D = () => (node ? require("./slidedraw.js") : root.SlideDraw);
  const lerp = (a, b, e) => a + (b - a) * e, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), out = (t) => 1 - Math.pow(1 - t, 3);
  const rgb = (c) => { const m = /^#(..)(..)(..)$/.exec(c || ""); return m ? [1, 2, 3].map((i) => parseInt(m[i], 16)) : null; }, tint = (a, b, e) => { const p = rgb(a), q = rgb(b); if (!p || !q) return b || a; return "rgb(" + p.map((v, i) => Math.round(lerp(v, q[i], e))).join(",") + ")"; };
  const secs = (s) => (s && s.tsec > 0 ? s.tsec : s && s.transition === "morph" ? 1.2 : 0.45);

  /* ---------------------------------------------------------------- what is what */
  const own = (i) => String(i.name || "").trim().toLowerCase(), said = (i) => String(i.text || "").replace(/\s+/g, " ").trim().toLowerCase(), seen = (i) => !(i.type === "text" && !String(i.text || "").trim()) && !(i.type === "image" && !i.src);
  function pairs(A, B, deck) {
    const L = (A ? A.items : []).filter(seen), R = (B ? B.items : []).filter(seen), P = [], tl = new Set(), tr = new Set(), T = K().theme(deck);
    const take = (same) => { for (const b of R) { if (tr.has(b)) continue; let best = null, far = Infinity; for (const a of L) { if (tl.has(a) || !same(a, b)) continue; const d = Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2); if (d < far) { far = d; best = a; } } if (best) { tl.add(best); tr.add(b); P.push({ a: best, b }); } } };
    const kin = (i) => i.k || i.id, body = (i) => i.type === "text" || i.type === "shape", like = (a, b) => a.type === b.type || (body(a) && body(b));
    take((a, b) => own(a) && own(a) === own(b)); const free = (a, b) => !own(a) && !own(b) || own(a) === own(b);
    take((a, b) => free(a, b) && kin(a) === kin(b) && like(a, b)); take((a, b) => free(a, b) && a.role && a.role === b.role && a.type === b.type); take((a, b) => free(a, b) && body(a) && body(b) && said(a) && said(a) === said(b)); take((a, b) => free(a, b) && a.type === "image" && b.type === "image" && a.src === b.src);
    take((a, b) => free(a, b) && a.type === b.type && (a.type === "chart" || a.type === "table")); take((a, b) => free(a, b) && a.type === "shape" && b.type === "shape" && !said(a) && !said(b) && a.shape === b.shape && (a.fill || T.accent) === (b.fill || T.accent));
    L.forEach((a) => { if (!tl.has(a)) P.push({ a, b: null }); }); R.forEach((b) => { if (!tr.has(b)) P.push({ a: null, b }); });
    P.forEach((p) => { p.za = p.a ? L.indexOf(p.a) / Math.max(1, L.length) : null; p.zb = p.b ? R.indexOf(p.b) / Math.max(1, R.length) : null; }); return P;
  }
  const mid = (i) => [i.x + i.w / 2, i.y + i.h / 2];
  function mix(a, b, e) { let d = ((b.rot || 0) - (a.rot || 0)) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; const p = mid(a), q = mid(b), w = lerp(a.w, b.w, e), h = lerp(a.h, b.h, e); return { x: lerp(p[0], q[0], e) - w / 2, y: lerp(p[1], q[1], e) - h / 2, w, h, rot: (a.rot || 0) + d * e }; }

  /* ---------------------------------------------------------------- shapes */
  const N = 96, OUT = {};
  function corners(kind) {
    switch (kind) {
      case "triangle": return [[50, 0], [100, 100], [0, 100]]; case "diamond": return [[50, 0], [100, 50], [50, 100], [0, 50]]; case "rarrow": return [[62, 0], [100, 50], [62, 100], [62, 70], [0, 70], [0, 30], [62, 30]]; case "larrow": return [[38, 0], [38, 30], [100, 30], [100, 70], [38, 70], [38, 100], [0, 50]];
      case "star": return Array.from({ length: 10 }, (_, i) => { const t = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 19.1 : 50; return [50 + r * Math.cos(t), 52 + r * Math.sin(t)]; });
      case "round": { const o = [[50, 0]]; [[88, 12, -90], [88, 88, 0], [12, 88, 90], [12, 12, 180]].forEach(([x, y, s]) => { for (let i = 0; i <= 6; i++) { const t = (s + i * 15) * Math.PI / 180; o.push([x + 12 * Math.cos(t), y + 12 * Math.sin(t)]); } }); return o; }
      case "ellipse": return Array.from({ length: N }, (_, i) => { const t = -Math.PI / 2 + i / N * 2 * Math.PI; return [50 + 50 * Math.cos(t), 50 + 50 * Math.sin(t)]; });
      default: return [[50, 0], [100, 0], [100, 100], [0, 100], [0, 0]];
    }
  }
  /** a shape's outline as N points: its corners are among them, so that it is still sharp at both ends of the way */
  function outline(kind) {
    if (OUT[kind]) return OUT[kind]; const C = corners(kind), n = C.length; if (n >= N) return (OUT[kind] = C.slice(0, N)); const len = C.map((p, i) => Math.hypot(C[(i + 1) % n][0] - p[0], C[(i + 1) % n][1] - p[1])), all = len.reduce((a, b) => a + b, 0), take = len.map((l) => Math.max(1, Math.floor(l / all * N))); let left = N - take.reduce((a, b) => a + b, 0);
    while (left !== 0) { let k = 0; const f = len.map((l, i) => (left > 0 ? l / take[i] : take[i] > 1 ? -l / take[i] : -Infinity)); f.forEach((v, i) => { if (v > f[k]) k = i; }); take[k] += Math.sign(left); left -= Math.sign(left); }
    const o = []; C.forEach((p, i) => { const q = C[(i + 1) % n]; for (let j = 0; j < take[i]; j++) o.push([lerp(p[0], q[0], j / take[i]), lerp(p[1], q[1], j / take[i])]); }); return (OUT[kind] = o);
  }
  /** an item's body: {fill, line, lw, kind} - a text box has none */
  const skin = (it, deck) => { if (it.type !== "shape") return null; const s = K().shapeLook(it, deck); if (it.shape === "line") return { kind: "line", fill: "none", line: s.fill === "none" ? s.line : s.fill, lw: Math.max(1, it.lw || 4) }; return { kind: it.shape, fill: s.fill, line: s.lw ? s.line : "none", lw: s.lw }; };
  function body(g, a, b, box, e, deck) {
    const s = a && skin(a, deck), q = b && skin(b, deck); if (!s && !q) return; const from = s || q, to = q || s, fade = !s ? e : !q ? 1 - e : 1, was = g.globalAlpha, line = from.kind === "line" || to.kind === "line";
    if (line && from.kind !== to.kind) { [[from, 1 - e], [to, e]].forEach(([k, m]) => { g.globalAlpha = was * fade * m; paint(g, outline(k.kind === "line" ? "rect" : k.kind), box, k.kind === "line" ? "none" : k.fill, k.line, k.lw, k.kind === "line"); }); g.globalAlpha = was; return; }
    const P = outline(from.kind), Q = outline(to.kind), pts = line ? null : from.kind === to.kind ? P : P.map((p, i) => [lerp(p[0], Q[i][0], e), lerp(p[1], Q[i][1], e)]), part = (x, y) => (x === "none" && y === "none" ? null : x === "none" ? [y, e] : y === "none" ? [x, 1 - e] : [tint(x, y, e), 1]), f = part(from.fill, to.fill), l = part(from.line, to.line);
    if (f) { g.globalAlpha = was * fade * f[1]; paint(g, pts, box, f[0], "none", 0, false); } if (l) { g.globalAlpha = was * fade * l[1]; paint(g, pts, box, "none", l[0], lerp(from.lw || (line ? 0 : 0), to.lw || 0, e) || Math.max(from.lw, to.lw), line); } g.globalAlpha = was;
  }
  function paint(g, pts, box, fill, line, lw, flat) { g.beginPath(); if (flat) { g.moveTo(box.x, box.y + box.h / 2); g.lineTo(box.x + box.w, box.y + box.h / 2); } else { pts.forEach((p, i) => { const x = box.x + p[0] / 100 * box.w, y = box.y + p[1] / 100 * box.h; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); } if (fill !== "none" && !flat) { g.fillStyle = fill; g.fill(); } if (line !== "none" && lw) { g.strokeStyle = line; g.lineWidth = lw; g.lineJoin = "round"; g.stroke(); } }

  /* ---------------------------------------------------------------- words */
  function words(g, it, deck) {
    if (!String(it.text || "").trim()) return []; const o = D().layout(g, it, deck, { x: 0, y: 0, w: it.w, h: it.h }), L = o.L, W = []; g.font = o.font;
    for (const r of o.rows) { if (r.y > it.h + L.size || r.y < -L.size) continue; if (r.mark) W.push({ t: r.mark, x: r.mx - it.w / 2, y: r.y - it.h / 2, w: g.measureText(r.mark).width, c: o.accent, L, mark: true }); let at = 0; for (const p of r.t.split(/(\s+)/)) { if (p && !/^\s/.test(p)) W.push({ t: p, x: r.x + g.measureText(r.t.slice(0, at)).width + (r.gap || 0) * (r.t.slice(0, at).match(/ /g) || []).length - it.w / 2, y: r.y - it.h / 2, w: g.measureText(p).width, c: L.color, L, u: L.u }); at += p.length; } } return W;
  }
  /** which word of the one is which of the other: the longest run of words both say in the same order; then a word that stands somewhere else */
  function same(A, B) {
    const n = A.length, m = B.length, key = (w) => (w.mark ? "\u0001" : "") + w.t.toLowerCase().replace(/[.,;:!?"“”„()]+$/g, ""), a = A.map(key), b = B.map(key), P = [], ua = new Set(), ub = new Set();
    if (n * m <= 250000) { const T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]); let i = 0, j = 0; while (i < n && j < m) { if (a[i] === b[j]) { P.push([i, j]); ua.add(i++); ub.add(j++); } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; } }
    b.forEach((k, j) => { if (ub.has(j) || k.length < 4) return; const i = a.findIndex((v, x) => v === k && !ua.has(x)); if (i >= 0) { P.push([i, j]); ua.add(i); ub.add(j); } }); if (P.length < Math.min(n, m) / 3) return { P: [], A, B };      /* one "the" of a whole sentence must not fly about on its own */
    return { P, A: A.filter((_, i) => !ua.has(i)), B: B.filter((_, j) => !ub.has(j)) };
  }
  const face = (L, size) => `${L.i ? "italic " : ""}${L.b ? "700" : "400"} ${size}px '${L.font}', sans-serif`, alike = (p, q) => p.font === q.font && p.b === q.b && p.i === q.i;
  function word(g, w, x, y, size, c, al) { if (al <= 0.003) return; const was = g.globalAlpha; g.globalAlpha = was * clamp(al, 0, 1); g.font = face(w.L, size); g.fillStyle = c; g.fillText(w.t, x, y); if (w.u) g.fillRect(x, y + size * 0.1, w.w * size / w.L.size, Math.max(1, size / 16)); g.globalAlpha = was; }
  function text(g, a, b, box, e, t, deck) {
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2, A = a ? words(g, a, deck) : [], B = b ? words(g, b, deck) : []; if (!A.length && !B.length) return; g.textBaseline = "alphabetic"; const S = same(A, B), go = 1 - clamp(t / 0.45, 0, 1), come = clamp((t - 0.45) / 0.55, 0, 1), much = (L, i) => L.some((w) => Math.abs(w.y) + w.L.size * 0.3 > i.h / 2 + 1), ka = a ? [box.w / a.w, box.h / a.h] : [1, 1], kb = b ? [box.w / b.w, box.h / b.h] : [1, 1]; if ((a && much(A, a)) || (b && much(B, b))) { g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.clip(); }      /* more words than its box holds: cut off as on the slide */
   
    S.A.forEach((w) => word(g, w, cx + w.x * ka[0], cy + w.y * ka[1], w.L.size, w.c, go)); S.B.forEach((w) => word(g, w, cx + w.x * kb[0], cy + w.y * kb[1], w.L.size, w.c, come));
    S.P.forEach(([i, j]) => { const p = A[i], q = B[j], x = cx + lerp(p.x, q.x, e), y = cy + lerp(p.y, q.y, e), s = lerp(p.L.size, q.L.size, e), c = tint(p.c, q.c, e); if (p.t === q.t && alike(p.L, q.L)) word(g, q, x, y, s, c, 1); else { word(g, p, x, y, s, c, t < 0.5 ? 1 : 1 - (t - 0.5) * 2); word(g, q, x, y, s, c, t < 0.5 ? t * 2 : 1); } });
  }

  /* ---------------------------------------------------------------- pictures, tables, charts */
  function picture(g, a, b, box, e, t, images) {
    const ia = a && images[a.src], ib = b && images[b.src], one = (im, R) => { if (im && im.naturalWidth && R.sw > 0 && R.sh > 0) g.drawImage(im, R.sx, R.sy, R.sw, R.sh, R.x, R.y, R.w, R.h); }, C = K();
    if (a && b && a.src === b.src && ia) { const at = (it) => C.picRect(Object.assign({}, it, { x: -it.w / 2, y: -it.h / 2 }), ia.naturalWidth, ia.naturalHeight), p = at(a), q = at(b), R = {}; Object.keys(p).forEach((k) => { R[k] = lerp(p[k], q[k], e); }); R.x += box.x + box.w / 2; R.y += box.y + box.h / 2; one(ia, R); return; }
    const was = g.globalAlpha; if (a) { g.globalAlpha = was * (b ? (t < 0.5 ? 1 : 2 - 2 * t) : 1); one(ia, ia ? C.picRect(Object.assign({}, a, { x: box.x, y: box.y, w: box.w, h: box.h }), ia.naturalWidth, ia.naturalHeight) : {}); } if (b) { g.globalAlpha = was * (a ? clamp(t * 2, 0, 1) : 1); one(ib, ib ? C.picRect(Object.assign({}, b, { x: box.x, y: box.y, w: box.w, h: box.h }), ib.naturalWidth, ib.naturalHeight) : {}); } g.globalAlpha = was;
  }
  /** a table or a chart (or two kinds that have nothing in common): each drawn as it is, stretched to where the box is now, the one through the other */
  function cross(g, a, b, box, t, deck, images) { const was = g.globalAlpha, one = (it, al) => { if (!it || al <= 0.003) return; g.save(); g.globalAlpha = was * al; g.translate(box.x, box.y); g.scale(box.w / it.w, box.h / it.h); D().drawItem(g, Object.assign({}, it, { x: 0, y: 0, rot: 0 }), deck, images); g.restore(); }; one(a, b ? (t < 0.5 ? 1 : 2 - 2 * t) : 1); one(b, a ? clamp(t * 2, 0, 1) : 1); }

  /* ---------------------------------------------------------------- a moment of it */
  function draw(g, A, B, deck, t, scale, images) {
    const e = ease(clamp(t, 0, 1)), C = K(), P = A._pairs && A._pairs.of === B ? A._pairs.P : pairs(A, B, deck); g.save(); g.scale(scale, scale); g.fillStyle = tint(C.bgOf(A, deck), C.bgOf(B, deck), e); g.fillRect(0, 0, deck.w, deck.h);
    const z = (p) => (p.za == null ? p.zb + 1e-6 : p.zb == null ? p.za - 1e-6 : lerp(p.za, p.zb, e));
    P.slice().sort((p, q) => z(p) - z(q)).forEach(({ a, b }) => {
      const it = b || a, box = a && b ? mix(a, b, e) : { x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot || 0 }; g.save(); if (!a) g.globalAlpha = clamp((t - 0.42) / 0.58, 0, 1); if (!b) g.globalAlpha = 1 - clamp(t / 0.5, 0, 1); if (g.globalAlpha > 0.003) {
        if (box.rot) { const c = mid(box); g.translate(c[0], c[1]); g.rotate(box.rot * Math.PI / 180); g.translate(-c[0], -c[1]); }
        if (it.type === "image" && (!a || a.type === "image")) picture(g, a, b, box, e, t, images); else if (it.type === "table" || it.type === "chart" || (a && b && a.type !== b.type && (a.type === "image" || b.type === "image" || a.type === "table" || a.type === "chart"))) cross(g, a, b, box, t, deck, images); else { body(g, a, b, box, e, deck); if (a && b) text(g, a, b, box, e, t, deck); else text(g, it, it, box, 1, 1, deck); } }
      g.restore(); }); g.restore();
  }
  function between(g, A, B, kind, t, deck, scale, images, back) {
    const W = deck.w * scale, H = deck.h * scale, one = (s) => D().draw(g, s, deck, scale, images), e = out(clamp(t, 0, 1)); if (!A || t >= 1 || !kind || kind === "none") return one(B); if (kind === "morph") return back ? draw(g, B, A, deck, 1 - t, scale, images) : draw(g, A, B, deck, t, scale, images);
    if (kind === "push") { const s = back ? -1 : 1; g.save(); g.translate(-s * W * e, 0); one(A); g.translate(s * W, 0); one(B); g.restore(); return; }
    one(A); g.save(); if (kind === "wipe") { g.beginPath(); g.rect(0, 0, W * e, H); g.clip(); one(B); } else { const k = kind === "zoom" ? lerp(0.6, 1, e) : 1, c = layer(W, H, g); if (c) { const q = c.getContext("2d"); q.clearRect(0, 0, c.width, c.height); D().draw(q, B, deck, scale, images); g.globalAlpha = e; g.drawImage(c, W / 2 * (1 - k), H / 2 * (1 - k), W * k, H * k); } else { g.globalAlpha = e; one(B); } } g.restore();
  }
  let spare = null; const layer = (W, H, g) => { const d = root.document || (g.canvas && g.canvas.ownerDocument); if (!d) return null; if (!spare) spare = d.createElement("canvas"); const w = Math.ceil(W), h = Math.ceil(H); if (spare.width !== w || spare.height !== h) { spare.width = w; spare.height = h; } return spare; };

  /* ---------------------------------------------------------------- PowerPoint: its Morph goes by the shapes' names */
  function names(deck) {
    const L = deck.slides, up = new Map(), f = (i) => { while (up.has(i)) i = up.get(i); return i; }, all = new Map(), o = new Map(); let before = null; for (const s of L) { if (s.hidden) continue; if (before && s.transition === "morph") pairs(before, s, deck).forEach((p) => { if (!p.a || !p.b) return; [p.a, p.b].forEach((i) => all.set(i.id, i)); const x = f(p.a.id), y = f(p.b.id); if (x !== y) up.set(y, x); }); before = s; }
    const G = new Map(), ROLE = { title: "Title", sub: "Subtitle", body: "Content", body2: "Content 2" }; let n = 0; all.forEach((i, id) => { const r = f(id); if (!G.has(r)) G.set(r, []); G.get(r).push(i); });
    G.forEach((g) => { const nm = g.map((i) => String(i.name || "").trim()).find(Boolean), same = g.every((i) => i.role && i.role === g[0].role); const say = nm ? "!!" + nm : "!!m" + ++n + (same ? " " + ROLE[g[0].role] : ""); g.forEach((i) => o.set(i.id, say)); }); return o;
  }

  /** is any pair's text another one that shares words? then PowerPoint should go word by word */
  const byWord = (A, B, deck) => pairs(A, B, deck).some((p) => p.a && p.b && said(p.a) && said(p.b) && said(p.a) !== said(p.b));

  const api = { byWord, ease, pairs, mix, outline, words, same, draw, between, secs, names, tint };
  if (node) { module.exports = api; return; }

  /* ---------------------------------------------------------------- the page */
  /** played over a host element (its size is the slide's): done() is called when the last moment stands. -> {stop()} */
  function show(host, A, B, kind, o) {
    const doc = host.ownerDocument, win = doc.defaultView || root, k = o.k, dpr = Math.min(2, win.devicePixelRatio || 1), c = doc.createElement("canvas"), g = c.getContext("2d"), ms = o.secs * 1000; let live = true, t0 = 0; c.className = "slmorph"; c.width = Math.max(2, Math.round(o.deck.w * k * dpr)); c.height = Math.max(2, Math.round(o.deck.h * k * dpr)); c.style.cssText = `position:absolute;left:0;top:0;width:${o.deck.w * k}px;height:${o.deck.h * k}px;z-index:3;pointer-events:none`;
    between(g, A, B, kind, 0, o.deck, c.width / o.deck.w, o.images, o.back); host.appendChild(c); if (o.first) o.first();
    const end = () => { if (!live) return; live = false; if (o.done) o.done(); c.remove(); }, step = (now) => { if (!live) return; if (!t0) t0 = now; const t = Math.min(1, (now - t0) / ms); between(g, A, B, kind, t, o.deck, c.width / o.deck.w, o.images, o.back); if (t < 1) win.requestAnimationFrame(step); else { if (o.done) o.done(); live = false; c.style.transition = "opacity .09s"; c.style.opacity = "0"; win.setTimeout(() => c.remove(), 110); } }; win.requestAnimationFrame(step); return { stop: end, canvas: c };
  }
  api.show = show; root.SlideMorph = api;
})(typeof window !== "undefined" ? window : globalThis);
