#!/usr/bin/env node
/* bitGen Studio 3.269.0 - 📡 UPLOAD OVER WI-FI (lib/arduinoOta.js, routes/arduino.js, ext/codedock/cdarduino.js): the ESP32 core's espota
 * found (the newest core; .exe on Windows, .py elsewhere), its arguments, the password from the sketch (secrets.h's OTA_PASS), the
 * address checked, a failure said in words (the password / not on the network / the firewall); a whole 📡 job through STAND-INs (an
 * arduino-cli that "compiles" and an espota that "sends" - the real ones need the ESP32 core and a board on the Wi-Fi): the progress,
 * the password sent, a wrong one / no answer explained; not an ESP32 / a bad address / no core refused; the wiring. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const core = require("../lib/core.js"), A = require("../lib/arduino.js"), O = require("../lib/arduinoOta.js"), C = require("../ext/codedock/cdarduino.js"), PR = require("../lib/boardProfiles.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fakeLs = { [path.join("/a", "packages", "esp32", "hardware", "esp32")]: ["3.0.7", "3.10.1", "3.9.0", "notes"], [path.join("/a", "packages", "esp32", "hardware", "esp32", "3.10.1", "tools")]: ["espota.exe", "espota.py", "esptool"], [path.join("/a", "packages", "esp32", "hardware", "esp32", "3.9.0", "tools")]: ["espota.py"] };
const ls = (d) => fakeLs[d] || [];
const w = O.espotaIn("/a", "win32", ls), l = O.espotaIn("/a", "linux", ls);
check("espota: the newest core (3.10.1 over 3.9.0 - numbers, not letters); espota.exe on Windows, python3 + espota.py elsewhere; no core = null",
  w.version === "3.10.1" && /espota\.exe$/.test(w.cmd) && !w.pre.length && l.cmd === "python3" && /3\.10\.1.*espota\.py$/.test(l.pre[0]) && O.espotaIn("/none", "win32", ls) === null && O.newer("3.10.1", "3.9.0") > 0);
check("otaArgs: -r (the progress), the board, port 3232, --auth=<the password, spaces and all, one argument>, -f the .bin; no password = no --auth",
  O.otaArgs({ host: "bitgen-synth.local", auth: "a b", bin: "/b/S.ino.bin" }).join("|") === "-r|-i|bitgen-synth.local|-p|3232|--auth=a b|-f|/b/S.ino.bin" && !O.otaArgs({ host: "1.2.3.4", bin: "x" }).some((x) => /auth/.test(x)));
check("otaPass: secrets.h's #define OTA_PASS, else ArduinoOTA.setPassword(\"…\") in the sketch, else none", O.otaPass([{ text: "void setup(){}" }, { text: '#define WIFI_SSID "x"\n#define OTA_PASS "k9 z"\n' }]) === "k9 z" && O.otaPass([{ text: 'ArduinoOTA.setPassword("p1");' }]) === "p1" && O.otaPass([{ text: "" }]) === "");
check("hostOk: an IP, a name (bitgen-synth.local, esp32-a1b2); not 192.168.1.300, -x, a space, a path", ["192.168.1.50", "bitgen-synth.local", "esp32-a1b2", "10.0.0.1"].every(O.hostOk) && !["192.168.1.300", "-x", "a b", "../x", "", "x/y"].some(O.hostOk));
check("otaHint: a wrong password; asked but never came back = the firewall; no answer at all = not on the network / no ArduinoOTA on it; nothing known = \"\"",
  /password is wrong/.test(O.otaHint("Authenticating...FAIL\nAuthentication Failed")) && /firewall/.test(O.otaHint("Sending invitation to 1.2.3.4\nWaiting for device...\nNo response from device")) && /did not answer on the network/.test(O.otaHint("Sending invitation to 1.2.3.4 \nNo Answer")) && O.otaHint("hello") === "");
check("the 🎹 sketch's own address and password: bitgen-synth.local (its ArduinoOTA.setHostname), OTA_PASS from its secrets.h", C.otaHostOf([{ text: PR.template("fns3-synthmidi").text }]) === "bitgen-synth.local" && O.otaPass(PR.template("fns3-synthmidi").extra) === "change-me" && C.otaHostOf([{ text: "x" }]) === "");
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "ota3269-")), cfg = core.getConfig(), was = cfg.boards, home = process.env.HOME, lad = process.env.LOCALAPPDATA;
  const fake = path.join(T, "fake-arduino-cli.js");
  fs.writeFileSync(fake, `#!/usr/bin/env node
const a = process.argv.slice(2), fs = require("fs"), path = require("path");
if (a[0] === "compile") { const bp = a[a.indexOf("--build-path") + 1], dir = a[a.length - 1]; fs.mkdirSync(bp, { recursive: true }); fs.writeFileSync(path.join(bp, path.basename(dir) + ".ino.bin"), "BIN");
  console.log(JSON.stringify({ success: true, compiler_out: "ok", compiler_err: "", builder_result: { executable_sections_size: [{ name: "text", size: 900000, max_size: 3145728 }] } })); process.exit(0); }
if (a[0] === "board" && a[1] === "list") { console.log(JSON.stringify({ detected_ports: [{ port: { address: "COM5", protocol: "serial", label: "COM5" } }, { port: { address: "192.168.1.77", protocol: "network", label: "bitgen-synth at 192.168.1.77", properties: { board: "esp32s3" } } }] })); process.exit(0); }
process.exit(2);
`); fs.chmodSync(fake, 0o755);
  const tools = path.join(T, "home", ".arduino15", "packages", "esp32", "hardware", "esp32", "3.1.0", "tools"); fs.mkdirSync(tools, { recursive: true });
  fs.writeFileSync(path.join(tools, "espota.py"), `import sys, json
a = sys.argv[1:]
open(${JSON.stringify(path.join(T, "espota-args.json"))}, "w").write(json.dumps(a))
host = a[a.index("-i") + 1]; auth = [x[7:] for x in a if x.startswith("--auth=")]
print("Sending invitation to " + host + " ")
if host == "10.0.0.9": print("No Answer"); sys.exit(1)
if auth and auth[0] != "k9 z": print("Authenticating...FAIL"); print("Authentication Failed"); sys.exit(1)
print("Waiting for device...")
for p in (0, 25, 50, 75, 100): sys.stdout.write("\\rUploading: [" + "=" * (p // 10) + "] " + str(p) + "% "); sys.stdout.flush()
print("\\nDone...")
`);
  process.env.HOME = path.join(T, "home"); process.env.LOCALAPPDATA = path.join(T, "home");
  cfg.boards = { sketch_dir: path.join(T, "sketches"), arduino_cli: fake };
  const wait = async () => { for (let i = 0; i < 100; i++) { const j = A.job(); if (j && j.state !== "running") return j; await sleep(100); } return A.job(); };
  try {
    A.create("Synth9", "fns3-synthmidi");
    A.write("Synth9", [{ name: "secrets.h", text: '#define WIFI_SSID "Home"\n#define WIFI_PASS "hunter22"\n#define OTA_PASS "k9 z"\n' }]);
    const F = "esp32:esp32:esp32s3:USBMode=default,CDCOnBoot=default";
    O.upload("Synth9", F, "bitgen-synth.local", "", "freenove-s3-lite"); const j1 = await wait(), r1 = j1.result || {};
    const args = JSON.parse(fs.readFileSync(path.join(T, "espota-args.json"), "utf8"));
    check("📡 a job end to end: compiled (its build folder), espota sent the .bin to bitgen-synth.local:3232 with the sketch's OTA_PASS (\"k9 z\" - one argument), the progress in 25 % steps, ✓",
      j1.state === "done" && r1.uploaded === true && r1.via === "wifi" && r1.port === "bitgen-synth.local" && args.join("|") === "-r|-i|bitgen-synth.local|-p|3232|--auth=k9 z|-f|" + path.join(A.buildPath("Synth9", F), "Synth9.ino.bin")
      && j1.lines.some((x) => /\[wifi\] 50%/.test(x)) && j1.lines.some((x) => /\[wifi\] 100%/.test(x)) && j1.lines.some((x) => /uploaded over Wi-Fi/.test(x)) && j1.kind === "📡 Upload Synth9", { st: j1.state, r1, args, lines: j1.lines.slice(-8) });
    O.upload("Synth9", F, "192.168.1.77", "wrong", null); const r2 = (await wait()).result || {};
    O.upload("Synth9", F, "10.0.0.9", "", null); const r3 = (await wait()).result || {};
    check("…a password typed wins (wrong = 'the password is wrong'); a board that never answers = 'did not answer on the network'", r2.uploaded === false && r2.stage === "upload" && /password is wrong/.test(r2.hint) && r3.uploaded === false && /did not answer on the network/.test(r3.hint), { r2, r3 });
    const errs = [["Synth9", "arduino:avr:uno", "1.2.3.4"], ["Synth9", F, "bad host!"], ["Nope", F, "1.2.3.4"]].map((x) => { try { O.upload(x[0], x[1], x[2], ""); return "ok"; } catch (e) { return e.status || e.message; } });
    check("refused before anything runs: not an ESP32 (400), a bad address (400), no such sketch (404)", errs.join() === "400,400,404", errs);
    const np = await O.netPorts();
    check("netPorts: only the network boards arduino-cli found (not COM5)", np.ports.length === 1 && np.ports[0].address === "192.168.1.77" && /bitgen-synth/.test(np.ports[0].label), np);
    fs.rmSync(path.join(T, "home", ".arduino15"), { recursive: true, force: true });
    let e4 = null; try { O.upload("Synth9", F, "1.2.3.4", ""); } catch (e) { e4 = e; }
    check("no ESP32 core (no espota) = said, with what to do", e4 && e4.status === 400 && /espota was not found - ⬇ the ESP32 core/.test(e4.message), e4 && e4.message);
  } finally { cfg.boards = was; process.env.HOME = home; if (lad == null) delete process.env.LOCALAPPDATA; else process.env.LOCALAPPDATA = lad; fs.rmSync(T, { recursive: true, force: true }); }
  const R = read("routes", "arduino.js"), J = read("ext", "codedock", "cdarduino.js");
  check("routes: GET /api/arduino/netports, POST /api/arduino/upload-ota (lib/arduinoOta.js; never server.js)", /app\.get\("\/api\/arduino\/netports", wrap\(\(\) => OTA\(\)\.netPorts\(\)\)\)/.test(R) && /app\.post\("\/api\/arduino\/upload-ota", json, wrap\(\(b\) => OTA\(\)\.upload\(/.test(R) && !/upload-ota/.test(read("misc", "server.js")));
  check("cdarduino.js: 📡 beside ⬆ Upload, the line (address + 🔎 Find + password + 📡 Upload over Wi-Fi), the address remembered, the busy pill says 'over Wi-Fi'",
    /id="cdaOtaBtn"/.test(J) && /id="cdaOtaHost" list="cdaOtaList"/.test(J) && /id="cdaOtaFind"/.test(J) && /id="cdaOtaPass" type="password"/.test(J) && /id="cdaOtaGo"/.test(J) && /OKEY = "h3\.codedock\.otahost"/.test(J) && C.jobWords("/api/arduino/upload-ota", { name: "S" }) === "Uploading S over Wi-Fi");
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
