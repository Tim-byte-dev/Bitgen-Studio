#!/usr/bin/env node
/* bitGen Studio 3.523.0: the training and the captioning for the status bar (lib/trainProgress.js, static/trainbar.js). Tim (23 Dec): "when a
 * lora is being created, or dataset is being captioned, please report progress in the status bar". ai-toolkit's own lines, as misc/lora_worker.py
 * writes them. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const R = path.join(__dirname, "..");
const P = require(path.join(R, "lib/trainProgress")), M = require(path.join(R, "lib/jobMeta")), B = require(path.join(R, "static/trainbar"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got)); } };
const w = (bar) => { const m = /(\d+)\/(\d+)\s*\[/.exec(bar), l = /loss[:=]\s*([0-9.eE+-]+)/.exec(bar); return `[lora] step ${m[1]}/${m[2]}` + (l ? " loss " + l[1] : "") + "  " + bar.slice(-120); };   // the worker's words
const L = {
  dl: "model-00001-of-00003.safetensors: reconstructing file:  43%|####3     | 4.3GB / 9.9GB",
  shards: w("Loading checkpoint shards:  33%|███▎      | 1/3 [00:02<00:05,  2.6s/it]"),
  cache: w("Caching latents to disk:  30%|███       | 12/40 [00:09<00:21,  1.3it/s]"),
  text: w("Caching text embeddings to disk:  50%|█████     | 20/40 [00:09<00:21,  1.3it/s]"),
  bare: w("100%|██████████| 40/40 [00:00<00:00, 9000.1it/s]"),
  main: w("riley:   8%|▊         | 240/3000 [05:12<1:52:00,  2.4s/it, lr: 1.0e-04 loss: 3.200e-01]"),
  samp: w("Generating Images:  25%|██▌       | 1/4 [00:08<00:26,  8.8s/it]"),
};
const job = (o) => Object.assign({ id: "j1", status: "running", started: Date.now() / 1000 - 600, log: [], params: { mode: "lora_train", lora: { name: "riley", steps: 3000 } } }, o);
const run = (j, ...ls) => { ls.forEach((l) => M.onLine(j, l)); return P.ofJob(j); };

const j = job();
let t = P.ofJob(j);
check("just started, nothing said yet: getting ready, 0 of 3000", t.phase === "getting ready" && t.step === null && t.total === 3000, t);
t = run(j, L.dl); check("a download is said as one, not as a step", t.phase === "downloading the model" && t.n === 43 && !j.step, t);
t = run(j, L.shards); check("Loading checkpoint shards 1/3 is no step 1/3", t.phase === "loading the model" && !j.step, t);
t = run(j, L.cache); check("Caching latents 12/40 is no step 12/40 (the queue said so)", t.phase === "getting the pictures ready" && t.n === 12 && t.of === 40 && !j.step, { t, step: j.step });
t = run(j, L.text, L.bare); check("a bare bar (reading the files) changes nothing", !j.step && t.n === 20, { t, step: j.step });
t = run(j, L.main); check("the run's own bar: 240 of 3000, 8%, ai-toolkit's time left, the loss", t.step === 240 && t.total === 3000 && t.pct === 8 && t.left === 6720 && t.loss === 0.32 && t.phase === "", t);
check("the queue's row and the progress bar follow the same count", M.progress(j).step === 240 && M.progress(j).pct === 8, M.progress(j));
t = run(j, L.samp); check("its samples 1/4: still step 240 of 3000, and that it makes sample pictures", t.step === 240 && t.total === 3000 && t.phase === "making sample pictures" && t.n === 1 && t.of === 4, t);
const yj = job({ params: { mode: "lora_train", lora: { name: "x", steps: 2000 } } }); t = run(yj, w("x:  1%| | 5/500 [00:12<20:00, 2.4s/it, lr: 1.0e-04 loss: 1.0e-01]"));
check("a job with its own YAML (other steps than the form): the bar's own total", t.step === 5 && t.total === 500, t);
const uj = job({ params: { mode: "ft_llm", ft: { name: "sam" } } }); t = run(uj, w("Map:  50%|█████     | 100/200 [00:00<00:00, 800 examples/s]"), w(" 10%|█         | 6/60 [00:12<01:48,  2.0s/it]"), "{'loss': 1.8321, 'grad_norm': 0.9, 'learning_rate': 0.0002, 'epoch': 0.1}");
check("an Unsloth fine-tune: 6 of 60, its loss from its own line; Map 100/200 is no step", t.step === 6 && t.total === 60 && t.loss === 1.8321 && t.kind === "LLM" && t.left === 108, t);
const vj = { status: "running", params: { mode: "ref2va" } }; M.onLine(vj, "[comfy] step 3/20"); check("a video's steps are counted as before", vj.step.n === 3 && vj.step.total === 20, vj);

// the words
t = run(j, L.main);
check("the bar's words: name, step, percent, time left", B.train(t).text === "🎓 riley 240/3000 · 8% · 1 h 52 min left" && B.train(t).pct === 8 && /loss 0.320/.test(B.train(t).title), B.train(t));
t = run(j, L.samp); check("… while it makes samples", B.train(t).text === "🎓 riley 240/3000 · 8% · making sample pictures 1/4…", B.train(t));
check("… while it downloads", B.train(run(job(), L.dl)).text === "🎓 riley downloading the model 43%…", B.train(run(job(), L.dl)));
const now = Date.now() / 1000;
check("done: how many steps, how long", B.train(P.ofJob(job({ status: "done", step: { n: 3000, total: 3000 }, started: now - 6720, finished: now }))).text === "✔ riley is trained · 3000 steps in 1 h 52 min", 0);
check("failed: at which step; stopped by the user: nothing", /^✗ riley stopped at step 240/.test(B.train(P.ofJob(job({ status: "failed", step: { n: 240, total: 3000 }, finished: now }))).text) && B.train(P.ofJob(job({ status: "cancelled", finished: now }))) === null, 0);
check("words: 40 s, 12 min, 2 h", B.words(40) === "under a minute" && B.words(720) === "12 min" && B.words(7200) === "2 h" && B.words(null) === "", 0);

// which run: the running one, else the one that ended within 10 minutes
const core = (r, l) => ({ jobs: new Map(l.map((x) => [x.id, x])), isRunning: () => r, JOBS_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "tb523-")) });
check("a render runs, a LoRA ended 2 minutes ago: how it ended; 11 minutes ago: nothing", P.live(core(vj, [job({ status: "done", finished: now - 120 })])).train.status === "done" && P.live(core(vj, [job({ status: "done", finished: now - 660 })])).train === null, 0);
{ // bitGen restarted, the run went on
  const c = core(null, []), f = path.join(c.JOBS_DIR, "run.log"); fs.writeFileSync(f, [L.cache, L.main].join("\n") + "\n"); fs.writeFileSync(path.join(c.JOBS_DIR, "training.json"), JSON.stringify({ pid: process.pid, name: "riley", log: f }));
  const o = P.live(c).train; check("bitGen restarted while it trains: read from the run's own log", o && o.orphan && o.step === 240 && o.name === "riley" && B.train(o).text.startsWith("🎓 riley 240/3000"), o);
}

// the captions
(async () => {
  const T = require(path.join(R, "lib/trainSets")), D = fs.mkdtempSync(path.join(os.tmpdir(), "tb523c-")), keep = T.R.dsRoot; T.R.dsRoot = () => D;
  fs.mkdirSync(path.join(D, "riley")); for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(D, "riley", `p${i}.png`), "x");
  const none = P.live(core(null, [])).caption; let go = []; const step = () => new Promise((ok) => setTimeout(ok, 30));
  T.autoCaption("ds:riley", {}, () => new Promise((ok, no) => go.push([ok, no])));
  await step(); const c0 = B.caption(P.live(core(null, [])).caption);
  go[0][0]("a woman"); await step(); go[1][1](new Error("the model did not answer")); await step();
  const x = P.live(core(null, [])).caption, c1 = B.caption(x);
  check("captioning: nothing before, then 0/5 starting…, then 2/5 with the time left and the picture", none === null && c0.text === "✨ riley 0/5 captioned · starting…" && /^✨ riley 2\/5 captioned · under a minute left$/.test(c1.text) && c1.pct === 40 && /p2\.png/.test(c1.title) && /1 failed: the model did not answer/.test(c1.title), { none, c0, c1 });
  T.stopCaption(); check("⏹: stopping…", /stopping…/.test(B.caption(P.live(core(null, [])).caption).text), 0);
  go[2][0]("a hat"); await step(); await step(); const c2 = B.caption(P.live(core(null, [])).caption);
  check("the end: 2/5 captioned, 1 failed; click = away until the next", c2.text === "⚠ riley 2/5 captioned · 1 failed" && /^ds:riley:\d+$/.test(c2.key), c2);
  T.R.dsRoot = keep;
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
