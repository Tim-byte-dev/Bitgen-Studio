/* ext/codedock/cdnodes.js — 3.493.0: 🧩 NODES - a sketch drawn as nodes and wires (window.H3Nodes; pure - Node tests require it).
 * Tim (21 Dec): "a nodes pack visual style option in codes similar to comfyui nodes, loop nodes, variable and field nodes, database start
 * node … a node for esp32 boards, and hardware" + "add the common hardware for now, accelerometer, lcd touch screen, relays, transistors,
 * voltage regulators, buck converter, boost converter". Agreed: ComfyUI's look, but two kinds of wire - ORDER wires (▶, what runs next,
 * like a game engine's node editor) and VALUE wires (a reading, a number) - so the graph turns into clean C++; plus copper wires from the
 * hardware to the board's pads and power wires between supplies and parts.
 *   TYPES          - every node: title, category, ins / outs (kind: exec · num · bool · text · dev · var · pin · i2c · spi · pwr), props
 *   starter(P)     - a new graph: the board, ▶ On start, ↺ Every loop
 *   check(g, P)    - [{level, msg, node}] - unconnected inputs, order loops, nodes that never run, POWER (voltages through converters,
 *                    a buck that cannot step down, a boost that cannot step up, an LDO's dropout, the board's 5 V pad over 5.5 V …)
 *   generate(g, P) - {code (the .ino), wiring (wiring.json for ⚡ Wiring), libraries, checks}
 *   canLink(a, b)  - may an out port of kind a go into an in port of kind b
 * Ground is shared (like a PCB's ground plane): it is never drawn, but ⚡ Wiring lists every GND wire. */
