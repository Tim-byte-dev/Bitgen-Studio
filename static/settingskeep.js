/* bitGen Studio — static/settingskeep.js (3.247.0): YOUR SETTINGS, THEME AND LAYOUT KEPT IN settings\kept - window.H3Kept.
 * Second script in the head (right after safelayout.js), so it runs before anything reads the browser storage.
 *
 * Tim (verbatim): "nearly every new release so far needed me to clear the cache and i lost all my layout and settings. is there any
 * way to save my settings , theme and layout in a settings folder? and try loading from the last settings?"
 *   START     a sync request (/api/settings-kept/boot): a storage without the "h3.kept" mark (the cache / storage was cleared) gets the
 *             kept one back (the keys it lacks); ↺ Load my last settings armed = the storage replaced and the layout files put back
 *             by the server, then ONE reload so every docker reads them.
 *   KEEP      every 30 s when the storage changed, and when the page closes (sendBeacon) - the server also copies the layout files.
 *   RESET     after 🧯 Reset the kept copy is frozen; once the page stands, a question: ↺ Load my last settings / ✓ Keep the fresh
 *             layout. Settings ▸ Dockers has the same + 💾 Keep now and when it was kept.
 * Pure: sig(storage) - a cheap signature (keys + lengths + a hash) to see whether anything changed. */
