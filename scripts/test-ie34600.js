#!/usr/bin/env node
/* bitGen Studio — 3.46.0: THE TYPE SET (ext/imageeditdock/pctypeset.js + electron/spellMenu.js) - IMAGE-EDITOR-GAP
 * Round 1 item 3: Find and Replace Text, Glyphs, copy / paste character style, placeholder text, spell check.
 * Tim (verbatim): "please do what u can for the ps catchup" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const T = require(path.join(X, "pctypeset.js")), R = require(path.join(X, "pcruns.js")), SM = require(path.join(ROOT, "electron", "spellMenu.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// find
check("matches: every match, case-insensitive by default", JSON.stringify(T.matches("Cat cat CAT", "cat")) === "[[0,3],[4,7],[8,11]]");
check("matches: match case", JSON.stringify(T.matches("Cat cat CAT", "cat", { caseSens: true })) === "[[4,7]]");
check("matches: whole word (cat not in concatenate / cats)", JSON.stringify(T.matches("cat concatenate cats cat.", "cat", { whole: true })) === "[[0,3],[21,24]]");
check("matches: regex characters are plain text; accents are letters for whole word", T.matches("a.b a+b (x)", "a+b").length === 1 && T.matches("(x)", "(x)").length === 1 && T.matches("écat cat", "cat", { whole: true }).length === 1);
check("matches: empty query = nothing", T.matches("abc", "").length === 0);
// replace
const r1 = T.replaceIn("red, Red and RED", "red", "blue");
check("replaceIn: all of them, the count", r1.str === "blue, blue and blue" && r1.n === 3, r1);
check("replaceIn: whole word + case", T.replaceIn("red reddish Red", "red", "X", { whole: true, caseSens: true }).str === "X reddish Red");
check("replaceIn: to nothing (delete)", T.replaceIn("a-b-c", "-", "").str === "abc");
// runs shift step by step: a bold "world" keeps its letters after "hello" -> "hi"
let runs = [{ s: 12, e: 17, weight: 700 }];
const r2 = T.replaceIn("hello hello world", "hello", "hi", {}, (a, b) => { runs = R.shiftRuns(runs, a, b); });
check("replaceIn + shiftRuns: a styled word keeps its own letters after replacements before it", r2.str === "hi hi world" && runs[0].s === 6 && runs[0].e === 11 && r2.str.slice(runs[0].s, runs[0].e) === "world", { r2, runs });
// style
const t = { str: "Hello", font: "Georgia", size: 40, weight: 400, color: "#112233", align: "center", runs: [{ s: 1, e: 3, color: "#ff0000", weight: 700 }] };
const st = T.pickStyle(t, null), st2 = T.pickStyle(t, 2);
check("pickStyle: the layer's character settings, never the paragraph ones (align)", st.font === "Georgia" && st.size === 40 && st.color === "#112233" && st.align === undefined, st);
check("pickStyle at a styled letter: its run on top", st2.color === "#ff0000" && st2.weight === 700 && st2.font === "Georgia", st2);
check("STYLE_KEYS covers the per-letter keys (pcruns RUN_KEYS - not 3.96.0's dx / rot: where a letter sits, not its style) + leading", R.RUN_KEYS.filter((k) => k !== "dx" && k !== "rot").every((k) => T.STYLE_KEYS.includes(k)) && T.STYLE_KEYS.includes("leading"));
// glyphs
const all = Object.values(T.GLYPHS).join("");
check("Glyphs: the sets (punctuation, symbols, arrows, currency, maths, Latin, Greek, boxes), no duplicates inside a set", ["Punctuation", "Symbols", "Arrows", "Currency", "Maths", "Latin", "Greek", "Boxes"].every((k) => T.GLYPHS[k] && [...T.GLYPHS[k]].length > 10) && Object.values(T.GLYPHS).every((s) => new Set([...s]).size === [...s].length) && all.includes("€") && all.includes("→") && all.includes("é"));
check("pushRecent: in front, no repeats, capped", T.pushRecent(["a", "b", "c"], "b", 3).join("") === "bac" && T.pushRecent(["a", "b", "c"], "d", 3).join("") === "dab");
check("placeholder text: Lorem ipsum, a paragraph", /^Lorem ipsum/.test(T.LOREM) && T.LOREM.length > 200);
// the spell menu
check("spellMenu: nothing on a correct word (the page's own menus stay)", SM.items({ misspelledWord: "", dictionarySuggestions: [] }).length === 0);
const sm = SM.items({ misspelledWord: "helo", isEditable: true, dictionarySuggestions: ["hello", "help", "hero", "halo", "held", "helm", "hell"] });
check("spellMenu: a misspelt word -> up to 6 suggestions + Add to dictionary", sm.length === 7 && sm[0].kind === "replace" && sm[0].word === "hello" && sm[6].kind === "add" && sm[6].word === "helo", sm);
check("spellMenu: no suggestions -> a disabled line + Add", SM.items({ misspelledWord: "qzx" }).map((x) => x.kind).join() === "none,add");

// wiring
const src = read("ext/imageeditdock/pctypeset.js"), ie = read("ext/imageeditdock/imageedit.js"), tools = read("ext/imageeditdock/pctools.js"), main = read("electron/main.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
check("ext.json: pctypeset.js after pcruns.js / pctools.js, before imageedit.js; installed", ext.indexOf("pctypeset.js") > ext.indexOf("pcruns.js") && ext.indexOf("pctypeset.js") > ext.indexOf("pctools.js") && ext.indexOf("pctypeset.js") < ext.indexOf("imageedit.js") && /PCTypeSet\.install\(E\)/.test(ie));
check("the commands: Edit ▸ Find and Replace Text (Shift+Ctrl+H); Layer ▸ Type: Glyphs / Copy / Paste Character Style / Placeholder Text / Check Spelling",
  /addCmd\("edit\.findtext", "Find and Replace Text…", "Shift\+Ctrl\+H"/.test(src) && ["type.glyphs", "type.copystyle", "type.pastestyle", "type.lorem", "type.spell"].every((c) => src.includes(`addCmd("${c}"`)));
check("Replace All = one History step (structOp), the runs shifted per replacement, each layer redrawn", /E\.structOp\(`replace/.test(src) && /PR\.shiftRuns\(t\.runs, a, b\)/.test(src) && /D\.rasterize\(L\)/.test(src));
check("the Glyphs / Find panels keep the typing box open (keepTyping) and a glyph click does not take the focus", /closest\("#pcFindDlg, #pcGlyphs"\)/.test(src) && /mousedown", \(ev\) => \{ if \(ev\.target\.closest\("\[data-ch\]"\)\) ev\.preventDefault/.test(src));
check("the typing box's spell check follows the setting (was always off)", /ta\.spellcheck = !!\(E\.spellOn && E\.spellOn\(\)\)/.test(tools) && !/ta\.className = "pctext"; ta\.spellcheck = false/.test(tools));
check("electron/main.js attaches the spell menu to the app window (never in the way)", /require\("\.\/spellMenu"\)\.attach\(win\.webContents/.test(main) && /try \{ require\("\.\/spellMenu"\)/.test(main));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
