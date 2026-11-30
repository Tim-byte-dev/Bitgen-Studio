// bitGen Studio — lib/rawAddon.js (3.57.0, IMAGE-EDITOR-GAP Round 3 item 11): Settings ▸ Add-ons ▸ 📷 RAW files.
//
// Tim (verbatim): "continue please" (the Photoshop catch-up, Round 3: RAW files into the editor). Camera RAW files (CR3, NEF,
// ARW, DNG, RAF, ORF, RW2 …) are developed by LibRaw (LGPL-2.1 / CDDL-1.0) through rawpy (MIT), in their own Python - an
// OPTIONAL download: it comes only when a RAW file is opened and the user picks ⬇ Download in the box (THE RULE of 3.32.0),
// or from Settings ▸ Add-ons. Into <app>/rawdev/:
//   .venv          Python 3.10 - 3.13: rawpy (LibRaw inside its wheel) + numpy - about 60 MB; scripts/raw_develop.py runs in it
//   .packages.ok   written once `import rawpy` worked (the LibRaw version in it)
// RAW_PY (a Python that has rawpy - tests, a hand-made setup) wins over the venv.
//   PKGS · LINKS · paths(base) · runtime(base) · present(base) · status(base) · install(log, deps) · remove(log)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");
const X = require("./setupExec");
const SA = () => require("./speechAddons");

const PKGS = ["rawpy>=0.19", "numpy"];
const LINKS = [{ kind: "pack", label: "rawpy (MIT) with LibRaw (LGPL-2.1 / CDDL-1.0) - camera RAW decoding", url: "https://github.com/letmaik/rawpy", dest: "rawdev/.venv" }];
const has = (p) => { try { return fs.statSync(p).size > 0; } catch { return false; } };

function paths(base) {
  const b = base || process.env.BITGEN_ADDON_BASE || core.BASE, dir = path.join(b, "rawdev"), venv = path.join(dir, ".venv");
  return { dir, venv, python: SA().venvPy(venv), marker: path.join(dir, ".packages.ok"), script: path.join(core.BASE, "scripts", "raw_develop.py") };
}
/** the Python that develops: RAW_PY wins (tests) */
function runtime(base) { const p = paths(base); return { python: process.env.RAW_PY || p.python, script: p.script }; }
function present(base) { if (process.env.RAW_PY) return true; const p = paths(base); return has(p.python) && has(p.marker); }
function status(base) {
  if (present(base)) {
    let v = ""; try { v = fs.readFileSync(paths(base).marker, "utf8").trim(); } catch { v = ""; }
    return { installed: true, note: "ready - File ▸ Open takes camera RAW files" + (/^LibRaw/.test(v) ? " (" + v + ")" : "") };
  }
  return { installed: false, note: fs.existsSync(paths(base).dir) ? "partly there - Install again" : "not installed - it downloads the first time you open a RAW file" };
}

async function install(log, deps) {
  const d = deps || {}, run = d.run || X.run, p = paths(d.base);
  const m = d.machine || (() => { const SR = require("./setupRun"); let gpu = {}; try { gpu = require("./setupGpu").detect(); } catch { gpu = {}; } return { python: SR.appPython(), gpu, env: SR.env() }; })();
  const ctx = Object.assign({ log, run }, m), env = SA().envOf(ctx);
  fs.mkdirSync(p.dir, { recursive: true });
  try { fs.unlinkSync(p.marker); } catch { /* not there */ }
  const v = await (d.venvFor || require("./pyVersion").venvFor)(ctx, { venv: p.venv, want: "3.12", range: "3.10 - 3.13", fits: (x) => x >= 10 && x <= 13, label: "RAW files", why: "rawpy's wheels" });
  if (v.error) return { ok: false, error: v.error };
  log("[..] rawpy (LibRaw) and numpy (~60 MB)", false);
  if (await run(v.python, ["-m", "pip", "install", ...PKGS, "--progress-bar", "off"], { log, env, timeout: 30 * 60000 }) !== 0)
    return { ok: false, error: "pip could not install rawpy - see the log above" };
  let said = "";
  const code = await run(v.python, ["-c", "import rawpy, numpy; print('LibRaw ' + '.'.join(str(x) for x in rawpy.libraw_version))"], { log: (l) => { if (/LibRaw \d/.test(String(l))) said = String(l).trim(); }, env, timeout: 120000 });
  if (code !== 0 || !said) return { ok: false, error: "rawpy is there but would not start - see the log above" };
  fs.writeFileSync(p.marker, said.replace(/^.*?(LibRaw [\d.]+).*$/, "$1"));
  log(`[ok] 📷 RAW files ready (${said.replace(/^.*?(LibRaw [\d.]+).*$/, "$1")}): ${p.dir}`, false);
  return { ok: true };
}
async function remove(log) {
  const dir = paths().dir;
  log(`[..] removing ${dir}`, false);
  return require("./setupPacks").safeRm(dir, log) ? { ok: true } : { ok: false, error: `could not remove ${dir} - close the image editor's RAW dialog and try again` };
}
module.exports = { PKGS, LINKS, paths, runtime, present, status, install, remove };
