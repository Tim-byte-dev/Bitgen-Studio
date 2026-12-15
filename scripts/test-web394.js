#!/usr/bin/env node
/* bitGen Studio 3.394.0 units: 🌐 "CAN SEARCH THE WEB" IN THE CHARACTER EDITOR + Sam's own "Sources:" line cut. Tim (15 Dec, verbatim): "sam can
 * access the internet working, can you add a checkbox into the character editor to allow a character to access the internet then use the
 * default" - the checkbox saves profile.web (true / false); a ticked character searches with Settings ▸ General ▸ 🌐 Web search's engine. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const M = require(path.join(ROOT, "lib", "characterMind.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const T = "So the cheapest is $9,600 [1].\n\nWant me to dig?\n\n**Sources:** PriceDrift [1][2], GPUPrix [4]";
check("her own \"**Sources:** …\" line (Tim's chat) is cut - the app shows the real ones under her answer", M.cutSourcesLine(T) === "So the cheapest is $9,600 [1].\n\nWant me to dig?", M.cutSourcesLine(T));
check("…a Sources: list, __Sources__:, References: too", M.cutSourcesLine("A [1].\n\nSources:\n- [1] x\n- [2] y") === "A [1]." && M.cutSourcesLine("A.\n__Sources__: x") === "A." && M.cutSourcesLine("Hi.\nReferences: [1] a") === "Hi.");
check("…never words that only mention sources (no colon) or a sentence in the middle", M.cutSourcesLine("The sources of the Nile are in Uganda.") === "The sources of the Nile are in Uganda." && M.cutSourcesLine("Line one.\nSources say it is $5.") === "Line one.\nSources say it is $5.");
const N = M.WEB_NOTE("Sam");
check("her web note: if she said earlier she could not look things up, she can now; never her own Sources list - [1] [2] where she uses them", /that has changed - you can now, so do/.test(N) && /Never write a "Sources" list/.test(N) && /\[1\] \[2\]/.test(N));
check("webOn follows the saved flag: web true on for anyone, web false off even for Sam", M.webOn({ web: true }, {}) && !M.webOn({ assistant: true, web: false }, {}) && M.webOn({ assistant: true }, {}) && !M.webOn({}, {}));
const H = rd("static", "index.html"), CJ = rd("ext", "videodock", "characters.js"), RC = rd("routes", "characters.js");
check("the editor's Profile tab: Internet ▸ ☐ 🌐 Can search the web (Settings ▸ General ▸ 🌐 Web search)", /<label>Internet<\/label><label id="chWebRow"[^>]*><input id="chWeb" type="checkbox"[^>]*> 🌐 Can search the web <span class="dim">\(Settings ▸ General ▸ 🌐 Web search\)<\/span><\/label>/.test(H) && H.indexOf('id="chWeb"') < H.indexOf('<div id="chTabVoice"'));
check("open: ticked for an assistant unless turned off, else only when web is true; new: unticked; Save sends web", /el\("chWeb"\)\.checked = p\.web === true \|\| \(!!p\.assistant && p\.web !== false\)/.test(CJ) && /if \(el\("chWeb"\)\) el\("chWeb"\)\.checked = false;/.test(CJ) && /web: el\("chWeb"\) \? el\("chWeb"\)\.checked : undefined/.test(CJ));
check("the route keeps web only when it is a true / false (an old page without the box leaves it as it was)", /\.\.\.\(typeof b\.web === "boolean" \? \{ web: b\.web \} : \{\}\)/.test(RC));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
