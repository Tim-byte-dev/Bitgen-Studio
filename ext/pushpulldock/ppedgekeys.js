/* bitGen Studio — ext/pushpulldock/ppedgekeys.js (3.488.0): F / C / Shift+C ON PICKED EDGES in the 📏 Sketcher (window.PPEdgeKeys).
 * Tim (21 Dec): "when user selects an edge and presses f, go into fillet mode, if use presses c go in chamfer mode, shift+c will be equal
 * distance chamfer". With a 🧊 solid's edges picked (➤ Select click / Shift+click on an edge, or ◇ Edges in the solid panel - ppbrep.js):
 *   F        ◜ Fillet the picked edges (the live session - drag its handle or type the radius, ✓ OK)
 *   C        ◺ Chamfer with TWO distances (Distance along the face nearer the top, Distance 2 along the other - ⇄ Swap sides)
 *   Shift+C  ◺ Chamfer, one distance (equal on both faces)
 * Only while edges are picked and the pointer is over the Sketcher - otherwise the keys do what they did (C = circle …).
 * Pure (Node: scripts/test-edgekeys488.js): actionOf(key, shift, picks). */
(function (root) {
  "use strict";
  /** a key on picked edges -> "fillet" | "chamfer2" | "chamfer" | null (pure) */
  function actionOf(key, shift, picks) {
    if (!picks || !picks.length || picks.some((p) => p.kind !== "edge")) return null;
    const k = String(key || "").toLowerCase();
    if (k === "f" && !shift) return "fillet";
    if (k === "c") return shift ? "chamfer" : "chamfer2";
    return null;
  }
  const pure = { actionOf };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) { module.exports = pure; return; }
  const doc = root.document, H = () => root.H3PushPull, ST = () => (H() ? H().state : null), S = () => root.PPSolid, B = () => root.PPBrep;
  /** start the tool on the picked edges (the same as the panel's ◜ Fillet picked / ◺ Chamfer picked) */
  function go(act) {
    const PB = B() && B().state, st = ST(); if (!PB || !st || !S()) return false;
    const so = S().solidOf(st.M, PB.sid); if (!so) return false;
    const span = S().spanOf ? S().spanOf(so) : 100, nice = S().nice || ((x) => x), L = (S().state && S().state.last) || {};
    const refs = PB.picks.map((x) => ({ p: x.ref.p })), n = refs.length;
    B().stop();
    if (act === "fillet") S().startPick(so.id, "fillet", { radius: L.radius || String(nice(span * 0.05)), edges: "picked", refs });
    else { const d = L.chamfer || String(nice(span * 0.05)); S().startPick(so.id, "chamfer", Object.assign({ dist: d, edges: "picked", refs }, act === "chamfer2" ? { dist2: String(nice(+d * 2)), flip: false } : {})); }
    const say = H() && H().msg; if (say) say(act === "fillet" ? `◜ Fillet - ${n} edge(s): drag the handle or type the radius, ✓ OK` : act === "chamfer2" ? `◺ Chamfer, two distances - ${n} edge(s) (Shift+C = one distance)` : `◺ Chamfer, equal distance - ${n} edge(s)`);
    return true;
  }
  function keys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const PB = B() && B().state; if (!PB || !PB.picks || !PB.picks.length) return;
    const act = actionOf(e.key, e.shiftKey, PB.picks.map((p) => ({ kind: p.kind || PB.kind }))); if (!act) return;
    const st = ST(); if (!st || !st.booted) return;
    const a = doc.activeElement, dock = doc.getElementById("pushpulldock"), inDock = a && a.closest && a.closest("#pushpulldock");
    if (!(st.over || inDock || (dock && dock.matches(":hover")))) return;
    if (a && a !== (st.V && st.V.canvas) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    if (doc.querySelector("dialog[open]")) return;
    if (S().sess && S().sess()) return;   // a tool is open already
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    go(act);
  }
  root.addEventListener("keydown", keys, true);
  root.PPEdgeKeys = Object.assign({ go, keys }, pure);
})(typeof window !== "undefined" ? window : globalThis);
