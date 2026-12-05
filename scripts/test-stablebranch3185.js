#!/usr/bin/env node
/* bitGen Studio 3.185.0 - misc/stable-branch.sh (run by .github/workflows/stable.yml) on a scratch repo + a stub Community
 * server: stable goes to the LAST commit of the verified version (a fix after a release counts), main's head when it is the
 * verified one, BACK when an admin holds the newer one, stays when nothing is verified / the server does not answer / the
 * version is not on main. SKIP without git or curl. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http");
const { spawnSync, spawn } = require("child_process");
if (spawnSync("git", ["--version"]).status !== 0 || spawnSync("curl", ["--version"]).status !== 0) { console.log("SKIP: no git / curl"); process.exit(0); }
const SH = path.join(__dirname, "..", "misc", "stable-branch.sh");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "stable-")), BARE = path.join(T, "remote.git"), W = path.join(T, "work");
const g = (args, cwd) => { const r = spawnSync("git", args, { cwd: cwd || W, encoding: "utf8", env: Object.assign({}, process.env, { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" }) }); return (r.stdout || "").trim(); };
let answer = null;
const srv = http.createServer((q, r) => { if (answer === "down") { r.destroy(); return; } r.setHeader("Content-Type", "application/json"); r.end(JSON.stringify({ ok: true, verified: answer })); });
(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const URL_ = "http://127.0.0.1:" + srv.address().port + "/api.php?a=verified";
  spawnSync("git", ["init", "--bare", "-b", "main", BARE]); spawnSync("git", ["clone", BARE, W]);
  g(["checkout", "-b", "main"]);
  const commit = (ver, msg) => { fs.writeFileSync(path.join(W, "package.json"), JSON.stringify({ name: "x", version: ver }, null, 2) + "\n"); fs.writeFileSync(path.join(W, "f.txt"), msg); g(["add", "-A"]); g(["commit", "-qm", msg]); return g(["rev-parse", "HEAD"]); };
  const c1 = commit("1.0.0", "1.0.0"), c2 = commit("1.0.0", "1.0.0 fix"), c3 = commit("1.1.0", "1.1.0"), c4 = commit("1.2.0", "1.2.0");
  g(["push", "-q", "origin", "main"]);
  // async: the stub server answers from this same process
  const run = (env) => new Promise((res) => { const c = spawn("bash", [SH], { cwd: W, env: Object.assign({}, process.env, { BGC_VERIFIED_URL: URL_, NO_PROXY: "127.0.0.1,localhost", no_proxy: "127.0.0.1,localhost" }, env || {}) });
    let out = "", err = ""; c.stdout.on("data", (d) => { out += d; }); c.stderr.on("data", (d) => { err += d; }); c.on("close", (status) => res({ status, stdout: out, stderr: err })); });
  const stable = () => g(["rev-parse", "-q", "--verify", "refs/heads/stable"], BARE);
  answer = null; let r = await run();
  check("nothing verified: no stable branch made, says so", r.status === 0 && /nothing verified yet/.test(r.stdout) && !stable(), r.stdout + r.stderr);
  answer = "down"; r = await run({ BGC_VERIFIED_URL: "http://127.0.0.1:9/none" });
  check("the server does not answer: nothing done", r.status === 0 && /did not answer/.test(r.stdout) && !stable(), r.stdout + r.stderr);
  answer = { version: "1.0.0", at: "x" }; r = await run();
  check("1.0.0 verified: stable = the LAST commit of 1.0.0 (its fix too)", r.status === 0 && stable() === c2, { out: r.stdout + r.stderr, stable: stable(), c2 });
  answer = { version: "1.2.0" }; r = await run();
  check("1.2.0 (main's head) verified: stable = main's head", stable() === c4, r.stdout + r.stderr);
  r = await run();
  check("again: already there, nothing pushed", /already 1\.2\.0/.test(r.stdout) && stable() === c4, r.stdout);
  answer = { version: "1.1.0" }; r = await run();
  check("an admin holds 1.2.0 -> 1.1.0 verified: stable moved BACK", stable() === c3, r.stdout + r.stderr);
  answer = { version: "9.9.9" }; r = await run();
  check("a version not on main: a warning, stable stays", /no commit on main has it/.test(r.stdout) && stable() === c3, r.stdout);
  answer = { version: "1.2.0" }; r = await run({ DRY: "1" });
  check("DRY=1: says what it would do, pushes nothing", /moving stable to 1\.2\.0/.test(r.stdout) && stable() === c3, r.stdout);
  const wf = fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "stable.yml"), "utf8");
  check("the workflow: every 30 minutes + by hand, contents: write, main with its history, runs the script", /cron: "7,37 \* \* \* \*"/.test(wf) && /workflow_dispatch/.test(wf) && /contents: write/.test(wf) && /fetch-depth: 0/.test(wf) && /bash misc\/stable-branch\.sh/.test(wf));
  srv.close(); fs.rmSync(T, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
