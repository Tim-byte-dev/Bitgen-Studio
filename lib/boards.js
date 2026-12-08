// bitGen Studio — the boards on the USB ports (3.256.0): the first piece of the ESP32 / Arduino IDE in the 💻 Code docker
// (Tim: "lets start with the esp32/arduino ide, start with finding the board that is attached to the port").
// Mounted by routes/boards.js (never server.js).
//
//   list()            every serial port with what is on it: the USB chip's maker / VID:PID read by the `serialport` package,
//                     what that VID:PID usually is (guess() - a pure table: Espressif's own USB, the usual USB-serial chips
//                     on ESP32 boards and Arduino clones, Arduino's own boards), and - when arduino-cli is here - the boards
//                     it matched (name + FQBN). {ports, tools}
//   identify(port)    asks the chip itself with esptool (flash_id): ESP32 / -S2 / -S3 / -C3 / -C6 / -H2…, its features,
//                     MAC, crystal, flash size; not an ESP chip (an AVR Arduino) = said in words
//   tools()           where arduino-cli and esptool are (tools/arduino-cli, PATH, venvs/esptool, the Arduino IDE's own copy)
//   installEsptool()  venvs/esptool + pip install esptool (a few MB, once) - status() follows it
//   3.262.0: each port also says which port of the board picked for now it is (profile: lib/boardProfiles.js matchPort - the
//            Freenove ESP32-S3 WROOM Lite's CH343 / native USB port, with its full FQBN) and identify says if the chip fits it
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const core = require("./core");

const IS_WIN = process.platform === "win32";
const hex4 = (v) => { const s = String(v == null ? "" : v).trim().toLowerCase().replace(/^0x/, ""); return /^[0-9a-f]{1,4}$/.test(s) ? s.padStart(4, "0") : ""; };

/* ---------------- what a VID:PID usually is (pure) ---------------- */
// kind: esp32 (an Espressif chip, its own USB) | arduino (an Arduino board, its own USB id) | bridge (a USB-serial chip: the
// board behind it could be an ESP32 or an Arduino clone - identify asks the chip) | board (another maker's own board)
const KNOWN = {
  "303a:1001": { kind: "esp32", name: "Espressif built-in USB (USB-Serial/JTAG)", chips: ["ESP32-S3", "ESP32-C3", "ESP32-C6", "ESP32-H2"], note: "the chip's own USB port - no BOOT button needed to upload" },
  "10c4:ea60": { kind: "bridge", name: "Silicon Labs CP210x USB-serial", note: "most ESP32 DevKits (also some Arduino-compatible boards)", driver: "CP210x" },
  "1a86:7523": { kind: "bridge", name: "WCH CH340 USB-serial", note: "many ESP32 boards and Arduino Nano / Uno clones", driver: "CH340" },
  "1a86:55d4": { kind: "bridge", name: "WCH CH9102 USB-serial", note: "newer ESP32 DevKits", driver: "CH9102 / CH343" },
  "1a86:55d3": { kind: "bridge", name: "WCH CH343 USB-serial", note: "newer ESP32 boards", driver: "CH343" },
  "0403:6001": { kind: "bridge", name: "FTDI FT232R USB-serial", note: "older Arduino boards, USB-serial adapters", driver: "FTDI VCP" },
  "0403:6015": { kind: "bridge", name: "FTDI FT231X USB-serial", note: "USB-serial adapters, some ESP32 boards", driver: "FTDI VCP" },
  "0403:6010": { kind: "bridge", name: "FTDI FT2232 (dual)", note: "ESP-Prog / ESP-WROVER-KIT (serial + JTAG)", driver: "FTDI VCP" },
  "2341:0043": { kind: "arduino", name: "Arduino Uno R3", fqbn: "arduino:avr:uno" },
  "2341:0001": { kind: "arduino", name: "Arduino Uno", fqbn: "arduino:avr:uno" },
  "2a03:0043": { kind: "arduino", name: "Arduino Uno (arduino.org)", fqbn: "arduino:avr:uno" },
  "2341:0010": { kind: "arduino", name: "Arduino Mega 2560", fqbn: "arduino:avr:mega" },
  "2341:0042": { kind: "arduino", name: "Arduino Mega 2560 R3", fqbn: "arduino:avr:mega" },
  "2341:8036": { kind: "arduino", name: "Arduino Leonardo", fqbn: "arduino:avr:leonardo" },
  "2341:8037": { kind: "arduino", name: "Arduino Micro", fqbn: "arduino:avr:micro" },
  "2341:0069": { kind: "arduino", name: "Arduino Uno R4 Minima", fqbn: "arduino:renesas_uno:minima" },
  "2341:1002": { kind: "arduino", name: "Arduino Uno R4 WiFi", fqbn: "arduino:renesas_uno:unor4wifi" },
};
const VENDORS = { "303a": "Espressif", "2341": "Arduino", "2a03": "Arduino", "2e8a": "Raspberry Pi (RP2040 / RP2350)", "239a": "Adafruit", "1b4f": "SparkFun", "16c0": "PJRC Teensy / V-USB", "10c4": "Silicon Labs", "1a86": "WCH", "0403": "FTDI", "067b": "Prolific" };
/** the ESP32 families an FQBN is picked from once the chip is known */
const ESP_FQBN = { "ESP32": "esp32:esp32:esp32", "ESP32-S2": "esp32:esp32:esp32s2", "ESP32-S3": "esp32:esp32:esp32s3", "ESP32-C3": "esp32:esp32:esp32c3", "ESP32-C6": "esp32:esp32:esp32c6", "ESP32-H2": "esp32:esp32:esp32h2", "ESP32-P4": "esp32:esp32:esp32p4", "ESP32-C2": "esp32:esp32:esp32c2", "ESP32-C5": "esp32:esp32:esp32c5", "ESP8266": "esp8266:esp8266:generic" };

