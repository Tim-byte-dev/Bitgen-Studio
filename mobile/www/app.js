/* bitGen app — www/app.js: the screens. Talks to bitGen Studio on your PC (paired through Settings ▸ General ▸ Remote
 * access): every request carries the PC's key in X-Bitgen-Key (pictures / videos: ?bgk=, an <img> / <video> cannot send a
 * header). The PC decides everything a render needs - this is the prompt docker, in your pocket.
 *   Connect   the QR (a photo of it, read by jsQR) or the link -> POST /api/remote/pair -> the key, kept on the phone
 *   Create    /api/app/info (the styles), POST /api/app/video (every video model) or /api/genimage (+ /api/passets for
 *             pictures) or 🎵 /api/genmusic (the lyrics, the sound, the length; ✨ /api/app/song - the PC's LLM writes
 *             them from an idea), ⏱ /api/timeestimate, ComfyUI started on
 *             the PC first (/api/comfy/status, /api/comfy/ensure)
 *   Queue     /api/jobs?all=1, /api/jobs/<id> (its log), /api/jobs/<id>/cancel
 *   Gallery   /api/outputs?kind=video|images|audio -> /outputs/<name>; ⬇ Save into the phone's Documents/bitGen, ⤴ Share
 *   Update    (2.912.0) /api/app/update -> a newer build on the PC than www/lib/build.js: ⬆ Update downloads /api/app/apk
 *             and opens Android's installer (FileOpener) - one tap on Install
 *   Wi-Fi     (2.913.0) 📶 Find my PC on Wi-Fi: the phone's own Wi-Fi address (the LanInfo plugin) -> every address of that
 *             network asked GET /api/remote/hello (lib/net.js scan) -> POST /api/remote/lanpair, the PC says Allow (or its
 *             📱 Connect the phone) -> the key. On start: the PC at its address, else found again on the Wi-Fi (its
 *             name), else ☁ the relay - for 6 hours after the app was last on the Wi-Fi (lib/net.js relaySend: sealed
 *             with the relay key from pairing; pictures / videos in 4 MB Range parts)
 *   Away      (2.914.0) the PC says how: a relay (sealed boxes, above) or a Cloudflare tunnel ({mode: "tunnel", url} - plain
 *             https to the PC with the key, the same 6 hours)
 *   Talk      (2.914.0) 🎙 POST /api/app/voice (the recording; the PC's speech to text): find … = the web, make a video /
 *             picture / song …, fix this photo, your own phrases, else a chat; 🎙 Speak the prompt (dictate)
 *   Theme     (2.924.0) the studio's theme colours built in (www/lib/theme.js, lib/apkTheme.js); barStyle() = the phone's bars
 *             (2.921.0) what is / what's / who … = a question for the LLM; 🌐 Web = it may search; 🧑‍💼 Assistant / 🤝 Friend
 *             ("let's have a chat" switches to the friend, "be my assistant" back); every answer said out loud
 *   Layout    (2.910.0, a Galaxy Z Fold) compact = one pane + bottom tabs (the cover screen, a pop-up window); wide (700 px+)
 *             = Create on the left, the other tab on the right (the unfolded screen); ⛶ hides the phone's bars */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var Cap = window.Capacitor || null;
  var P = (Cap && Cap.Plugins) || {};
  var S = { base: "", key: "", device: "", relay: null, pcName: "", lanAt: 0, via: "lan", info: null, kind: "video", pics: [], gal: "video", view: "create", right: "queue", estKey: "", jobsOpen: {}, wide: false };

  /* ---------- kept on the phone (Capacitor Preferences; a plain browser: localStorage) */
  function kget(k) {
    if (P.Preferences) return P.Preferences.get({ key: k }).then(function (r) { return r && r.value != null ? r.value : ""; });
    try { return Promise.resolve(localStorage.getItem("bg." + k) || ""); } catch (e) { return Promise.resolve(""); }
  }
  function kset(k, v) {
    if (P.Preferences) return v ? P.Preferences.set({ key: k, value: String(v) }) : P.Preferences.remove({ key: k });
    try { if (v) localStorage.setItem("bg." + k, String(v)); else localStorage.removeItem("bg." + k); } catch (e) { /* private */ }
    return Promise.resolve();
  }

  /* ---------- the PC: on the Wi-Fi (S.base), or away from it through ☁ the relay (2.913.0 - lib/net.js; for 6 hours after
     the app was last on the Wi-Fi - bitGen Studio checks the same) */
  var AWAY = window.BGNet ? BGNet.AWAY_MS : 6 * 3600 * 1000, te = new TextEncoder(), td = new TextDecoder();
  function tunnel() { return !!(S.relay && S.relay.mode === "tunnel" && S.relay.url); }   // 2.914.0: away through Cloudflare
  // 3.398.0: 📍 a lost phone's report + hushing its own ring still go after the 6 hours away (lib/find.js findPath; the PC checks the same)
  function canRelay(path, opts) { return !!(window.BGNet && S.key && S.relay && (tunnel() || (S.relay.id && S.relay.key)) && (Date.now() - (S.lanAt || 0) < AWAY || (window.BGFind && BGFind.findPath(path, opts && opts.method)))); }
  function api(path, opts) {
    if (S.via === "relay" && canRelay(path, opts)) return relayApi(path, opts);
    return lanFetch(path, opts).catch(function (e) {
      if (e.net && canRelay(path, opts) && !(opts && opts.lanOnly)) { goRelay(); return relayApi(path, opts); }
      throw e;
    });
  }
  var lanSaved = 0;
  function onLan() {
    S.lanAt = Date.now();
    if (S.lanAt - lanSaved > 60000) { lanSaved = S.lanAt; kset("lanAt", String(S.lanAt)); }
    if (S.via === "relay") { S.via = "lan"; stopProbe(); Object.keys(blobs).forEach(function (k) { URL.revokeObjectURL(blobs[k]); delete blobs[k]; }); connOk(); }
  }
  function hm(ms) { var m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + " h " + (m % 60) + " min" : m + " min"; }
  function connOk() {
    if (S.via === "relay") conn("☁ " + (S.pcName || "your PC") + (tunnel() ? " through Cloudflare · " : " through the relay · ") + hm(AWAY - (Date.now() - S.lanAt)) + " left", "away");
    else conn("● " + hostOf(S.base), "on");
  }
  var probeT = null;
  function stopProbe() { if (probeT) clearInterval(probeT); probeT = null; }
  function goRelay() {
    S.via = "relay"; connOk();
    if (!probeT) probeT = setInterval(function () { hello(S.base, 2500).then(function (h) { if (h) onLan(); }); }, 30000);
  }
  /** a body for the relay: bytes + its type (JSON, a form with pictures, anything fetch takes) */
  function bodyOf(o) {
    if (o.json !== undefined) return Promise.resolve({ bytes: te.encode(JSON.stringify(o.json)), type: "application/json" });
    if (!o.body) return Promise.resolve({ bytes: null, type: "" });
    var r = new Response(o.body);
    return r.arrayBuffer().then(function (ab) { return { bytes: new Uint8Array(ab), type: r.headers.get("content-type") || "" }; });
  }
  function relayRaw(path, opts) {
    var o = opts || {};
    return bodyOf(o).then(function (b) {
      if (b.bytes && b.bytes.length > 6.5 * 1048576) throw new Error("that is too big to send through the relay (the pictures?) - at home on the Wi-Fi it works");
      var h = {}; Object.keys(o.headers || {}).forEach(function (k) { h[k.toLowerCase()] = String(o.headers[k]); });
      h["x-bitgen-key"] = S.key; if (b.type) h["content-type"] = b.type;
      return BGNet.relaySend(S.relay, { method: o.method || "GET", path: path, headers: h, body: b.bytes }, o.timeout ? o.timeout + 10000 : 40000);
    }).catch(function (e) {
      if (e && e.relay) conn("☁ " + (e.status === 503 ? "your PC is not online with the relay" : "the relay: " + e.message), "bad");
      throw e;
    });
  }
  function relayApi(path, opts) {
    if (tunnel()) {                                          // the PC itself over https - the key in the header, as at home
      return lanFetch(path, opts, S.relay.url).then(function (j) { connOk(); return j; }, function (e) {
        if (e.status === 403 && /6 hours/.test(e.message)) { S.via = "lan"; stopProbe(); conn("○ away from your Wi-Fi for more than 6 hours", "bad"); }
        else if (e.net) conn("☁ the Cloudflare tunnel does not answer - is bitGen Studio running?", "bad");
        throw e;
      });
    }
    return relayRaw(path, opts).then(function (r) {
      var j = {}; try { j = JSON.parse(td.decode(r.body) || "{}"); } catch (e) { j = {}; }
      if (r.status === 401 && j && j.unpaired) unpaired();
      if (r.status === 403 && j && j.away) { S.via = "lan"; stopProbe(); conn("○ away from your Wi-Fi for more than 6 hours", "bad"); }
      if (r.status < 200 || r.status >= 300) { var e = new Error((j && j.error) || ("HTTP " + r.status)); e.status = r.status; throw e; }
      connOk();
      return j;
    });
  }
  /** a picture / video / song through the relay, 4 MB at a time (Range) -> a Blob */
  function relayFile(path, onPct) {
    var PART = 4 * 1048576, parts = [], type = "";
    function get(from) {
      return relayRaw(path, { headers: { Range: "bytes=" + from + "-" + (from + PART - 1) }, timeout: 60000 }).then(function (r) {
        if (r.status !== 206 && r.status !== 200) { var j = {}; try { j = JSON.parse(td.decode(r.body)); } catch (e) { j = {}; } throw new Error(j.error || ("HTTP " + r.status)); }
        type = r.headers["content-type"] || type; parts.push(r.body);
        if (r.status === 200) return null;
        var m = /\/(\d+)$/.exec(r.headers["content-range"] || ""), total = m ? +m[1] : 0, next = from + r.body.length;
        if (onPct && total) onPct(Math.round(next / total * 100));
        return total && next < total && r.body.length ? get(next) : null;
      });
    }
    return get(0).then(function () { return new Blob(parts, { type: type || "application/octet-stream" }); });
  }
  var blobs = {};
  /** where an <img> / <video> gets a file: the PC itself on the Wi-Fi, a Blob fetched through the relay when away */
  function mediaUrl(name, onPct) {
    if (S.via !== "relay") return Promise.resolve(BG.media(S.base, name, S.key));
    if (tunnel()) return Promise.resolve(BG.media(S.relay.url, name, S.key));
    if (blobs[name]) return Promise.resolve(blobs[name]);
    return relayFile("/outputs/" + encodeURIComponent(name), onPct).then(function (b) { blobs[name] = URL.createObjectURL(b); return blobs[name]; });
  }
  function hello(base, ms) {
    if (!base) return Promise.resolve(null);
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    if (ctl) setTimeout(function () { ctl.abort(); }, ms || 2500);
    return fetch(base + "/api/remote/hello", { signal: ctl ? ctl.signal : undefined }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.app === "bitGen Studio" ? j : null; }, function () { return null; });
  }
  function lanFetch(path, opts, base) {
    var o = opts || {};
    var h = Object.assign({}, o.headers || {});
    if (S.key) h["X-Bitgen-Key"] = S.key;
    var init = { method: o.method || "GET", headers: h };
    if (o.json !== undefined) { h["Content-Type"] = "application/json"; init.body = JSON.stringify(o.json); }
    else if (o.body) init.body = o.body;
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    if (ctl) { init.signal = ctl.signal; setTimeout(function () { ctl.abort(); }, o.timeout || 30000); }
    return fetch((base || S.base) + path, init).then(function (r) {
      if (S.key && !base) onLan();
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && j && j.unpaired) { unpaired(); }
        if (!r.ok) { var e = new Error((j && j.error) || ("HTTP " + r.status)); e.status = r.status; throw e; }
        return j;
      });
    }, function (e) {
      var x = new Error(e && e.name === "AbortError" ? "your PC did not answer in time" : base ? "cannot reach your PC through " + base + " - is bitGen Studio running?" : "cannot reach your PC at " + S.base + " - is it on, with bitGen Studio running, and the phone on the same Wi-Fi?");
      x.net = true; throw x;
    });
  }
  function conn(text, cls) { var c = $("conn"); c.textContent = text; c.className = "conn " + (cls || ""); }
  function msg(id, text, cls) { var m = $(id); if (m) { m.textContent = text || ""; m.className = "msg " + (cls || ""); } }
  function unpaired() {
    S.key = ""; kset("key", "");
    conn("○ not paired", "bad"); show("connect");
    msg("pairMsg", "Your PC no longer knows this phone (it was disconnected there, or paired with another phone). Create a new link on the PC and scan it.", "bad");
    if (P.LanInfo) setTimeout(findAndConnect, 500);                         // 2.914.1: on the Wi-Fi it asks again by itself
  }

  /* ---------- views */
  /** compact: one view. wide: Create on the left + the right-hand view (Queue / Gallery / Settings) */
  function show(v) {
    if (!S.key && v !== "connect" && v !== "settings") v = "connect";
    if (S.wide && v === "create") v = S.right || "queue";
    if (v === "queue" || v === "gallery" || v === "settings" || v === "talk" || v === "sam" || v === "map") S.right = v;
    S.view = v;
    var both = S.wide && v !== "connect";
    ["connect", "create", "queue", "gallery", "settings", "talk", "sam", "map"].forEach(function (n) { $("v-" + n).hidden = !(n === v || (both && n === "create")); });
    [].forEach.call(document.querySelectorAll("#tabs button"), function (b) { b.classList.toggle("on", b.dataset.v === v); });
    if (v === "queue") loadJobs();
    if (v === "gallery") loadGallery();
    if (v === "sam" && window.BGSam) BGSam.open();                           // 3.389.0 🗂
    if (window.BGNav) BGNav.shown(v === "map");                              // 3.400.0 🗺 the map + its GPS while shown
    if (v === "settings") { $("baseIn").value = S.base; aboutPc(); var mb = myBuild(); $("aboutApp").textContent = "This app: bitGen " + (mb.version || "") + (mb.id && mb.id !== "dev" ? " (build " + mb.id + ")" : " (built by hand)"); }
    if (v === "create" || both) estimate(true);
  }
  function visible(n) { return !$("v-" + n).hidden; }
  /* the Fold: folding / unfolding (or resizing a pop-up window) switches compact <-> wide where the user is */
  var mqWide = window.matchMedia ? window.matchMedia("(min-width: 700px)") : null;
  function layout() {
    var w = !!(mqWide && mqWide.matches);
    if (w === S.wide && document.body.classList.contains("wide") === w) return;
    S.wide = w; document.body.classList.toggle("wide", w);
    if (S.view) show(S.view === "create" && !w ? "create" : S.view);
  }
  if (mqWide) { if (mqWide.addEventListener) mqWide.addEventListener("change", layout); else if (mqWide.addListener) mqWide.addListener(layout); }
  window.addEventListener("resize", layout);
  /* ⛶ full screen: Capacitor 8's SystemBars hides the status + navigation bars (swipe from an edge shows them a moment) */
  function fullscreen(on) {
    $("fsBtn").classList.toggle("on", !!on);
    var sb = P.SystemBars;
    if (sb) return (on ? sb.hide({}) : sb.show({})).catch(function () { /* an old Capacitor */ });
    try { if (on && document.documentElement.requestFullscreen && !document.fullscreenElement) return document.documentElement.requestFullscreen().catch(function () {}); if (!on && document.fullscreenElement) return document.exitFullscreen(); } catch (e) { /* fine */ }
    return Promise.resolve();
  }
  /* 2.924.0: the phone's status / navigation bar icons match the app's colours - dark icons on a light studio theme built in
     (www/lib/theme.js, lib/apkTheme.js), light ones on the dark look */
  function barStyle() {
    var sb = P.SystemBars, t = window.BG_THEME;
    if (sb && sb.setStyle) sb.setStyle({ style: t && t.scheme === "light" ? "LIGHT" : "DARK" }).catch(function () { /* an old Capacitor */ });
  }
  barStyle();
  $("fsBtn").onclick = function () { var on = !$("fsBtn").classList.contains("on"); fullscreen(on); kset("fullscreen", on ? "1" : ""); };
  [].forEach.call(document.querySelectorAll("#tabs button"), function (b) { b.onclick = function () { show(b.dataset.v); }; });

  /* ---------- connect */
  function readQr(file) {
    return new Promise(function (ok, no) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, k = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        var g = c.getContext("2d"); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var d = g.getImageData(0, 0, c.width, c.height);
        var r = window.jsQR ? window.jsQR(d.data, c.width, c.height, { inversionAttempts: "attemptBoth" }) : null;
        if (r && r.data) ok(r.data); else no(new Error("no QR code found in that photo - hold the phone closer, the whole QR in the picture"));
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error("the photo could not be read")); };
      img.src = url;
    });
  }
  $("qrFile").onchange = function (e) {
    var f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    msg("pairMsg", "Reading the QR…");
    readQr(f).then(function (text) { $("linkIn").value = text; pair(); }, function (err) { msg("pairMsg", err.message, "bad"); });
  };
  function pair() {
    var l = BG.parseLink($("linkIn").value);
    if (!l) { msg("pairMsg", "That is not a bitGen pairing link - it looks like http://192.168.1.20:8311/remote?t=…", "bad"); return; }
    var dev = ($("devName").value || "").trim() || "bitGen app";
    msg("pairMsg", "Connecting to " + l.base + "…");
    S.base = l.base; S.key = "";
    lanFetch("/api/remote/pair", { method: "POST", json: { code: l.code, device: dev + " (bitGen app)" } }).then(function (j) {
      return hello(S.base, 2500).then(function (h) { return paired(j, S.base, dev, h && h.name, "pairMsg"); });
    }).then(function () { $("linkIn").value = ""; }).catch(function (e) { msg("pairMsg", e.message, "bad"); });
  }
  $("pairBtn").onclick = pair;
  /** connected (a QR / link, or 📶 on the Wi-Fi): the key, the relay for 6 hours away, the PC's name - kept on the phone */
  function paired(j, base, dev, name, msgId) {
    S.base = base; S.key = j.token; S.device = dev; S.pcName = name || ""; S.lanAt = Date.now(); S.via = "lan";
    if (j.relay !== undefined) S.relay = j.relay || null;
    return Promise.all([kset("base", S.base), kset("key", S.key), kset("device", dev), kset("pcName", S.pcName), kset("lanAt", String(S.lanAt)),
      kset("relay", S.relay ? JSON.stringify(S.relay) : "")]).then(function () {
      msg(msgId, "Connected to bitGen Studio " + (j.version || "") + (S.pcName ? " on " + S.pcName : "") + " - project " + (j.project || ""), "ok");
      return start();
    });
  }
  function saveRelay(r) { var t = r ? JSON.stringify(r) : ""; if (t !== (S.relay ? JSON.stringify(S.relay) : "")) { S.relay = r || null; kset("relay", t); } }

  /* ---------- 📶 Find my PC on Wi-Fi (2.913.0): no QR, no link. Tim: "if my phone is on the same wifi connection as the
     desktop ... connect automaticlly when i start the app" */
  function lanInfo() { return P.LanInfo && P.LanInfo.get ? P.LanInfo.get().catch(function () { return null; }) : Promise.resolve(null); }
  function portOf(b) { var m = /:(\d+)$/.exec(String(b || "")); return m ? +m[1] : 8311; }
  function ipOf(b) { var m = /^https?:\/\/(\d+\.\d+\.\d+\.\d+)(:|$)/.exec(String(b || "")); return m ? m[1] : ""; }
  /** bitGen Studio on this Wi-Fi (`name` given: that PC only) -> {base, hello} */
  function findPc(name) {
    var port = portOf(S.base), known = ipOf(S.base);
    return lanInfo().then(function (li) {
      var hosts = known ? [known] : [];
      if (li && li.wifi && li.ip) hosts = hosts.concat(BGNet.hostsOf(li.ip, li.prefix).filter(function (h) { return h !== known; }));
      if (!hosts.length) throw new Error(li && !li.wifi ? "This phone is not on a Wi-Fi network - connect it to the same Wi-Fi as your PC." : "The app could not see this phone's Wi-Fi address - use the QR or the link below.");
      return BGNet.scan(hosts, function (h) {
        return hello("http://" + h + ":" + port, 1500).then(function (j) { return j && j.lanpair && (!name || j.name === name) ? j : null; });
      }, 32);
    }).then(function (f) {
      if (!f) throw new Error("bitGen Studio was not found on this Wi-Fi. On the PC: Settings ▸ General ▸ Remote access ticked (then restart bitGen Studio), and Windows allows it through the firewall on private networks.");
      return { base: "http://" + f.host + ":" + port, hello: f.hello };
    });
  }
  var finding = false;
  function findAndConnect() {
    if (finding) return Promise.resolve();
    finding = true; $("findBtn").disabled = true;
    msg("findMsg", "Looking for bitGen Studio on this Wi-Fi…");
    var dev = ($("devName").value || "").trim() || "Android phone";
    return findPc("").then(function (f) {
      S.base = f.base; S.key = "";
      msg("findMsg", "Found bitGen Studio on " + (f.hello.name || hostOf(f.base)) + " - press Allow on the PC (or 📱 Connect the phone there).");
      return lanFetch("/api/remote/lanpair", { method: "POST", json: { device: dev + " (bitGen app)" }, timeout: 15000 }).then(function wait(j) {
        if (j.state === "allowed") return paired(j, f.base, dev, f.hello.name, "findMsg");
        if (j.state !== "pending") throw new Error(j.error || "bitGen Studio said no");
        return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return lanFetch("/api/remote/lanpair/" + j.rid, { timeout: 15000 }); }).then(wait);
      });
    }).catch(function (e) { msg("findMsg", e.message + (P.LanInfo ? " - trying again by itself…" : ""), "bad"); }).then(function () {
      finding = false; $("findBtn").disabled = false;
      // 2.914.1 (Tim: "app should connect to bitgen-studio automatically when wifi is the same"): not connected yet = look
      // again every 15 s while the app is open (the PC's 📱 Connect the phone lets it in, or its bar says Allow)
      clearTimeout(findT);
      if (P.LanInfo && !S.key) findT = setTimeout(function () { if (!S.key && !document.hidden) findAndConnect(); }, 15000);
    });
  }
  var findT = null;
  $("findBtn").onclick = findAndConnect;
  /** before talking to the paired PC: there at its address -> the Wi-Fi; else found again on this Wi-Fi (a new address) ->
   *  kept; else away -> ☁ the relay (6 hours) */
  function reach() {
    return hello(S.base, 2500).then(function (h) {
      if (h) { onLan(); S.via = "lan"; return "lan"; }
      return lanInfo().then(function (li) {
        if (!(li && li.wifi)) return null;
        return findPc(S.pcName).then(function (f) { S.base = f.base; kset("base", S.base); onLan(); S.via = "lan"; return "lan"; }, function () { return null; });
      }).then(function (r) {
        if (r) return r;
        if (canRelay()) { goRelay(); return "relay"; }
        return "";
      });
    });
  }

  /* ---------- create */
  function styles() { var i = S.info || {}; return (S.kind === "video" ? i.video_styles : S.kind === "music" ? i.music_styles : i.image_styles) || []; }
  function fillStyles() {
    var sel = $("styleSel"), keep = sel.value || ((S.info || {}).ui || {})[S.kind === "video" ? "vstyle" : S.kind === "music" ? "music" : "style"] || "";
    var l = styles();
    sel.innerHTML = l.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + "</option>"; }).join("") || '<option value="">(no styles on the PC)</option>';
    if (l.some(function (s) { return s.id === keep; })) sel.value = keep;
    kget("style." + S.kind).then(function (v) { if (v && l.some(function (s) { return s.id === v; })) sel.value = v; musicFill(); estimate(true); });
    musicFill();
  }
  /** 🎵 a music style's own sound words and length fill the fields - unless you changed them */
  var muFilled = { caption: "", secs: $("muSecs").defaultValue || "" };   // the page's own 60 counts as not yours
  function musicFill() {
    if (S.kind !== "music") return;
    var st = styles().find(function (x) { return x.id === $("styleSel").value; }) || {};
    var c = $("muCaption"), d = $("muSecs");
    if (!c.value.trim() || c.value === muFilled.caption) { c.value = st.caption || ""; muFilled.caption = c.value; }
    if (!d.value || d.value === muFilled.secs) { if (st.seconds) d.value = String(st.seconds); muFilled.secs = d.value; }
    if (st.max_seconds) d.max = String(st.max_seconds);
  }
  /** ✨ Write the song (2.911.0): the prompt box holds the idea; the PC's LLM writes the title, the sound and the lyrics
   *  (POST /api/app/song - lib/songwriter.js, as the studio's prompt chat does for "make a song about ...") */
  $("writeSong").onclick = function () {
    var idea = $("prompt").value.trim(), st = styles().find(function (x) { return x.id === $("styleSel").value; }) || {};
    if (!idea) { msg("goMsg", "Type what the song is about first (a few words), then ✨.", "bad"); return; }
    var b = $("writeSong"); b.disabled = true; b.textContent = "✨ Writing…";
    msg("goMsg", "Your PC's LLM is writing the song (the first time it may have to start the LLM)…");
    api("/api/app/song", { method: "POST", json: { idea: idea, style_id: st.id || "" }, timeout: 300000 }).then(function (j) {
      $("prompt").value = j.lyrics || ""; $("muTitle").value = j.title || "";
      if (j.style) $("muCaption").value = j.style;
      msg("goMsg", "✨ \"" + (j.title || "the song") + "\" written - change anything you like, then Make the song.", "ok");
    }).catch(function (e) { msg("goMsg", e.message, "bad"); }).then(function () { b.disabled = false; b.textContent = "✨ Write the song"; });
  };
  function paintKind() {
    [].forEach.call(document.querySelectorAll(".vonly"), function (x) { x.hidden = S.kind !== "video"; });
    [].forEach.call(document.querySelectorAll(".viOnly"), function (x) { x.hidden = S.kind === "music"; });
    [].forEach.call(document.querySelectorAll(".monly"), function (x) { x.hidden = S.kind !== "music"; });
    $("prompt").placeholder = S.kind === "music" ? "The lyrics - [verse] … [chorus] … (or a few words for an instrumental)"
      : S.kind === "image" ? "The picture - who, what, where, the light, the style…" : "What happens - who, where, how the camera moves…";
    $("goBtn").textContent = S.kind === "music" ? "Make the song" : "Generate";
  }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  [].forEach.call(document.querySelectorAll("#kindSeg button"), function (b) {
    b.onclick = function () {
      S.kind = b.dataset.kind; kset("kind", S.kind);
      [].forEach.call(document.querySelectorAll("#kindSeg button"), function (x) { x.classList.toggle("on", x === b); });
      paintKind(); fillStyles(); paintWh(); estimate(true);
    };
  });
  $("styleSel").onchange = function () { kset("style." + S.kind, $("styleSel").value); musicFill(); estimate(true); };
  function wh() {
    if (S.kind === "image") { var e = { 480: 768, 540: 1024, 720: 1280, 1080: 1536 }[$("resSel").value] || 1024; return BG.imgSizeFor(e, $("arSel").value); }
    return BG.sizeFor($("resSel").value, $("arSel").value);
  }
  function paintWh() {
    var s = wh();
    $("whLine").textContent = "→ " + s.width + " × " + s.height + (S.kind === "image" && !$("ovrOn").checked ? " (with Override style on - off, the style's own size)" : "");
  }
  $("muSecs").addEventListener("change", function () { estimate(); });
  ["resSel", "arSel", "seconds", "steps", "cfg", "ovrOn"].forEach(function (id) { $(id).addEventListener("change", function () { paintWh(); estimate(); kset("f." + id, id === "ovrOn" ? ($("ovrOn").checked ? "1" : "") : $(id).value); }); });
  /* ---------- references (2.916.0). Tim: "in the android app add a button for reference images and video and audio, user can
     select from phone gallery, camera or the pc it is connected to using the host bitgen". S.pics = [{kind: image | video |
     audio, file (from the phone) | pc: {name, where} (on the PC), url, name}] - pictures 9, videos 3, sounds 3 */
  var MAXREF = { image: 9, video: 3, audio: 3 }, RX = { image: /^image\//, video: /^video\//, audio: /^audio\// };
  function refs(kind) { return S.pics.filter(function (p) { return (p.kind || "image") === kind; }); }
  function addPics(files, kind0) {
    var kind = kind0 || "image";
    [].slice.call(files || []).forEach(function (f) {
      if (refs(kind).length < MAXREF[kind] && RX[kind].test(f.type || "")) S.pics.push({ kind: kind, file: f, url: URL.createObjectURL(f), name: f.name || kind });
    });
    paintPics();
  }
  function addPc(kind, it) {
    if (refs(kind).length >= MAXREF[kind]) { alert("That is the most " + kind + " references (" + MAXREF[kind] + ")."); return; }
    S.pics.push({ kind: kind, pc: { name: it.name, where: it.where }, url: pcUrl(kind, it), name: it.name });
    paintPics();
  }
  /** a PC file for an <img> / <video> (nothing to show through the relay - it would fetch the whole file) */
  function pcUrl(kind, it) {
    if (S.via === "relay" && !tunnel()) return "";
    var b = S.via === "relay" ? S.relay.url : S.base;
    if (it.where === "output") return BG.media(b, it.name, S.key);
    return b + "/passets/" + (kind === "image" ? "images" : kind === "video" ? "video" : "sound") + "/" + encodeURIComponent(it.name) + "?bgk=" + encodeURIComponent(S.key);
  }
  function paintPics() {
    var box = $("pics"); box.innerHTML = "";
    var n = { image: 0, video: 0, audio: 0 };
    S.pics.forEach(function (p, i) {
      var k = p.kind || "image", d = document.createElement("div"); d.className = "p"; n[k]++;
      var face = k === "image" ? (p.url ? '<img alt="">' : '<div class="au">🖼</div>') : k === "video" ? (p.url ? '<video muted playsinline preload="metadata"></video>' : '<div class="au">🎬</div>') : '<div class="au">🎵</div>';
      d.innerHTML = face + "<b>" + (k === "image" ? "" : k === "video" ? "V" : "A") + n[k] + "</b><i>" + esc((p.pc ? "💻 " : "") + p.name) + '</i><button type="button" aria-label="Remove">✕</button>';
      var m = d.querySelector("img, video"); if (m) m.src = p.url + (k === "video" && p.file ? "#t=0.1" : "");
      d.querySelector("button").onclick = function () { if (p.file) URL.revokeObjectURL(p.url); S.pics.splice(i, 1); paintPics(); };
      box.appendChild(d);
    });
  }
  var INPUT = { image: ["picCam", "picLib"], video: ["vidCam", "vidLib"], audio: ["audCam", "audLib"] };
  Object.keys(INPUT).forEach(function (k) { INPUT[k].forEach(function (id) { $(id).onchange = function (e) { addPics(e.target.files, k); e.target.value = ""; }; }); });
  var addKind = "image";
  [].forEach.call(document.querySelectorAll("[data-add]"), function (b) {
    b.onclick = function () {
      addKind = b.dataset.add;
      $("srcTitle").textContent = { image: "Add a picture", video: "Add a video", audio: "Add a sound" }[addKind];
      $("srcCam").textContent = addKind === "audio" ? "🎙 Record" : addKind === "video" ? "📹 Camera" : "📷 Camera";
      $("srcLib").textContent = addKind === "audio" ? "🎵 Phone files" : "🖼 Phone gallery";
      $("srcSheet").hidden = false;
    };
  });
  $("srcCancel").onclick = function () { $("srcSheet").hidden = true; };
  $("srcSheet").onclick = function (e) { if (e.target === $("srcSheet")) $("srcSheet").hidden = true; };
  $("srcCam").onclick = function () { $("srcSheet").hidden = true; $(INPUT[addKind][0]).click(); };
  $("srcLib").onclick = function () { $("srcSheet").hidden = true; $(INPUT[addKind][1]).click(); };
  $("srcPc").onclick = function () { $("srcSheet").hidden = true; pcPick(addKind); };
  /** 💻 the PC's files of a kind: the project's assets + the Gallery (GET /api/app/files) - tap one to add it */
  var pcKind = "image", pcFiles = [], pcWhere = "";
  function pcPick(kind) {
    pcKind = kind; $("pcPick").hidden = false;
    $("pcTitle").textContent = { image: "🖼 Pictures", video: "🎬 Videos", audio: "🎵 Sounds" }[kind] + " on " + (S.pcName || "your PC");
    $("pcList").innerHTML = '<p class="hint">Loading…</p>';
    api("/api/app/files?kind=" + (kind === "image" ? "images" : kind)).then(function (j) { pcFiles = j.files || []; paintPc(); },
      function (e) { $("pcList").innerHTML = '<p class="msg bad">' + esc(e.message) + "</p>"; });
  }
  function paintPc() {
    var l = pcFiles.filter(function (f) { return !pcWhere || f.where === pcWhere; }).slice(0, 120);
    if (!l.length) { $("pcList").innerHTML = '<p class="hint">Nothing here on the PC yet.</p>'; return; }
    $("pcList").innerHTML = l.map(function (f, i) {
      var u = pcUrl(pcKind, f), face = pcKind === "image" && u ? '<img loading="lazy" alt="" src="' + esc(u) + '">' : pcKind === "video" && u ? '<video muted preload="metadata" src="' + esc(u) + '#t=0.1"></video>' : pcKind === "audio" ? "🎵" : pcKind === "video" ? "🎬" : "🖼";
      return '<div class="f1" data-i="' + i + '">' + face + "<span>" + esc(f.name) + "</span></div>";
    }).join("");
    [].forEach.call($("pcList").querySelectorAll(".f1"), function (d) { d.onclick = function () { addPc(pcKind, l[+d.dataset.i]); $("pcPick").hidden = true; }; });
  }
  [].forEach.call(document.querySelectorAll("#pcWhere button"), function (b) {
    b.onclick = function () { pcWhere = b.dataset.w; [].forEach.call(document.querySelectorAll("#pcWhere button"), function (x) { x.classList.toggle("on", x === b); }); paintPc(); };
  });
  $("pcClose").onclick = function () { $("pcPick").hidden = true; };
  /** a video / sound reference for the render: from the phone = sent to the project first (POST /api/remote/upload), from
   *  the PC = its name (the PC copies a Gallery one into its assets) */
  function refNames(kind) {
    return Promise.all(refs(kind).map(function (p) {
      if (p.pc) return Promise.resolve(p.pc);
      var fd = new FormData(); fd.append("file", p.file, p.file.name || (kind === "video" ? "phone.mp4" : "phone.m4a"));
      return api("/api/remote/upload", { method: "POST", body: fd, timeout: 600000 }).then(function (j) { return j.name; });
    }));
  }

  var estT = 0;
  function estimate(now) {
    clearTimeout(estT);
    estT = setTimeout(function () {
      if (!S.key || !visible("create")) return;
      var s = wh(), st = styles().find(function (x) { return x.id === $("styleSel").value; }) || {};
      var ov = $("ovrOn").checked;
      var body = S.kind === "music"
        ? { kind: "music", style: st.id || "", name: st.name || "", seconds: +$("muSecs").value || 0 }
        : S.kind === "video"
        ? { kind: "video", style: st.id || "", name: st.name || "", width: s.width, height: s.height, seconds: +$("seconds").value || 5, steps: +$("steps").value || 0, cfg: +$("cfg").value }
        : { kind: "image", style: st.id || "", name: st.name || "", width: ov ? s.width : 0, height: ov ? s.height : 0, frames: 1, steps: ov ? +$("steps").value || 0 : 0, cfg: ov ? +$("cfg").value : null };
      var k = JSON.stringify(body);
      if (k === S.estKey && !now) return;
      S.estKey = k;
      api("/api/timeestimate", { method: "POST", json: body }).then(function (j) {
        $("est").textContent = j.text || ""; $("est").title = j.title || "";
        if (!j.estimate) S.estKey = "";                 /* "no time yet": ask again next time - a render may have just landed */
      }, function () { $("est").textContent = ""; S.estKey = ""; });
    }, now ? 0 : 400);
  }
  function comfyReady(say) {
    return api("/api/comfy/status").then(function (st) {
      if (st.backend && st.backend !== "comfy") return true;
      if (st.reachable) return true;
      say("Starting ComfyUI on your PC…");
      return api("/api/comfy/ensure", { method: "POST", json: { force: true } }).then(function () {
        var t0 = Date.now();
        return new Promise(function (ok, no) {
          (function poll() {
            api("/api/comfy/status").then(function (s2) {
              if (s2.reachable) return ok(true);
              if (Date.now() - t0 > 300000) return no(new Error("ComfyUI did not come up on your PC within 5 minutes - look at the PC"));
              say("Starting ComfyUI on your PC… " + Math.round((Date.now() - t0) / 1000) + " s");
              setTimeout(poll, 2500);
            }, function () { setTimeout(poll, 2500); });
          })();
        });
      });
    });
  }
  function uploadPic(p) {
    var fd = new FormData(); fd.append("file", p.file, p.file.name || "phone.jpg");
    return api("/api/passets", { method: "POST", body: fd, timeout: 120000 }).then(function (j) { return j.name; });
  }
  $("goBtn").onclick = function () {
    var prompt = $("prompt").value.trim(), st = styles().find(function (x) { return x.id === $("styleSel").value; });
    if (!prompt) { msg("goMsg", S.kind === "music" ? "Write the lyrics first (a few words make an instrumental)." : "Write what you want first.", "bad"); return; }
    if (!st) { msg("goMsg", "Pick a style - your PC has none of this kind yet.", "bad"); return; }
    var btn = $("goBtn"); btn.disabled = true;
    var say = function (t, c) { msg("goMsg", t, c); };
    var s = wh(), ov = $("ovrOn").checked;
    comfyReady(say).then(function () {
      say("Sending it to your PC…");
      if (S.kind === "music") {
        var mb = { prompt: prompt, style_id: st.id, batch: 1, format: $("muFormat").value || "mp3" };
        var cap = $("muCaption").value.trim(); if (cap) mb.caption = cap;
        var secs = parseFloat($("muSecs").value); if (secs > 0) mb.max_duration = secs;
        var ttl = $("muTitle").value.trim(); if (ttl) mb.title = ttl;
        return api("/api/genmusic", { method: "POST", json: mb, timeout: 60000 });
      }
      if (S.kind === "video") {
        var fd = new FormData();
        fd.append("prompt", prompt); fd.append("style_id", st.id);
        fd.append("width", s.width); fd.append("height", s.height); fd.append("seconds", $("seconds").value || "5");
        fd.append("steps", $("steps").value || "0"); fd.append("cfg", $("cfg").value || "1"); fd.append("seed", $("seed").value || "-1");
        fd.append("override", ov ? "1" : "0");
        refs("image").forEach(function (p) { if (p.file) fd.append("pictures", p.file, p.file.name || "phone.jpg"); });
        fd.append("pc_pictures", JSON.stringify(refs("image").filter(function (p) { return p.pc; }).map(function (p) { return p.pc; })));
        return Promise.all([refNames("video"), refNames("audio")]).then(function (av) {
          if (av[0].length || av[1].length) say("Sending it to your PC (with " + av[0].length + " video and " + av[1].length + " sound references)…");
          fd.append("ref_videos", JSON.stringify(av[0])); fd.append("ref_audios", JSON.stringify(av[1]));
          return api("/api/app/video", { method: "POST", body: fd, timeout: 180000 });
        });
      }
      var body = { prompt: prompt, style_id: st.id, batch: 1 };
      if (ov) { body.width = s.width; body.height = s.height; body.steps = +$("steps").value || undefined; body.cfg = +$("cfg").value; body.seed = +$("seed").value; }
      var want = st.slots > 0 || st.refs_optional;
      var ims = refs("image").slice(0, Math.max(1, st.slots || 3));
      return (want && ims.length ? Promise.all(ims.map(function (p) { return p.pc ? api("/api/app/refs", { method: "POST", json: { kind: "images", items: [p.pc] } }).then(function (j) { return (j.names || [])[0]; }) : uploadPic(p); })) : Promise.resolve([])).then(function (names) {
        names = names.filter(Boolean);
        if (st.slots > 0 && !st.refs_optional && !names.length) throw new Error("this style edits a picture - add one first (📷 / 🖼)");
        if (names.length) body.images = names;
        return api("/api/genimage", { method: "POST", json: body, timeout: 60000 });
      });
    }).then(function (j) {
      say("On its way - " + (j.id ? "job " + j.id : "queued") + ". It opens here when it is done.", "ok");
      if (j.id) watchJob(j.id);                                             // 2.915.0: the result opens by itself
      if (!S.wide) setTimeout(function () { show("queue"); }, 900);
    }).catch(function (e) { say(e.message, "bad"); }).then(function () { btn.disabled = false; });
  };

  /* ---------- queue */
  var jobsT = 0;
  function loadJobs() {
    clearTimeout(jobsT);
    if (!visible("queue") || !S.key) return;
    api("/api/jobs?all=1").then(function (d) {
      var l = BG.jobsOf(d).slice().sort(function (a, b) { return (b.created || 0) - (a.created || 0); }).slice(0, 30);
      var box = $("jobs");
      if (!l.length) { box.innerHTML = '<p class="hint">Nothing yet - make something on the Create tab.</p>'; }
      else box.innerHTML = l.map(function (j) {
        var w = BG.statusWords(j), pr = j.progress || {}, name = BG.outName(j);
        return '<div class="job' + (S.jobsOpen[j.id] ? " open" : "") + '" data-id="' + j.id + '"><div class="t"><b>' + esc(w.what) + '</b><span class="s ' + esc(w.status) + '">' + esc(w.status) + esc(w.more) + "</span></div>"
          + '<div class="pr">' + esc(((j.params || {}).prompt || "").replace(/\s+/g, " ").slice(0, 140)) + "</div>"
          + (j.status === "running" ? '<div class="bar"><i style="width:' + (pr.pct || 3) + '%"></i></div>' : "")
          + '<div class="row">' + (j.status === "running" || j.status === "queued" ? '<button class="btn small" data-cancel="' + j.id + '">■ Cancel</button>' : "")
          + (j.status === "done" && name ? '<button class="btn small" data-open="' + esc(name) + '">▶ Open</button>' : "")
          + '<button class="btn small" data-log="' + j.id + '">Log</button></div><div class="log"></div></div>';
      }).join("");
      [].forEach.call(box.querySelectorAll("[data-cancel]"), function (b) { b.onclick = function () { api("/api/jobs/" + b.dataset.cancel + "/cancel", { method: "POST", json: {} }).then(loadJobs, function (e) { alert(e.message); }); }; });
      [].forEach.call(box.querySelectorAll("[data-open]"), function (b) { b.onclick = function () { view(b.dataset.open); }; });
      [].forEach.call(box.querySelectorAll("[data-log]"), function (b) { b.onclick = function () { S.jobsOpen[b.dataset.log] = !S.jobsOpen[b.dataset.log]; loadJobs(); }; });
      Object.keys(S.jobsOpen).forEach(function (id) {
        if (!S.jobsOpen[id]) return;
        var el = box.querySelector('.job[data-id="' + id + '"] .log'); if (!el) return;
        api("/api/jobs/" + id + "?log=0").then(function (jd) { el.textContent = (jd.log || []).slice(-40).join("\n"); el.scrollTop = el.scrollHeight; }, function () { /* next time */ });
      });
      connOk();
    }).catch(function (e) { $("jobs").innerHTML = '<p class="msg bad">' + esc(e.message) + "</p>"; conn("● can't reach the PC", "bad"); })
      .then(function () { jobsT = setTimeout(loadJobs, 3000); });
  }
  function hostOf(b) { return String(b || "").replace(/^https?:\/\//, ""); }

  /* ---------- gallery + viewer */
  [].forEach.call(document.querySelectorAll("#galSeg button"), function (b) {
    b.onclick = function () { S.gal = b.dataset.g; [].forEach.call(document.querySelectorAll("#galSeg button"), function (x) { x.classList.toggle("on", x === b); }); loadGallery(); };
  });
  function loadGallery() {
    if (!S.key) return;
    var box = $("gal");
    api("/api/outputs" + (S.gal === "images" ? "?kind=images" : S.gal === "audio" ? "?kind=audio" : "")).then(function (l) {
      l = (Array.isArray(l) ? l : []).slice(0, 60);
      if (!l.length) { box.innerHTML = '<p class="hint">Nothing here yet.</p>'; return; }
      var away = S.via === "relay" && !tunnel();
      box.innerHTML = l.map(function (f) {
        var u = BG.media(S.via === "relay" && tunnel() ? S.relay.url : S.base, f.name, S.key);
        if (away && S.gal !== "audio") return '<div class="g" data-n="' + esc(f.name) + '"><div class="ph">' + (S.gal === "images" ? "🖼" : "🎬") + "</div><span>" + esc(f.name) + "</span></div>";
        if (S.gal === "audio") return '<div class="g au" data-n="' + esc(f.name) + '">🎵<span>' + esc(f.name) + (f.duration ? " · " + Math.round(f.duration) + " s" : "") + "</span></div>";
        return '<div class="g" data-n="' + esc(f.name) + '">' + (S.gal === "images" ? '<img loading="lazy" alt="" src="' + u + '">' : '<video preload="metadata" muted playsinline src="' + u + '#t=0.1"></video>')
          + "<span>" + esc(f.name) + "</span></div>";
      }).join("");
      var names = l.map(function (f) { return f.name; });
      [].forEach.call(box.querySelectorAll(".g"), function (g) { g.onclick = function () { view(g.dataset.n, names); }; });
      if (away && S.gal === "images") thumbs([].slice.call(box.querySelectorAll(".g")).slice(0, 12));
    }).catch(function (e) { box.innerHTML = '<p class="msg bad">' + esc(e.message) + "</p>"; });
  }
  /** ☁ away: the first pictures through the relay, one at a time (videos open when tapped) */
  function thumbs(list) {
    var g = list.shift(); if (!g || S.via !== "relay") return;
    mediaUrl(g.dataset.n).then(function (u) { var ph = g.querySelector(".ph"); if (ph) ph.outerHTML = '<img alt="" src="' + u + '">'; }, function () { /* stays a placeholder */ })
      .then(function () { thumbs(list); });
  }
  /* ---------- the viewer (2.915.0). Tim: "in app after it generates show the picture it generated, create a side swipe gallery
     for images, videos and audio (make random visualizations for audio), swipe up or down returns to the homepage" */
  var cur = "", vList = [], vIdx = 0, viz = null;
  /** open `name`; `list` = the names to swipe through (the Gallery's list, or the kind's list fetched after a render) */
  function view(name, list) {
    vList = Array.isArray(list) && list.indexOf(name) >= 0 ? list : [name];
    vIdx = vList.indexOf(name);
    $("viewer").hidden = false;
    paintView();
  }
  function paintView() {
    var name = vList[vIdx]; cur = name;
    var k = BG.kindOf(name);
    stopViz();
    $("vName").textContent = name;
    $("vPrev").hidden = vIdx <= 0; $("vNext").hidden = vIdx >= vList.length - 1;
    $("vPos").textContent = vList.length > 1 ? (vIdx + 1) + " / " + vList.length + " · swipe ‹ › · up / down = back" : "swipe up / down = back";
    $("vBody").innerHTML = S.via === "relay" && !tunnel() ? '<p class="msg" id="vWait">☁ Fetching it through the relay…</p>' : "";
    mediaUrl(name, function (pc) { var w = $("vWait"); if (w) w.textContent = "☁ Fetching it through the relay… " + pc + "%"; }).then(function (u) {
      if (cur !== name) return;
      if (k === "audio") return showSong(u, name);
      $("vBody").innerHTML = k === "video" ? '<video controls autoplay playsinline src="' + u + '"></video>' : '<img alt="" src="' + u + '">';
    }, function (e) { if (cur === name) $("vBody").innerHTML = '<p class="msg bad">' + esc(e.message) + "</p>"; });
  }
  function step(d) { var n = vIdx + d; if (n < 0 || n >= vList.length) return; vIdx = n; paintView(); }
  function closeView(home) { stopViz(); $("viewer").hidden = true; $("vBody").innerHTML = ""; if (home) show("create"); }
  $("vPrev").onclick = function () { step(-1); };
  $("vNext").onclick = function () { step(1); };
  (function () {                                                            // the swipes
    var x0 = 0, y0 = 0, t0 = 0, on = false;
    var el = $("viewer");
    el.addEventListener("touchstart", function (e) { if (e.touches.length !== 1 || e.target.closest(".vbar")) return; on = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
    el.addEventListener("touchend", function (e) {
      if (!on) return; on = false;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Date.now() - t0 > 900) return;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.3) step(dx < 0 ? 1 : -1);
      else if (Math.abs(dy) > 90 && Math.abs(dy) > Math.abs(dx) * 1.3) closeView(true);
    }, { passive: true });
    document.addEventListener("keydown", function (e) {
      if ($("viewer").hidden) return;
      if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1); else if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "Escape") closeView(e.key !== "Escape");
    });
  })();
  /** 🎵 a song: a random visualisation on a canvas (the music's own levels when the PC sends CORS - else drawn to a beat) */
  function stopViz() { if (viz) { viz.stop = true; try { if (viz.ctx) viz.ctx.close(); } catch (e) { /* closed */ } viz = null; } }
  function showSong(u, name) {
    $("vBody").innerHTML = '<canvas class="viz"></canvas><div class="aud"><audio controls autoplay playsinline></audio></div>';
    var cv = $("vBody").querySelector("canvas"), au = $("vBody").querySelector("audio");
    var styles = ["bars", "wave", "rings", "particles", "spiral"], v = viz = { stop: false, style: styles[Math.floor(Math.random() * styles.length)], hue: Math.floor(Math.random() * 360), an: null, ctx: null, parts: [] };
    var useCors = !/^blob:/.test(u);
    if (useCors) au.crossOrigin = "anonymous";
    au.onerror = function () { if (useCors) { useCors = false; au.removeAttribute("crossorigin"); au.src = u; au.play().catch(function () {}); } };   // no CORS: play it, draw to a beat
    au.onplay = function () {
      if (v.ctx || !useCors || !(window.AudioContext || window.webkitAudioContext)) return;
      try { v.ctx = new (window.AudioContext || window.webkitAudioContext)(); var src = v.ctx.createMediaElementSource(au); v.an = v.ctx.createAnalyser(); v.an.fftSize = 256; src.connect(v.an); v.an.connect(v.ctx.destination); } catch (e) { v.an = null; }
    };
    au.src = u;
    var g = cv.getContext("2d"), bins = new Uint8Array(128), t = 0;
    (function frame() {
      if (v.stop) return;
      var w = cv.width = cv.clientWidth * (window.devicePixelRatio || 1), h = cv.height = cv.clientHeight * (window.devicePixelRatio || 1);
      t += 1;
      if (v.an) v.an.getByteFrequencyData(bins);
      else for (var i = 0; i < bins.length; i++) bins[i] = au.paused ? bins[i] * 0.9 : 90 + 80 * Math.sin(t / 9 + i / 5) * Math.sin(t / 23 + i / 11) + Math.random() * 40;   // drawn to a beat
      g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, 0, w, h);
      var hue = (v.hue + t / 4) % 360, n = bins.length, i2;
      if (v.style === "bars") { var bw = w / n; for (i2 = 0; i2 < n; i2++) { var bh = bins[i2] / 255 * h * 0.8; g.fillStyle = "hsl(" + ((hue + i2 * 2) % 360) + ",80%,55%)"; g.fillRect(i2 * bw, h - bh, bw * 0.8, bh); } }
      else if (v.style === "wave") { g.strokeStyle = "hsl(" + hue + ",85%,60%)"; g.lineWidth = 3 * (window.devicePixelRatio || 1); g.beginPath(); for (i2 = 0; i2 < n; i2++) { var y = h / 2 + (bins[i2] - 128) / 128 * h * 0.35 * Math.sin(i2 / 3 + t / 10); i2 ? g.lineTo(i2 / (n - 1) * w, y) : g.moveTo(0, y); } g.stroke(); }
      else if (v.style === "rings") { for (i2 = 0; i2 < 8; i2++) { var r = (bins[i2 * 12] / 255) * Math.min(w, h) * 0.45 + i2 * 6; g.strokeStyle = "hsla(" + ((hue + i2 * 30) % 360) + ",85%,60%,0.8)"; g.lineWidth = 4; g.beginPath(); g.arc(w / 2, h / 2, Math.max(4, r), 0, Math.PI * 2); g.stroke(); } }
      else if (v.style === "particles") { var lvl = bins.slice(0, 16).reduce(function (a, b) { return a + b; }, 0) / 16 / 255; for (i2 = 0; i2 < lvl * 8; i2++) v.parts.push({ x: w / 2, y: h / 2, vx: (Math.random() - 0.5) * 14 * lvl, vy: (Math.random() - 0.5) * 14 * lvl, life: 60 }); v.parts = v.parts.filter(function (q) { q.x += q.vx; q.y += q.vy; q.life--; g.fillStyle = "hsla(" + hue + ",90%,60%," + q.life / 60 + ")"; g.fillRect(q.x, q.y, 4, 4); return q.life > 0; }).slice(-600); }
      else { for (i2 = 0; i2 < n; i2++) { var a = i2 / n * Math.PI * 6 + t / 30, rr = (i2 / n) * Math.min(w, h) * 0.45, s2 = 2 + bins[i2] / 40; g.fillStyle = "hsl(" + ((hue + i2 * 3) % 360) + ",85%,60%)"; g.fillRect(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr, s2, s2); } }
      requestAnimationFrame(frame);
    })();
  }
  /** after Generate (2.915.0): follow the job and open what it made, with that kind's Gallery to swipe through */
  function watchJob(id) {
    var until = Date.now() + 60 * 60000;
    (function poll() {
      if (Date.now() > until || !S.key) return;
      api("/api/jobs/" + id + "?log=0", { timeout: 15000 }).then(function (j) {
        if (j.status === "done") {
          var name = BG.outName(j); if (!name) return;
          var k = BG.kindOf(name);
          api("/api/outputs" + (k === "image" ? "?kind=images" : k === "audio" ? "?kind=audio" : "")).then(function (l) { return (Array.isArray(l) ? l : []).map(function (f) { return f.name; }); }, function () { return [name]; })
            .then(function (list) { if (list.indexOf(name) < 0) list.unshift(name); msg("goMsg", "✓ Done - " + name, "ok"); view(name, list.slice(0, 60)); });
          return;
        }
        if (/failed|error|cancel/.test(j.status || "")) { msg("goMsg", "✗ " + (j.error || j.status), "bad"); return; }
        setTimeout(poll, 3000);
      }, function () { setTimeout(poll, 6000); });
    })();
  }
  $("vClose").onclick = function () { closeView(false); };
  /** the file into the phone: Documents/bitGen (asked for the storage permission first), else the app's own folder;
   *  share = the app's cache (the share sheet saves it anywhere) -> the file's uri */
  function b64of(blob) {
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).replace(/^data:[^,]*,/, "")); }; r.onerror = function () { no(r.error); }; r.readAsDataURL(blob); });
  }
  function fetchTo(name, directory) {
    var url = BG.media(S.base, name, S.key), path = "bitGen/" + name;
    return P.Filesystem.mkdir({ directory: directory, path: "bitGen", recursive: true }).catch(function () { /* there */ })
      .then(function () { return P.Filesystem.getUri({ directory: directory, path: path }); })
      .then(function (u) {
        if (S.via === "relay" && tunnel()) url = BG.media(S.relay.url, name, S.key);                         // ☁ away: the tunnel
        else if (S.via === "relay") return relayFile("/outputs/" + encodeURIComponent(name)).then(b64of)       // ☁ away: through the relay
          .then(function (data) { return P.Filesystem.writeFile({ directory: directory, path: path, data: data, recursive: true }); }).then(function () { return u.uri; });
        return P.FileTransfer.downloadFile({ url: url, path: u.uri }).then(function () { return u.uri; });
      });
  }
  function saveLocal(name, forShare) {
    if (!(P.FileTransfer && P.Filesystem)) { return mediaUrl(name).then(function (u) { window.open(u, "_blank"); return ""; }); }
    if (forShare) return fetchTo(name, "CACHE");
    return (P.Filesystem.requestPermissions ? P.Filesystem.requestPermissions().catch(function () { return null; }) : Promise.resolve(null))
      .then(function () { return fetchTo(name, "DOCUMENTS"); })
      .catch(function () { return fetchTo(name, "EXTERNAL"); });
  }
  $("vSave").onclick = function () {
    var b = $("vSave"); b.disabled = true; b.textContent = "⬇ …";
    saveLocal(cur).then(function (uri) { b.textContent = uri ? "✓ Saved" : "⬇ Save"; if (uri) b.title = decodeURIComponent(String(uri).replace(/^file:\/\//, "")); setTimeout(function () { b.textContent = "⬇ Save"; }, 2500); },
      function (e) { alert("Not saved: " + (e && e.message || e)); b.textContent = "⬇ Save"; }).then(function () { b.disabled = false; });
  };
  $("vShare").onclick = function () {
    if (!P.Share) { alert("Sharing works in the app on the phone."); return; }
    saveLocal(cur, true).then(function (uri) { return P.Share.share({ title: cur, files: [uri] }); }).catch(function (e) { if (e && !/cancel/i.test(e.message || "")) alert(e.message || e); });
  };

  /* ---------- ⬆ Update (2.912.0): a newer build on the PC (GET /api/app/update) -> download it (the app's key) into the app's
     cache and open Android's installer (FileOpener) - you tap Install; Samsung's Auto Blocker must be off */
  function myBuild() { return window.BG_BUILD || { id: "dev", version: "" }; }
  var updInfo = null;
  function isNewer(pcId, appId) {
    var p = String(pcId || ""), a = String(appId || "");
    if (!/^\d{14}$/.test(p)) return false;
    if (!/^\d{14}$/.test(a)) return true;
    return p > a;
  }
  function checkUpdate(say) {
    if (!S.key) return Promise.resolve(null);
    return api("/api/app/update").then(function (u) {
      updInfo = u && u.available && isNewer(u.id, myBuild().id) ? u : null;
      if (updInfo && !say && updInfo.id === updLater) return updInfo;   // 2.925.0: "Later" holds for that build; a newer one shows again
      $("upd").hidden = !updInfo; document.body.classList.toggle("has-upd", !!updInfo);
      if (updInfo) $("updText").textContent = "⬆ A newer bitGen app is on your PC" + (updInfo.version ? " (" + updInfo.version + ")" : "") + " - " + Math.round(updInfo.size / 1048576) + " MB";
      if (say) msg("setMsg", updInfo ? "A newer build is on your PC - tap Update at the top." : (u && u.available ? "✓ This is the newest build on your PC." : "Your PC has no build of the app yet."), updInfo ? "" : "ok");
      return updInfo;
    }).catch(function (e) { if (say) msg("setMsg", e.message, "bad"); return null; });
  }
  function doUpdate() {
    if (!updInfo) return;
    if (S.via === "relay") { alert("Update at home on the Wi-Fi - the app is too big to fetch through the relay."); return; }
    var url = S.base + "/api/app/apk?bgk=" + encodeURIComponent(S.key);
    var b = $("updBtn"); b.disabled = true; b.textContent = "Downloading…";
    var done = function () { b.disabled = false; b.textContent = "Update"; };
    if (!(P.FileTransfer && P.Filesystem && P.FileOpener)) { window.open(url, "_blank"); done(); return; }
    P.Filesystem.getUri({ directory: "CACHE", path: "bitGen-update.apk" }).then(function (u) {
      return P.FileTransfer.downloadFile({ url: url, path: u.uri }).then(function () { return u.uri; });
    }).then(function (uri) {
      b.textContent = "Installing…";
      return P.FileOpener.open({ filePath: uri, contentType: "application/vnd.android.package-archive", openWithDefault: true });
    }).catch(function (e) {
      alert("The update could not be installed: " + ((e && e.message) || e) + "\n\nIf Android says installs are blocked: turn off Samsung Auto Blocker (Settings ▸ Security and privacy ▸ Auto Blocker) and allow bitGen to install unknown apps, then Update again.");
    }).then(done);
  }
  $("updBtn").onclick = doUpdate;
  var updLater = "";
  $("updLater").onclick = function () { updLater = updInfo ? updInfo.id : ""; $("upd").hidden = true; document.body.classList.remove("has-upd"); };
  /* 2.925.0 - Tim: "is there a way to make the phone app update from github? instead of contantly copying and pasting?" The PC
     now updates itself from GitHub and builds this app again (lib/autoUpdate.js); while the app stays open it looks for that
     new build every 30 minutes too (as well as on start and when you come back to it), so ⬆ Update turns up by itself. */
  setInterval(function () { if (!document.hidden && S.key && S.via !== "relay") checkUpdate(false); }, 30 * 60000);
  $("updCheck").onclick = function () { msg("setMsg", "Checking…"); checkUpdate(true); };

  /* ---------- 🎙 voice (2.914.0). Tim: "voice chat will be very useful especially if we can add keywords or phrases, like fix
     this photo or create a video or create a song about... or if i say find... it goes to websearch mode". The recording goes
     to the PC (POST /api/app/voice - its own speech to text, lib/appVoice.js decides what the words mean); making things is
     done here, with the Create screen's own Generate. */
  var rec = null, talkHist = [];
  /* 2.921.0 - Tim: "in the android app when user speaks check keywords, find , search, what is? etc. Let's have a chat, what's?
     will question the llm. add a web button so it searches the internet. act as a personal assistant or just have a chat as a
     friend . speak back to me": the PC decides what the words mean (lib/appVoice.js); the app sends 🌐 and the persona */
  var talkWeb = false, persona = "assistant";
  function setWeb(on, save) { talkWeb = !!on; $("talkWeb").setAttribute("aria-pressed", talkWeb ? "true" : "false"); if (save) kset("talkWeb", talkWeb ? "1" : "0"); }
  function setPersona(p, save) {
    persona = p === "friend" ? "friend" : "assistant";
    [].forEach.call(document.querySelectorAll("#personaSeg button"), function (b) { b.classList.toggle("on", b.dataset.p === persona); });
    if (save) kset("persona", persona);
  }
  $("talkWeb").onclick = function () { setWeb(!talkWeb, true); msg("talkMsg", talkWeb ? "🌐 It may search the internet for your questions." : "Answers from your PC's LLM (\"find …\" still searches)."); };
  [].forEach.call(document.querySelectorAll("#personaSeg button"), function (b) { b.onclick = function () { setPersona(b.dataset.p, true); }; });
  /** record until you stop talking (2.915.0: 1.2 s of quiet after speech ends it; nothing said in 8 s = done(null)), or a tap */
  function record(btn, label, done, busyLabel) {
    if (rec) { rec.stop(); return; }
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) { alert("This phone cannot record here."); done(null); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var chunks = [], mr = new MediaRecorder(stream), t = null, vad = null, spoke = false, quiet = 0, loud = 0, floor = 0, n = 0, started = Date.now();
      rec = mr; btn.classList.add("rec"); btn.textContent = busyLabel || "■ I'm done";
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () {
        clearTimeout(t); clearInterval(vad); stream.getTracks().forEach(function (x) { x.stop(); });
        try { if (ac) ac.close(); } catch (e) { /* closed */ }
        rec = null; btn.classList.remove("rec"); btn.textContent = label;
        done(spoke || mr.tapped || window.BG_TEST_HEARD ? new Blob(chunks, { type: mr.mimeType || "audio/webm" }) : null);
      };
      mr.start(250);
      t = setTimeout(function () { if (rec === mr) mr.stop(); }, 30000);                 // 30 s at most
      var ac = null;
      try {                                                                               // end of speech: the level, every 100 ms
        ac = new (window.AudioContext || window.webkitAudioContext)();
        var an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(stream).connect(an);
        var buf = new Uint8Array(an.fftSize);
        vad = setInterval(function () {
          an.getByteTimeDomainData(buf);
          var sum = 0; for (var i = 0; i < buf.length; i++) { var x = (buf[i] - 128) / 128; sum += x * x; }
          var rms = Math.sqrt(sum / buf.length); n++;
          if (n <= 4) { floor = Math.max(floor, rms); return; }                           // the room's own level first
          var th = Math.max(0.02, floor * 2.5);
          if (rms > th) { loud += 100; quiet = 0; if (loud >= 200) spoke = true; } else { quiet += 100; if (!spoke) loud = 0; }
          if (spoke && quiet >= 1200 && rec === mr) mr.stop();                            // they stopped talking
          if (!spoke && Date.now() - started > 8000 && rec === mr) mr.stop();             // nothing said
        }, 100);
      } catch (e) { vad = null; }
    }, function (e) { alert("The microphone: " + ((e && e.message) || e) + " - allow bitGen to use the microphone (Android asks the first time)."); done(null); });
  }
  function sendVoice(blob, mode) {
    var fd = new FormData();
    fd.append("audio", blob, "voice.webm"); fd.append("mode", mode);
    fd.append("history", JSON.stringify(talkHist.slice(-10)));
    fd.append("phrases", JSON.stringify(($("phrases").value || "").split("\n")));
    fd.append("web", talkWeb ? "1" : "0"); fd.append("persona", persona);                // 2.921.0
    if (window.BG_TEST_HEARD) fd.append("test_heard", window.BG_TEST_HEARD);            // the suite (the PC honours it only in its test mode)
    return api("/api/app/voice", { method: "POST", body: fd, timeout: 240000 });
  }
  $("micBtn").onclick = function () {
    wakeStop();                                                                // 2.927.0: one microphone at a time
    record($("micBtn"), "🎙 Speak the prompt", function (b) {
      setTimeout(wakeStart, 800);
      if (!b) { msg("goMsg", "Nothing was heard - tap 🎙 and speak.", "bad"); return; }
      msg("goMsg", "🎙 Your PC is listening to it…");
      sendVoice(b, "dictate").then(function (j) {
        var p = $("prompt"); p.value = (p.value.trim() ? p.value.trim() + " " : "") + (j.heard || "");
        msg("goMsg", j.heard ? "🎙 \"" + j.heard + "\"" : "Nothing was heard - try again a little closer.", j.heard ? "ok" : "bad");
        estimate(true);
      }, function (e) { msg("goMsg", e.message, "bad"); });
    });
  };
  var lastSaid = "";
  function say(who, text, extra) {
    if (who === "pc") lastSaid = text;
    var d = document.createElement("div"); d.className = "t " + who; d.textContent = text;
    if (extra) d.appendChild(extra);
    $("talkLog").appendChild(d); d.scrollIntoView({ block: "end" });
    return d;
  }
  /** the answer read aloud (2.915.0): the phone's own text to speech (the TextToSpeech plugin - Android's voices, offline
   *  when installed), else the web view's speechSynthesis -> a promise that ends when it has finished speaking */
  function speak(text, always) {   // 3.400.0: always = 🗺 directions (their own 🔊, not the Talk tab's)
    var t = String(text || "").replace(/https?:\/\/\S+/g, "").replace(/\[\d+\]/g, "").replace(/[*_#`>]/g, "").replace(/\p{Extended_Pictographic}/gu, "").trim();
    if ((!always && !$("talkSpeak").checked) || !t) return Promise.resolve();
    var cap = new Promise(function (ok) { setTimeout(ok, Math.min(60000, 1500 + t.length * 90)); });   // never wait for ever
    if (P.TextToSpeech && P.TextToSpeech.speak) return Promise.race([P.TextToSpeech.speak({ text: t.slice(0, 3900), lang: navigator.language || "en-US", rate: 1.0, pitch: 1.0, volume: 1.0, category: "playback" }).catch(function () {}), cap]);
    if (!window.speechSynthesis) return Promise.resolve();
    return Promise.race([new Promise(function (ok) {
      try { window.speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.onend = ok; u.onerror = ok; window.speechSynthesis.speak(u); } catch (e) { ok(); }
    }), cap]);
  }
  function hush() { try { if (P.TextToSpeech && P.TextToSpeech.stop) P.TextToSpeech.stop(); if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* quiet */ } }
  /* 3.389.0 🗂 Sam, 📅 calendar, ✉ mail (lib/sam.js) - the app's own pieces lent to it; her voice's sound file comes from the PC
     (the Wi-Fi / Cloudflare: its address with the key; the relay: fetched sealed, played from a Blob) */
  function soundUrl(file) {
    var path = "/passets/sound/" + encodeURIComponent(file);
    if (S.via !== "relay") return Promise.resolve(S.base + path + "?bgk=" + encodeURIComponent(S.key));
    if (tunnel()) return Promise.resolve(S.relay.url + path + "?bgk=" + encodeURIComponent(S.key));
    return relayFile(path).then(function (b) { return URL.createObjectURL(b); });
  }
  /* 3.399.0: 📄 a PDF of the PC's project (GET /api/pdf/file/<name> - Sam's report) into the app's cache, then Android's PDF viewer
     (FileOpener); at home the LAN with ?bgk=, away the tunnel or the relay (in parts) - like a picture */
  function openPdf(name) {
    var path = "/api/pdf/file/" + encodeURIComponent(name), url = S.base + path + "?bgk=" + encodeURIComponent(S.key);
    if (S.via === "relay" && tunnel()) url = S.relay.url + path + "?bgk=" + encodeURIComponent(S.key);
    if (!(P.Filesystem && P.FileOpener && P.FileTransfer)) { window.open(url, "_blank"); return Promise.resolve(""); }
    var file = "bitGen/" + String(name).replace(/[^A-Za-z0-9 ._()-]+/g, "_");
    return P.Filesystem.mkdir({ directory: "CACHE", path: "bitGen", recursive: true }).catch(function () { /* there */ })
      .then(function () { return P.Filesystem.getUri({ directory: "CACHE", path: file }); })
      .then(function (u) {
        if (S.via === "relay" && !tunnel()) return relayFile(path).then(b64of).then(function (data) { return P.Filesystem.writeFile({ directory: "CACHE", path: file, data: data, recursive: true }); }).then(function () { return u.uri; });
        return P.FileTransfer.downloadFile({ url: url, path: u.uri }).then(function () { return u.uri; });
      })
      .then(function (uri) { return P.FileOpener.open({ filePath: uri, contentType: "application/pdf", openWithDefault: true }).then(function () { return uri; }); });
  }
  if (window.BGNav) BGNav.mount({ api: api, say: function (t) { return speak(t, true); }, hush: hush });   // 3.400.0: 🗺 the map + GPS (lib/nav.js)
  if (window.BGSam) BGSam.mount({ api: api, record: record, sendVoice: sendVoice, speak: speak, hush: hush, soundUrl: soundUrl, openPdf: openPdf,
    follow: function (to, mode) { if (!window.BGNav) return; show("map"); BGNav.go(to, mode); } });   // 3.400.0: 📍 Follow her route
  if (window.BGShop) BGShop.mount({ api: api });
  if (window.BGLogSync) BGLogSync.mount({ api: api, kget: kget, kset: kset });   // 3.406.0: 💬 texts + 📞 calls to the PC (lib/logsync.js)
  if (window.BGFind) BGFind.mount({ api: api, kget: kget, kset: kset });     // 3.398.0: 📍 find my phone (lib/find.js)                            // 3.391.0: 🧺 the shopping list (lib/shop.js)
  function setKind(k) { var b = document.querySelector('#kindSeg button[data-kind="' + k + '"]'); if (b && S.kind !== k) b.click(); }
  /** make it with the Create screen: its kind, the prompt, (a song: written first), Generate */
  function makeIt(kind, text) {
    setKind(kind);
    if (kind === "music") {
      var st = styles().find(function (x) { return x.id === $("styleSel").value; }) || {};
      say("pc", "🎵 Writing a song about " + text + "…");
      return api("/api/app/song", { method: "POST", json: { idea: text, style_id: st.id || "" }, timeout: 300000 }).then(function (j) {
        $("prompt").value = j.lyrics || text; $("muTitle").value = j.title || ""; if (j.style) $("muCaption").value = j.style;
        say("pc", "🎵 \"" + (j.title || "the song") + "\" - making it now."); $("goBtn").click();
      });
    }
    $("prompt").value = text;
    say("pc", (kind === "video" ? "🎬 Making a video: " : "🖼 Making a picture: ") + text);
    $("goBtn").click();
    return Promise.resolve();
  }
  function fixPhoto(colour) {
    if (!refs("image").length) { say("pc", "🩹 Add the photo first - Create ▸ ＋ 🖼 Picture - then say fix this photo again."); show("create"); return; }
    setKind("image");
    var l = styles(), st = l.find(function (x) { return x.slots > 0 && /restor|repair|fix/i.test(x.name); }) || l.find(function (x) { return x.slots > 0 && /edit|kontext/i.test(x.name); }) || l.find(function (x) { return x.slots > 0; });
    if (!st) { say("pc", "🩹 Your PC has no picture-edit style (Qwen Image Edit, FLUX Kontext…) to fix a photo with."); return; }
    $("styleSel").value = st.id;
    $("prompt").value = colour ? "Restore and colourise this old photo: repair scratches, tears, stains and noise, sharpen the faces, natural realistic colours, keep every person and detail the same."
      : "Restore this photo: repair scratches, tears, stains, fading and noise, sharpen the faces, keep every person and detail the same.";
    say("pc", "🩹 " + (colour ? "Restoring and colourising" : "Restoring") + " your photo with " + st.name + "…");
    $("goBtn").click();
  }
  function onHeard(j) {
    if (!j.heard) { say("pc", "Nothing was heard - try again a little closer."); return; }
    say("you", j.heard);
    if (j.error) { say("pc", "✗ " + j.error); return; }
    if (j.persona && j.persona !== persona) setPersona(j.persona, true);          // 2.921.0: "let's have a chat" / "be my assistant"
    if (j.intent === "find" || j.intent === "chat" || j.intent === "ask" || j.intent === "persona") {
      var ex = null;
      if (j.sources && j.sources.length) { ex = document.createElement("span"); ex.className = "src"; ex.textContent = j.sources.map(function (x, i) { return "[" + (i + 1) + "] " + (x.title || "") + " - " + x.url; }).join("\n"); }
      var mark = j.intent === "find" ? "🔎 " : j.sources && j.sources.length ? "🌐 " : j.intent === "persona" ? (j.persona === "friend" ? "🤝 " : "🧑‍💼 ") : "";
      say("pc", mark + (j.reply || "(no answer)"), ex);
      talkHist.push({ role: "user", content: j.heard }, { role: "assistant", content: j.reply || "" });
      return "talk";                                                          // the conversation goes on
    }
    if (!j.text && j.intent !== "fix_photo") { say("pc", "What should it be? Say it again with what you want - for example: make a video of a tiger walking in the snow."); return "talk"; }
    if (j.intent === "video") return makeIt("video", j.text);
    if (j.intent === "image") return makeIt("image", j.text);
    if (j.intent === "song") return makeIt("music", j.text).catch(function (e) { say("pc", "✗ " + e.message); });
    if (j.intent === "fix_photo") return fixPhoto(j.colour);
  }
  /* hands-free (2.915.0). Tim: "when user speaks to the phone recognize when the conversation is ended and the app should reply
     to make it more fluid like an assistant": 🎙 Talk starts a conversation - it listens, hears you stop talking, your PC
     answers, the app says the answer and listens again. It ends when you say bye / that's all / stop, after making
     something, after two turns with nothing said, or with ✕ End. A tap while it listens = "I'm done, send it". */
  var convo = false, quietTurns = 0;
  var BYE = /^(?:ok(?:ay)?[, ]+)?(?:bye|goodbye|good bye|stop|stop listening|that'?s all|that is all|thanks?(?: you)?[,.!]? (?:that'?s all|bye)|we'?re done|i'?m done|end(?: the)? conversation|cancel|never ?mind)\b/i;
  function endConvo(words) {
    convo = false; quietTurns = 0; hush();
    if (rec) { rec.tapped = false; if (rec.cancel) rec.cancel(); else rec.stop(); }
    $("talkBtn").classList.remove("live"); $("talkBtn").textContent = "🎙 Talk"; $("talkEnd").hidden = true;
    msg("talkMsg", words || "");
    setTimeout(wakeStart, 1200);                                              // 2.927.0: 👂 listening for its name again
  }
  /** what the PC made of a turn (lib/appVoice.js) -> said, made, spoken; then listen again or end */
  function talkAnswer(j) {
    if (!convo) return;
    if (j.intent === "bye" || (j.heard && BYE.test(j.heard.trim()))) { say("you", j.heard); say("pc", "Okay - talk to you later."); return speak("Okay, talk to you later.").then(function () { endConvo(""); }); }
    lastSaid = "";
    return Promise.resolve(onHeard(j)).then(function (goOn) {
      msg("talkMsg", "🔊");
      return speak(lastSaid).then(function () {
        if (!convo) return;
        if (goOn === "talk" || !j.heard) turn();                               // a question: listen for the next one
        else endConvo("✓ On it - it opens here when it is done.");             // made something: done talking
      });
    });
  }
  /* 2.919.0 (Tim: "https://inworld.ai/open-source#voice-isolator, would this be something we can use to have a conversation
     with bitgen" -> "go ahead"): with Settings ▸ Add-ons ▸ Voice conversation on the PC, 🎙 Talk STREAMS the microphone to it
     while you talk (lib/voicestream.js -> /api/voice/stream): its Voice Isolator takes the room's noise out, SAVA says when
     the SENTENCE is finished - a pause to think no longer ends the turn, a quick "yes" is answered at once - and the PC hears
     it and says what it means in one go. On the Wi-Fi or through Cloudflare; through the relay (and when it fails) the
     recording as before. */
  var voiceLive = false;
  function liveOk() { return voiceLive && !!window.BGVoiceStream && (S.via !== "relay" || tunnel()); }
  function liveReq(method, path, body, json) {
    var base = S.via === "relay" && tunnel() ? S.relay.url : undefined;
    var o = { method: method, timeout: 30000 };
    if (body != null) { if (json) o.json = body; else { o.body = body; o.headers = { "Content-Type": "application/octet-stream" }; } }
    return lanFetch(path, o, base);
  }
  function liveListen(btn, label, done, busyLabel) {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { done({ error: "this phone cannot stream the microphone here" }); return; }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      var ac = null, pr = null, finished = false;
      var vs = window.BGVoiceStream.create({ request: liveReq, kind: "app", quietMs: 8000, maxMs: 30000,
        extra: { mode: "talk", history: talkHist.slice(-10), phrases: ($("phrases").value || "").split("\n"), web: talkWeb, persona: persona, test_heard: window.BG_TEST_HEARD || "" },
        onEvent: function (e) {
          if (e.type === "speech") msg("talkMsg", "🎙 Hearing you… (your PC hears when you have finished)");
          if (e.type === "turn") { cleanup(); msg("talkMsg", "… your PC is thinking"); }
        } });
      function cleanup() {
        if (finished) return; finished = true;
        try { if (pr) pr.disconnect(); } catch (x) { /* gone */ }
        try { if (ac) ac.close(); } catch (x) { /* gone */ }
        stream.getTracks().forEach(function (t) { t.stop(); });
        if (rec === live) rec = null; btn.classList.remove("rec"); btn.textContent = label;
      }
      var live = { tapped: false, stop: function () { vs.finish(); cleanup(); }, cancel: function () { vs.cancel(); cleanup(); } };
      rec = live; btn.classList.add("rec"); btn.textContent = busyLabel || "■ I'm done";
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        var src = ac.createMediaStreamSource(stream); pr = ac.createScriptProcessor(4096, 1, 1);
        var mute = ac.createGain(); mute.gain.value = 0; src.connect(pr); pr.connect(mute); mute.connect(ac.destination);
        pr.onaudioprocess = function (e) { if (!finished) vs.feed(e.inputBuffer.getChannelData(0), ac.sampleRate); };
      } catch (x) { vs.cancel(); cleanup(); done({ error: "the microphone: " + ((x && x.message) || x) }); return; }
      vs.result.then(function (r) { cleanup(); done(r); });
    }, function (e) { done({ error: "the microphone: " + ((e && e.message) || e) + " - allow bitGen to use the microphone" }); });
  }
  function liveTurn() {
    msg("talkMsg", "🎙 Listening… (your PC hears when you have finished)");
    liveListen($("talkBtn"), "… thinking", function (r) {
      if (!convo || r.cancelled) return;
      if (r.error) { voiceLive = false; msg("talkMsg", "The live listening stopped (" + r.error + ") - listening the simple way.", "bad"); turn(); return; }
      if (r.nothing || !r.result) { quietTurns++; if (quietTurns >= 2) { endConvo("Talk again any time."); return; } turn(); return; }
      quietTurns = 0;
      talkAnswer(r.result);
    }, "■ I'm done");
  }
  function turn() {
    if (!convo) return;
    if (liveOk()) { liveTurn(); return; }
    msg("talkMsg", "🎙 Listening… (it hears when you stop)");
    record($("talkBtn"), "… thinking", function (b) {
      if (!convo) return;
      if (!b) { quietTurns++; if (quietTurns >= 2) { endConvo("Talk again any time."); return; } turn(); return; }
      quietTurns = 0;
      msg("talkMsg", "… your PC is thinking");
      sendVoice(b, "talk").then(talkAnswer, function (e) { msg("talkMsg", e.message, "bad"); endConvo(e.message); });
    }, "■ I'm done");
  }
  /** a conversation starts (🎙 Talk, or 2.927.0 its name called): then(first) - first = what to do instead of listening */
  function startConvo(first) {
    wakeStop();
    convo = true; quietTurns = 0;
    $("talkBtn").classList.add("live"); $("talkEnd").hidden = false;
    // 2.919.0: does the PC have the live turn detection? (one quick ask; no answer = the recording as before)
    var ask = S.via === "relay" && !tunnel() ? Promise.resolve(null) : liveReq("GET", "/api/voice/stream").catch(function () { return null; });
    msg("talkMsg", "🎙 …");
    ask.then(function (st) { voiceLive = !!(st && st.installed); if (!convo) return; if (first) first(); else turn(); });
  }
  $("talkBtn").onclick = function () {
    if (rec) { rec.tapped = true; rec.stop(); return; }                           // "I'm done" - send it now
    if (convo) { endConvo(""); return; }
    startConvo();
  };

  /* 2.927.0 👂 "HI GEMMA". Tim: "can we make the chat with the phone more realistic" -> "when the app is running it is
     listening for keywords like Hi Gemma. the desktop app can give it a name in general settings". While the app is open
     (on the Wi-Fi or the Cloudflare tunnel - not the relay) it listens: each short burst of speech (lib/wake.js) goes to
     the PC, whose kept-up Whisper hears whether its name was called (POST /api/app/wake, lib/wakeWord.js). Then it answers
     "Yes?" - or straight away what you asked after the name - and the conversation goes on as 🎙 Talk. 👂 in the top bar
     shows it listening; a tap stops / starts it (kept on the phone). Never while it talks, records or is in the background. */
  var wake = { on: false, stream: null, ac: null, pr: null, seg: null, busy: false, fails: 0, broken: "", gen: 0 }, wakeMine = true;
  function assistant() { return (S.info && S.info.assistant) || null; }
  function wakeWanted() {
    var a = assistant();
    return !!(a && a.wake && wakeMine && !wake.broken && S.key && !convo && !rec && !document.hidden && window.BGWake && (S.via !== "relay" || tunnel())
      && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }
  function paintWake() {
    var a = assistant(), b = $("wakeBtn");
    if (!b) return;
    b.hidden = !(a && a.wake);
    b.setAttribute("aria-pressed", wake.on ? "true" : "false");
    b.classList.toggle("on", wake.on);
    b.title = !a ? "" : wake.broken ? "👂 Stopped: " + wake.broken : wakeMine ? (wake.on ? "Listening for \"Hi " + a.name + "\" - tap to stop" : "Listens for \"Hi " + a.name + "\" while the app is open (not through the relay)") : "Not listening for \"Hi " + a.name + "\" - tap to start";
  }
  function wakeStop() {
    wake.gen++;
    if (wake.seg) wake.seg.reset();
    try { if (wake.pr) wake.pr.disconnect(); } catch (e) { /* gone */ }
    try { if (wake.ac) wake.ac.close(); } catch (e) { /* gone */ }
    if (wake.stream) wake.stream.getTracks().forEach(function (t) { t.stop(); });
    wake.on = false; wake.stream = wake.ac = wake.pr = null;
    paintWake();
  }
  function wakeStart() {
    if (wake.on || !wakeWanted()) { paintWake(); return; }
    var g = ++wake.gen;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      if (g !== wake.gen || !wakeWanted()) { stream.getTracks().forEach(function (t) { t.stop(); }); paintWake(); return; }
      try {
        var ac = new (window.AudioContext || window.webkitAudioContext)(), src = ac.createMediaStreamSource(stream), pr = ac.createScriptProcessor(4096, 1, 1);
        var mute = ac.createGain(); mute.gain.value = 0; src.connect(pr); pr.connect(mute); mute.connect(ac.destination);
        wake.seg = window.BGWake.segmenter({ onClip: wakeClip });
        pr.onaudioprocess = function (e) { if (wake.on && !wake.busy) wake.seg.feed(e.inputBuffer.getChannelData(0), ac.sampleRate); };
        wake.stream = stream; wake.ac = ac; wake.pr = pr; wake.on = true;
      } catch (x) { stream.getTracks().forEach(function (t) { t.stop(); }); wake.broken = "the microphone: " + ((x && x.message) || x); }
      paintWake();
    }, function (e) { wake.broken = "the microphone: " + ((e && e.message) || e); paintWake(); });
  }
  function wakeSend(blob, test) {
    var fd = new FormData();
    fd.append("audio", blob, "wake.wav");
    fd.append("history", JSON.stringify(talkHist.slice(-10)));
    fd.append("phrases", JSON.stringify(($("phrases").value || "").split("\n")));
    fd.append("web", talkWeb ? "1" : "0"); fd.append("persona", persona);
    if (test) fd.append("test_heard", test);
    return api("/api/app/wake", { method: "POST", body: fd, timeout: 60000, lanOnly: true });
  }
  function wakeClip(f32, rate, test) {
    if (wake.busy || convo) return;
    wake.busy = true;
    var g = wake.gen;
    wakeSend(new Blob([window.BGWake.wav(f32, rate)], { type: "audio/wav" }), test).then(function (j) {
      wake.fails = 0;
      if (j && j.wake && g === wake.gen && !convo) heardName(j);
    }, function (e) {
      if (++wake.fails >= 3) { wake.broken = e.message; wakeStop(); msg("talkMsg", "👂 Not listening for its name: " + e.message, "bad"); }
    }).then(function () { wake.busy = false; });
  }
  /** its name was called: say so, answer, talk */
  function heardName(j) {
    var a = assistant() || { name: "" };
    if (S.view !== "talk") show("talk");
    startConvo(function () {
      if (j.result) { j.result.heard = j.result.heard || j.rest; return talkAnswer(j.result); }   // "Hi Gemma, what's the time?"
      say("you", j.heard || ("Hi " + a.name));
      var hi = ["Yes?", "Hi - I'm listening.", "Hey! What's up?", "Mm-hm?"][Math.floor(Math.random() * 4)];
      say("pc", hi);
      lastSaid = "";
      speak(hi).then(function () { if (convo) turn(); });
    });
  }
  window.BG_wakeTest = function (text) { wakeClip(new Float32Array(1600), 16000, text); };   // the suite (the PC honours test_heard only in its test mode)
  $("wakeBtn").onclick = function () {
    if (wake.broken) { wake.broken = ""; wake.fails = 0; }
    else wakeMine = !wakeMine;
    kset("wake", wakeMine ? "" : "0");
    if (wakeMine) wakeStart(); else wakeStop();
    msg("talkMsg", wakeMine ? "👂 Listening for \"Hi " + ((assistant() || {}).name || "") + "\" while the app is open." : "👂 Not listening for its name - tap 🎙 Talk.");
  };
  kget("wake").then(function (v) { wakeMine = v !== "0"; if (!wakeMine) wakeStop(); });
  setInterval(function () { if (!wake.on && wakeWanted()) wakeStart(); }, 4000);   // after a recording lets the microphone go, a reconnect…
  $("talkEnd").onclick = function () { endConvo("Talk again any time."); };
  $("phrases").onchange = function () { kset("phrases", $("phrases").value); };
  $("talkSpeak").onchange = function () { kset("talkSpeak", $("talkSpeak").checked ? "1" : "0"); };

  /* ---------- settings */
  function aboutPc() {
    if (!S.key) { $("aboutPc").textContent = "Not paired."; return; }
    api("/api/app/info").then(function (i) { $("aboutPc").textContent = "bitGen Studio " + i.version + " · project " + i.project + " · " + (i.video_styles || []).length + " video / " + (i.image_styles || []).length + " picture styles"; },
      function (e) { $("aboutPc").textContent = e.message; });
  }
  $("testBtn").onclick = function () { msg("setMsg", "Testing…"); api("/api/remote/hello").then(function (j) { msg("setMsg", "✓ " + j.app + " " + j.version + " answers at " + S.base, "ok"); aboutPc(); }, function (e) { msg("setMsg", e.message, "bad"); }); };
  $("saveBase").onclick = function () {
    var b = ($("baseIn").value || "").trim().replace(/\/+$/, "");
    if (!/^https?:\/\/[^\s\/]+$/.test(b)) { msg("setMsg", "An address looks like http://192.168.1.20:8311", "bad"); return; }
    S.base = b; kset("base", b); $("testBtn").onclick();
  };
  $("forget").onclick = function () {
    if (!confirm("Forget your PC on this phone? You will need to connect again (📶 Find my PC on Wi-Fi, or a pairing link).")) return;
    S.key = ""; S.info = null; S.relay = null; S.via = "lan"; stopProbe();
    Promise.all([kset("key", ""), kset("base", ""), kset("relay", ""), kset("pcName", "")]).then(function () { S.base = ""; conn("○ not connected"); show("connect"); });
  };

  /* ---------- start */
  function start() {
    if (!S.key) { show("connect"); if (P.LanInfo) findAndConnect(); return Promise.resolve(); }   // 📶 in the app: look for the PC at once
    conn("… " + hostOf(S.base));
    return reach().then(function () { return api("/api/app/info"); }).then(function (i) {
      S.info = i; if (i.relay !== undefined) saveRelay(i.relay); connOk();
      fillStyles(); paintWh(); show(S.view === "connect" ? "create" : S.view);
      checkUpdate(false);
      wakeStart();                                                            // 2.927.0: 👂 "Hi <name>"
    }).catch(function (e) { conn("● can't reach the PC", "bad"); msg("goMsg", e.message, "bad"); show("create"); });
  }
  layout();
  Promise.all(["base", "key", "device", "f.resSel", "f.arSel", "f.seconds", "f.steps", "f.cfg", "f.ovrOn", "kind", "fullscreen", "relay", "pcName", "lanAt", "phrases", "talkSpeak", "talkWeb", "persona"].map(kget)).then(function (v) {
    S.base = v[0]; S.key = v[1]; S.device = v[2];
    try { S.relay = v[11] ? JSON.parse(v[11]) : null; } catch (e) { S.relay = null; }
    S.pcName = v[12] || ""; S.lanAt = +v[13] || 0;
    $("phrases").value = v[14] || ""; $("talkSpeak").checked = v[15] !== "0";   // 2.915.0: answers are spoken unless you untick it
    setWeb(v[16] === "1"); setPersona(v[17] || "assistant");                   // 2.921.0: 🌐 off and the assistant until you choose
    if (v[9] === "image" || v[9] === "music") { S.kind = v[9]; [].forEach.call(document.querySelectorAll("#kindSeg button"), function (x) { x.classList.toggle("on", x.dataset.kind === S.kind); }); }
    paintKind();
    if (v[10] === "1") fullscreen(true);
    $("devName").value = S.device || "";
    if (v[3]) $("resSel").value = v[3]; if (v[4]) $("arSel").value = v[4]; if (v[5]) $("seconds").value = v[5];
    if (v[6]) $("steps").value = v[6]; if (v[7]) $("cfg").value = v[7]; $("ovrOn").checked = v[8] === "1";
    start();
  });
  // 2.914.1: a heartbeat while the app is open - the PC shows "connected" only for a phone heard from in the last 90 s
  setInterval(function () { if (!document.hidden && S.key && S.via !== "relay") api("/api/remote/me", { timeout: 10000, lanOnly: true }).catch(function () { /* reach() sorts it out */ }); }, 30000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && !S.key && P.LanInfo) { findAndConnect(); return; }
    if (document.hidden) { wakeStop(); return; }                              // 2.927.0: never listening in the background
    if (!S.key) return;
    reach().then(function () { if (S.view === "queue") loadJobs(); estimate(true); if (S.via !== "relay") checkUpdate(false); connOk(); wakeStart(); });   // 📶 / ☁ again after a while away
  });
})();
