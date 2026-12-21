// bitGen Studio — ✨ the LLM writes and fixes Arduino sketches (3.264.0): step 4 of the ESP32 / Arduino IDE (claude/PROPOSAL-ESP32-IDE.md
// B4). bitGen's own LLM (lib/llmChat.complete - the loaded local model, a pod or an API source, as the rest of the app) gets the
// sketch's files, the board's facts (lib/boardProfiles.js: its pins, LEDs, BOOT, the pins that are not free, where Serial goes), the
// installed libraries and - for ✨ Fix - the compile errors; it answers with whole files. Nothing is written here: the page shows
// the changes and the user applies them (then ✓ Verify runs). Mounted by routes/arduino.js; the page is ext/codedock/cdsketchai.js.
//
//   fix(name, {fqbn, profile, problems, log})   -> the job; its result {mode, files [{name, text}], why, libraries, raw}
//   write(name, {fqbn, profile, ask})          -> the job (the open sketch rewritten / extended to do what was asked)
//   boardText(profile, fqbn) / prompt(...) / parseAnswer(text, main, existing) are pure (boardText reads the profile table only)
"use strict";
const PROF = require("./boardProfiles");
const A = () => require("./arduino");
const bad = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });
let completeFn = null; function setComplete(f) { completeFn = f; }   // tests

const RULES = `You are an expert Arduino / ESP32 programmer working inside bitGen Studio's sketch editor. The sketch is compiled with
arduino-cli for the board described below. Rules:
- Write complete, compiling C++ for the Arduino core of that board (for ESP32: the Espressif arduino-esp32 core, version 3.x API -
  ledcAttach(pin, freq, bits) / ledcWrite(pin, duty), rgbLedWrite(pin, r, g, b), WiFi.h, etc.). No placeholders like "..." or
  "rest of the code unchanged" - every file you send is the WHOLE new file.
- Use only the pins the board facts say are free (or its own LEDs / button). Never use pins listed as not free.
- Prefer the libraries already installed; if the sketch needs another library, name it EXACTLY as it is called in the Arduino Library
  Manager on the LIBRARIES line.
- Keep the user's own code and comments unless they are the problem; change as little as needed when fixing.
Answer in exactly this shape:
WHY: one or two short lines saying what you changed / why it failed
LIBRARIES: names to install from the Library Manager, comma separated - or none
FILE: <file name>
\`\`\`cpp
<the whole file>
\`\`\`
(one FILE: block per file you change or add; files you do not change are left out; the main file is <sketch name>.ino)`;
// 3.483.0: 🔌 the wiring - asked for with ✨ Write and ✨ New project (not with ✨ Fix); drawn by ext/codedock/cdwiring.js
const WIRING_RULES = `Then the WIRING - one \`\`\`wiring block of JSON listing everything wired to the board, with the SAME pin numbers as the code:
\`\`\`wiring
{"title": "short title", "board": "<the board's id from the board facts, e.g. freenove-s3-lite>",
 "parts": [{"id": "r1", "type": "resistor", "value": "220 Ω"}, {"id": "led1", "type": "led", "label": "status LED", "color": "green"}],
 "wires": [{"from": "board.GPIO5", "to": "r1.1"}, {"from": "r1.2", "to": "led1.A"}, {"from": "led1.K", "to": "board.GND"}],
 "notes": ["anything about power, cables or safety the user must know"]}
\`\`\`
Part types and their pin names: led (A, K) · resistor (1, 2) · button (1, 2) · pot (VCC, W, GND) · ldr (1, 2) · buzzer (+, -) · servo (PWR, SIG,
GND) · relay (VCC, IN, GND) · ws2812 (5V, DIN, GND) · oled-i2c (VCC, GND, SCL, SDA) · i2c-sensor (VCC, GND, SCL, SDA) · dht22 (VCC, DATA, GND) ·
midi-in (VCC, OUT, GND, DIN) · midi-out (VCC, IN, GND, DIN) · usb-device (USB) · usb-hub (UP, D1, D2, PWR) · power-bank (USB, USB2) ·
usb-a-socket (VBUS, DM, DP, GND) · battery (+, -) · module (anything else - list its pin names in "pins": ["VCC", "TX", …]).
Board pins: GPIO<n>, 3V3, 5V, GND, RST, USB_NATIVE (the board's native USB-C socket), USB_UART (its UART USB-C socket).
Wire every part's GND. A USB device (a USB-MIDI keyboard, a USB stick) goes by USB cable - to the board's USB_NATIVE through a powered USB hub
(the board's native port is not known to give 5 V). The board's own LEDs / BOOT button need no wires.`;

