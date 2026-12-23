/* bitGen Studio 3.524.0 - test films whose every frame says its own number (test-tlaudit524*, no numpy): a colour field + 9 bars, white = a 1 bit, and a
 * sound with a 10 ms burst each half second (loud on the full second). read(file) -> what a compiled movie really shows and plays, frame by frame.
 *   make(dir)        tla_red / tla_green (4 s, 24 fps) · tla_blue30 (4 s, 30 fps) · tla_silent (3 s, no sound) .mp4 · tla_clicks.wav (10 s, 3 kHz)
 *   read(file)       {fps, dur, n, frames: [[t, colour, number, [r, g, b]]], bursts: [[t, loudness]]}
 *   runs(r)          "red 0-23 | black x2 | green 0-23" */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync, spawnSync } = require("child_process");
const W = 320, H = 180;
const NAMES = { red: [200, 40, 40], green: [40, 170, 40], blue: [40, 40, 210], yellow: [200, 200, 40], black: [0, 0, 0] };
function frame(i, rgb) {
  const row = (bars) => { const b = Buffer.alloc(W * 3); for (let x = 0; x < W; x++) { let c = rgb; if (bars) for (let k = 0; k < 9; k++) if (x >= 10 + k * 33 && x < 40 + k * 33) c = (i >> k) & 1 ? [255, 255, 255] : [0, 0, 0]; b[x * 3] = c[0]; b[x * 3 + 1] = c[1]; b[x * 3 + 2] = c[2]; } return b; };
  const a = row(false), b = row(true), out = []; for (let y = 0; y < H; y++) out.push(y >= 60 && y < 120 ? b : a);
  return Buffer.concat(out);
}
function wav(file, sec, tone) {
  const sr = 48000, n = Math.round(sec * sr), d = Buffer.alloc(44 + n * 2);
  d.write("RIFF", 0); d.writeUInt32LE(36 + n * 2, 4); d.write("WAVEfmt ", 8); d.writeUInt32LE(16, 16); d.writeUInt16LE(1, 20); d.writeUInt16LE(1, 22); d.writeUInt32LE(sr, 24); d.writeUInt32LE(sr * 2, 28); d.writeUInt16LE(2, 32); d.writeUInt16LE(16, 34); d.write("data", 36); d.writeUInt32LE(n * 2, 40);
  for (let k = 0; k < sec * 2; k++) for (let i = 0; i < 480; i++) { const at = Math.round(k * sr / 2) + i; if (at < n) d.writeInt16LE(Math.round(Math.sin(2 * Math.PI * tone * i / sr) * (k % 2 ? 0.3 : 0.8) * 32000), 44 + at * 2); }
  fs.writeFileSync(file, d);
}
function film(file, sec, fps, rgb, tone) {
  const tmp = file + ".wav", raw = Buffer.concat(Array.from({ length: Math.round(sec * fps) }, (_, i) => frame(i, rgb)));
  if (tone) wav(tmp, sec, tone);
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", String(fps), "-i", "-"].concat(tone ? ["-i", tmp, "-c:a", "aac"] : [], ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", file]), { input: raw, maxBuffer: 1 << 28 });
  if (tone) fs.rmSync(tmp, { force: true });
  if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr);
}
function make(dir) {
  fs.mkdirSync(dir, { recursive: true });
  film(path.join(dir, "tla_red.mp4"), 4, 24, NAMES.red, 1000); film(path.join(dir, "tla_green.mp4"), 4, 24, NAMES.green, 1500);
  film(path.join(dir, "tla_blue30.mp4"), 4, 30, NAMES.blue, 2000); film(path.join(dir, "tla_silent.mp4"), 3, 24, NAMES.yellow, 0);
  wav(path.join(dir, "tla_clicks.wav"), 10, 3000);
  return dir;
}
function read(file) {
  const big = { maxBuffer: 1 << 30 };
  const info = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate:format=duration", "-of", "json", file], { encoding: "utf8" }));
  const v = info.streams.find((s) => s.codec_type === "video"), w = v.width, h = v.height, [a, b] = v.r_frame_rate.split("/").map(Number), kx = w / W, ky = h / H;
  const pts = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "frame=pts_time", "-of", "csv=p=0", file], { encoding: "utf8", ...big }).split(/\s+/).filter(Boolean).map((x) => parseFloat(x));
  const raw = execFileSync("ffmpeg", ["-loglevel", "error", "-i", file, "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], big), size = w * h * 3, frames = [];
  for (let k = 0; (k + 1) * size <= raw.length; k++) {
    const px = (x, y) => { const i = k * size + (Math.floor(y * ky) * w + Math.floor(x * kx)) * 3; return [raw[i], raw[i + 1], raw[i + 2]]; };
    const area = [0, 0, 0]; for (let y = 15; y < 45; y += 3) for (let x = 100; x < 200; x += 5) px(x, y).forEach((v, q) => { area[q] += v / 200; });      // one pixel wavers in a compressed picture
    const c = area.map(Math.round), nm = Object.keys(NAMES).reduce((m, q) => { const d = c.reduce((s, x, j) => s + (x - NAMES[q][j]) ** 2, 0); return d < m[0] ? [d, q] : m; }, [1e9, ""])[1];
    let num = -1; if (nm !== "black") { num = 0; for (let q = 0; q < 9; q++) if (px(25 + q * 33, 90)[1] > 127) num += 1 << q; }
    frames.push([pts[k], nm, num, c]);
  }
  const bursts = [];
  if (info.streams.some((s) => s.codec_type === "audio")) {
    const p = execFileSync("ffmpeg", ["-loglevel", "error", "-i", file, "-vn", "-ac", "1", "-ar", "48000", "-f", "s16le", "-"], big); let last = -1e9;
    for (let i = 0; i * 2 + 1 < p.length; i++) { const x = Math.abs(p.readInt16LE(i * 2)); if (x > 900) { if (i - last > 4800) { let m = 0; for (let j = i; j < i + 480 && j * 2 + 1 < p.length; j++) m = Math.max(m, Math.abs(p.readInt16LE(j * 2))); bursts.push([Math.round(i / 48) / 1000, Math.round(m / 327.68) / 100]); } last = i; } }
  }
  return { fps: a / b, dur: +info.format.duration, n: frames.length, frames, bursts };
}
function runs(r) {
  const o = []; for (const [, c, n] of r.frames) { const l = o[o.length - 1]; if (l && l.c === c && (c === "black" || n === l.b + 1)) { l.b = n; l.k++; } else o.push({ c, a: n, b: n, k: 1 }); }
  return o.map((x) => (x.c === "black" ? `black x${x.k}` : `${x.c} ${x.a}-${x.b}`)).join(" | ");
}
const clip = (n, start, i, o, x) => Object.assign({ name: n === "clicks" ? "tla_clicks.wav" : `tla_${n}.mp4`, start, in: i, out: o, dur: n === "silent" ? 3 : n === "clicks" ? 10 : 4 }, n === "clicks" ? {} : { src: "video", opacity: 1 }, x || {});
module.exports = { make, read, runs, clip };
