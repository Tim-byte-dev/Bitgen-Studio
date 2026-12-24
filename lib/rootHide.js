// bitGen Studio — lib/rootHide.js (3.427.0): 🙈 A TIDY INSTALL FOLDER - the app's own folders and files are HIDDEN in Windows Explorer
// (and the macOS Finder); what a user opens stays: start.bat, the install_all files, and their own things (projects, characters,
// models, LoRAs, styles …).
// Tim (17 Dec, verbatim): "the root menu is starting to get very busy again" … then, after moving them into folders was advised
// against (installs, the updater and the installers all expect today's layout): "yes, that would be a better idea, just hide the code
// folders and the files in the root folder except the installs and start. anything the user does not need access to".
//   Nothing moves; no path changes. Explorer ▸ View ▸ Show ▸ Hidden items shows them all again; Settings ▸ General ▸ ⟳ Updates has
//   the switch (config.hide_app_files, on by default; off = shown again).
//   FOLDERS             the folders hidden (only these; a folder not listed - a backup, the user's own - stays as it is)
//   files               EVERY file in the root except SHOWN ones and shortcuts (.lnk / .url) - the repo's and the app's own
//   SHOWN               never hidden (start.bat, install_all.*, the user's folders - for the test)
//   apply(base, on)     -> {done, hidden[], shown[], skipped} hide (on) or show them, in the background; win32: attrib +h / -h, macOS:
//                         chflags hidden / nohidden; elsewhere nothing (Linux has no hidden flag)
//   install(base)       at start: on Windows, any write of a file directly in the root that Windows refuses because it is HIDDEN
//                         (EPERM - it will not overwrite or rename over a hidden file) is retried once after the file is shown; it
//                         is hidden again a few seconds after the last write. Covers every writer, now and later.
//   guard(file, fn)     that retry for one write
//   showFiles(base)     before an update writes the repo's root files (the zip's copies, npm's package-lock.json): shown, sync; the
//                         restart hides them again
// Pure parts: scripts/test-roothide427.js (plan, the lists).
"use strict";
const fs = require("fs");
const path = require("path");

// the app's code and its own working folders - nothing a user opens by hand
const FOLDERS = [".github", "lib", "routes", "static", "ext", "misc", "scripts", "comfy_workflows", "comfy_nodes", "node_modules", "electron", "installer", "mobile",
  "mobile-finder", "community", "web", "mogrt", "skills", "textfx", "runtime", "sd-cpp", "tools", "fonts", "settings", "usage",
  "model_info", "workspace", "llm_arena", "venv", ".venv", "__pycache__"];
// the root files the user does not need
// never hidden: how the app is installed and started, and the user's own things (also the Daz / Blender / Unreal bridges they install,
// the guide in docs/, ComfyUI, update backups)
const SHOWN = ["start.bat", "install_all.bat", "install_all.sh", "install_all.command", "projects", "characters", "environments", "assets", "models", "loras",
  "llm-models", "styles", "graphs", "themes", "brushes", "patterns", "layouts", "calendar", "synth_samples", "comfy", "backups", "docs",
  "daz", "blender", "ue"];

/** what to do in base -> [{name, dir}] - only listed names that exist, never a SHOWN one (pure on a listing) */
function plan(names, isDir) {
  const have = new Set(names || []), dir = isDir || ((n) => FOLDERS.includes(n));
  const files = (names || []).filter((n) => !dir(n) && !SHOWN.includes(n) && !/\.(lnk|url)$/i.test(n));
  return FOLDERS.filter((n) => have.has(n)).map((name) => ({ name, dir: true }))
    .concat(files.map((name) => ({ name, dir: false })))
    .filter((x) => !SHOWN.includes(x.name));
}
function flagCmd(platform, on) {
  if (platform === "win32") return { bin: "attrib", args: [on ? "+h" : "-h"] };
  if (platform === "darwin") return { bin: "chflags", args: [on ? "hidden" : "nohidden"] };
  return null;
}

const S = { base: "", on: false, hidden: new Set(), timers: new Map(), platform: process.platform };
function runOne(cmd, file, sync) {
  const cp = require("child_process"), args = cmd.args.concat([file]), opt = { windowsHide: true, timeout: 15000, stdio: "ignore" };
  if (sync) { try { cp.execFileSync(cmd.bin, args, opt); return true; } catch (e) { return false; } }
  return new Promise((res) => { try { cp.execFile(cmd.bin, args, opt, (err) => res(!err)); } catch (e) { res(false); } });
}
/** hide (on) or show the app's folders and files in base, in the background */
async function apply(base, on, o) {
  const x = o || {}, platform = x.platform || S.platform, cmd = flagCmd(platform, on !== false);
  S.base = base; S.on = on !== false;
  if (!cmd) return { done: false, skipped: "this system has no hidden flag", hidden: [], shown: [] };
  let ents = []; try { ents = fs.readdirSync(base, { withFileTypes: true }); } catch (e) { return { done: false, skipped: "cannot read " + base, hidden: [], shown: [] }; }
  const dirs = new Set(ents.filter((d) => d.isDirectory()).map((d) => d.name));
  const out = { done: true, hidden: [], shown: [] }, run = x.run || runOne;
  for (const it of plan(ents.map((d) => d.name), (n) => dirs.has(n))) {
    const ok = await run(cmd, path.join(base, it.name), false);
    if (!ok) continue;
    (S.on ? out.hidden : out.shown).push(it.name);
    if (!it.dir) { if (S.on) S.hidden.add(it.name); else S.hidden.delete(it.name); }
  }
  return out;
}
/** the retry: fn() refused with EPERM / EACCES on Windows for a file directly in the install folder (it is HIDDEN - Windows will not
 *  overwrite or rename over a hidden file) -> shown (attrib -h), fn() once more, and hidden again a little after the last write when it is
 *  not a SHOWN one. Any other error, file or system: thrown as it was. */
