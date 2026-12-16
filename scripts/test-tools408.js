#!/usr/bin/env node
/* bitGen Studio — 3.408.0 unit tests. Tim (16 Dec, verbatim): "the model manager says basic settings now render with, but the basic settings
 * docker is unchanged. if overide the style's model is checked in modelmanager change the basic settings dropdowns to match the model and add
 * the loras to temporary lora's and check the use model checkbox and use lora checkbox. also add all knowledge about how to use image-editor
 * and sketcher and timeline to kevin smith. ... if sam gives me a phone number to call and i am in the phone app can i click the number to
 * make the call using the normal phone?"
 *   🎨 Kevin's tool guide (lib/toolGuide.js) - the image editor / Sketcher / timeline parts of docs/USAGE.md, searched on his every turn
 *   📞 phone numbers in Sam's words on the phone (mobile/www/lib/sam.js telParts + PhoneLog.dial)
 *   🧩 the model manager's Override (static/modelmgr.js - as written; test-mm408-ui clicks it) */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const G = require(path.join(ROOT, "lib", "toolGuide.js"));
const HR = require(path.join(ROOT, "lib", "helpRecall.js"));

// ---- 🎨 the tool guide
check("areasOf: a piece is the image editor's / the Sketcher's / the timeline's by its heading or first lines; else none",
  G.areasOf({ title: "🖼 Image editor - Vanishing Point (3.68.0)", text: "x" }).join() === "editor" && G.areasOf({ title: "▤ Sheet metal - flanges (3.325.0)", text: "a flange" }).join() === "sketcher"
  && G.areasOf({ title: "Nudging timeline clips", text: "" }).join() === "timeline" && G.areasOf({ title: "🗂 Sam's report", text: "a PDF of what she did" }).length === 0);
const md = "## 🖼 Image editor - Gradients (9.1.0)\nPick the ▦ Gradient tool and drag across the layer.\n\n"
  + "## A release\n### ▤ Sheet metal - flanges (9.2.0)\nIn the 📏 Sketcher pick an edge and press ▤ Flange.\n\n"
  + "## 🗂 Sam's report\nSam makes a PDF.\n\n## Nudging timeline clips\nArrow keys move a clip one frame.\n\n" + "## 📏 Sketcher - long\n" + "x".repeat(10) + "\n\n" + ("A paragraph about extrusion and solids. ".repeat(40) + "\n\n").repeat(3);
