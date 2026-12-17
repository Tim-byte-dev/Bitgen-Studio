#!/usr/bin/env node
// 3.452.2 - the 🧬 RefMod dropdown in 🎨 Their model (routes/characterModel.js). Tim (18 Dec): "refmod works, but could you put a dropdown
// with all the character refmods under video model dropdown in models/loras in character editor"
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 500)); } };
(async () => {
  const CO = require(path.join(ROOT, "lib/comfy")), keep = CO.comfyCfg;
  const cdir = fs.mkdtempSync(path.join(os.tmpdir(), "rm4522-")), md = path.join(cdir, "models", "refmods");
  fs.mkdirSync(path.join(md, "people"), { recursive: true });
  for (const f of ["bitgen_rm4522_riley.safetensors", "bitgen_rm4522_riley_v2.safetensors", "bitgen_kevin.safetensors", "people/jazz_singer.safetensors", "notes.txt"]) fs.writeFileSync(path.join(md, f), Buffer.alloc(2048));
  CO.comfyCfg = () => Object.assign({}, keep(), { dir: cdir });
  const C = require(path.join(ROOT, "lib/characters")), NM = "Rm4522 Riley";
  try { C.remove(NM); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NM), { name: NM, type: "person", refmod: "bitgen_kevin" }));
  try {
    const R = {}; require(path.join(ROOT, "routes/characterModel.js")).mount({ get(u, ...f) { R["GET " + u] = f.pop(); }, post(u, ...f) { R["POST " + u] = f.pop(); } });
    const call = (k, req) => new Promise((res) => { let st = 200; const r = { status(s) { st = s; return r; }, json(j) { res(Object.assign({ _st: st }, j)); } }; R[k](req, r); });
    let j = await call("GET /api/characters/refmods", { query: { name: NM } });
    ok(j.ok && j.current === "bitgen_kevin" && j.mods.map((m) => (m.own ? "★" : "") + m.name).join() === "★bitgen_rm4522_riley,★bitgen_rm4522_riley_v2,bitgen_kevin,people/jazz_singer",
      "every RefMod in ComfyUI's models/refmods (its subfolder too, not the .txt), hers first (★); the one she rides now", j.mods);
    ok(j.mods.every((m) => m.size === 2048), "…with their sizes");
    j = await call("POST /api/characters/refmods", { body: { name: NM, mod: "bitgen_rm4522_riley_v2" } });
    ok(j.ok && j.current === "bitgen_rm4522_riley_v2" && C.readProfile(NM).refmod === "bitgen_rm4522_riley_v2", "a pick: saved as her profile's refmod (what her H3 videos ride)");
    j = await call("POST /api/characters/refmods", { body: { name: NM, mod: "people/jazz_singer" } });
    ok(C.readProfile(NM).refmod === "people/jazz_singer", "…one in a subfolder too");
    j = await call("POST /api/characters/refmods", { body: { name: NM, mod: "" } });
    ok(j.ok && j.current === "" && !C.readProfile(NM).refmod, "— none —: no RefMod");
    for (const bad of ["../evil", "/abs", "a:b"]) { const r = await call("POST /api/characters/refmods", { body: { name: NM, mod: bad } }); ok(r._st === 400 && !C.readProfile(NM).refmod, "refused: " + bad); }
    C.writeProfile(Object.assign(C.readProfile(NM), { refmod: "gone_mod" }));
    j = await call("GET /api/characters/refmods", { query: { name: NM } });
    ok(j.mods[0].name === "gone_mod" && j.mods[0].missing && j.current === "gone_mod", "a mod she rides that is not in the folder: listed first, marked missing (another ComfyUI?)");
    j = await call("GET /api/characters/refmods", { query: { name: "Nobody 4522" } });
    ok(j._st === 404, "no such character: 404");
  } catch (e) { ok(false, "crashed " + (e.stack || e)); }
  CO.comfyCfg = keep; try { C.remove(NM); } catch (e) { /* gone */ } fs.rmSync(cdir, { recursive: true, force: true });
  const cm = fs.readFileSync(path.join(ROOT, "static/charmind.js"), "utf8");
  ok(/<label for="mmVid">Video style<\/label>[\s\S]{0,400}<label for="mmRefmod">RefMod<\/label>/.test(cm) && /class="mmrefmod"/.test(cm), "🎨 Their model: the RefMod dropdown right under Video style");
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
