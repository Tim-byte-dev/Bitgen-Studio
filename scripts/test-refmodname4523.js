#!/usr/bin/env node
// 3.452.3 - a character's new RefMod is <name>_<n>, n counting up (lib/refmods.js nextModName; routes/characters.js POST …/refmod).
// Tim (18 Dec): "when a new refmod is made for the character make it's filename character name + n (n increments)"
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 400)); } };
(async () => {
  const R = require(path.join(ROOT, "lib/refmods"));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rmn4523-")), md = path.join(tmp, "models", "refmods");
  fs.mkdirSync(path.join(md, "old"), { recursive: true });
  ok(R.nextModName("Riley", md) === "riley_1", "the first: riley_1", R.nextModName("Riley", md));
  ok(R.nextModName("Kevin Smith", "") === "kevin_smith_1", "a two-word name: kevin_smith_1 (letters, digits, _ only)");
  for (const f of ["riley_1", "riley_2", "bitgen_riley", "riley_v9", "rileyx_7", "kevin_smith_4"]) fs.writeFileSync(path.join(md, f + ".safetensors"), "x");
  ok(R.nextModName("Riley", md) === "riley_3", "riley_1 + riley_2 there -> riley_3 (bitgen_riley, riley_v9, rileyx_7 do not count)", R.nextModName("Riley", md));
  fs.writeFileSync(path.join(md, "old", "riley_6.safetensors"), "x");
  ok(R.nextModName("Riley", md) === "riley_7", "one past the highest - a gap or one in a subfolder too (riley_6 -> riley_7)");
  ok(R.nextModName("Kevin Smith", md) === "kevin_smith_5", "each character counts its own (kevin_smith_4 -> 5)");
  ok(R.nextModName("Riley", "", "riley_4") === "riley_5", "no ComfyUI folder: past the one the profile rides");
  ok(R.isOwn("Riley", "riley_3") && R.isOwn("Riley", "bitgen_riley") && R.isOwn("Riley", "old/riley_6") && !R.isOwn("Riley", "rileyx_7") && !R.isOwn("Riley", "riley_v9"), "theirs: riley_<n> and the old bitgen_riley");
  // the create route names the job's mod so - a fake app, ComfyUI pointed at the temp folder
  const CO = require(path.join(ROOT, "lib/comfy")), core = require(path.join(ROOT, "lib/core")), keepC = CO.comfyCfg, keepG = core.getConfig, keepS = R.syncWithComfy, keepM = core.makeJob;
  const C = require(path.join(ROOT, "lib/characters")), NM = "Rmn4523 Riley";
  try { C.remove(NM); } catch (e) { /* none */ }
  try {
    CO.comfyCfg = () => Object.assign({}, keepC(), { dir: tmp });
    core.getConfig = () => Object.assign({}, keepG(), { engine: Object.assign({}, keepG().engine, { backend: "comfy" }) });
    R.syncWithComfy = async (g) => ({ graph: g, missing: [], changes: [], offline: false });
    let made = null; core.makeJob = (o) => { made = o; return { id: "j1", status: "queued" }; };
    C.writeProfile(Object.assign(C.blank(NM), { name: NM, type: "person" }));
    const dd = C.datasetDir(NM); fs.mkdirSync(dd, { recursive: true }); fs.writeFileSync(path.join(dd, "a.png"), "x");
    fs.writeFileSync(path.join(md, "rmn4523_riley_1.safetensors"), "x");
    const Rt = {}; require(path.join(ROOT, "routes/characters.js")).mount({ get(u, ...f) { Rt["GET " + u] = f.pop(); }, post(u, ...f) { Rt["POST " + u] = f.pop(); }, put() {}, delete() {}, patch() {}, use() {} });
    const r = await new Promise((res) => { const o = { status() { return o; }, json: res }; Rt["POST /api/characters/:name/refmod"]({ params: { name: NM }, body: {} }, o); });
    const nameIn = made && Object.values(made.graph).map((n) => n.inputs && n.inputs.name).find((x) => typeof x === "string");
    ok(r.mod === "rmn4523_riley_2" && nameIn === "rmn4523_riley_2", "🧬 Create RefMod: the job saves rmn4523_riley_2 (rmn4523_riley_1 is there)", { mod: r.mod, nameIn, err: r.error });
  } catch (e) { ok(false, "route crashed " + (e.stack || e)); }
  CO.comfyCfg = keepC; core.getConfig = keepG; R.syncWithComfy = keepS; core.makeJob = keepM;
  try { C.remove(NM); } catch (e) { /* gone */ } fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
