// bitGen Studio — lib/aitkFind.js (3.496.0): WHERE AI-TOOLKIT IS, AND WHETHER IT REALLY STARTS.
// Tim (21 Dec): "ai toolkit won't install in bitgen or it is giving me the install button even after it is installed".
// Before: "installed" meant bitGen's OWN marker file (<ai-toolkit>/.bitgen-installed, written only at the very end of bitGen's
// own install) + a Python in venvs/aitoolkit. An ai-toolkit set up any other way - ai-toolkit's own manager / run_windows.bat
// (a .venv in its folder), the README's steps (a venv in its folder), an easy-install script, a half-finished bitGen install -
// showed ⚙ Install for ever. Now:
//   WHERE     Settings' own folder (POST /api/loratrain/aitk {dir}: "📁 Use my own ai-toolkit…"), else <app>/ai-toolkit
//   PYTHON    a Python given with it, else <ai-toolkit>/.venv, <ai-toolkit>/venv (ai-toolkit's manager / README), else
//             venvs/aitoolkit (bitGen's older installs)
//   READY     run.py there + that Python + a CHECK that passed: misc/aitk_probe.py run by that Python imports torch and
//             ai-toolkit's own job loader (what run.py needs) and reports torch / CUDA / the card. The check runs in the
//             background (a few seconds - torch is big) and is kept in <ai-toolkit>/.bitgen-probe.json until the Python
//             changes; bitGen's own install writes the marker AND runs the check at its end.
//   state     "missing" (no ai-toolkit) · "no-python" (the code, no environment) · "checking" · "ready" · "broken" (it
//             does not start - the check's own error is shown)
// Pure: candidates(dir, venvDir, isWin, exists) · readyFrom(info, probe). Tests: scripts/test-aitk496.js.
"use strict";
const fs = require("fs");
const path = require("path");

const IS_WIN = process.platform === "win32";
function pyIn(venv, isWin) { return path.join(venv, isWin ? "Scripts" : "bin", isWin ? "python.exe" : "python"); }

/** the Pythons that may run ai-toolkit, best first: [{python, venv, how}] (pure: exists(p) is given) */
function candidates(dir, bitgenVenv, isWin, exists, given) {
  const out = [];
  if (given) out.push({ python: given, venv: path.dirname(path.dirname(given)), how: "the Python you gave" });
  for (const v of [".venv", "venv"]) out.push({ python: pyIn(path.join(dir, v), isWin), venv: path.join(dir, v), how: "ai-toolkit's own " + v });
  if (bitgenVenv) out.push({ python: pyIn(bitgenVenv, isWin), venv: bitgenVenv, how: "bitGen's venvs/aitoolkit" });
  const ex = exists || fs.existsSync;
  return out.filter((c) => ex(c.python));
}
/** the state from what is on disk and the last check (pure) */
function readyFrom(info, probe) {
  if (!info.cloned) return { state: "missing", ready: false, why: "ai-toolkit is not here yet" };
  if (!info.python) return { state: "no-python", ready: false, why: "ai-toolkit's code is here but it has no Python environment yet - ⚙ Install finishes it" };
  // the Python's time as Node and Python each round it may differ by a millisecond
  if (!probe || probe.python !== info.python || Math.abs((probe.pyMtime || 0) - (info.pyMtime || 0)) > 2) return { state: "checking", ready: false, why: "checking that it starts…" };
  if (!probe.ok) return { state: "broken", ready: false, why: "it does not start: " + (probe.error || "unknown") };
  return { state: "ready", ready: true, why: "" };
}

