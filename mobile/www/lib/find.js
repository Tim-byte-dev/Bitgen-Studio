/* bitGen app — www/lib/find.js (3.398.0): 📍 FIND MY PHONE - this phone tells your PC where it is, and rings when the PC asks
 * (window.BGFind). Tim (15 Dec): "can we use this api to build a gps/find my phone inside bitgen as well?" - where's my phone, ring
 * it, the trail; the phone reports in the background too.
 *   OFF until ⚙ Settings ▸ 📍 Find my phone is ticked (kept: "find"). Untick = the PC forgets where this phone has been.
 *   REPORTS   POST /api/phone/app/here {lat, lng, acc, at, battery, charging, bg, sharing} - the PC answers {ring, every}: every 60 s
 *             (5 s while ringing or when the PC asked for a fresh position). With the BackgroundGeolocation plugin
 *             (@capacitor-community/background-geolocation, the new APK) the reports go on in the background - Android shows its
 *             "📍 bitGen - find my phone" notification while they do; each new position (30 m apart) is sent at once.
 *   RINGS     when the PC says ring: a loud beeping (the web audio at full volume - the phone's media volume) + vibrating + a full-
 *             screen "🔔 Stop" until you tap it (POST /api/phone/app/ring/stop). It cannot get past silent mode (the media volume can
 *             be down) - the 📟 finder app for a second phone uses Android's alarm sound for that.
 *   AWAY      these two calls still go through the relay / tunnel after the 6 hours away (app.js canRelay, the PC's findOnly) -
 *             a lost phone keeps reporting.
 * Pure (Node: scripts/test-phone398.js): fixOf, nextMs, findPath. */
