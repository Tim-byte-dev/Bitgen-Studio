// bitGen Studio — lib/trainRoom.js (3.504.0): THE COMPUTER MADE FREE BEFORE A TRAINING RUN, AND A LOG THAT OUTLIVES A CRASH.
// Tim (22 Dec): "lora started and crashed, no log" + "the entire app crashed". Two gaps:
//   * a render asks ComfyUI to unload its models first (scripts/comfy_client.py) - a training job never did, and the chat model stayed
//     loaded too: ai-toolkit then loaded a base model + its text encoder on top of them, in graphics memory AND in RAM
//   * a job's log lived only in the server's memory: the app gone = the log gone
// gate(job)     the queue's gate (lib/core.js pump) for a training job: {wait, note} while ComfyUI / the chat model are unloaded, then null.
//               ComfyUI still holding the RAM (under MIN_RAM_GB free) and started by bitGen -> stopped; after(job) starts it again when the run ends.
//               Never blocks a run: anything that fails is a line in the job's log.
// newLog(dir, o) -> <dir>/logs/<time>.log, the last KEEP kept - misc/lora_worker.py writes it itself, line by line, flushed to the disk
// last(dir)     -> {file, when, lines, ended, code, app} the newest run's log; ended false = it was cut off (the app or the PC went down);
//               app = what logs/electron-crash.log says from that run's start on
// Pure: isTraining(params) · parse(text) · appLines(text, sinceMs).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");

const MODES = new Set(["lora_train", "ft_llm", "ft_vision"]);
const KEEP = 10, MIN_RAM_GB = 32, MAX_WAIT = 60000;
const isTraining = (p) => MODES.has(String((p || {}).mode || ""));
const gb = (b) => (b / 2 ** 30).toFixed(1);

async function makeRoom(deps) {
  const d = deps || {}, core = d.core || require("./core"), comfy = d.comfy || require("./comfy"), free = d.freemem || os.freemem;
  const said = [`memory before: ${gb(free())} of ${gb(os.totalmem())} GB RAM free`];
  try { const l = core.llamaState(); if (l && l.proc) { core.stopLlama(); said.push("the chat model was unloaded - it loads again when you chat"); } }
  catch (e) { said.push("the chat model could not be unloaded: " + e.message); }
  try {
    const r = await comfy.freeMemory();
    if (r && r.ok) said.push("ComfyUI's models were unloaded - " + r.line);
    else if (r && !/not reachable/.test(r.error || "")) said.push("ComfyUI did not unload its models: " + r.error);
  } catch (e) { said.push("ComfyUI did not unload its models: " + e.message); }
  if (free() < MIN_RAM_GB * 2 ** 30) {
    try { if (comfy.stop().stopped) { said.stopped = true; await new Promise((r) => setTimeout(r, d.settle == null ? 2000 : d.settle)); said.push(`ComfyUI was stopped - under ${MIN_RAM_GB} GB RAM was free; it starts again when the training ends`); } }
    catch (e) { said.push("ComfyUI could not be stopped: " + e.message); }
  }
  said.push(`memory now: ${gb(free())} GB RAM free`);
  return said;
}
/* 3.505.0 (Tim's log: the app's window process died and took everything with it): a training run is started on its own and goes on when bitGen
 * goes down. <jobs>/training.json names it; its log moves at least once a minute, so a log that moved lately + a living pid = still training. */
const FRESH = 180000;
const stateFile = (core) => path.join(core.JOBS_DIR, "training.json");
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
/** the run left over from before a crash -> {pid, name, log} | null (the queue's own running job is not one) */
function orphan(core) {
  let s = null; try { s = JSON.parse(fs.readFileSync(stateFile(core), "utf8")); } catch { return null; }
  const r = core.isRunning && core.isRunning();
  if (r && isTraining(r.params)) return null;
  try { if (!(s.pid > 0) || !alive(s.pid) || Date.now() - fs.statSync(s.log).mtimeMs > FRESH) return null; } catch { return null; }
  return { pid: s.pid, name: String(s.name || ""), log: s.log };
}
function stopOrphan(core) {
  const o = orphan(core); if (!o) return false;
  if (process.platform === "win32") require("child_process").spawnSync("taskkill", ["/pid", String(o.pid), "/T", "/F"], { windowsHide: true });
  else { try { process.kill(-o.pid, "SIGKILL"); } catch { process.kill(o.pid, "SIGKILL"); } }
  try { fs.appendFileSync(o.log, "stopped from bitGen\n=== run ended, exit 1 ===\n"); } catch { /* its log */ }
  fs.rmSync(stateFile(core), { force: true });
  return true;
}
/** the run's process and everything it started, from a process list [{pid, ppid}] -> [pid] (pure) */
function family(pid, list) {
  const out = new Set([+pid]);
  for (let n = 0; n !== out.size;) { n = out.size; for (const p of list || []) if (out.has(+p.ppid)) out.add(+p.pid); }
  return [...out];
}
/** what the exit sweep leaves alone when the APP vanished (a crash) - closing bitGen by hand still ends the run */
function keepOnCrash(list, core) {
  try { const s = JSON.parse(fs.readFileSync(stateFile(core || require("./core")), "utf8")); return alive(s.pid) ? family(s.pid, list) : []; } catch { return []; }
}

