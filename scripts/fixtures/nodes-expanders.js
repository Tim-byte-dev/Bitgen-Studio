// 3.495.0: a 🧩 graph with every expander - an MCP23017 (INT wired), a PCF8574, two 74HC595s in a chain - and parts on their pins
const L = (a, ap, b, bp) => ({ from: { node: a, port: ap }, to: { node: b, port: bp } });
module.exports = { version: 1, board: "freenove-s3-lite", style: "pcb", title: "expanders", nodes: [
  { id: "b", type: "board", x: 600, y: 20, props: {} },
  { id: "mcp", type: "mcp23017", x: 1060, y: 20, props: { name: "io", addr: "0x21" } },
  { id: "pcf", type: "pcf8574", x: 1060, y: 480, props: { name: "keys", addr: "0x38" } },
  { id: "sr1", type: "hc595", x: 1060, y: 820, props: { name: "out_a" } },
  { id: "sr2", type: "hc595", x: 1400, y: 820, props: { name: "out_b" } },
  { id: "led", type: "led", x: 1420, y: 40, props: { name: "lamp" } },
  { id: "btn", type: "button", x: 1420, y: 240, props: { name: "go" } },
  { id: "led2", type: "led", x: 1420, y: 480, props: { name: "ok" } },
  { id: "rel", type: "relay", x: 1760, y: 820, props: { name: "fan" } },
  { id: "usb", type: "usb5", x: 1760, y: 640, props: {} },
  { id: "s", type: "start", x: 20, y: 20, props: {} },
  { id: "on1", type: "onoff", x: 320, y: 20, props: { on: "on" } },
  { id: "tm", type: "timer", x: 20, y: 250, props: { ms: 500 } },
  { id: "tg", type: "onoff", x: 320, y: 250, props: { on: "toggle" } },
  { id: "ch", type: "change", x: 20, y: 480, props: { edge: "pressed", how: "interrupt" } },
  { id: "tg2", type: "onoff", x: 320, y: 480, props: { on: "toggle" } },
], links: [
  L("b", "i2c", "mcp", "bus"), L("b", "i2c", "pcf", "bus"), L("b", "G21", "mcp", "int"), L("b", "sr", "sr1", "bus"), L("sr1", "next", "sr2", "bus"),
  L("mcp", "P3", "led", "pin"), L("mcp", "P8", "btn", "pin"), L("pcf", "P0", "led2", "pin"), L("sr2", "P1", "rel", "pin"), L("usb", "out", "rel", "pwr"),
  L("s", "then", "on1", "in"), L("led2", "dev", "on1", "dev"), L("tm", "then", "tg", "in"), L("led", "dev", "tg", "dev"),
  L("btn", "dev", "ch", "dev"), L("ch", "then", "tg2", "in"), L("rel", "dev", "tg2", "dev"),
] };
