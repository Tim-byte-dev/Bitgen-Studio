/* bitGen Studio — static/flightsimset.js (3.568.0): Settings ▸ General ▸ Microsoft Flight Simulator 2024: its folder.
 * Tim (29 Dec, verbatim): "add an input in settings->general with an icon only folder select button for ms flightsim 2024"
 *   #s_fsim the folder (typed, or 📁 #s_fsimpick - the app's folder window), #s_fsimnote what was found there. Kept at once (lib/flightSim.js), empty = looked for by itself.
 *   ✈ Aerospace ▸ Push (ext/pushpulldock/ppsimpush.js) uses the same folder. */
(function (root) {
  "use strict";
  var doc = root.document; if (!doc) return; var $ = function (id) { return doc.getElementById(id); }, had = "";
  function call(body) { return fetch("/api/flightsim", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; }); }); }
  function show(s, keep) {
    var i = $("s_fsim"), n = $("s_fsimnote"); if (!i || !n) return; if (!keep) { i.value = had = s.set.dir; } i.placeholder = s.sim.ok && !s.set.dir ? s.sim.packages : "The folder with FlightSimulator2024.exe, or its packages folder";
    n.textContent = !s.windows ? "The simulator runs on Windows only." : !s.sim.ok ? s.sim.error : "✓ " + (s.set.dir ? "Aircraft go into " : "Found by itself. Aircraft go into ") + s.sim.community + (s.sdk.ok ? "" : ". Its SDK is missing: ✈ Push in the Sketcher's Aerospace panel says how to get it");
  }
  function load() { return call().then(function (s) { show(s); }).catch(function (e) { if ($("s_fsimnote")) $("s_fsimnote").textContent = "✖ " + e.message; }); }
  function set(dir) { var i = $("s_fsim"); return call({ dir: dir }).then(function (s) { show(s); return s; }).catch(function (e) { $("s_fsimnote").textContent = "✖ " + e.message + (had ? " Still used: " + had : ""); i.value = dir; return null; }); }
  function pick() { var at = $("s_fsim").value.trim(); return root.FileDialog.open({ mode: "dir", title: "Where is Microsoft Flight Simulator 2024?", okLabel: "This one", key: "flightsim-dir", start: at }).then(function (r) { var p = r && (r.path || r.dir); return p ? set(p) : null; }); }
  function wire() {
    var i = $("s_fsim"), b = $("s_fsimpick"); if (!i || !b) return; b.addEventListener("click", pick); i.addEventListener("change", function () { if (i.value.trim() !== had) set(i.value.trim()); }); i.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); i.blur(); } });
    var d = $("settings"); if (d && root.MutationObserver) new MutationObserver(function () { if (d.open) load(); }).observe(d, { attributes: true, attributeFilter: ["open"] });
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.H3FlightSimSet = { load: load, set: set, pick: pick };
})(typeof window !== "undefined" ? window : globalThis);
