// bitGen Studio — lib/settingsKeep.js (3.247.0): YOUR SETTINGS, THEME AND LAYOUT KEPT IN A SETTINGS FOLDER.
//
// Tim (verbatim): "nearly every new release so far needed me to clear the cache and i lost all my layout and settings. is there any
// way to save my settings , theme and layout in a settings folder? and try loading from the last settings?"
//
// settings\kept\ in the install folder (settings\ is never in the repo or a release zip):
//   browser-storage.json   the page's whole browser storage (the theme, the dockers' memory, every editor's settings) - the page
//                          sends it every ~30 s when it changed and when it closes (static/settingskeep.js)
//   files\                 copies of the layout files (FILES: the dockers, windows, workspaces, Basic Settings, folder filters)
//   kept.json              {saved, version, keys, frozen, armed}
// The page asks on every start, BEFORE anything reads the storage: a storage that was cleared (no "h3.kept" mark) gets the kept
// one back. After 🧯 Reset (the rescue) the kept copy is FROZEN (a reset page must not overwrite it with the defaults) until the
// user picks ↺ Load my last settings (ARMED: the next start puts the files back and the storage in, then reloads once) or
// ✓ Keep the fresh layout (unfrozen - from then on the new layout is kept).
"use strict";
const fs = require("fs");
const path = require("path");

const FILES = ["docker_status.json", "dockers.json", "docker.cfg", "dialog_layout.cfg", "panel_layout.cfg", "workspaces.json", "basic.cfg", "folder_filters.cfg"];
const MAX_STORAGE = 8 * 1024 * 1024, MAX_VALUE = 2 * 1024 * 1024;

const dirOf = (base) => path.join(base, "settings", "kept");
const metaOf = (base) => path.join(dirOf(base), "kept.json");
function readJson(f, dflt) { try { const o = JSON.parse(fs.readFileSync(f, "utf8")); return o && typeof o === "object" ? o : dflt; } catch { return dflt; } }
function writeJson(f, o) { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + ".tmp"; fs.writeFileSync(t, JSON.stringify(o, null, 1)); fs.renameSync(t, f); }
const meta = (base) => readJson(metaOf(base), {});
const setMeta = (base, p) => { const m = Object.assign(meta(base), p); writeJson(metaOf(base), m); return m; };

/** junk in -> {storage, keys}: string keys and values only, a value over 2 MB left out, 8 MB in all (pure) */
function clean(storage) {
  const s = storage && typeof storage === "object" && !Array.isArray(storage) ? storage : {};
  const out = {}; let size = 0, n = 0;
  for (const [k, v] of Object.entries(s)) {
    const key = String(k).slice(0, 300), val = String(v == null ? "" : v);
    if (val.length > MAX_VALUE) continue;
    if (size + key.length + val.length > MAX_STORAGE) break;
    size += key.length + val.length; out[key] = val; n++;
  }
  return { storage: out, keys: n };
}
function version(base) { try { return JSON.parse(fs.readFileSync(path.join(base, "package.json"), "utf8")).version || ""; } catch { return ""; } }

/** the page's storage (+ the layout files copied) -> {saved, keys} | {frozen: true} */
function save(base, storage) {
  const m = meta(base);
  if (m.frozen) return { frozen: true };
  const c = clean(storage);
  if (!c.keys) return { saved: m.saved || null, keys: 0, skipped: "empty" };       // an empty storage never replaces a kept one
  writeJson(path.join(dirOf(base), "browser-storage.json"), c.storage);
  const fd = path.join(dirOf(base), "files"); fs.mkdirSync(fd, { recursive: true });
  const copied = [];
  for (const f of FILES) { const src = path.join(base, f); try { if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(fd, f)); copied.push(f); } } catch { /* in use */ } }
  const saved = new Date().toISOString();
  setMeta(base, { saved, version: version(base), keys: c.keys, files: copied });
  return { saved, keys: c.keys, files: copied };
}
function status(base) {
  const m = meta(base);
  return { saved: m.saved || null, version: m.version || "", keys: m.keys || 0, files: m.files || [], frozen: !!m.frozen, armed: !!m.armed, dir: path.join("settings", "kept") };
}
/** a page starting: have = it still has its storage mark. Armed = the files back in place and the storage handed over, once. */
function boot(base, have) {
  const m = meta(base), st = status(base);
  if (m.armed) {
    const fd = path.join(dirOf(base), "files"), back = [];
    for (const f of FILES) { const src = path.join(fd, f); try { if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(base, f)); back.push(f); } } catch { /* in use */ } }
    setMeta(base, { armed: false, frozen: false });
    return Object.assign(st, { armed: false, frozen: false, restore: true, files: back, storage: readJson(path.join(dirOf(base), "browser-storage.json"), {}) });
  }
  if (!have && !m.frozen && m.saved) return Object.assign(st, { storage: readJson(path.join(dirOf(base), "browser-storage.json"), {}) });
  return st;
}
/** 🧯 Reset: keep the last settings as they were (frozen) until the user picks */
function freeze(base) { if (!meta(base).saved) return status(base); setMeta(base, { frozen: true, armed: false }); return status(base); }
/** ↺ Load my last settings: the next start puts them back */
function arm(base) { if (!meta(base).saved) { const e = new Error("nothing kept yet in settings\\kept"); e.status = 404; throw e; } setMeta(base, { armed: true }); return status(base); }
/** ✓ Keep the fresh layout: unfrozen - the next save keeps the new one */
function keepFresh(base) { setMeta(base, { frozen: false, armed: false }); return status(base); }

module.exports = { FILES, clean, save, status, boot, freeze, arm, keepFresh, dirOf };
