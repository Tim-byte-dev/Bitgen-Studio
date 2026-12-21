#!/usr/bin/env node
/* bitGen Studio 3.495.0 - 🔢 BUS EXPANDERS in 🧩 Nodes (ext/codedock/cdnodes.js). Tim (21 Dec): "for the esp32 … standard gpio are not very
 * many pins and outputs, when we use interupt registers, we can just show 1 line into board and 1 line to the registers board" - an
 * MCP23017 / PCF8574 on the I²C bus trace (its address on it), 74HC595s on one ⇶ shift-register trace (chained), their own pads for the
 * hardware, their INT wire to a board pad for a button set to "interrupt". Register-level code (Wire only, no libraries). */
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const N = require(path.join(ROOT, "ext", "codedock", "cdnodes.js")), W = require(path.join(ROOT, "ext", "codedock", "cdwiring.js")), S = require(path.join(ROOT, "ext", "codedock", "cdnodesim.js"));
const P = require(path.join(ROOT, "lib", "boardProfiles.js")).byId("freenove-s3-lite");
const X = require(path.join(__dirname, "fixtures", "nodes-expanders.js"));
const L = (a, ap, b, bp) => ({ from: { node: a, port: ap }, to: { node: b, port: bp } });
const G = (nodes, links) => ({ version: 1, board: "freenove-s3-lite", nodes: [{ id: "b", type: "board", x: 600, y: 0, props: {} }, ...nodes], links });
const msgs = (g) => N.check(g, P).map((c) => c.level + ": " + c.msg);
try {
  const T = N.TYPES;
  check("three expanders in the library (Expanders): MCP23017 16 pads (GPA0-7, GPB0-7) + INT, PCF8574 8 pads + INT, 74HC595 8 OUTPUT pads + 'next 595 →'; the board has a ⇶ 595 bus",
    T.mcp23017.outs.length === 16 && T.mcp23017.outs[8].label === "GPB0" && T.mcp23017.ins.some((p) => p.id === "int") && T.pcf8574.outs.length === 8 && T.hc595.outputsOnly && T.hc595.outs.some((p) => p.id === "next" && p.kind === "sr") && N.CATS.includes("Expanders") && N.portsOf({ type: "board" }, P).outs.some((p) => p.id === "sr" && p.kind === "sr"));
  check("the expanders graph: nothing to fix", msgs(X).length === 0, msgs(X));
  // the checks
  const two = G([{ id: "a", type: "mcp23017", x: 900, y: 0, props: { name: "a", addr: "0x20" } }, { id: "c", type: "pcf8574", x: 900, y: 400, props: { name: "c", addr: "0x20" } }], [L("b", "i2c", "a", "bus"), L("b", "i2c", "c", "bus")]);
  check("two expanders at 0x20 on one bus: an error that says to set another address", msgs(two).some((m) => /^error: c and a are both at 0x20/.test(m)), msgs(two));
  const bad = G([{ id: "s", type: "hc595", x: 900, y: 0, props: { name: "s" } }, { id: "k", type: "button", x: 1200, y: 0, props: { name: "k" } }, { id: "m", type: "mcp23017", x: 900, y: 300, props: { name: "m" } }, { id: "pt", type: "pot", x: 1200, y: 300, props: { name: "pt" } },
    { id: "bt", type: "button", x: 1200, y: 500, props: { name: "bt" } }, { id: "ch", type: "change", x: 0, y: 0, props: { how: "interrupt" } }, { id: "ld", type: "led", x: 1200, y: 600, props: { name: "ld" } }, { id: "lv", type: "level", x: 0, y: 300 }],
    [L("b", "sr", "s", "bus"), L("s", "P0", "k", "pin"), L("b", "i2c", "m", "bus"), L("m", "P0", "pt", "pin"), L("m", "P1", "bt", "pin"), L("bt", "dev", "ch", "dev"), L("m", "P2", "ld", "pin"), L("ld", "dev", "lv", "dev")]);
  const bm = msgs(bad);
  check("a button on a 74HC595 (outputs only), a pot on an expander (no ADC), an interrupt button on an expander whose INT is not wired: errors; PWM on an expander's LED: a warning",
    bm.some((m) => /^error: k: a 74HC595 only drives OUTPUTS/.test(m)) && bm.some((m) => /^error: pt: a potentiometer needs an ADC pad/.test(m)) && bm.some((m) => /^error: ⚡ bt is on m: wire its INT/.test(m)) && bm.some((m) => /^warn: 🔆 ld is on m .* no PWM/.test(m)), bm);
  const clash = G([{ id: "s", type: "hc595", x: 900, y: 0, props: { name: "s" } }, { id: "l", type: "led", x: 1200, y: 0, props: { name: "l" } }], [L("b", "sr", "s", "bus"), L("b", "G16", "l", "pin")]);
  check("GPIO16 is the 595 DATA pin when the ⇶ bus is used - an LED there too: an error", msgs(clash).some((m) => /^error: GPIO16 is the 595 DATA/.test(m)), msgs(clash));
  // the code
  const r = N.generate(X, P), c = r.code;
  check("the code: the three helper classes before the globals (no libraries - Wire only), the expanders by address, the 595 chain of 2 (16 outputs), pins as uint32_t constants (not mistaken for GPIOs)",
    c.indexOf("class BgMcp23017") < c.indexOf("BgMcp23017 io(0x21)") && /class BgPcf8574/.test(c) && /class BgShift595/.test(c) && /BgPcf8574 keys\(0x38\)/.test(c) && /BgShift595 shift595\(SR_DATA_PIN, SR_CLOCK_PIN, SR_LATCH_PIN, 2\);/.test(c) &&
    /const uint32_t LAMP_IO = 3;.*on io GPA3/.test(c) && /const uint32_t GO_IO = 8;.*GPB0/.test(c) && /const uint32_t FAN_IO = 9;.*out_b Q1/.test(c) && r.libraries.length === 0);
  const su = c.slice(c.indexOf("void setup()"));
  check("setup: Wire, then each expander begins, then its pins (the relay OFF before it is an output); the button's INT: watch() + attachInterrupt on GPIO21",
    su.indexOf("Wire.begin") < su.indexOf("io.begin()") && su.indexOf("io.begin()") < su.indexOf("io.mode(LAMP_IO, OUTPUT)") && su.indexOf("shift595.set(FAN_IO, HIGH)") < su.indexOf("shift595.mode(FAN_IO, OUTPUT)") && /io\.watch\(GO_IO\);\s*attachInterrupt\(digitalPinToInterrupt\(IO_INT_PIN\), isr_ch, FALLING\)/.test(su) && /const int IO_INT_PIN = 21;/.test(c));
  check("loop: the timer toggles the lamp through the MCP, the INT flag reads the button (which clears the INT), its edge toggles the fan on the second 595",
    /io\.set\(LAMP_IO, !io\.get\(LAMP_IO\)\);/.test(c) && /bool now_ch = \(io\.get\(GO_IO\) == LOW\);/.test(c) && /shift595\.set\(FAN_IO, !shift595\.get\(FAN_IO\)\);/.test(c));
  // the wiring
  const pr = W.parse(JSON.stringify(r.wiring)), wc = W.check(pr.w, P, [{ name: "X.ino", text: c }]), wj = JSON.stringify(r.wiring);
  check("⚡ the wiring: read with no errors and no warnings (the 595 bus pins are seen as used)", pr.errors.length === 0 && wc.length === 0, { e: pr.errors, w: wc.map((x) => x.msg) });
  check("…the addresses set by A0-A2 (0x21: A0 to 3V3; the PCF8574A 0x38: all to GND), the MCP's INTA to GPIO21, the 595s' clock / latch shared and the first's Q7S into the second's DS, the parts on the expanders' pins, an I²C pull-up note",
    /"from":"io\.A0","to":"board\.3V3"/.test(wj) && /"from":"io\.A1","to":"board\.GND"/.test(wj) && /"from":"keys\.A0","to":"board\.GND"/.test(wj) && /"from":"io\.INTA","to":"board\.GPIO21"/.test(wj) && /"from":"out_b\.SHCP","to":"board\.GPIO17"/.test(wj) && /"from":"out_a\.Q7S","to":"out_b\.DS"/.test(wj) && /"from":"io\.GPA3","to":"lamp_r\.1"/.test(wj) && /"from":"out_b\.Q1","to":"fan\.IN"/.test(wj) && r.wiring.notes.some((x) => /pull-ups/.test(x)), r.wiring.wires.length);
  // ▶ simulated
  const sim = S.create(X, P); sim.run(1100); const lamp = sim.out.led.on; sim.set("btn", "pressed", true); sim.run(50); sim.set("btn", "pressed", false); sim.run(50);
  check("▶ Simulate runs it: the PCF's LED on from the start, the lamp toggled at 500 and 1000 ms, the button's interrupt toggles the fan", sim.out.led2.on === true && lamp === false && sim.out.rel.on === true, sim.out);
} catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