/** job -> {wait, note} | null (go) */
function gate(job, deps) {
  // a run from before a crash still has the card: what needs it waits
  if (job && !["export", "karaoke", "download"].includes((job.params || {}).mode)) {
    const core = (deps && deps.core) || require("./core"), o = core.JOBS_DIR && !(core.isApiJob && core.isApiJob(job.params)) && !(job.params || {}).pod_job ? orphan(core) : null;
    if (o) return { wait: 5000, note: `waiting: ${o.name} is still training from before bitGen was restarted (🎓 ▸ Run & samples ▸ ⏹ stops it)` };
  }
  if (!job || !isTraining(job.params)) return null;
  if (!job._room) {
    const R = job._room = { done: false, at: Date.now() };
    makeRoom(deps).then((s) => { R.said = [...s]; R.stopped = !!s.stopped; }, (e) => { R.said = ["the memory could not be freed: " + e.message]; }).then(() => { R.done = true; });
  }
  if (!job._room.done && Date.now() - job._room.at < MAX_WAIT) return { wait: 500, note: "making room for the training: unloading ComfyUI's models and the chat model…" };
  const L = job.params.lora || job.params.ft;
  if (L && !job._room.told) { job._room.told = true; L.room = job._room.said || ["ComfyUI took too long to unload its models - starting anyway"]; }
  return null;
}

/** the run ended: a ComfyUI that was stopped for it starts again */
function after(job, deps) {
  if (!job || !job._room || !job._room.stopped) return false;
  job._room.stopped = false;
  Promise.resolve().then(() => ((deps || {}).comfy || require("./comfy")).ensure()).catch(() => { /* Settings ▸ ComfyUI starts it by hand */ });
  return true;
}

const logsDir = (dir) => path.join(dir, "logs");
function logsOf(dir) { try { return fs.readdirSync(logsDir(dir)).filter((f) => /^\d{4}-.*\.log$/.test(f)).sort(); } catch { return []; } }
function newLog(dir) {
  try {
    fs.mkdirSync(logsDir(dir), { recursive: true });
    for (const f of logsOf(dir).slice(0, -(KEEP - 1))) fs.rmSync(path.join(logsDir(dir), f), { force: true });
    return path.join(logsDir(dir), new Date().toISOString().replace(/[:.]/g, "-") + ".log");
  } catch { return ""; }
}
function parse(text) {
  const lines = String(text || "").split(/\r?\n/).filter((l) => l.trim());
  const end = lines.map((l) => /=== run ended, exit (-?\d+) ===/.exec(l)).filter(Boolean).pop();
  return { lines, ended: !!end, code: end ? +end[1] : null };
}
function appLines(text, since) {
  return String(text || "").split(/\r?\n/).filter((l) => { const t = Date.parse(l.split(" ")[0]); return t >= since && !/ start \d/.test(l); });
}
function tail(f, n) {
  const fd = fs.openSync(f, "r");
  try { const size = fs.fstatSync(fd).size, len = Math.min(size, n), b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, size - len); return b.toString("utf8"); } finally { fs.closeSync(fd); }
}
function last(dir, root) {
  const f = logsOf(dir).pop(); if (!f) return null;
  const file = path.join(logsDir(dir), f);
  let p; try { p = parse(tail(file, 48 * 1024)); } catch { return null; }
  const when = Date.parse(f.slice(0, -4).replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, "T$1:$2:$3.$4Z")) || 0;
  let app = []; try { app = appLines(tail(path.join(root || path.join(__dirname, ".."), "logs", "electron-crash.log"), 32 * 1024), when).slice(-8); } catch { /* none */ }
  return { file, when, lines: require("../static/progline").fold(p.lines).slice(-40), ended: p.ended, code: p.code, app };
}

/** the end of a run's log file, line by line */
function tailLines(file) { return parse(tail(file, 48 * 1024)).lines; }

module.exports = { tailLines, stateFile, orphan, stopOrphan, family, keepOnCrash, MODES, KEEP, MIN_RAM_GB, isTraining, makeRoom, gate, after, newLog, logsOf, parse, appLines, last };