(function (root) {
  "use strict";
  var MARK = "h3.kept";
  function sig(st) {
    var h = 0, ks = Object.keys(st || {}).filter(function (k) { return k !== MARK; }).sort(), i, j, s;
    for (i = 0; i < ks.length; i++) { s = ks[i] + "\u0001" + st[ks[i]]; for (j = 0; j < s.length; j += 1 + (s.length >> 14)) h = (h * 31 + s.charCodeAt(j)) | 0; h = (h + s.length) | 0; }
    return ks.length + ":" + h;
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { sig: sig, MARK: MARK }; return; }
  var SL = root.H3SafeLayout || {}, loc = root.location, ls = null;
  try { ls = root.localStorage; } catch (e) { ls = null; }
  if (SL.resetting || !ls) return;                                           // a reset in progress (safelayout.js) / no storage
  // 3.250.0: an automated browser (the UI tests - navigator.webdriver) neither gets nor keeps the kept settings: each test starts
  // clean and never writes its throw-away layout into settings\kept (test-kept324700-ui sets H3KeptTest to try it on purpose)
  try { if (root.navigator && root.navigator.webdriver && !root.H3KeptTest) return; } catch (e) { /* fine */ }
  function all() { var o = {}; try { for (var i = 0; i < ls.length; i++) { var k = ls.key(i); o[k] = ls.getItem(k); } } catch (e) { /* none */ } return o; }
  function req(method, url, body, sync) {
    var x = new XMLHttpRequest(); x.open(method, url, !sync);
    if (body != null) x.setRequestHeader("Content-Type", "application/json");
    if (sync) { x.send(body == null ? null : JSON.stringify(body)); try { return JSON.parse(x.responseText || "{}"); } catch (e) { return {}; } }
    return new Promise(function (ok) { x.onload = function () { try { ok(JSON.parse(x.responseText || "{}")); } catch (e) { ok({}); } }; x.onerror = function () { ok({ error: "the server did not answer" }); }; x.send(body == null ? null : JSON.stringify(body)); });
  }
  var have = false; try { have = !!ls.getItem(MARK); } catch (e) { have = false; }
  var st0 = {}, note = "";
  try { st0 = req("GET", "/api/settings-kept/boot?have=" + (have ? 1 : 0), null, true) || {}; } catch (e) { st0 = {}; }
  if (st0.restore && st0.storage) {                                           // ↺ Load my last settings: everything back, then one reload
    try {
      var lang = {}; Object.keys(all()).forEach(function (k) { if (/lang/i.test(k)) lang[k] = ls.getItem(k); });
      ls.clear(); Object.keys(st0.storage).forEach(function (k) { ls.setItem(k, st0.storage[k]); }); Object.keys(lang).forEach(function (k) { if (ls.getItem(k) == null) ls.setItem(k, lang[k]); });
      ls.setItem(MARK, String(Date.now()));
      root.sessionStorage.setItem("h3.keptNote", "↺ Your last settings, theme and layout are back (kept " + (st0.saved || "").slice(0, 16).replace("T", " ") + " in settings\\kept).");
    } catch (e) { /* full storage */ }
    root.H3Kept = { restoring: true, sig: sig };
    try { loc.replace(loc.pathname + loc.search.replace(/[?&]layout-reset=\d+/, "")); } catch (e) { loc.reload(); }
    return;
  }
  if (!have && st0.storage && !SL.wasReset) {                                // the storage was cleared: the kept keys back, before anyone reads
    var n = 0;
    try { Object.keys(st0.storage).forEach(function (k) { if (ls.getItem(k) == null) { ls.setItem(k, st0.storage[k]); n++; } }); } catch (e) { /* full */ }
    if (n) note = "↺ The browser storage had been cleared - your settings, theme and layout came back from settings\\kept (" + n + " kept " + String(st0.saved || "").slice(0, 16).replace("T", " ") + ").";
  }
  try { ls.setItem(MARK, String(Date.now())); } catch (e) { /* full */ }
  try { var n2 = root.sessionStorage.getItem("h3.keptNote"); if (n2) { note = n2; root.sessionStorage.removeItem("h3.keptNote"); } } catch (e) { /* fine */ }

  /* ---- 3.259.0: only a page that STARTED WELL is kept (Tim: "since we started saving and loading the layout in folder instead it
     hasn't been working at all" - a start broken by a stored setting kept saving itself as "your last settings", and a cleared
     cache brought the same setting straight back). An uncaught error before the page stands, a part of the image editor that did
     not start, or the dockers never coming up = a sick start: nothing is written over the kept copy (💾 Keep now still can). */
  var startErrs = [], sick = false;
  root.addEventListener("error", function (e) { if (!ready && startErrs.length < 12) startErrs.push(String((e && e.error && e.error.message) || (e && e.message) || "error").slice(0, 160)); });
  function startProblems(dsOk) {
    var out = startErrs.slice();
    try { (root.H3StartErrors || []).forEach(function (x) { out.push(String(x)); }); } catch (e) { /* fine */ }
    try { var ie = root.imageEditorInstance && root.imageEditorInstance.E; if (ie && ie.startFails && ie.startFails.length) out.push("image editor: " + ie.startFails.map(function (f) { return f.name; }).join(", ") + " did not start"); } catch (e) { /* fine */ }
    if (!dsOk) out.push("the dockers did not come up");
    return out;
  }
  /* ---- keeping: every 30 s when something changed, and when the page closes */
  var last = "", status = st0, busy = false;
  function keepNow(force) {
    if (status.frozen && !force) return Promise.resolve(status);
    if (sick && !force) return Promise.resolve(status);      // 3.259.0: a sick start never overwrites the kept copy
    var s = all(), g = sig(s); if (!force && g === last) return Promise.resolve(status);
    if (busy) return Promise.resolve(status); busy = true;
    return req("POST", "/api/settings-kept/save", { storage: s }).then(function (r) { busy = false; if (r && r.frozen) status.frozen = true; else if (r && r.saved) { last = g; status.saved = r.saved; status.keys = r.keys; status.frozen = false; } paint(); return r; });
  }
  var ready = false;
  root.setInterval(function () { if (ready) keepNow(false); }, 30000);
  root.addEventListener("pagehide", function () {
    if (!ready || status.frozen || sick) return; var s = all(); if (sig(s) === last) return;
    try { if (root.navigator.sendBeacon) root.navigator.sendBeacon("/api/settings-kept/save", new Blob([JSON.stringify({ storage: s })], { type: "text/plain" })); } catch (e) { /* closing */ }
  });
  function loadLast() { return req("POST", "/api/settings-kept/arm", {}).then(function (r) { if (r && !r.error) loc.reload(); return r; }); }
  function keepFresh() { return req("POST", "/api/settings-kept/fresh", {}).then(function (r) { status.frozen = false; paint(); return keepNow(true); }); }
  function when(s) { return s ? String(s).slice(0, 16).replace("T", " ") : "never"; }

  /* ---- Settings ▸ Dockers (beside 🗂 Layouts): what is kept, ↺ Load my last settings, 💾 Keep now */
  function paint() {
    var box = root.document.getElementById("lyBox"); if (!box) return;
    var row = root.document.getElementById("kpRow");
    if (!row) {
      row = root.document.createElement("div"); row.id = "kpRow"; row.className = "r"; row.style.cssText = "flex-wrap:wrap;gap:6px;margin:6px 0";
      row.innerHTML = '<span id="kpTxt"></span><button class="ghost" type="button" id="kpLoad" title="Your last kept settings, theme and layout back - the page reloads">↺ Load my last settings</button>'
        + '<button class="ghost" type="button" id="kpNow" title="Keep the settings, theme and layout as they are now in settings\\kept">💾 Keep now</button>'
        + '<button class="ghost" type="button" id="kpFresh" title="After a reset: keep the fresh layout from now on (the old kept one is replaced)">✓ Keep the fresh layout</button>';
      box.insertBefore(row, box.children[1] || null);
      root.document.getElementById("kpLoad").onclick = function () { loadLast().then(function (r) { if (r && r.error) say(r.error); }); };
      root.document.getElementById("kpNow").onclick = function () { keepNow(true).then(function (r) { if (r && r.saved) say("💾 kept in settings\\kept (" + r.keys + " settings)"); }); };
      root.document.getElementById("kpFresh").onclick = function () { keepFresh().then(function () { say("✓ the fresh layout is kept from now on"); }); };
    }
    root.document.getElementById("kpTxt").textContent = "💾 settings\\kept: " + (status.saved ? "kept " + when(status.saved) + " (" + (status.keys || 0) + " settings + the layout files)" : "nothing kept yet") + (status.frozen ? " - waiting: the dockers were reset" : "") + (sick ? " · ⚠ this start had errors - not kept until 💾 Keep now" : "");
    root.document.getElementById("kpFresh").style.display = status.frozen ? "" : "none";
    root.document.getElementById("kpLoad").disabled = !status.saved;
  }
  // 3.250.0: a note that does not block the page (a modal note made every click wait) - bottom right, gone after 9 s or a click
  function say(t) {
    try {
      var d = root.document.createElement("div"); d.className = "kpNote"; d.setAttribute("role", "status"); d.textContent = t;
      d.style.cssText = "position:fixed;right:14px;bottom:40px;z-index:99999;max-width:420px;padding:8px 12px;border-radius:6px;background:var(--bg2,#2a2a2e);color:var(--fg,#eee);border:1px solid var(--accent,#f59e2c);box-shadow:0 4px 14px rgba(0,0,0,.4);font-size:12.5px;cursor:pointer";
      d.onclick = function () { d.remove(); }; root.document.body.appendChild(d); root.setTimeout(function () { d.remove(); }, 9000);
    } catch (e) { if (root.console) root.console.log(t); }
  }

  /* ---- once the page stands: say what happened; after a reset ask whether to bring the last settings back */
  var tries = 0;
  (function poll() {
    tries++; var ok = false; try { ok = typeof dsReady !== "undefined" && !!dsReady; } catch (e) { ok = false; }   // eslint-disable-line no-undef
    if (!ok && tries < 180) { root.setTimeout(poll, 1000); return; }
    root.setTimeout(function () {
      var probs = startProblems(ok); sick = probs.length > 0; root.H3Kept.sick = sick; root.H3Kept.problems = probs;
      ready = true; last = status.frozen ? "" : sig(all());
      if (sick) {
        say("⚠ bitGen started with errors (" + probs.slice(0, 3).join("; ") + ") - your kept settings" + (status.saved ? " (" + when(status.saved) + ")" : "") + " were NOT overwritten by this start. The 🖥 Console has the details."
          + (note ? " This start loaded them back from settings\\kept - if it keeps happening: Settings ▸ Dockers ▸ 🧯 Reset, then Cancel to keep the fresh layout." : ""));
        note = "";
      } else if (!status.saved && !status.frozen) keepNow(true); else if (!status.frozen && !have) keepNow(true);
      if (note) say(note);
      if (status.frozen && status.saved) {
        var q = "The dockers and the cache were reset. Load your last settings, theme and layout back (kept " + when(status.saved) + " in settings\\kept)?\n\nOK = load them back. Cancel = keep the fresh layout (Settings ▸ Dockers ▸ ↺ Load my last settings still can, until you press ✓ Keep the fresh layout).";
        var c = typeof root.appConfirm === "function" ? root.appConfirm(q) : Promise.resolve(root.confirm(q));
        Promise.resolve(c).then(function (yes) { if (yes) loadLast(); });
      }
      var tb = root.document.querySelector('#settings .stabs [data-stab="dockers"]'); if (tb) tb.addEventListener("click", function () { root.setTimeout(paint, 120); });
      paint();
    }, 3000);
  })();
  root.H3Kept = { sig: sig, keepNow: keepNow, loadLast: loadLast, keepFresh: keepFresh, status: function () { return status; }, restored: note, paint: paint, sick: false, problems: [] };
})(typeof window !== "undefined" ? window : globalThis);
