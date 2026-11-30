#!/usr/bin/env node
/* bitGen Studio — 3.56.0: COLOUR MANAGEMENT (pcicc.js, IMAGE-EDITOR-GAP Round 3 item 10): the working spaces from their
 * published primaries, transforms, ICC read / write, profiles found in / embedded into PNG, JPEG, WebP; the wiring
 * (DOC_KEYS, .bgi, the ✨ AI's sRGB, the menus). Tim (verbatim): "great are u able to complete round 3 ?" */
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const I = require(path.join(X, "pcicc.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => a.every((v, i) => Math.abs(v - b[i]) <= t);
(async () => {
  /* ---- the spaces */
  const srgb = I.spaceOf("srgb"), adobe = I.spaceOf("clay"), p3 = I.spaceOf("p3"), pro = I.spaceOf("prophoto"), r2020 = I.spaceOf("rec2020");
  check("sRGB's matrix (D50, Bradford) = the published one (0.4360 0.3851 0.1431 / 0.2225 0.7169 0.0606 / 0.0139 0.0971 0.7139)", near(srgb.M, [0.4360, 0.3851, 0.1431, 0.2225, 0.7169, 0.0606, 0.0139, 0.0971, 0.7139], 0.0006), srgb.M);
  check("Adobe RGB's matrix (0.6097 0.2053 0.1492 / 0.3111 0.6257 0.0632 / 0.0195 0.0609 0.7446)", near(adobe.M, [0.6097, 0.2053, 0.1492, 0.3111, 0.6257, 0.0632, 0.0195, 0.0609, 0.7446], 0.0006), adobe.M);
  check("every space's white maps to D50 (R + G + B columns sum to the PCS white)", [srgb, adobe, p3, pro, r2020].every((s) => near([s.M[0] + s.M[1] + s.M[2], s.M[3] + s.M[4] + s.M[5], s.M[6] + s.M[7] + s.M[8]], I.D50, 0.0015)));
  check("five working spaces: sRGB, Display P3, Adobe RGB (1998), ProPhoto RGB, Rec. 2020", I.SPACES.map((s) => s[1]).join() === "sRGB IEC61966-2.1,Display P3,ClayRGB (1998 wide gamut),ProPhoto RGB,Rec. 2020");
  /* ---- transforms */
  const px = (a) => Uint8ClampedArray.from(a);
  const toA = I.transform(srgb, adobe)(px([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 0, 128]));
  check("sRGB → Adobe RGB: red (219, 0, 0), green (144, 255, 60), blue (0, 0, 250); white, black and alpha kept", near(Array.from(toA.slice(0, 12)), [219, 0, 0, 255, 144, 255, 60, 255, 0, 0, 250, 255], 2) && near(Array.from(toA.slice(12)), [255, 255, 255, 255, 0, 0, 0, 128], 0), Array.from(toA));
  const back = I.transform(adobe, srgb)(px(toA));
  check("…and back (within 2)", near(Array.from(back.slice(0, 12)), [255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255], 2), Array.from(back));
  const clip = I.transform(adobe, srgb)(px([0, 255, 0, 255]));
  check("Adobe's pure green is outside sRGB: clipped (red 0, green 255)", clip[0] === 0 && clip[1] === 255, Array.from(clip));
  const same = px([12, 34, 56, 255]);
  check("the same profile = untouched", I.transform(srgb, I.spaceOf("srgb"))(same).join() === "12,34,56,255");
  check("convertHex (a text / shape colour): #ff0000 sRGB → Adobe ≈ #db0000", /^#d[ab]0000$/.test(I.convertHex("#ff0000", srgb, adobe)), I.convertHex("#ff0000", srgb, adobe));
  check("curves: sRGB, a gamma, Rec. 2020, ProPhoto - each inverse of the other", [{ srgb: true }, { g: 2.2 }, { rec2020: true }, { prophoto: true }, { para: [3, 2.4, 1 / 1.055, 0.055 / 1.055, 1 / 12.92, 0.04045] }].every((c) => { const f = I.curveFns(c); return [0.02, 0.3, 0.7, 0.99].every((v) => Math.abs(f.fromLin(f.toLin(v)) - v) < 0.002); }));
  /* ---- ICC */
  const icc = I.writeICC(adobe), parsed = I.parseICC(icc);
  check("writeICC → parseICC: a valid v2 RGB display profile (acsp, mntr, RGB / XYZ), the same space, its name", icc.length > 400 && String.fromCharCode(...icc.subarray(36, 40)) === "acsp" && String.fromCharCode(...icc.subarray(12, 16)) === "mntr" && parsed.name === "ClayRGB (1998 wide gamut)" && I.sameProfile(parsed, adobe) && new DataView(icc.buffer).getUint32(0) === icc.length);
  check("an sRGB profile written + read is sRGB (isSRGB)", I.isSRGB(I.parseICC(I.writeICC(srgb))) && !I.isSRGB(parsed));
  const cmyk = Uint8Array.from(icc); cmyk.set([0x43, 0x4d, 0x59, 0x4b], 16);
  check("a CMYK profile is read as unsupported (left to the browser)", /CMYK/.test(I.parseICC(cmyk).unsupported || ""));
  check("not a profile = null", I.parseICC(new Uint8Array(200)) === null);
  /* ---- PNG / JPEG / WebP */
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
  const withP = await I.pngWithICC(new Uint8Array(png), icc, "ClayRGB (1998 wide gamut)", async (b) => zlib.deflateSync(Buffer.from(b)));
  const got = await I.extractICC(withP, async (b) => zlib.inflateSync(Buffer.from(b)));
  check("pngWithICC: an iCCP chunk right after IHDR (valid CRC), read back the same", got && Buffer.compare(Buffer.from(got), Buffer.from(icc)) === 0 && String.fromCharCode(...withP.subarray(37, 41)) === "iCCP" && (() => { const dv = new DataView(withP.buffer, withP.byteOffset), len = dv.getUint32(33); return dv.getUint32(41 + len) === I.crc32(withP.subarray(37, 41 + len)); })());
  const twice = await I.pngWithICC(withP, I.writeICC(srgb), "sRGB", async (b) => zlib.deflateSync(Buffer.from(b)));
  check("…embedding again replaces it (one iCCP)", (Buffer.from(twice).toString("latin1").match(/iCCP/g) || []).length === 1);
  const jpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]);
  const big = new Uint8Array(150000).map((_, i) => i & 255); big.set(icc.subarray(0, 132));
  const j2 = I.jpegWithICC(jpg, big), back2 = await I.extractICC(j2, null);
  check("jpegWithICC: a big profile split over APP2 ICC_PROFILE segments (after APP0), joined back in order", back2 && back2.length === big.length && Buffer.compare(Buffer.from(back2), Buffer.from(big)) === 0 && j2[20] === 0xff && j2[21] === 0xe2 && j2[j2.length - 1] === 0xd9);
  const riff = (() => { const body = [...Buffer.from("WEBP"), ...Buffer.from("VP8X"), 10, 0, 0, 0, 0x20, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...Buffer.from("ICCP"), ...Buffer.from(new Uint32Array([icc.length]).buffer), ...icc]; if (icc.length & 1) body.push(0); return Uint8Array.from([...Buffer.from("RIFF"), ...Buffer.from(new Uint32Array([body.length]).buffer), ...body]); })();
  check("extractICC: a WebP's ICCP chunk", Buffer.compare(Buffer.from(await I.extractICC(riff, null)), Buffer.from(icc)) === 0);
  check("extractICC: a PNG without one = null", (await I.extractICC(new Uint8Array(png), async (b) => zlib.inflateSync(Buffer.from(b)))) === null);
  /* ---- wiring */
  const src = read("ext/imageeditdock/pcicc.js"), ie = read("ext/imageeditdock/imageedit.js"), bgi = read("ext/imageeditdock/pcbgi.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
  check("Edit ▸ Color Settings… (Shift+Ctrl+K), Assign Profile…, Convert to Profile…", /addCmd\("edit\.colorsettings", "Color Settings…", "Shift\+Ctrl\+K"/.test(src) && /addCmd\("edit\.assignprofile"/.test(src) && /addCmd\("edit\.convertprofile"/.test(src));
  check("each document keeps its profile (DOC_KEYS), undo (docExtras) and .bgi too", require(path.join(X, "pcdocs.js")).DOC_KEYS.includes("profile") && /E\.docExtras = E\.docExtras \|\| \[\]\)\.push\(\{ snap: \(\) => \(\{ profile/.test(src) && /profile: clone\(S\.profile \|\| null\)/.test(bgi) && /S\.profile = m\.profile/.test(bgi));
  check("the ✨ AI sees sRGB: runAI's source through E.aiIn, its result through E.aiOut", /const aiSrc = E\.aiIn \? E\.aiIn\(src\) : src;/.test(ie) && (ie.match(/drawImage\(aiSrc, box\.x/g) || []).length === 2 && /if \(E\.aiOut\) im = E\.aiOut\(im\);/.test(ie));
  check("on screen through viewFinish (chained after pcmode's); export through fileInfoBlob (chained after pcfileplus's); opening through #ieFile (capture)", /const prevFinish = E\.viewFinish;/.test(src) && /const prevInfo = E\.fileInfoBlob;/.test(src) && /ief\.addEventListener\("change"/.test(src)
    && ie.indexOf("PCIcc.install(E)") > ie.indexOf("PCMode.install(E)") && ie.indexOf("PCIcc.install(E)") > ie.indexOf("PCFilePlus.install(E)"));
  check("ext.json (after pcassist) + installed", ext.indexOf("pcicc.js") === ext.indexOf("pcassist.js") + 1);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