const cs = G.chunksOf(md);
check("chunksOf: the three tools' pieces only (a ### under a release's ## by its own heading), Sam's section left out", cs.some((c) => /Gradients/.test(c.title)) && cs.some((c) => /Sheet metal/.test(c.title)) && cs.some((c) => /Nudging/.test(c.title)) && !cs.some((c) => /Sam/.test(c.title)), cs.map((c) => c.title));
check("chunksOf: a long section's later pieces keep its tool (they inherit the section's areas)", cs.filter((c) => /Sketcher - long/.test(c.title)).length >= 2 && cs.filter((c) => /Sketcher - long/.test(c.title)).every((c) => c.areas.includes("sketcher")));
const ixs = HR.indexChunks(cs);
check("helpRecall.indexChunks: the same search over a subset; index(md) unchanged", ixs.n === cs.length && HR.search(ixs, "how do I add a flange", 1)[0].chunk.title.includes("Sheet metal") && HR.index(md).n === HR.chunks(md).length);
const C = G.counts(ROOT);
check("the real guide: hundreds of pieces for the three tools (each tool well covered)", C.pieces > 300 && C.editor > 100 && C.sketcher > 80 && C.timeline > 80, C);
const NQ = (q) => G.noteFor(ROOT, q), heads = (n) => (n.match(/^### .*$/mg) || []).join(" | ");
const n1 = NQ("how do I extrude a face in the sketcher"), n2 = NQ("put text on a vanishing point plane"), n3 = NQ("make me a flyer with a gradient title");
check("noteFor: the right parts for a Sketcher, an image editor and a design question", /extrude/i.test(heads(n1)) && /Sketcher/.test(heads(n1)) && /Vanishing Point/.test(heads(n2)) && n3.length > 500, [heads(n1), heads(n2), heads(n3)]);
check("noteFor: the rule - where it is and the steps, from the guide; never an invented button; at most the budget", /never invent a button/.test(n1) && /📖 Help/.test(n1) && n1.length < G.BUDGET + 1200 && NQ("") === "" && NQ("zzqx wvpl") === "");
// characterMind: the designer gets it on every turn (a stand-in guide)
const M = require(path.join(ROOT, "lib", "characterMind.js")), Ch = require(path.join(ROOT, "lib", "characters.js")), D = require(path.join(ROOT, "lib", "designerKevin.js"));
const KN = "Kev Toolstest408", PN = "Pat Plaintest408";
(async () => {
  try {
    for (const n of [KN, PN]) { try { Ch.remove(n); } catch (e) { /* none */ } }
    D.ensure(undefined, KN, { voice: false }); Ch.writeProfile(Object.assign(Ch.blank(PN), { name: PN })); M.setLlm(KN, "stand-in.gguf"); M.setLlm(PN, "stand-in.gguf");
    const core = { BASE: ROOT, llmPaths: () => ({ dir: os.tmpdir() }) };
    let seen = "", asked = "";
    const r = await M.talk(core, { name: KN, text: "how do I round the corners of a box?", turns: [{ role: "user", content: "in the Sketcher" }, { role: "assistant", content: "sure" }], web: false,
      toolGuide: (b, q) => { asked = q; return "HOW bitGen'S IMAGE EDITOR - STAND-IN GUIDE BLOCK"; }, complete: async (o) => { seen = o.messages[0].content; return { ok: true, text: "Drag the ◎ in." }; } });
    check("the designer's every turn carries the tool guide's block (asked with his words + the last turn)", r.ok && /STAND-IN GUIDE BLOCK/.test(seen) && /round the corners of a box/.test(asked) && /sure/.test(asked), { asked, tail: seen.slice(-200) });
    check("…and his prompt says he knows the three tools and shows Tim how", /You also know how to use bitGen's image editor, 📏 Sketcher and timeline inside out/.test(seen));
    let seen2 = "";
    await M.talk(core, { name: PN, text: "how do I round the corners of a box?", turns: [], web: false, toolGuide: () => "STAND-IN GUIDE BLOCK", complete: async (o) => { seen2 = o.messages[0].content; return { ok: true, text: "No idea - Kev knows." }; } });
    check("another character does not get Kevin's tool guide (it can hand Tim to him - his speciality says so)", !/STAND-IN GUIDE BLOCK/.test(seen2) && /knows how to\s+use bitGen's image editor, 📏 Sketcher and timeline/.test(seen2), seen2.slice(-900));
  } catch (e) { check("no exception: " + (e && e.stack), false); }
  finally { for (const n of [KN, PN]) { try { Ch.remove(n); } catch (e) { /* gone */ } } }

  // ---- 📞 phone numbers on the phone
  const S = require(path.join(ROOT, "mobile", "www", "lib", "sam.js"));
  const nums = (t) => S.telParts(t).filter((p) => p.num).map((p) => p.num);
  check("telParts: Australian landlines / mobiles / 1300 / 13 lines / +61 / 000 are numbers (the dialled digits, + kept)",
    JSON.stringify(nums("Call (02) 6270 1234 or +61 2 6270 1234.")) === JSON.stringify(["0262701234", "+61262701234"]) && JSON.stringify(nums("0412 345 678, 1300 123 456, or 13 14 50.")) === JSON.stringify(["0412345678", "1300123456", "131450"])
    && JSON.stringify(nums("In an emergency ring 000.")) === JSON.stringify(["000"]) && JSON.stringify(nums("Ring them: 6123-4567.")) === JSON.stringify(["61234567"]));
  check("telParts: never a date, a time, a price, a percentage, a year range, a version, an ABN or a booking number",
    !nums("Book by 2026-12-20 at 10:30, about $500 a night, 4.75% up, 20/12/2026").length && !nums("Open 2025 - 2026, version 3.408.0, ABN 12 345 678 901").length && !nums("booking number 12345678").length
    && JSON.stringify(nums("booking number 12345678, phone number 0412 345 678")) === JSON.stringify(["0412345678"]));
  check("telParts: the words put back together are exactly the reply", ["Call (02) 6270 1234 now.", "no numbers here", "", "a 0412 345 678 b 000"].every((t) => S.telParts(t).map((p) => p.t).join("") === t));
  const SJ = rd("mobile", "www", "lib", "sam.js"), PL = rd("mobile", "android", "app", "src", "main", "java", "au", "com", "tigerart", "bitgen", "PhoneLogPlugin.java");
  check("the app: her words go through wordsEl (a tel: link each), a tap = PhoneLog.dial, else a plain tel:", /d\.appendChild\(wordsEl\(m\.text \|\| ""\)\)/.test(SJ) && /a\.href = "tel:" \+ p\.num/.test(SJ) && /L\.dial\(\{ number: num \}\)\.catch\(plain\)/.test(SJ) && /root\.location\.href = "tel:" \+ num/.test(SJ));
  check("PhoneLog.dial: Intent.ACTION_DIAL with tel: (the phone's own dialer - no CALL_PHONE, nothing called by the app); the manifest gains no call permission",
    /public void dial\(PluginCall call\)/.test(PL) && /new Intent\(Intent\.ACTION_DIAL, Uri\.parse\("tel:" \+ Uri\.encode\(num\)\)\)/.test(PL) && !/ACTION_CALL\b/.test(PL) && !/CALL_PHONE/.test(rd("mobile", "android", "app", "src", "main", "AndroidManifest.xml")));

  // ---- 🧩 the model manager (as written)
  const MM = rd("static", "modelmgr.js");
  check("model manager boot: ☑ Override, your LoRAs, the tab and the sort restored after a reload (the 3.404.0 comment no longer swallows them)",
    /\/\/ 3\.404\.0: at most 4\n\s+S\.override = !!saved\.override; S\.mine = saved\.mine \|\| \[\];/.test(MM));
  check("apply(): Basic Settings shows the set for the model's kind (the Generate mode switched, put back by ☐ Override); a model the style cannot take is said",
    /showKind\(kind\);/.test(MM) && /function showKind\(kind\)/.test(MM) && /S\.prevMode = gm\.value/.test(MM) && /gm\.value = S\.prevMode/.test(MM) && /Basic Settings shows " \+/.test(MM) && /function fitNote\(m, video\)/.test(MM));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