/** what a port's VID:PID (and maker) suggests -> {kind, name, note, chips?, fqbn?, driver?} */
function guess(vid, pid, maker) {
  const v = hex4(vid), p = hex4(pid), k = KNOWN[v + ":" + p];
  if (k) return Object.assign({}, k);
  if (v === "303a") return { kind: "esp32", name: "Espressif native USB", note: "an ESP32-S2 / -S3 running its own USB (TinyUSB) - hold BOOT and tap RESET if an upload cannot connect" };
  if (v === "2341" || v === "2a03") return { kind: "arduino", name: "an Arduino board", note: "arduino-cli can name it once installed" };
  if (VENDORS[v]) return { kind: v === "067b" ? "bridge" : "board", name: VENDORS[v] + (v === "067b" ? " PL2303 USB-serial" : " board"), note: "" };
  if (!v) return { kind: "unknown", name: /bluetooth|bth/i.test(maker || "") ? "a Bluetooth serial port" : "not a USB device (a built-in / Bluetooth / virtual port)", note: "" };
  return { kind: "unknown", name: (maker ? maker + " " : "") + "USB device " + v + ":" + p, note: "" };
}

/** ESP32-D0WD-V3 / ESP32-PICO-D4 -> ESP32; ESP32-S3 (QFN56) -> ESP32-S3 */
function familyOf(chip) { const c = String(chip || "").toUpperCase(), m = /^ESP32-(S2|S3|C2|C3|C5|C6|C61|H2|P4)\b/.exec(c); return m ? "ESP32-" + m[1] : /^ESP32/.test(c) ? "ESP32" : /^ESP8266/.test(c) ? "ESP8266" : c || null; }
/** parse esptool's flash_id / chip_id output (v4 "Chip is ESP32-S3 (QFN56) (revision v0.2)" or v5 "Chip type: ESP32-S3 (QFN56) (revision v0.2)") */
function parseEsptool(text) {
  const t = String(text || ""), one = (re) => { const m = re.exec(t); return m ? m[1].trim() : null; };
  const chipFull = one(/Chip (?:is|type:)\s*([^\r\n]+)/i);
  const chip = chipFull ? chipFull.replace(/\s*\(.*$/, "").trim() : one(/Detecting chip type\.*\s*([A-Z0-9-]+)/i);
  if (!chip) return null;
  const flash = one(/Detected flash size:\s*([^\r\n]+)/i);
  return { chip, chipFull: chipFull || chip, revision: one(/revision\s*(v?[\d.]+)/i), features: (one(/Features:\s*([^\r\n]+)/i) || "").split(/,\s*/).filter(Boolean), crystal: one(/Crystal (?:is|frequency:)\s*([^\r\n]+)/i), mac: one(/MAC:\s*([0-9a-f]{2}(?::[0-9a-f]{2}){5,7})/i), flash, psram: one(/(Embedded PSRAM[^,\r\n]*)/i), usbMode: one(/USB mode:\s*([^\r\n]+)/i), family: familyOf(chip), fqbn: ESP_FQBN[familyOf(chip)] || null };
}
/** arduino-cli board list --format json (0.x = an array, 1.x = {detected_ports}) -> [{address, boards: [{name, fqbn}], vid, pid}] */
function parseCliList(json) {
  let j = json; if (typeof j === "string") { try { j = JSON.parse(j); } catch (e) { return []; } }
  const items = Array.isArray(j) ? j : (j && (j.detected_ports || j.ports)) || [];
  return items.map((it) => {
    const p = it.port || it, pr = p.properties || {};
    return { address: p.address || p.label || "", boards: (it.matching_boards || it.boards || []).map((b) => ({ name: b.name, fqbn: b.fqbn })), vid: hex4(pr.vid), pid: hex4(pr.pid), protocol: p.protocol_label || p.protocol || "" };
  }).filter((x) => x.address);
}

/* ---------------- the tools ---------------- */
function arduino15() {
  if (IS_WIN) return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "Arduino15");
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Arduino15");
  return path.join(os.homedir(), ".arduino15");
}
function onPath(name) {
  const exts = IS_WIN ? [".exe", ".cmd", ".bat", ""] : [""];
  for (const d of String(process.env.PATH || "").split(path.delimiter)) for (const e of exts) { if (!d) continue; const f = path.join(d, name + e); try { if (fs.statSync(f).isFile()) return f; } catch (er) { /* next */ } }
  return null;
}
const exe = (n) => n + (IS_WIN ? ".exe" : "");
const venvPy = (dir) => path.join(dir, IS_WIN ? "Scripts" : "bin", IS_WIN ? "python.exe" : "python");
function esptoolDir() { return core.resolvePath(path.join("venvs", "esptool")); }
function tools() {
  const cfg = (core.getConfig && core.getConfig().boards) || {};
  const cliLocal = core.resolvePath(path.join("tools", "arduino-cli", exe("arduino-cli")));
  const arduinoCli = (cfg.arduino_cli && fs.existsSync(cfg.arduino_cli) && cfg.arduino_cli) || (fs.existsSync(cliLocal) && cliLocal) || onPath("arduino-cli");
  let esptool = null;
  const vpy = venvPy(esptoolDir());
  if (fs.existsSync(vpy)) esptool = { cmd: vpy, pre: ["-m", "esptool"], from: "venvs/esptool" };
  else {
    const p = onPath("esptool") || onPath("esptool.py");
    if (p) esptool = { cmd: p, pre: [], from: "PATH" };
    else {   // the Arduino IDE / arduino-cli ESP32 core's own copy
      const base = path.join(arduino15(), "packages", "esp32", "tools", "esptool_py");
      try { for (const v of fs.readdirSync(base).sort().reverse()) { const f = path.join(base, v, exe("esptool")); if (fs.existsSync(f)) { esptool = { cmd: f, pre: [], from: "the ESP32 core (" + v + ")" }; break; } } } catch (e) { /* none */ }
    }
  }
  let serial = true; try { require.resolve("serialport"); } catch (e) { serial = false; }
  return { serial, arduinoCli: arduinoCli || null, esptool };
}

