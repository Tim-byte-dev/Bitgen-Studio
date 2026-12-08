// bitGen Studio — 🖥 the Serial Monitor (3.263.0): step 3 of the ESP32 / Arduino IDE in the 💻 Code docker (claude/PROPOSAL-ESP32-IDE.md
// B3). One port open at a time, read into a ring of lines the page polls (GET /api/serial/read?since=<seq>) - routes/serial.js;
// never server.js. ⬆ Upload (lib/arduino.js) pauses it (pause() frees the port, resume() opens it again on the same settings).
//
//   open({port, baud})   opens the port (DTR / RTS both released = an ESP32's auto-reset circuit leaves it running)
//   close()              closes it
//   send(text, eol)      writes text + the line ending ("" | "\n" | "\r" | "\r\n")
//   read(since)          {seq, lines [{n, t, text}], open, port, baud, error} - only lines after `since`; a line still being received
//                        is sent as `partial`
//   reset()              taps the board's reset (RTS on with DTR off, then both off - what esptool's "hard reset" does)
//   splitLines(rest, chunk) is pure (also used by ⬆ Upload for esptool's lines); the 📈 plotter is the page's (cdmonitor.js)
"use strict";

let PortClass = null;   // tests hand SerialPortMock in
function Port() { if (PortClass) return PortClass; try { return require("serialport").SerialPort; } catch (e) { return null; } }
function setPortClass(c) { PortClass = c || null; }

const MAX = 5000, BAUDS = [300, 1200, 2400, 4800, 9600, 19200, 38400, 57600, 74880, 115200, 230400, 250000, 460800, 500000, 921600, 1000000, 2000000];
let S = { port: null, path: "", baud: 115200, lines: [], seq: 0, partial: "", error: "", paused: null };

/** a chunk of received text into whole lines + what is left over (pure); \r\n, \n and a lone \r all end a line */
function splitLines(rest, chunk) {
  const all = String(rest || "") + String(chunk || ""), out = [];
  let i = 0, start = 0;
  while (i < all.length) {
    const c = all[i];
    if (c === "\n" || c === "\r") {
      out.push(all.slice(start, i));
      if (c === "\r" && all[i + 1] === "\n") i++;
      else if (c === "\r" && i + 1 === all.length) { out.pop(); return { lines: out, rest: all.slice(start) }; }   // a \r at the very end: wait for a \n
      start = i + 1;
    }
    i++;
  }
  return { lines: out, rest: all.slice(start) };
}
function push(text) {
  S.lines.push({ n: ++S.seq, t: Date.now(), text: text.length > 4000 ? text.slice(0, 4000) + "…" : text });
  if (S.lines.length > MAX) S.lines.splice(0, S.lines.length - MAX);
}
const bad = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });

function open(o) {
  const path = String((o && o.port) || ""), baud = +(o && o.baud) || 115200;
  if (!path) return Promise.reject(bad("pick the port (🔌 ✓ Use)"));
  if (!BAUDS.includes(baud)) return Promise.reject(bad("a baud rate from the list (115200 is the usual one)"));
  const SP = Port(); if (!SP) return Promise.reject(bad("the serial-port support is missing - run the installer again", 501));
  return close(true).then(() => new Promise((resolve, reject) => {
    const p = new SP({ path, baudRate: baud, autoOpen: false, hupcl: false });
    p.open((err) => {
      if (err) {
        const m = String(err.message || err);
        S.error = /access denied|busy|in use|permission|cannot open/i.test(m) ? `${path} is in use by another program (an Arduino IDE / another serial monitor?) - close it and press ▶ again` : m;
        reject(bad(S.error, 409)); return;
      }
      S.port = p; S.path = path; S.baud = baud; S.error = ""; S.partial = "";
      push(`--- ${path} open at ${baud} baud ---`);
      p.set({ dtr: false, rts: false }, () => {});   // both released: the ESP32 runs (no reset into download mode)
      p.on("data", (d) => { const r = splitLines(S.partial, d.toString("utf8")); S.partial = r.rest; for (const l of r.lines) push(l); });
      p.on("close", () => { if (S.port === p) { if (S.partial) { push(S.partial); S.partial = ""; } push(`--- ${path} closed ---`); S.port = null; } });
      p.on("error", (e) => { S.error = String(e.message || e); });
      resolve(state());
    });
  }));
}
function close(keepPaused) {
  if (keepPaused !== true) S.paused = null;   // ■ while ⬆ Upload has the port = do not open it again afterwards
  const p = S.port; if (!p) return Promise.resolve(state());
  return new Promise((resolve) => { try { p.close(() => resolve(state())); } catch (e) { S.port = null; resolve(state()); } setTimeout(() => resolve(state()), 1500); });
}
function send(text, eol) {
  if (!S.port) return Promise.reject(bad("the monitor is not open (▶)"));
  const e = ["", "\n", "\r", "\r\n"].includes(eol) ? eol : "\n";
  const data = String(text == null ? "" : text) + e;
  return new Promise((resolve, reject) => S.port.write(data, (err) => (err ? reject(bad(String(err.message || err), 500)) : S.port.drain(() => resolve({ sent: data.length })))));
}
function reset() {
  if (!S.port) return Promise.reject(bad("the monitor is not open (▶)"));
  const p = S.port, set = (o) => new Promise((r) => p.set(o, () => r()));
  return set({ dtr: false, rts: true }).then(() => new Promise((r) => setTimeout(r, 120))).then(() => set({ dtr: false, rts: false })).then(() => { push("--- ↺ reset ---"); return state(); });
}
function read(since) {
  const s = +since || 0;
  return Object.assign(state(), { lines: S.lines.filter((l) => l.n > s), partial: S.partial });
}
function clear() { S.lines = []; S.partial = ""; return state(); }
function state() { return { open: !!S.port, port: S.path, baud: S.baud, seq: S.seq, error: S.error, paused: S.paused ? S.paused.port : null }; }

/** ⬆ Upload: free the port it needs (remember to open it again) / open it again afterwards */
async function pause(port) {
  if (!S.port || (port && S.path !== port)) return false;
  S.paused = { port: S.path, baud: S.baud };
  push("--- paused for ⬆ Upload ---");
  await close(true); return true;
}
async function resume(waitMs) {
  if (!S.paused) return state();
  const p = S.paused;   // "paused" stays until the port is open again (the page shows ⏸ meanwhile)
  await new Promise((r) => setTimeout(r, waitMs == null ? 1200 : waitMs));   // a native-USB board comes back on the port after its reset
  for (let i = 0; i < 5; i++) { if (S.paused !== p) return state();   // ■ pressed meanwhile
    try { const st = await open(p); S.paused = null; return Object.assign(st, { paused: null }); } catch (e) { await new Promise((r) => setTimeout(r, 800)); } }
  S.paused = null; push(`--- could not open ${p.port} again - press ▶ ---`); return state();
}

module.exports = { BAUDS, open, close, send, reset, read, clear, state, pause, resume, splitLines, setPortClass, _port: () => S.port };
