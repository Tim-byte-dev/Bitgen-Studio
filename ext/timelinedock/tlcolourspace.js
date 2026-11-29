/* bitGen Studio — ext/timelinedock/tlcolourspace.js (3.41.0): 🎛 COLOUR SPACE - the selected clip's INPUT (a camera log
 * ...) and the timeline's OUTPUT, the top of the 🎨 Colour dialog (colourpanel.js calls TlColourSpace.paint).
 *
 * Tim: "go next" (docs/EDITOR-GAP.md R3.3 colour management). The maths is static/colourmgmt.js (H3Colour); a clip's
 * input is fx.cin (static/clipfx.js keeps it, its look table goes input -> ACEScct -> the grade -> ACES 2.0 -> the
 * output), the output is tl.colour.out ("rec709" | "srgb"; the canvas reads it - H3Colour.withOut - and the export sends
 * it as `colour` - lib/colourMgmt.js). "Display - no transform" is how every clip was before: nothing changes for it.
 *
 *   TlColourSpace.paint(el, clip, commit)   el = the fieldset's body; commit(final) = the Colour dialog's own
 *   TlColourSpace.setInput(clip, id)        fx.cin set (or dropped for "display")
 *   TlColourSpace.sameFile(clip)            -> how many clips of the same file now have its input
 *   TlColourSpace.setOutput(id)             tl.colour.out
 */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function CM() { return window.H3Colour; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function T() { return typeof tl !== "undefined" ? tl : null; }

  function setInput(c, id) {
    if (!c) return;
    if (!id || id === "display" || !CM() || !CM().input(id)) { if (c.fx) delete c.fx.cin; }
    else { c.fx = c.fx || {}; c.fx.cin = id; }
  }
  function layerClips(L) { return typeof clipsOf === "function" ? clipsOf(L) : Array.isArray(L) ? L : (L && L.clips) || []; }
  /** every video clip on the timeline made from the same file gets this clip's input */
  function sameFile(c) {
    var X = T(); if (!X || !c || !c.name) return 0;
    var id = c.fx && c.fx.cin, n = 0;
    var all = (X.video || []).concat.apply((X.video || []).slice(), (X.vlayers || []).map(layerClips));
    all.forEach(function (o) { if (o && o !== c && o.name === c.name && !o.text && !o.m3d) { setInput(o, id); if (o.fx && !Object.keys(o.fx).length) delete o.fx; n++; } });
    return n;
  }
  function setOutput(id) {
    var X = T(); if (!X) return;
    if (id === "srgb") X.colour = { out: "srgb" }; else delete X.colour;
  }
  function managedCount() {
    var X = T(); if (!X) return 0;
    var all = (X.video || []).concat.apply((X.video || []).slice(), (X.vlayers || []).map(layerClips));
    return all.filter(function (o) { return o && o.fx && o.fx.cin && o.fx.cin !== "display"; }).length;
  }

  function paint(el, c, commit) {
    var C = CM();
    if (!el) return;
    if (!C) { el.innerHTML = '<div class="fx-dim">Colour management needs static/colourmgmt.js.</div>'; return; }
    var cur = (c.fx && c.fx.cin) || "display", X = T(), out = X && X.colour && X.colour.out === "srgb" ? "srgb" : "rec709";
    var groups = {}, order = [];
    C.INPUTS.forEach(function (e) { var g = e.group || ""; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(e); });
    var opts = order.map(function (g) {
      var o = groups[g].map(function (e) { return '<option value="' + e.id + '"' + (e.id === cur ? " selected" : "") + ">" + esc(e.name) + "</option>"; }).join("");
      return g ? '<optgroup label="' + esc(g) + '">' + o + "</optgroup>" : o;
    }).join("");
    el.innerHTML = '<div class="fx-row"><span>Input</span><select id="tcsIn" title="What this clip was shot in. A camera\'s log: its maker\'s curve and gamut into ACES - the grade then works in ACEScct and the ACES 2.0 output makes the picture. Display = no transform (as before).">' + opts + "</select>"
      + '<button type="button" class="ghost" id="tcsAll" title="Every clip on the timeline from the same file gets this input">⇉ Same file</button></div>'
      + '<div class="fx-row"><span>Output</span><select id="tcsOut" title="The whole timeline: what the ACES 2.0 output makes for clips with a camera input (clips on Display are not changed)">'
      + C.OUTPUTS.map(function (o) { return '<option value="' + o.id + '"' + (o.id === out ? " selected" : "") + ">ACES 2.0 · " + esc(o.name) + "</option>"; }).join("") + "</select></div>"
      + '<div class="fx-dim" id="tcsMsg"></div>';
    var msg = function (t) { if ($("tcsMsg")) $("tcsMsg").textContent = t; };
    var explain = function () {
      var id = (c.fx && c.fx.cin) || "display";
      if (id === "display") msg("No transform: the grade works on the picture as it is (as before).");
      else msg("Graded in ACEScct: exposure and white balance in linear light, contrast about 18% grey; ACES 2.0 rolls the highlights off."
        + (c.fx && c.fx.lut ? " This clip's LUT is applied first, to the camera's own values - pick the input the LUT gives out." : ""));
    };
    explain();
    $("tcsIn").onchange = function () { setInput(c, $("tcsIn").value); commit(true); explain(); };
    $("tcsAll").onclick = function () {
      var n = sameFile(c);
      commit(true);
      msg(n ? n + " other clip" + (n === 1 ? "" : "s") + " of " + c.name + " now " + (n === 1 ? "has" : "have") + " this input." : "No other clip on the timeline is from " + c.name + ".");
    };
    $("tcsOut").onchange = function () {
      setOutput($("tcsOut").value);
      commit(true);
      var k = managedCount();
      msg(k ? "Output for " + k + " clip" + (k === 1 ? "" : "s") + " with a camera input." : "Only clips with a camera input use the output - this timeline has none yet.");
    };
  }

  window.TlColourSpace = { paint: paint, setInput: setInput, sameFile: sameFile, setOutput: setOutput, managedCount: managedCount };
})();
