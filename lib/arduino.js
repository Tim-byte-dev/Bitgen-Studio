// bitGen Studio — the ESP32 / Arduino IDE in the 💻 Code docker, step 2 (3.261.0): arduino-cli, the board cores, sketches, ✓ Verify.
// Tim: "please continue with the esp32/arduino" (claude/PROPOSAL-ESP32-IDE.md B2). Mounted by routes/arduino.js (never server.js).
//
//   installCli()          ⬇ arduino-cli: the newest official release for this computer from GitHub (arduino/arduino-cli) into
//                         tools/arduino-cli/ - one file, local (lib/boards.js finds it there for 🔌 too)
//   cores()               the installed board cores (esp32:esp32, arduino:avr …) {id, version, latest, name}
//   installCore(id)       ⬇ a core: the index (+ Espressif's board-manager URL) then `core install` - the ESP32 one is large
//                         (its compilers, a few hundred MB, once) - into the same place the Arduino IDE keeps them
//   sketches: dir(), list(), create(name, template), read(name), write(name, files)   - a sketch = a folder <name>/<name>.ino (+ .h /
//                         .cpp / .c beside it), in the 🧰 folder's sketches/ (the chat's LLM works there) or the install's sketches/
//   compile(name, fqbn)   ✓ Verify: arduino-cli compile --format json -> {ok, problems [{file, line, col, kind, msg}], size {flash,
//                         flashMax, ram, ramMax}, out, err}; problems / size are pure (parseProblems, sizeOf)
//   3.262.0               tailored to the board picked for now (lib/boardProfiles.js - the Freenove ESP32-S3 WROOM Lite): its own
//                         templates in list() / create(), and compile(name, fqbn, profile) checks the pins the sketch uses
//   3.263.0 (B3)          upload(name, fqbn, port, profile) = compile then arduino-cli upload (esptool / avrdude) - the 🖥 monitor
//                         (lib/serialMon.js) lets go of the port meanwhile; both share buildPath(name, fqbn) (in the temp folder)
//   one job at a time:    job() {id, kind, state running | done | error, lines [], result, error}
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const core = require("./core");
const PROF = require("./boardProfiles");

const IS_WIN = process.platform === "win32";
const ESP32_URL = "https://espressif.github.io/arduino-esp32/package_esp32_index.json";
const CORES = [{ id: "esp32:esp32", name: "ESP32 (Espressif)", big: true }, { id: "arduino:avr", name: "Arduino AVR (Uno, Mega, Nano…)" }, { id: "arduino:renesas_uno", name: "Arduino Uno R4" }];
const exe = (n) => n + (IS_WIN ? ".exe" : "");
const cliDir = () => core.resolvePath(path.join("tools", "arduino-cli"));
function cli() { try { return require("./boards").tools().arduinoCli || null; } catch (e) { return null; } }

