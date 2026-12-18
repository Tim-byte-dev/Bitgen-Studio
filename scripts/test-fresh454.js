#!/usr/bin/env node
/* 3.454.0 - Tim (18 Dec): "kevin is still resisting, add a clear chat button to each characters chat, it might be doing a rag and repeating
 * itself, i want you to create a pdf and use image editor, generate necessary images" -> Kevin: "I can't do that. I don't have a PDF
 * generator, an image editor…". His Kevin was not the designer, so no design rule or safety net reached him. lib/designerKevin.js isDesigner
 * (☑ 🎨 Designer / a designer's 🎓 Specialty); lib/characterFresh.js + routes/characterFresh.js (🧹 a fresh start - older talks not
 * recalled); lib/characterMind.js (the recall filtered; a designer's old dodges never recalled); routes/characters.js (the Designer tick saved). */
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const K = require(path.join(ROOT, "lib", "designerKevin.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), C = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js"));
const F = require(path.join(ROOT, "lib", "characterFresh.js"));
const ASK = "i want you to create a pdf and use image editor, generate necessary images";
const NO = "I can't do that.\n\nI don't have a PDF generator, an image editor, or any image-generation tool in this environment. I can write HTML/CSS/SVG code, and I can search the web, but I cannot render pixels or produce a binary file. That's not me being difficult — it's what I have to work with.\n\nHere's what I *can* give you, and it's actually quite good:\n\n1. **A complete, self-contained HTML file** — A3, dark theme. You open it in Chrome, hit Print → Save as PDF, set A3, zero margins. Done in ten seconds.\n\nShall I go ahead and build it?";
const A = "Fresh454 Kev " + process.pid, B = "Fresh454 Riley " + process.pid;
const fake = (reply) => async (o) => /Write the design brief/.test(o.messages[0].content) ? { ok: true, text: "An A3 poster for print: \"BITGEN STUDIO\"" } : { ok: true, text: reply };
(async () => {
  try {
    check("isDesigner(): the ☑ (true / false) decides; never set - a Specialty that says designer / graphic / posters; others not",
      K.isDesigner({ designer: true }) && !K.isDesigner({ designer: false, specialty: "graphic designer" }) && K.isDesigner({ specialty: "graphic designer - logos, posters" }) && K.isDesigner({ specialty: "Posters and branding" })
      && !K.isDesigner({ specialty: "chef: recipes, menus" }) && !K.isDesigner({}) && !K.isDesigner(null));
    // his Kevin: a 🎓 Specialty, no designer flag - Tim's ask and Kevin's real answer
    C.writeProfile(Object.assign(C.blank(A), { name: A, llm_file: "qwen.gguf", specialty: "graphic designer: posters, logos, print" }));
    let t = await M.talk(core, { name: A, text: ASK, turns: [], complete: fake(NO) });
    check("Kevin with a designer's 🎓 Specialty (no flag): Tim's ask + his \"I can't do that … no PDF generator, no image editor\" -> bitGen starts the design on his LLM",
      t.ok && t.design && t.design.net === true && t.design.llm === "qwen.gguf" && /^Right - no more talk/.test(t.reply) && !/can't|HTML|Save as PDF/.test(t.reply), { design: t.design, reply: t.reply });
    C.writeProfile(Object.assign(C.readProfile(A), { designer: false }));
    t = await M.talk(core, { name: A, text: ASK, turns: [], complete: fake(NO) });
    check("…with ☐ 🎨 Designer unticked: he is not the designer (his answer stands)", t.ok && !t.design && /^I can't do that/.test(t.reply), { design: t.design });
    // the fresh start: a fact said yesterday is recalled; after 🧹 it is not; ↺ undo brings it back
    C.writeProfile(Object.assign(C.blank(B), { name: B, llm_file: "x.gguf" }));
    const yday = new Date(Date.now() - 26 * 3600e3), sys = [];
    await M.talk(core, { name: B, text: "my favourite colour is teal, remember the teal kettle", turns: [], now: yday, complete: async () => ({ ok: true, text: "Teal it is - the teal kettle." }) });
    const ask = async () => { sys.length = 0; await M.talk(core, { name: B, text: "what colour is the teal kettle?", turns: [], complete: async (o) => { sys.push(o.messages[0].content); return { ok: true, text: "Teal." }; } }); return sys[0] || ""; };
    let s1 = await ask();
    check("before the fresh start her memory brings back yesterday's teal kettle", /FROM YOUR MEMORY[\s\S]*teal kettle/.test(s1), s1.slice(-600));
    const R = {}; require(path.join(ROOT, "routes", "characterFresh.js")).mount({ post(u, ...f) { R[u] = f.pop(); } });
    const post = (body) => new Promise((res) => { let st = 200; const o = { status(x) { st = x; return o; }, json(j) { res(Object.assign({ _st: st }, j)); } }; R["/api/characters/fresh"]({ body }, o); });
    let r = await post({ name: B });
    check("POST /api/characters/fresh: her fresh start stamped", r.ok && r.since && F.since(C.readProfile(B)) instanceof Date, r);
    let s2 = await ask();
    check("…after it, yesterday's talk is not recalled (she stops repeating it)", !/teal kettle/.test(s2.split("FROM YOUR MEMORY")[1] || ""), s2.slice(-600));
    r = await post({ name: B, undo: true });
    let s3 = await ask();
    check("↺ undo: recalled again (nothing was deleted)", r.ok && r.since === "" && /FROM YOUR MEMORY[\s\S]*teal kettle/.test(s3), s3.slice(-400));
    r = await post({ name: "Nobody 454" });
    check("…no such character: 404", r._st === 404 && !r.ok);
    check("keep(): a line with no readable time kept from the fresh start's day on", F.keep([{ date: "2026-12-17", time: "" }, { date: "2026-12-18", time: "" }], new Date(2026, 11, 18, 9), () => null).length === 1);
    // a designer's own old dodge never comes back from memory
    C.writeProfile(Object.assign(C.readProfile(A), { designer: true }));
    await M.talk(core, { name: A, text: "make the poster pdf with the tiger stripes", turns: [], now: yday, complete: async () => ({ ok: true, text: "DESIGN: an A3 poster" }) });
    // his dodge as he said it once, straight into his history (before 3.453.1 it was kept)
    M.__test && M.__test.remember ? M.__test.remember(A, ASK, NO, yday) : require(path.join(ROOT, "lib", "historyStore.js")).writeDay(path.join(C.charDir(A), "bitgen"), yday, `[9:00:00 am] You: the tiger stripes poster pdf\n\n[9:00:01 am] Kevin: ${NO.replace(/\n+/g, " ")}\n\n`, ["tiger", "stripes", "poster", "pdf"], "Conversation with Kevin\n" + yday.toDateString() + "\n\n");
    sys.length = 0;
    await M.talk(core, { name: A, text: "the tiger stripes poster pdf - how is it going?", turns: [], complete: async (o) => { if (!/Write the design brief/.test(o.messages[0].content)) sys.push(o.messages[0].content); return { ok: true, text: "Coming along." }; } });
    check("a designer's old \"I can't … Save as PDF\" answer is never recalled to him", sys[0] && !/Save as PDF|PDF generator/.test(sys[0]), (sys[0] || "").slice(-700));
    // the editor's ☑ 🎨 Designer saved (POST /api/characters)
    const RC = {}; require(path.join(ROOT, "routes", "characters.js")).mount({ get() {}, post(u, ...f) { RC["POST " + u] = f.pop(); }, put() {}, delete() {}, patch() {}, use() {} });
    const save = (body) => new Promise((res) => { const o = { status() { return o; }, json: res }; RC["POST /api/characters"]({ body, query: {} }, o); });
    await save({ name: B, type: "person", designer: true });
    const pb = C.readProfile(B);
    check("the editor's ☑ 🎨 Designer saved - Riley is a designer now, her own persona kept", pb.designer === true && K.isDesigner(pb));
    await save({ name: B, type: "person", designer: false });
    check("…☐ saved as off", C.readProfile(B).designer === false);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { for (const n of [A, B]) { try { C.remove(n); } catch (e) { /* fine */ } } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