function inBase(file) { if (!S.base) return false; const f = path.resolve(String(file || "")); return path.dirname(f) === path.resolve(S.base); }
function retryable(e, file, platform) { return (platform || S.platform) === "win32" && /^(EPERM|EACCES)$/.test(String(e && e.code)) && inBase(file); }
function unhide(file, run) {
  const f = path.resolve(String(file)), name = path.basename(f), r = run || runOne;
  if (!r(flagCmd("win32", false), f, true)) return false;
  S.hidden.delete(name);
  if (S.on && !SHOWN.includes(name)) {   // hidden again a little after the last write
    clearTimeout(S.timers.get(f));
    const t = setTimeout(() => { S.timers.delete(f); if (!S.on) return; Promise.resolve(r(flagCmd("win32", true), f, false)).then((ok) => { if (ok) S.hidden.add(name); }); }, 4000);
    if (t.unref) t.unref();
    S.timers.set(f, t);
  }
  return true;
}
function guard(file, fn, o) {
  const x = o || {};
  try { return fn(); } catch (e) { if (!retryable(e, file, x.platform) || !unhide(file, x.run)) throw e; return fn(); }
}
/** at start (routes/index.js): every write of a file directly in the install folder - by ANY part of the app, now or later - goes
 *  through the retry on Windows: fs.writeFileSync / copyFileSync / renameSync / openSync, fs.writeFile / copyFile / rename, and their
 *  fs.promises forms. Only the error path does anything; elsewhere (macOS, Linux) nothing is wrapped. */
function install(base, o) {
  const x = o || {}, fsx = x.fs || fs, platform = x.platform || S.platform;
  S.base = base; if ("on" in x) S.on = x.on !== false;
  if (platform !== "win32" || fsx.__rootHide) return false;
  fsx.__rootHide = true;
  const dest = { writeFileSync: 0, openSync: 0, copyFileSync: 1, renameSync: 1, writeFile: 0, copyFile: 1, rename: 1 };
  for (const [k, i] of Object.entries(dest)) {
    const orig = fsx[k]; if (typeof orig !== "function") continue;
    if (/Sync$/.test(k)) fsx[k] = function (...a) { return guard(a[i], () => orig.apply(fsx, a), { platform, run: x.run }); };
    else fsx[k] = function (...a) {
      const cb = typeof a[a.length - 1] === "function" ? a.pop() : null;
      if (!cb) return orig.apply(fsx, a);
      return orig.call(fsx, ...a, (err, ...r) => { if (err && retryable(err, a[i], platform) && unhide(a[i], x.run)) return orig.call(fsx, ...a, cb); cb(err, ...r); });
    };
  }
  const P = fsx.promises;
  if (P) for (const [k, i] of Object.entries({ writeFile: 0, copyFile: 1, rename: 1, open: 0 })) {
    const orig = P[k]; if (typeof orig !== "function") continue;
    P[k] = async function (...a) { try { return await orig.apply(P, a); } catch (e) { if (!retryable(e, a[i], platform) || !unhide(a[i], x.run)) throw e; return orig.apply(P, a); } };
  }
  return true;
}
/** before an update writes the repo's root files: all shown (sync); the restart hides them again */
function showFiles(base, o) {
  const x = o || {}, platform = x.platform || S.platform, cmd = flagCmd(platform, false);
  if (platform !== "win32" || !cmd) return [];
  const run = x.run || runOne, out = [];
  let names = []; try { names = fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name); } catch (e) { names = []; }
  for (const n of names) { if (SHOWN.includes(n)) continue; if (run(cmd, path.join(base, n), true)) out.push(n); S.hidden.delete(n); }
  return out;
}
/** at start: hide them (config.hide_app_files, on by default), a few seconds after the app is up */
function atStart(base, cfg) {
  const on = !cfg || cfg.hide_app_files !== false;
  install(base, { on });
  const t = setTimeout(() => { apply(base, on).catch(() => {}); }, 6000);
  if (t.unref) t.unref();
  return on;
}
module.exports = { FOLDERS, SHOWN, plan, flagCmd, apply, guard, install, showFiles, atStart, _state: S };
