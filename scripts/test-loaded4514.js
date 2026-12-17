#!/usr/bin/env node
// 3.451.4 - only characters whose LLM is the one loaded may write first (lib/llmLoaded.js). Tim (18 Dec): "only allow messages from
// characters that are loaded" - a 💌 message or a 🤳 / 🎥 of its own used to load its model and unload the one Tim talked on.
"use strict";
const path = require("path"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 400)); } };
const LD = require(path.join(ROOT, "lib/llmLoaded"));
const coreWith = (st, ext) => ({ getConfig: () => ({ llm: ext ? { external_url: ext } : {} }), llamaState: () => st });
(async () => {
  const riley = { name: "Riley", llm_file: "E:\\\\models\\\\supergemma4-26b-fast-v2-Q4_K_M.gguf" }, plain = { name: "Plain" };
  ok(await LD.up(riley, { core: coreWith({ proc: null, file: "" }), remote: false }) === false, "nothing loaded: Riley may not write first (it would load her model)");
  ok(await LD.up(riley, { core: coreWith({ proc: {}, file: "/m/supergemma4-26b-fast-v2-Q4_K_M.gguf" }), remote: false }) === true, "her model is the one loaded (another folder, the same file): she may");
  ok(await LD.up(riley, { core: coreWith({ proc: {}, file: "/m/Qwen3.8-27B-UD-Q4_K_M.gguf" }), remote: false }) === false, "Kevin's model is loaded: she may not (it would unload his)");
  ok(await LD.up(plain, { core: coreWith({ proc: {}, file: "/m/Qwen3.8-27B-UD-Q4_K_M.gguf" }), remote: false }) === true, "a character with no LLM of its own uses whatever is loaded: it may");
  ok(await LD.up(riley, { core: coreWith({ proc: null }, "http://box:8080/v1/chat/completions") }) === true, "Settings' external LLM URL: nothing to swap - she may");
  ok(await LD.up(null, { remote: false }) === false, "no character: no");
  // the real routes and steps on this machine (no llama-server here = nothing loaded)
  const C = require(path.join(ROOT, "lib/characters")), I = require(path.join(ROOT, "lib/characterInitiative")), core = require(path.join(ROOT, "lib/core"));
  const NM = "Loaded4514 " + process.pid; try { C.remove(NM); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NM), { name: NM, type: "person", llm_file: "stand-in.gguf", initiative: { on: true } }));
  try {
    const R = {}; require(path.join(ROOT, "routes/characterTalk.js")).mount({ get(u, ...f) { R["GET " + u] = f.pop(); }, post(u, ...f) { R["POST " + u] = f.pop(); } });
    const get = (k) => new Promise((res) => { const r = { status() { return r; }, json(j) { res(j); } }; Promise.resolve(R[k]({ query: {} }, r)); });
    const up = (await LD.up(C.readProfile(NM), { core })) === true;
    const inDue = I.due().includes(NM), d = await get("GET /api/characters/initiative/due");
    ok(!up && (!inDue || !d.due.includes(NM)), "GET /api/characters/initiative/due: due by its rules, but its LLM is not loaded - left out", { inDue, due: d.due });
    const sh = await get("GET /api/characters/initiative/shots");
    ok(Array.isArray(sh.due) && !sh.due.includes(NM), "GET /api/characters/initiative/shots: left out too", sh);
    const c = await I.compose(core, { name: NM, now: new Date(2026, 11, 18, 11, 0) });
    ok(!c.ok && (c.notLoaded || /not/.test(c.why)), "compose (the message itself): not loaded - nothing written, its model never loaded", c);
    const s = await require(path.join(ROOT, "lib/characterSelfie")).prompt(core, { name: NM, kind: "image", own: true, now: new Date(2026, 11, 18, 11, 0) });
    ok(!s.ok && s.skip && s.notLoaded, "a selfie of its own: skipped for the same reason", s);
  } catch (e) { ok(false, "crashed " + (e.stack || e)); }
  try { C.remove(NM); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
