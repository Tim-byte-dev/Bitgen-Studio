/* bitGen Studio — static/zoneguard.js (3.18.3): the docking highlights never stay behind.
 *
 * Tim: "there is a blue bounding box around the references docker it doesn't go away, it shouldn't be there".
 * WHY: dragging a panel to dock it shows a drop highlight - the blue #dgZone (static/dgdock.js) / #dfZone (static/dockfloat.js)
 * box over the panel it would dock beside, the orange #h3fpZone line (static/floatpanels.js), the .h3fp.drop / .dg-target
 * outlines and a dock's .droptarget frame. Each is hidden ONLY on the drag's pointerup. When that release is never seen - let
 * go over an embedded page (a docker's iframe), outside the window, a window switch mid-drag, a cancelled touch / pen drag -
 * the highlight stays on whatever panel was under it, for good.
 *
 * This watches the whole page: the moment the pointer moves with NO button held (or the drag is cancelled, the window loses
 * focus or is hidden, Esc), any docking highlight still showing is cleared. A real drag always holds a button, so nothing
 * that is being dragged is touched. (window.H3ZoneGuard.clear() does it by hand; .stuck() lists what is showing.)
 */
(function (root) {
  "use strict";
  var doc = root.document;
  var BOXES = ["dgZone", "dfZone", "pfZone", "h3fpZone"];
  var CLASSES = [[".h3fp.drop", "drop"], [".h3fp.dg-target", "dg-target"], [".dock.droptarget", "droptarget"]];
  function stuck() {
    var out = [];
    BOXES.forEach(function (id) { var e = doc.getElementById(id); if (e && e.style.display && e.style.display !== "none") out.push("#" + id); });
    CLASSES.forEach(function (c) { if (doc.querySelector(c[0])) out.push(c[0]); });
    return out;
  }
  function clear() {
    BOXES.forEach(function (id) { var e = doc.getElementById(id); if (e && e.style.display !== "none") e.style.display = "none"; });
    CLASSES.forEach(function (c) { doc.querySelectorAll(c[0]).forEach(function (e) { e.classList.remove(c[1]); }); });
  }
  // bubbling on the window: after every drag's own (capture) handlers - a drag in progress has a button down and is left alone
  root.addEventListener("pointermove", function (e) { if (e.buttons === 0 && stuck().length) clear(); }, false);
  root.addEventListener("pointercancel", function () { root.setTimeout(clear, 0); }, false);
  root.addEventListener("blur", function () { root.setTimeout(clear, 0); }, false);
  doc.addEventListener("visibilitychange", function () { if (doc.hidden) clear(); }, false);
  root.addEventListener("keydown", function (e) { if (e.key === "Escape" && stuck().length) clear(); }, false);
  root.H3ZoneGuard = { clear: clear, stuck: stuck };
})(window);
