// bitGen Studio — 🔌 a sketch's wiring (3.483.0): wiring.json in the sketch's own folder (arduino-cli leaves .json files alone), read
// and written for the 📝 panel (ext/codedock/cdwiringui.js) and the ✨ AI (lib/arduinoAi.js - the LLM's ```wiring block). The wiring
// itself (parts, wires, checks, the picture) is ext/codedock/cdwiring.js - pure, shared with the page. Mounted by routes/arduino.js.
//   read(name)            -> {name, wiring: {title, board, parts, wires, notes} | null, errors}
//   write(name, wiring)   -> {name, saved: true, wiring} (a JSON object or the block's text; null / "" = the file removed)
//   blockOf(text)         -> the ```wiring block's text in an LLM answer, or "" (pure)
"use strict";
const fs = require("fs");
const path = require("path");
const W = require("../ext/codedock/cdwiring.js");
const A = () => require("./arduino");
const bad = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });
const FILE = "wiring.json";

/** the ```wiring block of an answer (a ```json block that holds "wires" counts too) - its text, or "" (pure) */
function blockOf(text) {
  const t = String(text || "").replace(/\r\n/g, "\n"), re = /```([^\n`]*)\n([\s\S]*?)```/g; let m, json = "";
  while ((m = re.exec(t))) { const info = m[1].trim().toLowerCase(); if (/^wiring\b/.test(info)) return m[2].trim(); if (!json && /^(json|jsonc)?$/.test(info) && /"wires"\s*:/.test(m[2])) json = m[2].trim(); }
  return json;
}
function read(name) {
  const p = A().sketchPath(name), f = path.join(p, FILE);
  if (!fs.existsSync(f)) return { name, wiring: null, errors: [] };
  const r = W.parse(fs.readFileSync(f, "utf8"));
  return { name, wiring: r.w ? JSON.parse(W.toJson(r.w)) : null, errors: r.errors };
}
function write(name, wiring) {
  const p = A().sketchPath(name); if (!fs.existsSync(path.join(p, name + ".ino"))) throw bad(`no sketch called ${name}`, 404);
  const f = path.join(p, FILE);
  if (wiring == null || wiring === "") { try { fs.unlinkSync(f); } catch (e) { /* none */ } return { name, saved: true, wiring: null }; }
  const r = W.parse(wiring); if (!r.w) throw bad(r.errors[0] || "no wiring");
  const text = W.toJson(r.w); fs.writeFileSync(f, text);
  return { name, saved: true, wiring: JSON.parse(text), errors: r.errors };
}
module.exports = { FILE, blockOf, read, write };
