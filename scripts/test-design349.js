#!/usr/bin/env node
/* bitGen Studio 3.349.0: 🎨 a 🎯 goal designs a poster / business card / flyer … - a designer LLM writes the layout (NEW lib/designBrief.js),
 * the image editor builds it layer by layer (NEW ext/imageeditdock/pcdesign.js) through the goal's NEW editor_design tool
 * (lib/editorAgentTools.js); also File ▸ 🎨 Design from a Brief… (NEW routes/design.js). Tim: "when the user is in goal mode and the user asks
 * for a poster or business cards, can we get the llm to create the prompt for the background and describe what needs to be done then
 * python does it (like a smart macro) ... it does a graphic designers job using bitgen studio tools". The real run: scripts/test-design349-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const P = require(path.join(ROOT, "ext", "imageeditdock", "pcdesign.js")), DB = require(path.join(ROOT, "lib", "designBrief.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
(async () => {
  check("the piece from the brief: business cards, a poster, a flyer, a banner, a story, a menu (not 'the menu bar') …",
    DB.kindOf("make me business cards for Tim Paul") === "business card" && DB.kindOf("design a poster for our jazz night") === "poster" && DB.kindOf("a leaflet for the shop") === "flyer"
    && DB.kindOf("a youtube thumbnail") === "thumbnail" && DB.kindOf("an instagram story for the sale") === "story" && DB.kindOf("a menu for the cafe") === "menu" && DB.kindOf("open the menu bar") === "" && DB.kindOf("hello") === "");
  const m = DB.messages("business cards for Tim Paul, Tiger Art", "business card"), sys = m[0].content;
  check("the designer's brief: shares of the page, layers bottom first and named for their part, margins, hierarchy, two of the editor's fonts, readable text, a background prompt with NO text, no invented personal details, the JSON example",
    /SHARES of the page/.test(sys) && /BOTTOM FIRST/.test(sys) && /margins of at least 0\.06/.test(sys) && /at most TWO fonts from: Arial/.test(sys) && /NEVER asks for text, letters, words, logos or signs/.test(sys)
    && /Never invent personal details/.test(sys) && /\[Phone\]/.test(sys) && /90 × 55 mm/.test(sys) && /"layers": \[/.test(sys) && /as in CSS: 180 = top to bottom/.test(sys) && /^BRIEF: business cards/.test(m[1].content));
  const example = JSON.parse(sys.split("design your own):\n")[1]);
  check("parseSpec: a ```json fence or bare JSON with layers (or a background prompt); anything else = null",
    DB.parseSpec("Here:\n```json\n" + JSON.stringify(example) + "\n```").layers.length === 7 && DB.parseSpec(JSON.stringify({ background: { prompt: "x" } })).background.prompt === "x" && DB.parseSpec("no json here") === null && DB.parseSpec('{"layers": []}') === null);
  let calls = 0; DB.setComplete(async (y) => { calls++; return calls === 1 ? { ok: true, text: "Sure, a lovely poster!" } : { ok: true, text: "```json\n" + JSON.stringify(example) + "\n```" }; });
  const d = await DB.design({}, { brief: "a poster for the jazz night" });
  check("design(): one focused LLM call (2600 tokens), a broken reply asked once more, the spec back with its kind", d.ok && d.kind === "poster" && d.spec.layers.length === 7 && calls === 2, d.error);
  DB.setComplete(async () => ({ ok: true, text: "no" })); const d2 = await DB.design({}, { brief: "a poster" }), d2b = await DB.design({}, { brief: "a poster", template: false }), d3 = await DB.design({}, { brief: " " }); DB.setComplete(null);
  // 3.445.0 (Tim: GLM 4.7 Flash "doesn't even generate backgrounds or images"): a designer that never writes the spec gets bitGen's own layout
  check("…a designer that never writes the spec = bitGen's own layout ({template: true}; template:false = a clear error); no brief = asked for one", d2.ok && d2.template === true && d2.spec.layers.length >= 3 && !d2b.ok && /design spec/.test(d2b.error) && !d3.ok && /say what to design/.test(d3.error));
  // the page's half (pure)
  const s = P.normSpec(example);
  check("normSpec: the page from the kind (A3 poster 1754 × 2480), shares -> px, layers kept in order with their names and types",
    s.w === 1754 && s.h === 2480 && s.layers.map((l) => l.name).join("|") === "Shade for the text|Title|Date & place|Price badge|Price|Footer rule|Footer" && s.layers[1].type === "text" && Math.round(s.layers[1].x) === 140 && s.layers[1].size === 248 && s.background.prompt.length > 20);
  check("…sizes: business card 1063 × 650 (90 × 55 mm at 300 dpi), story 1080 × 1920, [w, h] as given, a landscape A4 turned",
    P.sizeOf({ kind: "business card" }).join() === "1063,650" && P.sizeOf({ kind: "story" }).join() === "1080,1920" && P.sizeOf({ size: [800, 600] }).join() === "800,600" && P.sizeOf({ size: "A4", orientation: "landscape" }).join() === "1754,1240");
  const g = P.gradOf({ angle: 180, stops: ["#000", "#ffffff"] }), g2 = P.gradOf({ type: "radial", stops: [[0, "rgba(0,0,0,0)"], [1, "#123456"]] });
  check("gradients: CSS angles (180 = top to bottom -> the editor's -90), #rgb grown, rgba kept, radial; one stop = none",
    g.angle === -90 && g.css[0][1] === "#000000" && g.type === "linear" && g2.type === "radial" && g2.css[0][1] === "rgba(0,0,0,0)" && P.gradOf({ stops: ["#fff"] }) === null);
  const sh = s.layers[1].shadow, line = s.layers.find((l) => l.name === "Footer rule");
  check("effects in px: a shadow's distance / size as shares of the page height; a line's stroke width; bad colours dropped",
    sh.distance === 15 && sh.size === 30 && sh.opacity === 0.6 && line.shape === "line" && line.line.width === 7 && P.normSpec({ layers: [{ type: "text", text: "x", color: "javascript:x" }] }).layers[0].color === "#ffffff");
  const meas = (t, size) => t.length * size * 0.55;
  check("wrapLines: words to the width, a word too long on its own line, line breaks kept", P.wrapLines("one two three four", 12, (t) => t.length).join("|") === "one two|three four" && P.wrapLines("a\nb c", 99, (t) => t.length).join("|") === "a|b c");
  const t1 = P.fitText({ text: "JAZZ NIGHT", size: 100, w: 520, h: 0, leading: 1.2 }, meas), t2 = P.fitText({ text: "a long paragraph of body words that must wrap over several lines in its box", size: 40, w: 400, h: 130, leading: 1.2 }, meas);
  check("fitText: a short title stays ONE line (smaller, to 70 %); a paragraph wraps and is made smaller until it fits its height (to 55 %)",
    t1.lines.length === 1 && t1.size < 100 && t1.size >= 70 && t2.lines.length > 1 && t2.lines.length * t2.size * 1.2 <= 130 * 1.02 + 1 && t2.size < 40, { t1, t2 });
  const sl = P.slots([{ type: "text", x: 0, y: 100, w: 500, size: 50, leading: 1.2, h: 0 }, { type: "text", x: 0, y: 260, w: 500, size: 30, leading: 1.2, h: 0 }, { type: "text", x: 600, y: 120, w: 200, size: 30, leading: 1.2, h: 0 }], 1000);
  check("slots: a text's room runs down to the next text below it that it overlaps sideways (others ignored), the last to the bottom margin", Math.round(sl[0].h) === 152 && Math.round(sl[1].h) === 710 && Math.round(sl[2].h) === 850, sl.map((l) => Math.round(l.h)));
  check("the generate aspect nearest a box: a portrait poster 3:4, a story 9:16, a banner 21:9, a card 16:9", P.nearestAspect(1754, 2480) === "3:4" && P.nearestAspect(1080, 1920) === "9:16" && P.nearestAspect(1920, 600) === "21:9" && P.nearestAspect(1063, 650) === "16:9");
  // the wiring
  const ET = require(path.join(ROOT, "lib", "editorAgentTools.js")), SRC = read("ext/imageeditdock/pcdesign.js"), GA = read("lib/goalAgent.js");
  let sent = null; DB.setComplete(async () => ({ ok: true, text: JSON.stringify(example) }));
  const ctx = { llm_file: "m.gguf", core: {}, app: async (q) => { sent = q.action; return { ok: true, result: JSON.stringify({ did: "designed Jazz Night poster", size: [1754, 2480], layers: [{ name: "Title" }], generating: [{ layer: "Background" }], state: {} }) }; } };
  const tr = await ET.TOOLS.editor_design.run({ brief: "a poster for the jazz night" }, ctx); DB.setComplete(null);
  check("🎯 editor_design: the designer writes the spec from the brief (the goal's own LLM), the page builds it (do editor_design), what it made comes back",
    sent && sent.do === "editor_design" && sent.spec.layers.length === 7 && tr.did === "designed Jazz Night poster" && tr.generating.length === 1 && /ONCE for such a goal/.test(ET.TOOLS.editor_design.about) && ctx.appDone.some((x) => /1 layers, 1 AI picture/.test(x)));
  check("…the planner is told: a poster / flyer / business card … = ONE editor_design step with the whole request; the tool's ctx carries the LLM and core",
    /plan ONE step: editor_design with the user's whole request/.test(GA) && /const ctx = \{ core, llm_file: o\.llm_file \|\| "",/.test(read("lib/llmAgent.js")));
  check("the page: build = a new picture (its Background painted), every layer in ONE undo step, the AI pictures queued through the prompt docker's Generate with the box's aspect (put back after); each lands in its own layer, cover-fitted",
    /E\.openDoc\(W, H, s\.title, \(g\) => paintBg\(g, s\.background, W, H\)\);/.test(SRC) && /E\.structOp\(`\$\{label\}: \$\{made\.length\} layers`/ /* 3.350.0: per side */.test(SRC) && /await root\.generateFrom\("image", p\.prompt, \{ queue: true \}\);/.test(SRC)
    && /getElementById\("imgAr"\)/.test(SRC) && /Math\.max\(w \/ iw, h \/ ih\)/ /* 3.360.0: drawCover (a turned panel too) */.test(SRC) && /window\.PCDesign\.takeGenerated\(E, info, img\)/.test(read("ext/imageeditdock/mount.js")));
  check("…the editor is opened for a design (Tim: 'open image-editor if it is not open'); pcagent does editor_design; File ▸ 🎨 Design from a Brief… -> POST /api/design/brief; pcdesign.js after pcagent.js",
    /if \(\/\^editor_\(design\|new\)\$\/\.test\(String\(act\.do\)\)\) await showEditor\(\);/.test(read("ext/promptdock/ptapp.js")) && /x\.do === "editor_design"/.test(read("ext/imageeditdock/pcagent.js"))
    && /addCmd\("file\.designbrief", "🎨 Design from a Brief…"/.test(SRC) && /app\.post\("\/api\/design\/brief"/.test(read("routes/design.js")) && /require\("\.\/design"\)\.mount\(app\)/.test(read("routes/index.js"))
    && (() => { const L = JSON.parse(read("ext/imageeditdock/ext.json")).scripts; return L.indexOf("pcdesign.js") === L.indexOf("pcagent.js") + 1; })());
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
