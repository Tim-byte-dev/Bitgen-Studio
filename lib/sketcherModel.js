// bitGen Studio — lib/sketcherModel.js (3.573.0): 🧰 A SMALL MODEL OF OUR OWN THAT ONLY BUILDS IN THE 📏 SKETCHER. Tim (29 Dec, verbatim): "can we try a small llm , 12B or 3B and create a dataset for
// sketcher. So it will have excellent sketcher skills but not good at anything else?" Three steps, all on this computer:
//   1. the dataset      lib/trainingSets/sketcher-steps.jsonl.gz - thousands of requests with their building steps, every one built and measured (lib/sketcherSet.js, scripts/make-sketcher-set.js)
//   2. the training     a job of the 🎓 trainer (lib/fineTune.js, Unsloth) named bitgen_sketcher_<size>: its .gguf lands in the LLM folder
//   3. the exam         the same 100 requests to any model - none of them in the dataset, a quarter of them things it never saw - built, measured and marked by a script
// A model whose file is called bitgen…sketcher… is found by itself: Rob (lib/sketcherRob.js) talks on his own LLM and that one writes his steps (lib/robBuild.js). Two rounds that did not get it
// right -> his own LLM takes over.
//   isTrained(file) (pure)   find(core)   dataset()   job(core, {size})   exam.start / stop / state / results
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), cp = require("child_process");
const SET = path.join(__dirname, "trainingSets", "sketcher-steps.jsonl.gz"), SIZES = { "4b": { preset: "qwen35_4b", rank: 32, epochs: 2 }, "9b": { preset: "qwen35_9b", rank: 16, epochs: 2 }, "12b": { preset: "gemma4_12b", rank: 16, epochs: 1 }, "2b": { preset: "qwen35_2b", rank: 32, epochs: 3 } };
const isTrained = (f) => /bitgen[-_ .]?sketcher/i.test(path.basename(String(f || "")));
const llmDir = (core) => { try { return core.llmPaths().dir; } catch (e) { return path.join(core.BASE, "llm-models"); } };
/** the newest model of ours in the LLM folder ("" = none; config rob.steps_model "off" = not used, a file = that one) */
function find(core) {
  const c = ((core.getConfig && core.getConfig()) || {}).rob || {}, want = String(c.steps_model || ""); if (want === "off") return ""; const d = llmDir(core); if (want && fs.existsSync(path.join(d, want))) return want; let L = []; try { L = fs.readdirSync(d); } catch (e) { return ""; }
  return L.filter((f) => /\.gguf$/i.test(f) && isTrained(f) && !/^mmproj|-F16\.gguf$/i.test(f)).map((f) => { let t = 0; try { t = fs.statSync(path.join(d, f)).mtimeMs; } catch (e) { t = 0; } return [f, t]; }).sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || "";
}
let DS = null; const lines = () => zlib.gunzipSync(fs.readFileSync(SET)).toString("utf8").split("\n").filter(Boolean);
function dataset() { if (DS) return DS; const sorts = {}, kinds = new Set(); let n = 0; for (const l of lines()) { const r = JSON.parse(l); n++; sorts[r.sort] = (sorts[r.sort] || 0) + 1; kinds.add(r.kind); } DS = { examples: n, sorts, kinds: kinds.size, kb: Math.round(fs.statSync(SET).size / 1024) }; return DS; }
/** the trainer's job, ready to start: settings + the dataset in it */
function job(core, o) {
  const x = o || {}, size = SIZES[x.size] ? x.size : "4b", S = SIZES[size], LT = require("./loraTrain"), F = require("./fineTune"), name = `bitgen_sketcher_${size}`, busy = [...((core.jobs && core.jobs.values()) || [])].some((j) => j.ft && j.ft.name === name && /^(?:running|queued)$/.test(j.status)); if (busy) throw Object.assign(new Error(`${name} is training already`), { status: 409 });
  const st = LT.save({ name, kind: "llm", objective: "sft", preset: S.preset, rank: S.rank, alpha: S.rank, epochs: S.epochs, batch: 2, grad_accum: 4, max_seq: 2048, quant: "q4_k_m", notes: "🧰 builds in the Sketcher (3.573.0) - the dataset comes with bitGen, every example built and measured" }), n = F.writeChat(LT.jobDir(name), lines().map((l) => ({ messages: JSON.parse(l).messages })));
  return { name: st.name, examples: n, settings: st };
}

/* ================================ the worker that builds and measures ================================ */
let W = null, seq = 0, used = 0; const wait = new Map();
function worker() { if (W && used < 120) { used++; return W; } if (W) { try { W.disconnect(); } catch (e) { /* gone */ } } used = 1; const w = cp.fork(path.join(__dirname, "..", "scripts", "sketcher-worker.js"), [], { execArgv: ["--no-warnings"], stdio: ["ignore", "ignore", "ignore", "ipc"], env: Object.assign({}, process.env, process.versions.electron ? { ELECTRON_RUN_AS_NODE: "1" } : {}) }); w.on("message", (m) => { const f = wait.get(m.id); if (f) { wait.delete(m.id); f(m.r); } }); w.on("exit", () => { if (W === w) W = null; }); W = w; return w; }
const ask = (m, ms) => new Promise((ok) => { const id = ++seq, w = worker(), t = setTimeout(() => { wait.delete(id); try { w.kill(); } catch (e) { /* gone */ } if (W === w) W = null; ok({ built: false, sound: false, right: false, errors: [{ line: 0, why: "it took too long to build" }], faults: [], facts: [], why: "it took too long to build" }); }, ms || 90000); wait.set(id, (r) => { clearTimeout(t); ok(r); }); w.send(Object.assign({ id }, m)); });
const done = () => { if (W) { try { W.disconnect(); } catch (e) { /* gone */ } W = null; } };

