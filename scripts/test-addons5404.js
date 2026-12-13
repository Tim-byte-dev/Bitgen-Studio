#!/usr/bin/env node
/* bitGen Studio — 2.540.4: Settings ▸ Add-ons (lib/addons.js, routes/addons.js).
 * Tim: "can we add an add ons tab to settings". The job (one at a time, its log), the CUDA wheel indexes the add-ons
 * share, the routes and the page. 3.186.0 (Tim: "lets remove viggle and viggle native and yue from bitgen ... yue comfy
 * works so we can keep that one"): the YuE2 add-on (its own venv) and Viggle (native) are no longer listed, the
 * install code and music_worker's run_yue2 are gone - YuE2 runs through ComfyUI ("YuE2 ComfyUI"). */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, "..");
const A = require(path.join(ROOT, "lib", "addons.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };

(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "ao5404-"));
  try {
    const gpu = { cuda: true, torch: ["cu130", "cu128"] };
    check("torchIndexes: setupGpu's list (cu130 / cu128), cu128 when it cannot tell, none without CUDA", A.torchIndexes(gpu).join() === "cu130,cu128" && A.torchIndexes({ cuda: true }).join() === "cu128" && A.torchIndexes({}).length === 0);

    // ---- 3.186.0: YuE2 (its own venv) and Viggle (native) are gone
    check("3.186.0: the list has no YuE2 add-on and no Viggle (native); no external installer left", !A.LIST.some((a) => /yue|viggle/i.test(a.id + " " + a.label)) && !A.LIST.some((a) => a.external) && A.list().every((a) => !/yue2|viggle/i.test(a.id)));
    check("…the YuE2 install code is gone (installYue2, YUE2, yueCli), venvPy stays for the other add-ons", A.installYue2 === undefined && A.YUE2 === undefined && A.yueCli === undefined && typeof A.venvPy === "function");
    // ---- the job: one at a time, its log
    A._reset();
    // (a stand-in job - never the real remove: on a machine with YuE2 installed this test must not delete it)
    const s1 = A.startJob("raw", "remove", async (log) => { log("[..] removing (stand-in)"); await new Promise((ok) => setTimeout(ok, 150)); return { ok: true }; });
    const s2 = A.start("raw", "remove");
    check("a job: started -> running; a second one while it runs -> refused (one at a time)", s1.ok && A.job().state === "running" && !!s2.error && /already being removed/.test(s2.error), { s1, s2 });
    for (let i = 0; i < 50 && A.job().state === "running"; i++) await new Promise((ok) => setTimeout(ok, 50));
    check("…it ends done with its log ([done] raw removed)", A.job().state === "done" && A.job().lines.some((l) => /\[done\] raw removed/.test(l)), A.job());
    check("…an unknown add-on -> an error", !!A.start("nothing", "install").error);

    // ---- the routes + the page + the worker
    const R = fs.readFileSync(path.join(ROOT, "routes", "addons.js"), "utf8"), IX = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("routes/addons.js: GET /api/addons, POST /api/addons/:id/install | remove (409 while one runs), GET /api/addons/job?from=N; mounted in routes/index.js (not server.js)",
      /app\.get\("\/api\/addons"/.test(R) && /\/api\/addons\/:id\/install/.test(R) && /\/api\/addons\/:id\/remove/.test(R) && /\/api\/addons\/job/.test(R) && /409/.test(R) && /require\("\.\/addons"\)\.mount\(app\)/.test(IX)
      && !/addons/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")));
    check("the page loads static/addons.js (Settings ▸ Add-ons)", /<script src="\/static\/addons\.js"><\/script>/.test(fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8")));
    const MW = fs.readFileSync(path.join(ROOT, "misc", "music_worker.py"), "utf8");
    check("3.186.0: music_worker.py runs every arch through ComfyUI - no run_yue2, no yue2 CLI; musicArch keeps yue2-comfy only (3.357.0: the one other engine is audio.cpp for ACE Music V1 Flash)",
      !/def run_yue2/.test(MW) && !/_yue2_cli/.test(MW) && /ENGINE_FOR = \{"ace-music-v1-flash": "audiocpp"\}/.test(MW)
      && (() => { const M = JSON.parse(fs.readFileSync(path.join(ROOT, "lib", "musicArch.json"), "utf8")); return !M.archs.some((x) => x.id === "yue2") && M.archs.some((x) => x.id === "yue2-comfy" && x.engine === "comfy"); })()
      && !fs.existsSync(path.join(ROOT, "misc", "get-yue2.ps1")) && !fs.existsSync(path.join(ROOT, "scripts", "yue2_run.py")));
  } catch (e) { check("crashed: " + (e.stack || e), false); }
  finally { try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* fine */ } }
  console.log(`\n${pass} passed, ${fail} failed`);
  console.log(fail ? "RESULT: FAIL" : "RESULT: PASS");
  process.exit(fail ? 1 : 0);
})();
