// bitGen Studio — scripts/perf-harness.js (3.38.0, EDITOR-GAP Round 3 item 1): THE PERFORMANCE HARNESS.
// Makes the stress project (lib/stressProject.js - an hour, ~760 clips on 9 layers, 1,200 captions, markers; real media made
// here with ffmpeg) in a project of its own, opens it in the running app (Playwright) and times what an editor feels:
//   load        the timeline fetched and drawn (tlSwitch)          render   the layers drawn again (renderTimeline)
//   save        the timeline kept (tlSave)                         draw     one preview frame painted (TlCanvas.draw)
//   seek        the preview showing a new place (go + the video ready)   select   a clip picked + its Properties
//   play        4 s of playback: frames a second, frames over 50 ms, long tasks     scroll   the layers scrolled
//   server      GET / POST the timeline;  dom  the elements drawn;  heap  the page's memory
// Prints a table (and the budgets each is held to - scripts/perf-budgets.json), writes perf/<version>-<stamp>.json.
//   node scripts/perf-harness.js [--minutes 60] [--uhd] [--headed] [--strict] [--keep]
//   --headed: a visible browser window (3.38.1) - uses the graphics card like the app's own window (headless may not)
//   --trace: what ran in the slow frames while scrolling (3.39.1 - the browser's long-animation-frame records)
//   --decoder off | on | play (3.39.0 - ext/timelinedock/tlcodec.js): on (the default, as the app) = 🎞 the frame-exact
//     WebCodecs decoder draws the still pictures (seeks), the <video> elements play; play = the decoder plays too; off = the
//     <video> elements only. Run them to compare: seeks (exact), new pictures a second while playing
//   Before a run it checks bitGen Studio is running and is the code on disk (GET /api/perf/info - routes/perfInfo.js)
//   --strict: exit 1 when a number is over its budget (the gate) · --keep: leave the stress project (to look at it)
// Against the running app (H3_URL, default :8311).
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
// 3.38.1: you asked for this run - a missing Playwright is a FAIL with what to do (it said "SKIP ... 0 failed")
if (!chromium) {
  console.log("FAIL: Playwright is not installed - it drives the browser that takes the timings. Install it once:\n"
    + "  npm install -g playwright\n  npx playwright install chromium\n"
    + "(not into the app's own folder while bitGen Studio runs - its files are locked: npm stops with EBUSY)");
  console.log("\nRESULT: not run"); process.exit(1);
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const MIN = +arg("--minutes", 60), UHD = process.argv.includes("--uhd"), STRICT = process.argv.includes("--strict"), KEEP = process.argv.includes("--keep");
const HEADED = process.argv.includes("--headed");
const TRACE = process.argv.includes("--trace");   // 3.39.1: what ran in the slow frames of the scroll (long-animation-frame)
const DECODER = ({ off: "off", play: "play" })[arg("--decoder", "on")] || "on";   // 3.39.0   // 3.38.1: a visible window - the browser uses the graphics card as the app's window does
const P = "zz_stress_" + MIN + (UHD ? "_uhd" : "");
const S = require(path.join(ROOT, "lib", "stressProject.js"));
const BUDGET = JSON.parse(fs.readFileSync(path.join(__dirname, "perf-budgets.json"), "utf8"));
// one retry: making the media blocks for ~30 s and the server closes the idle keep-alive socket the next call would reuse
const api = async (u, body) => { try { return await api1(u, body); } catch (e) { return api1(u, body); } };
const api1 = async (u, body) => { const t0 = Date.now(); const r = await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); return { j, ms: Date.now() - t0 }; };
const stats = (a) => { const s = a.slice().sort((x, y) => x - y), q = (f) => s[Math.min(s.length - 1, Math.floor(f * s.length))]; return { n: s.length, p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), max: +s[s.length - 1].toFixed(1) }; };

