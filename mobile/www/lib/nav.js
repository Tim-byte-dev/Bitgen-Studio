/* bitGen app — lib/nav.js (3.400.0): 🗺 THE MAP TAB - a route to follow with the phone's GPS (window.BGNav, ES5 like app.js).
 * Tim (15 Dec, verbatim): "can we add the map to the app and give it gps? to follow the route".
 *   the map       Leaflet (vendor/leaflet, BSD-2) with OpenStreetMap tiles (© OpenStreetMap contributors) - no key on the phone
 *   the blue dot  navigator.geolocation.watchPosition (high accuracy) while the tab is open or a route is followed; its ± circle
 *   Where to?     words ("home", "work", an address, a place) + 🚗 / 🚶 / 🚲 / 🚌 -> POST /api/maps/nav {to, mode, loc} on the PC
 *                 (lib/mapsNav.js: Tim's Google Routes key stays on the PC - each Go / ↻ is ONE counted call, 💲 Costs); no key -> the
 *                 Google Maps link (it navigates itself)
 *   following     the next turn (Google's own words + an arrow) and how far, then the distance / time left and the ETA; the map keeps
 *                 the dot in view (drag it = stop following, ◎ = follow again); 🔊 says the turn ahead and at it; the screen stays on
 *                 (the Screen Wake Lock) while a route is followed
 *   off the route > 45 m (or the fix's ± when worse, up to 100 m) for 3 fixes in a row -> ↻ Re-route shows - never by itself (a call
 *                 costs); 🏁 within 25 m of the end
 *   go(to, mode)  from 🗂 Sam's route buttons ("📍 Follow")
 * Not Google navigation: no traffic, no lanes; the dot moves only while the app is open; it needs the internet for the route and tiles.
 * Pure (Node: scripts/test-nav400.js): dist, cum, project, starts, state, arrowOf, fmtDist, sayDist, fmtMins, clockOf, offTrack, cues. */
