#!/usr/bin/env node
/* bitGen Studio 3.256.0 - 🔌 the boards on the USB ports (lib/boards.js, routes/boards.js, ext/codedock/cdboards.js): the VID:PID
 * table, esptool's answers (v4 + v5 wording, families, board ids), arduino-cli's list (0.x + 1.x), list() over a faked serialport,
 * identify without esptool, the card, the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../lib/boards.js"), C = require("../ext/codedock/cdboards.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
(async () => {
  check("VID:PID: Espressif's own USB = an ESP32 (S3 / C3 / C6 / H2), CP210x / CH340 / CH9102 / FTDI = a USB-serial bridge, Arduino ids name the board + its FQBN",
    B.guess("303A", "1001").kind === "esp32" && B.guess("303a", "1001").chips.includes("ESP32-S3") && ["10c4:ea60", "1a86:7523", "1a86:55d4", "0403:6001"].every((k) => B.guess(...k.split(":")).kind === "bridge")
    && B.guess("2341", "0043").fqbn === "arduino:avr:uno" && B.guess("0x2341", "0x0042").name === "Arduino Mega 2560 R3" && B.guess("10c4", "ea60").driver === "CP210x");
  check("…other Espressif ids = its native USB, an unknown Arduino id = an Arduino, Raspberry Pi = a board, no id = not a USB device",
    B.guess("303a", "0002").kind === "esp32" && B.guess("2341", "9999").kind === "arduino" && B.guess("2e8a", "000a").kind === "board" && B.guess("", "", "").kind === "unknown" && /Bluetooth/.test(B.guess("", "", "Bluetooth link").name));
  const v5 = "Connected to ESP32-S3 on COM5:\nChip type:          ESP32-S3 (QFN56) (revision v0.2)\nFeatures:           Wi-Fi, BT 5 (LE), Dual Core + LP Core, 240MHz, Embedded PSRAM 8MB (AP_3v3)\nCrystal frequency:  40MHz\nUSB mode:           USB-Serial/JTAG\nMAC:                f4:12:fa:00:11:22\n\nDetected flash size: 16MB\n";
  const v4 = "Detecting chip type... ESP32\nChip is ESP32-D0WD-V3 (revision v3.1)\nFeatures: WiFi, BT, Dual Core, 240MHz\nCrystal is 40MHz\nMAC: 24:6f:28:aa:bb:cc\nDetected flash size: 4MB\n";
  const a = B.parseEsptool(v5), b = B.parseEsptool(v4);
  check("esptool 5: ESP32-S3, its revision, features, 8MB PSRAM, crystal, USB mode, MAC, 16MB flash, board id esp32:esp32:esp32s3",
    a.chip === "ESP32-S3" && a.revision === "v0.2" && a.features.length === 5 && /8MB/.test(a.psram) && a.crystal === "40MHz" && a.usbMode === "USB-Serial/JTAG" && a.mac === "f4:12:fa:00:11:22" && a.flash === "16MB" && a.fqbn === "esp32:esp32:esp32s3", a);
  check("esptool 4: ESP32-D0WD-V3 = the ESP32 family (esp32:esp32:esp32), 4MB; a failed connect = nothing; ESP8266 -> esp8266:esp8266:generic",
    b.chip === "ESP32-D0WD-V3" && b.family === "ESP32" && b.fqbn === "esp32:esp32:esp32" && b.flash === "4MB" && B.parseEsptool("A fatal error occurred: Failed to connect to Espressif device") === null && B.ESP_FQBN[B.familyOf("ESP8266EX")] === "esp8266:esp8266:generic", b);
  const one = { address: "COM3", label: "COM3", protocol: "serial", protocol_label: "Serial Port (USB)", properties: { pid: "0x0043", vid: "0x2341" } };
  const l1 = B.parseCliList({ detected_ports: [{ matching_boards: [{ name: "Arduino Uno", fqbn: "arduino:avr:uno" }], port: one }] }), l0 = B.parseCliList(JSON.stringify([{ port: one, boards: [{ name: "Arduino Uno", fqbn: "arduino:avr:uno" }] }]));
  check("arduino-cli board list: 1.x ({detected_ports}) and 0.x (an array) both read - COM3, Arduino Uno, arduino:avr:uno, 2341:0043",
    [l1, l0].every((l) => l.length === 1 && l[0].address === "COM3" && l[0].boards[0].fqbn === "arduino:avr:uno" && l[0].vid === "2341" && l[0].pid === "0043"), { l1, l0 });
  B.setSerialLib({ SerialPort: { list: async () => [{ path: "COM1" }, { path: "COM7", vendorId: "1A86", productId: "7523", manufacturer: "wch.cn" }, { path: "COM5", vendorId: "303A", productId: "1001", manufacturer: "Microsoft", serialNumber: "F4:12" }] } });
  const L = await B.list();
  check("list(): every port with its guess, ESP32 first, the bridge next, the plain COM port last; the tools reported",
    L.ports.map((p) => p.path).join() === "COM5,COM7,COM1" && L.ports[0].guess.kind === "esp32" && L.ports[1].guess.kind === "bridge" && L.ports[1].maker === "wch.cn" && L.ports[0].serialNumber === "F4:12" && typeof L.tools.arduinoCli === "boolean", L);
  let err = null; if (!B.tools().esptool) { try { await B.identify("COM5"); } catch (e) { err = e; } }
  check("identify without esptool: refused in words (⬇ esptool), status 501; no port = 400", B.tools().esptool ? true : !!err && err.status === 501 && /esptool/.test(err.message));
  let e2 = null; try { await B.identify(""); } catch (e) { e2 = e; } check("…no port = 400", !!e2 && e2.status === 400);
  const card = C.cardHtml(L.ports[0], { ok: true, chip: "ESP32-S3", chipFull: "ESP32-S3 (QFN56)", flash: "16MB", psram: "Embedded PSRAM 8MB", features: ["Wi-Fi"], mac: "f4:12:fa:00:11:22", fqbn: "esp32:esp32:esp32s3" }, { port: "COM5" }, true);
  check("the card: the port, NEW, ✓ in use, ⚡ Identify, the chip's answer (flash, PSRAM, MAC, board id); a bridge says its driver",
    /COM5/.test(card) && /NEW/.test(card) && /✓ in use/.test(card) && /⚡ Identify/.test(card) && /ESP32-S3 \(QFN56\)/.test(card) && /16MB/.test(card) && /PSRAM 8MB/.test(card) && /esp32:esp32:esp32s3/.test(card)
    && /CH340 driver/.test(C.cardHtml(L.ports[1], null, null, false)) && !/⚡ Identify/.test(C.cardHtml(L.ports[2], null, null, false)));
  const RI = read("routes", "index.js"), RB = read("routes", "boards.js"), SV = read("misc", "server.js"), EX = JSON.parse(read("ext", "codedock", "ext.json")), DH = read("ext", "codedock", "dock.html");
  check("wiring: routes/boards.js mounted from routes/index.js (not server.js) with GET /api/boards, POST identify / install-esptool; the Code docker loads cdboards.js after codedock.js, has 🔌 + the panel",
    /require\("\.\/boards"\)\.mount\(app\)/.test(RI) && !/boards/.test(SV) && /app\.get\("\/api\/boards"/.test(RB) && /\/api\/boards\/identify/.test(RB) && /\/api\/boards\/install-esptool/.test(RB)
    && EX.scripts.indexOf("cdboards.js") === EX.scripts.indexOf("codedock.js") + 1 && /id="cdBoardsBtn"/.test(DH) && /id="cdBoards"/.test(DH) && /id="cdBoardChip"/.test(DH));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
