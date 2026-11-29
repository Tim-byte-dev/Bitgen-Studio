/* bitGen Studio — ext/timelinedock/tlcodec.js (3.39.0, EDITOR-GAP Round 3 item 2): 🎞 FRAME-EXACT PLAYBACK through
 * WebCodecs (window.TlCodec).
 * The preview used to take every video picture from a <video> element: a seek waited for the element to get there (238 ms
 * p50 on Tim's PC) and could land a frame off; playing several 4K streams went through each element's own pipeline. Now an
 * MP4 / MOV clip is decoded by the browser's VideoDecoder (the graphics card where the browser can):
 *   - the file's index is read once per file (static/mp4demux.js - the moov box only, by byte ranges)
 *   - each clip has its own decoder and a few pictures around the playhead; the canvas asks frame(c, url, t) for the picture
 *     at media time t and draws the VideoFrame (canvas.js box) - 2D drawImage or the GPU compositor's texImage2D
 *   - a SEEK decodes from the keyframe before t to the frame at t and nothing past a few frames: the RIGHT frame, every time
 *   - PLAYING feeds the decoder ahead of the playhead (half a second, a few pictures - 4K holds fewer) and lets go of the
 *     pictures behind it
 *   - the clip's SOUND plays from an audio-only element of the same file (canvas.js syncMedia) - the <video> element is
 *     paused, so the picture is not decoded twice
 * Anything it cannot do falls back to the <video> path as before, per file: no VideoDecoder, not MP4 / MOV (WebM),
 * a codec this browser cannot decode (HEVC without the graphics card's support), a decode error, a server without byte
 * ranges; and per moment: playing backwards, a ramped / reversed clip, faster than 2x (canvas.js codecOk).
 * 🎞 on the transport: off → still pictures (the default) → + playing (this computer: localStorage "h3.codec" 0 / 1 / play).
 * Pure helpers (plan / frameAt / keyOf / batch) are exported for scripts/test-codec-33900.js. */
