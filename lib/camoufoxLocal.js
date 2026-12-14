// lib/camoufoxLocal.js — 3.375.0: 🦊 a real browser (Camoufox - a Firefox build) for the LLM's web search and page reads, on this
// computer, used when a search engine or a site answers bitGen's plain requests with 403 / a CAPTCHA (or always, if picked).
// Tim: "bitgen keeps getting 403 error, can we add this as an option in the settings-general tab?" (his humanize.txt).
// bitGen installs it in its own Python environment (<app>/camoufox/.venv): pip "camoufox[geoip]", then "python -m camoufox fetch"
// downloads the browser itself. Each job runs scripts/camoufox_web.py (one at a time - a queue), JSON in, "CFX_JSON {...}" out.
//   status() {installed, dir, log}   install(log) -> {ok | error}   job({mode, ...}, timeoutMs) -> the script's answer
//   parseAnswer(stdout) is pure (scripts/test-cfx375.js)
"use strict";
const fs = require("fs");
const path = require("path");
const IS_WIN = process.platform === "win32";
const base = () => { try { return require("./core").BASE || process.cwd(); } catch (e) { return process.cwd(); } };
const dir = () => path.join(base(), "camoufox");
const venv = () => path.join(dir(), ".venv");
const vpy = () => path.join(venv(), IS_WIN ? "Scripts" : "bin", IS_WIN ? "python.exe" : "python");
const script = () => path.join(__dirname, "..", "scripts", "camoufox_web.py");
const S = { log: [], queue: Promise.resolve() };
// its anti-bot telemetry (camoucore reports to api.camoufox.com how often a site challenged a launch) is OFF - bitGen sends nothing
const NO_TELEMETRY = { DO_NOT_TRACK: "1", CAMOUCAT_TELEMETRY: "0", CAMOUFOX_TELEMETRY: "0", PYTHONUTF8: "1" };
const say = (l) => { S.log.push(String(l).slice(0, 400)); if (S.log.length > 200) S.log.splice(0, S.log.length - 200); };
const installed = () => fs.existsSync(vpy()) && fs.existsSync(path.join(dir(), ".installed"));
function status() { return { installed: installed(), dir: dir(), log: S.log.slice(-30) }; }

/** the script's stdout -> its answer (the last CFX_JSON line) | null */
function parseAnswer(out) {
  const lines = String(out || "").split(/\r?\n/).filter((l) => l.startsWith("CFX_JSON "));
  if (!lines.length) return null;
  try { return JSON.parse(lines[lines.length - 1].slice(9)); } catch (e) { return null; }
}

async function install(log0) {
  const log = (l, bad) => { say(l); if (log0) log0(l, bad); };
  const X = require("./setupExec");
  let python = ""; try { python = require("./setupRun").appPython(); } catch (e) { python = ""; }
  if (!python) return { ok: false, error: "no Python found - the app's setup installs one" };
  fs.mkdirSync(dir(), { recursive: true });
  const env = Object.assign({}, process.env, NO_TELEMETRY, { PIP_DISABLE_PIP_VERSION_CHECK: "1", PIP_NO_INPUT: "1" });
  if (!fs.existsSync(vpy())) {
    log(`[..] its own Python environment (${venv()})`);
    if (await X.run(python, ["-m", "venv", venv()], { log, env }) !== 0 || !fs.existsSync(vpy())) return { ok: false, error: "could not make the Python environment" };
  }
  log("[..] Camoufox (from PyPI)");
  if (await X.run(vpy(), ["-m", "pip", "install", "--upgrade", "camoufox[geoip]", "--progress-bar", "off"], { log, env, timeout: 20 * 60000 }) !== 0) return { ok: false, error: "pip could not install Camoufox - see the log" };
  log("[..] the browser itself (python -m camoufox fetch - a few hundred MB, once)");
  // Camoufox is "Camoucat" since late 2026 (the camoufox name still works) - its own command first, the old one if that is missing
  if (await X.run(vpy(), ["-m", "camoucat", "fetch"], { log, env, timeout: 30 * 60000 }) !== 0 && await X.run(vpy(), ["-m", "camoufox", "fetch"], { log, env, timeout: 30 * 60000 }) !== 0) return { ok: false, error: "Camoufox could not download its browser - see the log" };
  fs.writeFileSync(path.join(dir(), ".installed"), new Date().toISOString());
  log("[..] a first start (the browser opens and closes, hidden)");
  const c = await job({ mode: "check" }, 120000);
  if (!c || !c.ok) { try { fs.unlinkSync(path.join(dir(), ".installed")); } catch (e) { /* gone */ } return { ok: false, error: "the browser did not start: " + ((c && c.error) || "no answer") }; }
  log(`[ok] Camoufox ${c.version} works`);
  return { ok: true, version: c.version };
}

const RUN = { fn: null };   // tests put their own here: fn(job) -> answer
/** one job through the script - one browser at a time (the queue), killed after timeoutMs */
function job(j, timeoutMs) {
  if (RUN.fn) return Promise.resolve(RUN.fn(j));
  const go = () => new Promise((resolve) => {
    if (!fs.existsSync(vpy())) return resolve({ ok: false, error: "the real browser is not installed - Settings ▸ General ▸ 🌐 Web search ▸ ⬇ Install the real browser" });
    const { spawn } = require("child_process");
    let out = "", err = "", done = false;
    const p = spawn(vpy(), [script()], { cwd: dir(), env: Object.assign({}, process.env, NO_TELEMETRY), windowsHide: true });
    const finish = (r) => { if (done) return; done = true; clearTimeout(t); resolve(r); };
    const t = setTimeout(() => { try { p.kill(); } catch (e) { /* gone */ } say(`[warn] the browser took over ${Math.round((timeoutMs || 90000) / 1000)} s - stopped`); finish({ ok: false, error: "the real browser took too long" }); }, timeoutMs || 90000);
    p.stdout.on("data", (d) => { out += d; if (out.length > 8 * 1024 * 1024) out = out.slice(-8 * 1024 * 1024); });
    p.stderr.on("data", (d) => { err += d; if (err.length > 20000) err = err.slice(-20000); });
    p.on("error", (e) => finish({ ok: false, error: "the real browser did not start: " + e.message }));
    p.on("exit", (code) => {
      const a = parseAnswer(out);
      if (!a) { say(`[warn] the browser job ended (${code}) without an answer: ${err.trim().split(/\r?\n/).slice(-2).join(" · ")}`); return finish({ ok: false, error: "the real browser gave no answer - " + (err.trim().split(/\r?\n/).pop() || `exit ${code}`) }); }
      if (!a.ok) say("[warn] " + a.error);
      finish(a);
    });
    p.stdin.end(JSON.stringify(j));
  });
  const r = S.queue.then(go, go);
  S.queue = r.catch(() => {});
  return r;
}
module.exports = { status, install, job, installed, parseAnswer, dir, RUN, NO_TELEMETRY };