/* ---------------- pure ---------------- */
/** which release file fits this computer: arduino-cli_<v>_<OS>_<ARCH>.<zip|tar.gz> */
function assetFor(assets, platform, arch) {
  const os_ = platform === "win32" ? "Windows" : platform === "darwin" ? "macOS" : "Linux";
  const a = arch === "arm64" ? "ARM64" : arch === "ia32" || arch === "x86" ? "32bit" : arch === "arm" ? "ARMv7" : "64bit";
  const re = new RegExp(`^arduino-cli_[\\d.]+_${os_}_${a}\\.(zip|tar\\.gz)$`);
  return (assets || []).find((x) => re.test(x.name)) || null;
}
/** gcc's lines in compiler_err -> [{file, line, col, kind, msg}] (the sketch's own files by name; others by their full path) */
function parseProblems(text, sketchDir) {
  const out = [], seen = new Set(), sd = sketchDir ? path.resolve(sketchDir) : "";
  for (const raw of String(text || "").split(/\r?\n/)) {
    const m = /^(.+?\.(?:ino|cpp|cc|c|h|hpp|S)):(\d+):(?:(\d+):)?\s*(fatal error|error|warning|note):\s*(.*)$/.exec(raw.trim());
    if (!m) continue;
    let file = m[1].replace(/\\/g, "/");
    const abs = path.resolve(m[1]);
    const own = sd && (abs.toLowerCase().startsWith(sd.toLowerCase() + path.sep) || path.dirname(abs).toLowerCase() === sd.toLowerCase());
    if (own) file = path.basename(abs);
    const p = { file, own: !!own, line: +m[2], col: m[3] ? +m[3] : 0, kind: m[4] === "fatal error" ? "error" : m[4], msg: m[5].trim() };
    const k = p.file + ":" + p.line + ":" + p.col + ":" + p.msg; if (seen.has(k)) continue; seen.add(k); out.push(p);
  }
  return out;
}
/** builder_result.executable_sections_size -> {flash, flashMax, ram, ramMax} (names text / data as arduino-cli gives them) */
function sizeOf(br) {
  const s = (br && br.executable_sections_size) || [];
  const t = s.find((x) => x.name === "text") || s[0], d = s.find((x) => x.name === "data") || s[1];
  return t ? { flash: +t.size || 0, flashMax: +t.max_size || 0, ram: d ? +d.size || 0 : 0, ramMax: d ? +d.max_size || 0 : 0 } : null;
}
/** core list --format json (1.x {platforms: [...]} or 0.x [...]) -> [{id, version, latest, name}] */
function parseCores(j) {
  const items = Array.isArray(j) ? j : (j && j.platforms) || [];
  return items.map((p) => {
    const rel = p.releases && (p.releases[p.installed_version] || p.releases[p.latest_version]);
    return { id: p.id, version: p.installed_version || p.installed || "", latest: p.latest_version || p.latest || "", name: (rel && rel.name) || p.name || p.id };
  }).filter((p) => p.id && p.version);
}
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/;
const TEMPLATES = {
  blank: { name: "Blank", text: "void setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n}\n" },
  blink: { name: "Blink (the board's LED)", text: "// Blink: the board's LED on and off every half second.\n// Some ESP32 boards have no LED_BUILTIN - put the LED's pin number in its place.\n#ifndef LED_BUILTIN\n#define LED_BUILTIN 2\n#endif\n\nvoid setup() {\n  pinMode(LED_BUILTIN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(LED_BUILTIN, HIGH);\n  delay(500);\n  digitalWrite(LED_BUILTIN, LOW);\n  delay(500);\n}\n" },
  serial: { name: "Serial hello", text: "// Says hello on the serial port every second (open the Serial Monitor at 115200).\nunsigned long n = 0;\n\nvoid setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  Serial.print(\"hello \");\n  Serial.println(n++);\n  delay(1000);\n}\n" },
  wifiscan: { name: "Wi-Fi scan (ESP32)", text: "// ESP32: lists the Wi-Fi networks it can see, every 5 seconds (Serial Monitor at 115200).\n#include <WiFi.h>\n\nvoid setup() {\n  Serial.begin(115200);\n  WiFi.mode(WIFI_STA);\n  WiFi.disconnect();\n  delay(100);\n}\n\nvoid loop() {\n  int n = WiFi.scanNetworks();\n  Serial.printf(\"%d networks\\n\", n);\n  for (int i = 0; i < n; i++) {\n    Serial.printf(\"  %-32s %4d dBm  ch %d\\n\", WiFi.SSID(i).c_str(), WiFi.RSSI(i), WiFi.channel(i));\n  }\n  WiFi.scanDelete();\n  delay(5000);\n}\n" },
};

