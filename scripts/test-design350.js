#!/usr/bin/env node
/* bitGen Studio 3.350.0: a designed business card gets its BACK - "back": {background, layers} (or "pages": [...]) in the design spec, each side
 * a page of one document (Front / Back, pcpages.js); the designer always writes a card's back (lib/designBrief.js). Tim: "Only one side is
 * made, so business cards get a front but no back., fix this please". The real run: scripts/test-design350-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const P = require(path.join(ROOT, "ext", "imageeditdock", "pcdesign.js")), DB = require(path.join(ROOT, "lib", "designBrief.js")), ET = require(path.join(ROOT, "lib", "editorAgentTools.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const SRC = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "pcdesign.js"), "utf8");
(async () => {
  const s = P.normSpec({ kind: "business card", layers: [{ type: "text", name: "Name", text: "Tim Paul" }], back: { background: { color: "#f5a623", prompt: "stripes, no text" }, layers: [{ type: "text", name: "Website", text: "tigerart.com.au" }] } });
  check("a spec with a \"back\": two sides, Front and Back, the same page (1063 × 650), each with its own background and layers; the top level = the front",
    s.pages.length === 2 && s.pages.map((x) => x.name).join() === "Front,Back" && s.w === 1063 && s.h === 650 && s.pages[1].background.color === "#f5a623" && s.pages[1].background.prompt === "stripes, no text"
    && s.pages[1].layers[0].name === "Website" && s.layers === s.pages[0].layers && s.background === s.pages[0].background);
  const p3 = P.normSpec({ kind: "invitation", pages: [{ name: "Cover", layers: [{ type: "text", text: "You're invited" }] }, { name: "Inside", layers: [{ type: "text", text: "Saturday" }] }, { name: "Back", layers: [{ type: "text", text: "RSVP" }] }] });
  check("…or \"pages\": [...] - each named side (an invitation's cover, inside, back)", p3.pages.map((x) => x.name).join() === "Cover,Inside,Back" && p3.layers[0].text === "You're invited");
  check("…no back, or an empty one = one side", P.normSpec({ layers: [{ type: "text", text: "x" }] }).pages.length === 1 && P.normSpec({ layers: [{ type: "text", text: "x" }], back: { layers: [] } }).pages.length === 1);
  const sys = DB.messages("business cards for Tim", "business card")[0].content;
  check("the designer: a business card ALWAYS has a back (the logo / company mark, a tagline or the website, the same palette); other pieces only when two sides are asked for",
    /a business card ALWAYS has a back - give \\"back\\"|a business card ALWAYS has a back - give "back"/.test(sys) && /the BACK in "back"/.test(sys) && /Other pieces get a back only when the user asks for two sides/.test(sys));
  check("the page: each further side is a new PAGE of the document (E.pages.add, its Background painted, its own layers in their own undo step), the front shown after; the Pages panel opens",
    /if \(i > 0\) \{ E\.pages\.add\(\{ name: pg\.name \}\);/.test(SRC) && /const r = buildSide\(E, pg, W, H,/.test(SRC) && /if \(sides\.length > 1\) \{ E\.pages\.go\(0\);/.test(SRC) && /E\.pages\.showPanel\(\)/.test(SRC));
  check("…a side's AI picture done while another page is in front goes into ITS page's layer (drawn there, in place)",
    /its layer is on another page \(a card's back\) - drawn there, in place/.test(SRC) && /E\.pages\.list\(\)\.find\(\(x\) => x && x\.st && x\.st\.layers && x\.st\.layers\.some\(\(y\) => y\.id === p\.id\)\)/.test(SRC));
  let sent = null; DB.setComplete(async () => ({ ok: true, text: JSON.stringify({ kind: "business card", layers: [{ type: "text", text: "Tim" }], back: { layers: [{ type: "text", text: "TA" }] } }) }));
  const ctx = { core: {}, llm_file: "m", app: async (q) => { sent = q.action; return { ok: true, result: JSON.stringify({ did: "designed card", pages: ["Front", "Back"], layers: [{ page: "Front", layers: [{ name: "Name" }, { name: "Contact" }] }, { page: "Back", layers: [{ name: "Logo" }] }], generating: [] }) }; } };
  const r = await ET.TOOLS.editor_design.run({ brief: "business cards for Tim Paul" }, ctx); DB.setComplete(null);
  check("🎯 editor_design: the back rides to the page in the spec; the goal is told both pages and every layer (3)",
    sent.spec.back && sent.spec.back.layers.length === 1 && JSON.stringify(r.pages) === '["Front","Back"]' && ctx.appDone.some((x) => /\(Front \+ Back\) - 3 layers/.test(x)), ctx.appDone);
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
