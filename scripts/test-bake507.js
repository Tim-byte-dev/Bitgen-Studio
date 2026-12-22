#!/usr/bin/env node
/* bitGen Studio 3.507.0 - "the bake button (bake checkpoint) is not doing anything" (Tim): ComfyUI was not running. lib/comfyGate.js: the
 * queue starts it, waits for it, and says why when it cannot - with the REAL queue. */
"use strict";
const path = require("path"), ROOT = path.join(__dirname, ".."), L = (f) => require(path.join(ROOT, "lib", f));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got).slice(0, 900)); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const G = L("comfyGate.js"), run = async (C, o) => { const j = { params: { mode: "lora_merge" } }; for (let i = 0; i < 200; i++) { const g = G.gate(j, Object.assign({ comfy: C, every: 5 }, o)); if (!g || g.error) return { g, i }; await sleep(5); } return { g: "never" }; };
  let n = 0, started = 0; const up = await run({ status: async () => ({ reachable: started && ++n > 5, managed: !!started }), ensure: async (o) => { started += o.force ? 1 : 0; return { starting: true }; } });
  check("not running: started once (also when videos use another engine), waited for, then the job goes", up.g === null && started === 1 && up.i > 3, [up, started]);
  let ens = 0; const on = await run({ status: async () => ({ reachable: true }), ensure: async () => { ens++; } }); check("already running: nothing is started", on.g === null && ens === 0, on);
  const no = await run({ status: async () => ({}), ensure: async () => { throw new Error("no ComfyUI folder set"); } }); check("it cannot be started: the reason", /could not be started: no ComfyUI folder set/.test(no.g.error), no);
  let k = 0; const gone = await run({ status: async () => ({ managed: ++k > 1 && k < 4 }), ensure: async () => ({}) }); check("it started and went away: said, not waited for", /went away again/.test(gone.g.error), gone);
  const late = await run({ status: async () => ({ managed: true }), ensure: async () => ({}) }, { max: 60 }); check("it never answers: given up", /did not answer/.test(late.g.error), late);
  check("a render is not held", G.gate({ params: { mode: "t2v" } }) === null);
  const comfy = L("comfy.js"), core = L("core.js"), k0 = { s: comfy.status, e: comfy.ensure }; comfy.status = async () => ({}); comfy.ensure = async () => { throw new Error("no launcher found"); };
  const j = core.makeJob({ mode: "lora_merge", prompt: "bake", no_assets: true, ft: {} }); for (let i = 0; i < 60 && !/failed|done/.test(j.status); i++) await sleep(100);
  check("the real queue: the job fails with the reason and the queue goes on", j.status === "failed" && /starting ComfyUI first/.test(j.log.join()) && /no launcher found/.test(j.log.join()) && !core.isRunning(), [j.status, j.log]);
  Object.assign(comfy, { status: k0.s, ensure: k0.e }); require("fs").rmSync(j.dir, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
