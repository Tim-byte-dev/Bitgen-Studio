/* bitGen app — www/lib/logsync.js (3.406.0): 💬 TEXTS + 📞 THE CALL LOG -> YOUR PC (window.BGLogSync). The native PhoneLog plugin
 * (PhoneLogPlugin.java) reads them; this sends the new ones to bitGen Studio (POST /api/phone/app/logs - kept on the PC only, lib/phoneLogs.js;
 * the 📱 Phone docker's 💬 / 📞 tabs show them; only Sam is ever told about them, and only when you ask her).
 *   OFF until ⚙ Settings ▸ 💬 Texts + 📞 calls to the PC is ticked (kept: "logsync"). Ticking asks Android for the SMS + call log
 *   permissions (and contacts - for the names; you may say no to that one). Android 13+ with an app not from the Play Store blocks the
 *   first two until App info ▸ ⋮ ▸ Allow restricted settings - the hint under the switch says so when Android refuses.
 *   SENDS   at once when ticked, when the app comes to the front, and every 5 minutes while it is open - only what is newer than the PC
 *           already has (the PC answers its `since`), up to 2000 at a time until it has them all (the first time: everything).
 *   Away from home it goes the app's usual way (the sealed relay / tunnel) for the first 6 hours, like everything but 📍 find; the PC's own
 *   count (GET /api/phone/app/logs/since) says where to start each round, so 🗑 on the PC sends everything again next time.
 * Pure (Node: scripts/test-phonelogs406.js): batchOf, kindOf, sinceFrom. */
(function (root) {
  "use strict";
  var EVERY = 5 * 60000, LIMIT = 2000;
  /** Android's call type -> the PC's kind (pure) */
  function kindOf(t) { return { 1: "in", 2: "out", 3: "missed", 4: "voicemail", 5: "rejected", 6: "blocked" }[+t] || "in"; }
  /** the plugin's calls -> what the PC is sent (pure) */
  function batchOf(sms, calls) {
    return { sms: (sms || []).map(function (m) { return { id: String(m.id), addr: m.addr || "", name: m.name || "", body: m.body || "", at: +m.at, box: m.box === "out" ? "out" : "in", read: !!m.read }; }),
      calls: (calls || []).map(function (c) { return { id: String(c.id), num: c.num || "", name: c.name || "", at: +c.at, dur: +c.dur || 0, kind: kindOf(c.type) }; }) };
  }
  /** the PC's answer -> where to read from next time (pure) */
  function sinceFrom(j) { var s = (j && j.since) || {}; return { sms: +s.sms || 0, calls: +s.calls || 0 }; }
  var pure = { EVERY: EVERY, LIMIT: LIMIT, kindOf: kindOf, batchOf: batchOf, sinceFrom: sinceFrom };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  var doc = root.document, X = null, on = false, busy = false, timer = null, since = { sms: 0, calls: 0 }, last = "";
  function $(id) { return doc.getElementById(id); }
  function plug() { var C = root.Capacitor; return C && C.Plugins && C.Plugins.PhoneLog; }
  function hint(t) { var h = $("logSyncMsg"); if (h) h.textContent = t || ""; last = t || ""; }
  function perms() { var P = plug(); return P ? P.check() : Promise.reject(new Error("this app is too old for it - build the new APK (PC: ⚙ Settings ▸ General ▸ 📱 ▸ 🔨 Build)")); }
  function ask(what) { return plug().request({ what: what }); }
  function granted(s, k) { return s && s[k] === "granted"; }
  function restricted() { return "Android said no. If it did not even ask: App info ▸ ⋮ ▸ Allow restricted settings (Android 13+, an app not from the Play Store), then tick this again."; }
  function readAll(kind, from) {
    var P = plug(), out = [];
    function step(s) {
      return (kind === "sms" ? P.sms({ since: s, limit: LIMIT }) : P.calls({ since: s, limit: LIMIT })).then(function (r) {
        var items = (r && r.items) || []; out = out.concat(items);
        if (r && r.more && items.length && out.length < 20000) return step(+items[items.length - 1].at);
        return out;
      });
    }
    return step(from || 0);
  }
  /** one round: the PC's since -> read what is newer -> send */
  function sync() {
    if (!on || busy || !X || !plug()) return Promise.resolve(null);
    busy = true;
    return X.api("/api/phone/app/logs/since", { timeout: 20000 }).then(function (j) { since = sinceFrom(j); }, function () { /* the last one we know */ }).then(perms).then(function (st) {
      var a = granted(st, "sms"), b = granted(st, "calls");
      if (!a && !b) { hint("💬 📞 not allowed - " + restricted()); return null; }
      return Promise.all([a ? readAll("sms", since.sms) : [], b ? readAll("calls", since.calls) : []]).then(function (r) {
        var body = batchOf(r[0], r[1]);
        if (!body.sms.length && !body.calls.length) { hint("✓ up to date · " + new Date().toLocaleTimeString()); return null; }
        return X.api("/api/phone/app/logs", { method: "POST", json: body, timeout: 60000 }).then(function (j) {
          since = sinceFrom(j); X.kset("logsince", JSON.stringify(since));
          hint("✓ sent " + body.sms.length + " texts, " + body.calls.length + " calls · the PC has " + j.total.sms + " / " + j.total.calls + (a && b ? "" : " (" + (a ? "calls" : "texts") + " not allowed)"));
          return j;
        });
      });
    }).catch(function (e) { hint("✗ " + (e.message || e)); return null; }).then(function (x) { busy = false; return x; });
  }
  function setOn(v, quiet) {
    on = !!v; var c = $("logSyncOn"); if (c) c.checked = on;
    if (X && !quiet) X.kset("logsync", on ? "1" : "");
    if (timer) { clearInterval(timer); timer = null; }
    if (!on) { hint(quiet ? "" : "off - nothing more is sent (📱 Phone ▸ 💬 ▸ 🗑 on the PC forgets what it has)"); return Promise.resolve(null); }
    timer = setInterval(sync, EVERY);
    if (quiet) return sync();
    if (!plug()) { hint("✗ this app is too old for it - build the new APK (PC: ⚙ Settings ▸ General ▸ 📱 ▸ 🔨 Build)"); return Promise.resolve(null); }
    return ask("sms").then(function () { return ask("calls"); }).then(function () { return ask("contacts").catch(function () { return null; }); })
      .catch(function () { return null; }).then(sync);
  }
  function mount(x) {
    X = x;
    var c = $("logSyncOn"); if (c) c.onchange = function () { setOn(c.checked, false); };
    X.kget("logsince").then(function (v) { try { var s = JSON.parse(v || "{}"); since = { sms: +s.sms || 0, calls: +s.calls || 0 }; } catch (e) { /* from the start */ } })
      .then(function () { return X.kget("logsync"); }).then(function (v) { if (v === "1") setOn(true, true); });
    doc.addEventListener("visibilitychange", function () { if (on && !doc.hidden) sync(); });
  }
  root.BGLogSync = Object.assign({ mount: mount, setOn: setOn, sync: sync, state: function () { return { on: on, busy: busy, since: since, last: last }; } }, pure);
})(typeof window !== "undefined" ? window : globalThis);
