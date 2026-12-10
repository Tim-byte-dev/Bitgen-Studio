#!/usr/bin/env node
// bitGen Studio 3.288.0 - 📘 a video converted for Facebook (lib/videoConvert.js + static/lbconvert.js): the pure parts (the name next
// to the source, the frame rate, ffmpeg's arguments, its progress), a REAL conversion of a little test clip (an odd size, 25 fps, mono
// audio) - .mp4, H.264 High yuv420p, AAC stereo 48 kHz at the bitrate asked, 30 fps / its own rate, even size, the index at the front -
// start() / status() on a clip in the project's outputs (the file appears next to it, nothing half-written there), and the wiring.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const V = require("../lib/videoConvert"), read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
check("outName: <base>_facebook.mp4 next to the source; -2, -3 … never over a file; a converted file again = not _facebook_facebook", V.outName("/x/clip.mov", () => false) === "clip_facebook.mp4" && V.outName("/x/clip.mov", (n) => n === "clip_facebook.mp4") === "clip_facebook-2.mp4" && V.outName("/x/clip_facebook.mp4", () => false) === "clip_facebook.mp4");
check("fpsFor: 30 / 60 as asked; its own rate kept but at most 60 (Facebook's most)", V.fpsFor(24, 30) === 30 && V.fpsFor(24, "60") === 60 && V.fpsFor(25, "keep") === 25 && V.fpsFor(120, "keep") === 60 && V.fpsFor(0, "keep") === 30 && V.fpsFor(24, undefined) === 30);
const A = V.argsFor("in.mov", "out.mp4", { fps: 30, audio: 192, quality: "high" }, { fps: 24, audio: true }).join(" "), A2 = V.argsFor("in.mov", "out.mp4", {}, { fps: 24, audio: false }).join(" ");
check("argsFor (pin widened 3.306.0: the long side at most 1920): H.264 High yuv420p, even size, AAC stereo 48 kHz at the kbps asked, +faststart, progress on stdout; no audio stream = no audio args; defaults 30 fps / 128 kbps / standard", /-c:v libx264 -profile:v high/.test(A) && /fps=30,(?:scale=trunc\(iw\/2\)\*2:trunc\(ih\/2\)\*2|scale=w='if\(gte\(iw,ih\),trunc\(min\(1920,iw\)\/2\)\*2,-2\)':h='if\(gte\(iw,ih\),-2,trunc\(min\(1920,ih\)\/2\)\*2\)'),format=yuv420p/.test(A) && /-c:a aac -b:a 192k -ac 2 -ar 48000/.test(A) && /-crf 18/.test(A) && /-movflags \+faststart/.test(A) && /-progress pipe:1/.test(A) && !/aac/.test(A2) && !/0:a:0/.test(A2) && /fps=30/.test(A2) && /-crf 21/.test(A2));
check("progressOf: ffmpeg's out_time over the duration, the last one, 0..1", V.progressOf("out_time_us=1000000\nout_time_us=2500000\n", 10) === 0.25 && V.progressOf("x", 10) === 0 && V.progressOf("out_time_ms=20000000", 10) === 1);
const probe = (f) => { const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,codec_type,profile,pix_fmt,width,height,avg_frame_rate,channels,sample_rate,bit_rate:format=format_name", "-of", "json", f], { encoding: "utf8" }); return JSON.parse(r.stdout || "{}"); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vc3288-")), src = path.join(tmp, "src.mov");
const mk = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=321x241:rate=25:duration=2", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-ac", "1", "-c:v", "mpeg4", "-c:a", "pcm_s16le", src]);
if (mk.status !== 0) { console.log("SKIP: ffmpeg could not make the test clip here"); }
else {
  const out = path.join(tmp, "out.mp4"), r = spawnSync("ffmpeg", V.argsFor(src, out, { fps: 30, audio: 160 }, { fps: 25, audio: true }), { encoding: "utf8" }), j = probe(out), v = (j.streams || []).find((s) => s.codec_type === "video") || {}, a = (j.streams || []).find((s) => s.codec_type === "audio") || {};
  check("a real conversion (321 x 241, 25 fps, mono PCM -> 30 fps): mp4, H.264 High yuv420p 320 x 240, AAC stereo 48 kHz ~160 kbps", r.status === 0 && /mp4/.test((j.format || {}).format_name) && v.codec_name === "h264" && /High/.test(v.profile) && v.pix_fmt === "yuv420p" && v.width === 320 && v.height === 240 && v.avg_frame_rate === "30/1" && a.codec_name === "aac" && a.channels === 2 && a.sample_rate === "48000", { v, a, err: (r.stderr || "").slice(-300) });
  const buf = fs.readFileSync(out), moov = buf.indexOf("moov"), mdat = buf.indexOf("mdat");
  check("…its index (moov) before the media (mdat): it starts playing while it uploads", moov > 0 && mdat > moov, { moov, mdat });
  // 3.306.0 (Tim: "facebook won't play this file, even after it was converted"): Meta's spec - no edit lists, the index first, BT.709
  // colour tags (a source tagged sRGB / iec61966-2-1 - as his was - comes out BT.709), both streams starting at 0, at most 1920 across
  {
    const s2 = path.join(tmp, "srgb.mp4"), o2 = path.join(tmp, "fixed.mp4");
    const mk2 = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=2560x1440:rate=30:duration=1", "-f", "lavfi", "-i", "sine=frequency=330:duration=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1", "-colorspace", "bt709", "-c:a", "aac", "-shortest", s2]);
    if (mk2.status === 0) {
      spawnSync("ffmpeg", V.argsFor(s2, o2, { fps: 30, audio: 128 }, { fps: 30, audio: true }).filter((x) => x !== "-progress" && x !== "pipe:1"));
      const buf = fs.readFileSync(o2), q = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,color_transfer,color_primaries,color_space,start_time", "-of", "json", o2], { encoding: "utf8" });
      const ss = (JSON.parse(q.stdout || "{}").streams || []), vv = ss.find((x) => x.codec_type === "video") || {}, aa = ss.find((x) => x.codec_type === "audio") || {};
      check("Meta's spec (3.306.0): no edit list, the index before the data, an sRGB-tagged source tagged BT.709 (transfer / primaries / matrix), video and audio both start at 0, 2560 wide -> 1920", buf.indexOf("elst") < 0 && buf.indexOf("moov") < buf.indexOf("mdat") && vv.color_transfer === "bt709" && vv.color_primaries === "bt709" && vv.color_space === "bt709" && +vv.start_time === 0 && +aa.start_time === 0 && vv.width === 1920, { elst: buf.indexOf("elst"), vv, aa });
    }
  }
  // start() / status() on a clip in the project's outputs
  const core = require("../lib/core"), name = "vc3288_test_" + Date.now() + ".mov", ODIR = core.pDir("output"), inOut = path.join(ODIR, name); fs.copyFileSync(src, inOut);
  const run = async () => {
    const st = V.start("/outputs/" + encodeURIComponent(name), { fps: "keep", audio: 128 }); let s = V.status(st.id); const t0 = Date.now(); const seen = [];
    while (s.state === "running" && Date.now() - t0 < 60000) { await new Promise((ok) => setTimeout(ok, 200)); s = V.status(st.id); seen.push(fs.readdirSync(ODIR).filter((f) => /^vc3288_test_/.test(f)).length); }
    const outF = path.join(ODIR, s.name), j2 = fs.existsSync(outF) ? probe(outF) : {}, v2 = (j2.streams || []).find((q) => q.codec_type === "video") || {};
    check("start() / status(): a clip in outputs -> done, <name>_facebook.mp4 NEXT to it (its own rate 25 kept), its address for the dialog; nothing half-written in the folder meanwhile", s.state === "done" && s.pct === 1 && s.name === name.replace(/\.mov$/, "_facebook.mp4") && s.url === "/outputs/" + encodeURIComponent(s.name) && v2.avg_frame_rate === "25/1" && seen.slice(0, -1).every((n) => n === 1), { s, v2, seen });
    let e1 = null; try { V.start("/outputs/nope_" + Date.now() + ".mov", {}); } catch (e) { e1 = e; }
    check("…a video not in the project's folders = a 404 error", e1 && e1.status === 404, e1 && e1.message);
    for (const f of [inOut, outF]) try { fs.unlinkSync(f); } catch (e) { /* gone */ }
  };
  run().then(finish, (e) => { fail++; console.log("FAIL: crashed - " + e.stack); finish(); });
}
function finish() {
  const IX = read("static", "index.html"), RI = read("routes", "index.js"), LC = read("static", "lbconvert.js"), RV = read("routes", "videoConvert.js");
  check("wiring: routes/index.js mounts routes/videoConvert.js (POST start, GET status - nothing in server.js); index.html loads lbconvert.js after lbtools.js; 📘 Facebook MP4 joins the dialog's video tools", /require\("\.\/videoConvert"\)\.mount\(app\)/.test(RI) && /\/api\/videoconvert\/start/.test(RV) && /\/api\/videoconvert\/status/.test(RV) && IX.indexOf("/static/lbconvert.js") > IX.indexOf("/static/lbtools.js") && /b\.id = "lb_tConv"/.test(LC) && /\$\("lb_tgrp"\)/.test(LC) && /H3Busy/.test(LC));
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* fine */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
if (mk.status !== 0) finish();
