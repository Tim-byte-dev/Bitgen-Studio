// 3.493.0: a 🧩 node graph that uses most node types, laid out as a person would (scripts/test-nodes493*.js)
// a sample graph using most node types - shared by the quick look and the tests
const L = (a, ap, b, bp) => ({ from: { node: a, port: ap }, to: { node: b, port: bp } });
const g = { version: 1, board: "freenove-s3-lite", style: "pcb", title: "demo", nodes: [
  { id: "b", type: "board", x: 700, y: 20, props: {} },
  { id: "s", type: "start", x: 20, y: 20, props: {} },
  { id: "lp", type: "loop", x: 20, y: 300, props: {} },
  { id: "tm", type: "timer", x: 20, y: 600, props: { ms: 250 } },
  { id: "led", type: "led", x: 1000, y: 40, props: { name: "status" } },
  { id: "btn", type: "button", x: 1000, y: 140, props: { name: "fire" } },
  { id: "pot", type: "pot", x: 1000, y: 240, props: { name: "knob" } },
  { id: "rel", type: "relay", x: 1000, y: 340, props: { name: "pump" } },
  { id: "fet", type: "transistor", x: 1000, y: 460, props: { name: "kick" } },
  { id: "sol", type: "load", x: 1250, y: 460, props: { name: "solenoid", volts: 7.4 } },
  { id: "acc", type: "accel", x: 1000, y: 600, props: { name: "tilt", range: "±4 g" } },
  { id: "lcd", type: "lcd", x: 1000, y: 720, props: { name: "screen" } },
  { id: "bat", type: "battery", x: 400, y: 800, props: { volts: 7.4 } },
  { id: "buck", type: "buck", x: 600, y: 800, props: { vout: 5 } },
  { id: "cnt", type: "var", x: 300, y: 20, props: { name: "shots", type: "whole number", init: "0" } },
  { id: "p1", type: "print", x: 300, y: 120, props: { value: "ready" } },
  { id: "chg", type: "change", x: 20, y: 450, props: { edge: "pressed", how: "interrupt" } },
  { id: "set", type: "set", x: 300, y: 450, props: { mode: "add", value: 1 } },
  { id: "on", type: "onoff", x: 300, y: 540, props: { on: "toggle" } },
  { id: "sv", type: "save", x: 450, y: 450, props: { key: "shots" } },
  { id: "if", type: "if", x: 300, y: 300, props: {} },
  { id: "cmp", type: "compare", x: 150, y: 380, props: { op: ">", b: 2000 } },
  { id: "w", type: "scrText", x: 450, y: 600, props: { text: "shots", x: 10, y: 10 } },
  { id: "j", type: "join", x: 300, y: 700, props: { a: "shots: " } },
  { id: "rgb", type: "rgb", x: 450, y: 300, props: { r: 0, g: 40, b: 0 } },
  { id: "rp", type: "repeat", x: 450, y: 120, props: { n: 3 } },
  { id: "wt", type: "wait", x: 600, y: 120, props: { ms: 100 } },
  { id: "on2", type: "onoff", x: 750, y: 120, props: { on: "toggle" } },
  { id: "ld", type: "load", x: 1250, y: 600, props: {} },
], links: [
  L("b", "G2", "led", "pin"), L("b", "G4", "btn", "pin"), L("b", "G1", "pot", "pin"), L("b", "G5", "rel", "pin"), L("b", "G7", "fet", "pin"),
  L("b", "i2c", "acc", "bus"), L("b", "spi", "lcd", "bus"), L("b", "G10", "lcd", "cs"), L("b", "G14", "lcd", "dc"), L("b", "G15", "lcd", "tcs"),
  L("bat", "out", "buck", "in"), L("buck", "out", "b", "v5"), L("buck", "out", "rel", "pwr"), L("buck", "out", "lcd", "pwr"), L("bat", "out", "fet", "pwr"), L("fet", "load", "sol", "pwr"),
  L("s", "then", "p1", "in"), L("p1", "then", "rp", "in"), L("rp", "each", "wt", "in"), L("wt", "then", "on2", "in"), L("led", "dev", "on2", "dev"),
  L("lp", "then", "if", "in"), L("pot", "value", "cmp", "a"), L("cmp", "out", "if", "cond"), L("if", "yes", "rgb", "in"),
  L("btn", "dev", "chg", "dev"), L("chg", "then", "set", "in"), L("cnt", "ref", "set", "var"), L("set", "then", "on", "in"), L("fet", "dev", "on", "dev"), L("on", "then", "sv", "in"), L("cnt", "value", "sv", "value"),
  L("tm", "then", "w", "in"), L("lcd", "dev", "w", "dev"), L("cnt", "value", "j", "b"), L("j", "out", "w", "text"),
] };
const pos = { s: [40, 40], p1: [300, 40], rp: [560, 40], wt: [820, 40], on2: [820, 200], cnt: [40, 380], lp: [40, 220], if: [300, 220], cmp: [40, 300], rgb: [560, 220],
  chg: [40, 540], set: [300, 540], on: [560, 540], sv: [820, 540], tm: [40, 760], j: [300, 860], w: [560, 760],
  b: [1150, 40], led: [1560, 40], btn: [1560, 170], pot: [1560, 300], rel: [1560, 430], fet: [1560, 580], sol: [1850, 580], acc: [1560, 760], lcd: [1560, 920], ld: [1850, 760],
  bat: [1150, 900], buck: [1150, 1060] };
for (const n of g.nodes) if (pos[n.id]) [n.x, n.y] = pos[n.id];
module.exports = g;
