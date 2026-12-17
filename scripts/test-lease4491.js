#!/usr/bin/env node
// 3.449.1 - one local model at a time, taken in turn (lib/llmLease.js). Tim (17 Dec): "my llms got really slow" … "they are not responding"
// - Kevin, Riley, Sam and the prompt docker each on their own model: two asks at once stopped each other's model, neither answered.
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got)); } };
const L = require(path.join(ROOT, "lib/llmLease"));
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 5));
const keep = setInterval(() => {}, 1000);   // the lease's own timers do not hold the process open (unref)
(async () => {
  // ---- the lease itself
  L.reset();
  const a1 = await L.take("A.gguf"), a2 = await L.take("A.gguf");
  ok(L.state().users === 2 && L.state().file === "A.gguf", "two asks for the model that is up: side by side");
  let bGot = null; const pb = L.take("B.gguf").then((r) => { bGot = r; return r; });
  await tick();
  ok(!bGot && L.state().waiting.join() === "B.gguf", "an ask for another model waits");
  let a3Got = null; const pa3 = L.take("A.gguf").then((r) => { a3Got = r; return r; });
  await tick();
  ok(!a3Got, "an ask for the running model after a waiting one waits too (nothing waits for ever)");
  ok((await L.take("C.gguf", { background: true })) === null, "a background ask: null at once, never waits or swaps");
  a1(); a1(); await tick(); ok(!bGot, "one of two done (a second release of the same lease counts once): still waiting");
  a2(); await tick();
  ok(!!bGot && L.state().file === "B.gguf" && !a3Got, "both done -> the other model's turn, the later A ask still waits");
  bGot(); await tick(); ok(!!a3Got && L.state().file === "A.gguf", "then A again");
  a3Got(); await pb; await pa3;
  ok(L.state().users === 0 && !L.state().waiting.length, "all released");
  const x1 = await L.take("A.gguf"), w = L.take("B.gguf", { waitMs: 30 }); let err = null; try { await w; } catch (e) { err = e; }
  ok(err && err.status === 503 && /waited/.test(err.message) && !L.state().waiting.length, "waiting too long: an error that says why, out of the queue");
  x1();
  ok((await L.run("A.gguf", async () => 7)) === 7 && L.state().users === 0, "run(): the result, released after");

  // ---- llmChat.complete holds it from the load to the end of its answer (a stand-in core + fetch)
  L.reset();
  const log = []; let up = null;
  const core = { getConfig: () => ({ llm: { port: 1, max_tokens: 50 } }), llamaState: () => ({ file: up, proc: up ? {} : null }),
    llmPaths: () => ({ dir: "/nowhere" }), ensureLlama: async (f) => { log.push("load " + f); await tick(20); up = f; } };
  const realFetch = global.fetch;
  global.fetch = async (url, o) => { const want = up; log.push("ask " + want); await tick(40);
    if (up !== want) return new Response("", { status: 503 });   // its model was swapped away mid-answer
    log.push("answer " + want);
    return new Response(JSON.stringify({ choices: [{ message: { content: "hi from " + want } }] }), { status: 200, headers: { "Content-Type": "application/json" } }); };
  const LC = require(path.join(ROOT, "lib/llmChat"));
  const m = [{ role: "user", content: "hi" }];
  const [r1, r2, r3] = await Promise.all([LC.complete(core, { messages: m, llm_file: "kevin.gguf" }), LC.complete(core, { messages: m, llm_file: "riley.gguf" }), LC.complete(core, { messages: m, llm_file: "kevin.gguf" })]);
  ok(r1.ok && /kevin/.test(r1.text) && r2.ok && /riley/.test(r2.text) && r3.ok && /kevin/.test(r3.text), "Kevin, Riley and Kevin at once: all three answer, each from its own model", [r1, r2, r3]);
  ok(log.indexOf("answer kevin.gguf") < log.indexOf("load riley.gguf") && log.lastIndexOf("load riley.gguf") < log.indexOf("answer riley.gguf"), "Riley's model loads only after Kevin's answer is done", log);
  up = "riley.gguf";
  const bg = await LC.complete(core, { messages: m, llm_file: "kevin.gguf", background: true });
  ok(!bg.ok && bg.busy && up === "riley.gguf", "a background ask (✍ idle descriptions) for another model: busy, the model left as it is", bg);
  const bg2 = await LC.complete(core, { messages: m, llm_file: "riley.gguf", background: true });
  ok(bg2.ok, "…for the model that is up: it runs", bg2);
  global.fetch = realFetch;
  ok(L.state().users === 0, "every lease given back");

  // ---- pins: one load at a time; the other loaders take it; the idle writer is a background ask
  const coreSrc = fs.readFileSync(path.join(ROOT, "lib/core.js"), "utf8");
  ok(/let llamaLoading = null;/.test(coreSrc) && /while \(llamaLoading\)/.test(coreSrc) && /async function ensureLlamaNow\(file\)/.test(coreSrc), "core.ensureLlama: one load at a time (a second ask waits for it, never kills it)");
  ok(/llmLease"\)\.take/.test(fs.readFileSync(path.join(ROOT, "lib/quickPrompt.js"), "utf8")) && /llmLease"\)\.run\(path\.basename\(file\)/.test(fs.readFileSync(path.join(ROOT, "routes/index.js"), "utf8")), "the quick prompt's chat and the dropdown's load take it too");
  ok(/background: true/.test(fs.readFileSync(path.join(ROOT, "static/libidle.js"), "utf8")) && /d\.busy && !d\.wrote/.test(fs.readFileSync(path.join(ROOT, "static/libidle.js"), "utf8")), "the ✍ idle writer asks as a background job; busy is not a failure");
  const LD = require(path.join(ROOT, "lib/libraryDescribe"));
  let seen = null; const C = require(path.join(ROOT, "lib/characters"));
  ok(typeof LD.due === "function" && /loaded: !!up/.test(fs.readFileSync(path.join(ROOT, "lib/libraryDescribe.js"), "utf8")), "due(): the characters whose LLM is up come first");
  void seen; void C;
  clearInterval(keep);
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL crashed", e.stack || e); console.log(`RESULT: ${pass} passed, ${fail + 1} failed`); process.exit(1); });