/* ---------------- running things ---------------- */
function run(cmd, args, timeoutMs) {
  return new Promise((resolve) => {
    let out = "", err = "", done = false;
    let p; try { p = spawn(cmd, args, { windowsHide: true }); } catch (e) { resolve({ code: -1, out: "", err: e.message }); return; }
    const fin = (code) => { if (done) return; done = true; clearTimeout(t); resolve({ code, out, err }); };
    const t = setTimeout(() => { try { p.kill(); } catch (e) { /* gone */ } fin(-2); }, timeoutMs || 20000);
    p.stdout.on("data", (d) => { out += d; }); p.stderr.on("data", (d) => { err += d; });
    p.on("error", (e) => { err += e.message; fin(-1); }); p.on("close", fin);
  });
}
let serialLib; function serial() { if (serialLib === undefined) { try { serialLib = require("serialport"); } catch (e) { serialLib = null; } } return serialLib; }
function setSerialLib(x) { serialLib = x; }   // tests

/* 3.262.0: the board picked for now (lib/boardProfiles.js - the Freenove ESP32-S3 WROOM Lite) - which of its ports this is */
const PROF = require("./boardProfiles");
function profileOf(vid, pid) { return PROF.matchPort(PROF.current(core.getConfig && core.getConfig()), vid, pid); }

