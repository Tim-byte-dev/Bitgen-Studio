/* bitGen Studio — ext/timelinedock/vorec.js (3.27.0): 🎙 VOICE-OVER - record the microphone straight onto the timeline,
 * at the position marker, while the timeline plays. window.TlVoRec.
 *
 * EDITOR-GAP R1.5 (Tim: "continue with the commercial stuff"): Premiere's voice-over record, CapCut's 🎙 Record.
 *
 *   🎙 on the timeline's toolbar (or 🎙 on a sound track's strip in the 🎚 Mixer - that track picked) opens the dialog:
 *     Input      the microphone (every audio input the system has) + a live level meter (red = it clipped)
 *     Track      ＋ a new "VO" track, or any sound track. A take that would land on a clip already there goes on a NEW
 *                track under it (VO 2, VO 3 ...) - takes stack, nothing is overwritten; mute or delete the ones you don't want
 *     Name       the take's file name (Voice-over_<date>-<time>.wav in the project's Assets)
 *     Pre-roll   the timeline plays this long BEFORE the record point (3 .. 2 .. 1 in the dialog) so you come in on time
 *     ☑ Play the timeline while recording (use headphones, or the mic hears it)   ☑ Mute the track you record onto
 *     ☐ Punch in / out: only between the in / out marks - it stops by itself at the out mark
 *     ☐ Echo cancellation ☐ Noise suppression ☐ Auto gain (the browser's - off = the raw microphone) ☑ Mono
 *     Latency    ms the take is moved earlier (auto = what the sound card reports: you speak to what you HEAR, which is late)
 *   ⏺ Record - ■ Stop (or Space / Esc) keeps it, 🗑 Discard throws it away. The chunks stream to the app as they are made
 *   (routes/voRec.js -> lib/voRec.js), the take comes back as a mono 48 kHz WAV with the pre-roll + latency cut off, and is
 *   placed at the record point; the marker goes back there so ▶ plays it. The peak is checked: clipped / silent says so.
 *   While recording, the in / out selection and loop are lifted (the pre-roll plays from before the in mark) and put back.
 *
 * Pure (Node: scripts/test-vorec-32700.js): DEF, clean, plan, lead, overlaps, trackName, wanted, target, takeNo, clipOf, pickMime.
 */
