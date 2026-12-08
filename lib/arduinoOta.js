// bitGen Studio — lib/arduinoOta.js (3.269.0): 📡 UPLOAD OVER WI-FI - the ESP32 / Arduino IDE, step 5b (routes/arduino.js).
// Tim: "continue please" after 3.268 (claude/PROPOSAL-ESP32-IDE.md B5b): a board running ArduinoOTA (the 🎹 synth adapter does -
// "bitgen-synth" on the network, the password OTA_PASS in its secrets.h) is updated where it sits, no cable.
// The compile is ⬆ Upload's (lib/arduino.js build - the same build folder); the sending is the ESP32 core's OWN espota
// (packages/esp32/hardware/esp32/<version>/tools/espota.exe on Windows, espota.py elsewhere), run straight: arduino-cli's
// "--protocol network" upload refuses an address its mDNS discovery has not seen (arduino-cli issue #3062 - esp32s3), espota does not.
// espota asks the board to come and fetch the file from this PC - the PC's firewall must let espota take that connection.
//   espotaIn(base, platform, list?) -> {cmd, pre: [], file, version} | null (the newest core installed)
//   otaArgs({host, port, auth, bin}) (pure) · otaPass(files) (pure - OTA_PASS / a setPassword("…") in the sketch) · hostOk(h) (pure)
//   otaHint(text) (pure - why it failed, in words) · netPorts() (arduino-cli board list: the boards it found on the network)
//   upload(name, fqbn, host, password, profile) -> the job (its result {ok, stage, uploaded, uploadSecs, port, via: "wifi", hint})
"use strict";
const fs = require("fs");
const path = require("path");
const A = require("./arduino");

