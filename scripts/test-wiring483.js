#!/usr/bin/env node
/* 3.483.0 - Tim (21 Dec): "can we build on the code docker, make it more visual for programming, let llm write code according to what the
 * user requires. for example "write code for a wifi midi controller using esp32 s3 which will interface with an akai synthstaion 49" show
 * wiring" (picked: both views; wire <-> code links; a new project from a description). ext/codedock/cdwiring.js (the wiring: parse,
 * checks, code lines, the two pictures), lib/arduinoWiring.js (wiring.json), lib/arduinoAi.js (the ```wiring block, ✨ New project). */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const W = require(path.join(ROOT, "ext", "codedock", "cdwiring.js")), PR = require(path.join(ROOT, "lib", "boardProfiles.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const P = PR.forPage().find((x) => x.id === "freenove-s3-lite");
const SYNTH = `\`\`\`wiring
{"title": "Synthstation 49 -> Wi-Fi MIDI", "board": "freenove-s3-lite",
 // a comment and trailing commas are forgiven
 "parts": [{"id": "kbd", "type": "Keyboard", "label": "Akai Synthstation 49"}, {"id": "hub", "type": "powered hub"}, {"id": "bank", "type": "powerbank"},
   {"id": "b1", "type": "switch", "label": "Macro 1"}, {"id": "r1", "type": "resistor", "value": "220 Ω"}, {"id": "led1", "type": "led", "label": "MIDI LED"},
   {"id": "pot", "type": "potentiometer", "label": "Volume"},],
 "wires": [{"from": "board.USB_NATIVE", "to": "hub.UP", "label": "USB-C OTG cable"}, ["hub.D1", "kbd.USB"], ["bank.USB", "hub.PWR"], ["bank.USB2", "board.usb_uart"],
   ["board.GPIO4", "b1.1"], ["b1.2", "board.GND"], ["board.IO6", "r1.1"], ["r1.2", "led1.A"], ["led1.K", "board.g"],
   ["board.3.3V", "pot.VCC"], ["board.GPIO1", "pot.W"], ["pot.GND", "board.GND"],]}
\`\`\``;
const SKETCH = [{ name: "Synth.ino", text: "#include <WiFi.h>\nconst int MACRO1_PIN = 4;\n#define LED_PIN 6\nvoid setup() {\n  WiFi.begin(\"a\", \"b\");\n  pinMode(MACRO1_PIN, INPUT_PULLUP);\n  pinMode(LED_PIN, OUTPUT);\n}\nvoid loop() {\n  int v = analogRead(1);\n  digitalWrite(LED_PIN, v > 2000);\n}\n" }];
(async () => {
  try {
    // parse + norm
    const r = W.parse(SYNTH), w = r.w;
    check("parse: a ```wiring fence, // comments and trailing commas forgiven; types by their everyday names (Keyboard -> usb-device, powered hub, powerbank, switch, potentiometer)",
      !r.errors.length && w.parts.map((p) => p.type).join() === "usb-device,usb-hub,power-bank,button,resistor,led,pot" && w.wires.length === 12, { errors: r.errors, types: w && w.parts.map((p) => p.type) });
    check("board pin names made the board's own (IO6 -> GPIO6, 3.3V -> 3V3, g -> GND, usb_uart -> USB_UART)",
      w.wires[6].a.pin === "GPIO6" && w.wires[9].a.pin === "3V3" && w.wires[8].b.pin === "GND" && w.wires[3].b.pin === "USB_UART", w.wires.map((x) => x.a.pin + ">" + x.b.pin));
    check("the board profile carries the pin rows (Freenove's pinout: 3V3 RST 4…14 5V | 43 44 1 2 … 19 GND)", P.pins.layout.left.join() === "3V3,RST,4,5,6,7,15,16,17,18,8,3,46,9,10,11,12,13,14,5V" && P.pins.layout.right[0] === 43 && P.pins.layout.right[19] === "GND", P.pins.layout);
    // checks
    const c0 = W.check(w, P, SKETCH);
    check("the Synthstation wiring: no errors; the keyboard goes through a powered hub, so no 5 V warning; every wired pin is used by the sketch", !c0.some((c) => c.level === "error") && !c0.some((c) => /native USB port/.test(c.msg)) && !c0.some((c) => /never uses/.test(c.msg)), c0);
    const bad = W.parse({ board: "freenove-s3-lite", parts: [{ id: "led2", type: "led" }, { id: "kbd", type: "usb-device", label: "Synth" }, { id: "pot", type: "pot" }, { id: "x", type: "module", label: "GPS", pins: ["VCC", "TX", "GND"] }],
      wires: [["board.GPIO35", "led2.A"], ["led2.K", "board.GND"], ["board.USB_NATIVE", "kbd.USB"], ["board.GPIO19", "x.TX"], ["board.GPIO12", "pot.W"], ["board.GPIO43", "nope.1"], ["board.GPIO77", "x.VCC"]] }).w;
    const c1 = W.check(bad, P, SKETCH), has = (re, lv) => c1.some((c) => re.test(c.msg) && (!lv || c.level === lv));
    check("checks: a PSRAM pin (GPIO35) and a USB pin (GPIO19) = errors; an LED straight on a GPIO; a USB device straight on the native port (5 V); ADC2 with Wi-Fi; no such part; no such pin; a part with no GND",
      has(/GPIO35 is the OPI PSRAM/, "error") && has(/GPIO19 is the native USB port/, "error") && has(/LED straight on GPIO35/) && has(/Synth straight on the native USB port/) && has(/GPIO12 is on ADC2/) && has(/no part "nope"/, "error") && has(/no pin "GPIO77"/, "error") && has(/Potentiometer: its GND is not wired/), c1.map((c) => c.level + " " + c.msg));
    check("checks against the code: GPIO12 wired but never used; the sketch's pins 4 / 6 / 1 not wired", has(/GPIO12 is wired, but the sketch never uses pin 12/) && has(/the sketch uses pin 4 \(line 2, 6\)/) && has(/pin 6 \(line 3, 7, 11\)/), c1.filter((c) => /sketch/.test(c.msg)).map((c) => c.msg));
    // the code's lines
    const L = W.codeLines(SKETCH.concat([{ name: "x.h", text: "Wire.begin(8, 9);\nAdafruit_NeoPixel strip(30, 5, NEO_GRB);\nmyServo.attach(13);\n" }]));
    check("codeLines: by number and by a #define / const name (MACRO1_PIN -> 4, LED_PIN -> 6), Wire.begin's two pins, a servo's attach", L[4].map((x) => x.line).join() === "2,6" && L[6].map((x) => x.line).join() === "3,7,11" && L[1][0].line === 10 && L[8] && L[9] && L[13], L);
    // the pictures
    const sb = W.svg(w, P, { mode: "board" }), sd = W.svg(w, P, { mode: "block" });
    check("🔌 Board: the whole board (all 40 pins, both USB-C sockets), each wire with data-w and its GPIO, the parts by name", (sb.match(/class="wpin"/g) || []).length === 42 && /data-w="4" data-gpio="4"/.test(sb) && /Akai Synthstation 49/.test(sb) && /Macro 1/.test(sb) && /<svg/.test(sb), (sb.match(/class="wpin"/g) || []).length);
    check("▦ Diagram: only the pins in use (GPIO1 4 6, 3V3, GND on both sides, the 2 USB sockets) - named GPIOn", (sd.match(/class="wpin"/g) || []).length <= 9 && />GPIO4</.test(sd) && !/>GPIO7</.test(sd) && /wiring-block/.test(sd), (sd.match(/data-pin="[^"]+"/g) || []));
    const Lb = W.layout(w, P, "board");
    check("layout: the macro button, the resistor and its LED on the left (GPIO4 / 6 are left pins), the LED further out than its resistor, the knob on the right (GPIO1), the USB things under the board",
      Lb.side.b1 === -1 && Lb.side.r1 === -1 && Lb.side.led1 === -1 && Lb.box.led1.x < Lb.box.r1.x && Lb.side.pot === 1 && Lb.side.kbd === 0 && Lb.side.hub === 0 && Lb.box.kbd.y > Lb.BH && Lb.outer.has("r1.2"), Lb.side);
    check("lists: the parts (1 × Macro 1 …, the board + wires), the connections (from / to / what), the checks", /1 ×<\/b> Macro 1/.test(W.bomHtml(w)) && /USB cable/.test(W.tableHtml(w)) && /<tr data-w="0">/.test(W.tableHtml(w)) && /✓ No wiring problems/.test(W.checksHtml([])), W.bomHtml(w).slice(0, 200));
    const again = W.parse(W.toJson(w)).w;
    check("toJson: written and read back the same", again.parts.length === w.parts.length && again.wires.map((x) => x.a.pin + x.b.pin).join() === w.wires.map((x) => x.a.pin + x.b.pin).join());
    // lib/arduinoWiring.js
    const WR = require(path.join(ROOT, "lib", "arduinoWiring.js")), A = require(path.join(ROOT, "lib", "arduino.js"));
    check("blockOf: the ```wiring block of an answer (a ```json block with \"wires\" too)", /"title": "Synthstation/.test(WR.blockOf("WHY: x\n" + SYNTH)) && WR.blockOf("```json\n{\"wires\": []}\n```") === "{\"wires\": []}" && WR.blockOf("```cpp\nint x;\n```") === "");
    const NAME = "T483wire" + process.pid, dir = A.sketchPath(NAME);
    try {
      A.create(NAME, "blank");
      const none = WR.read(NAME), put = WR.write(NAME, WR.blockOf(SYNTH)), back = WR.read(NAME);
      check("wiring.json in the sketch's folder: none at first, written from the block, read back (tidy JSON); the sketch's files unchanged", none.wiring === null && put.saved && back.wiring.parts.length === 7 && fs.existsSync(path.join(dir, "wiring.json")) && A.read(NAME).files.map((f) => f.name).join() === NAME + ".ino", back);
      WR.write(NAME, null);
      check("…null = the file removed", !fs.existsSync(path.join(dir, "wiring.json")));
      let threw = ""; try { WR.write(NAME, "{nope"); } catch (e) { threw = e.message; }
      check("…unreadable JSON refused with the reason", /not readable JSON/.test(threw), threw);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    // lib/arduinoAi.js
    const AI = require(path.join(ROOT, "lib", "arduinoAi.js"));
    const sk = { name: "S", files: [{ name: "S.ino", text: "void setup(){}\nvoid loop(){}\n" }] };
    const mw = AI.prompt("write", sk, "Board: x", { ask: "blink", wiring: "{\"parts\":[]}" }), mf = AI.prompt("fix", sk, "Board: x", { problems: [] });
    check("✨ Write asks for the wiring (the part types and their pins, the board pins, the hub for a USB device) and sends the wiring there is; ✨ Fix does not",
      /```wiring/.test(mw[0].content) && /usb-device \(USB\)/.test(mw[0].content) && /powered USB hub/.test(mw[0].content) && /The wiring now:/.test(mw[1].content) && !/```wiring/.test(mf[0].content), mw[0].content.slice(-400));
    const pa = AI.parseAnswer("WHY: ok\nLIBRARIES: none\nFILE: S.ino\n```cpp\nvoid setup(){ pinMode(4, INPUT); }\nvoid loop(){}\n```\n" + SYNTH, "S.ino", sk.files);
    check("parseAnswer: the files and the wiring block", pa.files.length === 1 && /Synthstation/.test(pa.wiring), pa);
    check("nameFrom: the NAME: line made a free sketch name", AI.nameFrom("NAME: Wifi Midi!") === "Wifi_Midi" && AI.nameFrom("NAME: SynthBridge", (n) => n === "SynthBridge") === "SynthBridge_2" && AI.nameFrom("no name") === "NewProject");
    let seen = null;
    AI.setComplete(async (y) => { seen = y; return { ok: true, text: "NAME: SynthBridge\nWHY: a USB host bridge\nLIBRARIES: AppleMIDI\nFILE: SynthBridge.ino\n```cpp\n#include <WiFi.h>\nvoid setup(){ pinMode(4, INPUT_PULLUP); }\nvoid loop(){}\n```\nFILE: secrets.h\n```cpp\n#define WIFI_SSID \"your-network\"\n```\n" + SYNTH }; });
    try {
      AI.newProject({ ask: "a wifi midi controller using esp32 s3 which will interface with an akai synthstation 49", profile: "freenove-s3-lite" });
      for (let i = 0; i < 50 && A.job().state === "running"; i++) await new Promise((ok) => setTimeout(ok, 50));
      const j = A.job();
      check("✨ New project: the LLM told the board's facts + the wiring rules + the ask; the job's result = its name, both files, its wiring, its libraries - nothing written to disk",
        j.state === "done" && j.result.mode === "new" && j.result.name === "SynthBridge" && j.result.files.map((f) => f.name).join() === "SynthBridge.ino,secrets.h" && /Synthstation/.test(j.result.wiring) && j.result.libraries.join() === "AppleMIDI"
        && /Freenove ESP32-S3 WROOM Lite/.test(seen.messages[1].content) && /akai synthstation 49/.test(seen.messages[1].content) && /```wiring/.test(seen.messages[0].content) && !fs.existsSync(A.sketchPath("SynthBridge")), { state: j.state, error: j.error, result: j.result && { name: j.result.name, files: j.result.files.map((f) => f.name) } });
      let threw = ""; try { AI.newProject({ ask: " " }); } catch (e) { threw = e.message; }
      check("…an empty description refused", /say what the project should do/.test(threw), threw);
    } finally { AI.setComplete(null); }
    // the routes
    const routes = {}, app = { get: (p) => { routes["GET " + p] = 1; }, post: (p) => { routes["POST " + p] = 1; } };
    require(path.join(ROOT, "routes", "arduino.js")).mount(app);
    check("routes: GET / POST /api/arduino/wiring, POST /api/arduino/ai/new (routes/arduino.js - not server.js)", routes["GET /api/arduino/wiring"] && routes["POST /api/arduino/wiring"] && routes["POST /api/arduino/ai/new"]);
    const ext = JSON.parse(fs.readFileSync(path.join(ROOT, "ext", "codedock", "ext.json"), "utf8"));
    check("the Code docker loads cdwiring.js + cdwiringui.js", ext.scripts.includes("cdwiring.js") && ext.scripts.includes("cdwiringui.js"));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