/** the board's facts for the prompt (pure - from the profile table) */
function boardText(profileId, fqbn) {
  const P = PROF.byId(profileId);
  if (!P) return `Board id (FQBN): ${fqbn || "(not picked)"}.`;
  const port = Object.keys(P.ports).find((k) => PROF.fqbnFor(P, k) === fqbn) || P.defaultPort, x = P.pins;
  const free = x.headers.filter((g) => !x.taken[g] && !x.usb[g] && !x.serial[g] && !x.onBoard.some((o) => o.gpio === g)).sort((a, b) => a - b);
  return [`Board: ${P.name} (${P.model}) - ${P.chip}, ${P.flashMB} MB flash, ${P.psram} PSRAM. Board id: ${fqbn || PROF.fqbnFor(P, port)}.`,
    `On the board: ${x.onBoard.map((o) => `GPIO${o.gpio} = ${o.what}`).join("; ")}.`,
    `The blue LED: digitalWrite(${x.led}, HIGH) = on. The RGB LED (WS2812 on GPIO${x.rgb}): rgbLedWrite(${x.rgb}, r, g, b) (LED_BUILTIN on this board means the RGB LED, not the blue one). BOOT button: GPIO${x.boot}, INPUT_PULLUP, reads LOW while pressed.`,
    `NOT free (never use): ${Object.keys(x.taken).map((g) => `GPIO${g} (${x.taken[g]})`).join(", ")}, ${Object.keys(x.usb).map((g) => `GPIO${g} (USB ${x.usb[g]})`).join(", ")}, ${Object.keys(x.serial).map((g) => `GPIO${g} (Serial ${x.serial[g]})`).join(", ")}.`,
    `Strapping pins (fine after boot, nothing pulling them at power-up): ${Object.keys(x.strapping).map((g) => "GPIO" + g).join(", ")}. JTAG pins (free unless debugging): ${x.jtag.map((g) => "GPIO" + g).join(", ")}.`,
    `Free GPIOs: ${free.join(", ")}. Touch: T1-T14 on GPIO1-14. ADC1: GPIO1-10 (use these for analogRead with Wi-Fi on); ADC2 (GPIO11-20) does not read while Wi-Fi is on.`,
    `This upload goes through its ${P.ports[port].label}: ${P.ports[port].serial} - Serial.begin(115200).`].join("\n");
}
/** the messages for the LLM (pure) */
function prompt(mode, sk, board, o) {
  const files = (sk.files || []).map((f) => `FILE: ${f.name}\n\`\`\`cpp\n${String(f.text).slice(0, 24000)}\n\`\`\``).join("\n\n");
  const libs = (o.libraries || []).length ? `Installed libraries: ${o.libraries.slice(0, 80).join(", ")}.` : "No extra libraries installed yet.";
  let user = `${board}\n${libs}\n\nThe sketch "${sk.name}" now:\n${files}\n\n`;
  if (mode === "fix") {
    const probs = (o.problems || []).slice(0, 30).map((p) => `${p.file}:${p.line}${p.col ? ":" + p.col : ""}: ${p.kind}: ${p.msg}`).join("\n");
    user += `It does not compile (or the board check warned). The problems:\n${probs || "(none listed)"}\n` + (o.log ? `\nThe end of the compiler's output:\n${String(o.log).slice(-3000)}\n` : "") + `\nFix it.`;
  } else user += (o.wiring ? `The wiring now:\n\`\`\`wiring\n${String(o.wiring).slice(0, 6000)}\n\`\`\`\n\n` : "") + `What the user wants the sketch to do now:\n${String(o.ask || "").slice(0, 4000)}\n\nWrite it (change the sketch above; keep what still fits), then the whole wiring as it should be.`;
  return [{ role: "system", content: mode === "fix" ? RULES : RULES + "\n" + WIRING_RULES }, { role: "user", content: user }];
}
const SRC = /^[A-Za-z0-9_][\w.-]*\.(ino|h|hpp|cpp|c)$/;
/** the LLM's answer -> {why, libraries, files [{name, text}]} - files named by "FILE: x" (or the fence's own name); a single unnamed
 *  C / C++ block = the main .ino; files that did not change are left out (pure) */