(function (root) {
  "use strict";
  const MARK = "// Made by bitGen 🧩 Nodes";
  const KINDS = {
    exec: { label: "order", layer: 0, w: 3 }, pin: { label: "copper", layer: 0, w: 3 }, pwr: { label: "power", layer: 0, w: 5 },
    i2c: { label: "I²C bus", layer: 1, w: 6 }, spi: { label: "SPI bus", layer: 1, w: 6 },
    num: { label: "number", layer: 1, w: 2.4 }, bool: { label: "true / false", layer: 1, w: 2.4 }, text: { label: "text", layer: 1, w: 2.4 },
    dev: { label: "device", layer: 1, w: 2.4 }, var: { label: "variable", layer: 1, w: 2.4 },
  };
  /** an out of kind a into an in of kind b */
  function canLink(a, b) {
    if (a === b) return true;
    if (b === "text") return a === "num" || a === "bool";
    if (b === "num") return a === "bool";
    if (b === "bool") return a === "num";
    return false;
  }
  const P_ = (id, kind, label, extra) => Object.assign({ id, kind, label: label || id }, extra || {});
  const COLOURS = ["white", "black", "red", "green", "blue", "yellow", "cyan", "magenta", "orange"];
  const ILI = { white: "ILI9341_WHITE", black: "ILI9341_BLACK", red: "ILI9341_RED", green: "ILI9341_GREEN", blue: "ILI9341_BLUE", yellow: "ILI9341_YELLOW", cyan: "ILI9341_CYAN", magenta: "ILI9341_MAGENTA", orange: "ILI9341_ORANGE" };

  /* ------------------------------------------------------------------ the node types */
  const T = {};
  const def = (type, o) => { T[type] = Object.assign({ type, ins: [], outs: [], props: [] }, o); };
  // ---- start
  def("start", { title: "▶ On start", cat: "Start", color: "#2e7d32", outs: [P_("then", "exec", "then")], event: "setup", help: "Runs once when the board powers up (setup())." });
  def("loop", { title: "↺ Every loop", cat: "Start", color: "#2e7d32", outs: [P_("then", "exec", "then")], event: "loop", help: "Runs again and again, as fast as it can (loop())." });
  def("timer", { title: "⏱ Every … ms", cat: "Start", color: "#2e7d32", outs: [P_("then", "exec", "then")], props: [{ id: "ms", kind: "num", label: "every (ms)", def: 500 }], event: "timer", help: "Runs every so many milliseconds - without stopping the rest (no delay)." });
  def("change", { title: "⚡ When pressed / touched", cat: "Start", color: "#2e7d32", ins: [P_("dev", "dev", "button / screen")], outs: [P_("then", "exec", "then")],
    props: [{ id: "edge", kind: "select", label: "when", def: "pressed", opts: ["pressed", "released", "both"] }, { id: "how", kind: "select", label: "how", def: "polling", opts: ["polling", "interrupt"] }],
    event: "change", help: "Runs when a button is pressed or released (or the screen is touched). Interrupt = the chip notices at once, even while the rest is busy." });
  // ---- flow
  def("if", { title: "◇ If", cat: "Flow", color: "#8d6e00", ins: [P_("in", "exec", ""), P_("cond", "bool", "is it true?")], outs: [P_("yes", "exec", "yes"), P_("no", "exec", "no"), P_("after", "exec", "after")] });
  def("repeat", { title: "🔁 Repeat N times", cat: "Flow", color: "#1b5e20", ins: [P_("in", "exec", ""), P_("n", "num", "times")], outs: [P_("each", "exec", "each time"), P_("index", "num", "count (0…)"), P_("after", "exec", "after")], props: [{ id: "n", kind: "num", label: "times", def: 3 }] });
  def("while", { title: "🔁 While", cat: "Flow", color: "#1b5e20", ins: [P_("in", "exec", ""), P_("cond", "bool", "while true")], outs: [P_("each", "exec", "each time"), P_("after", "exec", "after")], help: "Careful: while it stays true nothing else runs." });
  def("wait", { title: "⏸ Wait", cat: "Flow", color: "#455a64", ins: [P_("in", "exec", ""), P_("ms", "num", "ms")], outs: [P_("then", "exec", "then")], props: [{ id: "ms", kind: "num", label: "ms", def: 100 }], help: "Stops everything for a moment (delay()). For timing, ⏱ Every … ms is better." });
  // ---- variables + values
  def("var", { title: "📦 Variable", cat: "Variables", color: "#6d4c41", outs: [P_("value", "num", "value"), P_("ref", "var", "set it →")],
    props: [{ id: "name", kind: "text", label: "name", def: "count" }, { id: "type", kind: "select", label: "type", def: "whole number", opts: ["whole number", "decimal", "true / false", "text"] }, { id: "init", kind: "text", label: "starts at", def: "0" }],
    help: "A field the sketch keeps: its value out to read it, 'set it →' into ✎ Set." });
  def("set", { title: "✎ Set variable", cat: "Variables", color: "#6d4c41", ins: [P_("in", "exec", ""), P_("var", "var", "variable"), P_("value", "num", "to")], outs: [P_("then", "exec", "then")],
    props: [{ id: "mode", kind: "select", label: "do", def: "set to", opts: ["set to", "add", "subtract"] }, { id: "value", kind: "num", label: "to", def: 1 }] });
  def("number", { title: "# Number", cat: "Variables", color: "#37474f", outs: [P_("out", "num", "")], props: [{ id: "value", kind: "num", label: "value", def: 0 }] });
  def("textc", { title: "🔤 Text", cat: "Variables", color: "#37474f", outs: [P_("out", "text", "")], props: [{ id: "value", kind: "text", label: "text", def: "hello" }] });
  def("truth", { title: "☑ True / false", cat: "Variables", color: "#37474f", outs: [P_("out", "bool", "")], props: [{ id: "value", kind: "select", label: "value", def: "true", opts: ["true", "false"] }] });
  def("compare", { title: "⚖ Compare", cat: "Logic", color: "#5d4037", ins: [P_("a", "num", "a"), P_("b", "num", "b")], outs: [P_("out", "bool", "")], props: [{ id: "op", kind: "select", label: "is a", def: ">", opts: [">", ">=", "<", "<=", "==", "!="] }, { id: "b", kind: "num", label: "b", def: 0 }] });
  def("math", { title: "➗ Math", cat: "Logic", color: "#5d4037", ins: [P_("a", "num", "a"), P_("b", "num", "b")], outs: [P_("out", "num", "")], props: [{ id: "op", kind: "select", label: "", def: "+", opts: ["+", "-", "×", "÷", "remainder", "min", "max"] }, { id: "b", kind: "num", label: "b", def: 1 }] });
  def("logic", { title: "∧ And / or / not", cat: "Logic", color: "#5d4037", ins: [P_("a", "bool", "a"), P_("b", "bool", "b")], outs: [P_("out", "bool", "")], props: [{ id: "op", kind: "select", label: "", def: "and", opts: ["and", "or", "not a"] }] });
  def("map", { title: "↔ Map range", cat: "Logic", color: "#5d4037", ins: [P_("value", "num", "value")], outs: [P_("out", "num", "")],
    props: [{ id: "inLo", kind: "num", label: "from low", def: 0 }, { id: "inHi", kind: "num", label: "from high", def: 4095 }, { id: "outLo", kind: "num", label: "to low", def: 0 }, { id: "outHi", kind: "num", label: "to high", def: 100 }] });
  def("join", { title: "🔤 Join text", cat: "Logic", color: "#5d4037", ins: [P_("a", "text", "a"), P_("b", "text", "b")], outs: [P_("out", "text", "")], props: [{ id: "a", kind: "text", label: "a", def: "" }, { id: "b", kind: "text", label: "b", def: "" }] });
  def("millis", { title: "🕑 Time since start", cat: "Logic", color: "#5d4037", outs: [P_("out", "num", "ms")] });
  def("random", { title: "🎲 Random", cat: "Logic", color: "#5d4037", outs: [P_("out", "num", "")], props: [{ id: "lo", kind: "num", label: "from", def: 0 }, { id: "hi", kind: "num", label: "to (not incl.)", def: 100 }] });
  // ---- storage ("the database": values kept in the board's flash, through power-offs)
  def("save", { title: "💾 Save in flash", cat: "Storage", color: "#004d40", ins: [P_("in", "exec", ""), P_("value", "num", "value")], outs: [P_("then", "exec", "then")], props: [{ id: "key", kind: "text", label: "key", def: "best" }],
    help: "Kept in the board's flash - still there after a power-off (Preferences). Keys: up to 15 letters." });
  def("load", { title: "📂 Load from flash", cat: "Storage", color: "#004d40", outs: [P_("out", "num", "")], props: [{ id: "key", kind: "text", label: "key", def: "best" }, { id: "def", kind: "num", label: "if none yet", def: 0 }] });
  // ---- serial
  def("print", { title: "🖨 Serial print", cat: "Serial", color: "#263238", ins: [P_("in", "exec", ""), P_("value", "text", "print")], outs: [P_("then", "exec", "then")], props: [{ id: "value", kind: "text", label: "print", def: "hello" }] });
  // ---- the board
  def("board", { title: "ESP32-S3", cat: "Board", color: "#1a237e", board: true,
    props: [{ id: "sda", kind: "gpio", label: "I²C SDA", def: 8 }, { id: "scl", kind: "gpio", label: "I²C SCL", def: 9 }, { id: "sck", kind: "gpio", label: "SPI SCK", def: 12 }, { id: "mosi", kind: "gpio", label: "SPI MOSI", def: 11 }, { id: "miso", kind: "gpio", label: "SPI MISO", def: 13 }],
    help: "The board: its pads (GPIO) to wire hardware to, its I²C and SPI buses (one wide trace each), 5 V in, 3V3 out. Ground is shared." });
  def("rgb", { title: "🌈 Board RGB LED", cat: "Board", color: "#1a237e", ins: [P_("in", "exec", ""), P_("r", "num", "red"), P_("g", "num", "green"), P_("b", "num", "blue")], outs: [P_("then", "exec", "then")],
    props: [{ id: "r", kind: "num", label: "red 0-255", def: 0 }, { id: "g", kind: "num", label: "green", def: 40 }, { id: "b", kind: "num", label: "blue", def: 0 }] });
  // ---- hardware (each has a name: its pin constant in the code)
  const nameProp = (d) => ({ id: "name", kind: "text", label: "name", def: d });
  def("led", { title: "💡 LED", cat: "Hardware", color: "#bf360c", hw: true, ins: [P_("pin", "pin", "pin")], outs: [P_("dev", "dev", "it")], props: [nameProp("led"), { id: "ohms", kind: "text", label: "resistor", def: "220 Ω" }] });
  def("button", { title: "🔘 Button", cat: "Hardware", color: "#bf360c", hw: true, ins: [P_("pin", "pin", "pin")], outs: [P_("dev", "dev", "it"), P_("pressed", "bool", "pressed")], props: [nameProp("button")] });
  def("pot", { title: "🎛 Potentiometer", cat: "Hardware", color: "#bf360c", hw: true, ins: [P_("pin", "pin", "pin (ADC)")], outs: [P_("value", "num", "0 - 4095"), P_("pct", "num", "0 - 100 %")], props: [nameProp("knob")] });
  def("relay", { title: "🔌 Relay module", cat: "Hardware", color: "#bf360c", hw: true, ins: [P_("pin", "pin", "IN"), P_("pwr", "pwr", "VCC (5 V)")], outs: [P_("dev", "dev", "it")],
    props: [nameProp("relay"), { id: "low", kind: "select", label: "switches on", def: "LOW (most modules)", opts: ["LOW (most modules)", "HIGH"] }], need: [4.5, 5.5], help: "A relay module switches mains or a big load. Most modules switch on with a LOW signal." });
  def("transistor", { title: "⚙ Transistor switch", cat: "Hardware", color: "#bf360c", hw: true, ins: [P_("pin", "pin", "gate"), P_("pwr", "pwr", "V+ in")], outs: [P_("dev", "dev", "it"), P_("load", "pwr", "to the load")],
    props: [nameProp("motor_fet"), { id: "part", kind: "select", label: "part", def: "AO3400 MOSFET (logic level)", opts: ["AO3400 MOSFET (logic level)", "IRLZ44N MOSFET (logic level)", "2N2222 NPN (+ 1 kΩ)"] }, { id: "flyback", kind: "select", label: "flyback diode", def: "yes (motor, solenoid, relay coil)", opts: ["yes (motor, solenoid, relay coil)", "no (LEDs)"] }],
    help: "Lets a 3.3 V pin switch a big load (a motor, a solenoid, an LED strip) from its own supply." });
  def("load", { title: "🌀 Motor / solenoid / strip", cat: "Hardware", color: "#bf360c", hw: true, ins: [P_("pwr", "pwr", "+")], props: [nameProp("motor"), { id: "volts", kind: "num", label: "rated volts", def: 6 }, { id: "amps", kind: "num", label: "current (A)", def: 1 }], help: "A load switched by a ⚙ transistor (its - goes to the transistor; it has no code of its own)." });
  def("accel", { title: "📐 Accelerometer (MPU-6050)", cat: "Hardware", color: "#bf360c", hw: true, ins: [P_("bus", "i2c", "I²C")], outs: [P_("x", "num", "x (g)"), P_("y", "num", "y (g)"), P_("z", "num", "z (g)")],
    props: [nameProp("tilt"), { id: "addr", kind: "select", label: "address", def: "0x68", opts: ["0x68", "0x69"] }, { id: "range", kind: "select", label: "range", def: "±2 g", opts: ["±2 g", "±4 g", "±8 g", "±16 g"] }] });
  def("lcd", { title: "🖥 Touch screen (ILI9341)", cat: "Hardware", color: "#bf360c", hw: true,
    ins: [P_("bus", "spi", "SPI"), P_("cs", "pin", "CS"), P_("dc", "pin", "DC"), P_("tcs", "pin", "touch CS"), P_("pwr", "pwr", "VCC")], outs: [P_("dev", "dev", "it"), P_("touched", "bool", "touched"), P_("tx", "num", "touch x"), P_("ty", "num", "touch y")],
    props: [nameProp("screen"), { id: "rot", kind: "select", label: "turned", def: "1 (landscape)", opts: ["0 (portrait)", "1 (landscape)", "2 (portrait, flipped)", "3 (landscape, flipped)"] }],
    need: [3.0, 5.5], help: "A 2.4 - 3.2\" ILI9341 SPI screen with an XPT2046 touch chip. Libraries: Adafruit ILI9341, Adafruit GFX, XPT2046_Touchscreen." });
  def("onoff", { title: "⏻ Turn on / off", cat: "Hardware", color: "#bf360c", ins: [P_("in", "exec", ""), P_("dev", "dev", "LED / relay / switch"), P_("on", "bool", "on?")], outs: [P_("then", "exec", "then")], props: [{ id: "on", kind: "select", label: "turn", def: "on", opts: ["on", "off", "the other way (toggle)"] }] });
  def("level", { title: "🔆 Set level (PWM)", cat: "Hardware", color: "#bf360c", ins: [P_("in", "exec", ""), P_("dev", "dev", "LED / switch"), P_("level", "num", "0 - 255")], outs: [P_("then", "exec", "then")], props: [{ id: "level", kind: "num", label: "level 0-255", def: 128 }] });
  def("scrText", { title: "🖥 Screen: write", cat: "Hardware", color: "#bf360c", ins: [P_("in", "exec", ""), P_("dev", "dev", "screen"), P_("text", "text", "text")], outs: [P_("then", "exec", "then")],
    props: [{ id: "text", kind: "text", label: "text", def: "Hello" }, { id: "x", kind: "num", label: "x", def: 10 }, { id: "y", kind: "num", label: "y", def: 10 }, { id: "size", kind: "num", label: "size", def: 2 }, { id: "colour", kind: "select", label: "colour", def: "white", opts: COLOURS }, { id: "bg", kind: "select", label: "behind", def: "black", opts: COLOURS }] });
  def("scrFill", { title: "🖥 Screen: fill", cat: "Hardware", color: "#bf360c", ins: [P_("in", "exec", ""), P_("dev", "dev", "screen")], outs: [P_("then", "exec", "then")], props: [{ id: "colour", kind: "select", label: "colour", def: "black", opts: COLOURS }] });
  // ---- power
  def("battery", { title: "🔋 Battery", cat: "Power", color: "#b71c1c", hw: true, outs: [P_("out", "pwr", "+")], props: [nameProp("battery"), { id: "volts", kind: "num", label: "volts", def: 7.4 }, { id: "what", kind: "text", label: "what", def: "2 x 18650 (2S)" }] });
  def("usb5", { title: "🔌 USB 5 V", cat: "Power", color: "#b71c1c", hw: true, outs: [P_("out", "pwr", "5 V")], props: [nameProp("usb_5v")] });
  def("buck", { title: "⬇ Buck converter", cat: "Power", color: "#b71c1c", hw: true, ins: [P_("in", "pwr", "in")], outs: [P_("out", "pwr", "out")], props: [nameProp("buck"), { id: "vout", kind: "num", label: "out (V)", def: 5 }, { id: "amps", kind: "num", label: "max (A)", def: 3 }, { id: "part", kind: "text", label: "part", def: "MP1584" }],
    help: "Steps a voltage DOWN efficiently (needs about 1 V more in than out). Set its output with a meter before connecting." });
  def("boost", { title: "⬆ Boost converter", cat: "Power", color: "#b71c1c", hw: true, ins: [P_("in", "pwr", "in")], outs: [P_("out", "pwr", "out")], props: [nameProp("boost"), { id: "vout", kind: "num", label: "out (V)", def: 5 }, { id: "amps", kind: "num", label: "max (A)", def: 1 }, { id: "part", kind: "text", label: "part", def: "MT3608" }],
    help: "Steps a voltage UP (a single 3.7 V cell to 5 V …) - it draws more current from the input than it gives out." });
  def("ldo", { title: "⎓ Voltage regulator (LDO)", cat: "Power", color: "#b71c1c", hw: true, ins: [P_("in", "pwr", "in")], outs: [P_("out", "pwr", "out")], props: [nameProp("ldo"), { id: "vout", kind: "num", label: "out (V)", def: 3.3 }, { id: "drop", kind: "num", label: "dropout (V)", def: 1.1 }, { id: "part", kind: "text", label: "part", def: "AMS1117-3.3" }],
    help: "A linear regulator: simple and quiet, but it burns the difference as heat (in - out) x current." });

  const CATS = ["Start", "Flow", "Variables", "Logic", "Storage", "Serial", "Board", "Hardware", "Power"];

  /* ------------------------------------------------------------------ the board's pads, from its profile */
  function boardPorts(P) {
    const L = (P && P.pins && P.pins.layout) || { left: ["3V3", 4, 5, 6, 7, 15, 16, 17, 18, 8, 3, 46, 9, 10, 11, 12, 13, 14, "5V"], right: [43, 44, 1, 2, 42, 41, 40, 39, 38, 37, 36, 35, 0, 45, 48, 47, 21, 20, 19, "GND"] };
    const ins = [], outs = [];
    for (const side of ["left", "right"]) for (const p of L[side] || []) {
      if (typeof p === "number") outs.push(P_("G" + p, "pin", "GPIO" + p, { gpio: p, side }));   // every pad is a source - side says where it is drawn
      else if (p === "5V") ins.push(P_("v5", "pwr", "5V in", { side }));
      else if (p === "3V3") outs.push(P_("v33", "pwr", "3V3 out", { side }));
    }
    outs.push(P_("i2c", "i2c", "I²C bus"), P_("spi", "spi", "SPI bus"));
    return { ins, outs };
  }
  /** a node's ports (the board's come from its profile) */
  function portsOf(n, P) {
    const t = T[n.type]; if (!t) return { ins: [], outs: [] };
    if (t.board) return boardPorts(P);
    return { ins: t.ins, outs: t.outs };
  }
  const propOf = (n, id) => { const t = T[n.type], pr = t && t.props.find((p) => p.id === id); const v = n.props && n.props[id] != null ? n.props[id] : pr ? pr.def : undefined; return v; };

  /* ------------------------------------------------------------------ a new graph */
  function starter(P) {
    return { version: 1, board: P ? P.id : "freenove-s3-lite", style: "pcb", nodes: [
      { id: "n1", type: "board", x: 520, y: 40, props: {} },
      { id: "n2", type: "start", x: 40, y: 40, props: {} },
      { id: "n3", type: "loop", x: 40, y: 220, props: {} },
    ], links: [] };
  }

  /* ------------------------------------------------------------------ graph helpers */
  function idx(g) {
    const byId = new Map(g.nodes.map((n) => [n.id, n]));
    const into = (id, port) => g.links.find((l) => l.to.node === id && l.to.port === port) || null;
    const outOf = (id, port) => g.links.filter((l) => l.from.node === id && l.from.port === port);
    return { byId, into, outOf };
  }
  const ident = (s, pre) => { let x = String(s || "").replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, ""); if (!x || /^\d/.test(x)) x = (pre || "x") + "_" + x; return x; };

  /* ------------------------------------------------------------------ power: the voltage at each pwr in */
  function voltages(g, P) {
    const { byId, into } = idx(g), memo = new Map();
    const outV = (nid, port, seen) => {
      const k = nid + "." + port; if (memo.has(k)) return memo.get(k);
      if (seen.has(k)) return null; seen.add(k);
      const n = byId.get(nid); if (!n) return null;
      let v = null;
      if (n.type === "battery") v = +propOf(n, "volts");
      else if (n.type === "usb5") v = 5;
      else if (n.type === "board" && port === "v33") v = 3.3;
      else if (n.type === "buck" || n.type === "boost" || n.type === "ldo") { const vin = inV(nid, "in", seen); v = vin == null ? null : +propOf(n, "vout"); }
      else if (n.type === "transistor" && port === "load") v = inV(nid, "pwr", seen);
      memo.set(k, v); return v;
    };
    const inV = (nid, port, seen) => { const l = into(nid, port); return l ? outV(l.from.node, l.from.port, seen || new Set()) : null; };
    return { inV: (nid, port) => inV(nid, port, new Set()), outV: (nid, port) => outV(nid, port, new Set()) };
  }

  /* ------------------------------------------------------------------ checks */
  function check(g, P) {
    const out = [], { byId, into, outOf } = idx(g), V = voltages(g, P);
    const say = (level, msg, node) => out.push({ level, msg, node: node || null });
    // links to ports that are not there, kinds that do not fit
    for (const l of g.links) {
      const a = byId.get(l.from.node), b = byId.get(l.to.node);
      if (!a || !b) { say("error", "a wire to a node that is gone"); continue; }
      const pa = portsOf(a, P).outs.find((p) => p.id === l.from.port), pb = portsOf(b, P).ins.find((p) => p.id === l.to.port);
      if (!pa || !pb) { say("error", `a wire to a port ${T[b.type] ? T[b.type].title : b.type} does not have`, b.id); continue; }
      if (!canLink(pa.kind, pb.kind)) say("error", `${T[a.type].title} ${pa.label} (${KINDS[pa.kind].label}) cannot go into ${T[b.type].title} ${pb.label} (${KINDS[pb.kind].label})`, b.id);
    }
    // the hardware: its pins wired, each GPIO used once
    const used = new Map();
    for (const n of g.nodes) {
      const t = T[n.type]; if (!t) { say("error", `an unknown node (${n.type})`, n.id); continue; }
      if (t.hw) for (const p of t.ins) {
        const l = into(n.id, p.id);
        if (!l && (p.kind === "pin" || p.kind === "i2c" || p.kind === "spi")) say("error", `${propOf(n, "name") || t.title}: its ${p.label} is not wired to the board`, n.id);
        if (l && p.kind === "pin") { const g0 = byId.get(l.from.node); if (g0 && g0.type === "board") { const k = l.from.port; if (used.has(k)) say("warn", `GPIO${k.slice(1)} is wired to both ${used.get(k)} and ${propOf(n, "name")}`, n.id); else used.set(k, propOf(n, "name") || t.title); } }
      }
      // inputs a node needs
      for (const p of t.ins) {
        if (p.kind === "exec" || p.kind === "pwr" || p.kind === "pin" || p.kind === "i2c" || p.kind === "spi") continue;
        if ((p.kind === "dev" || p.kind === "var") && !into(n.id, p.id)) say("error", `${t.title}: nothing wired into "${p.label}"`, n.id);
      }
    }
    // the board's bus pins must not also be pads in use
    const B = g.nodes.find((n) => n.type === "board");
    if (!B) say("error", "no board node - add the ESP32-S3");
    else {
      const busUsed = (port) => outOf(B.id, port).length > 0;
      const busPins = [];
      if (busUsed("i2c")) busPins.push(["sda", "I²C SDA"], ["scl", "I²C SCL"]);
      if (busUsed("spi")) busPins.push(["sck", "SPI SCK"], ["mosi", "SPI MOSI"], ["miso", "SPI MISO"]);
      for (const [k, lab] of busPins) { const gp = "G" + propOf(B, k); if (used.has(gp)) say("error", `GPIO${propOf(B, k)} is the ${lab} and also wired to ${used.get(gp)}`, B.id); }
      const v5 = V.inV(B.id, "v5");
      if (v5 != null && v5 > 5.5) say("error", `${v5} V into the board's 5V pad - it takes 4.5 - 5.5 V (put a ⬇ buck converter between)`, B.id);
      else if (v5 != null && v5 < 4.5) say("warn", `only ${v5} V into the board's 5V pad - it needs 4.5 - 5.5 V`, B.id);
    }
    // power
    for (const n of g.nodes) {
      const t = T[n.type]; if (!t) continue;
      const vin = t.ins.some((p) => p.kind === "pwr") ? V.inV(n.id, t.ins.find((p) => p.kind === "pwr").id) : null;
      const nm = propOf(n, "name") || t.title;
      if (n.type === "buck") { const vo = +propOf(n, "vout"); if (vin == null) say("warn", `${nm}: nothing powers its input`, n.id); else if (vin < vo + 1) say("error", `${nm}: a buck steps DOWN - ${vin} V in cannot give ${vo} V out (it needs about ${(vo + 1).toFixed(1)} V or more)`, n.id); }
      if (n.type === "boost") { const vo = +propOf(n, "vout"); if (vin == null) say("warn", `${nm}: nothing powers its input`, n.id); else if (vin >= vo) say("error", `${nm}: a boost steps UP - ${vin} V in is already above ${vo} V (use a ⬇ buck or an LDO)`, n.id); }
      if (n.type === "ldo") { const vo = +propOf(n, "vout"), d = +propOf(n, "drop"); if (vin == null) say("warn", `${nm}: nothing powers its input`, n.id); else if (vin < vo + d) say("error", `${nm}: ${vin} V in is below ${vo} V + its ${d} V dropout - it cannot hold ${vo} V`, n.id); else if (vin - vo > 3) say("warn", `${nm}: it burns ${(vin - vo).toFixed(1)} V as heat - at 0.5 A that is ${((vin - vo) * 0.5).toFixed(1)} W (a ⬇ buck wastes far less)`, n.id); }
      if (t.need) { if (vin == null) say("warn", `${nm}: nothing powers its ${t.ins.find((p) => p.kind === "pwr").label}`, n.id); else if (vin < t.need[0] || vin > t.need[1]) say("error", `${nm}: ${vin} V - it needs ${t.need[0]} - ${t.need[1]} V`, n.id); }
      if (n.type === "load") { const vr = +propOf(n, "volts"); if (vin == null) say("warn", `${nm}: nothing powers it (wire a ⚙ transistor's "to the load")`, n.id); else if (Math.abs(vin - vr) / vr > 0.25) say("warn", `${nm}: rated ${vr} V but it gets ${vin} V`, n.id); }
      if (n.type === "transistor" && vin == null) say("warn", `${nm}: nothing powers its V+`, n.id);
    }
    // order: wires that go round in a circle; nodes that never run
    const reach = new Set(), execOuts = (n) => portsOf(n, P).outs.filter((p) => p.kind === "exec");
    const walk = (nid, path) => {
      if (path.has(nid)) { say("error", `an order wire goes round in a circle at ${T[byId.get(nid).type].title} - use 🔁 Repeat or While instead`, nid); return; }
      if (reach.has(nid)) return; reach.add(nid);
      const n = byId.get(nid); const p2 = new Set(path); p2.add(nid);
      for (const o of execOuts(n)) for (const l of outOf(nid, o.id)) walk(l.to.node, p2);
    };
    for (const n of g.nodes) if (T[n.type] && T[n.type].event) walk(n.id, new Set());
    for (const n of g.nodes) { const t = T[n.type]; if (t && t.ins.some((p) => p.kind === "exec") && !reach.has(n.id)) say("note", `${t.title} never runs - wire its ▶ from a ▶ Start / ↺ loop / ⏱ timer`, n.id); }
    for (const n of g.nodes) if (n.type === "change") { const l = into(n.id, "dev"), d = l && byId.get(l.from.node); if (d && d.type !== "button" && d.type !== "lcd") say("error", "⚡ When pressed / touched: wire a 🔘 button or a 🖥 screen into it", n.id); if (d && d.type === "lcd" && propOf(n, "how") === "interrupt") say("warn", "a screen's touch is read by polling (its interrupt pin is not wired here)", n.id); }
    for (const n of g.nodes) if (n.type === "save") { const k = String(propOf(n, "key") || ""); if (!k || k.length > 15) say("error", "💾 a flash key needs 1 - 15 letters", n.id); }
    return out;
  }

  /* ------------------------------------------------------------------ C++ */
  function generate(g, P) {
    const { byId, into, outOf } = idx(g), checks = check(g, P);
    const B = g.nodes.find((n) => n.type === "board");
    const inc = new Set(["Arduino.h"]), libs = new Set(), globals = [], helpers = [], setupHw = [], setupLate = [], loopTop = [];
    const once = new Set(), add = (k, fn) => { if (once.has(k)) return; once.add(k); fn(); };
    const order = [...g.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
    // names: each hardware node / variable gets a C++ name (unique)
    const taken = new Set(), names = new Map();
    const nameOf = (n) => { if (names.has(n.id)) return names.get(n.id); let base = ident(propOf(n, "name") || n.type, n.type), s = base, i = 2; while (taken.has(s.toLowerCase())) s = base + i++; taken.add(s.toLowerCase()); names.set(n.id, s); return s; };
    const PIN = (n, port) => { const l = into(n.id, port || "pin"); const b = l && byId.get(l.from.node); return b && b.type === "board" ? +l.from.port.slice(1) : null; };
    const pinConst = (n, port, suffix) => nameOf(n).toUpperCase() + (suffix || "_PIN");
    const wantSerial = () => add("serial", () => setupHw.unshift("Serial.begin(115200);"));
    const wantWire = () => add("wire", () => { inc.add("Wire.h"); globals.unshift(`const int I2C_SDA = ${propOf(B, "sda")};   // the I²C bus`, `const int I2C_SCL = ${propOf(B, "scl")};`); setupHw.push("Wire.begin(I2C_SDA, I2C_SCL);"); });
    const wantSpi = () => add("spi", () => { inc.add("SPI.h"); globals.unshift(`const int SPI_SCK = ${propOf(B, "sck")};   // the SPI bus`, `const int SPI_MISO = ${propOf(B, "miso")};`, `const int SPI_MOSI = ${propOf(B, "mosi")};`); setupHw.push("SPI.begin(SPI_SCK, SPI_MISO, SPI_MOSI);"); });
    const wantPrefs = () => add("prefs", () => { inc.add("Preferences.h"); globals.push("Preferences flash;   // 💾 values kept through power-offs"); setupHw.push(`flash.begin("bitgen", false);`); });
    const str = (s) => JSON.stringify(String(s == null ? "" : s));
    const num = (v) => { const x = Number(v); return Number.isFinite(x) ? String(x) : "0"; };
    // ---- the hardware's own setup
    for (const n of order) {
      const t = T[n.type]; if (!t || !t.hw) continue;
      const nm = nameOf(n), p = PIN(n);
      if (n.type === "led" && p != null) { globals.push(`const int ${pinConst(n)} = ${p};   // 💡 ${propOf(n, "name")}`); setupHw.push(`pinMode(${pinConst(n)}, OUTPUT);`); }
      if (n.type === "button" && p != null) { globals.push(`const int ${pinConst(n)} = ${p};   // 🔘 ${propOf(n, "name")} (to GND)`); setupHw.push(`pinMode(${pinConst(n)}, INPUT_PULLUP);`); }
      if (n.type === "pot" && p != null) globals.push(`const int ${pinConst(n)} = ${p};   // 🎛 ${propOf(n, "name")}`);
      if (n.type === "relay" && p != null) { const low = /^LOW/.test(propOf(n, "low")); globals.push(`const int ${pinConst(n)} = ${p};   // 🔌 ${propOf(n, "name")} (on = ${low ? "LOW" : "HIGH"})`); setupHw.push(`digitalWrite(${pinConst(n)}, ${low ? "HIGH" : "LOW"});   // off first`, `pinMode(${pinConst(n)}, OUTPUT);`); }
      if (n.type === "transistor" && p != null) { globals.push(`const int ${pinConst(n)} = ${p};   // ⚙ ${propOf(n, "name")} - ${propOf(n, "part")}`); setupHw.push(`pinMode(${pinConst(n)}, OUTPUT);`, `digitalWrite(${pinConst(n)}, LOW);`); }
      if (n.type === "accel") {
        wantWire();
        const a = propOf(n, "addr"), r = ["±2 g", "±4 g", "±8 g", "±16 g"].indexOf(propOf(n, "range"));
        globals.push(`const uint8_t ${nm.toUpperCase()}_ADDR = ${a};   // 📐 ${propOf(n, "name")} - MPU-6050`);
        add("mpuhelper", () => helpers.push([
          "/** 📐 an MPU-6050's acceleration on one axis (0 x, 1 y, 2 z) in g */",
          "float mpuAccel(uint8_t addr, uint8_t axis, float perG) {",
          "  Wire.beginTransmission(addr);",
          "  Wire.write(0x3B + axis * 2);",
          "  if (Wire.endTransmission(false) != 0) return 0;",
          "  if (Wire.requestFrom((int)addr, 2) != 2) return 0;",
          "  int16_t raw = (int16_t)((Wire.read() << 8) | Wire.read());",
          "  return raw / perG;",
          "}",
          "void mpuStart(uint8_t addr, uint8_t range) {",
          "  Wire.beginTransmission(addr); Wire.write(0x6B); Wire.write(0x00); Wire.endTransmission();   // wake it",
          "  Wire.beginTransmission(addr); Wire.write(0x1C); Wire.write(range << 3); Wire.endTransmission();   // its range",
          "}"].join("\n")));
        setupLate.push(`mpuStart(${nm.toUpperCase()}_ADDR, ${Math.max(0, r)});`);
      }
      if (n.type === "lcd") {
        wantSpi(); ["Adafruit_GFX.h", "Adafruit_ILI9341.h", "XPT2046_Touchscreen.h"].forEach((x) => inc.add(x)); ["Adafruit ILI9341", "Adafruit GFX Library", "XPT2046_Touchscreen"].forEach((x) => libs.add(x));
        const cs = PIN(n, "cs"), dc = PIN(n, "dc"), tcs = PIN(n, "tcs"), U = nm.toUpperCase();
        globals.push(`const int ${U}_CS = ${cs == null ? -1 : cs};   // 🖥 ${propOf(n, "name")}`, `const int ${U}_DC = ${dc == null ? -1 : dc};`, `const int ${U}_TOUCH_CS = ${tcs == null ? -1 : tcs};`,
          `Adafruit_ILI9341 ${nm}(${U}_CS, ${U}_DC);`, `XPT2046_Touchscreen ${nm}Touch(${U}_TOUCH_CS);`);
        helpers.push(`/** 🖥 ${propOf(n, "name")}: the touch, on the screen's own pixels (raw 200 - 3800 - adjust if it is off) */`,
          `int ${nm}TouchX() { TS_Point p = ${nm}Touch.getPoint(); return constrain(map(p.x, 200, 3800, 0, ${nm}.width()), 0, ${nm}.width() - 1); }`,
          `int ${nm}TouchY() { TS_Point p = ${nm}Touch.getPoint(); return constrain(map(p.y, 200, 3800, 0, ${nm}.height()), 0, ${nm}.height() - 1); }`);
        setupLate.push(`${nm}.begin();`, `${nm}.setRotation(${parseInt(propOf(n, "rot"), 10) || 0});`, `${nm}Touch.begin(SPI);`, `${nm}Touch.setRotation(${parseInt(propOf(n, "rot"), 10) || 0});`, `${nm}.fillScreen(ILI9341_BLACK);`);
      }
    }
    // ---- variables
    const vtype = (n) => ({ "whole number": "long", decimal: "float", "true / false": "bool", text: "String" }[propOf(n, "type")] || "long");
    for (const n of order) if (n.type === "var") {
      const ty = vtype(n), init = propOf(n, "init");
      const iv = ty === "String" ? str(init) : ty === "bool" ? (/^(true|1|yes|on)$/i.test(String(init)) ? "true" : "false") : num(init);
      globals.push(`${ty} ${nameOf(n)} = ${iv};   // 📦`);
    }
    // ---- values (expressions)
    const devOf = (n, port) => { const l = into(n.id, port || "dev"); return l ? byId.get(l.from.node) : null; };
    function val(n, port, kindWanted) {
      const l = into(n.id, port);
      if (!l) { const t = T[n.type], pr = t.props.find((p) => p.id === port); const v = propOf(n, port);
        if (!pr) return kindWanted === "text" ? '""' : kindWanted === "bool" ? "false" : "0";
        return pr.kind === "text" ? (kindWanted === "num" ? num(v) : str(v)) : pr.kind === "select" ? (v === "true" ? "true" : v === "false" ? "false" : str(v)) : num(v); }
      const src = byId.get(l.from.node), e = expr(src, l.from.port), sp = portsOf(src, P).outs.find((p) => p.id === l.from.port);
      return kindWanted === "text" && !(sp && sp.kind === "text") ? `String(${e})` : e;   // only a number / true-false is turned into text
    }
    function expr(n, port) {
      const nm = () => nameOf(n);
      switch (n.type) {
        case "var": return nm();
        case "number": return num(propOf(n, "value"));
        case "textc": return str(propOf(n, "value"));
        case "truth": return propOf(n, "value") === "true" ? "true" : "false";
        case "compare": { const op = propOf(n, "op"); return `(${val(n, "a", "num")} ${op} ${val(n, "b", "num")})`; }
        case "math": { const a = val(n, "a", "num"), b = val(n, "b", "num"), op = propOf(n, "op");
          return op === "×" ? `(${a} * ${b})` : op === "÷" ? `(${b} != 0 ? (float)(${a}) / (${b}) : 0)` : op === "remainder" ? `((long)(${a}) % ((long)(${b}) ? (long)(${b}) : 1))` : op === "min" ? `min((float)(${a}), (float)(${b}))` : op === "max" ? `max((float)(${a}), (float)(${b}))` : `(${a} ${op} ${b})`; }
        case "logic": { const op = propOf(n, "op"), a = val(n, "a", "bool"); return op === "not a" ? `(!${a})` : `(${a} ${op === "or" ? "||" : "&&"} ${val(n, "b", "bool")})`; }
        case "map": return `map((long)(${val(n, "value", "num")}), ${num(propOf(n, "inLo"))}, ${num(propOf(n, "inHi"))}, ${num(propOf(n, "outLo"))}, ${num(propOf(n, "outHi"))})`;
        case "join": { const a = val(n, "a", "text"); return `(${/^String\(/.test(a) ? a : `String(${a})`} + ${val(n, "b", "text")})`; }
        case "millis": return "millis()";
        case "random": return `random(${num(propOf(n, "lo"))}, ${num(propOf(n, "hi"))})`;
        case "load": wantPrefs(); return `flash.getFloat(${str(propOf(n, "key"))}, ${num(propOf(n, "def"))})`;
        case "button": return `(digitalRead(${pinConst(n)}) == LOW)`;
        case "pot": return port === "pct" ? `(analogRead(${pinConst(n)}) * 100L / 4095)` : `analogRead(${pinConst(n)})`;
        case "accel": { const per = [16384, 8192, 4096, 2048][Math.max(0, ["±2 g", "±4 g", "±8 g", "±16 g"].indexOf(propOf(n, "range")))]; return `mpuAccel(${nm().toUpperCase()}_ADDR, ${{ x: 0, y: 1, z: 2 }[port] || 0}, ${per}.0f)`; }
        case "lcd": return port === "touched" ? `${nm()}Touch.touched()` : port === "tx" ? `${nm()}TouchX()` : `${nm()}TouchY()`;
        case "repeat": return `i_${n.id}`;
        default: return "0";
      }
    }
    // ---- statements (an order chain)
    const ind = (lines, k) => lines.map((s) => "  ".repeat(k) + s);
    function chain(n, port, guard) {
      const outL = outOf(n.id, port); if (!outL.length) return [];
      const next = byId.get(outL[0].to.node); if (!next) return [];
      if (guard.has(next.id)) return [`// (an order wire goes round in a circle here - use 🔁 Repeat / While)`];
      const g2 = new Set(guard); g2.add(next.id);
      return stmt(next, g2);
    }
    function onoffLine(d, on) {
      if (!d) return "// ⏻: nothing wired into it";
      const c = pinConst(d);
      if (d.type === "relay") { const low = /^LOW/.test(propOf(d, "low")); return on === "toggle" ? `digitalWrite(${c}, !digitalRead(${c}));` : `digitalWrite(${c}, ${on ? (low ? "LOW" : "HIGH") : (low ? "HIGH" : "LOW")});`; }
      if (d.type === "led" || d.type === "transistor") return on === "toggle" ? `digitalWrite(${c}, !digitalRead(${c}));` : `digitalWrite(${c}, ${on ? "HIGH" : "LOW"});`;
      return `// ⏻: ${T[d.type].title} cannot be turned on / off`;
    }
    function stmt(n, guard) {
      const L = [];
      switch (n.type) {
        case "if": L.push(`if (${val(n, "cond", "bool")}) {`, ...ind(chain(n, "yes", guard), 1)); { const no = chain(n, "no", guard); if (no.length) L.push("} else {", ...ind(no, 1)); } L.push("}"); L.push(...chain(n, "after", guard)); return L;
        case "repeat": L.push(`for (long i_${n.id} = 0; i_${n.id} < (long)(${val(n, "n", "num")}); i_${n.id}++) {`, ...ind(chain(n, "each", guard), 1), "}", ...chain(n, "after", guard)); return L;
        case "while": L.push(`while (${val(n, "cond", "bool")}) {`, ...ind(chain(n, "each", guard), 1), "  delay(1);   // lets the chip's own jobs run", "}", ...chain(n, "after", guard)); return L;
        case "wait": L.push(`delay(${val(n, "ms", "num")});`); break;
        case "set": { const v = devOf(n, "var"); if (!v || v.type !== "var") { L.push("// ✎ Set: no variable wired in"); break; } const m = propOf(n, "mode"), ty = vtype(v), x = val(n, "value", ty === "String" ? "text" : "num");
          L.push(m === "add" ? `${nameOf(v)} += ${x};` : m === "subtract" ? `${nameOf(v)} -= ${x};` : `${nameOf(v)} = ${x};`); break; }
        case "save": wantPrefs(); L.push(`flash.putFloat(${str(propOf(n, "key"))}, ${val(n, "value", "num")});`); break;
        case "print": wantSerial(); L.push(`Serial.println(${val(n, "value", "text")});`); break;
        case "rgb": add("rgbhelper", () => helpers.push([
            "/** 🌈 the board's RGB LED (arduino-esp32 3.x: rgbLedWrite, 2.x: neopixelWrite) */",
            "void boardRgb(int r, int g, int b) {",
            "#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3",
            `  rgbLedWrite(${(P && P.pins && P.pins.rgb) || 48}, constrain(r, 0, 255), constrain(g, 0, 255), constrain(b, 0, 255));`,
            "#else",
            `  neopixelWrite(${(P && P.pins && P.pins.rgb) || 48}, constrain(r, 0, 255), constrain(g, 0, 255), constrain(b, 0, 255));`,
            "#endif",
            "}"].join("\n")));
          L.push(`boardRgb(${val(n, "r", "num")}, ${val(n, "g", "num")}, ${val(n, "b", "num")});`); break;
        case "onoff": { const d = devOf(n), how = propOf(n, "on"); const on = into(n.id, "on") ? null : how === "on" ? true : how === "off" ? false : "toggle";
          if (on === null && d) { const c = pinConst(d), low = d.type === "relay" && /^LOW/.test(propOf(d, "low")); L.push(`digitalWrite(${c}, (${val(n, "on", "bool")}) ? ${low ? "LOW" : "HIGH"} : ${low ? "HIGH" : "LOW"});`); }
          else L.push(onoffLine(d, on)); break; }
        case "level": { const d = devOf(n); L.push(d && (d.type === "led" || d.type === "transistor") ? `analogWrite(${pinConst(d)}, constrain((int)(${val(n, "level", "num")}), 0, 255));` : "// 🔆: wire an LED or a ⚙ transistor into it"); break; }
        case "scrText": { const d = devOf(n); if (!d || d.type !== "lcd") { L.push("// 🖥 write: wire a touch screen into it"); break; } const s = nameOf(d);
          L.push(`${s}.setCursor(${num(propOf(n, "x"))}, ${num(propOf(n, "y"))});`, `${s}.setTextSize(${num(propOf(n, "size"))});`, `${s}.setTextColor(${ILI[propOf(n, "colour")] || "ILI9341_WHITE"}, ${ILI[propOf(n, "bg")] || "ILI9341_BLACK"});`, `${s}.print(${val(n, "text", "text")});`); break; }
        case "scrFill": { const d = devOf(n); L.push(d && d.type === "lcd" ? `${nameOf(d)}.fillScreen(${ILI[propOf(n, "colour")] || "ILI9341_BLACK"});` : "// 🖥 fill: wire a touch screen into it"); break; }
        default: L.push(`// ${T[n.type] ? T[n.type].title : n.type}`);
      }
      L.push(...chain(n, "then", guard));
      return L;
    }
    // ---- the events
    const setupBody = [], loopBody = [];
    for (const n of order) {
      const t = T[n.type]; if (!t || !t.event) continue;
      const body = chain(n, "then", new Set([n.id]));
      if (n.type === "start") { if (body.length) setupBody.push(`// ▶ On start`, ...body); }
      else if (n.type === "loop") { if (body.length) loopBody.push(`// ↺ Every loop`, ...body); }
      else if (n.type === "timer") {
        const ms = Math.max(1, +propOf(n, "ms") || 1);
        globals.push(`uint32_t t_${n.id} = 0;   // ⏱ every ${ms} ms`);
        loopBody.push(`// ⏱ Every ${ms} ms`, `if (millis() - t_${n.id} >= ${ms}) {`, `  t_${n.id} = millis();`, ...ind(body, 1), "}");
      } else if (n.type === "change") {
        const d = devOf(n), edge = propOf(n, "edge");
        if (!d) { loopBody.push(`// ⚡ When pressed: nothing wired into it`); continue; }
        const isNow = d.type === "lcd" ? `${nameOf(d)}Touch.touched()` : `(digitalRead(${pinConst(d)}) == LOW)`;
        if (propOf(n, "how") === "interrupt" && d.type === "button") {
          const mode = edge === "pressed" ? "FALLING" : edge === "released" ? "RISING" : "CHANGE";
          globals.push(`volatile bool f_${n.id} = false;   // ⚡ set by the interrupt`, `uint32_t d_${n.id} = 0;`);
          helpers.push(`void IRAM_ATTR isr_${n.id}() { f_${n.id} = true; }`);
          setupLate.push(`attachInterrupt(digitalPinToInterrupt(${pinConst(d)}), isr_${n.id}, ${mode});`);
          loopBody.push(`// ⚡ When ${nameOf(d)} is ${edge} (interrupt, 30 ms debounce)`, `if (f_${n.id}) {`, `  f_${n.id} = false;`, `  if (millis() - d_${n.id} > 30) {`, `    d_${n.id} = millis();`, ...ind(body, 2), "  }", "}");
        } else {
          globals.push(`bool w_${n.id} = false;   // ⚡ ${nameOf(d)} last time`);
          const cond = edge === "pressed" ? `now_${n.id}` : edge === "released" ? `!now_${n.id}` : "true";
          loopBody.push(`// ⚡ When ${nameOf(d)} is ${edge === "both" ? "pressed or released" : edge}`, "{", `  bool now_${n.id} = ${isNow};`, `  if (now_${n.id} != w_${n.id}) {`, `    w_${n.id} = now_${n.id};`, `    if (${cond}) {`, ...ind(body, 3), "    }", "  }", "}");
        }
      }
    }
    // ---- the file
    const incs = [...inc].map((h) => `#include <${h}>`);
    const head = [MARK + " - change the nodes, not this file (it is written again from them).", `// Board: ${(P && (P.short || P.name)) || g.board}` + (libs.size ? ` · libraries: ${[...libs].join(", ")}` : "")];
    const code = [...head, ...incs, "", ...globals, ...(helpers.length ? ["", ...helpers] : []), "", "void setup() {", ...ind([...setupHw, ...setupLate, ...setupBody], 1), "}", "", "void loop() {", ...ind([...loopTop, ...loopBody], 1), "}", ""].join("\n");
    return { code, wiring: wiringOf(g, P), libraries: [...libs], checks };
  }

  /* ------------------------------------------------------------------ the wiring (wiring.json for ⚡ Wiring) */
  function wiringOf(g, P) {
    const { byId, into, outOf } = idx(g), parts = [], wires = [], notes = [];
    const B = g.nodes.find((n) => n.type === "board"); if (!B) return null;
    const w = (a, b) => wires.push({ from: a, to: b });
    const ids = new Map(); const pid = (n) => { if (ids.has(n.id)) return ids.get(n.id); let base = ident(propOf(n, "name") || n.type, "p").toLowerCase(), s = base, i = 2; while ([...ids.values()].includes(s)) s = base + i++; ids.set(n.id, s); return s; };
    const boardPin = (n, port) => { const l = into(n.id, port); const b = l && byId.get(l.from.node); return b && b.type === "board" ? "board.GPIO" + l.from.port.slice(1) : null; };
    const pwrEnd = { battery: { out: "+" }, usb5: { out: "5V" }, buck: { in: "IN+", out: "OUT+" }, boost: { in: "VIN+", out: "VOUT+" }, ldo: { in: "VIN", out: "VOUT" }, relay: { pwr: "VCC" }, lcd: { pwr: "VCC" }, transistor: { pwr: "VIN+", load: "OUT+" }, load: { pwr: "+" }, board: { v5: "5V", v33: "3V3" } };
    const endName = (n, port) => n.type === "board" ? "board." + pwrEnd.board[port] : pid(n) + "." + ((pwrEnd[n.type] || {})[port] || port);
    for (const n of g.nodes) {
      const t = T[n.type]; if (!t || !t.hw) continue;
      const id = pid(n), label = propOf(n, "name");
      switch (n.type) {
        case "led": { const p = boardPin(n, "pin"); parts.push({ id, type: "led", label }, { id: id + "_r", type: "resistor", value: propOf(n, "ohms") }); if (p) w(p, id + "_r.1"); w(id + "_r.2", id + ".A"); w(id + ".K", "board.GND"); break; }
        case "button": { const p = boardPin(n, "pin"); parts.push({ id, type: "button", label }); if (p) w(p, id + ".1"); w(id + ".2", "board.GND"); break; }
        case "pot": { const p = boardPin(n, "pin"); parts.push({ id, type: "pot", label }); w(id + ".VCC", "board.3V3"); if (p) w(p, id + ".W"); w(id + ".GND", "board.GND"); break; }
        case "relay": { const p = boardPin(n, "pin"); parts.push({ id, type: "relay", label }); if (p) w(p, id + ".IN"); w(id + ".GND", "board.GND"); break; }
        case "transistor": { const p = boardPin(n, "pin"); parts.push({ id, type: "module", label: label + " - " + propOf(n, "part"), pins: ["SIG", "GND", "VIN+", "VIN-", "OUT+", "OUT-"] }); if (p) w(p, id + ".SIG"); w(id + ".GND", "board.GND"); w(id + ".VIN-", "board.GND"); if (/^yes/.test(propOf(n, "flyback"))) notes.push(`${label}: a flyback diode (1N5819) across the load, stripe to +`); break; }
        case "load": parts.push({ id, type: "module", label: `${label} (${propOf(n, "volts")} V, ${propOf(n, "amps")} A)`, pins: ["+", "-"] }); break;
        case "accel": parts.push({ id, type: "i2c-sensor", label: label + " - MPU-6050 " + propOf(n, "addr") }); w(id + ".VCC", "board.3V3"); w(id + ".GND", "board.GND"); w(id + ".SDA", "board.GPIO" + propOf(B, "sda")); w(id + ".SCL", "board.GPIO" + propOf(B, "scl")); break;
        case "lcd": { parts.push({ id, type: "module", label: label + " - ILI9341 + XPT2046", pins: ["VCC", "GND", "CS", "RESET", "DC", "SDI", "SCK", "LED", "SDO", "T_CLK", "T_CS", "T_DIN", "T_DO"] });
          const cs = boardPin(n, "cs"), dc = boardPin(n, "dc"), tcs = boardPin(n, "tcs"); w(id + ".GND", "board.GND"); if (cs) w(id + ".CS", cs); if (dc) w(id + ".DC", dc); if (tcs) w(id + ".T_CS", tcs);
          w(id + ".RESET", "board.3V3"); w(id + ".LED", "board.3V3");
          const sck = "board.GPIO" + propOf(B, "sck"), mosi = "board.GPIO" + propOf(B, "mosi"), miso = "board.GPIO" + propOf(B, "miso");
          w(id + ".SCK", sck); w(id + ".SDI", mosi); w(id + ".SDO", miso); w(id + ".T_CLK", sck); w(id + ".T_DIN", mosi); w(id + ".T_DO", miso); break; }
        case "battery": parts.push({ id, type: "battery", label: `${label} - ${propOf(n, "what")}`, value: propOf(n, "volts") + " V" }); w(id + ".-", "board.GND"); break;
        case "usb5": parts.push({ id, type: "module", label, pins: ["5V", "GND"] }); w(id + ".GND", "board.GND"); break;
        case "buck": parts.push({ id, type: "module", label: `${label} - ${propOf(n, "part")} set to ${propOf(n, "vout")} V`, pins: ["IN+", "IN-", "OUT+", "OUT-"] }); w(id + ".IN-", "board.GND"); w(id + ".OUT-", "board.GND"); notes.push(`${label}: set its output to ${propOf(n, "vout")} V with a meter BEFORE connecting it`); break;
        case "boost": parts.push({ id, type: "module", label: `${label} - ${propOf(n, "part")} set to ${propOf(n, "vout")} V`, pins: ["VIN+", "VIN-", "VOUT+", "VOUT-"] }); w(id + ".VIN-", "board.GND"); w(id + ".VOUT-", "board.GND"); notes.push(`${label}: set its output to ${propOf(n, "vout")} V with a meter BEFORE connecting it`); break;
        case "ldo": parts.push({ id, type: "module", label: `${label} - ${propOf(n, "part")}`, pins: ["VIN", "GND", "VOUT"] }); w(id + ".GND", "board.GND"); break;
      }
    }
    // the power wires: each pwr link
    for (const l of g.links) {
      const a = byId.get(l.from.node), b = byId.get(l.to.node); if (!a || !b) continue;
      const pa = portsOf(a, P).outs.find((p) => p.id === l.from.port); if (!pa || pa.kind !== "pwr") continue;
      w(endName(a, l.from.port), endName(b, l.to.port));
      if (b.type === "load") { const tr = a.type === "transistor" ? a : null; if (tr) w(pid(b) + ".-", pid(tr) + ".OUT-"); }
    }
    const P0 = g.nodes.find((n) => n.type === "board");
    if (P0 && !into(P0.id, "v5")) notes.unshift("The board is powered from its USB-C.");
    notes.push("Ground: every part's GND goes to the board's GND (shared).");
    return { title: "🧩 " + (g.title || "nodes"), board: g.board || (P && P.id) || "", parts, wires, notes };
  }

  root.H3Nodes = { MARK, KINDS, TYPES: T, CATS, canLink, portsOf, propOf, starter, check, generate, wiringOf, voltages, boardPorts };
  if (typeof module !== "undefined" && module.exports) module.exports = root.H3Nodes;
})(typeof window !== "undefined" ? window : globalThis);