/* ================================ the exam ================================ */
let X = { running: false }; const dirX = (core) => path.join(core.BASE, "sketcher-exam"), pct = (a, b) => (b ? Math.round(1000 * a / b) / 10 : 0);
/** the marks of a list of answers (pure): what could be built, what is sound in itself, what is what was asked - at the first try, and after it was told its faults */
function marks(L) { const row = (R) => { const n = R.length, f = (k, w) => pct(R.filter((q) => q[w] && q[w][k]).length, n); return { n, built1: f("built", "first"), right1: f("right", "first"), built: f("built", "last"), sound: f("sound", "last"), right: f("right", "last"), secs: n ? Math.round(R.reduce((s, q) => s + (q.secs || 0), 0) / n * 10) / 10 : 0 }; }, out = { all: row(L), by: {} }; [...new Set(L.map((q) => q.sort))].forEach((s) => { out.by[s] = row(L.filter((q) => q.sort === s)); }); return out; }
/** one request answered like Rob would: steps, built, told what is wrong, at most `rounds` */
async function answer(core, q, o) {
  const B = require("./robBuild"), t0 = Date.now(), kind = q.was ? "change" : "build", out = { id: q.id, sort: q.sort, words: q.words, first: null, last: null, rounds: 0 }; let last = null; for (let k = 0; k < (o.rounds || 3); k++) {
    const w = await B.write(core, { kind, brief: q.brief, words: q.words, was: q.was || null, last, llm: o.llm, complete: o.complete, strict: true }); out.rounds = k + 1; if (!w.ok) { out.last = out.last || { built: false, sound: false, right: false, why: w.error }; if (!out.first) out.first = out.last; break; } const m = await ask({ op: "mark", script: w.script, q }); if (!out.first) { out.first = m; out.script1 = w.script; } if (!out.last || (m.right && !out.last.right) || (m.sound && !out.last.sound) || (m.built && !out.last.built)) { out.last = m; out.script = w.script; } if (m.sound) break;   // what it is not told: that it misread the request - the app's checks do not know either
    const g = await ask({ op: "try", script: w.script, asked: kind === "change" ? [] : B.asked(q.words) }); if (!g.errors.length && !g.faults.length) break; last = { script: w.script, errors: g.errors, faults: g.faults, facts: g.facts };
  } out.secs = (Date.now() - t0) / 1000; return out;
}
/** o = {llms [files], n (100), rounds (3), complete} - runs on by itself; state() says how far */
function start(core, o) {
  const x = o || {}, L = (x.llms || []).map((f) => String(f || "")).filter(Boolean).slice(0, 4); if (X.running) throw Object.assign(new Error("an exam is running already - ⏹ stop it first"), { status: 409 }); if (!L.length) throw Object.assign(new Error("pick a model"), { status: 400 });
  const Q = require("./sketcherSet").exam(9001, 100), n = Math.max(4, Math.min(100, +x.n || 100)), pick = n >= 100 ? Q : Q.filter((_, i) => Math.floor(i * n / 100) !== Math.floor((i - 1) * n / 100) || i === 0).slice(0, n); X = { running: true, stop: false, llm: L[0], i: 0, n: pick.length, k: 0, of: L.length, done: [], last: "", at: new Date().toISOString() };
  X.promise = (async () => { try { for (let k = 0; k < L.length && !X.stop; k++) { const R = []; X.llm = L[k]; X.k = k; X.i = 0; for (const q of pick) { if (X.stop) break; let a; try { a = await answer(core, q, { llm: L[k], rounds: x.rounds, complete: x.complete }); } catch (e) { a = { id: q.id, sort: q.sort, words: q.words, first: { why: String((e && e.message) || e) }, last: { why: String((e && e.message) || e) }, rounds: 1 }; } R.push(a); X.i = R.length; X.last = `${a.last && a.last.right ? "✓" : a.last && a.last.sound ? "≈" : "✗"} ${q.words}`; X.now = marks(R).all; if (R.length === 3 && R.every((r) => /did not answer|not installed|not found|ECONNREFUSED|no such/i.test((r.last && r.last.why) || ""))) throw new Error(R[0].last.why); }
        if (R.length < pick.length) break; const rec = { llm: L[k], at: new Date().toISOString(), trained: isTrained(L[k]), n: R.length, rounds: x.rounds || 3, marks: marks(R), answers: R }; fs.mkdirSync(dirX(core), { recursive: true }); fs.writeFileSync(path.join(dirX(core), `${rec.at.slice(0, 19).replace(/[:T]/g, "-")} ${path.basename(L[k]).replace(/[^\w.-]+/g, "_")}.json`), JSON.stringify(rec, null, 1)); X.done.push(L[k]); } } catch (e) { X.error = String((e && e.message) || e); } finally { X.running = false; done(); } })(); return state();
}
const stop = () => { X.stop = true; return state(); }, state = () => { const s = Object.assign({}, X); delete s.promise; return s; };
function results(core, full) { let F = []; try { F = fs.readdirSync(dirX(core)).filter((f) => f.endsWith(".json")).sort().reverse().slice(0, 30); } catch (e) { return []; } return F.map((f) => { try { const r = JSON.parse(fs.readFileSync(path.join(dirX(core), f), "utf8")); if (!full) delete r.answers; return Object.assign({ file: f }, r); } catch (e) { return null; } }).filter(Boolean); }
const result = (core, f) => { try { return JSON.parse(fs.readFileSync(path.join(dirX(core), path.basename(String(f || ""))), "utf8")); } catch (e) { return null; } };
module.exports = { SET, SIZES, isTrained, find, dataset, lines, job, ask, done, marks, answer, start, stop, state, results, result, wait: () => X.promise };
