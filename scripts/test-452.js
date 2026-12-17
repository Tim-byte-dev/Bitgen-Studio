#!/usr/bin/env node
// 3.452.0 - 🗂 a character's dataset seen and edited (routes/characterDataset.js). Tim (18 Dec): "add a view dataset button in character
// editor next to the create dataset button, create a dialog with all the images as extra large icons in it. allow user to add
// images/video/audio, change captions, create refmod. AI toolkit won't install inside bitgen"
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 500)); } };
const C = require(path.join(ROOT, "lib/characters"));
(async () => {
  const NM = "Ds452 " + process.pid; try { C.remove(NM); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NM), { name: NM, type: "person", refmod: "ds452.safetensors" }));
  const dd = C.datasetDir(NM); fs.mkdirSync(path.join(dd, "clothing"), { recursive: true });
  for (const f of ["a.png", "b.jpg", "c.mp4", "d.wav", "notes.md"]) fs.writeFileSync(path.join(dd, f), "x");
  fs.writeFileSync(path.join(dd, "a.txt"), "riley on a beach");
  fs.writeFileSync(path.join(dd, "clothing", "dress.png"), "x");
  try {
    const R = {}; require(path.join(ROOT, "routes/characterDataset.js")).mount({ get(u, ...f) { R["GET " + u] = f.pop(); }, post(u, ...f) { R["POST " + u] = f.pop(); } });
    const call = (k, req) => new Promise((res) => { let st = 200; const r = { status(s) { st = s; return r; }, json(j) { res(Object.assign({ _st: st }, j)); }, sendFile(f) { res({ _st: st, sent: f }); }, end() { res({ _st: st }); } }; R[k](req, r); });
    let j = await call("GET /api/characters/dataset/list", { query: { name: NM } });
    ok(j.ok && j.refmod === "ds452.safetensors" && j.items.map((x) => (x.sub ? x.sub + "/" : "") + x.f + ":" + x.kind).join() === "a.png:image,b.jpg:image,c.mp4:video,d.wav:audio,clothing/dress.png:image", "list: pictures, a video, a sound, the clothing picture (not the .txt / .md); its RefMod", j.items);
    ok(j.items[0].caption === "riley on a beach" && j.items[1].caption === "", "…each with its caption (its same-name .txt)");
    const f = await call("GET /api/characters/dataset/file", { query: { name: NM, f: "a.png", sub: "" } });
    ok(f.sent && path.resolve(f.sent) === path.resolve(path.join(dd, "a.png")), "file: the picture itself");
    for (const bad of [{ f: "../profile.json", sub: "" }, { f: "a.png", sub: ".." }, { f: "x/../../a.png", sub: "" }, { f: "notes.md", sub: "" }]) {
      const r = await call("GET /api/characters/dataset/file", { query: Object.assign({ name: NM }, bad) });
      ok(r._st === 400 && !r.sent, "file: " + JSON.stringify(bad) + " - refused (never outside the dataset, never another kind)", r);
    }
    j = await call("POST /api/characters/dataset/caption", { body: { name: NM, f: "b.jpg", sub: "", caption: "  riley in the kitchen\r\nsmiling  " } });
    ok(j.ok && fs.readFileSync(path.join(dd, "b.txt"), "utf8") === "riley in the kitchen\nsmiling", "caption: written to b.txt (trimmed, one kind of line break)");
    j = await call("POST /api/characters/dataset/caption", { body: { name: NM, f: "b.jpg", sub: "", caption: "" } });
    ok(j.ok && !fs.existsSync(path.join(dd, "b.txt")), "an empty caption: its .txt removed");
    j = await call("POST /api/characters/dataset/caption", { body: { name: NM, f: "dress.png", sub: "clothing", caption: "red satin dress" } });
    ok(fs.readFileSync(path.join(dd, "clothing", "dress.txt"), "utf8") === "red satin dress", "…a clothing picture's caption in clothing/");
    j = await call("POST /api/characters/dataset/remove", { body: { name: NM, f: "a.png", sub: "" } });
    const rm = fs.readdirSync(path.join(dd, ".removed"));
    ok(j.ok && !fs.existsSync(path.join(dd, "a.png")) && rm.some((x) => /_a\.png$/.test(x)) && rm.some((x) => /_a\.txt$/.test(x)), "remove: moved to .removed with its caption - not deleted", rm);
    j = await call("GET /api/characters/dataset/list", { query: { name: NM } });
    ok(!j.items.some((x) => x.f === "a.png"), "…and gone from the list (.removed is not listed)");
    j = await call("GET /api/characters/dataset/list", { query: { name: "Nobody 452" } });
    ok(j._st === 404 && !j.ok, "no such character: 404");
  } catch (e) { ok(false, "crashed " + (e.stack || e)); }
  try { C.remove(NM); } catch (e) { /* gone */ }
  const RC = fs.readFileSync(path.join(ROOT, "routes/characters.js"), "utf8"), IX = fs.readFileSync(path.join(ROOT, "static/index.html"), "utf8");
  ok(/const AUDX = \[".wav", ".mp3", ".flac", ".ogg", ".m4a", ".opus"\]/.test(RC) && /IMGX\.includes\(ext\) \|\| VIDX\.includes\(ext\) \|\| AUDX\.includes\(ext\)/.test(RC), "＋ add: sound files are taken too (wav / mp3 / flac / ogg / m4a / opus)");
  ok(/id="chDatasetMake"[\s\S]{0,1200}id="chDatasetView"/.test(IX) && /src="\/static\/datasetview\.js"/.test(IX), "the 🗂 button right after 📁 Create dataset; static/datasetview.js loaded");
  // AI toolkit (misc/lora_worker.py): a fitting Python, no git needed - scripts/test-aitk452.py runs it
  const LW = fs.readFileSync(path.join(ROOT, "misc/lora_worker.py"), "utf8");
  ok(/FITS = \(10, 11, 12\)/.test(LW) && /def make_venv\(venv, base\)/.test(LW) && /def flat_requirements\(aitk, have_git\)/.test(LW) && /uv", "venv", "--seed", "-p", "3\.12"/.test(LW.replace(/\[uv, /, 'uv", ')), "ai-toolkit's install: a Python 3.10 - 3.12 venv (uv fetches 3.12), git+ lines as zips without git");
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