(function (root) {
  "use strict";
  var DEF = { dev: "", track: "auto", name: "Voice-over", pre: 2, play: true, muteT: true, punch: false, echo: false, ns: false, agc: false, mono: true, lat: null };
  var num = function (v, d, lo, hi) { var x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  function clean(p) {
    var o = {}, s = p && typeof p === "object" ? p : {};
    o.dev = typeof s.dev === "string" ? s.dev.slice(0, 200) : "";
    o.track = s.track === "new" || (typeof s.track === "number" && s.track >= 0) ? s.track : "auto";
    o.name = typeof s.name === "string" && s.name.trim() ? s.name.trim().slice(0, 40) : DEF.name;
    o.pre = num(s.pre, DEF.pre, 0, 10);
    ["play", "muteT", "mono"].forEach(function (k) { o[k] = s[k] !== false; });
    ["punch", "echo", "ns", "agc"].forEach(function (k) { o[k] = s[k] === true; });
    o.lat = s.lat == null || s.lat === "" ? null : num(s.lat, null, 0, 1000);
    return o;
  }
  /** where the take goes and where playback starts: {start, stopAt (null = until ■), from, pre (the pre-roll that fits)} */
  function plan(o) {
    var ph = num(o && o.playhead, 0, 0, 1e7), sel = o && o.sel, pre = num(o && o.pre, 0, 0, 10);
    var punch = !!(o && o.punch && sel && sel.b > sel.a);
    var start = punch ? +sel.a : ph;
    var from = Math.max(0, start - pre);
    return { start: start, stopAt: punch ? +sel.b : null, from: from, pre: start - from };
  }
  /** seconds cut off the front of the recording: the pre-roll + the latency of what you heard */
  function lead(pre, latMs) { return Math.round((num(pre, 0, 0, 10) + num(latMs, 0, 0, 1000) / 1000) * 1000) / 1000; }
  function clipLen(c) { var a = +c.in || 0, b = c.out != null ? +c.out : (+c.dur || 0); return Math.max(0, b - a); }
  /** does layer L have a clip over [a, b)? */
  function overlaps(L, a, b) {
    return ((L && L.clips) || []).some(function (c) { var s = +c.start || 0; return s < b - 1e-6 && s + clipLen(c) > a + 1e-6; });
  }
  /** "VO", then "VO 2", "VO 3" ... - the first name no sound track has */
  function trackName(audio, base) {
    var names = (audio || []).map(function (L) { return L && L.name; }), b = base || "VO", n = 2, s = b;
    while (names.indexOf(s) >= 0) s = b + " " + n++;
    return s;
  }
  /** the track asked for: an index, or (auto) the first VO track; -1 = none yet / a new one */
  function wanted(audio, want) {
    var A = audio || [];
    if (typeof want === "number") return A[want] ? want : -1;
    if (want === "new") return -1;
    for (var k = 0; k < A.length; k++) if (A[k] && /^VO( \d+)?$/.test(A[k].name || "")) return k;
    return -1;
  }
  /** the sound track for a take over [a, b) -> {index (-1 = a new track), name, moved (a clip was in the way)} */
  function target(audio, want, a, b) {
    var A = audio || [], i = wanted(A, want);
    if (want === "new") return { index: -1, name: trackName(A, "VO"), moved: false };
    if (i >= 0 && !overlaps(A[i], a, b)) return { index: i, name: A[i].name, moved: false };
    // in the way (or a new one asked for): the next VO track with room, else a new one
    for (var k = 0; k < A.length; k++) if (k !== i && A[k] && /^VO( \d+)?$/.test(A[k].name || "") && !overlaps(A[k], a, b)) return { index: k, name: A[k].name, moved: i >= 0 };
    return { index: -1, name: trackName(A, "VO"), moved: i >= 0 };
  }
  /** the next take number: 1 + the most of any VO clip on the timeline */
  function takeNo(audio) {
    var m = 0; (audio || []).forEach(function (L) { ((L && L.clips) || []).forEach(function (c) { if (c && c.vo > m) m = c.vo; }); });
    return m + 1;
  }
  function clipOf(j, start, n) {
    var d = Math.max(0.05, +j.duration || 0.05);
    return { name: j.name, dur: d, start: Math.round(num(start, 0, 0, 1e7) * 1e4) / 1e4, in: 0, out: d, vo: n };
  }
  function pickMime(MR) {
    var list = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm", "audio/mp4"];
    if (!MR || typeof MR.isTypeSupported !== "function") return "";
    for (var i = 0; i < list.length; i++) if (MR.isTypeSupported(list[i])) return list[i];
    return "";
  }
  var pure = { DEF: DEF, clean: clean, plan: plan, lead: lead, overlaps: overlaps, trackName: trackName, wanted: wanted, target: target, takeNo: takeNo, clipOf: clipOf, pickMime: pickMime };
  if (typeof module === "object" && module.exports) { module.exports = pure; return; }

  /* ================================================================== the page */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ready() { try { return !!(window.TlDlg && window.TlCanvas && typeof tl !== "undefined" && typeof mkLayer === "function"); } catch (e) { return false; } }
  function ph() { try { return typeof playhead === "number" && isFinite(playhead) ? playhead : 0; } catch (e) { return 0; } }
  var KEY = "h3.vorec";
  var prefs = (function () { try { return clean(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return clean({}); } })();
  function savePrefs() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* private mode */ } }
  var dlg = null, mon = null, R = null, last = null;
  function say(t, bad) { var m = $("tvoMsg"); if (m) { m.textContent = t || ""; m.style.color = bad ? "#ff8a80" : ""; } }
  function post(u, body) {
    return fetch(u, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: body || "" })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) throw new Error(j.error || ("HTTP " + r.status)); return j; }); });
  }
  function sel() { return tl.sel && tl.sel.b > tl.sel.a ? tl.sel : null; }
  function autoLat() {
    var C = window.AudioContext || window.webkitAudioContext, c = mon && mon.ctx;
    if (!c && C) { try { c = new C(); setTimeout(function (x) { try { x.close(); } catch (e) { /* closed */ } }.bind(null, c), 0); } catch (e) { c = null; } }
    var s = c ? (+c.baseLatency || 0) + (+c.outputLatency || 0) : 0;
    return Math.round(s * 1000);
  }
  function latMs() { return prefs.lat == null ? autoLat() : prefs.lat; }

  /* ---------------- the microphone + its meter */
  function constraints() {
    var a = { echoCancellation: prefs.echo, noiseSuppression: prefs.ns, autoGainControl: prefs.agc, channelCount: prefs.mono ? 1 : 2 };
    if (prefs.dev) a.deviceId = { exact: prefs.dev };
    return { audio: a, video: false };
  }
  function stopMon() {
    if (!mon) return;
    if (mon.raf) cancelAnimationFrame(mon.raf);
    (mon.stream ? mon.stream.getTracks() : []).forEach(function (t) { try { t.stop(); } catch (e) { /* ended */ } });
    if (mon.ctx) { try { mon.ctx.close(); } catch (e) { /* closed */ } }
    mon = null;
  }
  function openMic() {
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return Promise.reject(new Error("this browser has no microphone access (getUserMedia)"));
    stopMon();
    var m = mon = { peak: -90, hold: -90, holdT: 0, clip: 0 };
    return md.getUserMedia(constraints()).catch(function (e) {
      if (prefs.dev && e && (e.name === "OverconstrainedError" || e.name === "NotFoundError")) { prefs.dev = ""; savePrefs(); return md.getUserMedia(constraints()); }
      throw e;
    }).then(function (st) {
      if (mon !== m) { st.getTracks().forEach(function (t) { t.stop(); }); return null; }
      m.stream = st;
      var C = window.AudioContext || window.webkitAudioContext;
      if (C) {
        m.ctx = new C(); m.an = m.ctx.createAnalyser(); m.an.fftSize = 2048;
        m.ctx.createMediaStreamSource(st).connect(m.an);
        m.buf = new Float32Array(m.an.fftSize);
        if (m.ctx.state === "suspended") m.ctx.resume().catch(function () {});
      }
      devices();
      meter();
      return st;
    });
  }
  function meter() {
    var m = mon; if (!m) return;
    m.raf = requestAnimationFrame(function () { m.raf = 0; if (mon === m) meter(); });
    if (!m.an) return;
    m.an.getFloatTimeDomainData(m.buf);
    var pk = 0; for (var i = 0; i < m.buf.length; i++) { var a = Math.abs(m.buf[i]); if (a > pk) pk = a; }
    var d = pk > 1e-5 ? 20 * Math.log10(pk) : -90, now = performance.now();
    m.peak = d; if (d > m.hold || now - m.holdT > 1500) { m.hold = d; m.holdT = now; }
    if (pk >= 0.999) m.clip = now;
    var cv = $("tvoMeter"); if (!cv) return;
    var g = cv.getContext("2d"), w = cv.width, h = cv.height, x = function (db) { return Math.max(0, Math.min(1, (db + 60) / 60)) * w; };
    g.clearRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(0, 0, w, h);
    var gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#22c55e"); gr.addColorStop(0.8, "#eab308"); gr.addColorStop(0.95, "#ef4444");
    g.fillStyle = gr; g.fillRect(0, 0, x(d), h);
    g.fillStyle = "#fff"; g.fillRect(x(m.hold) - 1, 0, 2, h);
    var clipNow = now - m.clip < 2000;
    var t = $("tvoDb"); if (t) { t.textContent = (d <= -89 ? "-∞" : d.toFixed(0)) + " dB" + (clipNow ? " ⚠ CLIP" : ""); t.style.color = clipNow ? "#ff6b6b" : ""; }
    cv.dataset.peak = String(Math.round(m.hold));
  }
  function devices() {
    var md = navigator.mediaDevices, s = $("tvoDev");
    if (!md || !md.enumerateDevices || !s) return Promise.resolve([]);
    return md.enumerateDevices().then(function (list) {
      var ins = list.filter(function (d) { return d.kind === "audioinput"; });
      s.innerHTML = '<option value="">The system\'s microphone (default)</option>' + ins.filter(function (d) { return d.deviceId && d.deviceId !== "default"; }).map(function (d, i) {
        return '<option value="' + esc(d.deviceId) + '">' + esc(d.label || ("Microphone " + (i + 1))) + "</option>"; }).join("");
      s.value = prefs.dev; if (s.value !== prefs.dev) s.value = "";
      return ins;
    }, function () { return []; });
  }

  /* ---------------- the dialog */
  function trackOpts() {
    var s = $("tvoTrack"); if (!s) return;
    var A = tl.audio || [];
    s.innerHTML = '<option value="auto">🎙 The VO track (made the first time)</option><option value="new">＋ A new track</option>'
      + A.map(function (L, i) { return '<option value="' + i + '">🔊 ' + esc(L.name || ("A" + (i + 1))) + "</option>"; }).join("");
    s.value = String(prefs.track); if (s.value !== String(prefs.track)) { prefs.track = "auto"; s.value = "auto"; }
  }
  function where() {
    var p = plan({ playhead: ph(), sel: sel(), punch: prefs.punch, pre: prefs.pre }), w = $("tvoWhere");
    if (w) w.textContent = "Records at " + p.start.toFixed(2) + " s" + (p.stopAt != null ? " - stops at " + p.stopAt.toFixed(2) + " s (the out mark)" : " - until ■ Stop")
      + (p.pre > 0 ? "; the timeline plays from " + p.from.toFixed(2) + " s" : "");
    var pu = $("tvoPunch"); if (pu) { pu.disabled = !sel(); pu.parentNode.title = sel() ? "" : "Set in / out marks on the timeline first"; }
    return p;
  }
  function chk(id, k, label, title) {
    return '<label class="chk" title="' + esc(title || "") + '"><input type="checkbox" id="' + id + '" data-k="' + k + '"' + (prefs[k] ? " checked" : "") + "> " + label + "</label>";
  }
  function build() {
    dlg = TlDlg.make({ id: "tlVoDlg", title: "Voice-over", width: 560, onClose: function () { if (R) stop(); else stopMon(); } });
    dlg.body.innerHTML = ''
      + '<fieldset><legend>🎙 Input</legend><div class="fx-row"><select id="tvoDev" style="flex:1;min-width:0"></select></div>'
      + '<div class="fx-row"><canvas id="tvoMeter" width="380" height="12" style="flex:1;height:12px;border-radius:3px" aria-label="Microphone level"></canvas><span id="tvoDb" style="min-width:86px;font:600 .7rem var(--mono,monospace)">-∞ dB</span></div>'
      + '<div class="fx-row">' + chk("tvoEcho", "echo", "Echo cancellation", "The browser's echo cancellation - only without headphones") + chk("tvoNs", "ns", "Noise suppression", "The browser's noise suppression (or use 🎙 isolate on the clip later)")
      + chk("tvoAgc", "agc", "Auto gain", "The browser evens out your level - off is better for a voice-over") + chk("tvoMono", "mono", "Mono", "One channel - a voice is mono; pan it in the 🎚 Mixer") + "</div></fieldset>"
      + '<fieldset><legend>Where</legend><div class="fx-row"><span>Track</span><select id="tvoTrack" style="flex:1"></select><span>Name</span><input id="tvoName" style="width:130px" maxlength="40"></div>'
      + '<div class="fx-row"><span>Pre-roll</span><input type="number" id="tvoPre" min="0" max="10" step="0.5" style="width:60px"> s'
      + '<span style="margin-left:10px">Latency</span><input type="number" id="tvoLat" min="0" max="1000" step="1" style="width:66px" placeholder="auto"> ms <span class="fx-dim" id="tvoLatAuto"></span></div>'
      + '<div class="fx-row">' + chk("tvoPlay", "play", "Play the timeline while recording", "You hear the timeline (use headphones, or the microphone records it too)")
      + chk("tvoMuteT", "muteT", "Mute the track you record onto", "So an earlier take there is not heard while you record a new one")
      + chk("tvoPunch", "punch", "Punch in / out", "Record only between the in / out marks - the take starts at the in mark and stops by itself at the out mark") + "</div>"
      + '<div class="fx-dim" id="tvoWhere"></div></fieldset>'
      + '<div class="fx-row" style="justify-content:center;gap:12px"><span id="tvoTime" style="font:700 1.4rem var(--mono,monospace);min-width:150px;text-align:center">0:00.0</span></div>'
      + '<div class="fx-dim" id="tvoMsg" role="status" style="min-height:1.2em"></div>';
    dlg.foot.innerHTML = '<span class="fx-dim" style="flex:1">Space or Esc stops and keeps the take</span>'
      + '<button type="button" id="tvoRec" style="color:#ff6b6b;font-weight:700">⏺ Record</button><button type="button" id="tvoStop" hidden>■ Stop</button>'
      + '<button type="button" id="tvoDiscard" class="ghost" hidden>🗑 Discard</button><button type="button" id="tvoClose" class="ghost">Close</button>';
    $("tvoName").value = prefs.name; $("tvoPre").value = prefs.pre; $("tvoLat").value = prefs.lat == null ? "" : prefs.lat;
    $("tvoDev").onchange = function () { prefs.dev = this.value; savePrefs(); if (!R) openMic().catch(micErr); };
    Array.prototype.forEach.call(dlg.body.querySelectorAll("input[type=checkbox][data-k]"), function (c) {
      c.onchange = function () { prefs[c.dataset.k] = c.checked; savePrefs(); where(); if (/^(echo|ns|agc|mono)$/.test(c.dataset.k) && !R) openMic().catch(micErr); };
    });
    $("tvoTrack").onchange = function () { var v = this.value; prefs.track = v === "new" || v === "auto" ? v : +v; savePrefs(); };
    $("tvoName").onchange = function () { prefs = clean(Object.assign(prefs, { name: this.value })); this.value = prefs.name; savePrefs(); };
    $("tvoPre").onchange = function () { prefs.pre = num(this.value, DEF.pre, 0, 10); this.value = prefs.pre; savePrefs(); where(); };
    $("tvoLat").onchange = function () { prefs.lat = this.value === "" ? null : num(this.value, 0, 0, 1000); savePrefs(); $("tvoLatAuto").textContent = "(auto: " + autoLat() + " ms)"; };
    $("tvoRec").onclick = function () { record(); };
    $("tvoStop").onclick = function () { stop(); };
    $("tvoDiscard").onclick = function () { stop(true); };
    $("tvoClose").onclick = function () { dlg.close(); };
  }
  function micErr(e) {
    var n = e && e.name;
    say(n === "NotAllowedError" ? "The microphone was not allowed - allow it for this page (the 🔒 / site settings) and open 🎙 again"
      : n === "NotFoundError" ? "No microphone was found - plug one in, then pick it under Input" : "The microphone could not be opened: " + (e && e.message || e), true);
  }
  /** o: {track: an index into tl.audio} (the Mixer's 🎙) */
  function open(o) {
    if (!ready()) return null;
    if (!dlg) build();
    if (o && typeof o.track === "number") { prefs.track = o.track; savePrefs(); }
    trackOpts(); where();
    $("tvoLatAuto").textContent = "(auto: " + autoLat() + " ms)";
    dlg.open();
    if (!R && !mon) openMic().then(function () { if (!R) say("Ready - ⏺ Record (the timeline plays from the pre-roll; speak at the count of 0)"); }, micErr);
    return dlg;
  }

  /* ---------------- recording */
  function fmt(s) { s = Math.max(0, s); return Math.floor(s / 60) + ":" + (s % 60).toFixed(1).padStart(4, "0"); }
  function ui(on) {
    $("tvoRec").hidden = on; $("tvoStop").hidden = !on; $("tvoDiscard").hidden = !on;
    ["tvoDev", "tvoTrack", "tvoPre", "tvoLat", "tvoName"].forEach(function (id) { var e = $(id); if (e) e.disabled = on; });
    var b = $("tlVoBtn"); if (b) { b.classList.toggle("rec", on); b.style.color = on ? "#ff6b6b" : ""; }
  }
  function keys(e) {
    if (!R || R.stopping) return;
    if (e.key === " " || e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); stop(); }
  }
  function tick() {
    var r = R; if (!r || r.stopping) return;
    r.raf = requestAnimationFrame(tick);
    var el = (performance.now() - r.t0) / 1000, t = r.plan.from + el, left = r.plan.pre - el;
    var tm = $("tvoTime");
    if (tm) { tm.textContent = left > 0 ? "… " + Math.ceil(left) : "⏺ " + fmt(t - r.plan.start); tm.style.color = left > 0 ? "var(--tiger,#f59e2c)" : "#ff6b6b"; }
    if (r.plan.stopAt != null && t >= r.plan.stopAt + 0.15) stop();
  }
  function record() {
    if (R || !dlg) return Promise.resolve(null);
    var go = mon && mon.stream && mon.stream.active ? Promise.resolve(mon.stream) : openMic();
    var MR = window.MediaRecorder;
    if (!MR) { say("This browser cannot record sound (no MediaRecorder)", true); return Promise.resolve(null); }
    var p = where(), mime = pickMime(MR);
    var r = R = { plan: p, mime: mime, chain: Promise.resolve(), failed: null, lat: latMs() };
    ui(true); say("Getting ready…");
    return go.then(function (st) {
      if (!st) throw new Error("the microphone is not open");
      r.stream = st;
      return post("/api/vorec/start?type=" + encodeURIComponent(mime || "audio/webm"));
    }).then(function (j) {
      if (R !== r) { post("/api/vorec/" + j.id + "/cancel").catch(function () {}); return null; }
      r.id = j.id;
      var o = { audioBitsPerSecond: 256000 }; if (mime) o.mimeType = mime;
      r.rec = new MR(r.stream, o);
      r.rec.ondataavailable = function (e) {
        if (!e.data || !e.data.size || r.failed) return;
        var part = e.data;
        r.chain = r.chain.then(function () { return post("/api/vorec/" + r.id + "/chunk", part); }).catch(function (err) {
          if (!r.failed) { r.failed = err; say("Recording stopped - a piece did not reach the app: " + err.message, true); stop(); }
        });
      };
      r.rec.onstop = function () { finish(r); };
      // the timeline: lift in / out + loop (the pre-roll plays from before the in mark), mute the target, play from the pre-roll
      var C = TlCanvas;
      r.keep = { sel: tl.sel || null, loop: !!C.state.loop, muted: null };
      tl.sel = null; C.state.loop = false;
      var wi = wanted(tl.audio, prefs.track);
      if (prefs.muteT && wi >= 0) { r.keep.muted = { L: tl.audio[wi], was: !!tl.audio[wi].muted }; tl.audio[wi].muted = true; }
      if (C.state.playing) C.pause();
      if (typeof tlSeek === "function") tlSeek(p.from); else C.go(p.from);
      var end = 0; try { end = typeof sceneEnd === "function" ? +sceneEnd() || 0 : 0; } catch (e) { end = 0; }
      r.rec.start(250);
      r.t0 = performance.now();
      if (prefs.play && (!end || p.from < end - 0.05)) C.play(1);
      window.addEventListener("keydown", keys, true);   // window: static/spaceplay.js stops Space there first (it pauses the canvas)
      say(p.pre > 0 ? "Recording - speak when the count reaches 0" : "Recording…");
      tick();
      return r;
    }).catch(function (e) {
      if (R === r) R = null;
      ui(false); restore(r);
      if (r.id) post("/api/vorec/" + r.id + "/cancel").catch(function () {});
      if (e && e.name) micErr(e); else say("Recording could not start: " + (e && e.message || e), true);
      return null;
    });
  }
  function restore(r) {
    if (!r || !r.keep || r.restored) return;
    r.restored = true;
    try { if (TlCanvas.state.playing) TlCanvas.pause(); } catch (e) { /* not there */ }
    tl.sel = r.keep.sel; TlCanvas.state.loop = r.keep.loop;
    if (r.keep.muted) r.keep.muted.L.muted = r.keep.muted.was;
  }
  function stop(discard) {
    var r = R; if (!r || r.stopping) return;
    r.stopping = true; r.discard = !!discard; r.t1 = performance.now();
    window.removeEventListener("keydown", keys, true);
    if (r.raf) cancelAnimationFrame(r.raf);
    restore(r);
    try { if (r.rec && r.rec.state !== "inactive") r.rec.stop(); else finish(r); } catch (e) { finish(r); }
  }
  function finish(r) {
    if (r.done) return r.finished; r.done = true;
    var p = r.plan, len = p.stopAt != null ? Math.max(0, p.stopAt - p.start) : 0;
    say(r.discard ? "Discarding…" : "Making the take…");
    r.finished = r.chain.then(function () {
      if (r.discard || r.failed || !r.id) return r.id ? post("/api/vorec/" + r.id + "/cancel").then(function () { return null; }) : null;
      var q = "lead=" + lead(p.pre, r.lat) + "&len=" + len.toFixed(3) + "&name=" + encodeURIComponent(prefs.name) + "&mono=" + (prefs.mono ? 1 : 0);
      return post("/api/vorec/" + r.id + "/finish?" + q).then(function (j) { return place(j, r); });
    }).catch(function (e) { say("The take could not be saved: " + (e && e.message || e), true); return null; })
      .then(function (res) {
        if (R === r) R = null;
        ui(false); if ($("tvoTime")) { $("tvoTime").textContent = "0:00.0"; $("tvoTime").style.color = ""; }
        if (r.discard) say("Discarded - nothing was added");
        last = res; return res;
      });
    return r.finished;
  }
  function place(j, r) {
    var p = r.plan, n = takeNo(tl.audio), d = +j.duration || 0;
    var tg = target(tl.audio, prefs.track === "auto" ? undefined : prefs.track, p.start, p.start + d), i = tg.index;
    if (i < 0) { tl.audio.push(mkLayer(tg.name)); i = tl.audio.length - 1; }
    var c = clipOf(j, p.start, n);
    tl.audio[i].clips.push(c);
    if (typeof tlSave === "function") tlSave();
    if (typeof renderTimeline === "function") renderTimeline();
    if (typeof tlSeek === "function") tlSeek(p.start); else TlCanvas.go(p.start);
    TlCanvas.mark();
    trackOpts(); where();
    var pk = j.peak == null ? "" : " - peak " + j.peak.toFixed(1) + " dB";
    var msg = "🎙 Take " + n + " on " + tl.audio[i].name + ": " + d.toFixed(1) + " s at " + p.start.toFixed(2) + " s" + pk
      + (tg.moved ? " (a take was already there - this one went on " + tl.audio[i].name + ")" : "")
      + (j.clipped ? " ⚠ it CLIPPED - turn the microphone down and record again" : j.silent ? " ⚠ it is SILENT - check the microphone" : "");
    say(msg, !!(j.clipped || j.silent));
    return { track: i, clip: c, take: j };
  }

  function mixerHook() {
    // 🎙 on each sound track's strip in the 🎚 Mixer (the strips are repainted - delegate on the dialog)
    var host = $("tlMixerDlg");
    if (!host) { setTimeout(mixerHook, 800); return; }
    if (host.dataset.vo) return; host.dataset.vo = "1";
    var add = function () {
      Array.prototype.forEach.call(host.querySelectorAll('.mx-s[data-lk^="a:"] .mx-b'), function (b) {
        if (b.querySelector(".mx-vo")) return;
        var x = document.createElement("button"); x.type = "button"; x.className = "ghost mx-vo"; x.textContent = "🎙";
        x.title = "🎙 Record a voice-over onto this track (at the position marker)";
        x.onclick = function () { open({ track: +b.closest(".mx-s").dataset.lk.slice(2) }); };
        b.appendChild(x);
      });
    };
    new MutationObserver(add).observe(host, { childList: true, subtree: true }); add();
  }
  function boot() {
    if (!ready()) { setTimeout(boot, 300); return; }
    TlDlg.button("tlVoBtn", "🎙", "Voice-over: record the microphone onto the timeline at the position marker, while it plays", function () { open(); });
    mixerHook();
  }
  root.TlVoRec = Object.assign({ open: open, record: record, stop: stop, prefs: function () { return prefs; },
    recording: function () { return !!R; }, last: function () { return last; }, _r: function () { return R; } }, pure);
  boot();
})(typeof window !== "undefined" ? window : this);
