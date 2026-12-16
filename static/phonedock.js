/* bitGen Studio — static/phonedock.js (3.398.0): 📱 THE PHONE DOCKER - where your phones are, 🔔 ring, the trail, routes on a map
 * (window.H3PhoneDock). Tim (15 Dec): "can we use this api to build a gps/find my phone inside bitgen as well?" - where's my phone,
 * ring it, the location trail, a map docker for routes (his picks); "or do you think we should move all the phone thing to it's own
 * tab?" - yes: this docker is where the phone things live (messages / calls / a second phone come in later releases).
 *   A floating docker (static/secfloat.js, "phone" - dock it, tab it, or ☰ right-click ▸ add it to the menu); 📱 Phone in the statusbar.
 *   THE PHONES     one chip each (the paired 📱 bitGen app first); its line: seen when, ±metres, 🔋, in the background or not.
 *   🔔 Ring        the phone beeps until it is stopped there (or ■ here); 📍 Where now? asks for a fresh position (it reports every
 *                  5 s for 3 minutes); 🗺 Route from home draws the way there (Google Routes API, counted) or opens Google Maps;
 *                  🕘 the trail: today / 7 days / 30 days / none; 🧹 clears it; ✎ names the phone.
 *   THE MAP        static/bgmap.js - OpenStreetMap or Google (the Map ▾ below it = Settings ▸ General ▸ 🗺 Maps ▸ Map); under it what
 *                  Google cost this month (lib/googleUsage.js).
 *   SAM'S ROUTES   H3PhoneDock.showRoute({poly, label, summary, url}) - ptassistant's "📍 On the map" opens this docker with the route.
 * Pure (Node: scripts/test-phone398.js): statusText, usageText. */
