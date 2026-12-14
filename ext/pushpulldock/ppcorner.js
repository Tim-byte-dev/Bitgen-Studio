/* bitGen Studio — ext/pushpulldock/ppcorner.js (3.379.0): ◎ LIVE CORNERS ON THE 📏 SKETCHER'S FLAT FACES (window.PPCorner / require()).
 *
 * Tim (14 Dec, the Illustrator card "Master your corners - 3 simple tricks": 01 round corner = click & drag, 02 inverted round corner
 * = Alt + click & drag, 03 chamfer corner = Alt + double-click & drag): "can we add this to image-editor all shape /line/pen tools and
 * sketcher please". The image editor has had it since 3.376.0 (pclivecorner.js); this is the Sketcher's half - the flat faces you
 * draw (▭ Rectangle, ⬠ Polygon, ╱ Line loops) before they are pushed / pulled.
 *
 * With one or more flat faces picked (⬚ Select / the ✥ Move it turns into / ⟳ Rotate), every sharp corner of each face's outline shows
 * a small ◎ just inside it, in the 3D view:
 *   drag it inwards          = a ROUND corner (the further, the bigger - the radius in the tip)
 *   Alt + drag               = an INVERTED round corner (a bite out of it - a circle round the corner itself)
 *   Alt + double-click, drag = a CHAMFER (a straight cut)
 *   Shift + any of these     = every corner of the face at once
 *   Alt + click (no drag) on a rounded corner = its kind changes, its size kept
 * A rounded corner keeps its ◎: drag it again for another size (back to the corner = sharp again). One undo step per drag. Esc while
 * dragging = back.
 * THE MODEL stays polygonal (like ⌒ curves): the arc's points are real vertices of the face's loop (one per 15° of arc), so Push/Pull,
 * snaps, Offset keep working. The face keeps a record per corner, F.cr = [{r (m), kind, c (the corner), s, e (the run's first / last
 * point)}] - found again by where s and e are; saved with the model (ppgeo fromJson). A corner whose vertex is shared with another
 * face (a box's side, a face split by a line, a line drawn to it, a ⌒ curve) shows no ◎ - only the face it is drawn in (a rectangle
 * drawn on a face: that face's hole follows) may change. The circle tool's faces show none (they are round already).
 * The 2D maths are static/cornergeo.js (shared with the image editor), in the face's own plane.
 *
 * Pure (Node: scripts/test-corner379.js): corners(M, F), setCorner(M, F, key, r, kind), keyOf(c), frame(M, F), snap / unsnap.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById);
  const G = () => root.PPGeo || (isNode ? require("./ppgeo.js") : null);
  const CG = () => root.CornerGeo || (typeof require === "function" ? require("../../static/cornergeo.js") : null);
  const KINDS = ["round", "inverted", "chamfer"];
  const near3 = (a, b, e) => !!a && !!b && Math.abs(a[0] - b[0]) < (e || 1e-6) && Math.abs(a[1] - b[1]) < (e || 1e-6) && Math.abs(a[2] - b[2]) < (e || 1e-6);
  const P3 = (p) => (Array.isArray(p) && p.length === 3 && p.every((x) => isFinite(+x)) ? p.map(Number) : null);
  const r9 = (x) => Math.round(x * 1e9) / 1e9;
  /** a face's plane frame: o (the plane's point nearest the world's origin - it does not move when the loop starts at another
      corner), n, u / w (right-handed: u × w = n) -> to2 / to3 */
  function frame(M, F) {
    const g = G(), P = g.facePlane(M, F), B = g.basis(P.n), v = g.v3, o = v.mul(P.n, P.d);
    return { o, n: P.n, u: B.u, w: B.w, to2: (p) => g.to2(p, o, B), to3: (q) => v.add(o, v.add(v.mul(B.u, q[0]), v.mul(B.w, q[1]))).map(r9) };
  }
  const sameSet = (a, b) => { if (a.length !== b.length) return false; const s = new Set(a); return b.every((x) => s.has(x)); };
  /** the other loops vertex v of F.loops[0] is in: allowed only where that loop is the same outline (its host's hole, a face on its
      back) -> [{F, li}] | null (shared with another face's outline, a line, a ⌒ curve) */
  function twinsOf(M, F, v) {
    const L = F.loops[0], out = [];
    if ((M.e || []).some((E) => E.a === v || E.b === v)) return null;
    if ((M.cv || []).some((c) => c.a === v || c.b === v || (c.mid || []).includes(v))) return null;
    for (const H of M.f) {
      for (let li = 0; li < H.loops.length; li++) {
        if (H === F && li === 0) continue;
        const l = H.loops[li]; if (!l.includes(v)) continue;
        if (!sameSet(l, L)) return null;
        out.push({ F: H, li });
      }
    }
    return out;
  }
  /** the run of loop L from the vertex at s to the vertex at e: forward, unless the face was turned over - the run is the way round
      whose points all stay as near the corner as its ends (an arc / a cut never reaches further) */
  function runOf(M, L, rec) {
    const n = L.length, a = L.findIndex((i) => near3(M.v[i], rec.s)), b = L.findIndex((i) => near3(M.v[i], rec.e));
    if (a < 0 || b < 0 || a === b) return null;
    const d = (p) => Math.hypot(p[0] - rec.c[0], p[1] - rec.c[1], p[2] - rec.c[2]), lim = Math.max(d(rec.s), d(rec.e)) * 1.0001 + 1e-9;
    const tight = (from, k) => { for (let j = 1; j < k - 1; j++) if (d(M.v[L[(from + j) % n]]) > lim) return false; return true; };
    const fw = (b - a + n) % n + 1, bw = (a - b + n) % n + 1;
    if (fw <= n - 2 && tight(a, fw)) return { a, b, len: fw, rev: false };
    if (bw <= n - 2 && tight(b, bw)) return { a: b, b: a, len: bw, rev: true };
    return null;
  }
  const idx = (L, k) => (k % L.length + L.length) % L.length;
  /** a corner's identity across edits: where it is (its 2D point in the face's frame) */
  const keyOf = (c) => [c.C[0], c.C[1]];
  const findC = (list, key) => list.find((x) => Math.abs(x.C[0] - key[0]) < 1e-6 && Math.abs(x.C[1] - key[1]) < 1e-6) || null;
  /** every corner a ◎ can sit on (F.loops[0]): sharp corners whose two sides are straight, and recorded ones ->
      [{i (its index - a record: the run's first), v, run, C, P, N (2D), C3, r, kind, rec, ...geo}] */
  function corners(M, F) {
    const cg = CG(), out = [];
    if (!F || !F.loops || !F.loops[0] || F.loops[0].length < 3 || F.circ === "circle") return out;
    const L = F.loops[0], n = L.length, fr = frame(M, F), skip = new Set();
    (Array.isArray(F.cr) ? F.cr : []).forEach((rec) => {
      const run = runOf(M, L, rec); if (!run) return;
      const ids = []; for (let k = 0; k < run.len; k++) ids.push(idx(L, run.a + k));
      if (ids.some((k) => skip.has(k))) return;
      if (ids.some((k) => !twinsOf(M, F, L[k]))) return;
      const Pv = L[idx(L, run.a - 1)], Nv = L[idx(L, run.b + 1)];
      const P = fr.to2(M.v[Pv]), N = fr.to2(M.v[Nv]), S = fr.to2(M.v[L[run.a]]), E = fr.to2(M.v[L[run.b]]);
      const C = cg.meet(P, S, N, E) || fr.to2(rec.c), g = cg.geo(C, P, N); if (!cg.sharp(g)) return;
      ids.forEach((k) => skip.add(k));
      out.push(Object.assign({ i: run.a, v: L[run.a], run: ids, C, P, N, C3: fr.to3(C), r: +rec.r || 0, kind: KINDS.includes(rec.kind) ? rec.kind : "round", rec }, g));
    });
    for (let i = 0; i < n; i++) {
      if (skip.has(i)) continue;
      const v = L[i], tw = twinsOf(M, F, v); if (!tw) continue;
      const C = fr.to2(M.v[v]), P = fr.to2(M.v[L[idx(L, i - 1)]]), N = fr.to2(M.v[L[idx(L, i + 1)]]), g = cg.geo(C, P, N);
      if (!cg.sharp(g)) continue;
      out.push(Object.assign({ i, v, run: [i], C, P, N, C3: M.v[v].slice(), r: 0, kind: "", rec: null }, g));
    }
    return out;
  }
  /** replace positions [i .. i + k - 1] (wrapping) of loop L by ids -> the new loop (in place: the same first vertex unless the run
      wraps past it) */
  function splice(L, i, k, ids) {
    const n = L.length; i = idx(L, i);
    if (i + k <= n) return L.slice(0, i).concat(ids, L.slice(i + k));
    return L.slice(i + k - n, i).concat(ids);
  }
  /** in a twin loop (its own order), the run of the vertices `old` (in F's order) replaced by ids (reversed when the twin runs the other way) */
  function spliceTwin(l, old, ids) {
    const n = l.length, pos = old.map((v) => l.indexOf(v)); if (pos.some((p) => p < 0)) return l;
    const fwd = old.length < 2 || idx(l, pos[1] - pos[0]) === 1;
    const start = fwd ? pos[0] : pos[pos.length - 1];
    return splice(l, start, old.length, fwd ? ids : ids.slice().reverse());
  }
  const recIn = (H, s, e) => (Array.isArray(H.cr) ? H.cr.findIndex((x) => (near3(x.s, s) && near3(x.e, e)) || (near3(x.s, e) && near3(x.e, s))) : -1);
  /** corner `key` of F made `kind` with radius r (metres; <= 0 = sharp again); a recorded corner is made sharp first -> {ok, why, r} */
  function setCorner(M, F, key, r, kind) {
    const cg = CG(), g = G();
    let c = findC(corners(M, F), key); if (!c) return { ok: false, why: "that corner is not there any more" };
    const fr = frame(M, F);
    const twinsAll = () => { const t = new Map(); c.run.forEach((k) => (twinsOf(M, F, F.loops[0][k]) || []).forEach((x) => t.set(x.F.id + ":" + x.li, x))); return [...t.values()]; };
    if (c.rec) {                                                         // back to one sharp corner where its sides meet
      const old = c.run.map((k) => F.loops[0][k]), tw = twinsAll(), vC = M.v.push(c.C3.slice()) - 1;
      const s = c.rec.s, e = c.rec.e;
      tw.forEach((x) => { x.F.loops[x.li] = spliceTwin(x.F.loops[x.li], old, [vC]); if (x.li === 0) { const j = recIn(x.F, s, e); if (j >= 0) x.F.cr.splice(j, 1); } });
      F.loops[0] = splice(F.loops[0], c.i, c.run.length, [vC]);
      F.cr = F.cr.filter((x) => x !== c.rec); if (!F.cr.length) delete F.cr;
      c = findC(corners(M, F), key);
      if (!c) return { ok: !(r > 0), why: r > 0 ? "the corner could not be found again" : "", r: 0 };
    }
    if (!(r > 0)) return { ok: true, r: 0 };
    const k = KINDS.includes(kind) ? kind : "round", t = cg.cut(c, r); if (!(t > 1e-7)) return { ok: false, why: "the sides are too short", r: 0 };
    const pts = cg.arcPts(c, t, k).map((q) => fr.to3(q)), ids = pts.map((p) => M.v.push(p) - 1), tw = twinsAll(), v = F.loops[0][c.i];
    tw.forEach((x) => { x.F.loops[x.li] = spliceTwin(x.F.loops[x.li], [v], ids); });
    F.loops[0] = splice(F.loops[0], c.i, 1, ids);
    const rr = r9(cg.radiusOf(c, t)), rec = { r: rr, kind: k, c: c.C3.slice(), s: pts[0], e: pts[pts.length - 1] };
    F.cr = (Array.isArray(F.cr) ? F.cr : []).concat([rec]);
    tw.forEach((x) => { if (x.li === 0) x.F.cr = (Array.isArray(x.F.cr) ? x.F.cr : []).concat([{ r: rr, kind: k, c: c.C3.slice(), s: rec.e, e: rec.s }]); });
    if (F.circ) delete F.circ;                                           // not a regular polygon any more (its Segments would redraw it)
    void g;
    return { ok: true, r: rr, t };
  }
  /** every listed corner (keys) set - one after another, each found again by where it is */
  function setMany(M, F, keys, r, kind) { let n = 0, rr = 0; const why = []; keys.forEach((k) => { const o = setCorner(M, F, k, r, kind); if (o.ok) { n++; rr = Math.max(rr, o.r || 0); } else if (o.why) why.push(o.why); }); return { n, why, r: rr }; }
  /** what a live drag may change, kept to put back: the vertex count, the faces' loops and records */
  function snap(M, faces) { return { v0: M.v.length, keep: faces.map((F) => ({ F, loops: F.loops.map((l) => l.slice()), cr: F.cr ? JSON.parse(JSON.stringify(F.cr)) : null, circ: F.circ })) }; }
  function unsnap(M, s) {
    if (!s) return; M.v.length = s.v0;
    s.keep.forEach((k) => { k.F.loops = k.loops.map((l) => l.slice()); if (k.cr) k.F.cr = JSON.parse(JSON.stringify(k.cr)); else delete k.F.cr; if (k.circ) k.F.circ = k.circ; else delete k.F.circ; });
  }
  /** the faces a change to F's corners can touch: F + every face holding a loop of the same outline */
  function family(M, F) { const out = [F], L = F.loops[0]; M.f.forEach((H) => { if (H !== F && H.loops.some((l) => sameSet(l, L))) out.push(H); }); return out; }
  /** ppgeo fromJson: a face's corner records, cleaned */
  function clean(cr) {
    if (!Array.isArray(cr)) return null;
    const out = cr.map((x) => (x && P3(x.c) && P3(x.s) && P3(x.e) && +x.r > 0 ? { r: +x.r, kind: KINDS.includes(x.kind) ? x.kind : "round", c: P3(x.c), s: P3(x.s), e: P3(x.e) } : null)).filter(Boolean).slice(0, 400);
    return out.length ? out : null;
  }
  const pure = { corners, setCorner, setMany, keyOf, findC, frame, snap, unsnap, family, clean, twinsOf, runOf, KINDS };
  if (isNode || !(root.document && root.document.getElementById)) { if (typeof module !== "undefined" && module.exports) module.exports = pure; if (root && !root.document) root.PPCorner = pure; return; }

  /* ================================ the browser ================================ */
  const doc = root.document;
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null);
  const U = { drag: null, hover: null, raf: 0, hud: null, lastAlt: { t: 0, key: "" }, list: [], lastEnd: 0 };
  const TOOLS = ["select", "move", "rotate"];
  const say = (t) => { const p = P(); if (p && p.msg) p.msg(t); };
  const fmt = (m) => (G().fmtLen ? G().fmtLen(m) : (+m).toFixed(3) + " m");
  const NAME = { round: "◜ round", inverted: "◝ inverted round", chamfer: "◸ chamfer" };
  function solidGids(M) { const s = new Set(); (M.solids || []).forEach((x) => s.add(x.gid)); (M.g || []).forEach((g) => { if (g.solid) s.add(g.id); }); return s; }
  /** the picked flat faces a ◎ can work on now */
  function targets() {
    const st = ST(); if (!st || !st.M || !st.V || !st.T || !st.sel) return [];
    const dk = doc.getElementById("pushpulldock"); if (!dk || dk.classList.contains("dockgone") || dk.classList.contains("collapsed")) return [];
    const tn = st.T.name ? st.T.name() : ""; if (!TOOLS.includes(tn)) return [];
    if (st.P && st.P.on && st.P.on()) return [];
    const ids = (st.sel.f || []); if (!ids.length || ids.length > 12) return [];
    const M = st.M, sg = solidGids(M), hg = G().hiddenGroups ? G().hiddenGroups(M, st.group) : new Set();
    return ids.map((id) => G().face(M, id)).filter((F) => F && (F.grp || null) === (st.group || null) && !sg.has(F.grp) && !G().isHidden(M, F, hg));
  }
  function hudCanvas() {
    const st = ST(); if (!st || !st.V) return null;
    const cv = st.V.canvas, host = cv.parentElement; if (!host) return null;
    if (!U.hud || !U.hud.isConnected) { U.hud = doc.createElement("canvas"); U.hud.id = "ppCornerHud"; U.hud.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;z-index:5"; host.appendChild(U.hud); }
    const w = cv.clientWidth, h = cv.clientHeight; if (U.hud.width !== w || U.hud.height !== h) { U.hud.width = w; U.hud.height = h; U.hud.style.width = w + "px"; U.hud.style.height = h + "px"; }
    const g = U.hud.getContext("2d"); g.clearRect(0, 0, w, h); return g;
  }
  /** the widgets on screen now -> [{F, c, x, y (canvas px), key}] */
  function widgets() {
    const st = ST(), out = []; if (!st || !st.V) return out;
    const V = st.V, D = U.drag;
    const faces = D ? [D.F] : targets();
    faces.forEach((F) => {
      const fr = frame(st.M, F);
      corners(st.M, F).forEach((c) => {
        const s0 = V.screen(c.C3); if (!(s0[2] <= 1)) return;
        // 16 px in from the corner on screen (a press within 8 px of the corner itself stays the corner's - ppedit moves it) (or the arc's middle): the bisector's length in px per metre here
        const b3 = G().v3.add(G().v3.mul(fr.u, c.b[0]), G().v3.mul(fr.w, c.b[1])), L = Math.max(1e-4, Math.min(c.lenIn, c.lenOut) * 0.25);
        const s1 = V.screen(G().v3.add(c.C3, G().v3.mul(b3, L))), ppm = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]) / L; if (!(ppm > 1e-6)) return;
        const w2 = CG().widgetAt(c, c.r, 16 / ppm), sw = V.screen(fr.to3(w2)); if (!(sw[2] <= 1)) return;
        out.push({ F, c, x: sw[0], y: sw[1], key: keyOf(c), cx: s0[0], cy: s0[1] });
      });
    });
    return out;
  }
  function draw() {
    U.raf = 0;
    const g = hudCanvas(); if (!g) return;
    const list = widgets(); U.list = list;
    if (!list.length && !U.drag) return;                                 // nothing picked that can have one: the loop stops (a pick starts it again)
    const D = U.drag;
    list.forEach((w) => {
      const on = D ? (D.all || sameKey(w.key, D.key)) : U.hover === hkey(w);
      const col = on ? "#ff8a00" : "#2680eb";
      g.save(); g.lineWidth = 1.4; g.strokeStyle = col; g.fillStyle = "rgba(255,255,255,.94)";
      g.beginPath(); g.arc(w.x, w.y, 5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(w.x, w.y, 1.9, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.restore();
    });
    if (D && D.moved) {
      const w = list.find((x) => sameKey(x.key, D.key)) || list[0];
      if (w) { g.save(); g.font = "12px sans-serif"; g.fillStyle = "#ff8a00"; g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 3;
        const t = NAME[D.kind] + " " + fmt(D.shown != null ? D.shown : D.r) + (D.all ? " - every corner" : ""); g.strokeText(t, w.x + 10, w.y - 10); g.fillText(t, w.x + 10, w.y - 10); g.restore(); }
    }
    U.raf = root.requestAnimationFrame(draw);
  }
  const sameKey = (a, b) => !!a && !!b && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
  const hkey = (w) => w.F.id + ":" + w.key.map((x) => Math.round(x * 1e5)).join(",");
  const kick = () => { if (!U.raf) U.raf = root.requestAnimationFrame(draw); };
  const mpos = (V, e) => { const r = V.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function hitAt(V, e) { const m = mpos(V, e); let best = null; widgets().forEach((w) => { const d = Math.hypot(w.x - m[0], w.y - m[1]); if (d <= 6.5 && (!best || d < best.d)) best = { d, w }; }); return best ? best.w : null; }
  /** the pointer on the face's plane -> 2D in its frame | null */
  function planePt(V, e, D) {
    const r = V.ray(e), v = G().v3, den = v.dot(D.fr.n, r.d); if (Math.abs(den) < 1e-9) return null;
    const t = v.dot(v.sub(D.fr.o, r.o), D.fr.n) / den; if (!(t > 0)) return null;
    return D.fr.to2(v.add(r.o, v.mul(r.d, t)));
  }
  function applyNow(D) {
    const M = ST().M; unsnap(M, D.snap);
    return D.all ? setMany(M, D.F, D.keys, D.r, D.kind) : setCorner(M, D.F, D.key, D.r, D.kind);
  }
  /** the Measurements box: "◎ Radius" and the radius now (typing one right after a corner drag sets it exactly) */
  function vcbShow(r) { const L = doc.getElementById("ppVcbL"), B = doc.getElementById("ppVcb"); if (L) L.textContent = "◎ Radius"; if (B && doc.activeElement !== B) B.value = r > 0 ? fmt(r) : ""; }
  function finish(D, label) {
    const st = ST(), M = st.M; unsnap(M, D.snap);
    const o = D.all ? setMany(M, D.F, D.keys, D.r, D.kind) : setCorner(M, D.F, D.key, D.r, D.kind);
    const ok = D.all ? o.n > 0 : o.ok;
    if (!ok) { unsnap(M, D.snap); st.V.rebuild(); say("◎ " + ((o.why && (o.why[0] || o.why)) || "that corner could not change")); return false; }
    P().commit(label, D.before);
    const r = o.r != null ? o.r : D.r;
    U.last = { fid: D.F.id, keys: D.all ? D.keys : [D.key], kind: D.kind, all: D.all, before: D.before, n: st.undo.length, M: st.M, label };
    vcbShow(r);
    if (st.T && st.T.arch && st.T.arch.props && !(st.T.arch.sel && st.T.arch.sel())) { try { st.T.arch.props(); } catch (e) { /* the panel */ } }   // the face's area in ⚙ Properties
    say(r > 0 ? "◎ " + (D.all ? "every corner" : "the corner") + ": " + NAME[D.kind] + " " + fmt(r) + " - type a radius for an exact size · drag its ◎ again to change it (to the corner = sharp) · Ctrl+Z: back"
      : "◎ " + (D.all ? "every corner" : "the corner") + " sharp again");
    return true;
  }
  /** typed into the Measurements box right after a corner drag (nothing else changed since): that drag's corners get this radius -
      still ONE step (the drag's step is replaced) -> true when it was ours */
  function vcb(text) {
    const st = ST(), L = U.last; if (!L || !st || st.M !== L.M || st.undo.length !== L.n) return false;
    const pv = G().parseVcb(text); if (!pv || pv.sides || !pv.vals || !pv.vals.length || !(pv.vals[0] >= 0)) return false;
    const F = G().face(st.M, L.fid); if (!F) return false;
    const r = pv.vals[0], o = setMany(st.M, F, L.keys, r, L.kind);
    if (!o.n) { say("◎ " + (o.why[0] || "that radius does not fit")); return true; }
    if (st.undo[st.undo.length - 1] === L.before) st.undo.pop();
    P().commit(L.label, L.before); L.n = st.undo.length;
    vcbShow(o.r); kick();
    say(r > 0 ? "◎ " + (L.all ? "every corner" : "the corner") + ": " + NAME[L.kind] + " " + fmt(o.r) + (o.r < r - 1e-9 ? " (as big as its sides allow)" : "") + " · Ctrl+Z: back" : "◎ sharp again");
    return true;
  }
  function cancel() { const D = U.drag; if (!D) return; U.drag = null; unsnap(ST().M, D.snap); ST().V.rebuild(); kick(); say("◎ back as it was"); }
  function install() {
    const st = ST(); if (!st || !st.V || !st.V.canvas) { root.setTimeout(install, 500); return; }
    const V = st.V; if (V.ppCorner) return; V.ppCorner = true;
    const ss = V.setSel; V.setSel = function () { const r = ss.apply(this, arguments); kick(); return r; };
    const rb = V.rebuild; V.rebuild = function () { const r = rb.apply(this, arguments); kick(); return r; };
    try { V.controls.addEventListener("change", kick); } catch (e) { /* fine */ }
    root.setInterval(() => { if (!U.raf && targets().length) kick(); }, 400);   // a tool change (⬚ -> ✥ ...) or the docker shown again
    const cv = V.canvas;
    cv.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || U.drag) return;
      const w = hitAt(V, e); if (!w) return;
      e.stopImmediatePropagation(); e.preventDefault(); U.lastEnd = Date.now();
      const M = ST().M, now = Date.now(), akey = hkey(w);
      let kind = w.c.rec ? w.c.kind : "round";
      if (e.altKey) { kind = U.lastAlt.key === akey && now - U.lastAlt.t < 400 ? "chamfer" : "inverted"; U.lastAlt = { t: now, key: akey }; }
      const all = !!e.shiftKey, keys = all ? corners(M, w.F).map(keyOf) : [w.key];
      U.drag = { F: w.F, c: w.c, key: w.key, keys, all, kind, r: w.c.r, moved: false, x0: e.clientX, y0: e.clientY, alt: !!e.altKey,
        before: P().snapshot(), snap: snap(M, family(M, w.F)), fr: frame(M, w.F) };
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
      kick();
    }, true);
    cv.addEventListener("pointermove", (e) => {
      const D = U.drag;
      if (!D) {
        if (e.buttons) return;
        const w = hitAt(V, e), h = w ? hkey(w) : null;
        if (h !== U.hover) { U.hover = h; cv.style.cursor = h ? "pointer" : ""; kick(); }
        return;
      }
      e.stopImmediatePropagation();
      if (!D.moved && Math.hypot(e.clientX - D.x0, e.clientY - D.y0) < 3) return;
      const q = planePt(V, e, D); if (!q) return;
      D.moved = true; D.r = CG().rFromDrag(D.c, q[0], q[1]);
      const o = applyNow(D); D.shown = o && o.r != null ? o.r : D.r;
      V.rebuild(); vcbShow(D.shown);
    }, true);
    const end = (e) => {
      const D = U.drag; if (!D) return;
      e.stopImmediatePropagation(); U.drag = null; U.lastEnd = Date.now();
      try { cv.releasePointerCapture(e.pointerId); } catch (x) { /* fine */ }
      if (D.moved) { finish(D, NAME[D.kind].replace(/^\S+ /, "") + " corner" + (D.all ? "s" : "")); kick(); return; }
      unsnap(ST().M, D.snap);
      if (D.alt && D.c.rec && D.kind !== D.c.kind) {                     // an Alt click on a rounded corner: its kind changes, its size kept
        D.r = D.c.r; D.moved = true; finish(D, D.kind + " corner");
      } else say("◎ drag the ◎ inwards: a round corner · Alt+drag: inverted · Alt+double-click & drag: a chamfer · Shift: every corner");
      kick();
    };
    cv.addEventListener("pointerup", end, true);
    // the click / double-click the browser makes from a widget press never reaches the tools (a double-click would open a group)
    const eat = (e) => { if (Date.now() - U.lastEnd < 450) { e.stopImmediatePropagation(); e.preventDefault(); } };
    cv.addEventListener("click", eat, true); cv.addEventListener("dblclick", eat, true);
    cv.addEventListener("pointercancel", (e) => { if (U.drag) { e.stopImmediatePropagation(); cancel(); } }, true);
    root.addEventListener("keydown", (e) => { if (e.key === "Escape" && U.drag) { e.stopImmediatePropagation(); e.preventDefault(); cancel(); } }, true);
    kick();
  }
  root.PPCorner = Object.assign({}, pure, { state: U, targets, vcb, widgets: () => widgets().map((w) => ({ face: w.F.id, key: w.key, x: w.x, y: w.y, cx: w.cx, cy: w.cy, r: w.c.r, kind: w.c.kind || "", rec: !!w.c.rec })), install, cancel });
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", install); else root.setTimeout(install, 0);
})(typeof window !== "undefined" ? window : globalThis);
