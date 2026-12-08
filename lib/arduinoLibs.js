// bitGen Studio — 📚 Arduino libraries (3.264.0): step 4 of the ESP32 / Arduino IDE in the 💻 Code docker (claude/PROPOSAL-ESP32-IDE.md
// B4). Through arduino-cli's own library manager (the same index and folder as the Arduino IDE - a library installed in one is there
// in the other). Mounted by routes/arduino.js (never server.js); the page is ext/codedock/cdlibs.js.
//
//   search(q)            lib search --format json -> [{name, version, author, sentence, category, website, architectures, includes, versions}]
//   provides(header)     which libraries give "Foo.h" (search provides:Foo.h - a compile's "Foo.h: No such file" is answered with it)
//   installed()          lib list --format json -> [{name, version, author, sentence, location, dir, includes, examples}]
//   install(name, ver)   the job (lib update-index once, then lib install "Name[@ver]")     uninstall(name)  the job
//   exampleToSketch(lib, example, name)   an example of an installed library copied into the sketch folder as a new sketch
//   parseSearch / parseInstalled / missingHeaders are pure
"use strict";
const fs = require("fs");
const path = require("path");
const A = () => require("./arduino");

const bad = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });
/** lib search --format json (1.x {libraries: [{name, releases, latest, available_versions}]}; 0.x the same without latest) */
function parseSearch(j) {
  const items = (j && (j.libraries || j.Libraries)) || (Array.isArray(j) ? j : []);
  return items.map((it) => {
    const rel = it.latest || (it.releases && it.releases[Object.keys(it.releases).sort(cmpVer).pop()]) || {};
    const versions = it.available_versions || (it.releases ? Object.keys(it.releases).sort(cmpVer) : []);
    return { name: it.name, version: rel.version || versions[versions.length - 1] || "", author: rel.author || "", sentence: rel.sentence || "", category: rel.category || "",
      website: rel.website || "", architectures: rel.architectures || [], includes: rel.provides_includes || [], versions: versions.slice(-8) };
  }).filter((x) => x.name);
}
/** lib list --format json (1.x {installed_libraries: [{library, release}]}; 0.x [{library, release}]) */
function parseInstalled(j) {
  const items = (j && j.installed_libraries) || (Array.isArray(j) ? j : []);
  return items.map((it) => {
    const L = it.library || it, R = it.release || {};
    return { name: L.name || L.real_name || "", version: L.version || R.version || "", author: L.author || R.author || "", sentence: L.sentence || R.sentence || "",
      location: L.location || "", dir: L.install_dir || "", includes: L.provides_includes || R.provides_includes || [], examples: (L.examples || []).map((e) => ({ name: path.basename(e), path: e })), latest: R.version && R.version !== L.version ? R.version : "" };
  }).filter((x) => x.name).sort((a, b) => a.name.localeCompare(b.name));
}
/** the headers a compile could not find: gcc's "fatal error: Foo.h: No such file or directory" -> ["Foo.h"] */
function missingHeaders(problems, text) {
  const out = new Set();
  for (const p of problems || []) { const m = /^([\w./-]+\.(?:h|hpp|hh))\s*:\s*No such file or directory/i.exec(p.msg || ""); if (m) out.add(path.basename(m[1])); }
  for (const m of String(text || "").matchAll(/fatal error:\s*([\w./-]+\.(?:h|hpp|hh))\s*:\s*No such file or directory/gi)) out.add(path.basename(m[1]));
  return [...out];
}
function cmpVer(a, b) { const x = String(a).split(/[.-]/), y = String(b).split(/[.-]/); for (let i = 0; i < Math.max(x.length, y.length); i++) { const p = parseInt(x[i] || "0", 10), q = parseInt(y[i] || "0", 10); if (p !== q) return p - q; } return 0; }

