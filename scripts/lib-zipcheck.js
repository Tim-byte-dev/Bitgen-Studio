/* A second opinion on a zip that bitGen wrote (3.588.0): Python's own zip reader, where Python is installed. ZC.has, ZC.py(code, ...args) -> what it printed. */
"use strict";
const { execFileSync } = require("child_process");
const py = (code, ...a) => { try { return execFileSync("python3", ["-I", "-c", code, ...a], { encoding: "utf8" }).trim(); } catch (e) { return "ERR " + String(e.stderr || e.message).slice(-300); } };
module.exports = { py, has: py("print(1)") === "1" };
