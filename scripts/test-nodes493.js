#!/usr/bin/env node
/* bitGen Studio 3.493.0 - 🧩 NODES in the Code docker: the node library, the checks (power through converters too), the C++ and the ⚡ wiring
 * it writes (ext/codedock/cdnodes.js), the PCB router (ext/codedock/cdpcb.js) and nodes.json (lib/arduinoNodes.js). Tim (21 Dec): "a nodes
 * pack visual style option in codes similar to comfyui nodes … a node for esp32 boards, and hardware" + "wires could look like a pcb, with
 * vias" + "add the common hardware for now, accelerometer, lcd touch screen, relays, transistors, voltage regulators, buck converter, boost
 * converter". The generated C++ is also compiled by g++ against stand-in headers in test-nodes493-cc.js (it needs g++). */
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const N = require(path.join(ROOT, "ext", "codedock", "cdnodes.js")), R = require(path.join(ROOT, "ext", "codedock", "cdpcb.js")), W = require(path.join(ROOT, "ext", "codedock", "cdwiring.js"));
const P = require(path.join(ROOT, "lib", "boardProfiles.js")).byId("freenove-s3-lite");
const DEMO = require(path.join(__dirname, "fixtures", "nodes-demo.js"));
const L = (a, ap, b, bp) => ({ from: { node: a, port: ap }, to: { node: b, port: bp } });
const G = (nodes, links) => ({ version: 1, board: "freenove-s3-lite", nodes: [{ id: "b", type: "board", x: 600, y: 0, props: {} }, ...nodes], links });
const msgs = (g) => N.check(g, P).map((c) => c.level + ": " + c.msg);

