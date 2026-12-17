#!/usr/bin/env node
// 3.451.2 - time limits on an LLM ask (lib/llmChat.js): an answer that never comes no longer holds the model's turn (lib/llmLease.js) for
// ever - after 3.449.1 every character would have waited behind it. A whole answer: llm.timeout_s; a streamed one: llm.first_s for the
// first words, then llm.idle_s between words. The turn is given back; the reason is said.
"use strict";
const path = require("path"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 500)); } };
const LC = require(path.join(ROOT, "lib/llmChat")), LL = require(path.join(ROOT, "lib/llmLease"));
const keep = setInterval(() => {}, 1000);
(async () => {
  let up = null;
  const core = { getConfig: () => ({ llm: { port: 1, max_tokens: 50, timeout_s: 0.3, first_s: 0.3, idle_s: 0.3 } }), llamaState: () => ({ file: up, proc: up ? {} : null }),
    llmPaths: () => ({ dir: "/nowhere" }), ensureLlama: async (f) => { up = f; } };
  const realFetch = global.fetch, aborted = () => Object.assign(new Error("This operation was aborted"), { name: "AbortError" });
  const m = [{ role: "user", content: "hi" }];
  // 1. a whole answer that never comes
  global.fetch = (url, o) => new Promise((res, rej) => { o.signal.addEventListener("abort", () => rej(aborted())); });
  let t0 = Date.now(); const a = await LC.complete(core, { messages: m, llm_file: "riley.gguf" });
  ok(!a.ok && a.timeout && /no answer in 0\.3 s/.test(a.error) && Date.now() - t0 < 3000, "a whole answer that never comes: stopped after llm.timeout_s, said why", a);
  ok(LL.state().users === 0, "…the model's turn given back");
  // 2. a stream that stops half way
  global.fetch = (url, o) => { let ctl; const body = new ReadableStream({ start(c) { ctl = c; c.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Hi "}}]}\n\n')); } });
    o.signal.addEventListener("abort", () => { try { ctl.error(aborted()); } catch (e) { /* closed */ } });
    return Promise.resolve(new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } })); };
  const got = []; t0 = Date.now();
  const b = await LC.complete(core, { messages: m, llm_file: "riley.gguf", onToken: (d) => got.push(d.content) });
  ok(!b.ok && b.timeout && /0\.3 s without a word/.test(b.error) && got.join("") === "Hi " && Date.now() - t0 < 3000, "a stream that stops: its first words came, then llm.idle_s without one - stopped, said why", b);
  // 3. a stream that keeps coming slowly but steadily is NOT stopped (each word resets the clock)
  global.fetch = (url, o) => { let n = 0; const body = new ReadableStream({ async pull(c) { await new Promise((r) => setTimeout(r, 150)); if (n++ < 5) c.enqueue(new TextEncoder().encode(`data: {"choices":[{"delta":{"content":"w${n} "}}]}\n\n`)); else { c.enqueue(new TextEncoder().encode("data: [DONE]\n\n")); c.close(); } } });
    return Promise.resolve(new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } })); };
  const c = await LC.complete(core, { messages: m, llm_file: "riley.gguf", onToken: () => {} });
  ok(c.ok && /w1 w2 w3 w4 w5/.test(c.text), "a slow but steady stream (0.75 s in all, a word every 0.15 s): it finishes - only silence stops it", c);
  // 4. a quick whole answer: fine, and no timer left to fire later
  global.fetch = () => Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content: "hello" } }] }), { status: 200, headers: { "Content-Type": "application/json" } }));
  const d = await LC.complete(core, { messages: m, llm_file: "riley.gguf" });
  await new Promise((r) => setTimeout(r, 500));
  ok(d.ok && d.text === "hello" && LL.state().users === 0, "a quick answer: as before, the turn given back");
  global.fetch = realFetch; clearInterval(keep);
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL crashed " + (e.stack || e)); console.log(`RESULT: ${pass} passed, ${fail + 1} failed`); process.exit(1); });