function cliOr() { const c = require("./boards").tools().arduinoCli; if (!c) throw bad("install arduino-cli first (📝 ▸ ⬇ arduino-cli)", 501); return c; }
const EXTRA = () => ["--additional-urls", A().ESP32_URL];
async function json(args, timeout) {
  const c = cliOr(), r = await A().runCli(c, args.concat(["--format", "json"]).concat(EXTRA()), null, timeout || 120000);
  let j = null; try { j = JSON.parse(r.out); } catch (e) { j = null; }
  if (!j && r.code !== 0) throw bad("arduino-cli: " + String(r.err || r.out || r.code).trim().split(/\r?\n/).slice(-1)[0], 502);
  return j;
}
const NAME_OK = /^[\w .+@-]{1,80}$/;
async function search(q) {
  const s = String(q || "").trim(); if (!s) return { libraries: [] };
  if (s.length > 80) throw bad("a shorter search");
  return { q: s, libraries: parseSearch(await json(["lib", "search", s])).slice(0, 60) };
}
async function provides(header) {
  const h = path.basename(String(header || "").trim());
  if (!/^[\w.-]+\.(h|hpp|hh)$/i.test(h)) throw bad("a header like ArduinoJson.h");
  let libs = parseSearch(await json(["lib", "search", "provides:" + h]));
  if (!libs.length) libs = parseSearch(await json(["lib", "search", h.replace(/\.(h|hpp|hh)$/i, "")])).filter((l) => l.includes.some((i) => i.toLowerCase() === h.toLowerCase()) || l.name.replace(/\W/g, "").toLowerCase() === h.replace(/\.\w+$/, "").replace(/\W/g, "").toLowerCase());
  return { header: h, libraries: libs.slice(0, 8) };
}
async function installed() { return { libraries: parseInstalled(await json(["lib", "list"])) }; }
let indexed = false;
function install(name, version) {
  const n = String(name || "").trim(), v = String(version || "").trim();
  if (!NAME_OK.test(n)) throw bad("a library name from the search");
  if (v && !/^[\w.+-]{1,30}$/.test(v)) throw bad("a version like 7.2.0");
  const c = cliOr();
  return A().startJob("⬇ library " + n, async (log) => {
    if (!indexed) { log("[library] the library index…"); const u = await A().runCli(c, ["lib", "update-index"].concat(EXTRA()), log, 600000); if (u.code === 0) indexed = true; else log("[library] the index did not update - going on with what is here"); }
    log(`[library] installing ${n}${v ? "@" + v : ""} (and what it needs)…`);
    const r = await A().runCli(c, ["lib", "install", v ? n + "@" + v : n].concat(EXTRA()), log, 900000);
    if (r.code !== 0) throw new Error(`lib install ${n} failed (${r.code}) - the log above says why`);
    log(`[library] ${n} ready`);
    return (await installed()).libraries;
  });
}
function uninstall(name) {
  const n = String(name || "").trim(); if (!NAME_OK.test(n)) throw bad("a library name");
  const c = cliOr();
  return A().startJob("🗑 library " + n, async (log) => {
    const r = await A().runCli(c, ["lib", "uninstall", n].concat(EXTRA()), log, 120000);
    if (r.code !== 0) throw new Error(`lib uninstall ${n} failed (${r.code})`);
    log(`[library] ${n} removed`);
    return (await installed()).libraries;
  });
}
/** an installed library's example -> a new sketch (its source files copied; the .ino renamed to the new name) */
async function exampleToSketch(lib, example, name) {
  const L = (await installed()).libraries.find((x) => x.name === lib); if (!L) throw bad(`${lib} is not installed`, 404);
  const ex = L.examples.find((e) => e.name === example || e.path === example); if (!ex) throw bad(`${lib} has no example ${example}`, 404);
  const want = String(name || ex.name).replace(/[^A-Za-z0-9_-]/g, "_").replace(/^[^A-Za-z0-9]+/, "").slice(0, 60) || "Example";
  const dir = A().dir(); let n = want, k = 2;
  while (fs.existsSync(path.join(dir, n))) n = want + "_" + k++;
  const files = fs.readdirSync(ex.path).filter((f) => /\.(ino|h|hpp|cpp|c|S)$/i.test(f) && fs.statSync(path.join(ex.path, f)).isFile()).map((f) => ({ name: /\.ino$/i.test(f) && f.replace(/\.ino$/i, "") === path.basename(ex.path) ? n + ".ino" : f, text: fs.readFileSync(path.join(ex.path, f), "utf8") }));
  if (!files.some((f) => f.name === n + ".ino")) throw bad("that example has no .ino of its own name", 422);
  A().write(n, files);
  return A().read(n);
}

module.exports = { search, provides, installed, install, uninstall, exampleToSketch, parseSearch, parseInstalled, missingHeaders, cmpVer };