const OTA_PORT = 3232;   // the ESP32's ArduinoOTA port
const vparts = (v) => String(v).split(/[.-]/).map((x) => (/^\d+$/.test(x) ? +x : -1));
function newer(a, b) { const x = vparts(a), y = vparts(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; }
/** the core's espota: base = the Arduino15 folder; list(dir) for tests */
function espotaIn(base, platform, list) {
  const ls = list || ((d) => { try { return fs.readdirSync(d); } catch (e) { return []; } });
  const root = path.join(base, "packages", "esp32", "hardware", "esp32");
  const vers = ls(root).filter((v) => /^\d+\.\d+/.test(v)).sort((a, b) => newer(b, a));
  for (const v of vers) {
    const tools = path.join(root, v, "tools"), have = ls(tools);
    if ((platform || process.platform) === "win32" && have.includes("espota.exe")) return { cmd: path.join(tools, "espota.exe"), pre: [], file: path.join(tools, "espota.exe"), version: v };
    if (have.includes("espota.py")) return { cmd: (platform || process.platform) === "win32" ? "python" : "python3", pre: [path.join(tools, "espota.py")], file: path.join(tools, "espota.py"), version: v };
  }
  return null;
}
/** espota's arguments (pure): -r = the progress, -i the board, -p its OTA port, --auth the password (left out when none), -f the file */
function otaArgs(o) {
  const a = ["-r", "-i", String(o.host), "-p", String(o.port || OTA_PORT)];
  if (o.auth) a.push("--auth=" + o.auth);
  a.push("-f", String(o.bin));
  return a;
}
/** the board's OTA password as the sketch sets it (pure): #define OTA_PASS "…" (secrets.h), else ArduinoOTA.setPassword("…") */
function otaPass(files) {
  for (const f of files || []) { const m = /^\s*#define\s+OTA_PASS\s+"([^"\n]*)"/m.exec(String(f.text || "")); if (m) return m[1]; }
  for (const f of files || []) { const m = /ArduinoOTA\.setPassword\(\s*"([^"\n]*)"\s*\)/.exec(String(f.text || "")); if (m) return m[1]; }
  return "";
}
/** an IP (v4) or a host name like bitgen-synth.local (pure) */
function hostOk(h) {
  const s = String(h || "").trim();
  if (/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(s)) return s.split(".").every((n) => +n <= 255);
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,62})(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,62}))*$/.test(s) && s.length <= 253;
}
/** why a Wi-Fi upload failed, in words (pure) - "" when nothing known */
function otaHint(text) {
  const t = String(text || "");
  if (/Authenticat\w* Failed|Authentication Failed|AUTH ERROR|Auth Failed/i.test(t)) return "the board said the password is wrong - 📡's password must be the OTA_PASS the board was last uploaded with (secrets.h)";
  if (/Waiting for device/i.test(t) && /No response|timed out|timeout|No Answer/i.test(t)) return "the board was asked but did not connect back - let espota through this PC's firewall (Windows: allow it on private networks) and keep the PC and the board on the same Wi-Fi";
  if (/No response from (the )?(ESP|device)|Sending invitation.*Failed|No Answer|Host .* Not Found|getaddrinfo|Name or service not known|nodename nor servname/i.test(t)) return "the board did not answer on the network - is it on and on the same Wi-Fi (its LED not red)? Is the sketch on it one with ArduinoOTA (the first upload is over the cable)? Try its IP (🖥 prints it) instead of the name";
  if (/Error Uploading|Error response from device|Result: FAIL|OTA Error|Not Enough Space|exceeds/i.test(t)) return "the board took the start but the update failed - too big for its OTA partition, or the Wi-Fi dropped; try again closer to the router";
  return "";
}
/** the boards arduino-cli's network discovery found (mDNS) - [{address, label, boards}] */
async function netPorts() {
  const c = require("./boards").tools().arduinoCli; if (!c) return { cli: null, ports: [] };
  const r = await A.runCli(c, ["board", "list", "--format", "json", "--discovery-timeout", "3s"], null, 30000);
  let j = null; try { j = JSON.parse(r.out); } catch (e) { j = null; }
  const items = Array.isArray(j) ? j : (j && (j.detected_ports || j.ports)) || [];
  const ports = items.map((it) => it.port || it).filter((p) => /network/i.test(String(p.protocol || "")) && p.address).map((p) => ({ address: p.address, label: p.label || p.address, name: (p.properties && (p.properties.hostname || p.properties.board)) || "" }));
  return { cli: c, ports };
}
function upload(name, fqbn, host, password, profile) {
  const { c, p } = A.checkArgs(name, fqbn);
  if (!/^esp32:/.test(fqbn)) throw Object.assign(new Error("📡 Wi-Fi upload is for ESP32 boards (ArduinoOTA) - pick an ESP32 in \"for\""), { status: 400 });
  if (!hostOk(host)) throw Object.assign(new Error("📡 the board's address: an IP (192.168.1.50) or its name (bitgen-synth.local)"), { status: 400 });
  const tool = espotaIn(require("./boards").arduino15());
  if (!tool) throw Object.assign(new Error("📡 the ESP32 core's espota was not found - ⬇ the ESP32 core first (📝's top line)"), { status: 400 });
  const auth = password != null && password !== "" ? String(password) : otaPass(A.read(name).files);
  return A.startJob("📡 Upload " + name, async (log) => {
    const b = await A.build(c, p, name, fqbn, profile, log, "wifi");
    if (!b.ok) return Object.assign(b, { stage: "compile", uploaded: false, via: "wifi" });
    const bin = path.join(A.buildPath(name, fqbn), name + ".ino.bin");
    if (!fs.existsSync(bin)) return Object.assign(b, { ok: false, stage: "upload", uploaded: false, via: "wifi", port: host, hint: "the compile left no " + name + ".ino.bin" });
    log(`[wifi] 📡 to ${host} (espota from the ESP32 core ${tool.version}${auth ? ", with the password" : ", no password"})…`);
    const t0 = Date.now(); let rest = "", pct = -1;
    const SM = require("./serialMon");
    const feed = (chunk) => {
      const r = SM.splitLines(rest, String(chunk).replace(/\r/g, "\n")); rest = r.rest;
      for (const l of r.lines) { const x = A.progressOf(l); if (x == null) { if (l.trim()) log(l); } else if (pct < 0 || x >= pct + 10 || (x === 100 && pct < 100)) { pct = x; log(`[wifi] ${x}%`); } }
    };
    const u = await A.runCli(tool.cmd, tool.pre.concat(otaArgs({ host, auth, bin })), feed, 300000);
    if (rest.trim()) feed("\n");
    const ok = u.code === 0, secs = Math.round((Date.now() - t0) / 100) / 10;
    log(ok ? `[wifi] ✓ uploaded over Wi-Fi in ${secs} s - the board restarts with it` : `[wifi] ✗ the Wi-Fi upload failed (${u.code})`);
    return Object.assign(b, { ok, stage: ok ? "done" : "upload", uploaded: ok, uploadSecs: secs, port: host, via: "wifi", hint: ok ? "" : otaHint(u.out + "\n" + u.err) || A.uploadHint(u.out + "\n" + u.err) });
  });
}
module.exports = { OTA_PORT, espotaIn, otaArgs, otaPass, hostOk, otaHint, netPorts, upload, newer };
