#!/usr/bin/env node
/* bitGen Studio 3.297.0: Tim - "like the blend on black or blend on white feature in photoshop (Alt + Shift + S) and (alt+ shift + m)".
 * The keys were there since 3.195.0; the editor lost them when the focus sat in the Blend list or fell to the page. pcui.js now
 * routes a chord from a list / non-typing input in the editor to the shortcuts (E.ui.strayKey case 1), and a key with no owner
 * (focus on the page) back to the stage when the editor is full screen or was the last thing pressed (case 2). */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 400))); } };
const ui = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "pcui.js"), "utf8");
check("Alt+Shift+S = Screen (blend on black) and Alt+Shift+M = Multiply (blend on white) are commands",
  /\["M", "multiply"\]/.test(ui) && /\["S", "screen"\]/.test(ui) && /"Alt\+Shift\+" \+ k/.test(ui));
check("the blend key compares with the layer's own mode, not the select", /\(L\(\)\.blend \|\| "normal"\) === mode/.test(ui));
check("E.ui.strayKey exists and a document keydown hands it the key", /E\.ui\.strayKey = \(e\) =>/.test(ui) && /doc\.addEventListener\("keydown", \(e\) => \{ if \(E\.ui\.strayKey\(e\) === true\)/.test(ui));
check("case 1 (caught on the way down, before the page's 📷 Alt+Shift+S screenshot): only chords from a SELECT or a non-typing INPUT (arrows left alone)",
  /tag === "SELECT" \|\| \(tag === "INPUT" && NOTYPE\.test/.test(ui) && /\^Arrow/.test(ui) && /NOTYPE = \/\^\(checkbox\|radio\|button/.test(ui));
check("case 2: page focus + (full screen or the editor last pressed) -> the stage gets the focus and the key",
  /ie-full/.test(ui) && /ieTouched &&/.test(ui) && /E\.onKey\(e\);/.test(ui) && /return e\.defaultPrevented;/.test(ui) && /\}, true\);/.test(ui) && /E\.onKey = onKey;/.test(fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "imageedit.js"), "utf8")));
check("case 2 leaves bare modifiers and Tab alone", /\^\(Alt\|Shift\|Control\|Meta\|Tab/.test(ui));
// a pure check of the routing rules on a fake DOM
const tags = (tag, type) => ({ tagName: tag, type: type || "" });
const NOTYPE = /^(checkbox|radio|button|submit|reset|color|file|image)$/i;
const routes = (t, e) => { if (!(e.ctrlKey || e.metaKey || e.altKey) || /^Arrow/.test(e.key)) return false; return t.tagName === "SELECT" || (t.tagName === "INPUT" && NOTYPE.test(t.type)); };
const chordS = { key: "S", altKey: true, shiftKey: true };
check("a chord from the Blend list routes", routes(tags("SELECT"), chordS) === true);
check("a chord from a checkbox routes", routes(tags("INPUT", "checkbox"), chordS) === true);
check("a chord from a number / text box does not (typing)", routes(tags("INPUT", "number"), chordS) === false && routes(tags("INPUT", "text"), chordS) === false && routes(tags("TEXTAREA"), chordS) === false);
check("Alt+Down on the list stays the list's", routes(tags("SELECT"), { key: "ArrowDown", altKey: true }) === false);
check("a plain letter in the list stays the list's (type-to-pick)", routes(tags("SELECT"), { key: "s" }) === false);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