/** every serial port and what is on it */
async function list() {
  const T = tools(), lib = serial();
  let ports = [];
  if (lib) { try { ports = await lib.SerialPort.list(); } catch (e) { ports = []; } }
  let cli = [];
  if (T.arduinoCli) { const r = await run(T.arduinoCli, ["board", "list", "--format", "json"], 15000); if (r.code === 0) cli = parseCliList(r.out); }
  const byAddr = new Map(cli.map((c) => [c.address, c]));
  const out = ports.map((p) => {
    const vid = hex4(p.vendorId), pid = hex4(p.productId), c = byAddr.get(p.path); byAddr.delete(p.path);
    return { path: p.path, vid, pid, maker: p.manufacturer || "", serialNumber: p.serialNumber || "", guess: guess(vid, pid, p.manufacturer), boards: c ? c.boards : [], profile: profileOf(vid, pid) };
  });
  for (const c of byAddr.values()) out.push({ path: c.address, vid: c.vid, pid: c.pid, maker: "", serialNumber: "", guess: guess(c.vid, c.pid, ""), boards: c.boards, profile: profileOf(c.vid, c.pid) });   // a port only arduino-cli saw
  const rank = { esp32: 0, arduino: 1, bridge: 2, board: 3, unknown: 9 };
  out.sort((a, b) => (rank[a.guess.kind] - rank[b.guess.kind]) || String(a.path).localeCompare(String(b.path), undefined, { numeric: true }));
  return { ports: out, tools: { serial: T.serial && !!lib, arduinoCli: !!T.arduinoCli, esptool: T.esptool ? T.esptool.from : null } };
}

/** ask the chip on `port` what it is (esptool) - an ESP chip answers; anything else is said in words */
async function identify(port) {
  if (!port) throw Object.assign(new Error("pick a port first"), { status: 400 });
  const T = tools();
  if (!T.esptool) throw Object.assign(new Error("esptool is not installed - press ⬇ esptool (a few MB, once) to ask the chip what it is"), { status: 501 });
  const go = (sub) => run(T.esptool.cmd, T.esptool.pre.concat(["--port", port, "--baud", "115200", sub]), 30000);
  let r = await go("flash_id");
  if (r.code !== 0 && /invalid choice|unrecognized|No such command/i.test(r.err + r.out)) r = await go("flash-id");   // esptool 5 spells it with a dash
  const text = r.out + "\n" + r.err, info = parseEsptool(text);
  if (info) {   // 3.262.0: does the chip fit the board picked for now (ESP32-S3, 8 MB flash, 8 MB PSRAM)?
    const r2 = Object.assign({ ok: true, port }, info), pid = PROF.current(core.getConfig && core.getConfig());
    if (pid) { const f = PROF.fits(pid, r2), P = PROF.byId(pid); r2.profile = { id: pid, short: P.short, fits: f.fits, why: f.why }; }
    return r2;
  }
  const busy = /busy|access is denied|permission denied|could not open port|resource busy/i.test(text);
  const noSync = /Failed to connect|No serial data received|Wrong boot mode|timed out waiting/i.test(text);
  return { ok: false, port, why: busy ? "the port is in use (close the Arduino IDE's Serial Monitor, the laser link or another program using it)" : noSync ? "no ESP chip answered - an Arduino (AVR) board, or an ESP32 that needs BOOT held while you press ⚡ Identify" : "esptool could not read it", tail: text.trim().split(/\r?\n/).filter(Boolean).slice(-4).join(" | ") };
}

/* ---------------- ⬇ esptool (venvs/esptool) ---------------- */
let installing = null;
function status() { const T = tools(); return { esptool: T.esptool ? T.esptool.from : null, arduinoCli: !!T.arduinoCli, install: installing ? { state: installing.state, log: installing.log.slice(-40), error: installing.error } : null }; }
function installEsptool(o) {
  if (installing && installing.state === "running") return status();
  const dir = esptoolDir(), log = []; installing = { state: "running", log, error: null };
  const sys = (o && o.python) || ((core.getConfig().paths || {}).python) || (IS_WIN ? "python" : "python3");
  const step = async (cmd, args) => { const r = await run(cmd, args, 600000); log.push(...(r.out + r.err).split(/\r?\n/).filter(Boolean).slice(-6)); if (r.code !== 0) throw new Error(`${path.basename(cmd)} ${args.slice(0, 3).join(" ")} failed (${r.code})`); };
  (async () => {
    try {
      fs.mkdirSync(path.dirname(dir), { recursive: true });
      log.push(`[esptool] the venv at ${dir}`);
      if (!fs.existsSync(venvPy(dir))) await step(sys, ["-m", "venv", dir]);
      log.push("[esptool] pip install esptool");
      await step(venvPy(dir), ["-m", "pip", "install", "--upgrade", "esptool", "--progress-bar", "off"]);
      installing.state = "done"; log.push("[esptool] ready");
    } catch (e) { installing.state = "error"; installing.error = String(e.message || e); log.push("[esptool] failed: " + installing.error + " - is Python 3 installed? (Settings ▸ paths ▸ python)"); }
  })();
  return status();
}

module.exports = { list, identify, tools, arduino15, status, installEsptool, guess, parseEsptool, familyOf, parseCliList, KNOWN, ESP_FQBN, setSerialLib, hex4 };
