#!/usr/bin/env node
/* bitGen Studio — 3.18.2: HunyuanWorld 1.0 and FlowHMR install when the app's Python is 3.13 - their own environment gets a
 * Python 3.10 (lib/pyVersion.js venvFor: the app's if it fits, else one on this computer, else uv fetches it).
 * Tim's log: "✗ hyworld: HunyuanWorld 1.0 needs Python 3.10 - 3.12; python3 is 3.13" - the install stopped at the first line. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const SA = require(path.join(ROOT, "lib/speechAddons.js"));
const realOk = SA.pythonOk;
SA.pythonOk = async () => ({ ver: "3.13" });                  // the app's Python, as on Tim's PC
function fakeRun(calls, venvOf) {
  return async (exe, args, o) => {
    calls.push(path.basename(exe) + " " + args.join(" "));
    if (path.basename(exe) === "uv" && args[0] === "venv") { const v = args[args.length - 1], py = venvOf(v); fs.mkdirSync(path.dirname(py), { recursive: true }); fs.writeFileSync(py, "#!"); return 0; }
    if (args.includes("-c") && /PYV/.test(args[args.length - 1] || "")) { if (o && o.log) o.log("PYV 3.10"); return 0; }
    return 0;
  };
}
const touch = (f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, "x"); };
(async () => {
  try {
    // ---- HunyuanWorld 1.0
    const H = require(path.join(ROOT, "lib/hyworldAddon.js"));
    const base = fs.mkdtempSync(path.join(os.tmpdir(), "hyw-")), P = H.paths(base), calls = [], logs = [];
    const fetchRepo = async (_u, dest) => {
      touch(path.join(dest, "demo_scenegen.py")); touch(path.join(dest, "demo_panogen.py")); touch(path.join(dest, "setup.py"));
      touch(path.join(dest, "docker", "HunyuanWorld.yaml")); return { ok: true };
    };
    let r = null;
    try { r = await (H.installHyworld || H.install)({ base, run: fakeRun(calls, (v) => SA.venvPy(v)), python: "/usr/bin/python3", gpu: { cuda: true, torch: ["cu128"] }, uv: "uv", log: (l) => logs.push(l), fetchRepo, git: "git" }); }
    catch (e) { r = { ok: false, error: "threw: " + e.message }; }
    const txt = calls.join("\n");
    check("HunyuanWorld: the app's Python 3.13 no longer stops it - its environment is made with Python 3.10 (uv)", !(r && /needs Python 3\.10 - 3\.12; .* is 3\.13/.test(r.error || "")) && /uv venv --seed -p 3\.10 .*hyworld/.test(txt), { r, txt: txt.slice(0, 600) });
    check("…and the install goes on into that environment (torch, its packages)", /torch/.test(txt) && calls.some((c) => /pip install/.test(c)), txt.slice(0, 800));
    // ---- FlowHMR
    const F = require(path.join(ROOT, "lib/flowhmrAddon.js"));
    const base2 = fs.mkdtempSync(path.join(os.tmpdir(), "fhmr-")), P2 = F.paths(base2), calls2 = [];
    const fetch2 = async (_u, dest) => { touch(path.join(dest, path.basename(P2.script || "run.py"))); touch(P2.script); return { ok: true }; };
    let r2 = null;
    try { r2 = await (F.install || F.installFlowhmr)({ base: base2, run: fakeRun(calls2, (v) => SA.venvPy(v)), python: "/usr/bin/python3", gpu: { cuda: true, torch: ["cu128"] }, uv: "uv", log: () => {}, fetchRepo: fetch2, git: "git" }); }
    catch (e) { r2 = { ok: false, error: "threw: " + e.message }; }
    const txt2 = calls2.join("\n"); try { fs.rmSync(base2, { recursive: true, force: true }); } catch (e) { /* a temp folder */ }   // 3.527.0: 415 MB were left behind by each run
    check("FlowHMR: the same - not stopped by 3.13, its environment made with Python 3.10", !(r2 && /is 3\.13/.test(r2.error || "")) && /uv venv --seed -p 3\.10 /.test(txt2), { r2, txt: txt2.slice(0, 600) });
    const hs = fs.readFileSync(path.join(ROOT, "lib/hyworldAddon.js"), "utf8"), fs2 = fs.readFileSync(path.join(ROOT, "lib/flowhmrAddon.js"), "utf8");
    check("both ask pyVersion.venvFor for 3.10 - 3.12 (want 3.10), neither checks the app's Python version itself", /venvFor\(.*want: "3\.10", range: "3\.10 - 3\.12"/.test(hs) && /venvFor\(.*want: "3\.10", range: "3\.10 - 3\.12"/.test(fs2) && !/pythonOk\(ctx/.test(hs) && !/pythonOk\(ctx/.test(fs2));
  } finally { SA.pythonOk = realOk; }
  console.log("\n" + pass + " passed, " + fail + " failed");
  console.log("RESULT: " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
