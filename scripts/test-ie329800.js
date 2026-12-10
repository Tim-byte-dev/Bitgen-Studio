#!/usr/bin/env node
/* bitGen Studio 3.298.0: 💡 L4 ✨ AI FINISH (pcaifinish.js) - the last step of claude/PROPOSAL-LIGHTS-TOOL.md: the lit picture (or the
 * unlit one + the lit one as a guide, ✨ Compose) to the edit model, the answer a new "✨ AI finish" layer on top. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const AF = require(path.join(ROOT, "ext", "imageeditdock", "pcaifinish.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 400))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
// the instruction
const lit = AF.prompt("lit", ""), guide = AF.prompt("guide", "  warm   evening ");
check("lit: keeps the light where it is and makes it look real", /Keep the light exactly where it is/.test(lit) && /photographic/.test(lit) && /nothing added, nothing removed, nothing moved/.test(lit));
check("lit: no extra words when none are given", !/Also:/.test(lit));
check("guide: relights picture 1 to match picture 2 and keeps picture 1's content", /Relight picture 1 so its lighting matches picture 2/.test(guide) && /Keep picture 1's content/.test(guide));
check("the extra words are tidied and added", /Also: warm evening$/.test(guide));
check("the extra words are capped at 300 characters", AF.prompt("lit", "x".repeat(900)).length < lit.length + 320);
check("an unknown way reads as the lit picture", AF.prompt("??", "") === lit);
// the size
const a = AF.fitSize(4000, 3000), b = AF.fitSize(800, 600), c = AF.fitSize(100, 3000);
check("a big picture: the long side 1536, the shape kept, multiples of 16", a.w === 1536 && a.h === 1152 && a.w % 16 === 0 && a.h % 16 === 0, a);
check("a small picture keeps its size (rounded to 16)", b.w === 800 && b.h === 608, b);
check("a thin picture: at least 256 across", c.w === 256 && c.h === 1536, c);
// the light layers
const Ls = [{ id: 1, type: "pixel" }, { id: 2, type: "adjust", adj: { kind: "lights" } }, { id: 3, type: "adjust", adj: { kind: "lights" }, visible: false }, { id: 4, type: "adjust", adj: { kind: "curves" } }];
check("lightIds: only visible live 💡 light layers", JSON.stringify(AF.lightIds(Ls)) === "[2]", AF.lightIds(Ls));
check("lightIds of nothing", AF.lightIds(null).length === 0);
// the wiring
const src = read("ext/imageeditdock/pcaifinish.js"), LT = read("ext/imageeditdock/pclights.js"), IE = read("ext/imageeditdock/imageedit.js"), EX = JSON.parse(read("ext/imageeditdock/ext.json"));
check("loaded after pcblockers.js, installed after PCLights", EX.scripts.indexOf("pcaifinish.js") === EX.scripts.indexOf("pcblockers.js") + 1 && IE.indexOf("PCAIFinish.install(E)") > IE.indexOf("PCLights.install(E)"));
check("the light bar shows it before ＋ layer and binds it", LT.indexOf("E.aiFinish.barHtml()") > 0 && LT.indexOf("E.aiFinish.barHtml()") < LT.indexOf('data-lt="newLayer" title="Put the next lights on a NEW light layer"') && /if \(E\.aiFinish\) E\.aiFinish\.bind\(o\);/.test(LT));
check("lit -> /api/aiedit (edit, the whole picture); guide -> /api/aiedit/compose (pic0 unlit, pic1 lit)", /"\/api\/aiedit", \{ method: "POST"/.test(src) && /\["whole", "1"\]/.test(src) && /"\/api\/aiedit\/compose"/.test(src) && /fd\.append\("pic0", await blobOf\(scaled\(unlit\(\)/.test(src) && /fd\.append\("pic1", lit/.test(src));
check("the answer: a new layer on top in one undo step", /E\.structOp\("✨ AI finish", \(\) => \{ S\.layers = E\.D\.insert\(S\.layers, L, null, false\)/.test(src));
check("the light layers hidden only for the unlit copy, then shown again", /L\.visible = false/.test(src) && /finally \{ was\.forEach\(\(L\) => \{ L\.visible = true; \}\)/.test(src));
check("Image ▸ ✨ AI finish the light… after ✨ Relight", /addCmd\("image\.aifinish", "✨ AI finish the light…"/.test(src) && /\["Image", "image\.relight"\]/.test(src));
check("■ Stop cancels the queued render", /\/cancel", \{ method: "POST" \}/.test(src));
check("no edit style -> asks for one (nothing sent)", /pick an edit style in the prompt docker/.test(src));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
