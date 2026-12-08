// lib/arduinoAgentTools.js — 3.264.0: 🔌 THE CHAT'S LLM CHECKS ARDUINO / ESP32 SKETCHES (step 4 of the ESP32 / Arduino IDE). With the prompt
// docker's 🧰 on (a folder picked) and arduino-cli installed, the chat can compile a sketch in the folder's sketches/ for the board the
// 💻 Code docker last built for (lib/arduino.js lastBoard - the Freenove ESP32-S3 Lite's settings by default) and read the errors with
// file:line, then fix them with file_edit (asked, as always) and compile again. Risk "local": only with a folder, never once web words
// are in the turn; it writes nothing and runs only arduino-cli on the user's own sketch. Wired in lib/llmAgent.js.
"use strict";
const A = () => require("./arduino");
const PROF = require("./boardProfiles");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const short = (b) => (b && PROF.byId(b.profile) ? PROF.byId(b.profile).short + " (" + b.fqbn + ")" : b ? b.fqbn : "(no board)");
async function wait(id, maxMs) {
  const t0 = Date.now();
  for (;;) { const j = A().job(); if (!j || j.id !== id || j.state !== "running") return j; if (Date.now() - t0 > maxMs) return j; await sleep(250); }
}
const TOOLS = {
  arduino_verify: { risk: "local", about: "compile (✓ Verify) an Arduino / ESP32 sketch from the folder's sketches/<name>/<name>.ino for the board the 💻 Code docker uses - answers ok, each error / warning with file:line, the flash / RAM used and any missing library headers. To fix: file_edit sketches/<name>/<file>, then arduino_verify again.",
    args: { sketch: "the sketch's name (its folder in sketches/)" },
    async run(a) {
      const name = String(a.sketch || a.name || "").trim().replace(/^sketches[\\/]/, "").replace(/[\\/].*$/, "").replace(/\.ino$/, "");
      if (!name) throw new Error("arduino_verify needs sketch: the sketch's folder name in sketches/");
      const b = A().lastBoard(); if (!b) throw new Error("no board picked - pick it in the 💻 Code docker (🔌 ✓ Use / 📝 for)");
      const j0 = A().compile(name, b.fqbn, b.profile), j = await wait(j0.id, 30 * 60000);
      if (!j || j.state === "running") return { board: short(b), ok: false, error: "the compile is still running - try again in a minute" };
      if (j.state === "error") return { board: short(b), ok: false, error: j.error };
      const r = j.result || {};
      return { board: short(b), ok: !!r.ok, seconds: r.secs, size: r.size || null, missingHeaders: r.missingHeaders || [], error: r.ok ? "" : r.error || "",
        problems: (r.problems || []).slice(0, 25).map((p) => `${p.file}:${p.line}${p.col ? ":" + p.col : ""}: ${p.kind}: ${p.msg}`),
        note: r.missingCore ? `the ${r.missingCore} core is not installed - the user presses ⬇ in 📝` : (r.missingHeaders || []).length ? "missing headers = libraries to install: tell the user to use 📚 in the 💻 Code docker's sketch panel" : "" };
    } },
  arduino_board: { risk: "local", about: "the board the sketches are built for - its pins, LEDs, BOOT button, the pins that are NOT free and where Serial goes (read before writing pin numbers)", args: {},
    async run() { const b = A().lastBoard(); return { board: short(b), facts: require("./arduinoAi").boardText(b && b.profile, b && b.fqbn) }; } },
};
/** on for this chat? (🧰 on + arduino-cli installed) */
function on() { try { return !!require("./boards").tools().arduinoCli; } catch (e) { return false; } }
module.exports = { TOOLS, on };
