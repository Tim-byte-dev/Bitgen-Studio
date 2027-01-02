#!/usr/bin/env node
/* bitGen Studio 3.603.0 - a big layer as a PNG strip by strip (ext/imageeditdock/pcbigpng.js). Every pixel comes back the same, read by another decoder; only strips are ever asked for. */
"use strict";
const path = require("path"), zlib = require("zlib"), fs = require("fs"), B = require(path.join(__dirname, "..", "ext", "imageeditdock", "pcbigpng.js"));
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
function decode(u8) {   // a small decoder of its own (None / Sub / Up)
  const b = Buffer.from(u8); let at = 8, idat = [], w, h, bad = 0, types = []; while (at < b.length) { const n = b.readUInt32BE(at), t = b.toString("latin1", at + 4, at + 8), d = b.subarray(at + 8, at + 8 + n); if (zlib.crc32 ? zlib.crc32(b.subarray(at + 4, at + 8 + n)) !== b.readUInt32BE(at + 8 + n) : false) bad++; types.push(t); if (t === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); } if (t === "IDAT") idat.push(d); at += n + 12; }
  const r = zlib.inflateSync(Buffer.concat(idat)), L = w * 4, out = new Uint8Array(L * h); for (let y = 0; y < h; y++) { const f = r[y * (L + 1)]; for (let i = 0; i < L; i++) out[y * L + i] = r[y * (L + 1) + 1 + i] + (f === 1 ? (i > 3 ? out[y * L + i - 4] : 0) : f === 2 ? (y ? out[(y - 1) * L + i] : 0) : 0); } return { w, h, out, bad, types, left: r.length - (L + 1) * h };
}
(async () => {
  check("crc32: the known value of 123456789", B.crc32(Buffer.from("123456789")) === 0xcbf43926);
  const w = 97, h = 300, px = new Uint8ClampedArray(w * h * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) & 255;
  for (let y = 40; y < 290; y++) for (let x = 5; x < 80; x++) { const i = (y * w + x) * 4; if (y < 150) { px[i] = 90; px[i + 1] = 178; px[i + 2] = 247; px[i + 3] = 255; } else for (let k = 0; k < 4; k++) px[i + k] = rnd(); }
  let most = 0; const cv = (d) => ({ width: w, height: h, getContext: () => ({ getImageData: (x, y, W, H) => { most = Math.max(most, H); return { data: d.slice(y * W * 4, (y + H) * W * 4) }; } }) });
  const u = await B.encode(cv(px)), r = decode(u);
  check("every pixel comes back the same (empty, flat and noisy rows, across the strips)", r.w === w && r.h === h && r.left === 0 && Buffer.compare(Buffer.from(r.out), Buffer.from(px.buffer)) === 0); check("only strips are read, never the whole layer", most === 128, most);
  check("a PNG: IHDR first, IEND last, every checksum right", r.types[0] === "IHDR" && r.types[r.types.length - 1] === "IEND" && !r.bad, r.types);
  const e = await B.encode(cv(new Uint8ClampedArray(w * h * 4))); check("an empty layer is tiny", e.length < 1000 && decode(e).out.every((v) => !v), e.length);
  check("only big layers take this way: A1 at 300 dpi does, A1 at 96 dpi and a 4K picture do not", B.wants({ width: 7016, height: 9933 }) && !B.wants({ width: 2245, height: 3179 }) && !B.wants({ width: 3840, height: 2160 }) && !B.wants(null));
  const X = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "ext", "imageeditdock", "ext.json"), "utf8")).scripts, bg = fs.readFileSync(path.join(__dirname, "..", "ext", "imageeditdock", "pcbgi.js"), "utf8");
  check("Save Project uses it", X.indexOf("pcbigpng.js") > -1 && X.indexOf("pcbigpng.js") < X.indexOf("pcbgi.js") && /PCBigPng\.wants\(c\) \? win\.PCBigPng\.encode\(c\)/.test(bg));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
