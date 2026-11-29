#!/usr/bin/env node
// bitGen Studio 3.38.0 - EDITOR-GAP Round 3 item 1: THE STRESS PROJECT + PERFORMANCE HARNESS, and what it found.
// lib/stressProject.js (the hour-long timeline - pure, the same every time), routes/bigBodies.js (a whole timeline past
// 100 KB is no longer refused with 413 - checked against a real express app on a free port), the playback / selection fixes
// in ext/timelinedock (canvas.js view + select, tlrender.js), and the harness's own files. The harness itself runs against
// the app: node scripts/perf-harness.js --strict.
"use strict";
const path = require("path");
const fs = require("fs");
const http = require("http");
const ROOT = path.join(__dirname, "..");
const S = require(path.join(ROOT, "lib", "stressProject.js"));
const BB = require(path.join(ROOT, "routes", "bigBodies.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 600))); } };
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

(async () => {
  const a = S.plan({}), b = S.plan({});
  check("the stress project is the same every time (seeded)", JSON.stringify(a.tl) === JSON.stringify(b.tl) && JSON.stringify(S.plan({ seed: 8 }).tl) !== JSON.stringify(a.tl));
  const c = a.counts, tl = a.tl;
  check("an hour, 200+ clips on V1 alone, ~760 in all on 9 layers, 1,200 captions, a marker a minute",
    c.seconds === 3600 && c.v1 >= 200 && c.clips >= 700 && tl.vlayers.length === 2 && tl.images.length === 3 && tl.audio.length === 2 && c.cues >= 1100 && c.markers === 59, c);
  const end = (x) => x.start + (x.out - x.in);
  check("V1 is back to back to the end; every clip inside its source; effects / transitions / moves on some",
    tl.video.every((x, i) => i === 0 || Math.abs(x.start - end(tl.video[i - 1])) < 0.002) && Math.abs(end(tl.video[tl.video.length - 1]) - 3600) < 0.01
    && tl.video.every((x) => x.in >= 0 && x.out <= x.dur + 1e-9) && tl.video.some((x) => x.fx && x.fx.vfx) && tl.video.some((x) => x.tail) && tl.vlayers[0].clips.every((x) => x.kf.length === 4));
  check("its media: six videos (two 4K with uhd), three pictures, music and a voice - the names the clips use",
    S.media({ uhd: true }).filter((m) => m.w === 3840).length === 2 && S.media({}).length === 11
    && tl.video.concat(tl.vlayers[0].clips).every((x) => S.media({}).some((m) => m.name === x.name)));
  const body = JSON.stringify({ tl, activate: true });
  check("the stress timeline is past the old 100 KB limit (it was refused with 413)", body.length > 200 * 1024, body.length);
  /* ---- routes/bigBodies.js against a real express app */
  const express = require("express");
  const app = express();
  BB.mount(app);
  app.use(express.json());
  app.post("/api/timelines/:n", (req, res) => res.json({ n: (req.body.tl.video || []).length }));
  app.post("/api/export", (req, res) => res.json({ n: (req.body.tl.video || []).length }));
  app.post("/api/other", (req, res) => res.json({ ok: true }));
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.type || err.message }));
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const port = srv.address().port;
  const post = (u, data) => new Promise((r) => {
    const q = http.request({ port, path: u, method: "POST", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) } },
      (res) => { let t = ""; res.on("data", (d) => { t += d; }); res.on("end", () => r({ status: res.statusCode, body: t })); });
    q.end(data);
  });
  const r1 = await post("/api/timelines/main", body), r2 = await post("/api/export", body), r3 = await post("/api/other", body);
  srv.close();
  check("a 250 KB timeline is taken by POST /api/timelines/<name> and /api/export (the whole timeline arrives); other routes keep the 100 KB limit",
    r1.status === 200 && JSON.parse(r1.body).n === tl.video.length && r2.status === 200 && r3.status === 413, [r1.status, r2.status, r3.status]);
  const RI = read("routes", "index.js");
  check("bigBodies is mounted by routes/index.js BEFORE the global express.json() (nothing in server.js)",
    RI.indexOf('require("./bigBodies").mount(app)') > 0 && RI.indexOf('require("./bigBodies").mount(app)') < RI.indexOf("app.use(express.json());") && !/bigBodies/.test(read("misc", "server.js"))
    && ["/api/timelines", "/api/export", "/api/captions"].every((p) => BB.PATHS.includes(p)));
  /* ---- the fixes in the timeline */
  const cv = read("ext", "timelinedock", "canvas.js"), tr = read("ext", "timelinedock", "tlrender.js"), ix = read("static", "index.html");
  check("canvas.js: the size from a ResizeObserver (no layout read each frame); the zoom label written only when it changes",
    /new ResizeObserver\(function \(es\)/.test(cv) && /var r = viewSize\(\), dpr/.test(cv) && /zl\.textContent !== zt/.test(cv));
  check("canvas.js: a clip picked is highlighted in place (index.html keeps el._clip); the full render only when it is not drawn",
    /function selectInPlace\(c\)/.test(cv) && /if \(!done && typeof renderTimeline === "function"\) renderTimeline\(\);/.test(cv) && /el\._clip = c;/.test(ix));
  check("tlrender.js: the render-bar list kept while playing, and a late frame marks its stretch in place (no re-cost of the whole timeline)",
    /TlCanvas\.state\.playing\) return cache\.list;/.test(tr) && /markSlow\(s\); clearTimeout\(note\.T\)/.test(tr) && !/cache\.key = ""; cache\.t = 0;/.test(tr));
  /* ---- 3.38.1: the harness checks the app before a run; --headed; a missing Playwright is a FAIL with what to do */
  const PI = require(path.join(ROOT, "routes", "perfInfo.js"));
  const app2 = express(); PI.mount(app2);
  const srv2 = await new Promise((r) => { const s2 = app2.listen(0, () => r(s2)); });
  const info = await new Promise((r) => http.get({ port: srv2.address().port, path: "/api/perf/info" }, (res) => { let t = ""; res.on("data", (d) => { t += d; }); res.on("end", () => r(JSON.parse(t))); }));
  srv2.close();
  check("GET /api/perf/info: the version the server STARTED with (not the file read now), when, the big-body limit; mounted by routes/index.js",
    info.version === require(path.join(ROOT, "package.json")).version && !isNaN(Date.parse(info.started)) && info.big_bodies === "64mb" && /require\("\.\/perfInfo"\)\.mount\(app\)/.test(RI));
  const H1 = read("scripts", "perf-harness.js");
  check("the harness: preflight - not running / an older server / a different version each say what to do; --headed; Playwright missing = FAIL + the two commands",
    /await preflight\(\);/.test(H1) && /is not running at/.test(H1) && /quit it completely \(its server too\) and start it again/.test(H1) && /j\.version !== disk/.test(H1)
    && /headless: !HEADED/.test(H1) && H1.includes("npm install -g play" + "wright") && /RESULT: not run"\); process\.exit\(1\)/.test(H1) && !H1.includes("SKIP: play" + "wright is not installed here"));
  /* ---- the harness's files */
  const bu = JSON.parse(read("scripts", "perf-budgets.json")), H = read("scripts", "perf-harness.js");
  const keys = ["load", "render", "save", "draw", "seek", "select", "scroll", "server_get", "server_post", "play_longtask_ms", "play_fps", "dom", "heap_mb"];
  check("perf-budgets.json: a scale and an absolute budget for every measure the harness takes", keys.every((k) => bu.scale[k] != null && bu.absolute[k] != null && H.includes('"' + k + '"')));
  check("perf/ (the harness's reports) is gitignored", /^\/perf\/$/m.test(read(".gitignore")) && read("misc", "_gitignore") === read(".gitignore"));
  console.log(`\n${P} passed, ${F} failed`);
  process.exit(F ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed", e && e.stack); process.exit(1); });