/* ---------------- the sketch folder ---------------- */
function dir() {
  const cfg = (core.getConfig && core.getConfig().boards) || {};
  if (cfg.sketch_dir) return core.resolvePath(cfg.sketch_dir);
  try { const s = require("./agentTools").settings(); if (s.folder && s.exists) return path.join(s.folder, "sketches"); } catch (e) { /* none */ }
  return core.resolvePath("sketches");
}
const bad = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });
function sketchPath(name) { if (!NAME_RE.test(String(name || ""))) throw bad("a sketch name is letters, digits, _ and - (it starts with a letter or digit)"); return path.join(dir(), name); }
function list() {
  const d = dir(); let names = [];
  try { names = fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(d, e.name, e.name + ".ino"))).map((e) => e.name); } catch (e) { names = []; }
  // 3.262.0: + the sketches written for the board picked for now (lib/boardProfiles.js), each with its board's short name
  const P = PROF.byId(PROF.current(core.getConfig && core.getConfig()));
  const boardT = P ? Object.entries(P.templates).map(([id, t]) => Object.assign({ id, name: t.name, board: P.short }, t.port ? { port: t.port } : {}, t.libraries ? { libraries: t.libraries } : {})) : [];
  return { dir: d, sketches: names.sort((a, b) => a.localeCompare(b)).map((n) => { let t = 0; try { t = fs.statSync(path.join(d, n, n + ".ino")).mtimeMs; } catch (e) { /* none */ } return { name: n, changed: t }; }), templates: Object.entries(TEMPLATES).map(([id, t]) => ({ id, name: t.name })).concat(boardT) };
}
function create(name, template) {
  const p = sketchPath(name); if (fs.existsSync(p)) throw bad(`a sketch called ${name} is there already`, 409);
  fs.mkdirSync(p, { recursive: true });
  const T = TEMPLATES[template] || PROF.template(template) || TEMPLATES.blank;
  fs.writeFileSync(path.join(p, name + ".ino"), T.text);
  for (const x of T.extra || []) if (SRC.test(x.name) && !/[\\/]/.test(x.name)) fs.writeFileSync(path.join(p, x.name), x.text);   // 3.267.0: a template's other files (secrets.h)
  return read(name);
}
const SRC = /\.(ino|h|hpp|cpp|c|S)$/i;
/** 3.268.0: does a file still need the user's own values? (pure) - a #define / const string that is still a placeholder ("your-…",
 *  "YOUR_…", "change-me", "xxx"; in a *secret* file an empty "" too) -> "fill in WIFI_SSID, WIFI_PASS" | null. The 📝 tabs open
 *  such a file by itself (a new sketch: it is the tab shown first). */
