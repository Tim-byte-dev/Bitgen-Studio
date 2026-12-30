#!/usr/bin/env node
/* bitGen Studio — 3.579.0: ✨ Photo's cut-out reads the PHOTO, not the bald figure (ext/pushpulldock/ppreal.js). Tim: "fix the daz generation, it seems to be cutting too much away".
 * A made-up photo: an uneven grey backdrop with noise, a body, hair and a loose shirt outside the figure's outline, a soft shadow on the ground, anti-aliased edges. */
"use strict";
const path = require("path"), fs = require("fs"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const R = require(path.join(ROOT, "ext/pushpulldock/ppreal.js")), W = 400, H = 360;
const cover = (x, y, f) => { let k = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (f(x + (i + 0.5) / 4, y + (j + 0.5) / 4)) k++; return k / 16; };
const head = (x, y) => (x - 200) ** 2 + (y - 80) ** 2 < 26 ** 2, body = (x, y) => x > 170 && x < 230 && y >= 100 && y < 320, figure = (x, y) => head(x, y) || body(x, y);
const hair = (x, y) => (x - 200) ** 2 + (y - 70) ** 2 < 38 ** 2 && y < 74, shirt = (x, y) => x > 150 && x < 250 && y > 120 && y < 210, shadow = (x, y) => (x - 270) ** 2 / 70 ** 2 + (y - 318) ** 2 / 10 ** 2 < 1;
function scene(o) {
  const q = Object.assign({ hair: [225, 200, 130], shirt: [20, 20, 26], place: false }, o), d = new Uint8ClampedArray(W * H * 4), al = new Uint8Array(W * H); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, g = 146 + 10 * (x / W - 0.5) - 8 * (y / H) + rnd() * 4; let c = q.place && (x >> 4) % 2 ? [60, 120, 50] : [g + 1, g, g - 1];
    if (!q.place) { const sh = cover(x, y, shadow); c = c.map((v) => v * (1 - 0.25 * sh)); }
    const lay = (f, col) => { const a = cover(x, y, f); if (a) c = c.map((v, k) => v * (1 - a) + col[k] * a); };
    lay(figure, [214, 160, 136]); lay(shirt, q.shirt); lay(hair, q.hair);
    d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; al[i] = figure(x + 0.5, y + 0.5) ? 255 : 0;
  }
  return { d, al };
}
const at = (r, x, y) => r.alpha[y * W + x];
const A = scene(), r = R.photoAlpha(A.al, A.d, W, H, { people: true });
check("the hair above and beside the bald head and the loose shirt are kept (the render's outline has neither)", !A.al[36 * W + 200] && at(r, 200, 36) && at(r, 166, 68) && at(r, 234, 68) && !A.al[160 * W + 155] && at(r, 155, 160) && at(r, 245, 200) && r.grown > 3000, { grown: r.grown });
check("the uneven, noisy backdrop and the shadow on the ground are not", !at(r, 20, 20) && !at(r, 380, 340) && !at(r, 300, 318) && !at(r, 270, 312) && !at(r, 120, 160), {});
let n = 0; for (let i = 0; i < r.alpha.length; i++) { const x = i % W, y = (i - x) / W, t = figure(x + 0.5, y + 0.5) || shirt(x + 0.5, y + 0.5) || hair(x + 0.5, y + 0.5); if (!!r.alpha[i] !== t) n++; }
check("the outline read from the photo is the real one to within its edge pixels", n < 700, n);
const old = R.bgMask(A.al, W, H, 2), sel = R.bgMask(r.alpha, W, H, 2); check("the old cut took the hair and the shirt away - the new one does not", old[50 * W + 200] === 1 && old[160 * W + 155] === 1 && !sel[50 * W + 200] && !sel[160 * W + 155]);
const fat = Uint8Array.from(A.al); for (let y = 100; y < 320; y++) for (let x = 230; x < 233; x++) fat[y * W + x] = 255;
const r2 = R.photoAlpha(fat, A.d, W, H, { people: true }); check("where the photo is slimmer than the figure the grey rim is taken off, no deeper", !at(r2, 232, 260) && at(r2, 226, 260) && r2.cut > 100, r2.cut);
const G = scene({ shirt: [100, 100, 100] }), g1 = R.photoAlpha(G.al, G.d, W, H, { people: true }), g0 = R.photoAlpha(G.al, G.d, W, H, {});
check("a dark grey shirt (it looks like a shadow) is kept beside a person, not under a table", at(g1, 160, 160) && !at(g0, 160, 160) && !at(g1, 300, 318));
const P = scene({ place: true }), r3 = R.photoAlpha(P.al, P.d, W, H, { people: true }); check("a photo that drew a place after all: the render's outline, as before", r3.alpha === P.al && r3.bg === null);
const E = Uint8Array.from({ length: W * H }, () => 0); check("no model: nothing happens", R.photoAlpha(E, A.d, W, H, {}).alpha === E);
// the rim: the grey un-mixed, the new place mixed in
const sky = [90, 150, 230], out = new Uint8ClampedArray(A.d); for (let i = 0; i < sel.length; i++) if (sel[i]) for (let c = 0; c < 3; c++) out[i * 4 + c] = sky[c];
const m = R.softEdge(out, A.d, r, sel, W, H, 4); let worst = 0, sum = 0, k = 0;
for (let y = 30; y < 230; y++) for (let x = 140; x < 260; x++) { const i = y * W + x; if (!sel[i]) continue; let c = sky; const lay = (f, col) => { const a = cover(x, y, f); if (a) c = c.map((v, q) => v * (1 - a) + col[q] * a); }; lay(figure, [214, 160, 136]); lay(shirt, [20, 20, 26]); lay(hair, [225, 200, 130]); const e = Math.max(...c.map((v, q) => Math.abs(v - out[i * 4 + q]))); worst = Math.max(worst, e); sum += e; k++; }
check("the rim comes out as if the person had been photographed there: no grey line, no cut (mean difference under 4 of 255)", m > 500 && sum / k < 4, { m, mean: sum / k, worst });
const w = R.leadFor({ any: true, parts: ["one person"], materials: [], people: 1 });
check("the words: the same pose and body, but hair and clothes may stand out past a bald figure's outline", /exactly the same pose and body shape/.test(w) && /may stand out past the figure's outline/.test(w), w);
const src = fs.readFileSync(path.join(ROOT, "ext/pushpulldock/ppreal.js"), "utf8");
check("both ways use it: the place filled, and the model put into an environment picture", (src.match(/bgMask\(A2, w, h, real\.bg \? 2 :/g) || []).length === 2 && !/= bgMask\(alpha,/.test(src));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exitCode = fail ? 1 : 0;
