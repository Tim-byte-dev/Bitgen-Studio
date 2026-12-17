#!/usr/bin/env node
// 3.453.0 - a character's RefMods kept in its own folder (lib/refmodStore.js; routes/characters.js adopt / forget; routes/characterModel.js).
// Tim (18 Dec): "can we keep the refmods in the characters folder?"
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 500)); } };
(async () => {
  const S = require(path.join(ROOT, "lib/refmodStore")), CO = require(path.join(ROOT, "lib/comfy")), C = require(path.join(ROOT, "lib/characters"));
  const keepC = CO.comfyCfg, tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rms453-")), md = path.join(tmp, "models", "refmods");
  fs.mkdirSync(md, { recursive: true }); fs.writeFileSync(path.join(tmp, "main.py"), "");
  CO.comfyCfg = () => Object.assign({}, keepC(), { dir: tmp, url: "http://comfy.test" });
  let offered = null;   // what the stand-in ComfyUI's RefMod loader lists (null = ComfyUI does not answer)
  S.setDeps({ fetch: async (u) => { if (offered === null) throw new Error("down"); ok(/\/object_info\/MiniMaxH3RefModsLoader$/.test(u), "asks ComfyUI's RefMod loader what it can load (" + u.replace(/^.*\/object_info/, "/object_info") + ")");
    return { ok: true, json: async () => ({ MiniMaxH3RefModsLoader: { input: { required: { mod_1: [["(none)"].concat(offered), {}] } } } }) }; } });
  const NM = "Rms453 Riley";
  try { C.remove(NM); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NM), { name: NM, type: "person" }));
  try {
    // the yaml: bitGen's own section, models/refmods FIRST, the user's own sections kept
    const yf = path.join(tmp, "extra_model_paths.yaml");
    fs.writeFileSync(yf, "comfyui:\n  base_path: D:/AI\n  loras: models/loras\n");
    let y = S.ensureYaml(); const t1 = fs.readFileSync(yf, "utf8");
    ok(y.ok && y.changed && t1.startsWith("comfyui:\n  base_path: D:/AI\n  loras: models/loras\n") && /\nbitgen_refmods:\n/.test(t1), "extra_model_paths.yaml: a bitgen_refmods section added, the user's own kept as it was", t1);
    const lines = t1.split("bitgen_refmods:")[1].split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    ok(lines[0] === "refmods: |" && lines[1] === md && lines[2] === C.charsRoot(), "refmods: ComfyUI's models/refmods first (where RefMods are saved), then bitGen's characters folder", lines);
    y = S.ensureYaml(); ok(y.ok && !y.changed && fs.readFileSync(yf, "utf8") === t1, "written once - the next time it is left alone (no restart asked again)");
    const { parseExtraPaths } = require(path.join(ROOT, "lib/comfyModels"));
    if (parseExtraPaths) { const g = parseExtraPaths(t1).groups; ok(g.bitgen_refmods && g.bitgen_refmods.refmods.join("|") === md + "|" + C.charsRoot() && g.comfyui.loras[0] === "models/loras", "bitGen's own yaml reader reads it the same way", g); }
    // nextModName counts their folder too
    const own = S.ownDir(NM); ok(own.id && own.dir === path.join(C.charDir(NM), "refmods"), "their folder: characters/" + own.id + "/refmods");
    fs.mkdirSync(own.dir, { recursive: true }); fs.writeFileSync(path.join(own.dir, "rms453_riley_3.safetensors"), "x");
    ok(require(path.join(ROOT, "lib/refmods")).nextModName(NM, [md, own.dir]) === "rms453_riley_4", "the next number counts the ones in their folder (riley_3 there -> riley_4)");
    // adopt: the landed mod moves into their folder when ComfyUI can load it there
    const Rt = {}; require(path.join(ROOT, "routes/characters.js")).mount({ get(u, ...f) { Rt["GET " + u] = f.pop(); }, post(u, ...f) { Rt["POST " + u] = f.pop(); }, put() {}, delete(u, ...f) { Rt["DELETE " + u] = f.pop(); }, patch() {}, use() {} });
    const call = (k, req) => new Promise((res) => { let st = 200; const o = { status(s) { st = s; return o; }, json(j) { res(Object.assign({ _st: st }, j)); } }; Rt[k](req, o); });
    const land = (b) => { fs.writeFileSync(path.join(md, b + ".safetensors"), Buffer.alloc(4096)); fs.writeFileSync(path.join(md, b + ".json"), "{}"); };
    land("rms453_riley_4"); offered = ["rms453_riley_4", S.relName(own.id, "rms453_riley_3"), S.relName(own.id, "rms453_riley_4")];
    let a = await call("POST /api/characters/:name/refmod/adopt", { params: { name: NM }, body: { mod: "rms453_riley_4" } });
    ok(a.ok && a.kept && a.mod === own.id + "/refmods/rms453_riley_4" && fs.existsSync(path.join(own.dir, "rms453_riley_4.safetensors")) && fs.existsSync(path.join(own.dir, "rms453_riley_4.json")) && !fs.existsSync(path.join(md, "rms453_riley_4.safetensors")),
      "a landed RefMod moves into their folder (with its .json) - ComfyUI lists it there", a);
    ok(C.readProfile(NM).refmod === own.id + "/refmods/rms453_riley_4" && /their|folder/.test(a.note), "…their profile rides it by its new name; the answer says where it is kept", a.note);
    ok(S.resolve(C.readProfile(NM).refmod) === path.join(own.dir, "rms453_riley_4.safetensors") && S.resolve("bitgen_kevin") === path.join(md, "bitgen_kevin.safetensors"), "resolve: theirs in their folder, others in models/refmods");
    // ComfyUI not restarted since the section was added: it cannot list their folder - the mod goes back
    land("rms453_riley_5"); offered = ["rms453_riley_5"];
    a = await call("POST /api/characters/:name/refmod/adopt", { params: { name: NM }, body: { mod: "rms453_riley_5" } });
    ok(a.ok && !a.kept && a.mod === "rms453_riley_5" && fs.existsSync(path.join(md, "rms453_riley_5.safetensors")) && fs.existsSync(path.join(md, "rms453_riley_5.json")) && !fs.existsSync(path.join(own.dir, "rms453_riley_5.safetensors")) && a.restart && /restart ComfyUI once/.test(a.note),
      "ComfyUI does not read their folder yet: it stays in models/refmods (works as before), the answer says to restart ComfyUI once", a);
    land("rms453_riley_6"); offered = null;
    a = await call("POST /api/characters/:name/refmod/adopt", { params: { name: NM }, body: { mod: "rms453_riley_6" } });
    ok(a.ok && !a.kept && a.mod === "rms453_riley_6" && fs.existsSync(path.join(md, "rms453_riley_6.safetensors")), "ComfyUI not answering: it stays in models/refmods", a);
    // the 🎨 Their model dropdown lists the ones in their folder
    const RM = {}; require(path.join(ROOT, "routes/characterModel.js")).mount({ get(u, ...f) { RM["GET " + u] = f.pop(); }, post(u, ...f) { RM["POST " + u] = f.pop(); } });
    const l = await new Promise((res) => { const o = { status() { return o; }, json: res }; RM["GET /api/characters/refmods"]({ query: { name: NM } }, o); });
    const top = l.mods.filter((m) => m.folder).map((m) => m.base).sort().join();
    ok(top === "rms453_riley_3,rms453_riley_4" && l.mods.some((m) => m.name === "rms453_riley_6" && m.own) && l.mods.find((m) => m.base === "rms453_riley_4").name === own.id + "/refmods/rms453_riley_4", "🎨 Their model ▸ RefMod: the ones in their folder (★) and theirs still in models/refmods", l.mods);
    // forget: removed from where it is (their folder), .json too
    C.writeProfile(Object.assign(C.readProfile(NM), { refmod: own.id + "/refmods/rms453_riley_4" }));
    const f = await call("DELETE /api/characters/:name/refmod", { params: { name: NM }, query: {} });
    ok(f.ok && !fs.existsSync(path.join(own.dir, "rms453_riley_4.safetensors")) && !fs.existsSync(path.join(own.dir, "rms453_riley_4.json")), "🗑 forget: deleted from their folder", f);
  } catch (e) { ok(false, "crashed " + (e.stack || e)); }
  CO.comfyCfg = keepC; S.setDeps({ fetch: (...a) => fetch(...a) });
  try { C.remove(NM); } catch (e) { /* gone */ } fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