(async () => {
  try {
    // the library
    const T = N.TYPES, want = ["accel", "lcd", "relay", "transistor", "ldo", "buck", "boost", "battery", "usb5", "led", "button", "pot", "load", "start", "loop", "timer", "change", "if", "repeat", "while", "var", "set", "save", "load"];
    check("the node library: Tim's hardware (accelerometer, touch screen, relay, transistor, regulator, buck, boost) + the logic (start, loop, timer, if, repeat, while, variables, flash)",
      want.every((k) => T[k]) && Object.values(T).every((t) => N.CATS.includes(t.cat) && t.title), want.filter((k) => !T[k]));
    const bp = N.portsOf({ type: "board" }, P);
    check("the board node: a pad for every header GPIO of the Freenove S3 Lite (36, on both sides), the I²C and SPI buses, 5V in, 3V3 out",
      bp.outs.filter((p) => p.kind === "pin").length === P.pins.headers.length && bp.outs.some((p) => p.id === "i2c" && p.kind === "i2c") && bp.outs.some((p) => p.id === "spi") && bp.ins.some((p) => p.id === "v5" && p.kind === "pwr") && bp.outs.some((p) => p.id === "v33") && bp.outs.filter((p) => p.side === "left").length > 10 && bp.outs.filter((p) => p.side === "right").length > 10, bp.outs.length);
    check("what may plug into what: order into order, a number into text / true-false, copper only into copper, power only into power",
      N.canLink("exec", "exec") && N.canLink("num", "text") && N.canLink("bool", "num") && !N.canLink("num", "exec") && !N.canLink("pin", "pwr") && !N.canLink("i2c", "spi") && !N.canLink("text", "num"));
    const st = N.starter(P);
    check("a new graph: the board, ▶ On start, ↺ Every loop - nothing to fix", st.nodes.map((n) => n.type).join() === "board,start,loop" && N.check(st, P).filter((c) => c.level !== "note").length === 0, N.check(st, P));

    // checks: power through the converters
    const pw = (src, conv, vout) => G([{ id: "s", type: src, x: 0, y: 0, props: src === "battery" ? { volts: 3.7 } : {} }, { id: "c", type: conv, x: 200, y: 0, props: { vout } }],
      [L("s", "out", "c", "in"), L("c", "out", "b", "v5")]);
    check("a ⬇ buck from a 3.7 V cell to 5 V: an error (a buck only steps down)", msgs(pw("battery", "buck", 5)).some((m) => /^error: .*buck steps DOWN/.test(m)), msgs(pw("battery", "buck", 5)));
    check("a ⬆ boost from a 3.7 V cell to 5 V: fine (and the board's 5V pad gets its 5 V)", !msgs(pw("battery", "boost", 5)).some((m) => /^error/.test(m)), msgs(pw("battery", "boost", 5)));
    const b74 = G([{ id: "s", type: "battery", x: 0, y: 0, props: { volts: 7.4 } }, { id: "c", type: "boost", x: 200, y: 0, props: { vout: 5 } }], [L("s", "out", "c", "in")]);
    check("a ⬆ boost fed 7.4 V for 5 V out: an error (it is already above)", msgs(b74).some((m) => /^error: .*boost steps UP/.test(m)), msgs(b74));
    const ldo = G([{ id: "s", type: "usb5", x: 0, y: 0, props: {} }, { id: "c", type: "ldo", x: 200, y: 0, props: { vout: 3.3, drop: 1.8 } }], [L("s", "out", "c", "in")]);
    check("an LDO 5 V -> 3.3 V with a 1.8 V dropout: an error (5 < 3.3 + 1.8)", msgs(ldo).some((m) => /^error: .*dropout/.test(m)), msgs(ldo));
    const nine = G([{ id: "s", type: "battery", x: 0, y: 0, props: { volts: 9 } }], [L("s", "out", "b", "v5")]);
    check("9 V straight into the board's 5V pad: an error that says to put a buck between", msgs(nine).some((m) => /^error: 9 V into the board's 5V pad .*buck/.test(m)), msgs(nine));
    const rel = G([{ id: "r", type: "relay", x: 900, y: 0, props: { name: "pump" } }], [L("b", "G5", "r", "pin"), L("b", "v33", "r", "pwr")]);
    check("a relay module fed from the 3V3 pad: an error (it needs 4.5 - 5.5 V)", msgs(rel).some((m) => /^error: pump: 3.3 V - it needs 4.5/.test(m)), msgs(rel));
    // checks: wiring and order
    const two = G([{ id: "l1", type: "led", x: 900, y: 0, props: { name: "a" } }, { id: "l2", type: "led", x: 900, y: 100, props: { name: "c" } }, { id: "x", type: "accel", x: 900, y: 200, props: {} }],
      [L("b", "G8", "l1", "pin"), L("b", "G8", "l2", "pin"), L("b", "i2c", "x", "bus")]);
    const tm = msgs(two);
    check("GPIO8 wired to two LEDs: a warning; and GPIO8 is the I²C SDA in use by the accelerometer: an error",
      tm.some((m) => /^warn: GPIO8 is wired to both a and c/.test(m)) && tm.some((m) => /^error: GPIO8 is the I²C SDA/.test(m)), tm);
    const loopy = G([{ id: "s", type: "start", x: 0, y: 0 }, { id: "w1", type: "wait", x: 200, y: 0 }, { id: "w2", type: "wait", x: 400, y: 0 }, { id: "lost", type: "print", x: 0, y: 300 }],
      [L("s", "then", "w1", "in"), L("w1", "then", "w2", "in"), L("w2", "then", "w1", "in")]);
    check("an order wire that goes round in a circle: an error; a node no start reaches: 'never runs'",
      msgs(loopy).some((m) => /^error: an order wire goes round in a circle/.test(m)) && msgs(loopy).some((m) => /^note: 🖨 Serial print never runs/.test(m)), msgs(loopy));
    check("the demo graph: only the one warning it is meant to have (a motor nothing powers)", msgs(DEMO).length === 1 && /motor: nothing powers it/.test(msgs(DEMO)[0]), msgs(DEMO));

    // the C++
    const r = N.generate(DEMO, P), c = r.code;
    check("the code: made-by mark, the includes it needs (Wire, SPI, the screen's, Preferences), one pin constant per line, setup() and loop()",
      c.startsWith(N.MARK) && /#include <Wire\.h>/.test(c) && /#include <Adafruit_ILI9341\.h>/.test(c) && /#include <Preferences\.h>/.test(c) && /const int STATUS_PIN = 2;/.test(c) && /const int SCREEN_CS = 10;/.test(c) && /void setup\(\) \{[\s\S]*\}\s*\nvoid loop\(\) \{/.test(c) && !/,\s*\w+_DC =/.test(c));
    check("the hardware set up: the button INPUT_PULLUP, the relay OFF before it is an output, the buses on the board's pins, the MPU woken with ±4 g, the screen started",
      /pinMode\(FIRE_PIN, INPUT_PULLUP\)/.test(c) && c.indexOf("digitalWrite(PUMP_PIN, HIGH);") < c.indexOf("pinMode(PUMP_PIN, OUTPUT);") && /Wire\.begin\(I2C_SDA, I2C_SCL\)/.test(c) && /const int I2C_SDA = 8;/.test(c) && /SPI\.begin\(SPI_SCK, SPI_MISO, SPI_MOSI\)/.test(c) && /mpuStart\(TILT_ADDR, 1\)/.test(c) && /screen\.begin\(\);/.test(c));
    check("the logic: ▶ On start prints and repeats 3 times (a wait, the LED toggled); ↺ the if on the knob; ⚡ the fire button's interrupt with a debounce adds 1 to shots, toggles the kick, saves it; ⏱ every 250 ms writes it on the screen",
      /Serial\.println\("ready"\);\s*for \(long i_rp = 0; i_rp < \(long\)\(3\); i_rp\+\+\) \{\s*delay\(100\);\s*digitalWrite\(STATUS_PIN, !digitalRead\(STATUS_PIN\)\);/.test(c) && /if \(\(analogRead\(KNOB_PIN\) > 2000\)\) \{\s*boardRgb\(0, 40, 0\);/.test(c) &&
      /attachInterrupt\(digitalPinToInterrupt\(FIRE_PIN\), isr_chg, FALLING\)/.test(c) && /shots \+= 1;\s*digitalWrite\(KICK_PIN, !digitalRead\(KICK_PIN\)\);\s*flash\.putFloat\("shots", shots\);/.test(c) && /if \(millis\(\) - t_tm >= 250\)/.test(c) && /screen\.print\(\(String\("shots: "\) \+ String\(shots\)\)\);/.test(c), c.slice(c.indexOf("void setup")));
    check("the libraries it needs are named (for 📚): Adafruit ILI9341, Adafruit GFX Library, XPT2046_Touchscreen", r.libraries.join() === "Adafruit ILI9341,Adafruit GFX Library,XPT2046_Touchscreen", r.libraries);
    // the wiring
    const wp = W.parse(JSON.stringify(r.wiring)), wc = W.check(wp.w, P, [{ name: "Demo.ino", text: c }]);
    check("⚡ the wiring it writes: read by the wiring docker with no errors; every GPIO it wires is used by the code (no 'never uses' warnings)",
      wp.errors.length === 0 && wp.w.parts.length >= 12 && !wc.some((x) => x.level === "error") && !wc.some((x) => /never uses pin/.test(x.msg)), { errors: wp.errors, checks: wc.map((x) => x.level + " " + x.msg) });
    const wj = JSON.stringify(r.wiring);
    check("…the power wires follow the nodes: battery -> buck in, buck out -> the board's 5V and the relay's VCC, battery -> the transistor's V+, its OUT+ -> the solenoid (and its - to OUT-), a set-it-with-a-meter note",
      /"from":"battery\.\+","to":"buck\.IN\+"/.test(wj) && /"from":"buck\.OUT\+","to":"board\.5V"/.test(wj) && /"from":"buck\.OUT\+","to":"pump\.VCC"/.test(wj) && /"from":"battery\.\+","to":"kick\.VIN\+"/.test(wj) && /"from":"kick\.OUT\+","to":"solenoid\.\+"/.test(wj) && /"from":"solenoid\.-","to":"kick\.OUT-"/.test(wj) && r.wiring.notes.some((x) => /with a meter BEFORE/.test(x)), r.wiring.wires);

    // the PCB router on the demo graph and on random boards
    const LAY = (n) => { const t = N.TYPES[n.type], ps = N.portsOf(n, P), rows = Math.max(ps.ins.length, ps.outs.length); return t.board ? { w: 300, h: 500 } : { w: 214, h: 26 + rows * 20 + 60 }; };
    const routed = (seed) => {
      let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      const rects = []; for (let i = 0; i < 12; i++) rects.push({ x: (i % 4) * 300 + rnd() * 60, y: Math.floor(i / 4) * 260 + rnd() * 60, w: 170, h: 90 + rnd() * 60 });
      const links = [], usedIn = new Set();
      for (let i = 0; i < 40 && links.length < 26; i++) { const ai = Math.floor(rnd() * 12), bi = Math.floor(rnd() * 12); if (ai === bi) continue; const a = rects[ai], b = rects[bi];
        const op = Math.floor(rnd() * 4), ip = Math.floor(rnd() * 4), key = bi + ":" + ip; if (usedIn.has(key)) continue; usedIn.add(key);
        links.push({ id: "l" + i, net: "o" + ai + ":" + op, layer: rnd() < 0.5 ? 0 : 1, a: { x: a.x + a.w, y: a.y + 30 + op * 20, dir: 1 }, b: { x: b.x, y: b.y + 30 + ip * 20, dir: -1 } }); }
      return { rects, links, out: R.route({ rects, links, grid: 10 }) };
    };
    const cross = (p1, p2, p3, p4) => { const d = (a, b, c2) => (b[0] - a[0]) * (c2[1] - a[1]) - (b[1] - a[1]) * (c2[0] - a[0]); const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4); return ((d1 > 0.5 && d2 < -0.5) || (d1 < -0.5 && d2 > 0.5)) && ((d3 > 0.5 && d4 < -0.5) || (d3 < -0.5 && d4 > 0.5)); };
    let total = 0, ok = 0, crossings = 0, through = 0, vias = 0, ms = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const t0 = Date.now(), { rects, links, out } = routed(seed); ms = Math.max(ms, Date.now() - t0);
      total += links.length; ok += out.filter((x) => x.ok).length; vias += out.reduce((a, x) => a + x.vias.length, 0);
      const segs = []; out.forEach((x, k) => { if (!x.ok) return; for (let i = 2; i < x.pts.length - 1; i++) { const a = x.pts[i - 1], b = x.pts[i]; if (a[2] === b[2]) segs.push({ k, L: a[2], a, b, net: links.find((l) => l.id === x.id).net }); } });
      for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) { const A = segs[i], B = segs[j]; if (A.k !== B.k && A.L === B.L && A.net !== B.net && cross(A.a, A.b, B.a, B.b)) crossings++; }
      for (const sg of segs) for (const rc of rects) for (let t = 0.1; t < 1; t += 0.1) { const x = sg.a[0] + (sg.b[0] - sg.a[0]) * t, y = sg.a[1] + (sg.b[1] - sg.a[1]) * t; if (x > rc.x + 1 && x < rc.x + rc.w - 1 && y > rc.y + 1 && y < rc.y + rc.h - 1) { through++; break; } }
    }
    check(`PCB router, 10 random boards (${total} links): traces of different nets on the same layer NEVER cross (they take a via), none runs through a node, 97 %+ routed, each board in under 2 s`,
      crossings === 0 && through === 0 && ok / total >= 0.97 && vias > 20 && ms < 2000, { crossings, through, routed: ok + "/" + total, vias, ms });
    const tr = R.route({ rects: [{ x: 100, y: 0, w: 100, h: 200 }], links: [{ id: "a", net: "a", layer: 0, a: { x: 0, y: 100, dir: 1 }, b: { x: 300, y: 100, dir: -1 } }], grid: 10 });
    const segs1 = tr[0].pts;
    check("a trace round a node in its way: routed, every turn 45 or 90° (past its stubs), never inside the node", tr[0].ok && segs1.every((p, i) => { if (i < 3 || i > segs1.length - 3) return true; const q = segs1[i - 1], dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]); return dx < 0.01 || dy < 0.01 || Math.abs(dx - dy) < 0.01; }) && segs1.every((p) => !(p[0] > 101 && p[0] < 199 && p[1] > 1 && p[1] < 199)), segs1);
    check("runs(): a trace's points split by layer (for drawing the bottom layer under the top)", JSON.stringify(R.runs([[0, 0, 0], [10, 0, 0], [10, 0, 1], [20, 0, 1]], 1)) === "[[[10,0],[20,0]]]" && JSON.stringify(R.runs([[0, 0, 0], [10, 0, 0], [10, 0, 1], [20, 0, 1]], 0)) === "[[[0,0],[10,0]]]");

    // nodes.json
    const S = require(path.join(ROOT, "lib", "arduinoNodes.js"));
    const cl = S.clean({ nodes: [{ id: "a", type: "led", x: 1.6, y: 2, props: { name: "x", evil: { a: 1 }, "bad key!": 1 } }, { id: "z", type: "rm -rf", x: 0, y: 0 }, { id: "a", type: "led" }], links: [L("a", "dev", "a", "dev"), L("a", "dev", "ghost", "x")], style: "weird" });
    check("nodes.json is cleaned on save: unknown node types and repeated ids dropped, only plain values in props, wires to missing nodes dropped, the style pcb or curves",
      cl.nodes.length === 1 && cl.nodes[0].x === 2 && JSON.stringify(cl.nodes[0].props) === '{"name":"x"}' && cl.links.length === 1 && cl.style === "pcb");
    let threw = ""; try { S.clean("{nope"); } catch (e) { threw = e.message; }
    check("…and a file that is not a graph is refused with the reason", /not JSON/.test(threw), threw);

    // in the Code docker
    const fs = require("fs"), J = JSON.parse(fs.readFileSync(path.join(ROOT, "ext", "codedock", "ext.json"), "utf8")), CA = fs.readFileSync(path.join(ROOT, "ext", "codedock", "cdarduino.js"), "utf8"), RA = fs.readFileSync(path.join(ROOT, "routes", "arduino.js"), "utf8");
    check("the Code docker loads cdnodes.js, cdpcb.js, cdnodesui.js (after the flow chart); 🧩 Nodes beside 🔀 Flow; GET / POST /api/arduino/nodes",
      J.scripts.indexOf("cdnodes.js") > J.scripts.indexOf("cdflowui.js") && J.scripts.indexOf("cdnodesui.js") > J.scripts.indexOf("cdpcb.js") && /id="cdaNodesBtn"/.test(CA) && /id="cdaNodes"/.test(CA) && /app\.get\("\/api\/arduino\/nodes"/.test(RA) && /app\.post\("\/api\/arduino\/nodes"/.test(RA));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