function makeMedia(dir, m) {
  const out = path.join(dir, m.kind, m.name);
  if (fs.existsSync(out)) return;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const ff = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args, out]);
  if (m.kind === "video") ff(["-f", "lavfi", "-i", `testsrc2=s=${m.w}x${m.h}:r=30:d=${m.seconds}`, "-f", "lavfi", "-i", `sine=f=330:d=${m.seconds}`,
    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "28", "-pix_fmt", "yuv420p", "-g", "30", "-c:a", "aac", "-shortest"]);
  else if (m.kind === "images") ff(["-f", "lavfi", "-i", `testsrc2=s=${m.w}x${m.h}`, "-frames:v", "1"]);
  else ff(["-f", "lavfi", "-i", `sine=f=${m.name.includes("voice") ? 220 : 110}:d=${m.seconds}`, "-af", "tremolo=f=3:d=0.6"]);
}

async function run(MIN, P) {
  const plan = S.plan({ minutes: MIN, uhd: UHD });
  console.log(`stress project ${P}: ${plan.counts.clips} clips (V1 ${plan.counts.v1}, video layers ${plan.counts.vlayers}, pictures ${plan.counts.pictures}, titles ${plan.counts.titles}, sound ${plan.counts.audio}), ${plan.counts.cues} captions, ${plan.counts.markers} markers, ${MIN} min${UHD ? ", two 4K sources" : ""}`);
  await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
  const PD = path.join(ROOT, "projects", P);
  const t0 = Date.now(); plan.media.forEach((m) => makeMedia(PD, m));
  console.log(`media made in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const saved = await api("/api/timelines/main", { tl: plan.tl, activate: true });
  if (!saved.j || saved.j.error) throw new Error("the timeline was not saved: " + JSON.stringify(saved.j).slice(0, 200));
  const R = { version: require(path.join(ROOT, "package.json")).version, at: new Date().toISOString(), minutes: MIN, uhd: UHD, headed: HEADED, counts: plan.counts, json_kb: Math.round(JSON.stringify(plan.tl).length / 1024) };
  const sv = []; for (let i = 0; i < 3; i++) sv.push((await api("/api/timelines/main")).ms);
  const sp = []; for (let i = 0; i < 3; i++) sp.push((await api("/api/timelines/main", { tl: plan.tl, activate: true })).ms);
  R.server_get = stats(sv); R.server_post = stats(sp);
  const b = await chromium.launch({ headless: !HEADED, args: ["--enable-precise-memory-info", "--autoplay-policy=no-user-gesture-required"].concat(HEADED ? ["--ignore-gpu-blocklist", "--enable-gpu-rasterization"] : []) });
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 200)));
  await p.addInitScript((m) => { try { localStorage.setItem("h3.codec", m); } catch (e) { /* first visit */ } }, { off: "0", on: "1", play: "play" }[DECODER]);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && typeof tlSwitch === "function" && typeof renderTimeline === "function", null, { timeout: 60000 });
    await p.waitForTimeout(2000);
    Object.assign(R, await p.evaluate(async () => {
      const st = (a) => { const s = a.slice().sort((x, y) => x - y), q = (f) => s[Math.min(s.length - 1, Math.floor(f * s.length))]; return { n: s.length, p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), max: +s[s.length - 1].toFixed(1) }; };
      const time = (f, n) => { const a = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); f(i); a.push(performance.now() - t0); } return st(a); };
      const out = {};
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      const l = []; for (let i = 0; i < 3; i++) { const t0 = performance.now(); await tlSwitch("main"); l.push(performance.now() - t0); }
      out.load = st(l);
      out.render = time(() => renderTimeline(), 5);
      out.dom = document.querySelectorAll("#tlinner *").length;
      out.save = time(() => tlSave(), 5);
      const T = tlTotalSeconds();
      out.draw = time((i) => { TlCanvas.go((i * 97.3) % T); TlCanvas.draw(); }, 30);
      // seek: the preview showing a new place - the V1 picture at that time decoded and drawn (3.39.0: 🎞 the decoder's exact
      // frame when it draws the clip, else the <video> element seeked and ready)
      const sk = []; out.seek_exact = 0; out.seek_codec = 0;
      for (let i = 0; i < 8; i++) {
        const t = ((i + 1) * 431.7) % T, t0 = performance.now();
        TlCanvas.go(t); TlCanvas.draw();
        const c = tl.video.find((x) => x.start <= t && t < x.start + (x.out - x.in));
        const dec = !!(c && TlCanvas.codecOk && TlCanvas.codecOk(c));
        await new Promise((res) => { const until = performance.now() + 5000; (function w() {
          // the canvas repaints itself when the decoded picture arrives - only its exact frame is waited for
          if (dec) { const inf = window.TlCodec && TlCodec.info(c); if ((inf && inf.exact) || performance.now() > until) return res(); requestAnimationFrame(w); return; }
          let bx = null; try { bx = c && TlCanvas.box(c, "v1", t); } catch (e) { bx = null; }
          const v = bx && bx.src; if (!v || (v.readyState >= 2 && !v.seeking) || performance.now() > until) return res(); requestAnimationFrame(w); })(); });
        sk.push(performance.now() - t0);
        if (dec) { out.seek_codec++; if (TlCodec.info(c) && TlCodec.info(c).exact) out.seek_exact++; }
      }
      out.seek = st(sk);
      out.select = time((i) => { const c = tl.video[(i * 17) % tl.video.length]; TlCanvas.select(c, TlCanvas.layerOf(c)); TlCanvas.paintProps(); }, 10);
      const sc = document.getElementById("tlscroll");
      // 3.39.1: first let the preview finish the redraw the steps above asked for (it was charged to the scroll), then measure
      // the SCREEN's own frame - a projector or TV can run at 30 Hz, where "the next frame" is never under 33 ms
      const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
      for (let i = 0; i < 120 && TlCanvas.state.dirty; i++) await raf();
      for (let i = 0; i < 5; i++) await raf();
      const fr = []; let fl = performance.now();
      for (let i = 0; i < 30; i++) { await raf(); const n = performance.now(); fr.push(n - fl); fl = n; }
      out.frame_ms = st(fr).p50;
      // scroll: from moving the layers to the next frame drawn (what the eye sees)
      const loaf = []; let lpo = null;
      try { lpo = new PerformanceObserver((l) => l.getEntries().forEach((e) => loaf.push(e))); lpo.observe({ type: "long-animation-frame" }); } catch (e) { lpo = null; }
      const scr = [];
      for (let i = 0; i < 20; i++) { const t0 = performance.now(); sc.scrollLeft = (i * 1777) % Math.max(1, sc.scrollWidth - sc.clientWidth); await new Promise((r) => requestAnimationFrame(() => r())); scr.push(performance.now() - t0); }
      out.scroll = st(scr);
      await raf(); if (lpo) lpo.disconnect();
      const who = {}; loaf.forEach((e) => (e.scripts || []).forEach((x) => { const k = (x.invoker || "?") + " " + String(x.sourceURL || "").split("/").pop().split("?")[0] + (x.sourceFunctionName ? ":" + x.sourceFunctionName : "");
        who[k] = (who[k] || 0) + x.duration; }));
      out.scroll_trace = { slow_frames: loaf.length, frame_ms: loaf.map((e) => Math.round(e.duration)), scripts: Object.entries(who).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => Math.round(v) + " ms " + k) };
      out.scroll_late = +Math.max(0, out.scroll.p95 / Math.max(1, out.frame_ms) - 1).toFixed(1);   // frames past the next one
      // play 4 s from 10 minutes in: the frame gaps and the long tasks
      const longs = []; let po = null;
      try { po = new PerformanceObserver((list) => list.getEntries().forEach((e) => longs.push(e.duration))); po.observe({ entryTypes: ["longtask"] }); } catch (e) { po = null; }
      TlCanvas.go(Math.min(600, T / 3)); TlCanvas.draw();
      const gaps = []; let last = performance.now(), pics = 0, prev = null;
      // 3.39.0: NEW PICTURES a second - the V1 clip's picture changing (the frame rate alone counts repaints of a stale picture)
      const picOf = () => { const t = TlCanvas.state.t, c = tl.video.find((x) => x.start <= t && t < x.start + (x.out - x.in)); if (!c) return null;
        if (TlCanvas.codecOk && TlCanvas.codecOk(c)) { const inf = TlCodec.info(c); return inf ? c.name + "@" + inf.last : null; }
        let bx = null; try { bx = TlCanvas.box(c, "v1", t); } catch (e) { bx = null; } const v = bx && bx.src; return v && v.readyState >= 2 ? c.name + "@" + Math.round(v.currentTime * 30) : null; };
      TlCanvas.play(1);
      await new Promise((res) => { const until = performance.now() + 4000; (function f() { const n = performance.now(); gaps.push(n - last); last = n;
        const pc = picOf(); if (pc && pc !== prev) { pics++; prev = pc; } if (n < until) requestAnimationFrame(f); else res(); })(); });
      TlCanvas.pause();
      if (po) po.disconnect();
      const g = gaps.slice(1);
      out.play = { pics: +(pics / 4).toFixed(1), fps: +(g.length / (g.reduce((s, x) => s + x, 0) / 1000)).toFixed(1), over50: g.filter((x) => x > 50).length, frames: g.length, worst: +Math.max.apply(null, g).toFixed(1),
                   longtasks: longs.length, longtask_ms: Math.round(longs.reduce((s, x) => s + x, 0)) };
      out.decoder = window.TlCodec ? Object.assign({ on: TlCodec.on() }, TlCodec.stats()) : { on: false };
      out.heap_mb = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
      return out;
    }));
  } finally { await b.close(); }
  R.page_errors = errs;
  if (!KEEP) { await api("/api/projects/load", { name: "default" }); fs.rmSync(PD, { recursive: true, force: true }); }
  return R;
}

// what an editor feels, the measure -> [label, value(R)]; "higher" = a bigger number is better
const MEASURES = [
  ["load (tlSwitch) p50", (R) => R.load.p50, "load"], ["render (renderTimeline) p50", (R) => R.render.p50, "render"], ["save (tlSave) p50", (R) => R.save.p50, "save"],
  ["draw (one preview frame) p95", (R) => R.draw.p95, "draw"], ["seek (frame ready) p50", (R) => R.seek.p50, "seek"], ["select + Properties p50", (R) => R.select.p50, "select"],
  ["scroll (to the next frame) p95", (R) => R.scroll.p95, "scroll"], ["scroll: frames late p95 (3.39.1)", (R) => R.scroll_late, "scroll_late"], ["server GET timeline p50", (R) => R.server_get.p50, "server_get"], ["server POST timeline p50", (R) => R.server_post.p50, "server_post"],
  ["play: long tasks (ms in 4 s)", (R) => R.play.longtask_ms, "play_longtask_ms"], ["play: frames a second", (R) => R.play.fps, "play_fps", "higher"],
  ["play: new pictures a second (V1)", (R) => R.play.pics, "play_pics", "higher"],
  ["DOM elements in the layers", (R) => R.dom, "dom"], ["heap MB", (R) => R.heap_mb, "heap_mb"]];

/** 3.38.1: before anything - is bitGen Studio running here, and is it the code on disk (an update needs a restart)? */
async function preflight() {
  const disk = require(path.join(ROOT, "package.json")).version;
  let r = null;
  try { r = await fetch(URL_ + "api/perf/info"); } catch (e) {
    console.log(`FAIL: bitGen Studio is not running at ${URL_} - start it, wait until its window is open, then run this again`);
    process.exit(1);
  }
  let j = null; try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok || !j || !j.version) {
    console.log(`FAIL: the bitGen Studio running at ${URL_} is older than the files here (${disk}) - quit it completely (its server too) and start it again`);
    process.exit(1);
  }
  if (j.version !== disk) {
    console.log(`FAIL: the running bitGen Studio is ${j.version} but the files here are ${disk} - quit it completely (its server too) and start it again`);
    process.exit(1);
  }
  console.log(`bitGen Studio ${j.version} (running since ${j.started}) · ${HEADED ? "a visible browser window (the graphics card)" : "a headless browser (may not use the graphics card - try --headed)"}`
    + ` · decoder ${{ on: "🎞 WebCodecs for still pictures, <video> playing (--decoder play / off)", play: "🎞 WebCodecs for still pictures AND playing", off: "off: the <video> elements" }[DECODER]}`);
}

(async () => {
  await preflight();
  // a 1-minute project first (this machine's floor - a computer without a GPU plays even that slowly), then the stress one:
  // the GATE is what the long timeline ADDS (scale budgets - true on any machine); the absolute budgets are for a real PC
  const base = MIN > 1 ? await run(1, "zz_stress_1") : null;
  const R = await run(MIN, "zz_stress_" + MIN + (UHD ? "_uhd" : ""));
  let over = 0;
  console.log("\n| measure | " + MIN + " min | " + (base ? "1 min | added by the length | scale budget | " : "") + "absolute budget |\n|---|---:|" + (base ? "---:|---:|---:|" : "") + "---:|");
  for (const [label, get, key, higher] of MEASURES) {
    const v = get(R), sb = BUDGET.scale[key];
    // 3.39.1: "to the next frame" can never beat the screen's frame - at least two of them (a 30 Hz screen: 67 ms)
    const ab = key === "scroll" && R.frame_ms ? Math.max(BUDGET.absolute.scroll, Math.round(2 * R.frame_ms)) : BUDGET.absolute[key];
    let row = `| ${label} | ${v} |`;
    if (base) {
      const b0 = get(base), add = higher ? +(v / Math.max(1e-9, b0)).toFixed(2) : +(v - b0).toFixed(1);
      const bad = sb != null && (higher ? add < sb : add > sb);
      if (bad) over++;
      row += ` ${b0} | ${higher ? "×" + add : (add >= 0 ? "+" : "") + add} | ${sb == null ? "" : (higher ? "≥ ×" : "≤ +") + sb}${bad ? " ✗" : ""} |`;
    }
    const abad = ab != null && (higher ? v < ab : v > ab);
    if (!base && abad) over++;
    console.log(row + ` ${ab == null ? "" : (higher ? "≥ " : "≤ ") + ab}${abad ? " (over here)" : ""} |`);
  }
  if (TRACE && R.scroll_trace) console.log("scroll trace (" + MIN + " min): " + R.scroll_trace.slow_frames + " slow frame(s) " + JSON.stringify(R.scroll_trace.frame_ms) + "\n  " + R.scroll_trace.scripts.join("\n  "));
  console.log(`\nthe screen: one frame = ${R.frame_ms} ms (${Math.round(1000 / Math.max(1, R.frame_ms))} Hz) - scroll is judged against it`);
  console.log(`playing ${MIN} min: ${R.play.frames} frames in 4 s, worst gap ${R.play.worst} ms, ${R.play.longtasks} long tasks; page errors: ${R.page_errors.length + (base ? base.page_errors.length : 0)}`);
  if (R.page_errors.length) { over++; console.log("page errors: " + R.page_errors.join(" | ")); }
  // 3.39.0: what drew the clips' pictures
  const D = R.decoder || {};
  console.log(DECODER === "off" || !D.on ? "decoder: off - the <video> elements drew the pictures"
    : `decoder: 🎞 WebCodecs (${DECODER === "play" ? "still pictures + playing" : "still pictures; the <video> elements played"}) - ${D.ready} of ${D.files} file(s) decoded here${D.fallback ? ", " + D.fallback + " through the <video> element" : ""}; seeks on the exact frame ${R.seek_exact} of ${R.seek_codec}`);
  fs.mkdirSync(path.join(ROOT, "perf"), { recursive: true });
  const f = path.join(ROOT, "perf", `${R.version}-${MIN}min${UHD ? "-uhd" : ""}-${R.at.replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(f, JSON.stringify({ stress: R, base }, null, 1));
  console.log("report: " + path.relative(ROOT, f));
  console.log(`\nRESULT: ${over} over budget${STRICT ? "" : " (not --strict: reported only)"}`);
  process.exit(STRICT && over ? 1 : 0);
})().catch((e) => { console.log("FAIL: " + (e && e.stack || e)); process.exit(1); });
