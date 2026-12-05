/* bitGen Studio — static/lbtools.js (3.192.0): THE PREVIEW DOCKER'S VIDEO TOOLS IN THE PREVIEW DIALOG (H3LbTools).
 *
 * Tim (verbatim): "remove the preview docker from the status bar - it is redundant since we have the dialog". The Preview
 * docker is retired (index.html hides it and its status-bar button; its <video id="player"> stays in the page for the code
 * that still plays through it). Its bar's five video tools move here: while the preview dialog (#lb) shows a video, its bar
 * has ⏫ SeedVR2 · ⚡ DLSS 5 · ✨ RTX VFX · 🔁 RelayVSR · 🕺 Motion - each opens the same panel the docker's button did
 * (static/seedvr2panel.js …) for THAT video. The dialog is modal, so an open panel is moved into it (else it would sit
 * under the dialog, unclickable); closing the dialog closes them.
 *   TOOLS - [id, label, the panel's global, its element id, the tip] (pure, Node: scripts/test-3192.js)
 */
(function (root) {
  "use strict";
  var TOOLS = [
    ["lb_tSeedvr2", "⏫ SeedVR2", "SeedVR2Panel", "svPanel", "Upscale this video with SeedVR2 (ComfyUI)"],
    ["lb_tDlss5", "⚡ DLSS 5", "Dlss5Panel", "dlPanel", "DLSS 5 for this video (ComfyUI-RH-DLSS5)"],
    ["lb_tRtxvfx", "✨ RTX VFX", "RtxVfxPanel", "rxPanel", "NVIDIA RTX video finishing / upscale for this video"],
    ["lb_tRelayvsr", "🔁 RelayVSR", "RelayVsrPanel", "rvPanel", "RelayVSR upscale for this video"],
    ["lb_tFlowhmr", "🕺 Motion", "FlowHmrPanel", "fhPanel", "FlowHMR: this video's motion for a character (non-commercial)"]];
  var pure = { TOOLS: TOOLS };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  var doc = root.document, $ = function (id) { return doc.getElementById(id); };
  function cur() { try { return lb && lb.items && lb.items[lb.i]; } catch (e) { return null; } }   // eslint-disable-line no-undef
  function showing() { var it = cur(), d = $("lb"); return !!(d && d.open && it && it.kind === "video"); }
  function closeAll(except) {
    TOOLS.forEach(function (t) { var P = root[t[2]]; if (t[2] !== except && P && P.shown && P.shown()) P.close(); });
  }
  function open(t) {
    var P = root[t[2]], it = cur();
    if (!P || !it) return;
    if (P.shown() && P.state && P.state().from === "lightbox") { P.close(); return; }
    closeAll(t[2]);
    P.open({ name: it.name, from: "lightbox", anchor: $(t[0]) });
    var el = $(t[3]), d = $("lb");
    if (el && d && el.parentNode !== d) d.appendChild(el);          // into the modal dialog's top layer
  }
  function build() {
    if ($("lb_tgrp")) return;
    var after = $("lb_fgrp") || $("lb_fit"); if (!after || !after.parentNode) return;
    var g = doc.createElement("span"); g.id = "lb_tgrp"; g.hidden = true; g.style.cssText = "display:inline-flex;align-items:center;gap:4px";
    g.innerHTML = '<span class="sep"></span>' + TOOLS.map(function (t) { return '<button class="ghost" type="button" id="' + t[0] + '" title="' + t[4] + '">' + t[1] + "</button>"; }).join("");
    after.parentNode.insertBefore(g, after.nextSibling);
    TOOLS.forEach(function (t) { $(t[0]).onclick = function (e) { e.stopPropagation(); open(t); }; });
  }
  function paint() {
    build();
    var g = $("lb_tgrp"); if (!g) return;
    var on = showing();
    g.hidden = !on; g.style.display = on ? "inline-flex" : "none";
    TOOLS.forEach(function (t) { var b = $(t[0]); if (b) b.disabled = !root[t[2]]; });
    if (!on) closeAll(null);
    else TOOLS.forEach(function (t) { var P = root[t[2]], it = cur(); if (P && P.shown() && P.state().from === "lightbox" && P.retarget && P.state().name !== it.name) P.retarget(it.name, "lightbox"); });
  }
  function start() {
    build();
    var nm = $("lb_name"), d = $("lb");
    if (nm && root.MutationObserver) new root.MutationObserver(function () { setTimeout(paint, 0); }).observe(nm, { childList: true, characterData: true, subtree: true });
    if (d && root.MutationObserver) new root.MutationObserver(function () { setTimeout(paint, 0); }).observe(d, { attributes: true, attributeFilter: ["open"] });
    paint();
  }
  root.H3LbTools = { TOOLS: TOOLS, paint: paint, open: function (i) { open(TOOLS[i]); } };
  if (doc.readyState !== "loading") start(); else doc.addEventListener("DOMContentLoaded", start);
})(typeof window !== "undefined" ? window : globalThis);