(function (root) {
  "use strict";
  /** a position (navigator.geolocation / the plugin) -> the report's body (pure) */
  function fixOf(p, extra) {
    var c = (p && p.coords) || p || {}, out = { lat: +c.latitude, lng: +c.longitude, acc: c.accuracy != null ? Math.round(+c.accuracy) : null, at: +(p && (p.timestamp || p.time)) || Date.now() };
    if (!isFinite(out.lat) || !isFinite(out.lng)) return null;
    var x = extra || {}; Object.keys(x).forEach(function (k) { if (x[k] != null) out[k] = x[k]; });
    return out;
  }
  /** the PC's answer -> ms to the next report (5 s .. 10 min) (pure) */
  function nextMs(j) { var e = j && +j.every; return Math.max(5000, Math.min(600000, (isFinite(e) && e > 0 ? e : 60) * 1000)); }
  /** the calls a lost phone may still make after the 6 hours away (pure - the PC's lib/phoneFind.js findOnly) */
  function findPath(path, method) { return String(method || "").toUpperCase() === "POST" && /^\/api\/phone\/[a-z][a-z0-9_-]{0,30}\/(here|ring\/stop)$/.test(String(path || "")); }
  var pure = { fixOf: fixOf, nextMs: nextMs, findPath: findPath };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  var doc = root.document, $ = function (id) { return doc.getElementById(id); };
  var X = null, on = false, timer = null, watcher = null, lastFix = null, ringing = false, ac = null, beepT = null, sending = false;
  var BG = function () { var P = (root.Capacitor && root.Capacitor.Plugins) || {}; return P.BackgroundGeolocation || null; };

  function battery() {
    if (!navigator.getBattery) return Promise.resolve({});
    return navigator.getBattery().then(function (b) { return { battery: Math.round(b.level * 100), charging: !!b.charging }; }, function () { return {}; });
  }
  function here() {
    return new Promise(function (ok) {
      if (!navigator.geolocation) return ok(null);
      navigator.geolocation.getCurrentPosition(function (p) { ok(p); }, function () { ok(null); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
    });
  }
  function report(pos) {
    if (!on || sending) return Promise.resolve(null);
    sending = true;
    var p = pos ? Promise.resolve(pos) : doc.hidden && lastFix ? Promise.resolve(null) : here();
    return Promise.all([p, battery()]).then(function (r) {
      var fix = r[0] ? fixOf(r[0], { bg: !!doc.hidden }) : null;
      if (fix) lastFix = fix;
      var body = Object.assign({ sharing: true, bg: !!doc.hidden }, r[1], fix || {});
      return X.api("/api/phone/app/here", { method: "POST", json: body, timeout: 20000 });
    }).then(function (j) {
      sending = false;
      if (j && j.ring && !ringing) startRing(); else if (j && !j.ring && ringing) stopRing(false);
      schedule(nextMs(j));
      return j;
    }, function () { sending = false; schedule(60000); return null; });
  }
  function schedule(ms) { if (timer) clearTimeout(timer); timer = on ? setTimeout(function () { report(null); }, ms) : null; }

  /* ---- the background: the plugin's watcher (a new position 30 m away -> reported at once) */
  function bgStart() {
    var B = BG(); if (!B || watcher) return;
    B.addWatcher({ backgroundTitle: "📍 bitGen - find my phone", backgroundMessage: "This phone tells your PC where it is. Turn it off in bitGen ▸ ⚙ Settings.",
      requestPermissions: true, stale: false, distanceFilter: 30 }, function (loc, err) {
      if (err) { if (err.code === "NOT_AUTHORIZED") note("📍 Location is not allowed for bitGen - Android ▸ Settings ▸ Apps ▸ bitGen ▸ Permissions ▸ Location ▸ Allow all the time"); return; }
      if (loc) report({ coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy }, timestamp: loc.time });
    }).then(function (id) { watcher = id; }, function () { watcher = null; });
  }
  function bgStop() { var B = BG(); if (B && watcher) B.removeWatcher({ id: watcher }).catch(function () { /* gone */ }); watcher = null; }

  /* ---- 🔔 ringing */
  function beep() {
    try {
      ac = ac || new (root.AudioContext || root.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      [0, 0.25, 0.5].forEach(function (d, i) {
        var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + d;
        o.type = "square"; o.frequency.value = i === 1 ? 1760 : 1320; g.gain.setValueAtTime(1, t); g.gain.setValueAtTime(0, t + 0.18);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.2);
      });
    } catch (e) { /* no audio */ }
    if (navigator.vibrate) navigator.vibrate([400, 150, 400]);
  }
  function startRing() {
    ringing = true;
    var s = $("findRing"); if (s) s.hidden = false;
    beep(); if (beepT) clearInterval(beepT); beepT = setInterval(beep, 1200);
  }
  function stopRing(tell) {
    ringing = false;
    if (beepT) clearInterval(beepT); beepT = null;
    if (navigator.vibrate) navigator.vibrate(0);
    var s = $("findRing"); if (s) s.hidden = true;
    if (tell) X.api("/api/phone/app/ring/stop", { method: "POST", json: {} }).catch(function () { /* the next report says it again */ });
  }
  function note(t) { var m = $("setMsg"); if (m) m.textContent = t; }

  function setOn(v, quiet) {
    on = !!v;
    var c = $("findOn"); if (c) c.checked = on;
    if (X && X.kset) X.kset("find", on ? "1" : "");
    if (on) { report(null); bgStart(); if (!quiet) note(BG() ? "📍 Find my phone is on - your PC sees where this phone is, also in the background" : "📍 Find my phone is on while bitGen is open - the new APK keeps it going in the background"); }
    else {
      bgStop(); if (timer) clearTimeout(timer); timer = null; stopRing(false);
      if (!quiet && X) X.api("/api/phone/app/here", { method: "POST", json: { sharing: false } }).catch(function () { /* told next time */ });
      if (!quiet) note("📍 Find my phone is off - your PC forgot where this phone has been");
    }
  }
  function mount(x) {
    X = x;
    var c = $("findOn"); if (c) c.onchange = function () { setOn(c.checked, false); };
    var b = $("findStop"); if (b) b.onclick = function () { stopRing(true); };
    if (X.kget) X.kget("find").then(function (v) { if (v === "1") setOn(true, true); });
    doc.addEventListener("visibilitychange", function () { if (on && !doc.hidden) report(null); });
  }
  root.BGFind = Object.assign({ mount: mount, setOn: setOn, report: report, ring: startRing, stop: stopRing, state: function () { return { on: on, ringing: ringing, watcher: watcher, last: lastFix }; } }, pure);
})(typeof window !== "undefined" ? window : globalThis);
