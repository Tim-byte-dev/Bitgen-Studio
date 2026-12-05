/* bitGen Studio — static/ltx360.js (3.188.0): 🌐 360 VIDEO FROM TEXT - the prompt docker's switch (window.H3Ltx360).
 * Tim: "yeh build it but make our own and try to fix the seam". On an LTX 2.3 style, Text or Image to video (or Auto),
 * the 🌐 360 button after the 3DREAL picker turns the next Generate into a 360° video: submitLtx (index.html) sends
 * pano360=1 and the server (lib/ltx360.js) makes it 2:1, puts the 360 LoRA's trigger in front, asks ltx_worker.py for the
 * LoRA, closes the seam after the render (scripts/pano360_seam.py) and writes the 360 metadata. Its pick is remembered.
 *   on() -> bool   paint(is23, mode)   fields(fd)   */
(function () {
  "use strict";
  const KEY = "h3.ltx360";
  const $ = (id) => document.getElementById(id);
  let ON = false;
  try { ON = localStorage.getItem(KEY) === "1"; } catch (e) { ON = false; }
  const btn = () => $("ltx360Btn");
  function show() {
    const b = btn(); if (!b) return;
    b.setAttribute("aria-pressed", ON ? "true" : "false");
    b.classList.toggle("on", ON);
    b.textContent = ON ? "🌐 360 ✓" : "🌐 360";
  }
  /** the button shows on an LTX 2.3 style in Auto / Text / Image to video; off elsewhere (and then not sent) */
  function paint(is23, mode) {
    const b = btn(); if (!b) return;
    wire();                                          // the docker's markup can arrive after this file
    b.hidden = !(is23 && ["auto", "t2v", "i2v"].includes(String(mode || "auto")));
    show();
  }
  function on() { const b = btn(); return !!(ON && b && !b.hidden); }
  function fields(fd) { if (on()) fd.append("pano360", "1"); }
  function wire() {   // (hoisted - paint calls it)
    const b = btn(); if (!b || b._w) return; b._w = true;
    b.addEventListener("click", () => {
      ON = !ON; try { localStorage.setItem(KEY, ON ? "1" : "0"); } catch (e) { /* fine */ }
      show();
      if (ON && typeof logLine === "function") logLine("[360] 🌐 360 on: the next LTX 2.3 render is a 2:1 360° video (the 360 LoRA - its page states no licence: personal use), the seam closed after, 360 metadata");
    });
    show();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
  window.H3Ltx360 = { on, paint, fields, wire, state: () => ({ on: ON }) };
})();
