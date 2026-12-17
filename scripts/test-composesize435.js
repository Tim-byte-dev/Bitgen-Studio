#!/usr/bin/env node
/* bitGen Studio - 3.435.0 COMPOSE AT YOUR SIZE, the decision (lib/composeSize.js) and where it is made (routes/index.js /api/genimage).
 * Tim (17 Dec, verbatim): "when i want to compose an image in 16:9 and use 9:16 reference images it defaults to 9:16 and i don't get
 * the edit i want". Also runs scripts/test-composesize435.py (the graph half). */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), zlib = require("zlib");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const CZ = require(path.join(ROOT, "lib", "composeSize.js"));
// real files: a PNG, a JPEG header (SOF0 after an APP1 block) and the three WebP kinds
const crc = (b) => { let c, t = [], r = 0xffffffff; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } for (const x of b) r = t[(r ^ x) & 0xff] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const png = (w, h) => { const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2; const raw = Buffer.alloc((w * 3 + 1) * h); return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]); };
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10]), Buffer.alloc(14), Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x05, 0x00, 0x02, 0xd0, 0x03]), Buffer.alloc(16)]);
const riff = (kind, body) => { const b = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP" + kind), Buffer.alloc(4), body]); return Buffer.concat([b, Buffer.alloc(16)]); };
const vp8x = (() => { const d = Buffer.alloc(10); d.writeUIntLE(719, 4, 3); d.writeUIntLE(1279, 7, 3); return riff("VP8X", d); })();
const vp8l = (() => { const d = Buffer.alloc(5); d[0] = 0x2f; d.writeUInt32LE((719) | (1279 << 14), 1); return riff("VP8L", d); })();
const vp8 = (() => { const d = Buffer.alloc(10); d.writeUInt16LE(720, 6); d.writeUInt16LE(1280, 8); return riff("VP8 ", d); })();
check("dimsOf: PNG 720 x 1280", JSON.stringify(CZ.dimsOf(png(720, 1280))) === "[720,1280]");
check("dimsOf: JPEG (its size after an APP1 block) 720 x 1280", JSON.stringify(CZ.dimsOf(jpg)) === "[720,1280]", CZ.dimsOf(jpg));
check("dimsOf: WebP VP8X / VP8L / VP8 - 720 x 1280 each", [vp8x, vp8l, vp8].every((b) => JSON.stringify(CZ.dimsOf(b)) === "[720,1280]"), [vp8x, vp8l, vp8].map(CZ.dimsOf));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cz435-")), f916 = path.join(tmp, "tall.png");
fs.writeFileSync(f916, png(72, 128));
check("dims(file): read from the file's head", JSON.stringify(CZ.dims(f916)) === "[72,128]" && CZ.dims(path.join(tmp, "none.png")) === null);
const a = CZ.decide({ width: 1920, height: 1080, images: [f916] });
check("decide: 16:9 asked, picture 1 is 9:16 -> compose, and it says so", a.compose === true && /composed at 1920×1080 \(16:9\) - the reference pictures \(picture 1 is 9:16\) are used whole, not cropped/.test(a.why), a);
check("decide: 9:16 asked (1080 x 1920 vs 72 x 128 - within 3 %) -> the edit as before", CZ.decide({ width: 1080, height: 1920, images: [f916] }).compose === false);
check("decide: no size sent (Style's own) or no pictures -> nothing", !CZ.decide({ images: [f916] }).compose && !CZ.decide({ width: 1920, height: 1080, images: [] }).compose);
check("decide: picture 1 unreadable -> the size you asked for wins", CZ.decide({ width: 1920, height: 1080, images: [path.join(tmp, "none.webp")] }).compose === true);
fs.rmSync(tmp, { recursive: true, force: true });
const R = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
check("/api/genimage: only when Basic Settings SENT a size (Override on + a size) and there are pictures; compose_size on the job + the note",
  /if \(\(p\.images \|\| \[\]\)\.length && styles\.numOrNull\(b\.width\) !== null && styles\.numOrNull\(b\.height\) !== null\) \{\s*const cz = require\("\.\.\/lib\/composeSize"\)\.decide\(\{ width: p\.width, height: p\.height, images: p\.images \}\);\s*if \(cz\.compose\) \{ p\.compose_size = true;/.test(R));
check("never in server.js", !/composeSize|compose_size/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")));
const py = require("child_process").spawnSync("python3", [path.join(__dirname, "test-composesize435.py")], { encoding: "utf8" });
const m = /RESULT: (\d+) passed, (\d+) failed/.exec(py.stdout || "");
check("the graph half (test-composesize435.py) passes", m && +m[2] === 0 && +m[1] >= 9, (py.stdout || "").split("\n").filter((l) => /FAIL|RESULT/.test(l)).concat(py.stderr || ""));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
