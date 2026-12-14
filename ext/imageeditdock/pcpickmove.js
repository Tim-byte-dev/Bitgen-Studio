/* pcpickmove.js — A LAYER PICKED IN THE LAYERS PANEL = THE MOVE / TRANSFORM TOOL (3.374.2), window.PCPickMove.
 * Tim (14 Dec, 6 screenshots - the ⊞ Vanishing Point sign works "but it is awkward to use"): "when a layer is selected the move/transform
 * tool must also be selected automatically this makes a more comfortable ux".
 * E.setActive is wrapped (like pcpropsauto.js): a pick from a click in the Layers panel (a press on a .kxlayer row in the last 800 ms -
 * the row already picked too) picks the Move tool - its handles move, size and turn the layer at once. A layer on a ⊞ plane then opens its grid
 * (pcvanish.js attach) with the grid's own Move. Not when: the tool is already Move / the Vanishing Point grid, the mask was clicked
 * (painting a mask), words are being typed, or View ▸ "Pick a layer = Move tool" is off (store ui.pickMove, on by default) - someone
 * who picks layers to paint on them can turn it off.
 * Pure (Node: scripts/test-pickmove3742.js): wants({tool, mask, typing, on, fromPanel, changed}) */
(function (root) {
  "use strict";
  const KEEP = ["move", "vanishpt"];            // already the Move tool, or the ⊞ grid's own Move
  /** should this pick switch to the Move tool? */
  function wants(o) {
    const s = o || {};
    return !!(s.on !== false && s.fromPanel && s.changed && !s.mask && !s.typing && !KEEP.includes(s.tool));
  }
  const pure = { wants, KEEP, WINDOW_MS: 800 };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  function install(E) {
    const S = E.S || E.state, doc = E.doc || root.document;
    if (!E.setActive || E.setActive._pickMove || !S) return;
    let pressAt = 0;
    // a press on a Layers-panel row (the row, its name or thumbnail - not its eye / lock buttons, which do not pick)
    doc.addEventListener("pointerdown", (e) => {
      const t = e.target, row = t && t.closest ? t.closest(".kxlayer") : null;
      if (!row || (E.kx && !E.kx.contains(row))) return;
      if (t.closest("button, input, select, .eye, .vis, .lk")) return;
      pressAt = Date.now();
    }, true);
    const on = () => (E.store ? E.store.get("ui.pickMove", true) !== false : true);
    const base = E.setActive;
    const wrapped = function (i, mask) {
      const r = base.apply(this, arguments);
      try {
        const L = S.layers ? S.layers[S.active] : null;
        const go = wants({ tool: S.tool, mask: !!mask || !!S.maskEdit, typing: !!(E.textEditing && E.textEditing()), on: on(),
          fromPanel: Date.now() - pressAt < pure.WINDOW_MS, changed: !!L });   // a click on the picked row counts too (selecting it = Move)
        if (go && E.setTool) { E.setTool("move"); if (E.renderOptions) E.renderOptions(); }
        // a layer on a ⊞ plane clicked in Layers (picked already too): its grid again - pcvanish attach checks it can
        if (on() && !mask && Date.now() - pressAt < pure.WINDOW_MS && L && E.vanish && E.vanish.attach && !(E.vanish.state && E.vanish.state())) E.vanish.attach(L);
      } catch (e) { /* picking never breaks */ }
      return r;
    };
    wrapped._pickMove = true;
    E.setActive = wrapped;
    if (E.ui && E.ui.addCmd) E.ui.addCmd("view.pickmove", "🖐 Pick a layer = Move tool", "", () => { if (E.store) E.store.set("ui.pickMove", !on()); if (E.say) E.say(on() ? "picking a layer in Layers now picks the Move tool" : "picking a layer keeps the tool you have"); }, { checked: () => on() }, ["View"]);
    E.pickMove = { on, wants };
  }
  const PCPickMove = Object.assign({ install }, pure);
  if (root && root.document) root.PCPickMove = PCPickMove;
})(typeof window !== "undefined" ? window : globalThis);
