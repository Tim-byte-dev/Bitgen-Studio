/* pcboolpick.js — BOOLEAN ▸ ON THE RIGHT-CLICK MENU, THEN CLICK THE LAYER TO DO IT ON (3.223.0), window.PCBoolPick.
 *
 * Tim (verbatim): "the select layers or group right click, context menu, boolean-> add , subtract,union,intersection, then
 * click layer to do the operation on?"
 *
 *   Pick vector shapes (a click, Ctrl-click in Layers, a box, or a group), right-click (on the canvas or a row in Layers) ▸
 *   Boolean ▸ one of:
 *     Add           Combine: one shape holding every outline as its own part (not merged - each still editable), one fill
 *     Subtract      the clicked shape minus the picked ones (Shaping's Trim)
 *     Union         the picked ones and the clicked one merged into one outline (Shaping's Weld)
 *     Intersection  where the clicked shape and the picked ones overlap (Shaping's Intersect)
 *   then CLICK THE LAYER to do it on - on the canvas or its row in Layers (the pointer is a crosshair, the status says what it
 *   waits for; Esc / a right-click cancels). The result takes the clicked layer's look and place; ONE ↶ step. Whether the picked
 *   (source) shapes / the clicked (target) stay is the Shaping docker's "Leave original source / target" (Add always joins
 *   them). Uses pcdockers.js doShaping (pcbool.js's exact curves, the pixel way as its fallback).
 *
 *   A group picked = the vector shapes in it. Text / pixel layers are not shapes (convert them first).
 *
 * Pure (Node: scripts/test-pcbool322300.js): OPS, LABELS, planFor.
 */
(function (root) {
  "use strict";
  const OPS = { add: "combine", subtract: "trim", union: "weld", intersect: "intersect" };   // the menu's word -> Shaping's op
  const LABELS = { add: "Add (Combine)", subtract: "Subtract", union: "Union", intersect: "Intersection" };
  const VERB = { add: "add the picked shapes to", subtract: "subtract the picked shapes from", union: "unite the picked shapes with", intersect: "intersect the picked shapes with" };
  /** the picked shape ids (sources), the clicked layer -> {shaping op, picks (the sources but the target), target} | {why} */
  function planFor(op, srcIds, target) {
    if (!OPS[op]) return { why: "no such boolean" };
    if (!target) return { why: "nothing there - click a vector shape (Esc cancels)" };
    if (target.type !== "shape" || !target.shape) return { why: (target.name || "that layer") + " is not a vector shape - click a shape (Esc cancels)" };
    const picks = (srcIds || []).filter((id) => id !== target.id);
    if (!picks.length) return { why: "that is the only shape picked - click ANOTHER shape to " + op + " with (Esc cancels)" };
    return { op: OPS[op], picks, target: target.id };
  }
  const pure = { OPS, LABELS, VERB, planFor };
  if (typeof module !== "undefined" && module.exports) { module.exports = Object.assign({ install: null }, pure); return; }

  /* ================================ the editor ================================ */
  function install(E) {
    if (!E.ui || !E.ui.addCmd || !E.dockers) return;
    const { S, D, doc, say } = E;
    let wait = null;                                                  // {op, src: [ids]} while it waits for the click
    /** the picked vector shapes (a picked group = the shapes in it), bottom -> top */
    function shapes() {
      const out = new Set();
      (E.dockers.picked() || []).forEach((L) => {
        if (L.type === "group") D.descendants(S.layers, L.id).forEach((k) => { if (k.type === "shape" && k.shape) out.add(k); });
        else if (L.type === "shape" && L.shape) out.add(L);
      });
      return S.layers.filter((L) => out.has(L));
    }
    const cursor = (on) => { if (E.stage) E.stage.style.cursor = on ? "crosshair" : ""; doc.body.classList.toggle("pc-boolwait", !!on); };
    function start(op) {
      const src = shapes();
      if (!src.length) { say("Boolean: pick one or more vector shapes first (click / Ctrl-click in Layers), then right-click ▸ Boolean"); return; }
      wait = { op, src: src.map((L) => L.id) }; cursor(true);
      say("Boolean ▸ " + LABELS[op] + ": now click the layer to " + VERB[op] + " - on the canvas or in Layers (" + src.length + " picked · Esc cancels)");
    }
    function cancel(quiet) { if (!wait) return; wait = null; cursor(false); if (!quiet) say("Boolean cancelled"); }
    function finish(T) {
      const w = wait, pl = planFor(w.op, w.src.filter((id) => S.layers.some((L) => L.id === id)), T);
      if (pl.why) { say("Boolean ▸ " + LABELS[w.op] + ": " + pl.why); return; }
      wait = null; cursor(false);
      const n0 = S.layers.length;
      S.picks = pl.picks.slice(); E.setActive(S.layers.indexOf(T)); S.objSel = true;
      E.dockers.doShaping(pl.op);
      const R = E.layer();
      if (R && R.id !== T.id || S.layers.length !== n0) say("Boolean ▸ " + LABELS[w.op] + " done - " + (R ? R.name : "") + " (Ctrl+Z: back)");
    }
    /** the layer under a click: a row in Layers, else the canvas's layer under the pointer */
    function targetOf(e) {
      const row = e.target && e.target.closest ? e.target.closest(".kxlayer") : null;
      if (row && row.dataset.i != null) return { L: S.layers[+row.dataset.i] || null };
      if (E.stage && E.stage.contains(e.target)) { const [x, y] = E.pos(e), i = E.layerAt(Math.floor(x), Math.floor(y)); return { L: i >= 0 ? S.layers[i] : null }; }
      return null;
    }
    doc.addEventListener("pointerdown", (e) => {
      if (!wait) return;
      if (e.button === 2) { e.preventDefault(); e.stopImmediatePropagation(); cancel(); return; }
      if (e.button !== 0) return;
      const t = targetOf(e); if (!t) return;                           // elsewhere (a menu, a panel): not the click it waits for
      e.preventDefault(); e.stopImmediatePropagation(); swallow = 3; setTimeout(() => { swallow = 0; }, 600);
      finish(t.L);
    }, true);
    // the release + click after the picking press are not the tools' / the row's (they would pick or paint)
    let swallow = 0;
    ["pointerup", "mouseup", "click"].forEach((ty) => doc.addEventListener(ty, (e) => { if (swallow > 0) { swallow--; e.preventDefault(); e.stopImmediatePropagation(); } }, true));
    doc.addEventListener("keydown", (e) => { if (wait && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); cancel(); } }, true);
    doc.addEventListener("contextmenu", (e) => { if (wait) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

    const ids = Object.keys(OPS).map((op) => E.ui.addCmd("bool." + op, LABELS[op] + "…", "", () => start(op), { enabled: () => !!S.w && shapes().length > 0 }));
    const sub = { label: "Boolean", items: ids };
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat([sub]);
    E.ui.stageCtxItems = (E.ui.stageCtxItems || []).concat([sub]);
    E.boolPick = { start, cancel, waiting: () => (wait ? Object.assign({}, wait) : null), shapes, finish };
  }
  root.PCBoolPick = Object.assign({ install }, pure);
})(typeof window !== "undefined" ? window : globalThis);
