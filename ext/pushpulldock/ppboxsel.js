/* bitGen Studio — ext/pushpulldock/ppboxsel.js (3.197.0): ▭ WINDOW / CROSSING BOX SELECTION in the 📏 Sketcher (window.PPBoxSel /
 * require()) - B3 of claude/PROPOSAL-LIVE-MOVE-AND-SPINE.md (Tim: "selection is awkward" - no window / crossing box).
 *
 * ➤ Select, press on empty space and drag a box (as SketchUp / Fusion):
 *   left → right = WINDOW (a solid outline): only what lies wholly inside is picked
 *   right → left = CROSSING (a dashed outline): anything the box touches is picked
 * A group / a 🧊 solid counts as one thing (all of it is picked); inside a group (double-clicked) its own faces and lines.
 * Shift = in / out (toggle), Ctrl = add, Ctrl+Shift = take out - as clicks. What is hidden (👁) is never picked.
 *
 * Pure (Node: scripts/test-pp319700.js): rectOf, inRect, segHitsRect, triHas, hits, merge.
 */
(function (root) {
  "use strict";
  /** the box from the press (a) to the pointer (b), screen px -> {x0, y0, x1, y1, crossing} (dragged leftward = crossing) */
  function rectOf(a, b) { return { x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]), crossing: b[0] < a[0] }; }
  const inRect = (p, r) => p[0] >= r.x0 && p[0] <= r.x1 && p[1] >= r.y0 && p[1] <= r.y1;
  const front = (p) => p[2] == null || p[2] <= 1;                      // V.screen's z > 1 = behind the camera
  function segX(a, b, c, d) {                                         // do segments a-b and c-d cross (2D)
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
    return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
  }
  /** a segment touching the box (an end inside or crossing a side) */
  function segHitsRect(a, b, r) {
    if (inRect(a, r) || inRect(b, r)) return true;
    const c = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
    return c.some((p, i) => segX(a, b, p, c[(i + 1) % 4]));
  }
  /** a point inside a triangle (2D) */
  function triHas(t, q) {
    const s = (p, a, b) => (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
    const d1 = s(q, t[0], t[1]), d2 = s(q, t[1], t[2]), d3 = s(q, t[2], t[0]);
    return !(((d1 < 0) || (d2 < 0) || (d3 < 0)) && ((d1 > 0) || (d2 > 0) || (d3 > 0)));
  }
  /** one thing on screen {pts, segs, tris} (screen points [x, y, z]) in the box? window: every point inside; crossing: a point
      inside, an edge through it, or the box inside one of its faces */
  function hits(it, r, crossing) {
    const pts = it.pts || []; if (!pts.length) return false;
    if (!crossing) return pts.every((p) => front(p) && inRect(p, r));
    if (pts.some((p) => front(p) && inRect(p, r))) return true;
    if ((it.segs || []).some(([a, b]) => front(a) && front(b) && segHitsRect(a, b, r))) return true;
    const c = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
    return (it.tris || []).some((t) => t.every(front) && c.some((q) => triHas(t, q)));
  }
  /** the selection after the box: mode "set" | "toggle" (Shift) | "add" (Ctrl) | "remove" (Ctrl+Shift); sel / got = {f, e} */
  function merge(sel, got, mode) {
    const out = { f: (sel.f || []).slice(), e: (sel.e || []).slice() };
    if (mode === "set") return { f: got.f.slice(), e: got.e.slice() };
    ["f", "e"].forEach((k) => got[k].forEach((id) => {
      const i = out[k].indexOf(id);
      if (mode === "remove") { if (i >= 0) out[k].splice(i, 1); }
      else if (mode === "toggle" && i >= 0) out[k].splice(i, 1);
      else if (i < 0) out[k].push(id);
    }));
    return out;
  }
  const pure = { rectOf, inRect, segHitsRect, triHas, hits, merge };
  if (!root.document || !root.document.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), G = () => root.PPGeo;
  const B = { on: false, a: null, r: null, mode: "set", el: null, moved: false };
  /** a press on empty space with ➤ Select: the box may start (it shows once the pointer moves 4 px) */
  function start(ev) {
    const st = ST(); if (!st || !st.V) return false;
    B.on = true; B.moved = false; B.a = [ev.clientX, ev.clientY]; B.r = null;
    const sh = ev.shiftKey, ct = ev.ctrlKey || ev.metaKey; B.mode = ct && sh ? "remove" : ct ? "add" : sh ? "toggle" : "set";
    return true;
  }
  function move(ev) {
    if (!B.on) return false;
    if (!B.moved && Math.hypot(ev.clientX - B.a[0], ev.clientY - B.a[1]) < 4) return true;
    B.moved = true; B.r = rectOf(B.a, [ev.clientX, ev.clientY]);
    if (!B.el) { B.el = root.document.createElement("div"); B.el.id = "ppBoxSel"; root.document.body.appendChild(B.el); }
    const r = B.r, s = B.el.style;
    s.cssText = "position:fixed;pointer-events:none;z-index:60;left:" + r.x0 + "px;top:" + r.y0 + "px;width:" + (r.x1 - r.x0) + "px;height:" + (r.y1 - r.y0) + "px;" +
      "border:1px " + (r.crossing ? "dashed" : "solid") + " var(--tiger,#4f8bd6);background:" + (r.crossing ? "rgba(90,200,120,.08)" : "rgba(79,139,214,.08)");
    const n = pickIn(r); if (P() && P().msg) P().msg("▭ " + (r.crossing ? "crossing - touched" : "window - wholly inside") + ": " + n.f.length + " face" + (n.f.length === 1 ? "" : "s") + ", " + n.e.length + " line" + (n.e.length === 1 ? "" : "s") + " · let go to pick");
    return true;
  }
  /** let go: the picks (false = it was only a click) */
  function end() {
    if (!B.on) return false;
    B.on = false; if (B.el) { B.el.remove(); B.el = null; }
    if (!B.moved || !B.r) return false;
    const st = ST(), got = pickIn(B.r), cur = st.sel || {}, s = merge({ f: cur.f || [], e: cur.e || [] }, got, B.mode);
    if (root.PPBrep) root.PPBrep.clearAuto();
    P().setSel({ f: s.f, e: s.e, k: B.mode === "set" ? [] : cur.k || [], p: B.mode === "set" ? [] : cur.p || [] });
    if (P().msg) P().msg("▭ " + (B.r.crossing ? "crossing" : "window") + ": " + s.f.length + " face" + (s.f.length === 1 ? "" : "s") + ", " + s.e.length + " line" + (s.e.length === 1 ? "" : "s") + " picked");
    return true;
  }
  function cancel() { B.on = false; if (B.el) { B.el.remove(); B.el = null; } }
  /** what the box picks now -> {f, e}: a group / solid as one thing (all of it), inside a group its own faces and lines */
  function pickIn(r) {
    const st = ST(), M = st.M, V = st.V, g = G(); if (!M || !V) return { f: [], e: [] };
    const inG = st.group || null, hg = g.hiddenGroups ? g.hiddenGroups(M, inG) : new Set(), gone = (x) => (g.isHidden ? g.isHidden(M, x, hg) : false) || !!(V.only && !V.only.has(x.grp));
    const rc = V.canvas.getBoundingClientRect(), memo = new Map();
    const scr = (i) => { let q = memo.get(i); if (!q) { const s = V.screen(M.v[i]); q = [rc.left + s[0], rc.top + s[1], s[2]]; memo.set(i, q); } return q; };
    const scrP = (p) => { const s = V.screen(p); return [rc.left + s[0], rc.top + s[1], s[2]]; };
    const things = new Map();                                          // key -> {f: [], e: [], pts: Set, segs: [], tris: []}
    const thing = (k) => things.get(k) || things.set(k, { f: [], e: [], pts: new Set(), segs: [], tris: [] }).get(k);
    const keyOf = (x) => (inG ? (x.grp === inG ? "x" + x.id : null) : x.grp ? "g" + x.grp : "x" + x.id);
    const want = r.crossing;
    M.f.forEach((F) => {
      if (gone(F)) return; const k = keyOf(F); if (!k) return; const t = thing(k); t.f.push(F.id);
      F.loops.forEach((l) => { l.forEach((i) => t.pts.add(i)); if (want) g.loopEdges(l).forEach(([a, b]) => t.segs.push([a, b])); });
      if (want) V.tri(F).forEach((tr) => t.tris.push(tr));
    });
    M.e.forEach((E) => { if (gone(E)) return; const k = keyOf(E); if (!k) return; const t = thing(k); t.e.push(E.id); t.pts.add(E.a); t.pts.add(E.b); t.segs.push([E.a, E.b]); });
    const out = { f: [], e: [] };
    things.forEach((t) => {
      const it = { pts: [...t.pts].map(scr), segs: t.segs.map(([a, b]) => [scr(a), scr(b)]), tris: t.tris.map((tr) => tr.map(scrP)) };
      if (hits(it, r, r.crossing)) { t.f.forEach((id) => out.f.push(id)); t.e.forEach((id) => out.e.push(id)); }
    });
    return out;
  }
  root.PPBoxSel = Object.assign({}, pure, { state: B, start, move, end, cancel, pickIn, active: () => B.on });
})(typeof window !== "undefined" ? window : globalThis);