(function (root) {
  "use strict";
  /** a device's line (pure) */
  function statusText(d) {
    if (!d) return "No phone reports yet. In the bitGen app: ⚙ Settings ▸ 📍 Find my phone.";
    if (!d.sharing) return d.name + " does not share where it is (⚙ Settings ▸ 📍 Find my phone is off in the app).";
    if (!d.last) return d.name + " is on, but has not sent a position yet" + (d.asked ? " - asked for one…" : ".");
    var L = d.last, parts = [d.name, "📍 " + d.age];
    if (L.acc != null) parts.push("±" + L.acc + " m");
    if (L.battery != null) parts.push("🔋 " + L.battery + " %" + (L.charging ? " ⚡" : ""));
    if (L.bg) parts.push("in the background");
    if (d.ring && d.ring.on) parts.push("🔔 ringing…");
    else if (d.asked) parts.push("asked for a fresh position…");
    return parts.join(" · ");
  }
  /** Google this month (pure - lib/googleUsage.js month()) */
  function usageText(u) {
    if (!u || !u.skus) return "";
    var s = {}; u.skus.forEach(function (x) { s[x.sku] = x; });
    var r = s.routes || { calls: 0, freeLeft: 10000 }, m = s.dynmap || { calls: 0 };
    return "Google this month: " + r.calls + " route lookup" + (r.calls === 1 ? "" : "s") + " (" + Number(r.freeLeft).toLocaleString("en-AU") + " free left) · " + m.calls + " Google map load" + (m.calls === 1 ? "" : "s") + " · US$" + (+u.usd || 0).toFixed(2);
  }
  var pure = { statusText: statusText, usageText: usageText };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  var doc = root.document, $ = function (id) { return doc.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var S = { dev: "app", since: 864e5, data: null, map: null, engine: "", route: null, routeTxt: "", timer: null, busy: false };
  var CSS = ".phd{display:flex;flex-direction:column;gap:6px;height:100%;min-height:0}.phd .phdevs{display:flex;gap:4px;flex-wrap:wrap}"
    + ".phd .phdevs button{padding:2px 9px;border-radius:12px;border:1px solid var(--line,#3a342a);background:transparent;color:var(--dim,#9a917f);cursor:pointer}.phd .phdevs button.on{color:var(--tiger,#e8892c);border-color:var(--tiger,#e8892c)}"
    + ".phd .phstat{font-size:12.5px}.phd .phbar{display:flex;gap:5px;flex-wrap:wrap;align-items:center}.phd .phbar button.ringing{background:#b41e14;color:#fff;border-color:#b41e14}"
    + ".phd .phroute{font-size:12px;color:var(--dim,#9a917f)}.phd .phroute a{color:var(--tiger,#e8892c)}"
    + ".phd .phmap{flex:1 1 auto;min-height:220px;border-radius:8px;overflow:hidden;border:1px solid var(--line,#3a342a);background:#1b1915}"
    + ".phd .phfoot{display:flex;gap:10px;align-items:center;font-size:11.5px;color:var(--dim,#9a917f);flex-wrap:wrap}.phd .phnote{font-size:11.5px;color:#d9a441}";
  var api = function (url, body, method) {
    return fetch(url, body === undefined && !method ? {} : { method: method || "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; }); });
  };
  var dev = function () { var D = (S.data && S.data.devices) || []; return D.find(function (d) { return d.id === S.dev; }) || D[0] || null; };
  function msg(t) { var m = $("phMsg"); if (m) m.textContent = t || ""; }

  function body() {
    var el = doc.createElement("div"); el.className = "phd"; el.id = "phDock";
    el.innerHTML = '<div class="phdevs" id="phDevs"></div><div class="phstat" id="phStat"></div>'
      + '<div class="phbar"><button type="button" class="ghost" id="phRing" title="The phone beeps until it is stopped there (or here)">🔔 Ring</button>'
      + '<button type="button" class="ghost" id="phAsk" title="Ask the phone for its position now (it reports every 5 s for 3 minutes)">📍 Where now?</button>'
      + '<button type="button" class="ghost" id="phRoute" title="The way from home to the phone (Google Routes API on your key - counted; without the key: Google Maps)">🗺 Route from home</button>'
      + '<select id="phTrail" title="Where it has been"><option value="86400000">🕘 Today</option><option value="604800000">🕘 7 days</option><option value="2592000000">🕘 30 days</option><option value="0">No trail</option></select>'
      + '<button type="button" class="ghost" id="phClear" title="Forget where this phone has been">🧹</button><button type="button" class="ghost" id="phName" title="Name this phone">✎</button>'
      // 3.402.0: 📟 a second phone with the native bitGen Finder app (mobile-finder/) - its own key: it can only report and stop its ring
      + '<button type="button" class="ghost" id="phAddFinder" title="A second phone with the bitGen Finder app: this gives a code to type on it (on this Wi-Fi)">＋ 📟 Finder phone</button>'
      + '<button type="button" class="ghost" id="phForget" hidden title="Unpair this finder phone - its key stops working, its trail is forgotten">🗑</button></div>'
      + '<div class="phnote" id="phFinderCode" hidden></div>'
      + '<div class="phroute" id="phRouteTxt"></div><div class="phmap" id="phMap"></div>'
      + '<div class="phfoot"><label>Map <select id="phEngine"><option value="osm">OpenStreetMap (free)</option><option value="google">Google (your key)</option></select></label><span id="phUse"></span></div>'
      + '<div class="phnote" id="phMsg"></div>';
    el.addEventListener("click", click);
    el.addEventListener("change", change);
    return el;
  }
  function paint() {
    var D = (S.data && S.data.devices) || [], d = dev();
    if (d) S.dev = d.id;
    $("phDevs").innerHTML = D.length > 1 ? D.map(function (x) { return '<button type="button" data-phdev="' + esc(x.id) + '" class="' + (x.id === S.dev ? "on" : "") + '">' + (x.kind === "finder" ? "📟 " : "📱 ") + esc(x.name) + "</button>"; }).join("") : "";
    $("phForget").hidden = !(d && d.kind === "finder");   // 3.402.0
    $("phStat").textContent = statusText(d);
    var r = $("phRing"), ringing = !!(d && d.ring && d.ring.on);
    r.textContent = ringing ? "■ Stop ringing" : "🔔 Ring"; r.classList.toggle("ringing", ringing);
    ["phRing", "phAsk", "phName", "phClear"].forEach(function (id) { $(id).disabled = !d; });
    $("phRoute").disabled = !(d && d.last);
    $("phTrail").value = String(S.since);
    draw();
  }
  function draw() {
    if (!S.map) return;
    var d = dev(), pts = [];
    if (d && d.last) pts.push({ lat: d.last.lat, lng: d.last.lng, acc: d.last.acc, kind: "phone", label: d.name + " - " + d.age });
    if (S.route && S.route.length) { pts.push({ lat: S.route[0][0], lng: S.route[0][1], kind: "start", label: S.routeFrom || "start" }); if (!(d && d.last) || S.routeSam) pts.push({ lat: S.route[S.route.length - 1][0], lng: S.route[S.route.length - 1][1], kind: "end", label: "there" }); }
    S.map.set({ points: pts, trail: d && S.since ? (d.trail || []).map(function (t) { return [t.lat, t.lng]; }) : [], route: S.route || [] });
  }
  function refresh() {
    if (S.busy) return Promise.resolve();
    S.busy = true;
    return api("/api/phone?since=" + (S.since || 1)).then(function (j) { S.busy = false; S.data = j; paint(); schedule(); }, function (e) { S.busy = false; msg("✗ " + e.message); schedule(); });
  }
  function shown() { var w = $("sf-phone"); return !!w && !w.classList.contains("sf-hidden"); }
  function schedule() {
    if (S.timer) clearTimeout(S.timer);
    var d = dev(), fast = d && ((d.ring && d.ring.on) || d.asked);
    S.timer = shown() ? setTimeout(refresh, fast ? 3000 : 10000) : null;
  }
  function usage() { api("/api/maps/usage").then(function (u) { var e = $("phUse"); if (e) e.textContent = usageText(u); }, function () { /* fine */ }); }
  function makeMap() {
    return api("/api/maps/settings").then(function (s) {
      var want = s.engine || "osm"; $("phEngine").value = want;
      if (S.map && S.engine === want) return S.map;
      if (S.map) { try { S.map.destroy(); } catch (e) { /* gone */ } S.map = null; }
      S.engine = want;
      return root.BGMap.create($("phMap"), { engine: want }).then(function (m) { S.map = m; if (m.note) msg(m.note); usage(); draw(); return m; });
    });
  }
  function open() { makeMap().then(refresh, function (e) { msg("✗ the map: " + e.message); refresh(); }); usage(); }

  function click(e) {
    var t = e.target, x;
    var d = dev();
    if ((x = t.closest("[data-phdev]"))) { S.dev = x.dataset.phdev; S.route = null; $("phRouteTxt").textContent = ""; paint(); return; }
    if (t.id === "phRing" && d) { var on = !(d.ring && d.ring.on); api("/api/phone/" + d.id + "/ring", { on: on }).then(function () { msg(on ? "🔔 " + d.name + " rings when it next reports (5 s - 1 min)" : "■ stopped"); return refresh(); }, function (er) { msg("✗ " + er.message); }); }
    // 3.402.0 📟 ＋ a finder phone: a 6-digit code (10 minutes) + this PC's address, typed into the bitGen Finder app on the same Wi-Fi
    if (t.id === "phAddFinder") {
      Promise.resolve(typeof root.askText === "function" ? root.askText("📟 A finder phone", "A name for it", "Spare phone") : "Spare phone").then(function (name) {
        if (name == null) return;
        return api("/api/phone/finder/new", { name: name || "Spare phone" }).then(function (j) {
          var b = $("phFinderCode"); b.hidden = false;
          b.innerHTML = "📟 On the finder phone (on this Wi-Fi), open <b>bitGen Finder</b> and type<br>the PC's address <b>" + esc((j.hosts && j.hosts[0]) || "this PC's IP:8311") + "</b>"
            + (j.hosts && j.hosts.length > 1 ? ' <span class="dim">(or ' + esc(j.hosts.slice(1).join(", ")) + ")</span>" : "") + " and the code <b style=\"font-size:1.3em;letter-spacing:.15em\">" + esc(j.code) + "</b> <span class=\"dim\">(10 minutes)</span>"
            + (j.remote ? "" : '<br>⚠ Turn on Settings ▸ General ▸ Remote access first - the PC only listens on the Wi-Fi then.')
            + '<br><span class="dim">Away from home it reports through the relay / Cloudflare tunnel you use for the bitGen app (Settings ▸ General ▸ Remote ▸ Away).</span>';
          setTimeout(refresh, 15000);
        });
      }).catch(function (er) { msg("✗ " + er.message); });
    }
    if (t.id === "phForget" && d && d.kind === "finder") {
      if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "🗑 Sure? unpair " + d.name; return; }
      delete t.dataset.sure; t.textContent = "🗑";
      fetch("/api/phone/" + encodeURIComponent(d.id), { method: "DELETE" }).then(function () { msg("🗑 " + d.name + " unpaired - its key no longer works"); S.dev = "app"; return refresh(); }, function (er) { msg("✗ " + er.message); });
    }
    if (t.id === "phAsk" && d) api("/api/phone/" + d.id + "/ask", {}).then(function () { msg("📍 asked - " + d.name + " answers when it next reports"); return refresh(); }, function (er) { msg("✗ " + er.message); });
    if (t.id === "phRoute" && d) {
      $("phRouteTxt").textContent = "🗺 working out the way…";
      api("/api/phone/" + d.id + "/route", { from: "home", mode: "drive" }).then(function (r) {
        S.routeSam = false; S.routeFrom = "home";
        S.route = r.poly ? root.BGMap.decodePoly(r.poly) : null;
        $("phRouteTxt").innerHTML = (r.summary ? "🗺 From home: " + esc(r.summary) + " · " : "🗺 " + esc(r.note || "") + " ") + '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">open in Google Maps</a>';
        draw(); usage();
      }, function (er) { $("phRouteTxt").textContent = "✗ " + er.message; });
    }
    if (t.id === "phClear" && d) root.H3Ask.ok("Forget where " + d.name + " has been (" + d.points + " points)?", "Forget the trail").then(function (yes) { if (yes) return api("/api/phone/" + d.id + "/trail", undefined, "DELETE").then(function (r) { msg("🧹 " + r.cleared + " points forgotten"); return refresh(); }); });
    if (t.id === "phName" && d) root.H3Ask.text("📱 This phone", "Name this phone", d.name).then(function (n) { if (n) api("/api/phone/" + d.id + "/name", { name: n }).then(refresh); });
  }
  function change(e) {
    var t = e.target;
    if (t.id === "phTrail") { S.since = +t.value; refresh(); }
    if (t.id === "phEngine") api("/api/maps/settings", { engine: t.value }).then(function () { msg(""); return makeMap(); }).then(draw, function (er) { msg("✗ " + er.message); });
  }
  /** Sam's route on the map (ptassistant "📍 On the map") */
  function showRoute(o) {
    var r = o || {};
    if (root.SecFloat && root.SecFloat.show) root.SecFloat.show("phone", true);
    S.route = r.poly ? root.BGMap.decodePoly(r.poly) : null; S.routeSam = true; S.routeFrom = r.from || "start";
    var txt = $("phRouteTxt");
    if (txt) txt.innerHTML = "🗺 " + esc(r.label || "") + (r.summary ? ": " + esc(r.summary) : "") + (r.url ? ' · <a href="' + esc(r.url) + '" target="_blank" rel="noopener">open in Google Maps</a>' : "") + (r.poly ? "" : " (no line - the Google Routes API key draws it)");
    (S.map ? Promise.resolve() : makeMap()).then(draw);
  }

  function start() {
    if (!root.SecFloat || !root.SecFloat.add || !root.SecFloat.started || !$("statusbar") || !root.BGMap) { setTimeout(start, 150); return; }
    if (!$("phCss")) { var st = doc.createElement("style"); st.id = "phCss"; st.textContent = CSS; doc.head.appendChild(st); }
    var btn = $("tPhone");
    if (!btn) {
      btn = doc.createElement("button"); btn.type = "button"; btn.id = "tPhone"; btn.textContent = "📱 Phone";
      btn.title = "📱 Phone - where your phones are, ring one, where it has been, routes on a map";
      var a = $("ltBtn") || $("mmBtn") || $("negBtn") || $("tP"); if (a) a.parentNode.insertBefore(btn, a.nextSibling); else $("statusbar").appendChild(btn);
    }
    root.SecFloat.add({ id: "phone", title: "📱 Phone", w: 560, h: 620, minW: 320, minH: 300, body: body(), button: btn,
      onShow: function () { open(); }, onPlace: function () { if (S.map && S.map.resize) setTimeout(S.map.resize, 60); } });
    try { new MutationObserver(function () { if (shown()) { if (!S.timer) open(); } else if (S.timer) { clearTimeout(S.timer); S.timer = null; } }).observe($("sf-phone"), { attributes: true, attributeFilter: ["class"] }); } catch (e) { /* onShow */ }
    root.addEventListener("resize", function () { if (S.map && S.map.resize) S.map.resize(); });
    // 3.398.1 (Tim: "does the map and main app resize when the phone opens?"): the map follows ITS box - dragging the floating docker's
    // edge, the Fold opening / closing, a column made wider - not only the window (OpenStreetMap left a grey strip until then)
    try { var rz = null; new ResizeObserver(function () { if (rz) cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { if (S.map && S.map.resize) S.map.resize(); }); }).observe($("phMap")); } catch (e) { /* the window's resize */ }
  }
  root.H3PhoneDock = Object.assign({ refresh: refresh, showRoute: showRoute, state: function () { return S; } }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start); else start();
})(typeof window !== "undefined" ? window : globalThis);
