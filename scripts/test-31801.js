#!/usr/bin/env node
/* bitGen Studio — 3.18.1: Hugging Face downloads never symlink on Windows (lib/hfNoLink.js, the shared hfGet in
 * lib/speechAddons.js, cadGen, segment, setupModels). Tim's log: ✍ Continue's music-medium-800k -> "OSError: [WinError 1314]
 * A required privilege is not held by the client" (the Python side: scripts/test-hfnolink-31801.py). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const HN = require(path.join(ROOT, "lib/hfNoLink.js"));
check("env: HF_HUB_DISABLE_SYMLINKS=1 + the warning off, the rest kept", (() => { const e = HN.env({ A: "1", HF_TOKEN: "t" }); return e.A === "1" && e.HF_TOKEN === "t" && e.HF_HUB_DISABLE_SYMLINKS === "1" && e.HF_HUB_DISABLE_SYMLINKS_WARNING === "1"; })());
check("wrap: the preamble first, then the download code; wrapping twice adds it once", HN.wrap("print(1)") === HN.PRE + "print(1)" && HN.wrap(HN.wrap("x")) === HN.PRE + "x");
check("the preamble: only on Windows, makes huggingface_hub answer 'no symlinks', never fails the download itself", /if _h3os\.name == 'nt':/.test(HN.PRE) && /are_symlinks_supported = lambda \*a, \*\*k: False/.test(HN.PRE) && /except Exception:\n {8}pass/.test(HN.PRE));
// the shared helper: what it runs
const SA = require(path.join(ROOT, "lib/speechAddons.js"));
const hfGet = SA.hfGet || null;
if (hfGet) {
  (async () => {
    let seen = null;
    await hfGet({ run: async (py, args, o) => { seen = { py, args, env: o.env }; return 0; }, log: () => {} }, "py", "from huggingface_hub import snapshot_download\nprint(snapshot_download('stanford-crfm/music-medium-800k'))", "the medium model");
    check("hfGet (every add-on's download - ✍ Continue's models among them): the preamble + the switch", seen && seen.args[0] === "-c" && seen.args[1].startsWith(HN.PRE) && /music-medium-800k/.test(seen.args[1]) && seen.env.HF_HUB_DISABLE_SYMLINKS === "1", seen && { a: seen.args[1].slice(0, 80), e: seen.env.HF_HUB_DISABLE_SYMLINKS });
    done();
  })();
} else { check("hfGet is exported by lib/speechAddons.js", false); done(); }
function done() {
  for (const f of ["lib/cadGen.js", "lib/segment.js", "lib/setupModels.js"]) {
    const s = fs.readFileSync(path.join(ROOT, f), "utf8");
    check(f + ": its own Hugging Face download goes through hfNoLink", /require\("\.\/hfNoLink"\)/.test(s) && /HN\.env\(/.test(s) && /HN\.(wrap\(|PRE)/.test(s));
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  console.log("RESULT: " + fail + " failed");
  process.exit(fail ? 1 : 0);
}
