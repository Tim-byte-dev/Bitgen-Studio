#!/usr/bin/env node
/* bitGen Studio 3.505.0 - Tim's electron-crash.log (21 + 22 Dec): the graphics process died, Windows refused to start it again
 * ("launch-failed", 18 / 5, five times), the app was gone and the training with it. electron/recover.js: his own log lines switch the
 * graphics sandbox off; and a training run started by the REAL queue goes on when the app's server is KILLED, is found again, holds the
 * queue, and stops when asked. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { spawn, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), R = require(path.join(ROOT, "lib", "trainRoom.js")), RC = require(path.join(ROOT, "electron", "recover.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "cr505-")), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HIS = '2026-12-22T02:56:03.969Z gpu gone: {"type":"GPU","reason":"crashed","exitCode":-1073741819,"serviceName":"GPU"}\n2026-12-22T02:56:03.973Z gpu gone: {"type":"GPU","reason":"launch-failed","exitCode":18,"systemErrorCode":5,"serviceName":"GPU"}\n';
(async () => {
  let pid = 0;
  try {
    check("his log's refused start = the graphics process starts outside the sandbox; a crash alone or another system does not", RC.gpuOpen({}, HIS, "win32") && RC.gpuOpen({ gpuOpen: true }, "", "win32") && !RC.gpuOpen({}, HIS.split("\n")[0], "win32") && !RC.gpuOpen({}, "", "win32") && !RC.gpuOpen({}, HIS, "linux"));
    check("…and it stays so over the next starts", RC.plan({ gpuOpen: true, version: "1" }, "2").state.gpuOpen === true && !("gpuOpen" in RC.plan({ version: "1" }, "2").state));
    const ud = path.join(T, "ud"), app = { getPath: () => ud }; RC.markCrash(app, T, "gpu", { type: "GPU", reason: "launch-failed", exitCode: 18 });
    check("a refused start is remembered at once, with the free RAM in the log", RC.read(ud).gpuOpen === true && /GB RAM free/.test(fs.readFileSync(path.join(T, "logs", "electron-crash.log"), "utf8")));
    check("the run's family (its programs and theirs) is what a crash leaves alone", R.family(10, [{ pid: 12, ppid: 11 }, { pid: 11, ppid: 10 }, { pid: 9, ppid: 1 }]).sort().join() === "10,11,12");

    const LT = require(path.join(ROOT, "lib", "loraTrain.js")), AT = path.join(T, "aitk"), d = path.join(T, "job"), ds = path.join(d, "dataset");
    fs.mkdirSync(ds, { recursive: true }); fs.mkdirSync(AT); require("./fixtures/aitk-standin.js").stub(AT);
    fs.writeFileSync(path.join(ds, "a.png"), "x"); fs.writeFileSync(path.join(ds, "a.txt"), "a tiger");
    fs.writeFileSync(path.join(AT, "run.py"), "import time\nfor i in range(400):\n  print('tick', i, flush=True); time.sleep(0.25)\n");
    const cfg = path.join(d, "config.yaml"); fs.writeFileSync(cfg, LT.toYaml(LT.buildConfig(LT.normalize({ name: "c505", preset: LT.PRESETS[0].id }), { dataset: ds, training_folder: path.join(d, "output") })));
    const py = spawnSync("python3", ["-c", "import sys;print(sys.executable)"], { encoding: "utf8" }).stdout.trim(), core = require(path.join(ROOT, "lib", "core.js"));
    const params = { mode: "lora_train", prompt: "c505", no_assets: true, lora: { name: "c505", config: cfg, aitk_dir: AT, python: py, job_dir: d, output: d, log: R.newLog(d), state: R.stateFile(core), steps: 9, images: 1 } };
    fs.writeFileSync(path.join(T, "app.js"), `const c = require(${JSON.stringify(path.join(ROOT, "lib", "core.js"))}); c.recordJob = () => {}; const j = c.makeJob(${JSON.stringify(params)}); setInterval(() => {}, 1000);`);
    const appP = spawn(process.execPath, [path.join(T, "app.js")], { cwd: ROOT, stdio: "ignore", env: Object.assign({}, process.env, { H3_PARENT_PID: "" }) });
    const lines = () => { const l = R.last(d, T); return l ? l.lines.filter((x) => /tick/.test(x)).length && +/tick (\d+)/.exec(l.lines.filter((x) => /tick/.test(x)).pop())[1] : 0; };
    for (let i = 0; i < 120 && lines() < 3; i++) await sleep(250);
    appP.kill("SIGKILL"); await sleep(300); const at = lines(); await sleep(2500);
    const o = R.orphan(core); pid = o ? o.pid : 0;
    check("the app killed while it trains: the run goes on", at > 0 && lines() > at + 3, [at, lines()]);
    check("the app started again finds it", o && o.name === "c505", o);
    const g = R.gate({ params: { mode: "t2v" } }, { core });
    check("a render waits for it, with the reason; an export does not", g && g.wait > 0 && /c505 is still training/.test(g.note) && R.gate({ params: { mode: "export" } }, { core }) === null, g);
    check("the exit sweep leaves it alone when the app crashed", pid && R.keepOnCrash([{ pid: pid + 1, ppid: pid }], core).length === 2);
    let err = null; try { LT.start("c505x"); } catch (e) { err = e; }
    check("a second ▶ Start says which run is still going", err && err.status === 409 && /c505 is still training/.test(err.message), err && err.message);
    R.stopOrphan(core); await sleep(700); const e1 = lines(); await sleep(900);
    check("⏹ stops it - the run and ai-toolkit", R.orphan(core) === null && lines() === e1 && R.last(d, T).ended && !/run\.py/.test(spawnSync("sh", ["-c", `ps -eo args | grep ${AT} | grep -v grep`], { encoding: "utf8" }).stdout));
  } catch (e) { check("no error", false, e.stack); }
  try { if (pid) process.kill(-pid, "SIGKILL"); } catch { /* gone */ }
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
