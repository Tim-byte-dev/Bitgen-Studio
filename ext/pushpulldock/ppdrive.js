/* bitGen Studio — ext/pushpulldock/ppdrive.js (3.300.0): ↔ DRIVING DISTANCES on the 📏 Sketcher's solids (window.PPDrive / require()) -
 * FUSION-GAP item 3b, second half (the first: ▱ construction planes, ppplanes.js 3.299.0).
 *
 * The engine's own `dimface` step (static/body3d.js + body3docc dimFaces - 3.153.0, until now only on the image editor's 🧊 bar): a
 * distance between two parallel faces of a solid that DRIVES them - the faces are moved until their gap is the value, and kept so.
 *
 *   ◇ Pick ▸ ▢ Faces, two parallel faces (Ctrl+click the second) ▸ ↔ Distance: the panel starts at the gap they have now -
 *     Distance  type it (or drag its arrow on the 2nd face, or type it in the Measurements box + Enter)
 *     Moves     the 2nd face (the one clicked last) | the 1st face | both, half each
 *     ≡ Flush   0 - two faces facing the same way brought level (two tops, two sides)
 *   ✓ OK = a "↔ Distance n" step at the timeline's marker; ✎ in the timeline changes the value later and the faces follow.
 *   The faces are found again by their points on every rebuild (an earlier step that moves one far away: the step says so in red).
 *
 * Pure (Node: scripts/test-pp330000.js): gapOf(a, b), draft(picks), label(f, fmt).
 */
(function (root) {
  "use strict";
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (v) => { const L = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / L, v[1] / L, v[2] / L]; };
  const r4 = (x) => Math.round(x * 1e4) / 1e4;
  /** the signed gap from face a to face b along a's normal (the solid's mm) */
  function gapOf(a, b) { const n = unit(a.n); return dot([b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], n); }
  /** the panel's first values from the ◇ picks (each {ref: {p, n}}, the last two used: a = the one clicked first, b = the last):
      {a, b, value (the gap now), move "b", same (both facing the same way)} | {why} */
  function draft(picks) {
    const P = picks || [];
    if (P.length < 2) return { why: "pick two faces (Ctrl+click the second)" };
    const A = P[P.length - 2].ref, B = P[P.length - 1].ref, ab = dot(unit(A.n), unit(B.n));
    if (Math.abs(ab) < 0.9999) return { why: "the two faces are not parallel" };
    const g = gapOf(A, B);
    return { a: { p: A.p.slice(), n: A.n.slice() }, b: { p: B.p.slice(), n: B.n.slice() }, value: String(r4(Math.abs(g))), move: "b", same: ab > 0 };
  }
  const MOVES = [["b", "the 2nd face"], ["a", "the 1st face"], ["sym", "both, half each"]];
  /** the timeline's words */
  function label(f, fmt) {
    const F = fmt || ((x) => x + " mm"), m = { a: " (moves the 1st)", sym: " (moves both)" }[f.move] || "";
    return "↔ " + (f.name || "Distance") + " = " + F(f.value) + m;
  }
  const pure = { gapOf, draft, label, MOVES };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const S = () => root.PPSolid, H = () => root.H3PushPull;
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const msg = (t) => { try { H().msg(t); } catch (e) { /* not booted */ } };
  /** ↔ Distance from the ◇ face picks (ppbrep) */
  function start(so, picks) {
    const st = S(); if (!st || !so) return null;
    const d = draft(picks); if (d.why) { msg("↔ " + d.why); return null; }
    return st.startPick(so.id, "dimface", d);
  }
  /** the panel (ppfeat.fields -> here for T = dimface): f = {d, so, lenIn, selIn, row, b, set, paint} */
  function fields(f) {
    const { d, lenIn, selIn, row } = f;
    lenIn("Distance", "value", "the gap between the two faces - they are moved until it is this, and kept so");
    selIn("Moves", "move", MOVES, "which face moves to make the distance");
    const same = d.same != null ? d.same : dot(unit(d.a.n), unit(d.b.n)) > 0;
    if (same) { const fl = el("button", "ghost", "≡ Flush"); fl.type = "button"; fl.title = "Distance 0: the two faces level (they face the same way)"; fl.onclick = () => { f.set("value", "0"); f.paint(); }; row("Level", fl, "bring the two faces level"); }
    f.b.appendChild(el("div", "sw", "✓ OK: a ↔ step in the timeline - ✎ changes the distance later, the faces follow"));
    return true;
  }
  /** the open session's arrow (ppsolid handles): on the 2nd face, along the gap - its length = Distance */
  function handles(f, toW) {
    if (!f || f.type !== "dimface" || !f.a || !f.b) return null;
    const v = parseFloat(f.value); if (!Number.isFinite(v)) return [];
    const nA = unit(f.a.n), s0 = gapOf(f.a, f.b), dir = s0 < 0 ? nA.map((x) => -x) : nA, foot = [0, 1, 2].map((i) => f.b.p[i] - nA[i] * s0);
    return [{ kind: "arrow", k: "value", v, word: "Distance", min: 0, at: (x) => toW([0, 1, 2].map((i) => foot[i] + dir[i] * x)) }];
  }
  root.PPDrive = Object.assign({}, pure, { start, fields, handles });
})(typeof window !== "undefined" ? window : globalThis);
