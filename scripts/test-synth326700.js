#!/usr/bin/env node
/* bitGen Studio 3.267.0 - the ESP32 / Arduino IDE step 5 (B5, Tim's Synthstation adapter): the Freenove S3 Lite's third use - its native
 * USB port as a USB HOST (USB Mode = USB-OTG TinyUSB, Serial on the CH343, uploads through the UART port); the 🎹 Synth -> Wi-Fi MIDI
 * sketch (USB host finding the MIDI-streaming interface + its bulk IN endpoint, USB-MIDI packets -> AppleMIDI, mDNS, OTA, the LED, its
 * secrets.h); ＋ New writes both files; portOk (the "for" / 🔌 port check). The sketch is NOT compiled here (no ESP32 core in the
 * sandbox) - these check what it is made of. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const core = require("../lib/core.js"), PR = require("../lib/boardProfiles.js"), A = require("../lib/arduino.js"), C = require("../ext/codedock/cdarduino.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const ID = "freenove-s3-lite", H = PR.fqbnFor(ID, "host"), U = PR.fqbnFor(ID, "uart");
check("the host use's FQBN: the board's settings with USB Mode = USB-OTG (TinyUSB) and USB CDC On Boot off (Serial on the CH343)",
  H === U.replace("USBMode=hwcdc", "USBMode=default") && /CDCOnBoot=default$/.test(H) && A.FQBN_RE.test(H), H);
const fp = PR.forPage()[0];
check("forPage: three uses - uart / native / host; host uploads via the UART port (the others via themselves)", Object.keys(fp.ports).join() === "uart,native,host" && fp.ports.host.uploadVia === "uart" && fp.ports.uart.uploadVia === "uart" && fp.ports.native.uploadVia === "native" && fp.ports.host.fqbn === H);
check("…a CH343 / Espressif port is never taken for the host use (it has no VID:PID)", PR.portKindOf(ID, "1a86", "55d3") === "uart" && PR.portKindOf(ID, "303a", "1001") === "native");
const T = PR.template("fns3-synthmidi"), src = T.text;
check("the 🎹 sketch: made for the host use, needs AppleMIDI + MIDI Library, comes with secrets.h (Wi-Fi + the OTA password)",
  T.port === "host" && T.libraries.join() === "AppleMIDI,MIDI Library" && T.extra[0].name === "secrets.h" && /WIFI_SSID/.test(T.extra[0].text) && /WIFI_PASS/.test(T.extra[0].text) && /OTA_PASS/.test(T.extra[0].text));
check("…USB host: installed, a client with new / gone events, the config descriptor walked for audio class 1 / MIDI streaming 3, the bulk IN endpoint claimed and read",
  /usb_host_install\(&hc\)/.test(src) && /USB_HOST_CLIENT_EVENT_NEW_DEV/.test(src) && /USB_HOST_CLIENT_EVENT_DEV_GONE/.test(src) && /p\[off \+ 5\] == 0x01 && p\[off \+ 6\] == 0x03/.test(src)
  && /\(p\[off \+ 2\] & 0x80\) && \(p\[off \+ 3\] & 0x03\) == 0x02/.test(src) && /usb_host_interface_claim/.test(src) && /usb_host_transfer_submit\(xfer\)/.test(src) && /usb_host_lib_handle_events/.test(src) && /usb_host_client_handle_events\(client, 0\)/.test(src));
check("…USB-MIDI packets -> Wi-Fi MIDI: channel messages (CIN 8-E) as MIDI.send, real-time as sendRealTime; an AppleMIDI session 'bitGen-Synth', mDNS apple-midi, ArduinoOTA with the password",
  /cin >= 0x8 && cin <= 0xE/.test(src) && /MIDI\.send\(\(midi::MidiType\)\(st & 0xF0\), k\[2\], k\[3\], \(st & 0x0F\) \+ 1\)/.test(src) && /sendRealTime/.test(src) && /APPLEMIDI_CREATE_INSTANCE\(WiFiUDP, MIDI, "bitGen-Synth", DEFAULT_CONTROL_PORT\)/.test(src)
  && /MDNS\.addService\("apple-midi", "udp"/.test(src) && /ArduinoOTA\.setPassword\(OTA_PASS\)/.test(src) && /#include "secrets\.h"/.test(src));
check("…the RGB LED says how it is (red no Wi-Fi, blue no keyboard, green on, white blink = notes); no pin the board needs is used", /RGB\(40, 0, 0\)/.test(src) && /RGB\(0, 0, 40\)/.test(src) && /RGB\(0, 40, 0\)/.test(src) && PR.pinCheck([{ name: "x.ino", text: src }], ID).filter((x) => x.kind === "warning").length === 0);
const strip = src.replace(/\/\/.*$/gm, "").replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'(?:[^'\\]|\\.)'/g, "''");
const bal = (o, c) => strip.split(o).length === strip.split(c).length;
check("…the braces / brackets / parentheses balance (a sanity check - the real compile is ✓ Verify on the PC)", bal("{", "}") && bal("(", ")") && bal("[", "]"));
const Tm = fs.mkdtempSync(path.join(os.tmpdir(), "syn3267-")), cfg = core.getConfig(), was = cfg.boards;
try {
  cfg.boards = { sketch_dir: Tm, arduino_cli: "/nonexistent" };
  const sk = A.create("SynthMidi", "fns3-synthmidi");
  const tl = A.list().templates.find((t) => t.id === "fns3-synthmidi");
  check("＋ New from it: SynthMidi.ino + secrets.h written; the list says its use (host) and its libraries", sk.files.map((f) => f.name).join() === "SynthMidi.ino,secrets.h" && /bitGen-Synth/.test(sk.files[0].text) && tl.port === "host" && tl.libraries.length === 2, sk.files.map((f) => f.name));
} finally { cfg.boards = was; fs.rmSync(Tm, { recursive: true, force: true }); }
const t = (p) => C.targetOf("prof:" + ID + ":" + p, [fp], ""), b = (k) => ({ profile: ID, portKind: k });
check("portOk: the host use uploads with the board on its UART port (not on its native port); uart = uart; native ≠ uart; another board / no profile = fine",
  C.portOk(t("host"), b("uart")) && !C.portOk(t("host"), b("native")) && C.portOk(t("uart"), b("uart")) && !C.portOk(t("native"), b("uart")) && C.portOk(C.targetOf("other", [fp], "esp32:esp32:esp32"), b("uart")) && C.portOk(t("host"), { port: "COM3" }));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
