#!/usr/bin/env node
/* bitGen Studio — 3.427.0 unit tests: 🙈 A TIDY INSTALL FOLDER. Tim (17 Dec, verbatim): "just hide the code folders and the files in the
 * root folder except the installs and start. anything the user does not need access to".
 * lib/rootHide.js (plan, flagCmd, apply, the Windows write retry install / guard, showFiles), the hooks (lib/core.js, routes/index.js,
 * lib/updater.js), the switch (routes/updater.js, static/updater.js). Windows' attrib is stood in (this runs on Linux). */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const R = require(path.join(ROOT, "lib", "rootHide.js"));

// ---------- what is hidden ----------
const names = ["lib", "routes", "static", "ext", "misc", "scripts", "node_modules", "electron", "projects", "characters", "models", "loras", "styles", "comfy", "backups", "docs", "daz", "ue",
  "start.bat", "install_all.bat", "install_all.sh", "install_all.command", "LICENSE", "README.md", "package.json", "custom.settings", "docker_status.json", "basic.cfg", "page_templates.json", "bitGen Studio.lnk", ".gitignore"];
const DIRS = new Set(["lib", "routes", "static", "ext", "misc", "scripts", "node_modules", "electron", "projects", "characters", "models", "loras", "styles", "comfy", "backups", "docs", "daz", "ue"]);
const pl = R.plan(names, (n) => DIRS.has(n)), hid = pl.map((x) => x.name);
check("plan: the code folders hidden (lib, routes, static, ext, misc, scripts, node_modules, electron)", ["lib", "routes", "static", "ext", "misc", "scripts", "node_modules", "electron"].every((n) => hid.includes(n)), hid);
check("plan: every root file hidden (the repo's, the app's own settings / layout files) ...", ["LICENSE", "README.md", "package.json", "custom.settings", "docker_status.json", "basic.cfg", "page_templates.json", ".gitignore"].every((n) => hid.includes(n)), hid);
check("... except start.bat and the install files, and shortcuts", ["start.bat", "install_all.bat", "install_all.sh", "install_all.command", "bitGen Studio.lnk"].every((n) => !hid.includes(n)), hid);
check("plan: the user's folders stay (projects, characters, models, loras, styles, comfy, backups, docs, the Daz / Unreal bridges)", ["projects", "characters", "models", "loras", "styles", "comfy", "backups", "docs", "daz", "ue"].every((n) => !hid.includes(n)), hid);
check("plan: a folder that is not the app's stays (only listed folders)", !R.plan(["My stuff"], () => true).length);
check("flagCmd: Windows attrib +h / -h, macOS chflags hidden / nohidden, Linux nothing", JSON.stringify(R.flagCmd("win32", true)) === '{"bin":"attrib","args":["+h"]}' && R.flagCmd("win32", false).args[0] === "-h" && R.flagCmd("darwin", true).bin === "chflags" && R.flagCmd("darwin", false).args[0] === "nohidden" && R.flagCmd("linux", true) === null);

