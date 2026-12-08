#!/usr/bin/env node
/* bitGen Studio 3.262.0 - the IDE tailored to the Freenove ESP32-S3 WROOM Lite (lib/boardProfiles.js + lib/boards.js / lib/arduino.js /
 * routes/boards.js): the board's FQBN for each USB port (the maker's own Tools menu as boards.txt option ids), which port a VID:PID is,
 * an identify answer that fits / does not fit, the pin check (PSRAM / USB / Serial pins, not on the board, strapping, comments
 * skipped), the board's own sketches (listed, created, none of them tripping the pin check), 🔌 list() marking the board's ports,
 * ✓ Verify with the pin check through a STAND-IN arduino-cli, config boards.profile "" = no board; the wiring. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const core = require("../lib/core.js"), PR = require("../lib/boardProfiles.js"), B = require("../lib/boards.js"), A = require("../lib/arduino.js"), C = require("../ext/codedock/cdarduino.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const ID = "freenove-s3-lite", U = PR.fqbnFor(ID, "uart"), N = PR.fqbnFor(ID, "native");
  check("the UART port's FQBN = the maker's Tools menu: ESP32S3 Dev Module, 240 MHz, QIO, 8 MB flash, 8M partitions, OPI PSRAM, 921600, Hardware CDC, USB CDC On Boot off",
    U === "esp32:esp32:esp32s3:CPUFreq=240,FlashMode=qio,FlashSize=8M,PartitionScheme=default_8MB,PSRAM=opi,UploadMode=default,UploadSpeed=921600,USBMode=hwcdc,CDCOnBoot=default", U);
  check("…the native USB port's: the same with USB CDC On Boot on (Serial through the chip's own USB)", N === U.replace("CDCOnBoot=default", "CDCOnBoot=cdc"), N);
  check("…every option is a real boards.txt id (the ✓ Verify id check passes it)", /^[a-z0-9_-]+:[a-z0-9_-]+:[a-z0-9_-]+(:[\w=,.-]+)?$/i.test(U));
  check("which port: 1A86:55D3 (CH343) = uart, 303a:1001 = native, a CP2102 = none", PR.portKindOf(ID, "1A86", "55D3") === "uart" && PR.portKindOf(ID, "303a", "1001") === "native" && PR.portKindOf(ID, "10c4", "ea60") === null);
  const m = PR.matchPort(ID, "1a86", "55d3");
  check("matchPort: the board's name, the port in words, its FQBN, where Serial goes", m.name === "Freenove ESP32-S3 WROOM Lite" && m.label === "UART port (CH343)" && m.fqbn === U && /GPIO43 \/ 44/.test(m.serial));
  const good = { ok: true, chip: "ESP32-S3", family: "ESP32-S3", flash: "8MB", psram: "Embedded PSRAM 8MB (AP_3v3)" };
  const f1 = PR.fits(ID, good), f2 = PR.fits(ID, { ok: true, chip: "ESP32-D0WD-V3", family: "ESP32", flash: "4MB" }), f3 = PR.fits(ID, { ok: true, family: "ESP32-S3", chip: "ESP32-S3", flash: "8MB", features: ["WiFi", "BLE", "Embedded PSRAM 8MB (AP_3v3)"] });
  check("an identify answer: ESP32-S3 + 8 MB + 8 MB PSRAM fits (from psram or the features); an ESP32 with 4 MB does not - said in words",
    f1.fits === true && f3.fits === true && f2.fits === false && /ESP32, not ESP32-S3/.test(f2.why) && /4MB, not 8 MB/.test(f2.why) && /PSRAM/.test(f2.why), [f1, f2, f3]);
  const P = PR.pinCheck([{ name: "a.ino", text: "#define LED_PIN 36\nconst int relayPin = 19; // relay\nvoid setup(){ pinMode(2, OUTPUT); digitalWrite(43, HIGH); analogRead(30); pinMode(0, INPUT); pinMode(60, OUTPUT); }\n// pinMode(35, OUTPUT);\nint count = 37;\n" }], ID);
  const at = (g) => P.find((x) => x.pin === g);
  check("the pin check: 36 = the OPI PSRAM, 19 = USB D- (Espressif's datasheet), 43 = Serial TX (warnings, with their line / column); 30 not on the board; 60 no such GPIO; 0 = a strapping note",
    at(36) && at(36).kind === "warning" && /PSRAM/.test(at(36).msg) && at(36).line === 1 && at(19) && /USB D-/.test(at(19).msg) && at(19).line === 2 && at(43) && /Serial TX/.test(at(43).msg)
    && at(30) && /not on the/.test(at(30).msg) && at(60) && /no GPIO 60/.test(at(60).msg) && at(0) && at(0).kind === "note" && P.every((x) => x.own && x.file === "a.ino"), P);
  check("…the blue LED pin 2 is fine; a commented-out pinMode(35) and a plain number (count = 37) are not pins", !at(2) && !P.some((x) => x.pin === 35 || x.pin === 37), P.map((x) => x.pin));
  const ts = Object.keys(PR.byId(ID).templates);
  const tp = ts.map((id) => PR.pinCheck([{ name: "x.ino", text: PR.template(id).text }], ID).filter((x) => x.kind === "warning"));
  check("the board's own sketches (Blink GPIO2, RGB GPIO48, BOOT button, Board check) - no pin warnings in any; Blink uses GPIO2 not LED_BUILTIN (= the RGB LED here)",
    ts.slice(0, 4).join() === "fns3-blink,fns3-rgb,fns3-boot,fns3-check" && tp.every((x) => !x.length) && /LED_PIN = 2/.test(PR.template("fns3-blink").text) && !/digitalWrite\(LED_BUILTIN/.test(PR.template("fns3-blink").text)
    && /rgbLedWrite\(RGB_PIN/.test(PR.template("fns3-rgb").text) && /neopixelWrite/.test(PR.template("fns3-rgb").text) && /getPsramSize/.test(PR.template("fns3-check").text), tp);
  const fp = PR.forPage();
  check("forPage: the profile with both ports' FQBNs worked out on the server, its pins, its sketches", fp[0].id === ID && fp[0].ports.uart.fqbn === U && fp[0].ports.native.fqbn === N && fp[0].pins.taken[35] && fp[0].templates.length >= 4 && fp[0].defaultPort === "uart");
  check("the board picked for now: the Freenove S3 Lite unless config boards.profile is \"\" (none) or another known id", PR.current({}) === ID && PR.current({ boards: { profile: "" } }) === null && PR.current({ boards: { profile: "nope" } }) === ID);
  // the page's pure helpers
  const pH = C.pinsHtml(fp[0], [2, 36]);
  check("📌 pinsHtml: on-board LEDs / BOOT, the PSRAM pins marked bad, the sketch's own pins marked, the free pins (no 35-37 / 19-20 / 43-44 / 2 / 48 / 0 among them)",
    /blue LED/.test(pH) && /WS2812 RGB LED/.test(pH) && /class="pn bad mine" data-g="36"/.test(pH) && /class="pn  mine" data-g="2"/.test(pH)
    && (() => { const free = pH.split("<td>free</td>")[1]; return free && ![35, 36, 37, 19, 20, 43, 44, 2, 48, 0].some((g) => free.includes(`data-g="${g}"`)) && free.includes('data-g="4"') && free.includes('data-g="47"'); })(), pH.slice(0, 300));
  const t1 = C.targetOf("prof:" + ID + ":native", fp, "x"), t2 = C.targetOf("other", fp, " esp32:esp32:esp32 ");
  check("targetOf: a board port pick = its FQBN + the profile; 'another board' = the typed id", t1.fqbn === N && t1.profile === ID && t1.port === "native" && t2.fqbn === "esp32:esp32:esp32" && t2.profile === null);
  check("usedPins: literals and *pin* / *led* constants, comments skipped", C.usedPins("const int LED_PIN = 2;\npinMode(48, OUTPUT); // pinMode(36,1)\n#define RELAY 5\nint count = 9;\n").sort((a, b) => a - b).join() === "2,5,48");
  // 🔌 list(): the board's ports marked (a fake serialport)
  B.setSerialLib({ SerialPort: { list: async () => [{ path: "COM7", vendorId: "1A86", productId: "55D3", manufacturer: "wch.cn" }, { path: "COM9", vendorId: "303A", productId: "1001", manufacturer: "Microsoft" }, { path: "COM3", vendorId: "10C4", productId: "EA60" }] } });
  const cfg = core.getConfig(), was = cfg.boards;
  try {
    cfg.boards = { arduino_cli: "/nonexistent" };
    const L = await B.list(), by = (p) => L.ports.find((x) => x.path === p);
    check("🔌 list: COM7 (CH343) = the S3 Lite's UART port, COM9 (303a:1001) = its native USB port - each with its FQBN; COM3 (CP2102) = no profile",
      by("COM7").profile && by("COM7").profile.port === "uart" && by("COM7").profile.fqbn === U && by("COM9").profile.port === "native" && by("COM9").profile.fqbn === N && by("COM3").profile === null, L.ports.map((p) => [p.path, p.profile && p.profile.port]));
    cfg.boards = { arduino_cli: "/nonexistent", profile: "" };
    const L2 = await B.list();
    check("…config boards.profile \"\" = no board picked: no port marked", L2.ports.every((p) => p.profile === null));
  } finally { cfg.boards = was; B.setSerialLib(undefined); }
  // sketches + ✓ Verify with the pin check through a stand-in arduino-cli
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "bp3262-")), fake = path.join(T, "fake-arduino-cli.js");
  fs.writeFileSync(fake, `#!/usr/bin/env node
const a = process.argv.slice(2);
if (a[0] === "version") { console.log("arduino-cli  Version: 1.5.1"); process.exit(0); }
if (a[0] === "compile") { require("fs").writeFileSync(${JSON.stringify(path.join(T, "fqbn.txt"))}, a[a.indexOf("--fqbn") + 1]); console.log(JSON.stringify({ success: true, compiler_out: "", compiler_err: "", builder_result: { executable_sections_size: [{ name: "text", size: 300000, max_size: 3145728 }, { name: "data", size: 20000, max_size: 327680 }] } })); process.exit(0); }
process.exit(2);
`); fs.chmodSync(fake, 0o755);
  try {
    cfg.boards = { sketch_dir: path.join(T, "sketches"), arduino_cli: fake };
    const tl = A.list().templates;
    check("＋ New's templates: the 4 general ones, then the S3 Lite's 4 (each says its board)", tl.slice(0, 4).map((t) => t.id).join() === "blank,blink,serial,wifiscan" && tl.slice(4, 8).map((t) => t.id).join() === "fns3-blink,fns3-rgb,fns3-boot,fns3-check" && tl.slice(4).every((t) => t.board === "Freenove S3 Lite"), tl);
    const s = A.create("BoardCheck", "fns3-check");
    check("…＋ New from Board check: its text written", /Board check - Freenove ESP32-S3 WROOM Lite/.test(s.files[0].text));
    A.write("BoardCheck", [{ name: "BoardCheck.ino", text: "const int LED_PIN = 2;\nvoid setup(){ pinMode(LED_PIN, OUTPUT); pinMode(36, OUTPUT); }\nvoid loop(){}\n" }, { name: "pins.h", text: "#define RELAY_PIN 19\n" }]);
    const wait = async () => { for (let i = 0; i < 100; i++) { const j = A.job(); if (j && j.state !== "running") return j; await sleep(50); } return A.job(); };
    A.compile("BoardCheck", U, ID); let j = await wait();
    const pins = j.result.problems.filter((x) => x.pin != null);
    check("✓ Verify for the S3 Lite (UART port): the full FQBN handed to arduino-cli; it compiles; the pin check finds GPIO36 (PSRAM, line 2 of the .ino) and GPIO19 (USB, pins.h line 1); pinCheck named",
      fs.readFileSync(path.join(T, "fqbn.txt"), "utf8") === U && j.result.ok === true && j.result.pinCheck === "Freenove S3 Lite" && pins.length === 2
      && pins.some((x) => x.file === "BoardCheck.ino" && x.line === 2 && x.pin === 36) && pins.some((x) => x.file === "pins.h" && x.line === 1 && x.pin === 19) && j.lines.some((l) => /GPIO 36 is wired to the OPI PSRAM/.test(l)), j.result);
    A.compile("BoardCheck", "esp32:esp32:esp32s3"); j = await wait();
    check("…for another board (no profile): no pin check", j.result.ok && j.result.pinCheck === null && !j.result.problems.some((x) => x.pin != null));
  } finally { cfg.boards = was; fs.rmSync(T, { recursive: true, force: true }); }
  const RB = read("routes", "boards.js"), RA = read("routes", "arduino.js"), SV = read("misc", "server.js"), DH = read("ext", "codedock", "dock.html");
  check("wiring: GET /api/boards/profiles in routes/boards.js; compile passes the profile; nothing in server.js; the panel's CSS",
    /\/api\/boards\/profiles/.test(RB) && /b\.profile/.test(RA) && !/boardProfiles/.test(SV) && /\.cdapins/.test(DH) && /\.cdbprof/.test(DH));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
