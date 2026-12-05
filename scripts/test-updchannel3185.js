#!/usr/bin/env node
/* bitGen Studio 3.185.0 - lib/updater.js follows a CHANNEL (Tim: "update only versions verified working by a registered tester.
 * when user clones the repo or installs only the verified components will be available to them"): a real git "GitHub" with
 * main (1.0.0 -> 1.1.0 -> 1.2.0) and stable (1.1.0, verified). Not a tester: ⤓ Update goes to stable, not main's newest;
 * a tester (lib/adminGate.js): main; no longer a tester, on 1.2.0: told it is not verified and taken BACK to 1.1.0; a
 * developer's own commit: still refused; GitHub without stable: main (as before); a branch in config: kept; the zip
 * download names the branch. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), T = fs.mkdtempSync(path.join(os.tmpdir(), "updch-"));
let CFG = {};
const corePath = require.resolve("../lib/core.js");
require.cache[corePath] = { id: corePath, filename: corePath, loaded: true, exports: { BASE: T, WORKSPACE: T, getConfig: () => JSON.parse(JSON.stringify(CFG)), setConfig: (c) => { CFG = c; } } };
const U = require("../lib/updater.js"), AG = require("../lib/adminGate.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const which = (b) => { try { return execFileSync(process.platform === "win32" ? "where" : "which", [b], { encoding: "utf8" }).split(/\r?\n/)[0].trim(); } catch { return ""; } };
const git = which("git");
const g = (cwd, ...a) => execFileSync(git, ["-c", "user.name=t", "-c", "user.email=t@t"].concat(a), { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const ver = (d) => JSON.parse(fs.readFileSync(path.join(d, "package.json"), "utf8")).version;
const waitJob = async () => { for (let i = 0; i < 300 && U.job() && U.job().state === "running"; i++) await new Promise((r) => setTimeout(r, 50)); return U.job(); };
const X = require("../lib/setupExec.js");
const run = (cmd, args, opts) => (/git(\.exe)?$/i.test(String(cmd)) ? X.run(cmd, args, opts) : Promise.resolve(0));   // git for real; npm / pip: not here
(async () => {
  if (!git) { console.log("SKIP: no git"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  try {
    const up = path.join(T, "github"); fs.mkdirSync(up); g(up, "init", "-q", "-b", "main");
    const commit = (v) => { fs.writeFileSync(path.join(up, "package.json"), JSON.stringify({ name: "bitgen-studio", version: v })); fs.writeFileSync(path.join(up, "f.txt"), v); g(up, "add", "-A"); g(up, "commit", "-qm", v); return g(up, "rev-parse", "HEAD"); };
    commit("1.0.0");
    const inst = path.join(T, "install"); execFileSync(git, ["clone", "-q", "--single-branch", "-b", "main", up, inst], { stdio: "ignore" });
    const c11 = commit("1.1.0"); commit("1.2.0");
    const getJson = async (url) => ({ status: 200, json: { version: /\/stable\//.test(url) ? "1.1.0" : "1.2.0" } });
    // GitHub without stable yet: main, as before
    AG.set(false, false);
    let c = await U.check({ base: inst, getJson, noGate: true });
    check("GitHub has no stable branch yet: the update follows main (1.2.0), as before", c.branch === "main" && c.latest === "1.2.0" && c.newer, c);
    g(up, "branch", "stable", c11);
    // not a tester: stable
    const I = U.info(inst);
    check("info(): this clone (of main) follows stable - not a tester: the verified versions", I.branch === "stable" && I.channel === "verified" && I.auto, I);
    c = await U.check({ base: inst, getJson, noGate: true });
    check("check(): stable says 1.1.0 - newer than 1.0.0, not main's 1.2.0", c.branch === "stable" && c.latest === "1.1.0" && c.newer && !c.back, c);
    U._reset(); U.start({ base: inst, run, noGate: true }); let j = await waitJob();
    check("⤓ Update (a clone made of main ALONE - no origin/stable before): now 1.1.0, the verified one; the log says so", j.state === "done" && ver(inst) === "1.1.0" && j.lines.some((l) => /the versions a tester verified/.test(l)), j);
    // a tester: main
    AG.set(false, true);
    check("a tester (the Community says so): info() follows main - every new version", U.info(inst).branch === "main" && U.info(inst).channel === "testing");
    U._reset(); U.start({ base: inst, run, noGate: true }); j = await waitJob();
    check("…⤓ Update: 1.2.0 (main's newest); the log says you are a tester", j.state === "done" && ver(inst) === "1.2.0" && j.lines.some((l) => /you are a tester/.test(l)), j);
    // no longer a tester, on 1.2.0 (or an admin held 1.2.0 back): back to stable
    AG.set(false, false);
    c = await U.check({ base: inst, getJson, noGate: true });
    check("not a tester any more, on 1.2.0: check() says it is not verified - ⤓ Update goes back to 1.1.0", c.back === true && c.newer === true && /not verified/.test(c.note), c);
    U._reset(); U.start({ base: inst, run, noGate: true }); j = await waitJob();
    check("…⤓ Update: back to 1.1.0 (GitHub's own commits - not refused as a developer's)", j.state === "done" && ver(inst) === "1.1.0" && j.lines.some((l) => /newer than the verified version/.test(l)), j);
    // a developer's own commit
    fs.writeFileSync(path.join(inst, "mine.txt"), "mine"); g(inst, "add", "-A"); g(inst, "commit", "-qm", "mine");
    U._reset(); U.start({ base: inst, run, noGate: true }); j = await waitJob();
    check("a commit of its own (a developer's copy): still refused, nothing moved", j.state === "error" && /of its own/.test(j.error) && fs.existsSync(path.join(inst, "mine.txt")), j);
    // a branch named in config / another local branch: kept
    CFG = { update: { branch: "main" } };
    check("update.branch in config.json: that branch, whatever the role", U.info(inst).branch === "main" && U.info(inst).channel === "fixed");
    CFG = {};
    g(inst, "checkout", "-q", "-b", "feature");
    check("a clone on another branch (a developer's): that branch", U.info(inst).branch === "feature" && !U.info(inst).auto);
    // zip installs
    const zi = path.join(T, "zipinst"); fs.mkdirSync(zi); fs.writeFileSync(path.join(zi, "package.json"), JSON.stringify({ version: "1.0.0" }));
    let asked = "";
    U._reset(); U.start({ base: zi, run, noGate: true, getJson, download: async (url) => { asked = url; return { ok: false, error: "stop" }; } }); await waitJob();
    check("a zip install (not a tester): GitHub's zip of stable", /\/zip\/refs\/heads\/stable$/.test(asked), asked);
    const S = fs.readFileSync(path.join(ROOT, "lib", "updater.js"), "utf8");
    check("the updater asks the Community first (4 s at most) - check() and the update job", /testerNow\(4000\)/.test(S) && /const I = await settle\(info\(o\.base\), o\)/.test(S) && /await settle\(I, o\); me\.branch = I\.branch/.test(S));
  } catch (e) { check("crashed: " + (e.stack || e), false); }
  AG.clear(); fs.rmSync(T, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
