// bitGen Studio — lib/trainProgress.js (3.523.0): HOW FAR THE TRAINING AND THE CAPTIONING ARE, FOR THE STATUS BAR.
// Tim (23 Dec): "when a lora is being created, or dataset is being captioned, please report progress in the status bar".
// A run prints many bars: the download's, "Caching latents", "Generating Images" (its samples) and its own. misc/lora_worker.py writes every one of
// them as "[lora] step n/m  <the bar>", so a 4-picture sample round showed as "step 1/4" in the queue. Only the run's OWN bar is its step now
// (job.step); what else it is doing is job.train.phase.
//   read(line)          -> {kind: "main" | "cache" | "sample" | "download" | "load" | "", n, total, left (s), loss, what} (pure)
//   follow(job, line)   lib/jobMeta.js for a training job's lines -> job.step + job.train
//   live(core)          -> {train: {...} | null, caption: {...} | null} - GET /api/stats `trainer`; both stay GONE ms after their end, with how they ended
"use strict";
const GONE = 10 * 60 * 1000;

const secs = (t) => { const p = String(t || "").split(":").map(Number); return p.some((x) => !Number.isFinite(x)) || !t ? null : p.reduce((a, b) => a * 60 + b, 0); };
function read(line, steps) {
  const s = String(line || ""), m = /(\d+)\/(\d+)\s*\[(?:[\d:]+)?(?:<([\d:?]+))?/.exec(s);
  const out = { kind: "", n: null, total: null, left: null, loss: null, what: "" };
  if (!m) {
    const d = /^(?:\[\w+\] )?(.*?): (?:reconstructing file|downloading bytes):?\s*(\d+)?%?/.exec(s);
    if (d) { out.kind = "download"; out.what = d[1].split(/[\\/]/).pop(); out.n = d[2] == null ? null : +d[2]; out.total = d[2] == null ? null : 100; }
    return out;
  }
  out.n = +m[1]; out.total = +m[2]; out.left = m[3] && !/\?/.test(m[3]) ? secs(m[3]) : null;
  const l = /loss['"]?\s*[:=]\s*([0-9.]+(?:e[+-]?\d+)?)/i.exec(s); out.loss = l ? +l[1] : null;
  const own = /\blr\s*:|loss['"]?\s*[:=]/i.test(s);
  if (own) out.kind = "main";
  else if (/cach|control|embedding|file_list|changed files/i.test(s)) out.kind = "cache";
  else if (/generating (?:images?|videos?|samples?)|sampling/i.test(s)) out.kind = "sample";
  else if (/download|fetching|\.safetensors|\.gguf|\.bin\b/i.test(s)) out.kind = "download";
  else if (/loading|shards|^\s*(?:\[\w+\] )?(?:map|tokeniz|standardizing|unsloth)/i.test(s)) out.kind = "load";
  else if (steps && out.total === steps) out.kind = "main";
  return out;
}
const PHASE = { cache: "getting the pictures ready", sample: "making sample pictures", download: "downloading the model", load: "loading the model" };

function follow(job, line) {
  const p = (job && job.params) || {}, L = p.lora || p.ft || {};
  const T = job.train || (job.train = { phase: "getting ready", n: null, total: null, left: null, loss: null, at: Date.now() });
  let r = read(line, +L.steps || 0);
  // Unsloth's own bar has no words of its own and no known total: once the training began (its first "loss" line), a bare bar is it
  if (!r.kind && r.total && p.mode !== "lora_train" && /^(?:\[lora\] step \d+\/\d+\s+)?\s*\d*%?\|/.test(String(line))) r.kind = "main";
  const loss = /['"]loss['"]\s*:\s*['"]?([0-9.]+(?:e[+-]?\d+)?)/i.exec(String(line)); if (loss) T.loss = +loss[1];
  if (r.kind === "main") {
    if (r.n <= r.total && r.total > 0) job.step = { n: r.n, total: r.total };
    if (r.loss != null) T.loss = r.loss;
    if (r.left != null) T.left = r.left;
    T.phase = ""; T.n = T.total = null; T.at = Date.now();
  } else if (r.kind) { T.phase = PHASE[r.kind]; T.n = r.n; T.total = r.total; T.what = r.what; T.at = Date.now(); }
  else if (!job.step && /quantiz/i.test(line)) { T.phase = "making the model smaller for your card"; T.n = T.total = null; }
  else if (!job.step && /loading/i.test(line)) { T.phase = "loading the model"; T.n = T.total = null; }
}

const nameOf = (p) => String(((p || {}).lora || (p || {}).ft || {}).name || "");
const kindOf = (p) => (p.mode === "lora_train" ? ((p.lora || {}).full ? "checkpoint" : "LoRA") : p.mode === "ft_llm" ? "LLM" : "vision model");
function ofJob(j) {
  const t = j.train || {}, s = j.step, live = j.status === "running";
  return { job: j.id, name: nameOf(j.params), kind: kindOf(j.params), status: j.status, step: s ? s.n : null, total: s ? s.total : +((j.params.lora || {}).steps) || null,
    pct: s && s.total ? Math.floor(100 * s.n / s.total) : null, left: live && t.left != null ? t.left : null, loss: t.loss == null ? null : t.loss,
    phase: live ? (j.train ? t.phase : "getting ready") : "", n: live ? t.n : null, of: live ? t.total : null,
    seconds: j.started ? Math.max(0, Math.round((j.finished || Date.now() / 1000) - j.started)) : 0, ended: j.finished ? Math.round(j.finished * 1000) : null };
}
/** a run that went on after bitGen was restarted: read from the log it writes itself */
function ofOrphan(core) {
  const TR = require("./trainRoom"), o = TR.orphan(core); if (!o) return null;
  const j = { id: "", status: "running", params: { mode: "lora_train", lora: { name: o.name } } };
  try { for (const l of TR.tailLines(o.log)) follow(j, l); } catch { /* its log is being written */ }
  return Object.assign(ofJob(j), { orphan: true, seconds: 0 });
}
function train(core, now) {
  const TR = require("./trainRoom"), r = core.isRunning && core.isRunning();
  if (r && TR.isTraining(r.params)) return ofJob(r);
  const o = ofOrphan(core); if (o) return o;
  const all = core.jobs instanceof Map ? [...core.jobs.values()] : Object.values(core.jobs || {});
  const last = all.filter((j) => TR.isTraining(j.params) && j.finished && now - j.finished * 1000 < GONE).sort((a, b) => b.finished - a.finished)[0];
  return last ? ofJob(last) : null;
}
function caption(now) {
  const c = require("./trainSets").state();
  if (!c.busy && !(c.total && c.ended && now - c.ended < GONE)) return null;
  const gone = c.started ? (c.ended || now) - c.started : 0;
  return { busy: c.busy, ref: c.ref, set: c.set || "", done: c.done, total: c.total, pct: c.total ? Math.floor(100 * c.done / c.total) : 0, current: c.current, by: c.label, error: c.error,
    failed: c.failed || 0, stopping: !!(c.busy && c.stop), stopped: c.stopped, left: c.busy && c.done ? Math.round(gone / c.done * (c.total - c.done) / 1000) : null, seconds: Math.round(gone / 1000), ended: c.ended || null };
}
function live(core) {
  const now = Date.now(), out = { train: null, caption: null };
  try { out.train = train(core, now); } catch { /* no training here */ }
  try { out.caption = caption(now); } catch { /* no captioning here */ }
  return out;
}
module.exports = { read, follow, live, ofJob, GONE };
