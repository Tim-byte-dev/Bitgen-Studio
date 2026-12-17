// bitGen Studio — lib/embedder.js (3.433.0): 🧠 THE MEANING MODEL - a small local text-embedding model on its own llama-server, so a
// specialist's memory and library can be searched by MEANING as well as by words ("that soggy pup" finds "the black dog in the rain").
// Tim (17 Dec, verbatim): "lets do search by meaning first, then kevins first job".
//   The model: nomic-embed-text v1.5, Q8_0 GGUF (Nomic AI, Apache-2.0, ~146 MB) - nomic-ai/nomic-embed-text-v1.5-GGUF on Hugging Face,
//   into <LLM folder>/embed/. It wants a task prefix: "search_query: " for a question, "search_document: " for what is stored; its 768
//   numbers are cut to the first DIM (256 - Matryoshka, re-normalised).
//   It runs on the CPU (-ngl 0: it never takes graphics memory from the chat model or ComfyUI) with llama.cpp's own llama-server
//   (the engine Settings ▸ LLM installed) - --embeddings --pooling mean, port 8319 - started when first asked, stopped after 10 idle minutes.
//   status() -> {installed, file, url, size, running, installing {state, error, log}, on}
//   install() -> status (downloads in the background; the Download / Cancel box follows it - static/needinstall.js "meaning")
//   embed(texts, kind "query" | "doc") -> [Float32Array(DIM)] | null (not installed / off / it failed - the words still search)
//   setFake(fn)   tests: fn(texts, kind) -> number[][] stands in for the model
//   unit(v), DIM (pure)
"use strict";
const fs = require("fs");
const path = require("path");

const DIM = 256, PORT = 8319, IDLE_MS = 10 * 60000, BATCH = 16;
const MODEL = { file: "nomic-embed-text-v1.5.Q8_0.gguf", repo: "nomic-ai/nomic-embed-text-v1.5-GGUF", size: "about 146 MB", license: "Apache-2.0",
  url: "https://huggingface.co/nomic-ai/nomic-embed-text-v1.5-GGUF/resolve/main/nomic-embed-text-v1.5.Q8_0.gguf" };
const PREFIX = { query: "search_query: ", doc: "search_document: " };
const core = () => require("./core");
let S = { proc: null, ready: null, idle: null, fake: null, installing: null };
const modelPath = () => path.join(core().llmPaths().dir, "embed", MODEL.file);
const isOn = () => { try { const c = core().getConfig() || {}; return !(c.memory && c.memory.meaning === false); } catch (e) { return true; } };
/** a vector cut to DIM numbers and made length 1 - pure */
function unit(v) {
  const a = new Float32Array(DIM); let n = 0;
  for (let i = 0; i < DIM && i < v.length; i++) { a[i] = +v[i] || 0; n += a[i] * a[i]; }
  n = Math.sqrt(n) || 1; for (let i = 0; i < DIM; i++) a[i] /= n;
  return a;
}
function status() {
  const f = modelPath(), have = fs.existsSync(f) && fs.statSync(f).size > 1e6;
  return { installed: !!S.fake || have, file: f, url: MODEL.url, size: MODEL.size, license: MODEL.license, running: !!S.proc, on: isOn(),
    installing: S.installing ? { state: S.installing.state, error: S.installing.error || null, log: S.installing.log.slice(-8) } : null };
}
function install() {
  if (S.installing && S.installing.state === "running") return status();
  const log = []; S.installing = { state: "running", log, error: null };
  (async () => {
    try {
      log.push("[meaning] downloading " + MODEL.file + " (" + MODEL.size + ", " + MODEL.license + ") from " + MODEL.repo);
      const r = await require("./setupExec").download(MODEL.url, modelPath(), {});
      if (!r || r.ok === false) throw new Error("the download failed" + (r && r.error ? ": " + r.error : r && r.status ? " (HTTP " + r.status + ")" : ""));
      log.push("[meaning] ✓ " + modelPath()); S.installing.state = "done";
    } catch (e) { S.installing.state = "error"; S.installing.error = String(e.message || e); log.push("[meaning] failed: " + S.installing.error); }
  })();
  return status();
}
function stop() { if (S.idle) clearTimeout(S.idle); S.idle = null; if (S.proc) { try { S.proc.kill(); } catch (e) { /* gone */ } } S.proc = null; S.ready = null; }
function armIdle() { if (S.idle) clearTimeout(S.idle); S.idle = setTimeout(stop, IDLE_MS); if (S.idle.unref) S.idle.unref(); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function healthy() { try { const r = await fetch(`http://127.0.0.1:${PORT}/health`); return r.ok; } catch (e) { return false; } }
function start() {
  if (S.ready) return S.ready;
  S.ready = (async () => {
    if (await healthy()) return true;   // one already up (an earlier run)
    const exe = core().llmPaths().exe;
    if (!fs.existsSync(exe)) throw new Error("llama.cpp is not installed (Settings ▸ LLM)");
    const args = ["-m", modelPath(), "--embeddings", "--pooling", "mean", "-c", "2048", "-b", "2048", "-ub", "2048", "-ngl", "0", "--port", String(PORT), "--host", "127.0.0.1"];
    S.proc = require("child_process").spawn(exe, args, { stdio: "ignore", windowsHide: true });
    S.proc.on("exit", () => { S.proc = null; S.ready = null; });
    for (let i = 0; i < 120; i++) { if (await healthy()) return true; if (!S.proc) break; await sleep(500); }
    stop(); throw new Error("the meaning model did not start");
  })();
  S.ready.catch(() => { S.ready = null; });
  return S.ready;
}
/** texts -> their meaning vectors (DIM numbers each), or null when it cannot be done now */
async function embed(texts, kind) {
  const T = (texts || []).map((t) => String(t || "").slice(0, 4000));
  if (!T.length) return [];
  if (S.fake) { try { return (await S.fake(T, kind)).map(unit); } catch (e) { return null; } }
  if (!isOn() || !status().installed) return null;
  try {
    await start(); armIdle();
    const out = [];
    for (let i = 0; i < T.length; i += BATCH) {
      const r = await fetch(`http://127.0.0.1:${PORT}/v1/embeddings`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: T.slice(i, i + BATCH).map((t) => (PREFIX[kind] || PREFIX.doc) + t), encoding_format: "float" }) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json(), data = Array.isArray(j.data) ? j.data : Array.isArray(j) ? j : [];
      for (const d of data.sort((a, b) => (a.index || 0) - (b.index || 0))) out.push(unit(d.embedding || []));
    }
    return out.length === T.length ? out : null;
  } catch (e) { return null; }
}
function setFake(fn) { S.fake = fn || null; }
module.exports = { DIM, PORT, MODEL, PREFIX, unit, status, install, embed, start, stop, setFake, modelPath };
