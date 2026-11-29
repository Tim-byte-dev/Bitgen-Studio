// bitGen Studio — scripts/test-autocolour-32300.js (3.23.0): ✨ AUTO COLOUR (lib/autoColour.js) - white balance + levels
// into a clip's R / G / B curves, through the compile's own grade maths (static/clipfx.js gradeRgb).
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const A = require(path.join(ROOT, "lib", "autoColour.js"));
const FX = require(path.join(ROOT, "static", "clipfx.js"));

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log("PASS: " + name); } else { fail++; console.log("FAIL: " + name + (info !== undefined ? " " + JSON.stringify(info).slice(0, 500) : "")); }
}
const graded = (px, curves) => px.map((p) => FX.gradeRgb(p[0], p[1], p[2], FX.normalize({ grade: { curves } }).grade));
const meanOf = (px) => [0, 1, 2].map((c) => px.reduce((s, p) => s + p[c], 0) / px.length);
const spread = (m) => Math.max(...m) - Math.min(...m);
const ramp = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));

/* ---- a blue, flat picture: per-channel levels + balance make it grey and full */
const blue = ramp(3000, (v) => [0.1 + 0.6 * v * 0.85, 0.1 + 0.6 * v * 0.95, Math.min(1, 0.12 + 0.6 * v * 1.15)]);
const r1 = A.solve(blue, {});
const m1 = meanOf(graded(blue, r1.curves)), m0 = meanOf(blue);
check("a blue cast: the greys come out grey", spread(m1) < 0.01 && spread(m0) > 0.05, { m0, m1 });
const g1 = graded(blue, r1.curves), lum = g1.map((p) => (p[0] + p[1] + p[2]) / 3).sort((a, b) => a - b);
check("a flat picture: stretched to near black and white", lum[5] < 0.03 && lum[lum.length - 6] > 0.97, [lum[5], lum[lum.length - 6]]);

/* ---- a midtone cast that levels cannot fix (the ends already full): the middle point does it */
const mid = ramp(3000, (v) => [Math.pow(v, 0.8), v, Math.pow(v, 1.25)]);
const r2 = A.solve(mid, { what: "balance" });
const m2 = meanOf(graded(mid, r2.curves));
check("white balance only: a midtone cast taken out, the ends stay", spread(m2) < spread(meanOf(mid)) / 3 && r2.curves.r[0][0] === 0 && r2.curves.r[r2.curves.r.length - 1][0] === 1, { m2, c: r2.curves });
check("the cast is reported (red high, blue low)", r2.cast[0] > 0 && r2.cast[2] < 0, r2.cast);

/* ---- levels only: one stretch for all three - no colour change */
const r3 = A.solve(blue, { what: "levels" });
check("levels only: the same curve on R, G and B", JSON.stringify(r3.curves.r) === JSON.stringify(r3.curves.g) && JSON.stringify(r3.curves.g) === JSON.stringify(r3.curves.b), r3.curves);

/* ---- a night scene stays dark: the white point is held */
const night = ramp(3000, (v) => [0.02 + 0.25 * v, 0.02 + 0.25 * v, 0.03 + 0.28 * v]);
const r4 = A.solve(night, {});
const mn = meanOf(graded(night, r4.curves));
check("a dark scene is not turned into day (white point held at 0.6)", r4.levels.hi.every((h) => h >= 0.6) && (mn[0] + mn[1] + mn[2]) / 3 < 0.35, { lv: r4.levels, mn });

/* ---- a colourful picture with no greys: grey world at half strength, the shift held */
const red = ramp(3000, (v) => [0.5 + 0.4 * v, 0.1 + 0.2 * v, 0.1 + 0.15 * v]);
const r5 = A.solve(red, { what: "balance" });
const m5 = meanOf(graded(red, r5.curves));
check("no greys: balanced gently (a red rose stays red)", r5.grey === false && m5[0] > m5[1] + 0.2, { m5, grey: r5.grey });
check("every shift held to ±0.12 at the middle point", Object.values(r5.curves).every((c) => c.every((p) => Math.abs(p[1] - p[0]) <= A.SHIFT + 1e-6 || p[0] === 0 || p[0] === 1)), r5.curves);

/* ---- strength */
const half = A.solve(blue, { strength: 50 }), hm = meanOf(graded(blue, half.curves));
check("strength 50 %: half way", spread(hm) > spread(m1) && spread(hm) < spread(m0), [spread(m0), spread(hm), spread(m1)]);
check("a grey, full picture needs nothing (no curves)", Object.keys(A.solve(ramp(2000, (v) => [v, v, v]), {}).curves).length === 0);
check("curves are valid for the grade (they survive normalize)", JSON.stringify(FX.normalize({ grade: { curves: r1.curves } }).grade.curves) === JSON.stringify(r1.curves));

/* ---- a real clip with a cast (ffmpeg), through the file reader + an existing grade kept */
let ff = true; try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); } catch { ff = false; }
if (ff) {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "autocol_"));
  const f = path.join(T, "cast.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=10:duration=3", "-vf",
    "eq=contrast=0.6:brightness=0.05,colorchannelmixer=rr=1.0:gg=0.9:bb=0.7", "-pix_fmt", "yuv420p", f]);
  const res = A.auto({ file: f, at: [0.5, 1.5, 2.5], fx: { grade: { saturation: 110, curves: { m: [[0, 0.02], [1, 0.98]] } } } }, {});
  check("a real clip: three frames read, a yellow cast taken out (blue raised)", res.frames === 3 && res.after[2] - res.after[0] > res.before[2] - res.before[0] + 10, res);
  check("the clip's master curve is not touched (only R / G / B returned)", !res.curves.m && res.curves.b);
  let err = null; try { A.auto({ file: path.join(T, "none.mp4"), at: [0] }, {}); } catch (e) { err = e; }
  check("a file that is not there: a clear error", err && err.status === 422, err && err.message);
  fs.rmSync(T, { recursive: true, force: true });
} else console.log("SKIP: no ffmpeg - the real-clip checks did not run");

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