const PLACEHOLDER = /^(?:your[\s_-].*|your|YOUR_?[A-Z0-9_]*|change[\s_-]?me|xxx+|\*{3,}|<[^>]*>|todo)$/i;
function askOf(fileName, text) {
  const t = String(text || ""), secret = /secret/i.test(String(fileName || "")), names = [];
  const re = /^\s*(?:#define\s+(\w+)\s+"([^"\n]*)"|(?:static\s+)?(?:const\s+)?(?:char\s*\*?\s*(?:const\s*)?|String\s+)(\w+)(?:\[\])?\s*=\s*"([^"\n]*)"\s*;)/gm;
  let m; while ((m = re.exec(t))) { const n = m[1] || m[3], v = m[1] ? m[2] : m[4]; if (PLACEHOLDER.test(v.trim()) || (secret && v === "")) names.push(n); }
  if (/<--\s*fill in/i.test(t) && !names.length) names.push("the lines marked <-- fill in");
  return names.length ? "fill in " + names.join(", ") : null;
}
function read(name) {
  const p = sketchPath(name); if (!fs.existsSync(path.join(p, name + ".ino"))) throw bad(`no sketch called ${name}`, 404);
  const files = fs.readdirSync(p).filter((f) => SRC.test(f) && fs.statSync(path.join(p, f)).isFile()).sort((a, b) => (a === name + ".ino" ? -1 : b === name + ".ino" ? 1 : a.localeCompare(b)));
  return { name, dir: p, files: files.map((f) => { const text = fs.readFileSync(path.join(p, f), "utf8"), ask = askOf(f, text); return ask ? { name: f, text, ask } : { name: f, text }; }) };
}
/** 3.268.0: 🗑 a file out of a sketch (never its .ino) */
function removeFile(name, file) {
  const p = sketchPath(name), fn = String(file || "");
  if (!SRC.test(fn) || /[\\/]/.test(fn) || fn.startsWith(".")) throw bad("not a sketch file");
  if (fn === name + ".ino") throw bad(`${fn} is the sketch itself - it cannot be removed`);
  const f = path.join(p, fn); if (!fs.existsSync(f)) throw bad(`${name} has no ${fn}`, 404);
  fs.unlinkSync(f); return { name, removed: fn };
}
function write(name, files) {
  const p = sketchPath(name); fs.mkdirSync(p, { recursive: true });
  const saved = [];
  for (const f of Array.isArray(files) ? files.slice(0, 40) : []) {
    const fn = String(f.name || ""); if (!SRC.test(fn) || /[\\/]/.test(fn) || fn.startsWith(".")) continue;
    fs.writeFileSync(path.join(p, fn), String(f.text == null ? "" : f.text)); saved.push(fn);
  }
  if (!saved.includes(name + ".ino") && !fs.existsSync(path.join(p, name + ".ino"))) throw bad(`the sketch needs ${name}.ino`);
  const asks = {}; for (const f of Array.isArray(files) ? files.slice(0, 40) : []) if (saved.includes(String(f.name))) asks[f.name] = askOf(f.name, f.text);   // 3.268.0
  return { name, dir: p, saved, asks };
}

/* ---------------- the job (one at a time) ---------------- */
let J = null, jid = 0;
function job() { return J ? { id: J.id, kind: J.kind, state: J.state, lines: J.lines.slice(-200), result: J.result || null, error: J.error || "" } : null; }
function startJob(kind, fn) {
  if (J && J.state === "running") throw bad(`${J.kind} is still running`, 409);
  const me = { id: ++jid, kind, state: "running", lines: [], result: null, error: "" }; J = me;
  const log = (t) => { for (const l of String(t).split(/\r?\n/)) { const x = l.replace(/\s+$/, ""); if (x) { me.lines.push(x); if (me.lines.length > 2000) me.lines.splice(0, me.lines.length - 2000); } } };
  Promise.resolve().then(() => fn(log, me)).then((r) => { me.result = r || null; me.state = "done"; }).catch((e) => { me.error = String((e && e.message) || e); me.state = "error"; log("! " + me.error); });
  return job();
}
function run(cmd, args, log, timeoutMs) {
  return new Promise((resolve) => {
    let out = "", err = "", done = false, p;
    try { p = spawn(cmd, args, { windowsHide: true, env: Object.assign({}, process.env, { ARDUINO_UPDATER_ENABLE_NOTIFICATION: "false" }) }); } catch (e) { resolve({ code: -1, out: "", err: e.message }); return; }
    const fin = (code) => { if (done) return; done = true; clearTimeout(t); resolve({ code, out, err }); };
    const t = setTimeout(() => { try { p.kill(); } catch (e) { /* gone */ } fin(-2); }, timeoutMs || 600000);
    p.stdout.on("data", (d) => { out += d; if (log) log(String(d)); }); p.stderr.on("data", (d) => { err += d; if (log) log(String(d)); });
    p.on("error", (e) => { err += e.message; fin(-1); }); p.on("close", fin);
  });
}

/* ---------------- ⬇ arduino-cli ---------------- */
function installCli() {
  return startJob("⬇ arduino-cli", async (log) => {
    const X = require("./setupExec");
    log("[arduino-cli] the newest release on GitHub (arduino/arduino-cli)…");
    const r = await X.getJson("https://api.github.com/repos/arduino/arduino-cli/releases/latest", { Accept: "application/vnd.github+json" });
    let asset = r.json ? assetFor(r.json.assets, process.platform, process.arch) : null, tag = r.json && r.json.tag_name;
    if (!asset) {   // no answer from the API (rate limit / offline mirror): the known good one
      const v = "1.5.1", f = assetFor([{ name: `arduino-cli_${v}_Windows_64bit.zip` }, { name: `arduino-cli_${v}_Linux_64bit.tar.gz` }, { name: `arduino-cli_${v}_macOS_64bit.tar.gz` }, { name: `arduino-cli_${v}_macOS_ARM64.tar.gz` }, { name: `arduino-cli_${v}_Linux_ARM64.tar.gz` }], process.platform, process.arch);
      if (!f) throw new Error("no arduino-cli for this computer (" + process.platform + " " + process.arch + ")");
      asset = { name: f.name, browser_download_url: `https://github.com/arduino/arduino-cli/releases/download/v${v}/${f.name}` }; tag = "v" + v;
    }
    const d = cliDir(), file = path.join(d, asset.name);
    fs.mkdirSync(d, { recursive: true });
    log(`[arduino-cli] ${tag}: ${asset.name}`);
    let last = -10;
    const dl = await X.download(asset.browser_download_url, file, { onProgress: (p) => { const pct = p.total ? Math.floor(p.got / p.total * 100) : 0; if (pct >= last + 10) { last = pct; log(`[arduino-cli] ${pct}%`); } } });
    if (!dl.ok) throw new Error("the download failed: " + dl.error);
    const x = await run("tar", ["-xf", file, "-C", d], log, 120000);   // Windows 10+ has tar too (it opens .zip)
    if (x.code !== 0) throw new Error("could not unpack " + asset.name + " (tar " + x.code + ")");
    try { fs.unlinkSync(file); } catch (e) { /* fine */ }
    const bin = path.join(d, exe("arduino-cli"));
    if (!fs.existsSync(bin)) throw new Error("arduino-cli is not in the download");
    try { fs.chmodSync(bin, 0o755); } catch (e) { /* Windows */ }
    const v = await run(bin, ["version"], null, 30000);
    log("[arduino-cli] ready - " + (v.out || "").trim());
    return { cli: bin, version: (v.out || "").trim() };
  });
}

/* ---------------- the board cores ---------------- */
async function cores() {
  const c = cli(); if (!c) return { cli: null, cores: [], known: CORES };
  const r = await run(c, ["core", "list", "--format", "json"], null, 60000);
  let j = null; try { j = JSON.parse(r.out); } catch (e) { j = null; }
  return { cli: c, cores: parseCores(j), known: CORES };
}
function installCore(id) {
  const c = cli(); if (!c) throw bad("install arduino-cli first (⬇ arduino-cli)", 501);
  if (!/^[a-z0-9_-]+:[a-z0-9_-]+$/i.test(String(id || ""))) throw bad("a core is like esp32:esp32 or arduino:avr");
  return startJob("⬇ " + id, async (log) => {
    const urls = ["--additional-urls", ESP32_URL];
    log(`[core] the board index (Arduino + Espressif)…`);
    const u = await run(c, ["core", "update-index"].concat(urls), log, 600000);
    if (u.code !== 0) log("[core] the index did not fully update - going on with what is here");
    log(`[core] installing ${id}${/esp32/.test(id) ? " (its compilers: a few hundred MB, once - minutes on a slow line)" : ""}…`);
    const r = await run(c, ["core", "install", id].concat(urls), log, 3600000);
    if (r.code !== 0) throw new Error(`core install ${id} failed (${r.code}) - the log above says why`);
    log(`[core] ${id} ready`);
    return (await cores()).cores;
  });
}

/* ---------------- ✓ Verify ---------------- */
let LAST = null;
/** the board the last ✓ Verify / ⬆ Upload was for {fqbn, profile, name} (or the board picked for now's UART port) */
function lastBoard() {
  if (LAST) return LAST;
  const pid = PROF.current(core.getConfig && core.getConfig()), P = PROF.byId(pid);
  return P ? { fqbn: PROF.fqbnFor(P, P.defaultPort), profile: pid, name: null } : null;
}
const FQBN_RE = /^[a-z0-9_-]+:[a-z0-9_-]+:[a-z0-9_-]+(:[\w=,.-]+)?$/i;
/** 3.263.0: one build folder per sketch + board (outside the sketch - nothing left in your folder); ✓ Verify and ⬆ Upload share it,
 *  so the upload uses exactly what was just compiled and a second build only redoes what changed */
function buildPath(name, fqbn) { return path.join(os.tmpdir(), "bitgen-arduino", name + "-" + require("crypto").createHash("sha1").update(String(fqbn)).digest("hex").slice(0, 10)); }
function checkArgs(name, fqbn) {
  const c = cli(); if (!c) throw bad("install arduino-cli first (⬇ arduino-cli)", 501);
  if (!FQBN_RE.test(String(fqbn || ""))) throw bad("pick the board (🔌 ✓ Use) or type its board id, e.g. esp32:esp32:esp32s3");
  const p = sketchPath(name); if (!fs.existsSync(path.join(p, name + ".ino"))) throw bad(`no sketch called ${name}`, 404);
  return { c, p };
}
/** the compile both ✓ Verify and ⬆ Upload run -> {ok, problems, size, error, secs, pinCheck, missingCore} */
async function build(c, p, name, fqbn, profile, log, tag) {
  log(`[${tag}] ${name} for ${fqbn}…`);
  LAST = { fqbn, profile: profile || null, name };   // 3.264.0: the chat's arduino_verify builds for the board last used here
  const t0 = Date.now();
  const r = await run(c, ["compile", "--fqbn", fqbn, "--format", "json", "--warnings", "default", "--build-path", buildPath(name, fqbn), "--additional-urls", ESP32_URL, p], null, 1800000);
  let j = null; try { j = JSON.parse(r.out); } catch (e) { j = null; }
  if (!j) { log((r.err || r.out || "").trim()); throw new Error("arduino-cli did not answer (" + r.code + ")"); }
  const problems = parseProblems(j.compiler_err, p), size = sizeOf(j.builder_result), secs = Math.round((Date.now() - t0) / 100) / 10;
  // 3.262.0: the pins the sketch uses checked against the board (PSRAM / USB / Serial pins, not on the board, strapping)
  const prof = PROF.byId(profile) ? profile : null, pins = prof ? PROF.pinCheck(read(name).files, prof) : [];
  for (const x of pins) { problems.push(x); log(`${x.file}:${x.line}: ${x.kind}: ${x.msg}`); }
  if (j.compiler_err) log(j.compiler_err.trim());
  if (j.error) log("! " + j.error.trim());
  if (j.success) log(`[${tag}] ✓ compiled in ${secs} s` + (size ? ` - flash ${size.flash} of ${size.flashMax || "?"} bytes${size.ramMax ? `, globals ${size.ram} of ${size.ramMax} bytes` : ""}` : ""));
  else log(`[${tag}] ✗ ${problems.filter((x) => x.kind === "error").length || ""} error(s)`.replace("✗  ", "✗ "));
  const missing = require("./arduinoLibs").missingHeaders(problems, j.compiler_err);   // 3.264.0: 📚 offered for these
  return { ok: !!j.success, problems, size, error: j.error || "", secs, missingHeaders: missing, pinCheck: prof ? PROF.byId(prof).short : null, missingCore: /platform not installed|not found in any known index/i.test(j.error || "") ? fqbn.split(":").slice(0, 2).join(":") : null };
}
function compile(name, fqbn, profile) {
  const { c, p } = checkArgs(name, fqbn);
  return startJob("✓ Verify " + name, (log) => build(c, p, name, fqbn, profile, log, "verify"));
}

/* ---------------- ⬆ Upload (3.263.0, B3) ---------------- */
/** esptool's progress in a line -> 0-100 | null: v4 "Writing at 0x00010000... (12 %)", v5 "Writing at 0x00010000 [====>   ] 12.3% …" */
function progressOf(line) { const l = String(line || ""); if (!/writ|upload|flash/i.test(l)) return null; const m = /(\d{1,3}(?:\.\d+)?)\s?%/.exec(l); return m ? Math.min(100, Math.round(+m[1])) : null; }
/** why an upload failed, in words (pure) - "" when nothing known */
function uploadHint(text) {
  const t = String(text || "");
  if (/Failed to connect|No serial data received|Wrong boot mode|Timed out waiting for packet header|Unable to verify flash chip connection/i.test(t)) return "the board did not answer - hold BOOT, tap RESET (EN), let go of BOOT, then ⬆ Upload again";
  if (/could not find port|port .* not found|No such file or directory|FileNotFoundError|The system cannot find the file specified|does not exist/i.test(t)) return "the port is not there - is the board still plugged in? (🔌 shows the ports)";
  if (/could not open port|Access is denied|PermissionError|Permission denied|Resource busy|being used by another|port is busy/i.test(t)) return "the port is in use by another program (an Arduino IDE / another serial monitor) - close it and ⬆ Upload again";
  if (/Packet content transfer stopped|Invalid head of packet|Serial data stream stopped|Corrupt data/i.test(t)) return "the connection dropped - try another USB cable / port, or a lower upload speed";
  if (/exceeds|too big|text section exceeds|Sketch too big/i.test(t)) return "the sketch is too big for the board's app space - a bigger partition scheme, or less code";
  return "";
}
/** compile, then upload to `port` through arduino-cli (the board's own tool: esptool for an ESP32, avrdude for an AVR); the 🖥 monitor
 *  lets go of the port while it runs and opens it again afterwards */
function upload(name, fqbn, port, profile) {
  const { c, p } = checkArgs(name, fqbn);
  if (!port) throw bad("pick the board's port in 🔌 (✓ Use) first");
  return startJob("⬆ Upload " + name, async (log) => {
    const SM = require("./serialMon");
    const paused = await SM.pause(port);
    if (paused) log("[upload] the 🖥 monitor let go of " + port);
    try {
      const b = await build(c, p, name, fqbn, profile, log, "upload");
      if (!b.ok) return Object.assign(b, { stage: "compile", uploaded: false });
      log(`[upload] ⬆ to ${port}…`);
      const t0 = Date.now(); let rest = "", pct = -1;
      const feed = (chunk) => {
        const r = SM.splitLines(rest, chunk); rest = r.rest;
        for (const l of r.lines) { const x = progressOf(l); if (x == null) { if (l.trim()) log(l); } else if (pct < 0 || x >= pct + 10 || (x === 100 && pct < 100)) { pct = x; log(`[upload] ${x}%`); } }
      };
      const u = await run(c, ["upload", "-p", port, "--fqbn", fqbn, "--input-dir", buildPath(name, fqbn), "--additional-urls", ESP32_URL, p], feed, 600000);
      if (rest.trim()) feed("\n");
      const ok = u.code === 0, secs = Math.round((Date.now() - t0) / 100) / 10;
      log(ok ? `[upload] ✓ uploaded in ${secs} s` : `[upload] ✗ the upload failed (${u.code})`);
      return Object.assign(b, { ok, stage: ok ? "done" : "upload", uploaded: ok, uploadSecs: secs, port, hint: ok ? "" : uploadHint(u.out + "\n" + u.err) });
    } finally { if (paused) { log("[upload] the 🖥 monitor opens " + port + " again"); await SM.resume(); } }
  });
}

async function status() {
  const c = cli(); let version = "";
  if (c) { const v = await run(c, ["version"], null, 20000); version = (v.out || "").trim(); }
  const co = c ? await cores() : { cores: [], known: CORES };
  return { cli: c, version, cores: co.cores, known: CORES, dir: dir(), job: job() };
}

module.exports = { sketchPath, ESP32_URL, CORES, TEMPLATES, assetFor, parseProblems, sizeOf, parseCores, dir, list, create, read, write, askOf, removeFile, installCli, cores, installCore, compile, upload, buildPath, progressOf, uploadHint, status, job, startJob, runCli: run, build, checkArgs, lastBoard, FQBN_RE };
