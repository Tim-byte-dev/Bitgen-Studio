#!/usr/bin/env node
/* bitGen Studio 3.494.0 - ▶ SIMULATE a 🧩 node graph (ext/codedock/cdnodesim.js, pure). Tim (21 Dec): "a simulate button" - agreed: the
 * GRAPH runs with the same rules as the C++ it makes: one thread, ⏸ Wait blocks, ⏱ timers by millis(), polling sees the state when it
 * looks (a short press during a Wait is MISSED), an interrupt sets a flag at once (30 ms debounce), C++ types (whole numbers stay whole,
 * decimals print 2 places, true prints 1), 💾 flash survives a power cycle, a loop that never lets go is caught. */
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const S = require(path.join(ROOT, "ext", "codedock", "cdnodesim.js"));
const P = require(path.join(ROOT, "lib", "boardProfiles.js")).byId("freenove-s3-lite");
const L = (a, ap, b, bp) => ({ from: { node: a, port: ap }, to: { node: b, port: bp } });
const G = (nodes, links) => ({ version: 1, board: "freenove-s3-lite", nodes: [{ id: "b", type: "board", x: 900, y: 0, props: {} }, ...nodes], links });
const lines = (sim) => sim.out.serial.map((x) => x.text);
const at = (sim) => sim.out.serial.map((x) => x.t + ":" + x.text);