function parseAnswer(text, main, existing) {
  const t = String(text || "").replace(/\r\n/g, "\n"), out = [], seen = new Set(), had = new Map((existing || []).map((f) => [f.name, f.text]));
  const why = ((/^\s*WHY:\s*(.+)$/im.exec(t) || [])[1] || "").trim().slice(0, 400);
  const libLine = ((/^\s*LIBRARIES:\s*(.+)$/im.exec(t) || [])[1] || "").trim();
  const libraries = /^(none|-|n\/a|no)\.?$/i.test(libLine) ? [] : libLine.split(/\s*,\s*/).map((x) => x.replace(/^["'`]|["'`.]$/g, "").trim()).filter((x) => /^[\w .+-]{2,60}$/.test(x)).slice(0, 8);
  const re = /```([^\n`]*)\n([\s\S]*?)```/g; let m; const blocks = [];
  while ((m = re.exec(t))) {
    const before = t.slice(Math.max(0, m.index - 240), m.index).split("\n").map((l) => l.trim()).filter(Boolean).slice(-2);
    let name = ""; const info = m[1].trim();
    const fromInfo = info.split(/\s+/).map((w) => w.replace(/^(title|file(name)?)=/i, "").replace(/["']/g, "")).find((w) => SRC.test(w));
    if (fromInfo) name = fromInfo;
    for (let i = before.length - 1; !name && i >= 0; i--) { const h = /(?:FILE:\s*)?\**`?([A-Za-z0-9_][\w.-]*\.(?:ino|h|hpp|cpp|c))`?\**:?\s*$/i.exec(before[i]); if (h) name = h[1]; }
    blocks.push({ name, info, text: m[2].replace(/\s+$/, "") + "\n" });
  }
  const named = blocks.filter((b) => b.name), code = blocks.filter((b) => !b.name && /^(cpp|c\+\+|c|arduino|ino|)$/i.test(b.info) && /\b(setup|loop)\s*\(|#include|void\s+\w+\s*\(/.test(b.text));
  if (!named.length && code.length) named.push(Object.assign(code.sort((a, b) => b.text.length - a.text.length)[0], { name: main }));
  for (const b of named) {
    let n = b.name; if (/\.ino$/i.test(n) && n !== main && !had.has(n)) n = main;   // the LLM renamed the main file
    if (!SRC.test(n) || seen.has(n)) continue; seen.add(n);
    if (had.get(n) === b.text) continue;
    out.push({ name: n, text: b.text });
  }
  return { why, libraries, files: out, wiring: require("./arduinoWiring").blockOf(t) };   // 3.483.0
}

async function run(mode, name, o) {
  const sk = A().read(name), main = name + ".ino";
  const lb = A().lastBoard() || {}, fqbn = o.fqbn || lb.fqbn || "", profile = o.profile !== undefined ? o.profile : (o.fqbn ? null : lb.profile);
  if (mode === "write" && !String(o.ask || "").trim()) throw bad("say what the sketch should do");
  let libraries = []; try { libraries = (await require("./arduinoLibs").installed()).libraries.map((l) => l.name); } catch (e) { libraries = []; }
  let wiring = ""; if (mode === "write") try { const r = require("./arduinoWiring").read(name); if (r.wiring) wiring = JSON.stringify(r.wiring); } catch (e) { /* none */ }
  const msgs = prompt(mode, sk, boardText(profile, fqbn), { problems: o.problems, log: o.log, ask: o.ask, libraries, wiring });
  return A().startJob((mode === "fix" ? "✨ Fix " : "✨ Write ") + name, async (log) => {
    log(`[ai] asking the LLM to ${mode === "fix" ? "fix" : "write"} ${name}${PROF.byId(profile) ? " for the " + PROF.byId(profile).short : ""}…`);
    const llm = completeFn || ((y) => require("./llmChat").complete(require("./core"), y));
    const t0 = Date.now();
    const r = await llm({ messages: msgs, temperature: mode === "fix" ? 0.2 : 0.4, max_tokens: 12000 });
    if (!r || !r.ok) throw new Error("the LLM did not answer" + (r && r.error ? ": " + r.error : "") + " - is a model loaded (prompt docker ▸ LLM)?");
    const a = parseAnswer(r.text, main, sk.files);
    log(`[ai] answered in ${Math.round((Date.now() - t0) / 1000)} s - ${a.files.length ? a.files.map((f) => f.name).join(", ") + " changed" : "no file changed"}${a.libraries.length ? " · needs " + a.libraries.join(", ") : ""}`);
    if (a.why) log("[ai] " + a.why);
    return Object.assign(a, { mode, name, raw: a.files.length ? "" : String(r.text || "").slice(0, 4000) });
  });
}
/* 3.483.0: ✨ a NEW project from a description - the LLM names it (NAME:), writes its files and its wiring; nothing is made here: the
 * page shows it and ✓ Create makes the sketch (POST /api/arduino/sketches + sketch + wiring). */
const NEW_HEAD = `Start a NEW sketch. First line of your answer: NAME: <a short sketch name - letters, digits and _ only, e.g. WifiMidiAdapter>.`;
/** a free sketch name from the LLM's NAME: line (pure but for the taken() check) */
function nameFrom(text, taken) {
  let n = ((/^\s*NAME:\s*([^\n]+)$/im.exec(String(text || "")) || [])[1] || "").replace(/\.ino$/i, "").replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^[_-]+|[_-]+$/g, "").slice(0, 40) || "NewProject";
  if (!/^[A-Za-z0-9]/.test(n)) n = "P" + n;
  let k = 1, out = n; while (taken && taken(out) && k < 99) out = n + "_" + (++k);
  return out;
}
function newProject(o) {
  const ask = String((o && o.ask) || "").trim(); if (!ask) throw bad("say what the project should do");
  const lb = A().lastBoard() || {}, fqbn = o.fqbn || lb.fqbn || "", profile = o.profile !== undefined && o.profile !== null ? o.profile : (o.fqbn ? null : lb.profile || "freenove-s3-lite");
  return A().startJob("✨ New project", async (log) => {
    let libraries = []; try { libraries = (await require("./arduinoLibs").installed()).libraries.map((l) => l.name); } catch (e) { libraries = []; }
    const board = boardText(profile, fqbn), libs = libraries.length ? `Installed libraries: ${libraries.slice(0, 80).join(", ")}.` : "No extra libraries installed yet.";
    const msgs = [{ role: "system", content: RULES + "\n" + WIRING_RULES }, { role: "user", content: `${NEW_HEAD}\n${board}\n${libs}\n\nWhat the project should do:\n${ask.slice(0, 4000)}\n\nWrite the whole sketch (its .ino named after NAME, any other files it needs - a secrets.h for Wi-Fi details), then its wiring.` }];
    log(`[ai] asking the LLM for a new project${PROF.byId(profile) ? " for the " + PROF.byId(profile).short : ""}…`);
    const llm = completeFn || ((y) => require("./llmChat").complete(require("./core"), y));
    const t0 = Date.now(), r = await llm({ messages: msgs, temperature: 0.4, max_tokens: 14000 });
    if (!r || !r.ok) throw new Error("the LLM did not answer" + (r && r.error ? ": " + r.error : "") + " - is a model loaded (prompt docker ▸ LLM)?");
    const fsx = require("fs"), path = require("path");
    const name = nameFrom(r.text, (n) => { try { return fsx.existsSync(path.join(A().dir(), n)); } catch (e) { return false; } });
    const a = parseAnswer(r.text, name + ".ino", []);
    log(`[ai] answered in ${Math.round((Date.now() - t0) / 1000)} s - ${name}: ${a.files.map((f) => f.name).join(", ") || "no files"}${a.wiring ? " + wiring" : ""}${a.libraries.length ? " · needs " + a.libraries.join(", ") : ""}`);
    if (!a.files.some((f) => f.name === name + ".ino")) throw new Error("the LLM's answer had no sketch in it - try again, or say more about what it should do");
    return Object.assign(a, { mode: "new", name, profile, ask: ask.slice(0, 400) });
  });
}
const fix = (name, o) => run("fix", name, o || {});
const write = (name, o) => run("write", name, o || {});

module.exports = { RULES, WIRING_RULES, boardText, prompt, parseAnswer, nameFrom, fix, write, newProject, setComplete };