(async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "rh427-"));
  try {
    for (const d of ["lib", "static", "projects", "misc"]) fs.mkdirSync(path.join(base, d));
    for (const f of ["start.bat", "install_all.bat", "LICENSE", "custom.settings"]) fs.writeFileSync(path.join(base, f), "x");
    const calls = [], run = (cmd, file, sync) => { calls.push(cmd.bin + " " + cmd.args.join(" ") + " " + path.basename(file)); return sync ? true : Promise.resolve(true); };
    const r = await R.apply(base, true, { platform: "win32", run });
    check("apply (Windows): attrib +h on lib, misc, static, LICENSE, custom.settings - not projects, start.bat, install_all.bat", r.done && r.hidden.sort().join() === "LICENSE,custom.settings,lib,misc,static" && calls.every((c) => c.startsWith("attrib +h")) && !calls.some((c) => /projects|start\.bat|install_all/.test(c)), [r, calls]);
    calls.length = 0;
    const r2 = await R.apply(base, false, { platform: "win32", run });
    check("apply off: the same shown again (attrib -h)", r2.shown.length === 5 && calls.every((c) => c.startsWith("attrib -h")), [r2, calls]);
    const r3 = await R.apply(base, true, { platform: "linux", run });
    check("apply on Linux: nothing (no hidden flag)", !r3.done && /no hidden flag/.test(r3.skipped));
    // ---------- the Windows write retry: a HIDDEN file refuses to be overwritten (EPERM) ----------
    const hidden = new Set([path.join(base, "custom.settings"), path.join(base, "docker_status.json")]), wrote = [];
    const eperm = () => Object.assign(new Error("EPERM: operation not permitted, open"), { code: "EPERM" });
    const fake = {
      writeFileSync(p, d) { if (hidden.has(path.resolve(p))) throw eperm(); wrote.push(path.basename(p)); },
      renameSync(a, b) { if (hidden.has(path.resolve(b))) throw eperm(); wrote.push("mv " + path.basename(b)); },
      writeFile(p, d, cb) { if (hidden.has(path.resolve(p))) return cb(eperm()); wrote.push("async " + path.basename(p)); cb(null); },
      promises: { async writeFile(p) { if (hidden.has(path.resolve(p))) throw eperm(); wrote.push("promise " + path.basename(p)); } }
    };
    const unhid = [], frun = (cmd, file, sync) => { if (cmd.args[0] === "-h") { hidden.delete(path.resolve(file)); unhid.push(path.basename(file)); } return sync ? true : Promise.resolve(true); };
    R.install(base, { fs: fake, platform: "win32", run: frun, on: true });
    fake.writeFileSync(path.join(base, "custom.settings"), "{}");
    check("Windows: saving a HIDDEN custom.settings works - shown, written (no EPERM for the app)", wrote.includes("custom.settings") && unhid.includes("custom.settings"), [wrote, unhid]);
    fake.renameSync(path.join(base, "docker_status.json.tmp"), path.join(base, "docker_status.json"));
    check("…a temp + rename save over a hidden file too (docker_status.json)", wrote.includes("mv docker_status.json"), wrote);
    hidden.add(path.join(base, "basic.cfg"));
    await new Promise((res) => fake.writeFile(path.join(base, "basic.cfg"), "x", res));
    hidden.add(path.join(base, "page_templates.json"));
    await fake.promises.writeFile(path.join(base, "page_templates.json"), "x");
    check("…callback and promise writes too (any writer, now or later)", wrote.includes("async basic.cfg") && wrote.includes("promise page_templates.json"), wrote);
    let e2 = null; hidden.add(path.join(base, "projects", "x.json"));
    try { fake.writeFileSync(path.join(base, "projects", "x.json"), "x"); } catch (e) { e2 = e; }
    check("…only files directly in the install folder: elsewhere an EPERM stays an error", e2 && e2.code === "EPERM");
    let e3 = null; const f2 = { writeFileSync() { throw Object.assign(new Error("no space"), { code: "ENOSPC" }); } };
    R.install(base, { fs: f2, platform: "win32", run: frun });
    try { f2.writeFileSync(path.join(base, "custom.settings"), "x"); } catch (e) { e3 = e; }
    check("…any other error is thrown as it was", e3 && e3.code === "ENOSPC");
    const f3 = { writeFileSync() { return 1; } }, before = f3.writeFileSync;
    check("macOS / Linux: fs is not wrapped", R.install(base, { fs: f3, platform: "linux" }) === false && f3.writeFileSync === before);
    const sh = R.showFiles(base, { platform: "win32", run: frun });
    check("showFiles (before an update): every root file shown but start.bat / install_all.*", sh.sort().join() === "LICENSE,custom.settings", sh);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { fs.rmSync(base, { recursive: true, force: true }); } catch (e) { /* fine */ }
  // ---------- the hooks ----------
  check("lib/core.js: the retry goes in FIRST (before the settings are read)", rd("lib", "core.js").indexOf('require("./rootHide").install(BASE)') < rd("lib", "core.js").indexOf("const settingsStore"));
  check("routes/index.js: hidden at start (config.hide_app_files)", /require\("\.\.\/lib\/rootHide"\)\.atStart\(core\.BASE, core\.getConfig\(\)\)/.test(rd("routes", "index.js")) && /const on = !cfg \|\| cfg\.hide_app_files !== false;/.test(rd("lib", "rootHide.js")));
  check("lib/updater.js: the root files shown before an update writes them", /require\("\.\/rootHide"\)\.showFiles\(I\.dir \|\| BASE\(\)\)[\s\S]{0,200}\n    const r = I\.mode === "git"/.test(rd("lib", "updater.js")));
  const UJ = rd("static", "updater.js"), UR = rd("routes", "updater.js");
  check("Settings ▸ General ▸ ⟳ Updates: 🙈 Tidy install folder - on by default, applied at once, greyed where there is no hidden flag", /🙈 Tidy install folder - hide the app\\'s own folders and files/.test(UJ) && /body: JSON\.stringify\(\{ hide_app_files: this\.checked \}\)/.test(UJ) && /if \(!r\.can_hide\) \{ \$\("upHide"\)\.disabled = true;/.test(UJ)
    && /if \("hide_app_files" in b\) \{ c\.hide_app_files = b\.hide_app_files !== false; require\("\.\.\/lib\/rootHide"\)\.apply\(core\.BASE, c\.hide_app_files\)/.test(UR));
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
