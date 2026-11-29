#!/usr/bin/env node
/* bitGen Studio — scripts/test-colour-live.js (3.41.0): 🎨 colour management COMPILED by the REAL app (H3_URL, default
 * :8311) with the REAL ffmpeg, then measured: a flat card at S-Log3's 18% grey and a still colour chart on V1
 *   1. no input = the card as it is (the colour path is clean)
 *   2. Input S-Log3 -> each colour of the movie = what the look table gives for the plain movie's colour - the table the
 *      canvas shows (static/clipfx.js buildLut through static/colourmgmt.js)
 *   3. Output sRGB (tl.colour) -> the sRGB table's value; a grade on top (exposure +1, in ACEScct) -> brighter
 */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const URL_ = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/+$/, "");
const FX = require(path.join(ROOT, "static", "clipfx.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const P = "zz_colourlive_" + process.pid;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "colourlive_"));
const curl = (args) => execFileSync("curl", ["-s"].concat(args), { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
let nb = 0;
const bodyArg = (body) => { const f = path.join(TMP, "body" + (nb++) + ".json"); fs.writeFileSync(f, JSON.stringify(body)); return "@" + f; };
const api = (u, body) => { const t = curl(["-X", body ? "POST" : "GET", "-H", "Content-Type: application/json", ...(body ? ["--data-binary", bodyArg(body)] : []), URL_ + u]); try { return JSON.parse(t || "{}"); } catch { return { raw: t }; } };
const ff = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error"].concat(args), { stdio: ["ignore", "pipe", "pipe"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** the mean RGB of a box of the frame at t (x, y, w, h in pixels of a 320x180 frame) */
function boxRgb(f, t, x, y, w, h) {
  const buf = execFileSync("ffmpeg", ["-loglevel", "error", "-ss", String(t), "-i", f, "-frames:v", "1", "-vf", "scale=320:180,crop=" + w + ":" + h + ":" + x + ":" + y + ",format=rgb24", "-f", "rawvideo", "-"], { maxBuffer: 64 * 1024 * 1024 });
  const m = [0, 0, 0]; for (let i = 0; i < buf.length; i++) m[i % 3] += buf[i]; return m.map((v) => v / (buf.length / 3));
}
async function compile(body, label) {
  const j = api("/api/export", body);
  if (!j.id) { check(label + ": accepted", false, j); return null; }
  let st = "";
  for (let i = 0; i < 240; i++) { const g = api("/api/jobs/" + j.id); st = g.status; if (st === "done" || st === "failed") break; await sleep(1000); }
  const g = api("/api/jobs/" + j.id + "?log_from=0");
  const out = g.output ? path.join(ROOT, "projects", P, g.output) : "";
  check(label + ": compiled", st === "done" && out && fs.existsSync(out), { st, out, log: String(g.log || "").slice(-900) });
  if (st !== "done") return null;
  const keep = path.join(TMP, "out" + (nb++) + ".mp4");
  fs.copyFileSync(out, keep);
  return keep;
}
const V = (name, fx) => ({ name, src: "video", in: 0, out: null, dur: 2, start: 0, opacity: 1, fx: fx || undefined });
const base = (v, more) => Object.assign({ video: [v], video_layers: [], audio: [[]], images: [[]], keep_original_audio: true }, more || {});
/** the look table's value for a plain-movie colour (0..255) */
function table(fx, rgb) {
  const L = FX.buildLut(FX.normalize(fx));
  return FX.sampleCube({ size: FX.LUT_SIZE, min: [0, 0, 0], max: [1, 1, 1], data: L }, rgb[0] / 255, rgb[1] / 255, rgb[2] / 255).map((v) => v * 255);
}
const near = (a, b, tol) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

(async () => {
  api("/api/projects/new", { name: P });
  api("/api/projects/load", { name: P });
  const card = path.join(TMP, "cmcard.mp4"), chart = path.join(TMP, "cmchart.mp4");
  ff(["-f", "lavfi", "-i", "color=c=0x696969:s=320x180:r=30:d=2", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-c:v", "libx264", "-crf", "8", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-c:a", "aac", "-shortest", card]);
  // a still chart: eight flat patches (log-like, moderately saturated colours) - nothing moves, so frames line up
  ff(["-f", "lavfi", "-i", "color=c=0x808080:s=320x180:r=30:d=2,drawbox=x=0:y=0:w=80:h=90:color=0xB04848:t=fill,drawbox=x=80:y=0:w=80:h=90:color=0x48A050:t=fill,drawbox=x=160:y=0:w=80:h=90:color=0x5060B8:t=fill,drawbox=x=240:y=0:w=80:h=90:color=0xC0B050:t=fill,drawbox=x=0:y=90:w=80:h=90:color=0x50B0B0:t=fill,drawbox=x=80:y=90:w=80:h=90:color=0xA858A8:t=fill,drawbox=x=160:y=90:w=80:h=90:color=0x986850:t=fill,drawbox=x=240:y=90:w=80:h=90:color=0x606060:t=fill", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-c:v", "libx264", "-crf", "8", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-c:a", "aac", "-shortest", chart]);
  for (const f of [card, chart]) curl(["-X", "POST", "-F", "file=@" + f, URL_ + "/api/passets"]);

  const plain = await compile(base(V("cmcard.mp4")), "card, no input");
  const p0 = plain ? boxRgb(plain, 1, 140, 70, 40, 40) : null;
  if (p0) check("no input: the card as it is (~105)", near(p0, [105, 105, 105], 4), p0);
  const slog = await compile(base(V("cmcard.mp4", { cin: "slog3" })), "card, Input S-Log3");
  if (slog && p0) {
    const got = boxRgb(slog, 1, 140, 70, 40, 40), want = table({ cin: "slog3" }, p0);
    check("Input S-Log3: the card = the look table's value (the canvas's) ±3 - ACES 2.0's grey", near(got, want, 3) && Math.abs(got[1] - p0[1]) > 3, { got, want, p0 });
  }
  const srgb = await compile(base(V("cmcard.mp4", { cin: "slog3" }), { colour: { out: "srgb" } }), "card, Output sRGB");
  if (srgb && p0) {
    const got = boxRgb(srgb, 1, 140, 70, 40, 40), want = table({ cin: "slog3", cout: "srgb" }, p0);
    check("Output sRGB (tl.colour): the sRGB table's value ±3", near(got, want, 3), { got, want });
  }
  const ex = await compile(base(V("cmcard.mp4", { cin: "slog3", grade: { exposure: 1 } })), "card, S-Log3 + exposure +1");
  if (ex && p0 && slog) {
    const got = boxRgb(ex, 1, 140, 70, 40, 40), want = table({ cin: "slog3", grade: { exposure: 1 } }, p0), was = boxRgb(slog, 1, 140, 70, 40, 40);
    check("a grade on top (exposure +1 in ACEScct): brighter, = the table ±3", near(got, want, 3) && got[1] > was[1] + 15, { got, want, was });
  }
  // the colour chart: several patches, each = the table's value for the plain movie's patch
  const cp = await compile(base(V("cmchart.mp4")), "chart, no input");
  const cl = await compile(base(V("cmchart.mp4", { cin: "logc3" })), "chart, Input ARRI LogC3");
  if (cp && cl) {
    const boxes = [[30, 35], [110, 35], [190, 35], [270, 35], [30, 125], [110, 125], [190, 125], [270, 125]], res = [];
    let worst = 0;
    boxes.forEach(([x, y]) => { const a = boxRgb(cp, 1, x, y, 20, 20), b = boxRgb(cl, 1, x, y, 20, 20), w = table({ cin: "logc3" }, a);
      const e = Math.max(...b.map((v, i) => Math.abs(v - w[i]))); worst = Math.max(worst, e); res.push({ plain: a.map(Math.round), got: b.map(Math.round), want: w.map(Math.round) }); });
    check("ARRI LogC3 on a colour chart: every patch = the look table's value (worst " + worst.toFixed(1) + " ≤ 5)", worst <= 5, res);
  }
  try { fs.rmSync(path.join(ROOT, "projects", P), { recursive: true, force: true }); } catch { /* left */ }
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
