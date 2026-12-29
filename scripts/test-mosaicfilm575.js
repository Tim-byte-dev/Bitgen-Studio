#!/usr/bin/env node
/* bitGen Studio 3.575.0: 🎬 A FILM OF THE PHOTO MOSAIC BEING MADE (ext/imageeditdock/pcmosaicfilm.js, lib/pageFilm.js, routes/pageFilm.js) and
 * the two faults found while making one: a selection's feather ended on a hard line at 50 %, a chosen folder gave none of its inner folders
 * (that one: test-filedialog.js). Run: node scripts/test-mosaicfilm575.js */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
(async () => {
  const F = require(path.join(ROOT, "ext/imageeditdock/pcmosaicfilm.js"));
  const o = { cols: 40, rows: 54, W: 2000, H: 2700, w: 1920, h: 1080, secs: 20 }, P = F.plan(o), n = 40 * 54;
  check("20 s at 30 pictures a second; every tile once", P.frames === 600 && P.order.length === n && new Set(P.order).size === n && P.start.every((s) => s >= 0 && s <= P.build), [P.frames, P.build]);
  const c0 = P.cam(0), c1 = P.cam(P.frames - 1);
  check("it starts close (a tile over 200 px wide) and ends on the whole mosaic in the middle", 50 * c0.z > 200 && Math.abs(c1.z - Math.min(1920 / 2000, 1080 / 2700) * 0.96) < 1e-6 && Math.abs(c1.x - 1000) < 1 && Math.abs(c1.y - 1350) < 1, [c0, c1]);
  let back = true; for (let f = 1; f < P.frames; f++) if (P.cam(f).z > P.cam(f - 1).z + 1e-9) back = false;
  check("the camera only ever draws back", back);
  const landed = (f) => Array.from(P.start).filter((s) => s <= f).length;
  check("pictures all the way through, all of them there before the still end", landed(0) < 12 && landed(150) > 12 && landed(150) < n / 3 && landed(P.build) === n && P.frames - P.build >= 60, [landed(0), landed(150), landed(300), P.frames - P.build]);
  const mid = [], out = []; for (let k = 0; k < n; k++) { const d = Math.hypot((k % 40) - 19.5, Math.floor(k / 40) - 22); if (d < 5) mid.push(P.start[k]); if (d > 26) out.push(P.start[k]); }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length; check("from the middle outward", avg(mid) < avg(out) * 0.6, [avg(mid), avg(out)]);
  check("a length outside 6-120 s is held to it; an upright film", F.plan(Object.assign({}, o, { secs: 1 })).frames === 180 && F.plan(Object.assign({}, o, { secs: 999 })).frames === 3600 && F.SIZES.tall.join() === "1080,1920");
  const M = require(path.join(ROOT, "ext/imageeditdock/pcmosaic.js"));
  check("the dialog's choices are kept and checked", M.clean({ film: true, filmSecs: "500", filmShape: "x" }).filmSecs === 120 && M.clean({ filmShape: "x" }).filmShape === "wide" && M.clean({}).film === false && M.clean({ film: true }).film === true, M.clean({ film: true, filmSecs: "500", filmShape: "x" }));

  // the server's part: pictures -> .mp4
  const W = fs.mkdtempSync(path.join(os.tmpdir(), "pagefilm-")); const core = require(path.join(ROOT, "lib/core.js")), pd0 = core.projDir; core.projDir = () => W;
  const L = require(path.join(ROOT, "lib/pageFilm.js")), ff = process.env.BITGEN_FFMPEG || "ffmpeg", has = spawnSync(ff, ["-version"]).status === 0;
  let e = ""; const id = L.start({ name: "mosaic_My photo: 1.jpg", fps: 30 }).id; try { L.add(id, Buffer.alloc(300)); } catch (x) { e = x.message; }
  check("only JPEGs are taken; an unknown film is 404", /JPEG/.test(e) && (() => { try { L.add("nope", Buffer.alloc(300)); } catch (x) { return x.status === 404; } })(), e);
  check("the name is a safe file name", L.slug("mosaic_My photo: 1.jpg") === "mosaic_My_photo_1" && L.slug("../../x") === "_x" || !/[\\/]/.test(L.slug("../../x")), [L.slug("mosaic_My photo: 1.jpg"), L.slug("../../x")]);
  if (has) {
    const j = spawnSync(ff, ["-v", "error", "-f", "lavfi", "-i", "color=red:s=321x180", "-frames:v", "1", "-f", "mjpeg", "-"], { maxBuffer: 1e8 }).stdout;
    for (let i = 0; i < 15; i++) L.add(id, j); const r = await L.finish(id);
    check("15 pictures at 30 a second -> a half-second .mp4 in the project's gallery (an odd width made even), nothing left behind", r.seconds === 0.5 && r.bytes > 500 && fs.existsSync(path.join(W, "output", r.name)) && !fs.existsSync(path.join(os.tmpdir(), "bitgen-pagefilm", id + ".mjpeg")), r);
    const b = L.start({ name: "mosaic_My photo: 1.jpg" }).id; L.add(b, j); const r2 = await L.finish(b); check("a second film does not write over the first", r2.name !== r.name && /_2\\.mp4$|_2\.mp4$/.test(r2.name), r2);
    const c = L.start({ name: "x" }).id; L.add(c, j); L.drop(c); check("a stopped film leaves nothing", !fs.existsSync(path.join(os.tmpdir(), "bitgen-pagefilm", c + ".mjpeg")));
  } else { L.drop(id); console.log("SKIP: no ffmpeg here"); }
  core.projDir = pd0; fs.rmSync(W, { recursive: true, force: true });

  // the feather
  const IE = require(path.join(ROOT, "ext/imageeditdock/imageedit.js")), Q = IE.pure || IE.P || IE, w = 200, h = 200, m = Q.rectMask(60, 60, 140, 140, w, h), f = Q.feather(m, w, h, 40, true), at = (x) => f[100 * w + x];
  let jump = 0; for (let x = 1; x < w; x++) jump = Math.max(jump, Math.abs(at(x) - at(x - 1)));
  check("a feathered selection is soft on both sides: about half on its outline, nothing 45 px outside, no hard step", Math.abs(at(60) - 128) < 12 && at(14) === 0 && at(100) > 240 && jump < 14, [at(20), at(40), at(60), at(80), at(100), jump]);
  const old = Q.feather(m, w, h, 40); check("the infill's own feather stays inside its hole, as before", old[100 * w + 59] === 0 && old[100 * w + 61] > 0);
  const S = read("ext", "imageeditdock", "imageedit.js"), T = read("ext", "imageeditdock", "pcmosaic.js");
  check("wiring: the marquee's Feather, Select ▸ Modify ▸ Feather, the AI selection and a path's selection use it; the film's row, its stop, the source's name",
    /P\.feather\(m, S\.w, S\.h, f, true\)/.test(S) && /changeSel\(P\.feather\(S\.sel, S\.w, S\.h, n, true\)/.test(S) && /feather\(m, S\.w, S\.h, f, true\)/.test(read("ext", "imageeditdock", "pcsam.js")) && /feather, true\)/.test(read("ext", "imageeditdock", "pcpen.js"))
    && /id="moFilm"/.test(T) && /Stop the film/.test(T) && /film\(src, o, r, name0\)/.test(T) && /pageFilm/.test(read("routes", "index.js")) && !/pagefilm/i.test(read("misc", "server.js")));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + e.stack); process.exit(1); });
