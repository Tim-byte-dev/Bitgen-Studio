// bitGen Studio — the cache cleared after an update (3.257.0). Tim: "after bitgen updates clear the cache on restart. add a file
// to the settings folder - last_update.json, only 1 value 1 for updated and cache cleared, 0 for updated and cache not cleared,
// onload if cache is not cleared after an update then clear it ... the cache seems to cause issues after each update".
//
//   settings/last_update.json   0  = bitGen was updated and the cache is not cleared yet
//                               1  = updated, and the cache was cleared
//   (no file = never updated since 3.257.0 - nothing to do)
//
// Who writes 0: lib/updater.js when an update changed files; atStart() when the version differs from the one the kept settings
// were last saved with (settings/kept/kept.json - an update by git pull / a new zip / the installer).
// Who clears it and writes 1: the desktop app before its window opens (electron/main.js: the HTTP cache, compiled code, shader
// cache, CacheStorage and service workers - NOT your settings or layout), else the page's first request (routes/updateCache.js
// answers with Clear-Site-Data: "cache" and the page reloads once - a browser). Your settings, theme and layout are never touched.
"use strict";
const fs = require("fs");
const path = require("path");

const REL = path.join("settings", "last_update.json");
const fileOf = (base) => path.join(base, REL);
/** 0 | 1 | null (no file / unreadable). The file holds one value; {"cleared": n} is read too. */
function read(base) {
  try {
    const t = fs.readFileSync(fileOf(base), "utf8").trim(), v = JSON.parse(t);
    const n = typeof v === "object" && v ? v.cleared : v;
    return n === 0 || n === "0" ? 0 : n === 1 || n === "1" ? 1 : null;
  } catch (e) { return null; }
}
function write(base, v) { try { fs.mkdirSync(path.dirname(fileOf(base)), { recursive: true }); fs.writeFileSync(fileOf(base), (v ? "1" : "0") + "\n"); return true; } catch (e) { return false; } }
/** an update happened: the cache is to be cleared at the next start */
function updated(base) { return write(base, 0); }
/** the cache was cleared */
function cleared(base) { return write(base, 1); }
const pending = (base) => read(base) === 0;
function versionOf(base) { try { return JSON.parse(fs.readFileSync(path.join(base, "package.json"), "utf8")).version || ""; } catch (e) { return ""; } }
/** the server / app starting: a version other than the one the kept settings were saved with = an update (any way) -> 0 */
function atStart(base) {
  let kept = ""; try { kept = JSON.parse(fs.readFileSync(path.join(base, "settings", "kept", "kept.json"), "utf8")).version || ""; } catch (e) { kept = ""; }
  const now = versionOf(base);
  if (kept && now && kept !== now && read(base) !== 0) { updated(base); return { updated: true, from: kept, to: now }; }
  return { updated: false };
}
/** the desktop app's own clean (electron/main.js): its session's caches, then 1 - never its storage (your settings / layout) */
async function clearSession(base, session) {
  if (!pending(base)) return { cleared: false };
  const s = session && session.defaultSession; const done = [];
  if (s) {
    try { await s.clearCache(); done.push("http"); } catch (e) { /* go on */ }
    try { if (s.clearCodeCaches) { await s.clearCodeCaches({}); done.push("code"); } } catch (e) { /* go on */ }
    try { await s.clearStorageData({ storages: ["shadercache", "cachestorage", "serviceworkers"] }); done.push("shader", "cachestorage", "serviceworkers"); } catch (e) { /* go on */ }
  }
  cleared(base);
  return { cleared: true, done };
}

module.exports = { REL, read, write, updated, cleared, pending, atStart, clearSession };