(async () => {
  try {
    // ▶ On start: repeat 3 × (wait 100, toggle the LED)
    const blink = G([{ id: "s", type: "start", x: 0, y: 0 }, { id: "r", type: "repeat", x: 100, y: 0, props: { n: 3 } }, { id: "w", type: "wait", x: 200, y: 0, props: { ms: 100 } },
      { id: "o", type: "onoff", x: 300, y: 0, props: { on: "toggle" } }, { id: "led", type: "led", x: 1000, y: 0, props: { name: "lamp" } }],
      [L("s", "then", "r", "in"), L("r", "each", "w", "in"), L("w", "then", "o", "in"), L("led", "dev", "o", "dev"), L("b", "G2", "led", "pin")]);
    const b1 = S.create(blink, P), seen = [];
    for (const t of [50, 150, 250, 350, 1000]) { b1.run(t - b1.now); seen.push(b1.out.led.on ? 1 : 0); }
    check("▶ repeat 3 × (⏸ 100 ms, ⏻ toggle): the LED off, on at 100 ms, off at 200, on at 300, and stays on", seen.join("") === "01011", seen);
    check("…the order wires that ran are reported (to light them on the board)", b1.take().length >= 3);
    // ⏱ every 250 ms: count + print
    const timer = G([{ id: "t", type: "timer", x: 0, y: 0, props: { ms: 250 } }, { id: "v", type: "var", x: 0, y: 100, props: { name: "n" } }, { id: "st", type: "set", x: 100, y: 0, props: { mode: "add", value: 1 } }, { id: "p", type: "print", x: 200, y: 0 }],
      [L("t", "then", "st", "in"), L("v", "ref", "st", "var"), L("st", "then", "p", "in"), L("v", "value", "p", "value")]);
    const t1 = S.create(timer, P).run(1010);
    check("⏱ every 250 ms adds 1 and prints it: 1 2 3 4 at 250, 500, 750, 1000 ms", at(t1).join() === "250:1,500:2,750:3,1000:4", at(t1));
    // ⚡ polling: each press once, a held button once
    const poll = G([{ id: "c", type: "change", x: 0, y: 0, props: { edge: "pressed", how: "polling" } }, { id: "btn", type: "button", x: 1000, y: 0, props: { name: "go" } }, { id: "p", type: "print", x: 100, y: 0, props: { value: "press" } }],
      [L("btn", "dev", "c", "dev"), L("b", "G4", "btn", "pin"), L("c", "then", "p", "in")]);
    const p1 = S.create(poll, P);
    p1.run(10); p1.set("btn", "pressed", true); p1.run(500); p1.set("btn", "pressed", false); p1.run(20); p1.set("btn", "pressed", true); p1.run(20); p1.set("btn", "pressed", false); p1.run(20);
    check("⚡ When pressed (polling): two presses = two runs; holding it down 0.5 s is still one", lines(p1).join() === "press,press", lines(p1));
    // the lesson: during a 1 s Wait, a 100 ms press - polling misses it, an interrupt catches it (run when loop() gets there)
    const busy = (how) => G([{ id: "lp", type: "loop", x: 0, y: 0 }, { id: "w", type: "wait", x: 100, y: 0, props: { ms: 1000 } }, { id: "tk", type: "print", x: 200, y: 0, props: { value: "tick" } },
      { id: "c", type: "change", x: 0, y: 100, props: { edge: "pressed", how } }, { id: "btn", type: "button", x: 1000, y: 0, props: { name: "go" } }, { id: "p", type: "print", x: 100, y: 100, props: { value: "irq" } }],
      [L("lp", "then", "w", "in"), L("w", "then", "tk", "in"), L("btn", "dev", "c", "dev"), L("b", "G4", "btn", "pin"), L("c", "then", "p", "in")]);
    const pp = S.create(busy("polling"), P); pp.run(100); pp.set("btn", "pressed", true); pp.run(100); pp.set("btn", "pressed", false); pp.run(1000);
    const ii = S.create(busy("interrupt"), P); ii.run(100); ii.set("btn", "pressed", true); ii.run(100); ii.set("btn", "pressed", false); ii.run(1000);
    check("a 100 ms press during a 1 s ⏸ Wait: POLLING misses it; an INTERRUPT catches it and runs it when loop() gets there (after the tick, at 1 s) - as on the chip",
      at(pp).join() === "1000:tick" && at(ii).slice(0, 2).join() === "1000:tick,1000:irq", { polling: at(pp), interrupt: at(ii) });
    const db = S.create(busy("interrupt"), P); db.run(5); for (let k = 0; k < 4; k++) { db.set("btn", "pressed", true); db.run(1); db.set("btn", "pressed", false); db.run(1); } db.run(2100);
    check("…a bouncing contact (4 presses in 8 ms): the interrupt's 30 ms debounce runs it once", lines(db).filter((x) => x === "irq").length === 1, at(db));
    // C++ types
    const types = G([{ id: "s", type: "start", x: 0, y: 0 }, { id: "vd", type: "var", x: 0, y: 100, props: { name: "d", type: "decimal", init: "1.5" } }, { id: "vw", type: "var", x: 0, y: 200, props: { name: "w", type: "whole number", init: "0" } },
      { id: "vb", type: "var", x: 0, y: 300, props: { name: "f", type: "true / false", init: "true" } }, { id: "p1", type: "print", x: 100, y: 0 }, { id: "aw", type: "set", x: 200, y: 0, props: { mode: "add", value: 2.7 } },
      { id: "p2", type: "print", x: 300, y: 0 }, { id: "dv", type: "math", x: 300, y: 100, props: { op: "÷", b: 2 } }, { id: "n7", type: "number", x: 200, y: 100, props: { value: 7 } }, { id: "p3", type: "print", x: 400, y: 0 }, { id: "p4", type: "print", x: 500, y: 0 },
      { id: "j", type: "join", x: 500, y: 100, props: { a: "w=" } }, { id: "p5", type: "print", x: 600, y: 0 }],
      [L("s", "then", "p1", "in"), L("vd", "value", "p1", "value"), L("p1", "then", "aw", "in"), L("vw", "ref", "aw", "var"), L("aw", "then", "p2", "in"), L("vw", "value", "p2", "value"),
        L("p2", "then", "p3", "in"), L("n7", "out", "dv", "a"), L("dv", "out", "p3", "value"), L("p3", "then", "p4", "in"), L("vb", "value", "p4", "value"), L("p4", "then", "p5", "in"), L("vw", "value", "j", "b"), L("j", "out", "p5", "value")]);
    const ty = S.create(types, P).run(5);
    check("C++ types: a decimal prints 1.50; a whole number + 2.7 stays whole (2); 7 ÷ 2 = 3.50; true prints 1; join gives w=2", lines(ty).join("|") === "1.50|2|3.50|1|w=2", lines(ty));
    // 💾 flash through a power cycle
    const fl = G([{ id: "s", type: "start", x: 0, y: 0 }, { id: "ld", type: "load", x: 0, y: 100, props: { key: "boots", def: 0 } }, { id: "m", type: "math", x: 100, y: 100, props: { op: "+", b: 1 } },
      { id: "sv", type: "save", x: 100, y: 0, props: { key: "boots" } }, { id: "p", type: "print", x: 200, y: 0 }],
      [L("s", "then", "sv", "in"), L("ld", "out", "m", "a"), L("m", "out", "sv", "value"), L("sv", "then", "p", "in"), L("ld", "out", "p", "value")]);
    let f1 = S.create(fl, P).run(5); const first = lines(f1)[0]; f1 = f1.power().run(5); const second = lines(f1)[0]; f1 = f1.power().run(5);
    check("💾 a boot counter in flash: 1, then 2, then 3 after each ⏻ power cycle (the flash kept, the rest starts again)", first === "1.00" && second === "2.00" && lines(f1)[0] === "3.00" && f1.flash.boots === 3, { first, second, third: lines(f1), flash: f1.flash });
    // the pot, map, a relay switched from the button's value, the screen touched
    const hwg = G([{ id: "lp", type: "loop", x: 0, y: 0 }, { id: "pot", type: "pot", x: 1000, y: 0, props: { name: "k" } }, { id: "mp", type: "map", x: 100, y: 100 }, { id: "c", type: "compare", x: 200, y: 100, props: { op: ">", b: 50 } },
      { id: "o", type: "onoff", x: 100, y: 0 }, { id: "rel", type: "relay", x: 1000, y: 100, props: { name: "fan" } },
      { id: "lcd", type: "lcd", x: 1000, y: 300, props: { name: "tft" } }, { id: "tc", type: "change", x: 0, y: 300, props: { edge: "pressed" } }, { id: "fill", type: "scrFill", x: 100, y: 300, props: { colour: "blue" } }, { id: "wr", type: "scrText", x: 200, y: 300, props: { x: 5, y: 5 } }],
      [L("b", "G1", "pot", "pin"), L("pot", "value", "mp", "value"), L("mp", "out", "c", "a"), L("lp", "then", "o", "in"), L("rel", "dev", "o", "dev"), L("c", "out", "o", "on"), L("b", "G5", "rel", "pin"),
        L("lcd", "dev", "tc", "dev"), L("tc", "then", "fill", "in"), L("lcd", "dev", "fill", "dev"), L("fill", "then", "wr", "in"), L("lcd", "dev", "wr", "dev"), L("lcd", "tx", "wr", "text"), L("b", "spi", "lcd", "bus")]);
    const h1 = S.create(hwg, P); h1.set("pot", "value", 1000); h1.run(5); const offAt1000 = h1.out.rel.on; h1.set("pot", "value", 4095); h1.run(5);
    h1.set("lcd", "touch", { x: 123, y: 40 }); h1.run(5); h1.set("lcd", "touch", null); h1.run(5);
    const sc = h1.out.screens.lcd;
    check("the pot at 1000 maps to 24 -> the fan relay off; at 4095 -> 100 -> on (its 'on?' wired from a compare)", offAt1000 === false && h1.out.rel.on === true);
    check("touch the screen at x 123: ⚡ When touched fills it blue and writes 123 at (5, 5); the screen is 320 × 240 (landscape)", sc.w === 320 && sc.h === 240 && sc.ops[0].fill === "blue" && sc.ops[1].text === "123" && sc.ops[1].x === 5, sc);
    // the real chip would be stuck
    const stuck = G([{ id: "s", type: "start", x: 0, y: 0 }, { id: "r", type: "repeat", x: 100, y: 0, props: { n: 1e9 } }, { id: "v", type: "var", x: 0, y: 100, props: { name: "x" } }, { id: "st", type: "set", x: 200, y: 0, props: { mode: "add" } }],
      [L("s", "then", "r", "in"), L("r", "each", "st", "in"), L("v", "ref", "st", "var")]);
    const k1 = S.create(stuck, P).run(50);
    const wh = G([{ id: "s", type: "start", x: 0, y: 0 }, { id: "w", type: "while", x: 100, y: 0 }, { id: "t", type: "truth", x: 0, y: 100 }], [L("s", "then", "w", "in"), L("t", "out", "w", "cond")]);
    const w1 = S.create(wh, P).run(6000);
    check("a Repeat of a billion with nothing waiting: caught as stuck (the page stays alive); a While true: a warning after 5 s",
      /never lets go/.test(k1.stuck) && /While has run for 5 s/.test(w1.warn || ""), { stuck: k1.stuck, warn: w1.warn });
    // the demo graph runs
    const d = S.create(require(path.join(__dirname, "fixtures", "nodes-demo.js")), P); d.run(400); d.set("btn", "pressed", true); d.run(60); d.set("btn", "pressed", false); d.set("pot", "value", 3000); d.run(300);
    check("the demo graph: ready printed, the LED toggled 3 ×, fire -> shots 1 saved + the kick ON, the knob past 2000 -> the board RGB green, the screen says shots: 1",
      lines(d)[0] === "ready" && d.out.led.on === true && d.vars.shots === 1 && d.flash.shots === 1 && d.out.fet.on === true && JSON.stringify(d.out.rgb) === "[0,40,0]" && d.out.screens.lcd.ops.some((o) => o.text === "shots: 1"), { serial: lines(d), vars: d.vars, rgb: d.out.rgb });
    // in the editor
    const fs = require("fs"), J = JSON.parse(fs.readFileSync(path.join(ROOT, "ext", "codedock", "ext.json"), "utf8")), UI = fs.readFileSync(path.join(ROOT, "ext", "codedock", "cdnodesui.js"), "utf8");
    check("the Code docker loads cdnodesim.js + cdnodesimui.js after the node editor; ▶ Simulate in its bar; the bench takes the side while it runs; a change restarts it",
      J.scripts.indexOf("cdnodesimui.js") === J.scripts.indexOf("cdnodesim.js") + 1 && J.scripts.indexOf("cdnodesim.js") > J.scripts.indexOf("cdnodesui.js") && /data-act="sim"/.test(UI) && /H3NodeSimUi\.on\(\)\) \{ root\.H3NodeSimUi\.bench\(\)/.test(UI) && /H3NodeSimUi\.graphChanged\(\)/.test(UI));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