(function (root) {
  "use strict";
  var Mp4 = (root && root.H3Mp4) || (typeof require === "function" ? require("../../static/mp4demux.js") : null);

  /* ------------------------------------------------------------------ pure: the plan of a track */
  /** decode-order times (µs) + presentation order + the keyframe before each sample */
  function plan(track) {
    var n = track.count, T = Mp4.times(track), us = new Float64Array(n), i;
    for (i = 0; i < n; i++) us[i] = Math.round(T[i] * 1e6);
    var pres = new Array(n); for (i = 0; i < n; i++) pres[i] = i;
    pres.sort(function (a, b) { return us[a] - us[b] || a - b; });
    var presDec = new Int32Array(n), presUs = new Float64Array(n);
    for (i = 0; i < n; i++) { presDec[i] = pres[i]; presUs[i] = us[pres[i]]; }
    var key = new Int32Array(n), k = 0, nextKey = new Int32Array(n);
    for (i = 0; i < n; i++) { if (track.sync[i]) k = i; key[i] = k; }
    k = n; for (i = n - 1; i >= 0; i--) { nextKey[i] = k; if (track.sync[i]) k = i; }
    var fd = n > 1 ? (presUs[n - 1] - presUs[0]) / (n - 1) : 40000;      // the average frame duration (µs)
    return { n: n, us: us, presDec: presDec, presUs: presUs, key: key, nextKey: nextKey, frameUs: fd > 0 ? fd : 40000 };
  }
  /** the presentation index of the picture shown at media time t (s): the last one starting at or before t (1 ms grace) */
  function frameAt(P, t) {
    var x = Math.round(t * 1e6) + 1000, lo = 0, hi = P.n - 1;
    if (!(P.n > 0)) return -1;
    if (x < P.presUs[0]) return 0;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (P.presUs[mid] <= x) lo = mid; else hi = mid - 1; }
    return lo;
  }
  /** the samples [from, to) to fetch with one byte range: from the keyframe of d to the next keyframe, at most maxB bytes */
  function batch(track, P, d, maxB) {
    var from = P.key[d], to = Math.max(d + 1, P.nextKey[d]), lo = Infinity, hi = 0, i;
    for (i = from; i < to; i++) {
      var a = track.offset[i], b = a + track.size[i];
      if (i > d && hi - lo > maxB && Math.max(hi, b) - Math.min(lo, a) > maxB) { to = i; break; }
      if (a < lo) lo = a; if (b > hi) hi = b;
    }
    return { from: from, to: to, off: lo, end: hi };
  }

  var api = { plan: plan, frameAt: frameAt, batch: batch };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (!root || typeof root.document === "undefined") return;

  /* ------------------------------------------------------------------ the browser part */
  // 3.39.1: PAINT counts the canvas's paints (paint()); a reader remembers the last paint that asked it for a picture - one
  // no longer on screen neither repaints the canvas nor keeps decoding (the playhead left it: scrolling the layers was
  // 6 frames late on the 2-minute stress project, every late picture of the clips left behind repainting the preview)
  var PAINT = 0;
  var SRC = new Map(), RD = new Map(), onReady = null, MAXB = 24 * 1024 * 1024, HEAD = 256 * 1024;
  /* the MODE (this computer - localStorage "h3.codec"): "0" off; "1" (the default) the STILL picture - paused, a seek, a
     scrub, a frame step: the exact frame; "play" also PLAYING through the decoder. Playing stays on the <video> elements by
     default: in the 3.39.0 test container (2 cores, no GPU) the decoder delivered about one picture per paint while the page
     painted, where the <video> kept up - scripts/perf-harness.js --decoder play measures it on a real PC */
  function mode() { var m = "1"; try { m = root.localStorage.getItem("h3.codec") || "1"; } catch (e) { /* private */ } return m === "0" ? "off" : m === "play" ? "play" : "still"; }
  function enabled() { return mode() !== "off"; }
  function supported() { return typeof root.VideoDecoder === "function" && typeof root.EncodedVideoChunk === "function"; }
  function on() { return enabled() && supported(); }
  function playing() { return on() && mode() === "play"; }
  function say(m) { try { if (typeof root.logLine === "function") root.logLine("[decoder] " + m); } catch (e) { /* quiet */ } }
  function repaint() { if (onReady) try { onReady(); } catch (e) { /* the canvas */ } }

  /* one FILE: its index, its decoder configuration and the bytes fetched lately */
  function getRange(url, a, b) {
    return fetch(url, { headers: { Range: "bytes=" + a + "-" + (b - 1) } }).then(function (r) {
      if (r.status !== 206) throw new Error("no byte ranges (" + r.status + ")");
      var cr = r.headers.get("Content-Range") || "", tot = +(cr.split("/")[1] || 0);
      return r.arrayBuffer().then(function (ab) { return { u8: new Uint8Array(ab), total: tot }; });
    });
  }
  function source(url) {
    var s = SRC.get(url);
    if (s) return s;
    s = { url: url, state: "loading", bufs: [], used: Date.now() };
    SRC.set(url, s);
    // the first 256 KB in one request: a file written for streaming (ffmpeg +faststart, most cameras) has its index there -
    // the box headers and the moov are read from it; one at the end costs a request or two more
    getRange(url, 0, HEAD).then(function (h) {
      if (!h.total) throw new Error("no file size");
      return Mp4.open(function (o, l) { return o + l <= h.u8.length ? Promise.resolve(h.u8.subarray(o, o + l)) : getRange(url, o, o + l).then(function (x) { return x.u8; }); }, h.total);
    }).then(function (info) {
      var t = info.video;
      if (!t) throw new Error("no video track");
      // NOT optimizeForLatency: on a software decoder it turns off frame threading - a 4K keyframe stretch decoded 4x slower
      // (939 vs 237 ms for 30 frames, measured in 3.39.0); a seek is throughput (key -> the frame), playing runs ahead anyway
      var cfg = { codec: t.codec, codedWidth: t.width, codedHeight: t.height };
      if (t.description) cfg.description = t.description;
      return VideoDecoder.isConfigSupported(cfg).then(function (r) {
        if (!r || !r.supported) throw new Error(t.codec + " is not decoded by this browser");
        s.track = t; s.P = plan(t); s.cfg = cfg; s.state = "ready"; repaint();
      });
    }).catch(function (e) {
      s.state = "no"; s.why = String(e && e.message || e);
      say(decodeURIComponent(url.split("/").pop().split("?")[0]) + " plays through the browser's video element: " + s.why);
      repaint();
    });
    return s;
  }
  /** the bytes of sample i (a view into the batch fetched with it) */
  function bytes(s, i) {
    var t = s.track, a = t.offset[i], b = a + t.size[i];
    for (var k = 0; k < s.bufs.length; k++) { var B = s.bufs[k]; if (B.u8 && a >= B.off && b <= B.end) { B.used = Date.now(); return Promise.resolve(B.u8.subarray(a - B.off, b - B.off)); } }
    for (k = 0; k < s.bufs.length; k++) { var W = s.bufs[k]; if (W.p && a >= W.off && b <= W.end) return W.p.then(function () { return bytes(s, i); }); }
    var bt = batch(t, s.P, i, MAXB), nb = { off: bt.off, end: bt.end, used: Date.now() };
    nb.p = getRange(s.url, bt.off, bt.end).then(function (x) { nb.u8 = x.u8; nb.p = null; });
    s.bufs.push(nb);
    if (s.bufs.length > 4) { s.bufs.sort(function (x, y) { return (y.p ? 1e15 : y.used) - (x.p ? 1e15 : x.used); }); s.bufs.length = 4; }
    return nb.p.then(function () { return bytes(s, i); }, function (e) { s.bufs = s.bufs.filter(function (q) { return q !== nb; }); throw e; });
  }

  /* one CLIP: a decoder + the pictures around its playhead */
  function reader(c, s) {
    var r = RD.get(c);
    if (r && r.s === s && !r.dead) return r;
    if (r) drop(c);
    r = { s: s, paint: PAINT, frames: [], next: -1, base: -1, outMax: -Infinity, goal: null, cur: 0, used: Date.now(), gen: 0, pumping: false };
    r.dec = new VideoDecoder({
      output: function (f) { put(r, f); },
      error: function (e) { r.dead = true; s.state = "no"; s.why = "decode error: " + (e && e.message || e); say(s.why); repaint(); }
    });
    RD.set(c, r);
    return r;
  }
  function drop(c) {
    var r = RD.get(c); if (!r) return;
    r.dead = true; r.frames.forEach(function (f) { try { f.close(); } catch (e) { /* closed */ } }); r.frames = [];
    try { if (r.dec.state !== "closed") r.dec.close(); } catch (e) { /* closed */ }
    RD.delete(c);
  }
  /** a decoded picture arrives: kept in order; the ones behind the playhead let go (never during a paint - this is a task) */
  function put(r, f) {
    if (r.dead) { f.close(); return; }
    try { f.width = f.displayWidth; f.height = f.displayHeight; } catch (e) { /* the canvas reads width / height */ }
    var ts = f.timestamp, i = r.frames.length;
    while (i > 0 && r.frames[i - 1].timestamp > ts) i--;
    if (i > 0 && r.frames[i - 1].timestamp === ts) { r.frames[i - 1].close(); r.frames[i - 1] = f; }
    else r.frames.splice(i, 0, f);
    if (ts > r.outMax) r.outMax = ts;
    trim(r);
    if (r.wake) { var w = r.wake; r.wake = null; w(); }
    // a still picture repaints ONCE - when its exact frame arrives (not for every picture decoded on the way from the
    // keyframe); playing repaints as the pictures near the playhead come
    if (r.paint >= PAINT - 1 && (ts === r.want || (r.goal && r.goal.play && Math.abs(ts - r.cur) < 4 * r.s.P.frameUs))) repaint();
  }
  function trim(r) {
    var F = r.frames, shown = -1;
    for (var i = 0; i < F.length; i++) if (F[i].timestamp <= r.cur + 1000) shown = i;
    if (shown > 0) { for (i = 0; i < shown; i++) F[i].close(); F.splice(0, shown); }
    // pictures far past the playhead (left from before a jump back) go; the ones just ahead are what playing needs next -
    // never thrown away (that would mean decoding their keyframe's stretch again)
    while (F.length > 1 && F[F.length - 1].timestamp > r.cur + 1000000) F.pop().close();
  }
  function cap4(r) { var t = r.s.track; return t.width * t.height > 2600000 ? 4 : 8; }
  function ahead(r) { var n = 0; for (var i = 0; i < r.frames.length; i++) { var d = r.frames[i].timestamp - r.cur; if (d > 1000 && d < 1000000) n++; } return n; }
  function restart(r, key) {
    r.gen++;
    // a new run: the picture nearest the playhead stays (shown while the right one is decoded) and so do the ones just ahead
    // of it - a paused seek decoded a few past the frame asked for, and ▶ right after it starts from the keyframe again: they
    // are shown while the decoder gets back there (the same picture decoded again replaces its copy)
    var F = r.frames, keep = null;
    for (var i = 0; i < F.length; i++) if (!keep || Math.abs(F[i].timestamp - r.cur) < Math.abs(keep.timestamp - r.cur)) keep = F[i];
    var n = 0;   // at most 3 ahead: the decoder hands out its pictures from a small pool and STALLS while too many are held
    r.frames = F.filter(function (f) { var ok = f === keep || (keep && f.timestamp > keep.timestamp && f.timestamp - r.cur < 250000 && ++n <= 3); if (!ok) f.close(); return ok; });
    try { if (r.dec.state === "configured") r.dec.reset(); r.dec.configure(r.s.cfg); }
    catch (e) { r.dead = true; r.s.state = "no"; r.s.why = String(e.message || e); repaint(); return false; }
    r.base = key; r.next = key; r.outMax = -Infinity; r.restarts = (r.restarts || 0) + 1;
    return true;
  }
  function sleep(r, ms) { return new Promise(function (res) { r.wake = res; setTimeout(function () { if (r.wake === res) r.wake = null; res(); }, ms); }); }
  /** feed the decoder toward the goal: from the keyframe when the stream cannot continue; flush for a still picture */
  function pump(r) {
    if (r.pumping || r.dead) return;
    r.pumping = true;
    var s = r.s, P = s.P, t = s.track;
    function loop() {
      if (r.goal && r.paint < PAINT - 2) r.goal = null;   // off the screen: the old target is dropped
      if (r.dead || !r.goal) { r.pumping = false; return; }
      var g = r.goal, key = P.key[g.d], gen = r.gen;
      var have = r.frames.some(function (f) { return f.timestamp === g.us; });
      if (have && !g.play) { if (r.goal === g) r.goal = null; r.pumping = false; return; }
      var stillComing = r.next > g.d && g.us > r.outMax;    // fed, not out yet
      var cont = r.next >= 0 && r.base <= key && key <= r.next && (have || stillComing || r.next <= g.d);
      // playing needs the stream running even when this picture is already here (▶ right after a seek: the seek's flush ended
      // the stream - without this the few pictures it left played out and then it stalled)
      if (!cont && (g.play || !have) && !restart(r, key)) { r.pumping = false; return; }
      var end = Math.min(P.n - 1, g.play ? g.d + g.ahead : Math.max(g.d, Math.min(g.d + 3, P.nextKey[key] - 1)));
      function feed() {
        if (r.dead) { r.pumping = false; return; }
        if (r.gen !== gen || r.goal !== g) return loop();
        if (r.next < 0 || r.next > end) return done();
        // the decoded pictures ahead are capped (memory, and a hardware decoder stalls when too many are held); the queue of
        // chunks is not - it only drains between the page's tasks, and a busy page held to 3 fell a frame behind each paint
        if (g.play && (r.dec.decodeQueueSize > 16 || ahead(r) >= cap4(r) || r.frames.length > cap4(r))) return sleep(r, 20).then(feed);
        var i = r.next;
        return bytes(s, i).then(function (u8) {
          if (r.dead) { r.pumping = false; return; }
          if (r.gen !== gen || r.next !== i) return loop();
          r.dec.decode(new EncodedVideoChunk({ type: t.sync[i] ? "key" : "delta", timestamp: P.us[i], data: u8 }));
          r.next = i + 1;
          return feed();
        });
      }
      function done() {
        var stuck = !r.frames.some(function (f) { return f.timestamp === g.us; });
        if (!g.play || r.next >= P.n) {
          if (!stuck && g.play) { r.pumping = false; return; }
          // a still picture (or the end of the file): flush - the decoder hands over what it holds; the next feed starts at a key
          return r.dec.flush().then(function () { r.next = -1; r.base = -1; }, function () { /* reset meanwhile */ }).then(function () {
            if (r.goal === g) r.goal = null;
            return loop();
          });
        }
        r.pumping = false;
      }
      return feed();
    }
    Promise.resolve().then(loop).catch(function (e) {
      r.pumping = false;
      if (r.dead) return;
      r.dead = true; s.state = "no"; s.why = String(e && e.message || e); say(s.why); repaint();
    });
  }

  /** the picture for clip c (playing file url) at media time t: a VideoFrame (width / height set), or null while the first
   *  one is decoded; undefined = this file is not decoded here (the caller uses its <video>) */
  function frame(c, url, t, playing, rate) {
    if (!on()) return undefined;
    var s = source(url);
    s.used = Date.now();
    if (s.state !== "ready") return undefined;
    var r = reader(c, s);
    if (r.dead) return undefined;
    r.used = Date.now(); r.paint = PAINT;
    var P = s.P, k = frameAt(P, t), d = P.presDec[k], us = P.presUs[k];
    r.cur = us; r.want = us;
    var aheadUs = 500000 * Math.max(1, Math.abs(rate || 1));
    var g = r.goal;
    if (!g || g.d !== d || g.play !== !!playing) {
      var have = r.frames.some(function (f) { return f.timestamp === us; });
      if (!have || playing) {
        var n = 0; while (d + n + 1 < P.n && P.us[d + n + 1] - us < aheadUs && n < 64) n++;
        r.goal = { d: d, us: us, play: !!playing, ahead: playing ? Math.max(2, n) : 0 };
        if (!have || r.next - 1 < d + r.goal.ahead) pump(r);
      }
    }
    // the exact picture, else the nearest one before it (held while the right one is decoded), else the first after
    var F = r.frames, best = null;
    for (var i = 0; i < F.length; i++) { if (F[i].timestamp <= us) best = F[i]; else { if (!best) best = F[i]; break; } }
    r.last = best ? best.timestamp : null; r.exact = !!best && best.timestamp === us;
    return best;
  }
  /** read the index of these files now (the canvas: the files near the playhead) - the first seek into one is then only
   *  its decode; at most 8 new files a call */
  function warm(urls) { if (!on()) return; var n = 0; for (var i = 0; i < urls.length && n < 8; i++) if (!SRC.has(urls[i])) { source(urls[i]); n++; } }
  /** start decoding a clip before it is on screen (a cut coming up while playing) */
  function prime(c, url, t) { frame(c, url, t, true, 1); }
  /** true when the picture of this file comes from here (its index read and its codec decodable) - starts the check */
  function ready(url) { if (!on()) return false; var s = source(url); return s.state === "ready"; }
  function state(url) { var s = SRC.get(url); return s ? { state: s.state, why: s.why || "", codec: s.track && s.track.codec || "" } : { state: "none" }; }
  /** what the canvas drew for clip c: the picture's time, whether it was the exact one */
  function info(c) { var r = RD.get(c); return r ? { last: r.last, want: r.want, exact: !!r.exact, frames: r.frames.length, restarts: r.restarts || 0, url: r.s.url } : null; }
  function stats() { var o = { files: 0, ready: 0, fallback: 0, decoders: RD.size, frames: 0 }; SRC.forEach(function (s) { o.files++; if (s.state === "ready") o.ready++; if (s.state === "no") o.fallback++; }); RD.forEach(function (r) { o.frames += r.frames.length; }); return o; }
  function setMode(m) { m = m === "off" || m === "0" ? "0" : m === "play" ? "play" : "1"; try { root.localStorage.setItem("h3.codec", m); } catch (e) { /* private */ } if (m === "0") RD.forEach(function (_, c) { drop(c); }); repaint(); return mode(); }
  function setOn(v) { return setMode(v ? "1" : "0"); }
  /** the picture this clip's decoder holds nearest its playhead (nothing decoded for it): drawn while its <video> catches up
   *  at ▶ - instead of a black frame */
  function held(c, url) {
    var r = RD.get(c); if (!r || r.dead || r.s.url !== url || !r.frames.length) return null;
    var best = r.frames[0]; for (var i = 1; i < r.frames.length; i++) if (Math.abs(r.frames[i].timestamp - r.cur) < Math.abs(best.timestamp - r.cur)) best = r.frames[i];
    return best;
  }
  function forget(url) { SRC.delete(url); RD.forEach(function (r, c) { if (r.s.url === url) drop(c); }); }

  // clips not asked for 3 s let their decoder go; files idle 20 s their bytes
  setInterval(function () {
    var now = Date.now();
    RD.forEach(function (r, c) { if (now - r.used > 3000) drop(c); });
    SRC.forEach(function (s) { if (now - s.used > 20000) s.bufs = s.bufs.filter(function (b) { return !!b.p; }); });
  }, 1000);

  /* the transport's 🎞 button (beside GPU - ext/timelinedock/tlrender.js) */
  function button() {
    var gp = document.getElementById("tlCGpu");
    if (!gp || document.getElementById("tlCCodec")) return !!gp;
    var b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.id = "tlCCodec"; b.textContent = "🎞";
    b.style.cssText = "font:600 .62rem var(--mono,monospace);padding:0 4px";
    var paint = function () {
      var st = stats(), live = on(), m = mode();
      b.classList.toggle("on", live); b.style.opacity = live ? "1" : ".5"; b.textContent = m === "play" ? "🎞▶" : "🎞";
      b.title = !supported() ? "Frame-exact decoder: this browser has no WebCodecs - the video elements draw the clips"
        : "Frame-exact decoder " + (m === "off" ? "OFF - the video elements draw the clips" : m === "play" ? "ON for still pictures AND playing" : "ON for still pictures (paused, seeks, scrubbing, frame steps); playing uses the video elements") +
          " - MP4 / MOV clips decoded with WebCodecs: the exact frame" +
          (live && st.files ? " (" + st.ready + " of " + st.files + " file(s) here" + (st.fallback ? ", " + st.fallback + " through the video element" : "") + ")" : "") + " - click: off → still pictures → + playing";
    };
    b.onclick = function () { var m = mode(); setMode(m === "off" ? "1" : m === "still" ? "play" : "0"); paint(); };
    b.onmouseenter = paint;
    gp.parentNode.insertBefore(b, gp.nextSibling);
    paint();
    return true;
  }
  (function boot() { if (!button()) setTimeout(boot, 400); })();

  Object.assign(api, { on: on, supported: supported, enabled: enabled, setOn: setOn, mode: mode, setMode: setMode, playing: playing, held: held, frame: frame, prime: prime, ready: ready,
    state: state, info: info, stats: stats, forget: forget, drop: drop, warm: warm,
    paint: function () { PAINT++; },   // 3.39.1: the canvas, once per paint
    setReady: function (fn) { onReady = fn; } });   // the canvas's repaint, called when a picture it waits for arrives
  root.TlCodec = api;
})(typeof window !== "undefined" ? window : null);
