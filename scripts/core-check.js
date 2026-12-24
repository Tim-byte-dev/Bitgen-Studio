#!/usr/bin/env node
/* bitGen Studio — scripts/core-check.js (3.456.0): 🛡 THE CORE PATHS CHECK, run before every release (Tim, 18 Dec: "yes please" - a check of
 * the six paths that must never break, so a change that breaks one is caught here and not on his machine).
 *
 *   node scripts/core-check.js            starts the app on :8311 if nothing answers there (and stops it after), then runs
 *     1. scripts/test-core456.js           the six paths through the real code (also in every ci-units run)
 *     2. the browser half - each path clicked as Tim clicks it, against the running app:
 *        💬 talk      test-stream447-ui, test-talk388-ui
 *        🤳 selfie    test-selfie403-ui
 *        🎥 video     test-450-ui, test-length4544-ui
 *        🎨 Kevin     test-designnet445-ui, test-proof434-ui, test-docs455-ui, test-designsrc457-ui, test-docs458-ui
 *        🗂 Sam       test-calendar381-ui, test-assistant382-ui, test-brief384-ui, test-mailatt459-ui
 *        🎬 render    test-basicsteps-ui
 *   prints one line per test and "CORE: n/m"; exits 1 when any fails. H3_URL points it at another running app. When it starts the app
 *   itself it runs on a CLEAN default project (projects/default moved aside, put back after - other tests leave things in it) and the default
 *   docker layout (docker_status.json likewise - 3.467.0).
 * Not a test-*.js file, so ci-units does not run it (it starts a server); the release ritual does. */
"use strict";
const path = require("path"), http = require("http"), fs = require("fs");
const { spawn, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const PATHS = [
  ["💬 talk", ["test-stream447-ui", "test-talk388-ui"]],
  ["🤳 selfie", ["test-selfie403-ui"]],
  ["🎥 video", ["test-450-ui", "test-length4544-ui"]],
  ["🎨 Kevin", ["test-designnet445-ui", "test-proof434-ui", "test-docs455-ui", "test-designsrc457-ui", "test-docs458-ui"]],
  ["🗂 Sam", ["test-calendar381-ui", "test-assistant382-ui", "test-brief384-ui", "test-mailatt459-ui"]],
  ["🎬 render", ["test-basicsteps-ui"]],
];
const up = () => new Promise((ok) => { const r = http.get(URL_ + "api/config", (res) => { res.resume(); ok(res.statusCode < 500); }); r.on("error", () => ok(false)); r.setTimeout(3000, () => { r.destroy(); ok(false); }); });
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
function run(file, timeoutS) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(__dirname, file + ".js")], { cwd: ROOT, encoding: "utf8", timeout: timeoutS * 1000, env: Object.assign({}, process.env, { H3_URL: URL_ }), maxBuffer: 64 << 20 });
  const out = (r.stdout || "") + (r.stderr || "");
  const res = ([...out.matchAll(/(?:RESULT: )?(\d+) passed, (\d+) failed/g)].pop() || []).slice(1).map(Number);   // some print "N passed, M failed" alone
  const fails = out.split("\n").filter((l) => /^FAIL/.test(l)).slice(0, 3);
  const ok = r.status === 0 && res.length === 2 && res[1] === 0;
  return { file, ok, passed: res[0] || 0, failed: res.length ? res[1] : 1, s: Math.round((Date.now() - t0) / 1000), fails: ok ? [] : fails.length ? fails : [r.error ? String(r.error.message) : "no RESULT line (exit " + r.status + ")"] };
}
// a CLEAN default project for the run: other tests leave pictures in the References docker, timeline clips … in projects/default (3.456.0:
// test-ui908-ui's who.png made 450-ui fail). Only when this script starts the app itself - it moves projects/default aside and puts it back.
const PD = path.join(ROOT, "projects", "default"), KEEP = path.join(ROOT, "projects", ".core-check-default");
// 3.467.0: and the DEFAULT docker layout - docker_status.json (the app root) is global, and UI tests leave floaters in it (Basic Settings,
// 💬 LLM chat, ☰ over the middle of the window) that catch the clicks meant for a dialog or the canvas (test-selsearch-ui failed on them)
const DS = path.join(ROOT, "docker_status.json"), DSKEEP = path.join(ROOT, ".core-check-docker_status.json");
function restore() {
  try { if (fs.existsSync(KEEP)) { fs.rmSync(PD, { recursive: true, force: true }); fs.renameSync(KEEP, PD); } } catch (e) { console.log("⚠ put projects/default back by hand from " + KEEP + ": " + e.message); }
  try { if (fs.existsSync(DSKEEP)) { fs.rmSync(DS, { force: true }); fs.renameSync(DSKEEP, DS); } } catch (e) { console.log("⚠ put docker_status.json back by hand from " + DSKEEP + ": " + e.message); }
}
(async () => {
  let server = null;
  restore();   // a run that was stopped half way
  if (!(await up())) {
    if (fs.existsSync(PD)) fs.renameSync(PD, KEEP);
    if (fs.existsSync(DS)) fs.renameSync(DS, DSKEEP);   // 3.467.0: the default layout for the run
    for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { try { if (server) process.kill(-server.pid); } catch (e) { /* gone */ } restore(); process.exit(130); });
    console.log("starting the app on :8311 …");
    // the browser's clock: a calendar time the page writes is the server's too (TZ=Australia/Sydney here broke ⏰ and the brief)
    server = spawn(process.execPath, [path.join(ROOT, "misc", "server.js")], { cwd: ROOT, env: process.env, stdio: "ignore", detached: true });
    for (let i = 0; i < 180 && !(await up()); i++) await sleep(1000);   // 3.543.0: 60 s was too short once on a cold disk - and the app stayed behind
    if (!(await up())) { console.log("✗ the app did not start"); try { process.kill(-server.pid); } catch (e) { /* gone */ } restore(); process.exit(1); }
  }
  const rows = [];
  const unit = run("test-core456", 240); rows.push(["🛡 core (code)", unit]);
  for (const [name, files] of PATHS) for (const f of files) rows.push([name, run(f, 420)]);
  if (server) { try { process.kill(-server.pid); } catch (e) { try { server.kill(); } catch (er) { /* gone */ } } await sleep(1500); restore(); }
  let good = 0;
  for (const [name, r] of rows) {
    if (r.ok) good++;
    console.log(`${r.ok ? "✓" : "✗"} ${name.padEnd(14)} ${r.file.padEnd(22)} ${String(r.passed).padStart(3)} passed ${r.failed ? r.failed + " failed" : ""}  ${r.s}s`);
    for (const l of r.fails) console.log("      " + l.slice(0, 220));
  }
  console.log(`\nCORE: ${good}/${rows.length} ${good === rows.length ? "- all core paths pass" : "- FIX BEFORE RELEASING"}`);
  process.exit(good === rows.length ? 0 : 1);
})();