(function (root) {
  "use strict";
  var R = 6371000, RAD = Math.PI / 180;
  function dist(a, b) {   // [lat, lng] or {lat, lng}
    var la1 = (a.lat != null ? a.lat : a[0]) * RAD, la2 = (b.lat != null ? b.lat : b[0]) * RAD, dl = ((b.lng != null ? b.lng : b[1]) - (a.lng != null ? a.lng : a[1])) * RAD;
    var h = Math.sin((la2 - la1) / 2), g = Math.sin(dl / 2), x = h * h + Math.cos(la1) * Math.cos(la2) * g * g;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  /** metres along the line at each point */
  function cum(path) { var c = [0]; for (var i = 1; i < path.length; i++) c.push(c[i - 1] + dist(path[i - 1], path[i])); return c; }
  /** the fix onto the line -> {d (metres along), off (metres away), i (segment)}; with `last` (the d of the fix before) a nearly-as-close
   *  piece of the line ahead wins over one behind (a road that doubles back) */
  function project(path, c, p, last) {
    var kx = Math.cos(p.lat * RAD) * R * RAD, ky = R * RAD, best = null, fwd = null;
    for (var i = 0; i < path.length - 1; i++) {
      var ax = (path[i][1] - p.lng) * kx, ay = (path[i][0] - p.lat) * ky, bx = (path[i + 1][1] - p.lng) * kx, by = (path[i + 1][0] - p.lat) * ky;
      var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
      var qx = ax + t * dx, qy = ay + t * dy, off = Math.sqrt(qx * qx + qy * qy), d = c[i] + t * (c[i + 1] - c[i]);
      var h = { d: d, off: off, i: i };
      if (!best || off < best.off) best = h;
      if (last != null && c[i + 1] >= last - 30 && (!fwd || off < fwd.off)) fwd = h;
    }
    if (!best) return { d: 0, off: path.length ? dist(path[0], p) : 0, i: 0 };
    return fwd && fwd.off <= best.off + 25 ? fwd : best;
  }
  /** where each step starts, in metres along the line (its point; else its metres, scaled to the line) */
  function starts(steps, c) {
    var n = c.length, total = c[n - 1] || 0, sum = 0, all = 0, out = [], k;
    for (k = 0; k < steps.length; k++) all += steps[k].m || 0;
    for (k = 0; k < steps.length; k++) {
      var s = steps[k];
      out.push(s.i != null && s.i >= 0 ? c[Math.min(s.i, n - 1)] : (all ? sum / all * total : 0));
      sum += s.m || 0;
    }
    return out;
  }
  /** where you are on the route -> {d, off, k (this step), next {text, maneuver, in}, left (m), leftS (s), arrived} */
  function state(nav, p, last) {
    var c = nav.c || (nav.c = cum(nav.path)), at = nav.at || (nav.at = starts(nav.steps || [], c)), total = c[c.length - 1] || 0;
    var pr = project(nav.path, c, p, last), d = pr.d, k = 0;
    for (var j = 0; j < at.length; j++) if (at[j] <= d + 5) k = j;
    var left = Math.max(0, total - d), end = nav.path[nav.path.length - 1];
    var next = k + 1 < (nav.steps || []).length ? { k: k + 1, text: nav.steps[k + 1].text, maneuver: nav.steps[k + 1].maneuver, in: Math.max(0, at[k + 1] - d) }
      : { k: -1, text: "Arrive at " + (nav.to || "your destination"), maneuver: "ARRIVE", in: left };
    if (d < 15 && nav.steps && nav.steps.length && !nav.started) next = { k: 0, text: nav.steps[0].text, maneuver: nav.steps[0].maneuver || "DEPART", in: 0 };
    return { d: d, off: pr.off, k: k, next: next, left: left, leftS: nav.seconds && total ? nav.seconds * left / total : null, arrived: left < 25 || dist(p, end) < 25 };
  }
  /** off the route: more than max(45 m, the fix's ± up to 100 m) for 3 fixes in a row */
  function offTrack(t, off, acc) {
    var lim = Math.max(45, Math.min(100, acc || 0)), x = t || { n: 0 };
    x.n = off > lim ? (x.n || 0) + 1 : 0; x.off = x.n >= 3; return x;
  }
  /** what to say and when: ahead (~300 m driving / 80 m on foot) and at the turn (~50 m / 20 m) - each once a step */
  function cues(mode, next, said) {
    var foot = mode === "walking" || mode === "bicycling" || mode === "transit", far = foot ? 80 : 300, now = foot ? 20 : 50, key = String(next.k), s = said || {};
    if (next.k === 0) { if (!s["0s"]) { s["0s"] = 1; return { say: next.text, said: s }; } return { said: s }; }
    if (next.in <= now) { if (!s[key + "n"]) { s[key + "n"] = 1; s[key + "f"] = 1; return { say: next.text, said: s }; } }
    else if (next.in <= far && next.in > now * 1.6) { if (!s[key + "f"]) { s[key + "f"] = 1; return { say: "In " + sayDist(next.in) + ", " + lower(next.text), said: s }; } }
    return { said: s };
  }
  function lower(t) { t = String(t || ""); return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  var ARROWS = { TURN_LEFT: "⬅", TURN_RIGHT: "➡", TURN_SLIGHT_LEFT: "↖", TURN_SLIGHT_RIGHT: "↗", TURN_SHARP_LEFT: "↙", TURN_SHARP_RIGHT: "↘",
    UTURN_LEFT: "↩", UTURN_RIGHT: "↪", STRAIGHT: "⬆", NAME_CHANGE: "⬆", RAMP_LEFT: "↖", RAMP_RIGHT: "↗", FORK_LEFT: "↖", FORK_RIGHT: "↗", MERGE: "⤴",
    ROUNDABOUT_LEFT: "↺", ROUNDABOUT_RIGHT: "↻", ROUNDABOUT_CLOCKWISE: "↻", ROUNDABOUT_COUNTERCLOCKWISE: "↺", DEPART: "🚩", FERRY: "⛴", FERRY_TRAIN: "🚆", ARRIVE: "🏁" };
  function arrowOf(m) { return ARROWS[String(m || "")] || "⬆"; }
  function fmtDist(m) { m = Math.max(0, m || 0); return m < 1000 ? (m < 100 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10) + " m" : (m / 1000).toFixed(m < 10000 ? 1 : 0) + " km"; }
  function sayDist(m) { m = Math.max(0, m || 0); if (m < 1000) return (m < 100 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50) + " metres"; var k = Math.round(m / 100) / 10; return (k === 1 ? "1" : String(k)) + " kilometre" + (k === 1 ? "" : "s"); }
  function fmtMins(s) { if (s == null) return ""; var m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min"; }
  function clockOf(d) { var h = d.getHours(), mi = d.getMinutes(); return (h % 12 || 12) + ":" + (mi < 10 ? "0" : "") + mi + " " + (h < 12 ? "am" : "pm"); }
  var MODES = [["drive", "🚗"], ["walk", "🚶"], ["bike", "🚲"], ["transit", "🚌"]];
  var pure = { dist: dist, cum: cum, project: project, starts: starts, state: state, offTrack: offTrack, cues: cues, arrowOf: arrowOf, fmtDist: fmtDist, sayDist: sayDist, fmtMins: fmtMins, clockOf: clockOf, MODES: MODES };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  /* ======================================================================== the page */
  var X = null, $ = function (id) { return document.getElementById(id); };
  var st = { map: null, dot: null, ring: null, line: null, done: null, pin: null, watch: null, fix: null, shown: false, follow: true, voice: true, nav: null, last: null, track: null, said: {}, lock: null, busy: false, mode: "drive" };
  function lsGet(k, d) { try { var v = localStorage.getItem("bg.nav." + k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem("bg.nav." + k, v); } catch (e) { /* fine */ } }
  function note(t, cls) { var m = $("navMsg"); if (m) { m.textContent = t || ""; m.className = "msg " + (cls || ""); } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function mapOn() {
    if (st.map || !root.L) { if (!root.L) note("The map could not load (vendor/leaflet).", "bad"); return; }
    var L = root.L;
    st.map = L.map("navMap", { zoomControl: false, attributionControl: true }).setView([-35.2809, 149.13], 13);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(st.map);
    st.map.on("dragstart", function () { if (st.follow) { st.follow = false; paintFollow(); } });
    if (root.ResizeObserver) new root.ResizeObserver(function () { if (st.map) st.map.invalidateSize(); }).observe($("navMap"));
  }
  function paintFollow() { var b = $("navFollow"); if (b) b.classList.toggle("on", st.follow); }
  function watchOn() {
    if (st.watch != null || !navigator.geolocation) { if (!navigator.geolocation) note("This phone gives no position to the app.", "bad"); return; }
    // no timeout: a phone standing still gives no new fix for a while - that is not an error
    st.watch = navigator.geolocation.watchPosition(onFix, function (e) {
      if (st.fix && e && e.code !== 1) return;   // it had a position - a hiccup, the dot stays where it was
      st.posErr = true; note(e && e.code === 1 ? "📍 Location is not allowed for bitGen - Android ▸ Settings ▸ Apps ▸ bitGen ▸ Permissions ▸ Location." : "📍 No position yet - outside, or with location on, it comes.", "bad");
    }, { enableHighAccuracy: true, maximumAge: 2000 });
  }
  function watchOff() { if (st.watch != null && navigator.geolocation) navigator.geolocation.clearWatch(st.watch); st.watch = null; }
  function onFix(pos) {
    var c = pos.coords, p = { lat: c.latitude, lng: c.longitude, acc: c.accuracy || 0 }, L = root.L;
    st.fix = p;
    if (st.posErr) { st.posErr = false; note(""); }   // the position came after all
    if (st.map && L) {
      if (!st.dot) { st.ring = L.circle([p.lat, p.lng], { radius: p.acc, color: "#4aa3df", weight: 1, fillOpacity: 0.12 }).addTo(st.map); st.dot = L.circleMarker([p.lat, p.lng], { radius: 8, color: "#fff", weight: 2, fillColor: "#1e88e5", fillOpacity: 1 }).addTo(st.map); if (!st.nav) st.map.setView([p.lat, p.lng], 16); }
      else { st.dot.setLatLng([p.lat, p.lng]); st.ring.setLatLng([p.lat, p.lng]).setRadius(p.acc); }
      if (st.follow) st.map.panTo([p.lat, p.lng], { animate: true });
    }
    if (st.nav) step(p);
  }
  function step(p) {
    var n = st.nav, s = state(n, p, st.last); st.last = s.d;
    if (s.d > 20) n.started = true;
    if (st.done && st.map) st.done.setLatLngs(n.path.slice(0, (project(n.path, n.c, p, s.d).i || 0) + 1).concat([[p.lat, p.lng]]));
    st.track = offTrack(st.track, s.off, p.acc);
    $("navReroute").hidden = !st.track.off;
    if (s.arrived) { banner("🏁", "You're there - " + (n.to || "your destination"), ""); $("navLeft").textContent = "🏁 Arrived " + clockOf(new Date()); if (!n.arrived) { n.arrived = true; speak("You've arrived."); unlock(); } return; }
    banner(arrowOf(s.next.maneuver), s.next.text, s.next.k === 0 ? "" : fmtDist(s.next.in));
    info(s.left, s.leftS);
    if (st.track.off) { if (!st.toldOff) { st.toldOff = true; speak("You're off the route."); } } else st.toldOff = false;
    var q = cues(n.mode, s.next, st.said); st.said = q.said; if (q.say) speak(q.say);
    paintSteps(s.k);
  }
  function banner(arrow, text, far) { $("navArrow").textContent = arrow; $("navNextText").textContent = text || ""; $("navNextIn").textContent = far || ""; $("navNext").hidden = false; }
  function info(left, leftS) {
    var eta = leftS != null ? clockOf(new Date(Date.now() + leftS * 1000)) : "";
    $("navLeft").textContent = fmtDist(left) + (leftS != null ? " · " + fmtMins(leftS) + " · arrive " + eta : "");
  }
  function paintSteps(k) {
    var box = $("navSteps"); if (!box || box.hidden || !st.nav) return;
    box.innerHTML = (st.nav.steps || []).map(function (s, i) { return '<div class="navstep' + (i === k ? " on" : i < k ? " past" : "") + '"><b>' + arrowOf(s.maneuver) + "</b> " + esc(s.text || s.transit || "") + (s.m ? ' <span class="dim">' + fmtDist(s.m) + "</span>" : "") + "</div>"; }).join("");
  }
  function speak(t) { if (st.voice && t && X && X.say) X.say(t); }
  function lock() {
    if (st.lock || !navigator.wakeLock || !navigator.wakeLock.request) return;
    navigator.wakeLock.request("screen").then(function (l) { st.lock = l; l.addEventListener && l.addEventListener("release", function () { st.lock = null; }); }, function () { /* not allowed now */ });
  }
  function unlock() { try { if (st.lock) st.lock.release(); } catch (e) { /* gone */ } st.lock = null; }

  function go(to, mode) {
    var where = String(to == null ? $("navTo").value : to).trim(); if (!where) { note("Where to?", "bad"); $("navTo").focus(); return Promise.resolve(null); }
    if (mode) setMode(mode);
    $("navTo").value = where;
    if (!st.fix) { note("📍 Waiting for the phone's position - then Go.", "bad"); watchOn(); return Promise.resolve(null); }
    if (st.busy) return Promise.resolve(null);
    st.busy = true; $("navGo").disabled = true; note("🗺 Asking the PC for the route…");
    var b = $("navOpen"); b.hidden = true;
    return X.api("/api/maps/nav", { method: "POST", json: { to: where, mode: st.mode, loc: { lat: st.fix.lat, lng: st.fix.lng, acc: st.fix.acc } }, timeout: 40000 }).then(function (j) {
      if (!j || !j.ok) { note((j && j.note) || "No route.", "bad"); if (j && /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&/.test(String(j.url || ""))) { b.hidden = false; b.onclick = function () { window.open(j.url, "_blank"); }; } return null; }
      remember(where);
      start(j); return j;
    }, function (e) { note(e.message, "bad"); return null; }).then(function (r) { st.busy = false; $("navGo").disabled = false; return r; });
  }
  function start(j) {
    var L = root.L;
    clearRoute(true);
    st.nav = { to: j.to, mode: j.mode, path: j.path, steps: j.steps || [], seconds: j.seconds, url: j.url };
    st.nav.c = cum(j.path); st.nav.at = starts(st.nav.steps, st.nav.c);
    st.said = {}; st.last = null; st.track = null; st.toldOff = false;
    if (st.map && L) {
      st.line = L.polyline(j.path, { color: "#f59e2c", weight: 6, opacity: 0.9 }).addTo(st.map);
      st.done = L.polyline([], { color: "#8a8a8a", weight: 6, opacity: 0.8 }).addTo(st.map);
      st.pin = L.circleMarker(j.path[j.path.length - 1], { radius: 7, color: "#fff", weight: 2, fillColor: "#e53935", fillOpacity: 1 }).addTo(st.map);
      st.map.fitBounds(st.line.getBounds(), { padding: [30, 30] });
    }
    st.follow = true; paintFollow();
    $("navBar").hidden = false; $("navReroute").hidden = true;
    note((j.summary || (j.duration + ", " + j.distance)) + (j.warnings && j.warnings.length ? " - " + j.warnings[0] : ""));
    lock();
    setTimeout(function () { if (st.follow && st.fix && st.map) st.map.setView([st.fix.lat, st.fix.lng], 17); if (st.fix) step(st.fix); }, 1500);
  }
  function clearRoute(keepMsg) {
    [st.line, st.done, st.pin].forEach(function (x) { if (x && st.map) st.map.removeLayer(x); });
    st.line = st.done = st.pin = null; st.nav = null;
    $("navNext").hidden = true; $("navBar").hidden = true; $("navReroute").hidden = true; $("navSteps").hidden = true;
    unlock(); if (X && X.hush) X.hush();
    if (!keepMsg) note("");
    if (!st.shown) watchOff();
  }
  function setMode(m) {
    st.mode = /^(drive|walk|bike|transit)$/.test(m) ? m : { driving: "drive", walking: "walk", bicycling: "bike" }[m] || "drive"; lsSet("mode", st.mode);
    [].forEach.call(document.querySelectorAll("#navModes button"), function (b) { b.classList.toggle("on", b.dataset.m === st.mode); });
  }
  function remember(w) {
    var list = []; try { list = JSON.parse(lsGet("recent", "[]")) || []; } catch (e) { list = []; }
    list = [w].concat(list.filter(function (x) { return x.toLowerCase() !== w.toLowerCase(); })).slice(0, 8); lsSet("recent", JSON.stringify(list));
    paintRecent(list);
  }
  function paintRecent(list) { var d = $("navRecent"); if (!d) return; d.innerHTML = (list || []).map(function (x) { return '<option value="' + esc(x) + '">'; }).join(""); }
  /** the tab shown (or not): the map and the dot while it is shown; while a route is followed the dot keeps moving anyway */
  function shown(on) {
    st.shown = !!on;
    if (on) { mapOn(); watchOn(); if ($("navDevs") && $("navDevs").open) loadDevs(); setTimeout(function () { if (st.map) st.map.invalidateSize(); }, 60); if (st.nav) lock(); }
    else if (!st.nav) watchOff();
  }
  /* 3.402.0: 📟 DEVICES - the finder phones (the native bitGen Finder app): where each is, 🔔 Ring / ■ Stop, 📍 on the map, 🗺 Go there */
  function devLine(d) {
    var l = d.last;
    return '<div class="navdev" data-id="' + esc(d.id) + '"><span class="nd">📟 <b>' + esc(d.name) + "</b><br><span class=\"dim\">" + (l ? esc(d.age) + (l.acc ? " · ±" + l.acc + " m" : "") + (l.battery != null ? " · 🔋" + l.battery + "%" : "") : d.sharing ? "no position yet" : "not sharing") + "</span></span>"
      + '<button type="button" class="btn small devRing' + (d.ring && d.ring.on ? " ringing" : "") + '">' + (d.ring && d.ring.on ? "■ Stop" : "🔔 Ring") + "</button>"
      + (l ? '<button type="button" class="btn small devSee" title="Show it on the map">📍</button><button type="button" class="btn small devGo" title="Find the way there">🗺</button>' : "") + "</div>";
  }
  function loadDevs() {
    var box = $("navDevList"); if (!box || !X) return Promise.resolve();
    return X.api("/api/phone?since=1").then(function (j) {
      var D = ((j && j.devices) || []).filter(function (d) { return d.kind === "finder"; }); st.devs = D;
      box.innerHTML = D.length ? D.map(devLine).join("") : '<p class="msg">No finder phones yet - on the PC: 📱 Phone ▸ ＋ 📟 Finder phone, then the bitGen Finder app on the other phone.</p>';
      paintDevs();
    }, function (e) { box.innerHTML = '<p class="msg bad">' + esc(e.message) + "</p>"; });
  }
  function paintDevs() {
    var L = root.L; if (!st.map || !L) return;
    if (st.devLayer) st.map.removeLayer(st.devLayer);
    st.devLayer = L.layerGroup((st.devs || []).filter(function (d) { return d.last; }).map(function (d) { return L.circleMarker([d.last.lat, d.last.lng], { radius: 8, color: "#fff", weight: 2, fillColor: "#8e44ad", fillOpacity: 1 }).bindTooltip("📟 " + d.name); })).addTo(st.map);
  }
  function devClick(e) {
    var row = e.target.closest(".navdev"); if (!row) return;
    var d = (st.devs || []).find(function (x) { return x.id === row.dataset.id; }); if (!d) return;
    if (e.target.closest(".devRing")) { var on = !(d.ring && d.ring.on); X.api("/api/phone/" + encodeURIComponent(d.id) + "/ring", { method: "POST", json: { on: on } }).then(function () { note(on ? "🔔 " + d.name + " rings when it next reports (within a minute)" : "■ Stopped"); return loadDevs(); }, function (er) { note(er.message, "bad"); }); }
    if (e.target.closest(".devSee") && d.last && st.map) { st.follow = false; paintFollow(); st.map.setView([d.last.lat, d.last.lng], 17); }
    if (e.target.closest(".devGo") && d.last) go(d.last.lat.toFixed(6) + "," + d.last.lng.toFixed(6));
  }
  function mount(ctx) {
    X = ctx; st.voice = lsGet("voice", "1") !== "0"; setMode(lsGet("mode", "drive"));
    var list = []; try { list = JSON.parse(lsGet("recent", "[]")) || []; } catch (e) { list = []; } paintRecent(list);
    [].forEach.call(document.querySelectorAll("#navModes button"), function (b) { b.onclick = function () { setMode(b.dataset.m); }; });
    $("navGo").onclick = function () { go(); };
    $("navTo").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
    [].forEach.call(document.querySelectorAll("#navQuick button"), function (b) { b.onclick = function () { go(b.dataset.to); }; });
    $("navFollow").onclick = function () { st.follow = true; paintFollow(); if (st.fix && st.map) st.map.setView([st.fix.lat, st.fix.lng], Math.max(st.map.getZoom(), 16)); };
    var vb = $("navVoice"); vb.textContent = st.voice ? "🔊" : "🔇"; vb.classList.toggle("on", st.voice);
    vb.onclick = function () { st.voice = !st.voice; lsSet("voice", st.voice ? "1" : "0"); vb.textContent = st.voice ? "🔊" : "🔇"; vb.classList.toggle("on", st.voice); if (!st.voice && X.hush) X.hush(); };
    $("navReroute").onclick = function () { if (st.nav) go(st.nav.to, st.nav.mode); };
    $("navEnd").onclick = function () { clearRoute(); };
    $("navList").onclick = function () { var s = $("navSteps"); s.hidden = !s.hidden; paintSteps(st.nav ? state(st.nav, st.fix || { lat: st.nav.path[0][0], lng: st.nav.path[0][1] }, st.last).k : -1); };
    document.addEventListener("visibilitychange", function () { if (!document.hidden && st.nav) lock(); });
    var dv = $("navDevs"); if (dv) { dv.addEventListener("toggle", function () { if (dv.open) loadDevs(); }); $("navDevList").addEventListener("click", devClick); }   // 3.402.0 📟
    setInterval(function () { if (st.shown && dv && dv.open) loadDevs(); }, 10000);
  }
  root.BGNav = { mount: mount, shown: shown, go: go, devs: loadDevs, end: function () { clearRoute(); }, state: function () { return st; }, pure: pure, _fix: function (p) { onFix({ coords: { latitude: p.lat, longitude: p.lng, accuracy: p.acc || 5 } }); } };
})(typeof window !== "undefined" ? window : this);