/* ---------------- live */
function core() { return require("./core"); }
function cfg() { try { return ((core().getConfig() || {}).loratrain) || {}; } catch { return {}; } }
/** the ai-toolkit folder (no disk checks beyond the setting - used by lib/aitkModels.js on every list) */
function dirFast() {
  const c = cfg();
  const d = String(c.aitk_dir || "").trim().replace(/^["']+|["']+$/g, "");
  if (d) return path.isAbsolute(d) ? d : core().resolvePath(d);
  return path.join(core().BASE, "ai-toolkit");
}
const probeFile = (dir) => path.join(dir, ".bitgen-probe.json");
function readProbe(dir) { try { return JSON.parse(fs.readFileSync(probeFile(dir), "utf8")); } catch { return null; } }
let running = null;     // the python being checked now
/** run misc/aitk_probe.py with this Python in the background; the result lands in .bitgen-probe.json */
function probe(dir, python, pyMtime, done) {
  if (running === python) return;
  running = python;
  const { spawn } = require("child_process");
  const script = path.join(core().BASE, "misc", "aitk_probe.py");
  let out = "", err = "";
  let p;
  try {
    p = spawn(python, ["-u", script, dir], { cwd: dir, env: Object.assign({}, process.env, require("./jobEnv").aitkEnv()), windowsHide: true });
  } catch (e) { running = null; write({ ok: false, error: "could not start " + python + ": " + e.message }); return; }
  const t = setTimeout(() => { try { p.kill(); } catch { /* gone */ } }, 180000);
  p.stdout.on("data", (b) => { out += b; });
  p.stderr.on("data", (b) => { err += b; if (err.length > 20000) err = err.slice(-20000); });
  p.on("error", (e) => { clearTimeout(t); running = null; write({ ok: false, error: e.message }); });
  p.on("close", (code) => {
    clearTimeout(t); running = null;
    const line = out.split(/\r?\n/).filter((l) => l.startsWith("{")).pop();
    let r = null; try { r = JSON.parse(line); } catch { r = null; }
    if (!r) r = { ok: false, error: (err.trim().split(/\r?\n/).slice(-3).join(" ") || "the check printed nothing (exit " + code + ")").slice(0, 600) };
    write(r);
  });
  function write(r) {
    // the check's own "python" is its VERSION - the record is keyed on the Python's PATH, so that goes last
    const rec = Object.assign({}, r, { py_version: r.python, python, pyMtime, when: new Date().toISOString() });
    try { fs.writeFileSync(probeFile(dir), JSON.stringify(rec, null, 2)); } catch { /* a read-only folder: kept in memory */ }
    mem = rec;
    if (done) try { done(rec); } catch { /* the caller's own trouble */ }
  }
}
let mem = null;
/** where ai-toolkit is, which Python runs it, and whether it starts -> {dir, python, venv, how, cloned, ready, state, why, probe} */
function find(opts) {
  const o = opts || {};
  const dir = dirFast(), c = cfg();
  const V = require("./venv");
  const bitgenVenv = V.venvDir("aitoolkit");
  const cloned = fs.existsSync(path.join(dir, "run.py"));
  const given = String(c.python || "").trim().replace(/^["']+|["']+$/g, "");
  const list = cloned ? candidates(dir, bitgenVenv, IS_WIN, null, given && fs.existsSync(given) ? given : "") : [];
  const pick = list[0] || null;
  let pyMtime = 0; try { pyMtime = pick ? Math.round(fs.statSync(pick.python).mtimeMs) : 0; } catch { pyMtime = 0; }
  const info = { dir, cloned, python: pick ? pick.python : "", venv: pick ? pick.venv : bitgenVenv, how: pick ? pick.how : "", pyMtime };
  let pr = readProbe(dir);
  if ((!pr || pr.python !== info.python) && mem && mem.python === info.python) pr = mem;
  const st = readyFrom(info, pr);
  if (st.state === "checking" && o.check !== false) probe(dir, info.python, pyMtime);
  const python = info.python || pyIn(bitgenVenv, IS_WIN);   // where bitGen's own install puts it when there is none
  return Object.assign(info, st, { python, venv: info.venv, probe: pr && pr.python === info.python ? pr : null, others: list.slice(1).map((x) => x.python) });
}
/** 🩺 a job's check: aitk_probe.py --job <config> with ai-toolkit's Python -> Promise<{ok, checks}> */
function checkJob(a, cfgFile, vram) {
  return new Promise((resolve) => {
    const { spawn } = require("child_process");
    let out = "", err = "";
    const p = spawn(a.python, ["-u", path.join(core().BASE, "misc", "aitk_probe.py"), a.dir, "--job", cfgFile, "--vram", String(vram || 0)],
      { cwd: a.dir, env: Object.assign({}, process.env, require("./jobEnv").aitkEnv()), windowsHide: true });
    const t = setTimeout(() => { try { p.kill(); } catch { /* gone */ } }, 300000);
    p.stdout.on("data", (b) => { out += b; });
    p.stderr.on("data", (b) => { err += b; if (err.length > 20000) err = err.slice(-20000); });
    p.on("error", (e) => { clearTimeout(t); resolve({ ok: false, checks: [{ level: "bad", what: "the check", detail: e.message }] }); });
    p.on("close", (code) => {
      clearTimeout(t);
      const line = out.split(/\r?\n/).filter((l) => l.startsWith("{")).pop();
      try { resolve(JSON.parse(line)); }
      catch { resolve({ ok: false, checks: [{ level: "bad", what: "the check", detail: (err.trim().split(/\r?\n/).slice(-3).join(" ") || "printed nothing (exit " + code + ")").slice(0, 600) }] }); }
    });
  });
}
/** forget the last check (⟳ Check again) */
function recheck() { try { fs.unlinkSync(probeFile(dirFast())); } catch { /* none */ } mem = null; return find(); }
/** "📁 Use my own ai-toolkit…": the folder (with run.py) - "" = back to <app>/ai-toolkit */
function setDir(d) {
  const v = String(d || "").trim().replace(/^["']+|["']+$/g, "").replace(/[\\/]+$/, "");
  if (v && !fs.existsSync(path.join(v, "run.py"))) { const e = new Error("no ai-toolkit there - the folder must hold its run.py"); e.status = 400; throw e; }
  const C = core();
  const all = C.getConfig() || {};
  all.loratrain = Object.assign({}, all.loratrain || {}, { aitk_dir: v });
  C.setConfig(all);
  mem = null;
  return find();
}

module.exports = { candidates, readyFrom, pyIn, dirFast, find, probe, checkJob, recheck, setDir, probeFile };
