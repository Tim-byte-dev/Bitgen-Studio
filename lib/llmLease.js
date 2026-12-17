/* bitGen Studio — lib/llmLease.js (3.449.1): ONE LOCAL MODEL AT A TIME, TAKEN IN TURN.
 * Tim (17 Dec): "my llms got really slow" … "they are not responding" - Kevin (Qwen3.8 27B), Riley (another 26B), Sam and the prompt
 * docker each have their own model, and llama-server holds one. Two asks at once for two models (a talk + a character's own 💌 / 🤳,
 * the ✍ idle library descriptions of 3.448.0, a goal …) each STOPPED the other's model and loaded its own - the first ask's answer
 * died with its server, it loaded again, stopped the other … neither ever answered ("typing… 386 s" with both cards idle).
 *
 * A lease per model file: asks for the model that is up run side by side; an ask for ANOTHER model waits until those are done (first
 * come, first served - an ask for the running model that comes in after a waiting one waits too, so nothing waits for ever). A
 * background ask (o.background) never changes the model: when another one is up or wanted, it gets null at once and tries later.
 *   take(file, {background, waitMs}) -> Promise<release()> | null (background, not now)   - throws after waitMs (10 min) waiting
 *   run(file, fn, o) -> fn's result inside a lease
 *   state() -> {file, users, waiting}            reset() for tests */
"use strict";
let cur = null, users = 0;
const q = [];   // [{file, grant, fail, timer}]
const WAIT_MS = 10 * 60000;
function grant(w) { clearTimeout(w.timer); cur = w.file; users++; w.grant(release()); }
function release() {
  let done = false;
  return () => { if (done) return; done = true; users = Math.max(0, users - 1); if (!users) pump(); };
}
function pump() {
  if (users || !q.length) return;
  const f = q[0].file;
  // the first waiter's model - and every other waiter for that same model with it
  for (let i = 0; i < q.length;) { if (q[i].file === f) grant(q.splice(i, 1)[0]); else i++; }
}
/** a lease on the model `file` (its base name) */
function take(file, o) {
  const x = o || {}, f = String(file || "");
  if (!q.length && (!users || cur === f)) { cur = f; users++; return Promise.resolve(release()); }
  if (x.background) return Promise.resolve(null);
  return new Promise((res, rej) => {
    const w = { file: f, grant: res, fail: rej, timer: null };
    w.timer = setTimeout(() => { const i = q.indexOf(w); if (i >= 0) q.splice(i, 1); rej(Object.assign(new Error(`waited ${Math.round((x.waitMs || WAIT_MS) / 60000)} min for the LLM - another model (${cur}) was still busy`), { status: 503 })); },
      x.waitMs || WAIT_MS);
    if (w.timer.unref) w.timer.unref();
    q.push(w);
  });
}
async function run(file, fn, o) {
  const rel = await take(file, o);
  if (!rel) return null;
  try { return await fn(); } finally { rel(); }
}
function state() { return { file: cur, users, waiting: q.map((w) => w.file) }; }
function reset() { for (const w of q.splice(0)) clearTimeout(w.timer); cur = null; users = 0; }
module.exports = { take, run, state, reset, WAIT_MS };
