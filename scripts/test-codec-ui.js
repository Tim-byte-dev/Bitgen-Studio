#!/usr/bin/env node
// bitGen Studio 3.39.0 - EDITOR-GAP Round 3 item 2: 🎞 FRAME-EXACT PLAYBACK (ext/timelinedock/tlcodec.js + static/mp4demux.js)
// in the real page against the running app (H3_E2E=1 node misc/server.js on :8311).
// The test video says which frame it is: 7 bars, black / white = the bits of the frame number (30 fps, H.264 with B-frames,
// a keyframe every 24 frames - so a seek has to decode from a keyframe and reorder). Checked:
//   - seeks: the canvas's own composite (TlCanvas.paintComp) shows EXACTLY frame k at every k / 30 (in the middle of a frame)
//     - forwards, backwards, across keyframes, the last frame; the clip's <video> element is never seeked
//   - playing: the decoder's pictures move on, the GPU compositor draws them, the <video> stays paused (not decoded twice)
//     and the sound comes from the audio-only element; pausing stops it
//   - a WebM clip falls back to its <video> (and still draws); 🎞 off -> the <video> path for the MP4 too; 🎞 on the transport
"use strict";
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const P = "zz_codec_ui";
let PASS = 0, FAIL = 0;
const check = (n, ok, got) => { if (ok) { PASS++; console.log("PASS:", n); } else { FAIL++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };
const api = async (u, body) => { const r = await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return r.json(); };

const BARS = "geq=lum='255*mod(floor(N/pow(2,floor(X/(W/7)))),2)':cb=128:cr=128";
function media(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const src = ["-f", "lavfi", "-i", "color=black:s=448x252:r=30:d=4", "-f", "lavfi", "-i", "sine=f=440:d=4"];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...src, "-vf", BARS, "-c:v", "libx264", "-preset", "medium", "-crf", "12", "-bf", "3", "-g", "24",
    "-keyint_min", "24", "-sc_threshold", "0", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", path.join(dir, "bars.mp4")]);
  execFileSync("ffmpeg", ["-v", "error", "-y", ...src, "-vf", BARS, "-c:v", "libvpx-vp9", "-crf", "20", "-b:v", "0", "-g", "24", "-c:a", "libopus", "-shortest", path.join(dir, "bars.webm")]);
}

(async () => {
  await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
  const PD = path.join(ROOT, "projects", P);
  media(path.join(PD, "video"));
  const clip = (name, start) => ({ name, src: "video", in: 0, out: 4, dur: 4, start, opacity: 1 });
  const tl = { video: [clip("bars.mp4", 0), clip("bars.webm", 4)], v1: { name: "V1", opacity: 1, volume: 1, visible: true, solo: false, muted: false },
               vlayers: [], audio: [], images: [], markers: { ff: null, lf: null, refs: [] }, sel: null, selLayer: null, seqMarkers: [], captions: [] };
  await api("/api/timelines/main", { tl, activate: true });
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 200)));
  await p.addInitScript(() => { try { localStorage.removeItem("h3.codec"); } catch (e) { /* first visit */ } });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlCodec && window.H3Mp4 && typeof tlSwitch === "function", null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    const R = await p.evaluate(async () => {
      const out = {};
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      await tlSwitch("main");
      const c = tl.video[0], w = tl.video[1], S = TlCanvas.state;
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const url = "/passets/video/bars.mp4";
      for (let i = 0; i < 100 && !TlCodec.ready(url) && TlCodec.state(url).state !== "no"; i++) await sleep(100);
      out.state = TlCodec.state(url); out.on = TlCodec.on();
      const cv = document.createElement("canvas"); cv.width = S.W; cv.height = S.H; const g = cv.getContext("2d", { willReadFrequently: true });
      out.size = [S.W, S.H];
      // the frame number the picture shows (the 7 bars' middles)
      const read = () => { const im = g.getImageData(0, 0, S.W, S.H).data; let n = 0;
        for (let k = 0; k < 7; k++) { const x = Math.floor((k + 0.5) * S.W / 7), y = Math.floor(S.H / 2), o = (y * S.W + x) * 4; if (im[o] > 128) n |= 1 << k; } return n; };
      const shown = async (t, exact, cc) => { cc = cc || c; TlCanvas.go(t);
        for (let i = 0; i < 150; i++) { TlCanvas.paintComp(g, t); const inf = TlCodec.info(cc);
          if (exact ? inf && inf.exact : (() => { const v = TlCanvas.box(cc, "v1", t).src; return v.readyState >= 2 && !v.seeking && Math.abs(v.currentTime - TlCanvas.vidAt(cc, t)) < 0.02; })()) break;
          await sleep(20); }
        TlCanvas.paintComp(g, t); return read(); };
      const ks = [0, 1, 2, 5, 13, 23, 24, 25, 47, 61, 119, 70, 3, 96, 95, 48, 30, 31, 32];
      const v0 = TlCanvas.box(c, "v1", 1).src; let vseeks = 0; v0.addEventListener("seeking", () => vseeks++);
      out.seeks = []; const ts = [];
      for (const k of ks) { const t0 = performance.now(); out.seeks.push([k, await shown((k + 0.5) / 30, true)]); ts.push(performance.now() - t0); }
      ts.sort((a, b) => a - b); out.seekP50 = Math.round(ts[Math.floor(ts.length / 2)]);
      const v = TlCanvas.box(c, "v1", 1).src;
      out.video = { preload: v.preload, seeks: vseeks, same: v === v0 };
      await sleep(700); out.parked = +v.currentTime.toFixed(3);   // parked at the last still picture (32.5 / 30 s)
      out.stats1 = TlCodec.stats();
      // PLAYING, the default: the <video> element plays (as before 3.39.0), its own sound
      const playFor = async (ms, pick) => { const seen = new Set(); TlCanvas.go(0.2); TlCanvas.draw(); await sleep(600);
        TlCanvas.play(1); await new Promise((res) => { const until = performance.now() + ms; (function f() { const k = pick(); if (k != null) seen.add(k); if (performance.now() < until) requestAnimationFrame(f); else res(); })(); });
        return seen.size; };
      const vidPic = () => { const vv = TlCanvas.box(c, "v1", S.t).src; return vv.readyState >= 2 ? Math.round(vv.currentTime * 30) : null; };
      out.defSeen = await playFor(1500, vidPic);
      out.defPlay = { videoPlaying: !v.paused, codecOk: TlCanvas.codecOk(c), sound: !!TlCanvas.sound(c) && !TlCanvas.sound(c).paused, t: S.t };
      TlCanvas.pause(); await sleep(100);
      // PLAYING through the decoder too (🎞▶): its pictures move on, the <video> stays paused, the sound from the audio-only element
      TlCodec.setMode("play");
      out.trace = [];
      out.decSeen = await playFor(1500, () => { const inf = TlCodec.info(c); out.trace.push([+S.t.toFixed(3), inf && inf.want, inf && inf.last, inf && inf.restarts]); return inf && inf.last; });
      const snd = TlCanvas.sound(c);
      out.playing = { codecOk: TlCanvas.codecOk(c), videoPaused: v.paused, sound: !!snd, soundPlaying: !!snd && !snd.paused, soundT: snd ? +snd.currentTime.toFixed(2) : null, t: S.t };
      TlCanvas.pause();
      await sleep(100);
      out.afterPause = { soundPaused: !snd || snd.paused, videoPaused: v.paused };
      TlCodec.setMode("1");
      // WebM: the browser's video element (the decoder reads MP4 / MOV)
      out.webmPic = await shown(4 + (10 + 0.5) / 30, false, w);
      out.webm = TlCodec.state("/passets/video/bars.webm");
      out.webmCodec = TlCanvas.codecOk(w);
      // 🎞 off: the MP4 through its <video> again; on again
      TlCodec.setOn(false);
      out.offOk = TlCanvas.codecOk(c);
      out.offPic = await shown((40 + 0.5) / 30, false);
      out.offVideoT = +TlCanvas.box(c, "v1", 1).src.currentTime.toFixed(3);
      { const vv = TlCanvas.box(c, "v1", 1).src, ww = TlCanvas.box(w, "v1", 4.5).src; out.diag = [vv.readyState, vv.networkState, vv.error && vv.error.code, vv.seeking, vv.src.slice(-20), ww.readyState, ww.networkState, ww.error && ww.error.code, ww.currentTime, vv === v]; }
      TlCodec.setOn(true);
      out.onAgain = TlCanvas.codecOk(c) && (await shown((50 + 0.5) / 30, true)) === 50;
      const bt = document.getElementById("tlCCodec");
      out.button = bt ? { text: bt.textContent, title: bt.title, next: bt.previousElementSibling && bt.previousElementSibling.id } : null;
      out.stats = TlCodec.stats();
      return out;
    });
    if (process.env.TRACE) console.log(JSON.stringify(R.trace));
    console.log("new pictures in 1.5 s of playing: the <video> path " + R.defSeen + ", the decoder (🎞▶) " + R.decSeen); if (process.env.TRACE) console.log("diag", JSON.stringify(R.diag));
    console.log(JSON.stringify({ state: R.state, seekP50: R.seekP50, video: R.video, parked: R.parked, defPlay: R.defPlay, playing: R.playing, stats: R.stats }));
    check("the MP4's index read and its codec decodable here: the decoder draws it", R.on && R.state.state === "ready" && /^avc1\./.test(R.state.codec), R.state);
    const wrong = R.seeks.filter((s) => s[0] !== s[1]);
    check("every seek shows EXACTLY frame k (19 seeks: forwards, backwards, across keyframes, the last frame - B-frames, a keyframe every 24)", wrong.length === 0, wrong);
    check("the clip's <video> is not seeked while the decoder draws the still pictures (19 seeks), then parked at the last one for ▶",
      R.video.same && R.video.seeks <= 2 && Math.abs(R.parked - 32.5 / 30) < 0.02, [R.video, R.parked]);
    check("playing (the default): the <video> element plays the picture and its own sound - as before; its pictures move on",
      R.defPlay.videoPlaying && R.defPlay.codecOk === false && !R.defPlay.sound && R.defSeen >= 15, [R.defPlay, R.defSeen]);
    check("playing through the decoder (🎞▶): its pictures move on, the <video> stays paused (not decoded twice)",
      R.playing.codecOk && R.decSeen >= 8 && R.playing.t > 0.2 && R.playing.videoPaused, [R.playing, R.decSeen]);
    check("... its sound from the audio-only element near the playhead; pausing stops it", R.playing.sound && R.playing.soundPlaying && Math.abs(R.playing.soundT - R.playing.t) < 0.3 && R.afterPause.soundPaused, [R.playing, R.afterPause]);
    check("a WebM clip falls back to its <video> - and still draws its picture", R.webm.state === "no" && /MP4/.test(R.webm.why) && R.webmCodec === false && R.webmPic > 0, [R.webm, R.webmPic]);
    check("🎞 off: the MP4 plays through its <video> again (it is seeked and draws); on again: the exact frame", R.offOk === false && R.offVideoT > 1 && R.offPic > 0 && R.onAgain, [R.offOk, R.offVideoT, R.offPic, R.onAgain]);
    check("🎞 sits on the transport beside GPU, its tooltip says what it does", R.button && R.button.next === "tlCGpu" && /Frame-exact decoder ON for still pictures/.test(R.button.title), R.button);
    check("decoders let go when not needed: at most one per clip, a handful of pictures held", R.stats.decoders <= 2 && R.stats.frames <= 20, R.stats);
    check("no page errors", errs.length === 0, errs);
  } finally {
    await b.close();
    if (!process.env.KEEP) { await api("/api/projects/load", { name: "default" }); fs.rmSync(path.join(ROOT, "projects", P), { recursive: true, force: true }); }
  }
  console.log(`\nRESULT: ${PASS} passed, ${FAIL} failed`);
  process.exit(FAIL ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
