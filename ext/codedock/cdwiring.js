/* ext/codedock/cdwiring.js — 3.483.0: 🔌 WIRING for the 📝 sketch panel (window.H3Wiring; pure - Node-testable).
 * Tim (21 Dec): "can we build on the code docker, make it more visual for programming, let llm write code according to what the user
 * requires. for example "write code for a wifi midi controller using esp32 s3 which will interface with an akai synthstaion 49" show
 * wiring" (picked: both views, switchable; wire <-> code links; a new project from a description).
 * The LLM writes a ```wiring block (lib/arduinoAi.js RULES) - JSON:
 *   {title, board: "freenove-s3-lite", parts: [{id, type, label, value?, color?, pins?: ["A", "B"]}],
 *    wires: [{from: "board.GPIO5", to: "r1.1", kind?: "usb" | "power" | "signal", label?}] (or ["board.GPIO5", "r1.1"]), notes: ["…"]}
 *   parse(text)          -> {w, errors}   (loose JSON forgiven: trailing commas, // comments, a ```wiring fence around it)
 *   check(w, P, files)   -> [{level: "error" | "warn" | "note", msg, wire?}]  - unknown parts / pins, pins the board needs for itself,
 *                           5 V into a 3.3 V pin, ADC2 with Wi-Fi, an LED with no resistor, a part with no GND, a USB device on the
 *                           native port (5 V there), wired pins the sketch never uses and the other way round
 *   codeLines(files)     -> {gpio: [{file, line}]}  the sketch's lines that use each GPIO (by number or by its #define / const name)
 *   svg(w, P, {mode})    -> the picture: mode "board" = the board drawn as it is (both pin rows, the USB-C sockets) with each part
 *                           beside the pins it uses and coloured wires; mode "block" = a clean diagram (the board as a box of the
 *                           pins in use, straight labelled lines). Wires carry data-w (their index), pins data-gpio - for the links.
 *   tableHtml / bomHtml / checksHtml   the connections, the parts list, the checks
 * P = a board profile as /api/boards/profiles gives it (pins.layout, taken, usb, serial, strapping, adc2, onBoard); none = a plain board.
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /* pin kinds: v5 / v3 = power in, gnd, sig = a logic pin, sig5 = a 5 V logic OUTPUT, ain = an analog output (to an ADC pin),
   * usb = a USB socket / plug, midi = a MIDI DIN socket, pwr = battery + */
  const PARTS = {
    led: { name: "LED", pins: [["A", "anode +", "sig"], ["K", "cathode −", "gnd"]] },
    resistor: { name: "Resistor", pins: [["1", "1", "sig"], ["2", "2", "sig"]] },
    button: { name: "Push button", pins: [["1", "1", "sig"], ["2", "2", "gnd"]] },
    pot: { name: "Potentiometer", pins: [["VCC", "3V3", "v3"], ["W", "wiper", "ain"], ["GND", "GND", "gnd"]] },
    ldr: { name: "Light sensor (LDR)", pins: [["1", "1", "sig"], ["2", "2", "sig"]] },
    buzzer: { name: "Buzzer", pins: [["+", "+", "sig"], ["-", "−", "gnd"]] },
    servo: { name: "Servo", pins: [["PWR", "5V (red)", "v5"], ["SIG", "signal (orange)", "sig"], ["GND", "GND (brown)", "gnd"]] },
    relay: { name: "Relay module", pins: [["VCC", "VCC", "v5"], ["IN", "IN", "sig"], ["GND", "GND", "gnd"]] },
    ws2812: { name: "WS2812 LED strip", pins: [["5V", "5V", "v5"], ["DIN", "DIN", "sig"], ["GND", "GND", "gnd"]] },
    "oled-i2c": { name: "OLED display (I²C)", pins: [["VCC", "VCC", "v3"], ["GND", "GND", "gnd"], ["SCL", "SCL", "sig"], ["SDA", "SDA", "sig"]] },
    "i2c-sensor": { name: "I²C sensor", pins: [["VCC", "VCC", "v3"], ["GND", "GND", "gnd"], ["SCL", "SCL", "sig"], ["SDA", "SDA", "sig"]] },
    dht22: { name: "DHT22 sensor", pins: [["VCC", "+", "v3"], ["DATA", "data", "sig"], ["GND", "−", "gnd"]] },
    "midi-in": { name: "MIDI IN (6N138 opto)", pins: [["VCC", "3V3", "v3"], ["OUT", "RX out", "sig"], ["GND", "GND", "gnd"], ["DIN", "MIDI DIN in", "midi"]] },
    "midi-out": { name: "MIDI OUT", pins: [["VCC", "3V3", "v3"], ["IN", "TX in", "sig"], ["GND", "GND", "gnd"], ["DIN", "MIDI DIN out", "midi"]] },
    "usb-device": { name: "USB device", pins: [["USB", "USB", "usb"]] },
    "usb-hub": { name: "Powered USB hub", pins: [["UP", "upstream", "usb"], ["D1", "port 1", "usb"], ["D2", "port 2", "usb"], ["PWR", "power in", "usb"]] },
    "power-bank": { name: "USB power bank", pins: [["USB", "USB out", "usb"], ["USB2", "USB out 2", "usb"]] },
    "usb-a-socket": { name: "USB-A socket", pins: [["VBUS", "VBUS 5V", "v5"], ["DM", "D−", "sig"], ["DP", "D+", "sig"], ["GND", "GND", "gnd"]] },
    battery: { name: "Battery", pins: [["+", "+", "pwr"], ["-", "−", "gnd"]] },
    module: { name: "Module", pins: [] },
  };
  const ALIAS = { keyboard: "usb-device", synth: "usb-device", "usb-midi": "usb-device", "midi-keyboard": "usb-device", controller: "usb-device", usb: "usb-device",
    hub: "usb-hub", "powered-hub": "usb-hub", powerbank: "power-bank", "power-supply": "power-bank", "usb-socket": "usb-a-socket", "usb-a": "usb-a-socket",
    switch: "button", pushbutton: "button", "push-button": "button", potentiometer: "pot", knob: "pot", photoresistor: "ldr", "neopixel": "ws2812", "led-strip": "ws2812",
    ssd1306: "oled-i2c", oled: "oled-i2c", display: "oled-i2c", "6n138": "midi-in", "midi-din-in": "midi-in", "midi-din-out": "midi-out", dht: "dht22",
    lipo: "battery", resistor: "resistor", r: "resistor" };
  const typeOf = (t) => { const k = String(t || "module").toLowerCase().trim().replace(/[\s_]+/g, "-"); return PARTS[k] ? k : ALIAS[k] || "module"; };
  /** a board pin's own name: "GPIO4" | "3V3" | "5V" | "GND" | "RST" | "USB_NATIVE" | "USB_UART" (pure) */
  function boardPin(x) {
    const s = String(x || "").trim().toUpperCase().replace(/\s+/g, "");
    let m = /^(?:GPIO|IO|D|G(?=\d))?_?(\d{1,2})$/.exec(s); if (m) return "GPIO" + (+m[1]);
    if (/^(3V3|3\.3V|3V|VCC3|3\.3)$/.test(s)) return "3V3";
    if (/^(5V|VBUS|VIN|5)$/.test(s)) return "5V";
    if (/^(GND|G|VSS|0V)$/.test(s)) return "GND";
    if (/^(RST|EN|RESET)$/.test(s)) return "RST";
    if (/^(USB[_-]?(NATIVE|OTG|HOST)|NATIVE|OTG)$/.test(s)) return "USB_NATIVE";
    if (/^(USB[_-]?(UART|SERIAL|CH343)|UART)$/.test(s)) return "USB_UART";
    if (s === "USB" || s === "USBC" || s === "USB-C") return "USB_NATIVE";
    return s;
  }
  const gpioOf = (name) => { const m = /^GPIO(\d+)$/.exec(name); return m ? +m[1] : null; };

  /* ---------------- parse + norm ---------------- */
  function loose(t) {
    let s = String(t || "").replace(/^\s*```[^\n]*\n/, "").replace(/```\s*$/, "");
    s = s.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, q) => q || "").replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(s);
  }
  function endOf(x) {   // "board.GPIO5" | {part, pin} -> {part, pin}
    if (x && typeof x === "object") return { part: String(x.part || ""), pin: String(x.pin || "") };
    const s = String(x || "").trim(), i = s.indexOf(".");
    return i < 0 ? { part: "board", pin: s } : { part: s.slice(0, i).trim(), pin: s.slice(i + 1).trim() };
  }
  /** the LLM's block -> {w, errors} (pure) */
  function parse(text) {
    let j; try { j = typeof text === "string" ? loose(text) : text; } catch (e) { return { w: null, errors: ["the wiring is not readable JSON: " + e.message] }; }
    return norm(j);
  }
  function norm(j) {
    const errors = []; if (!j || typeof j !== "object") return { w: null, errors: ["no wiring"] };
    const parts = [], ids = new Set();
    for (const p of Array.isArray(j.parts) ? j.parts.slice(0, 40) : []) {
      const id = String((p && p.id) || "").trim().replace(/\s+/g, "_"); if (!id || id === "board" || ids.has(id)) { if (id) errors.push(`part "${id}" twice or reserved`); continue; }
      ids.add(id);
      parts.push({ id, type: typeOf(p.type), label: String(p.label || p.name || "").slice(0, 60), value: p.value != null ? String(p.value).slice(0, 30) : "", color: p.color ? String(p.color).slice(0, 20) : "", given: Array.isArray(p.pins) ? p.pins.map((x) => String(typeof x === "object" ? x.id || x.name : x)).filter(Boolean).slice(0, 16) : [], note: p.note ? String(p.note).slice(0, 160) : "" });
    }
    const wires = [];
    for (const x of Array.isArray(j.wires || j.connections) ? (j.wires || j.connections).slice(0, 120) : []) {
      const a = endOf(Array.isArray(x) ? x[0] : x && x.from), b = endOf(Array.isArray(x) ? x[1] : x && x.to);
      if (!a.pin || !b.pin) continue;
      if (a.part === "board") a.pin = boardPin(a.pin); if (b.part === "board") b.pin = boardPin(b.pin);
      wires.push({ a, b, kind: !Array.isArray(x) && x.kind ? String(x.kind).toLowerCase() : "", label: !Array.isArray(x) && x.label ? String(x.label).slice(0, 50) : "" });
    }
    const notes = (Array.isArray(j.notes) ? j.notes : j.notes ? [j.notes] : []).map((n) => String(n).slice(0, 240)).slice(0, 12);
    const w = { title: String(j.title || "").slice(0, 80), board: String(j.board || "").slice(0, 40), parts, wires, notes };
    for (const p of parts) p.pins = pinsOf(p, w);
    return { w, errors };
  }
  /** a part's pins [{id, label, kind}] - the library's, else the ones it lists, else the ones its wires name (pure) */
  function pinsOf(p, w) {
    const lib = PARTS[p.type] && PARTS[p.type].pins.length ? PARTS[p.type].pins.map(([id, label, kind]) => ({ id, label, kind })) : [];
    const have = new Set(lib.map((x) => x.id.toUpperCase()));
    const extra = (p.given.length ? p.given : []).concat((w.wires || []).flatMap((x) => [x.a, x.b]).filter((e) => e.part === p.id).map((e) => e.pin));
    for (const n of extra) if (!have.has(String(n).toUpperCase())) { have.add(String(n).toUpperCase()); lib.push({ id: n, label: n, kind: /^(gnd|g|-|−|vss)$/i.test(n) ? "gnd" : /^(5v|vbus|vin)$/i.test(n) ? "v5" : /^(3v3|vcc|vdd|\+)$/i.test(n) ? "v3" : /usb/i.test(n) ? "usb" : "sig" }); }
    return lib;
  }
  const findPin = (p, id) => (p.pins || []).find((x) => x.id.toUpperCase() === String(id).toUpperCase()) || null;
  const nameOf = (p) => p.label || (PARTS[p.type] || PARTS.module).name + (p.value ? " " + p.value : "");
  /* ---------------- the board ---------------- */
  function boardRows(P) {
    const L = P && P.pins && P.pins.layout;
    if (L) return { left: L.left.map((x) => typeof x === "number" ? "GPIO" + x : x), right: L.right.map((x) => typeof x === "number" ? "GPIO" + x : x), usb: L.usb || [] };
    return null;
  }
  function boardHas(P, pin) {
    const R = boardRows(P); if (!R) return /^(GPIO\d+|3V3|5V|GND|RST|USB_NATIVE|USB_UART)$/.test(pin);
    return pin === "GND" || R.left.includes(pin) || R.right.includes(pin) || R.usb.some((u) => u.id === pin);
  }

  /* ---------------- the sketch's pins ---------------- */
  const CALL = /\b(pinMode|digitalWrite|digitalRead|analogRead|analogWrite|analogReadMilliVolts|ledcAttach(?:Pin)?|touchRead|tone|noTone|attachInterrupt|digitalPinToInterrupt|rgbLedWrite|neopixelWrite|Wire\d?\.begin|Wire\d?\.setPins|Serial\d\.begin|Adafruit_NeoPixel\s+\w+|Servo\w*\.attach|\w+\.attach|DHT\s+\w+)\s*\(([^;]*)\)/g;
  const DEF = /^\s*(?:#define\s+([A-Za-z_]\w*)\s+\(?(?:GPIO_NUM_)?(\d{1,2})\)?\s*(?:\/\/.*)?$|(?:static\s+)?(?:const(?:expr)?\s+)?(?:int|uint8_t|byte|unsigned|gpio_num_t|int8_t|uint16_t)\s+([A-Za-z_]\w*)\s*=\s*\(?(?:gpio_num_t\)\s*)?(?:GPIO_NUM_)?(\d{1,2})\)?\s*;)/;
  /** {gpio: [{file, line}]} - the lines that use each GPIO: by number in a pin call, or by a name defined as one (pure) */
  function codeLines(files) {
    const names = {}, out = {};
    const add = (g, file, line) => { if (g == null || g > 48) return; (out[g] = out[g] || []); if (!out[g].some((x) => x.file === file && x.line === line)) out[g].push({ file, line }); };
    for (const f of files || []) String(f.text || "").split(/\r?\n/).forEach((raw) => { const m = DEF.exec(raw); if (m) { const n = m[1] || m[3]; if (/pin|led|button|btn|rgb|gpio|relay|buzzer|sda|scl|rx|tx|servo|data|din|sensor|pot|knob|cs|dc|sck|mosi|miso/i.test(n)) names[n] = +(m[2] || m[4]); } });
    for (const f of files || []) String(f.text || "").split(/\r?\n/).forEach((raw, i) => {
      const L = raw.replace(/\/\/.*$/, ""), m = DEF.exec(raw);
      if (m && names[m[1] || m[3]] != null) add(names[m[1] || m[3]], f.name, i + 1);
      let c; CALL.lastIndex = 0;
      while ((c = CALL.exec(L))) {
        for (const a of c[2].split(",")) {
          const t = a.trim().replace(/^\(?(?:gpio_num_t\)\s*)?(?:GPIO_NUM_)?/, "").replace(/\)$/, "");
          if (/^\d{1,2}$/.test(t)) add(+t, f.name, i + 1); else if (names[t] != null) add(names[t], f.name, i + 1);
          if (!/^(Wire|Serial|ledc|Servo|Adafruit|DHT|\w+\.attach)/.test(c[1])) break;   // the first argument is the pin
        }
      }
    });
    return out;
  }
  const usesWifi = (files) => (files || []).some((f) => /\bWiFi\.(begin|mode|softAP)|AppleMIDI|ESP-NOW|esp_now|BLEDevice|WiFiManager/.test(String(f.text || "")));

  /* ---------------- checks ---------------- */
  function check(w, P, files) {
    const out = []; if (!w) return out;
    const say = (level, msg, wire) => out.push({ level, msg, wire });
    const byId = new Map(w.parts.map((p) => [p.id, p])), pins = (P && P.pins) || {}, short = (P && P.short) || "board";
    const wifi = usesWifi(files), lines = files ? codeLines(files) : null, wiredG = new Set();
    w.wires.forEach((x, i) => {
      for (const e of [x.a, x.b]) {
        if (e.part === "board") { if (!boardHas(P, e.pin)) say("error", `the ${short} has no pin "${e.pin}"`, i); continue; }
        const p = byId.get(e.part); if (!p) { say("error", `wire ${i + 1}: no part "${e.part}" in the parts list`, i); continue; }
        if (!findPin(p, e.pin)) say("warn", `${nameOf(p)} has no pin "${e.pin}"`, i);
      }
      const bEnd = x.a.part === "board" ? x.a : x.b.part === "board" ? x.b : null, other = bEnd === x.a ? x.b : x.a;
      if (!bEnd) return;
      const g = gpioOf(bEnd.pin), op = byId.get(other.part), opin = op && findPin(op, other.pin);
      if (g != null) {
        wiredG.add(g);
        if (pins.taken && pins.taken[g]) say("error", `GPIO${g} is ${pins.taken[g]} on the ${short} - pick another pin`, i);
        else if (pins.usb && pins.usb[g]) say("error", `GPIO${g} is the native USB port's ${pins.usb[g]} - using it cuts that port off`, i);
        else if (pins.serial && pins.serial[g]) say("warn", `GPIO${g} is Serial ${pins.serial[g]} (the UART port's chip) - the Serial Monitor stops working there`, i);
        else if (pins.strapping && pins.strapping[g] != null) say("note", `GPIO${g} is a strapping pin (${pins.strapping[g]}) - nothing may pull it at power-up`, i);
        if (opin && opin.kind === "sig5") say("warn", `${nameOf(op)} ${opin.label} gives 5 V - the ESP32-S3's pins take 3.3 V at most: a level shifter or a divider (10k / 20k)`, i);
        if (opin && (opin.kind === "v5" || opin.kind === "v3" || opin.kind === "gnd")) say("warn", `${nameOf(op)} ${opin.label} is a power pin - wired to GPIO${g}?`, i);
        if (opin && opin.kind === "ain" && pins.adc2 && pins.adc2.includes(g) && wifi) say("warn", `GPIO${g} is on ADC2, which does not read while Wi-Fi is on - use GPIO1-10 (ADC1) for ${nameOf(op)}`, i);
        if (op && op.type === "led" && opin && opin.id === "A") say("warn", `${nameOf(op)} straight on GPIO${g} - put a resistor (220-330 Ω) in the wire`, i);
      } else if (bEnd.pin === "3V3" && opin && opin.kind === "v5") say("note", `${nameOf(op)} ${opin.label} wants 5 V - on 3V3 it may not work`, i);
      else if (bEnd.pin === "5V" && opin && opin.kind === "v3") say("warn", `${nameOf(op)} ${opin.label} is a 3.3 V part - 5 V can damage it (use 3V3)`, i);
      else if (bEnd.pin === "USB_NATIVE" && op && op.type === "usb-device") say("warn", `${nameOf(op)} straight on the native USB port: it needs 5 V from that port - the Freenove Lite is not known to give it there. A powered USB hub between them (or a USB-A socket wired to 5V / GND / GPIO19 / 20) is the safe way`, i);
    });
    for (const p of w.parts) {
      const gp = p.pins.find((x) => x.kind === "gnd"); if (!gp) continue;
      const wired = w.wires.some((x) => (x.a.part === p.id && findPin(p, x.a.pin) === gp) || (x.b.part === p.id && findPin(p, x.b.pin) === gp));
      if (!wired && p.type !== "resistor") say("warn", `${nameOf(p)}: its ${gp.label} is not wired - every part needs GND`);
    }
    if (lines) {
      const onBoard = new Set(((pins.onBoard || []).map((o) => o.gpio)));
      for (const g of wiredG) if (!lines[g]) say("warn", `GPIO${g} is wired, but the sketch never uses pin ${g}`);
      for (const g of Object.keys(lines).map(Number)) if (!wiredG.has(g) && !onBoard.has(g)) say("note", `the sketch uses pin ${g} (line ${lines[g].map((x) => x.line).join(", ")}) - nothing is wired to it`);
    }
    return out;
  }

  /* ---------------- the picture ---------------- */
  const SIG = ["#2f9bff", "#7ad7ff", "#18c37e", "#d46bff", "#ff6b9a", "#00c2c7", "#c4d000", "#9b8cff"];   // no reds / oranges - those are 5 V / 3.3 V
  function wireColor(x, w, i) {
    const pins = [x.a, x.b].map((e) => e.part === "board" ? { kind: e.pin === "5V" ? "v5" : e.pin === "3V3" ? "v3" : e.pin === "GND" ? "gnd" : /^USB/.test(e.pin) ? "usb" : "sig" } : (findPin(w.parts.find((p) => p.id === e.part) || { pins: [] }, e.pin) || { kind: "sig" }));
    const k = x.kind === "usb" || pins.some((p) => p.kind === "usb") ? "usb" : pins.some((p) => p.kind === "gnd") ? "gnd" : pins.some((p) => p.kind === "v5") ? "v5" : pins.some((p) => p.kind === "v3" || p.kind === "pwr") ? "v3" : "sig";
    return { k, c: k === "usb" ? "#8d97a3" : k === "gnd" ? "#3a3a3a" : k === "v5" ? "#e53935" : k === "v3" ? "#ff9800" : SIG[i % SIG.length], wd: k === "usb" ? 5 : 2.4 };
  }
  /** where everything goes: the board in the middle, parts on the side of the pins they use (further out = further from the board),
   *  USB / power parts under it (pure) */
  function layout(w, P, mode) {
    const R = boardRows(P) || { left: [], right: [], usb: [{ id: "USB_NATIVE", label: "USB" }] };
    const used = new Set(); w.wires.forEach((x) => [x.a, x.b].forEach((e) => { if (e.part === "board") used.add(e.pin); }));
    if (!boardRows(P)) for (const pin of used) if (!/^USB/.test(pin) && !R.left.includes(pin) && !R.right.includes(pin)) (R.left.length <= R.right.length ? R.left : R.right).push(pin);
    const block = mode === "block", PITCH = block ? 26 : 18, BW = block ? 170 : 150, top = block ? 40 : 64;
    // the real pin places first - the parts' sides come from them
    const real = {};
    R.left.forEach((p, i) => { real[p] = { y: top + i * 18, side: -1 }; });
    R.right.forEach((p, i) => { if (!real[p] || p === "GND") real[p] = { y: top + i * 18, side: 1 }; });
    R.usb.forEach((u) => { real[u.id] = { y: 1e4, side: 0 }; });
    const boardPins = (id) => w.wires.flatMap((x) => x.a.part === id && x.b.part === "board" ? [x.b.pin] : x.b.part === id && x.a.part === "board" ? [x.a.pin] : []).filter((q) => real[q]);
    const adj = new Map(w.parts.map((p) => [p.id, new Set()])), side = {}, depth = {}, ys = {};
    w.wires.forEach((x) => { if (adj.has(x.a.part) && adj.has(x.b.part)) { adj.get(x.a.part).add(x.b.part); adj.get(x.b.part).add(x.a.part); } });
    const sideFrom = (pins) => pins.reduce((t, q) => t + real[q].side, 0) >= 0 ? 1 : -1;
    for (const p of w.parts) {   // 1: the parts on GPIOs / USB sockets
      const mine = boardPins(p.id), g = mine.filter((q) => /^GPIO/.test(q)), u = mine.filter((q) => real[q].side === 0);
      if (u.length && u.length >= g.length) { side[p.id] = 0; depth[p.id] = 1; ys[p.id] = 0; }
      else if (g.length) { side[p.id] = sideFrom(g); depth[p.id] = 1; ys[p.id] = g.reduce((t, q) => t + real[q].y, 0) / g.length; }
    }
    for (let k = 0; k < 6; k++) for (const p of w.parts) if (side[p.id] == null) for (const n of adj.get(p.id)) if (side[n] != null) { side[p.id] = side[n]; depth[p.id] = depth[n] + 1; ys[p.id] = ys[n] + 1; break; }   // 2: their neighbours
    for (const p of w.parts) if (side[p.id] == null) {   // 3: power only
      const mine = boardPins(p.id);
      if (/usb|power|hub/.test(p.type) || !mine.length) { side[p.id] = 0; depth[p.id] = 1; ys[p.id] = 0; }
      else { side[p.id] = sideFrom(mine); depth[p.id] = 1; ys[p.id] = mine.reduce((t, q) => t + real[q].y, 0) / mine.length; }
    }
    // the board's pin rows: all of them as they are, or (block) only those in use, each on the side of the parts that use it
    let left, right; const pinXY = {};
    if (!block) { left = R.left.slice(); right = R.right.slice(); }
    else {
      left = []; right = [];
      for (const s of [-1, 1]) {
        const list = s < 0 ? left : right;
        w.parts.filter((p) => side[p.id] === s).sort((a, b) => ys[a.id] - ys[b.id]).forEach((p) => {
          const at = (q) => { const x = w.wires.find((y) => (y.a.part === p.id && y.b.part === "board" && y.b.pin === q) || (y.b.part === p.id && y.a.part === "board" && y.a.pin === q)); const e = x && (x.a.part === p.id ? x.a : x.b); const k = e ? p.pins.findIndex((z) => z.id.toUpperCase() === e.pin.toUpperCase()) : 99; return k < 0 ? 99 : k; };
          const mine = boardPins(p.id).filter((q) => real[q].side !== 0).sort((a, b) => at(a) - at(b));   // the part's own pin order - no crossings
          for (const q of mine) if (!list.includes(q) && !(/^GPIO/.test(q) && (s < 0 ? right : left).includes(q))) list.push(q);
        });
      }
    }
    const rows = Math.max(left.length, right.length, 3);
    const usb = R.usb.filter((u) => !block || used.has(u.id)), BH = top + rows * PITCH + (usb.length ? 44 : 14);
    left.forEach((p, i) => { pinXY[p + "@-1"] = { x: 0, y: top + i * PITCH, side: -1 }; });
    right.forEach((p, i) => { pinXY[p + "@1"] = { x: BW, y: top + i * PITCH, side: 1 }; });
    usb.forEach((u, i) => { pinXY[u.id + "@0"] = { x: BW / 2 + (i - (usb.length - 1) / 2) * 70, y: BH, side: 0 }; });
    if (block) for (const p of w.parts) if (side[p.id] !== 0) { const g = boardPins(p.id).map((q) => pinXY[q + "@" + side[p.id]]).filter(Boolean); if (g.length) ys[p.id] = g.reduce((t, q) => t + q.y, 0) / g.length + (depth[p.id] - 1); }
    const PW = block ? 150 : 140, GAP = block ? 110 : 120, box = {};
    const hOf = (p) => 30 + Math.max(1, (p.pins || []).length) * 16;
    for (const s of [-1, 1]) for (let d = 1; d <= 6; d++) {
      let y = -1e9;
      if (d > 1) for (const p of w.parts) if (side[p.id] === s && depth[p.id] === d) for (const n of adj.get(p.id)) if (box[n] && depth[n] === d - 1) { ys[p.id] = box[n].y + box[n].h / 2; break; }
      w.parts.filter((p) => side[p.id] === s && depth[p.id] === d).sort((a, b) => ys[a.id] - ys[b.id]).forEach((p) => {
        const h = hOf(p); const y0 = Math.max(ys[p.id] - h / 2, y + 14, -20); y = y0 + h;
        box[p.id] = { x: s < 0 ? -(GAP + PW) * d : BW + GAP * d + PW * (d - 1), y: y0, w: PW, h, side: s };
      });
    }
    const bottom = w.parts.filter((p) => side[p.id] === 0).sort((a, b) => depth[a.id] - depth[b.id]);
    const bw = (p) => Math.max(130, p.pins.length * 76);
    let bx = BW / 2 - (bottom.reduce((t, p) => t + bw(p) + 40, 0) - 40) / 2;
    bottom.forEach((p) => { box[p.id] = { x: bx, y: BH + 80 + (depth[p.id] - 1) * 30, w: bw(p), h: 62, side: 0 }; bx += bw(p) + 40; });
    // a pin that goes on to a part further out sits on the part's OUTER edge (a resistor's far end -> its LED)
    const outer = new Set();
    w.wires.forEach((x) => { if (x.a.part === "board" || x.b.part === "board" || side[x.a.part] == null || side[x.a.part] !== side[x.b.part] || side[x.a.part] === 0) return;
      if (depth[x.a.part] < depth[x.b.part]) outer.add(x.a.part + "." + x.a.pin.toUpperCase()); else if (depth[x.b.part] < depth[x.a.part]) outer.add(x.b.part + "." + x.b.pin.toUpperCase()); });
    return { BW, BH, top, PITCH, left, right, usb, pinXY, box, block, side, outer };
  }
  /** a board pin's place for a wire to a part on side s (block mode may have GND / 3V3 on both sides) */
  function boardXY(L, pin, s) { return L.pinXY[pin + "@" + s] || L.pinXY[pin + "@1"] || L.pinXY[pin + "@-1"] || L.pinXY[pin + "@0"] || null; }
  function partPinXY(L, p, pin) {
    const b = L.box[p.id]; if (!b) return null;
    const i = Math.max(0, p.pins.findIndex((x) => x.id.toUpperCase() === String(pin).toUpperCase()));
    if (b.side === 0) return { x: b.x + b.w / (p.pins.length + 1) * (i + 1), y: b.y, nx: 0, ny: -1 };
    const out = L.outer && L.outer.has(p.id + "." + String(pin).toUpperCase()), inward = out ? b.side : -b.side;
    return { x: inward > 0 ? b.x + b.w : b.x, y: b.y + 30 + i * 16, nx: inward, ny: 0, out };
  }
  /** the picture as an SVG string (pure) - mode "board" (the default) or "block" */
  function svg(w, P, o) {
    if (!w) return "";
    const mode = (o && o.mode) === "block" ? "block" : "board", L = layout(w, P, mode), byId = new Map(w.parts.map((p) => [p.id, p]));
    const xs = [0, L.BW], ys = [0, L.BH + 20];
    for (const b of Object.values(L.box)) { xs.push(b.x - 10, b.x + b.w + 10); ys.push(b.y - 10, b.y + b.h + 30); }
    const x0 = Math.min(...xs) - 70, x1 = Math.max(...xs) + 70, y0 = Math.min(...ys) - 40, y1 = Math.max(...ys) + 20;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" class="wiring wiring-${mode}" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" width="${Math.round(x1 - x0)}" height="${Math.round(y1 - y0)}" font-family="system-ui,Segoe UI,Arial" font-size="11">`;
    s += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="#14171c"/>`;
    if (w.title) s += `<text x="${x0 + 12}" y="${y0 + 20}" fill="#e8eaed" font-size="14" font-weight="600">${esc(w.title)}</text>`;
    // the board (drawn over the wires that pass behind it)
    const bn = (P && P.short) || "Board"; const head = s; s = "";
    if (mode === "board") {
      s += `<rect x="${L.BW / 2 - 40}" y="-22" width="80" height="30" rx="3" fill="#1d1d1d" stroke="#555"/><path d="M${L.BW / 2 - 28} -2 v-12 h12 v10 h10 v-10 h10 v10 h10 v-12" fill="none" stroke="#b8b8b8" stroke-width="2"/>`;
      s += `<rect x="0" y="0" width="${L.BW}" height="${L.BH}" rx="6" fill="#0c0c0c" stroke="#4b4b4b" stroke-width="2"/><rect x="28" y="${L.top - 50}" width="${L.BW - 56}" height="${Math.min(150, L.BH * 0.32)}" rx="3" fill="#bfc3c7" stroke="#888"/><text x="${L.BW / 2}" y="${L.top - 16}" text-anchor="middle" fill="#333" font-size="10" font-weight="700">ESP32-S3</text>`;
      s += `<text x="${L.BW / 2}" y="${L.top + 120}" text-anchor="middle" fill="#ddd" font-size="10" font-weight="700">${esc(bn)}</text>`;
    } else s += `<rect x="0" y="0" width="${L.BW}" height="${L.BH}" rx="8" fill="#1f2630" stroke="#5c6b7d" stroke-width="1.5"/><text x="${L.BW / 2}" y="20" text-anchor="middle" fill="#e8eaed" font-size="12" font-weight="600">${esc(bn)}</text>`;
    const pinDot = (pin, xy) => {
      const g = gpioOf(pin), lab = g != null ? (mode === "board" ? String(g) : "GPIO" + g) : pin, pw = pin === "5V" ? "#e53935" : pin === "3V3" ? "#ff9800" : pin === "GND" ? "#888" : "#d6b656";
      const tx = xy.side < 0 ? xy.x + 9 : xy.x - 9, anchor = xy.side < 0 ? "start" : "end";
      return `<g class="wpin" data-pin="${esc(pin)}"${g != null ? ` data-gpio="${g}"` : ""}><circle cx="${xy.x}" cy="${xy.y}" r="4" fill="#111" stroke="${pw}" stroke-width="2"/><text x="${tx}" y="${xy.y + 4}" text-anchor="${anchor}" fill="${g != null ? "#cfd3d8" : pw}" font-size="${mode === "board" ? 9.5 : 11}">${esc(lab)}</text></g>`;
    };
    L.left.forEach((p) => { s += pinDot(p, L.pinXY[p + "@-1"]); });
    L.right.forEach((p) => { s += pinDot(p, L.pinXY[p + "@1"]); });
    L.usb.forEach((u, k) => { const q = L.pinXY[u.id + "@0"]; s += `<g class="wpin" data-pin="${u.id}"><rect x="${q.x - 18}" y="${q.y - 12}" width="36" height="16" rx="5" fill="#9aa1a8" stroke="#ddd"/><text x="${q.x}" y="${q.y + 18 + k * 11}" text-anchor="middle" fill="#aeb6bf" font-size="9">${esc(u.label)}</text></g>`; });
    const boardSvg = s; s = head;
    // wires (under the parts)
    let wl = "";
    w.wires.forEach((x, i) => {
      const other = (e) => (e === x.a ? x.b : x.a).part, sOf = (e) => L.side[other(e)] != null ? L.side[other(e)] : 1;
      const end = (e) => { if (e.part !== "board") return byId.get(e.part) ? partPinXY(L, byId.get(e.part), e.pin) : null; const q = boardXY(L, e.pin, sOf(e)); return q ? Object.assign({}, q, { nx: q.side, ny: q.side === 0 ? 1 : 0 }) : null; };
      const A = end(x.a), B = end(x.b); if (!A || !B) return;
      const C = wireColor(x, w, i), k = A.ny === -1 && B.ny === -1 ? 34 + Math.abs(B.x - A.x) * 0.08 : Math.max(40, Math.abs(B.x - A.x) * 0.45, Math.abs(B.y - A.y) * 0.3);
      const d = mode === "block" ? `M${A.x} ${A.y} L${A.x + A.nx * 24} ${A.y + A.ny * 24} L${B.x + B.nx * 24} ${B.y + B.ny * 24} L${B.x} ${B.y}` : `M${A.x} ${A.y} C${A.x + A.nx * k} ${A.y + A.ny * k} ${B.x + B.nx * k} ${B.y + B.ny * k} ${B.x} ${B.y}`;
      const gA = x.a.part === "board" ? gpioOf(x.a.pin) : null, gB = x.b.part === "board" ? gpioOf(x.b.pin) : null, g = gA != null ? gA : gB;
      wl += `<g class="wwire" data-w="${i}"${g != null ? ` data-gpio="${g}"` : ""}><path d="${d}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="${C.wd + 2.5}"/><path class="wcore" d="${d}" fill="none" stroke="${C.c}" stroke-width="${C.wd}" stroke-linecap="round"/><path class="whit" d="${d}" fill="none" stroke="#fff" stroke-opacity="0.001" stroke-width="12"/>`;   // whit: easy to hover
      wl += `<title>${esc((x.a.part === "board" ? x.a.pin : x.a.part + "." + x.a.pin) + " → " + (x.b.part === "board" ? x.b.pin : x.b.part + "." + x.b.pin) + (x.label ? " - " + x.label : ""))}</title></g>`;
    });
    s += wl + boardSvg;
    // parts
    for (const p of w.parts) {
      const b = L.box[p.id]; if (!b) continue;
      const fill = p.type === "led" ? "#2b2f1f" : p.type === "usb-device" ? "#232a3a" : "#262b33";
      s += `<g class="wpart" data-part="${esc(p.id)}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="7" fill="${fill}" stroke="#6b7684"/>`;
      if (p.type === "led") s += `<circle cx="${b.x + b.w - 16}" cy="${b.y + 14}" r="7" fill="${esc(p.color || "#ff3b3b")}" stroke="#fff" stroke-opacity=".5"/>`;
      if (p.type === "resistor") s += `<rect x="${b.x + b.w - 40}" y="${b.y + 9}" width="28" height="9" rx="4" fill="#d9b77c"/><path d="M${b.x + b.w - 34} ${b.y + 9}v9M${b.x + b.w - 28} ${b.y + 9}v9M${b.x + b.w - 20} ${b.y + 9}v9" stroke="#7a3d17" stroke-width="2"/>`;
      s += `<text x="${b.x + 8}" y="${b.y + (b.side === 0 ? 42 : 17)}" fill="#eef1f4" font-size="11.5" font-weight="600">${esc(nameOf(p).slice(0, b.side === 0 ? 40 : 22))}</text>`;
      if (p.label && p.type !== "module") s += `<text x="${b.x + 8}" y="${b.y + b.h + 13}" fill="#8792a0" font-size="9.5">${esc(((PARTS[p.type] || {}).name || "") + (p.value ? " · " + p.value : ""))}</text>`;
      p.pins.forEach((pn) => {
        const q = partPinXY(L, p, pn.id); if (!q) return;
        const col = pn.kind === "v5" ? "#e53935" : pn.kind === "v3" || pn.kind === "pwr" ? "#ff9800" : pn.kind === "gnd" ? "#888" : pn.kind === "usb" ? "#aeb6bf" : "#d6b656";
        s += b.side === 0 ? `<rect x="${q.x - 6}" y="${q.y - 4}" width="12" height="8" rx="2" fill="${col}"/><text x="${q.x}" y="${q.y + 15}" text-anchor="middle" fill="#cfd3d8" font-size="9">${esc(pn.label)}</text>`
          : `<circle cx="${q.x}" cy="${q.y}" r="3.5" fill="${col}"/><text x="${q.nx > 0 ? q.x - 7 : q.x + 7}" y="${q.y + 3.5}" text-anchor="${q.nx > 0 ? "end" : "start"}" fill="#cfd3d8" font-size="9.5">${esc(pn.label)}</text>`;
      });
      s += `</g>`;
    }
    return s + `</svg>`;
  }

  /* ---------------- the lists ---------------- */
  const endTxt = (w, e) => e.part === "board" ? `<b>${esc(e.pin)}</b>` : `${esc(nameOf(w.parts.find((p) => p.id === e.part) || { type: "module", label: e.part }))} <span class="wdim">${esc(e.pin)}</span>`;
  function tableHtml(w) {
    if (!w || !w.wires.length) return "";
    return `<table class="wtable"><tr><th></th><th>from</th><th>to</th><th>what</th></tr>` + w.wires.map((x, i) => { const C = wireColor(x, w, i); return `<tr data-w="${i}"><td><span class="wsw" style="background:${C.c}"></span></td><td>${endTxt(w, x.a)}</td><td>${endTxt(w, x.b)}</td><td>${esc(x.label || ({ v5: "5 V", v3: "3.3 V", gnd: "ground", usb: "USB cable" }[C.k] || "signal"))}</td></tr>`; }).join("") + `</table>`;
  }
  function bomHtml(w) {
    if (!w || !w.parts.length) return "";
    const g = new Map();
    for (const p of w.parts) { const k = p.type + "|" + (p.value || "") + "|" + (p.type === "resistor" || p.type === "led" ? "" : p.label); const e = g.get(k) || { n: 0, p }; e.n++; g.set(k, e); }
    return `<ul class="wbom">` + [...g.values()].map((e) => `<li><b>${e.n} ×</b> ${esc(nameOf(e.p))}${e.p.label && e.p.type !== "module" ? ` <span class="wdim">(${esc((PARTS[e.p.type] || {}).name || "")}${e.p.value ? ", " + esc(e.p.value) : ""})</span>` : ""}${e.p.note ? ` - <span class="wdim">${esc(e.p.note)}</span>` : ""}</li>`).join("") + `<li><b>1 ×</b> board + jumper wires</li></ul>`;
  }
  function checksHtml(list) {
    if (!list || !list.length) return `<div class="wok">✓ No wiring problems found</div>`;
    return `<ul class="wchecks">` + list.map((c) => `<li class="w${c.level}"${c.wire != null ? ` data-w="${c.wire}"` : ""}>${c.level === "error" ? "⛔" : c.level === "warn" ? "⚠" : "ℹ"} ${esc(c.msg)}</li>`).join("") + `</ul>`;
  }
  /** a block for the file / the LLM: the wiring as tidy JSON (pure) */
  function toJson(w) {
    if (!w) return "";
    return JSON.stringify({ title: w.title || undefined, board: w.board || undefined, parts: w.parts.map((p) => Object.assign({ id: p.id, type: p.type }, p.label ? { label: p.label } : {}, p.value ? { value: p.value } : {}, p.color ? { color: p.color } : {}, p.given.length ? { pins: p.given } : {}, p.note ? { note: p.note } : {})),
      wires: w.wires.map((x) => Object.assign({ from: (x.a.part + "." + x.a.pin), to: (x.b.part + "." + x.b.pin) }, x.kind ? { kind: x.kind } : {}, x.label ? { label: x.label } : {})), notes: w.notes.length ? w.notes : undefined }, null, 2) + "\n";
  }

  root.H3Wiring = Object.assign(root.H3Wiring || {}, { PARTS, ALIAS, typeOf, boardPin, parse, norm, pinsOf, check, codeLines, usesWifi, layout, svg, tableHtml, bomHtml, checksHtml, toJson, wireColor });
  if (typeof module !== "undefined" && module.exports) module.exports = root.H3Wiring;
})(typeof window !== "undefined" ? window : globalThis);
