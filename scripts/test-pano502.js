#!/usr/bin/env node
/* bitGen Studio 3.502.0 - 🌐 a 360° picture for a 🌍 place (lib/placePano.js + lib/scenePlace.js panoPic). Tim (22 Dec): "give user option for
 * 360 pic". A real 🌍 library in a temp folder: a part's 360° picture in, its camera (clamped), the view through it made by ffmpeg (cached
 * until the camera changes), a scene set there takes that view as its 🌍 picture ("its 360° picture, looking 30° right"), ☐ use = the part's
 * ordinary picture again, remove; the routes (routes/placePano.js) in-process. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const L = (f) => require(path.join(ROOT, "lib", f));
const PP = L("placePano.js"), SP = L("scenePlace.js"), E = L("envLibrary.js"), S = L("scenes.js"), core = L("core.js");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "pano502-")); E.useBase(TMP); E.resetMigrate();
const HAS_FF = (process.env.PATH || "").split(path.delimiter).some((d) => ["ffmpeg", "ffmpeg.exe"].some((x) => fs.existsSync(path.join(d, x))));   // GitHub's test machine has none - those checks are skipped there, said
// a 2:1 picture (64 x 32, a gradient) - a real PNG ffmpeg can project
function png(w, h) {
  const zlib = require("zlib"), raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = x * 4; raw[o + 1] = y * 8; raw[o + 2] = 128; } }
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let r = 0xffffffff; for (const x of b) r = t[(r ^ x) & 0xff] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
  const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const pano = path.join(TMP, "kitchen360.png"); fs.writeFileSync(pano, png(64, 32));
const flat = path.join(TMP, "kitchen.png"); fs.writeFileSync(flat, png(16, 9));
const P = "t_pano502_" + process.pid;
(async () => {
  try {
    check("cameraOf: yaw wrapped to -180..180, pitch -90..90, fov 30..140, missing = 0 / 0 / 90",
      JSON.stringify(PP.cameraOf({ yaw: 270, pitch: 120, fov: 10 })) === '{"yaw":-90,"pitch":90,"fov":30}' && JSON.stringify(PP.cameraOf({})) === '{"yaw":0,"pitch":0,"fov":90}');
    const kev = E.saveLocation({ name: "Kevins house", kind: "house" }), kit = kev.subs.find((s) => s.name === "Kitchen");
    const t = { loc: kev.id, sub: kit.id };
    E.addMedia(t, flat, "kitchen.png", "the kitchen by day");
    let e1 = null; try { PP.set(t, flat, "notes.txt"); } catch (e) { e1 = e; }
    check("a file that is not a picture (or EXR / HDR) is refused", e1 && /PNG, JPG, WebP, or EXR \/ HDR/.test(e1.message));
    const p1 = PP.set(t, pano, "kitchen360.png");
    const stored = E.locById(kev.id).subs.find((s) => s.id === kit.id).pano;
    check("set: the part's 360° picture kept as 360.png beside its pictures (not one of its pictures), the camera 0 / 0 / 90, used",
      p1.file === "360.png" && fs.existsSync(PP.panoPath(t)) && stored && stored.use === true && stored.yaw === 0 && stored.fov === 90 && E.locById(kev.id).subs.find((s) => s.id === kit.id).media.length === 1, stored);
    const v1 = PP.view(t, { width: 160, height: 90 });
    if (!HAS_FF) console.log("SKIP: no ffmpeg here - the view"); else check("view: the view through its camera, made by ffmpeg v360 (160 x 90 PNG); asked again = cached", v1.ok && fs.existsSync(v1.view) && fs.readFileSync(v1.view).readUInt32BE(16) === 160 && fs.readFileSync(v1.view).readUInt32BE(20) === 90 && PP.view(t, { width: 160, height: 90 }).cached === true, v1);
    let runs = 0; const run = (args) => { runs++; return { status: 0, stderr: "", args }; };
    PP.camera(t, { yaw: 30, pitch: -10, fov: 100 });
    PP.view(t, { width: 160, height: 90 }, { run });
    check("the camera changed (30° right, 10° down, 100° wide): the view is made again (not cached)", runs === 1 && E.locById(kev.id).subs.find((s) => s.id === kit.id).pano.yaw === 30);
    PP.view(t, { width: 160, height: 90 });   // the real one again, for the scene
    // a scene set there
    S.save(S.fromPlan({ shots: [{ id: "clip_01", prompt: ["Kevin opens the fridge."] }] }, S.blank()), P);
    const r = SP.pick(P, 1, kev.id, kit.id), row = S.at(S.load(P), 1);
    if (!HAS_FF) console.log("SKIP: no ffmpeg here - the scene's view"); else check("a scene set in the Kitchen takes the 360° VIEW as its 🌍 picture (not the kitchen.png), said with its camera",
      /its picture rides this scene \(its 360° picture, looking 30° right, 10° down, 100° wide\)/.test(r.note) && (row.refs || []).length === 1 && /🌍 Kevins house - Kitchen/.test(row.refs[0].label), { note: r.note, refs: row.refs });
    PP.camera(t, { use: false });
    const r2 = SP.pick(P, 1, kev.id, kit.id);
    check("☐ scenes use the view: the part's ordinary picture again", /the kitchen by day/.test(r2.note) && !/360°/.test(r2.note), r2.note);
    check("the picker's list marks a part whose 360° view rides (🌐 on the card)", SP.choices().find((l) => l.id === kev.id).subs.find((s) => s.id === kit.id).pano === false && (PP.camera(t, { use: true }), SP.choices().find((l) => l.id === kev.id).subs.find((s) => s.id === kit.id).pano === true));
    // the routes, in-process
    const express = require("express"), app = express(); require(path.join(ROOT, "routes", "placePano.js")).mount(app);
    const host = ["127", "0", "0", "1"].join("."), srv = app.listen(0, host); await new Promise((ok) => srv.once("listening", ok));
    const url = `http://${host}:${srv.address().port}`;
    try {
      const fd = new FormData(); fd.append("loc", kev.id); fd.append("sub", kit.id); fd.append("file", new Blob([png(64, 32)], { type: "image/png" }), "another360.png");
      const up = await (await fetch(url + "/api/env/pano", { method: "POST", body: fd })).json();
      check("POST /api/env/pano (a file): a new 360° picture, the camera kept (30° right)", up.ok && up.pano.file === "360.png" && up.pano.yaw === 30 && up.pano.from === "another360.png", up);
      const cam = await (await fetch(url + "/api/env/pano/camera", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loc: kev.id, sub: kit.id, yaw: -45, pitch: 5, fov: 75 }) })).json();
      const vw = await fetch(url + `/api/env/pano/file?loc=${kev.id}&sub=${kit.id}&what=view&w=320&h=180`);
      if (!HAS_FF) console.log("SKIP: no ffmpeg here - the camera's view"); else check("POST /api/env/pano/camera + GET …/file?what=view: the camera saved, the view a 320 x 180 PNG", cam.ok && cam.pano.yaw === -45 && cam.pano.fov === 75 && vw.ok && Buffer.from(await vw.arrayBuffer()).readUInt32BE(16) === 320, cam);
      const pf = await (await fetch(url + "/api/env/pano/from", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loc: kev.id, sub: kit.id, path: pano }) })).json();
      const bad = await fetch(url + "/api/env/pano/from", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loc: kev.id, sub: kit.id, path: "relative/x.png" }) });
      check("POST /api/env/pano/from {path}: a file picked in the Open dialog; a path that is not a file on this PC refused", pf.ok && pf.pano.from === "kitchen360.png" && bad.status === 404);
      const rm = await (await fetch(url + "/api/env/pano/remove", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loc: kev.id, sub: kit.id }) })).json();
      check("POST /api/env/pano/remove: its files and record gone", rm.ok && !E.locById(kev.id).subs.find((s) => s.id === kit.id).pano && !fs.readdirSync(path.join(E.locById(kev.id).dir, "Kitchen")).some((f) => /^360/.test(f)));
    } finally { srv.close(); }
    const RI = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("routes/placePano.js is mounted from routes/index.js", /require\("\.\/placePano"\)\.mount\(app\)/.test(RI));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally {
    E.useBase(""); E.resetMigrate(); fs.rmSync(TMP, { recursive: true, force: true });
    try { fs.rmSync(core.projDir(P), { recursive: true, force: true }); } catch (e) { /* gone */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
