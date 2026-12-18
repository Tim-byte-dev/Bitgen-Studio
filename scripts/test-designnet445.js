#!/usr/bin/env node
/* bitGen Studio - 3.445.0 🎨 KEVIN MAKES THE PIECE EVEN WHEN HIS MODEL FORGETS HOW. Tim (17 Dec, verbatim): "kevin just built a plain html, he can't
 * build a pdf ready for printing or use any of the image editor tools. and doesn't even generate backgrounds or images. his llm is glm 4.7 flash."
 * His real talk (17 Dec) is replayed: GLM never wrote the DESIGN line - it wrote HTML and "I can't generate the PDF".
 * lib/designerKevin.js (wantsMade, strongGo, dodges, onIt, stripCode, nudge, briefFrom; the firmer designBlock), lib/characterMind.js talk()
 * (the nudge, the safety net), lib/goalAgent.js (fallbackPlan - bitGen's own plan for a design job, run tool by tool without the model;
 * a character's design job uses it at once), lib/designBrief.js (templateSpec when the model cannot write the layout JSON). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const K = require(path.join(ROOT, "lib", "designerKevin.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), C = require(path.join(ROOT, "lib", "characters.js"));
const GA = require(path.join(ROOT, "lib", "goalAgent.js")), DB = require(path.join(ROOT, "lib", "designBrief.js")), core = require(path.join(ROOT, "lib", "core.js"));
const NAME = "Net445 Kevin " + process.pid;
const THEMES = require(path.join(ROOT, "lib", "designTheme.js")).snapshot(core);   // 3.457.0: the designs it makes leave no house style behind
const HTML = "*looks at the screen*\n\nRight, I need to be straight with you. I can write you the HTML and you'd convert it to PDF using Smallpdf or Sejda.\n\nBut I can't generate the PDF file directly from here.\n\n```html\n<!DOCTYPE html>\n<html><style>@page { size: 297mm 420mm; }</style><body><h1>BITGEN STUDIO</h1></body></html>\n```\n\nDoes that work for you?";
const TURNS = [
  { role: "user", content: "hi kevin, please design a poster for bitgen studio" },
  { role: "assistant", content: "What's the poster actually for? An event? Advertising the software itself? And what should it say?" },
  { role: "user", content: "for advertising the software, it is free and mit licensed" },
  { role: "assistant", content: "What's the URL? The tagline? And what size poster - A3, A2?" },
  { role: "user", content: "look at www.tigerart.com.au" },
  { role: "assistant", content: "\"Free, open-source AI studio for your own computer: make videos, images and music with ComfyUI and local models - no cloud, no subscription.\" That's your tagline. What size?" },
  { role: "user", content: "a3, www.tigerart.com.au" },
  { role: "assistant", content: "A3 PORTRAIT - LAYOUT SPECIFICATION ... Want me to generate this as an HTML file you can print?" },
];
(async () => {
  try {
    // his real talk, line by line
    check("wantsMade(): Tim's first ask (a poster) is a make request; 'for advertising…, free and MIT', 'a3, www…' and 'look at …' are not; a how-to question is not",
      K.wantsMade(TURNS[0].content, []) && !K.wantsMade(TURNS[2].content, TURNS.slice(0, 2)) && !K.wantsMade(TURNS[6].content, TURNS.slice(0, 6)) && !K.wantsMade(TURNS[4].content, TURNS.slice(0, 4)) && !K.wantsMade("how do I make a poster in the image editor?", []));
    check("…'generate it as a pdf' and 'make it very creative use the sites theme' (the poster named earlier) are, and plain goes ('generate it', 'as a pdf', 'ok do it')",
      K.wantsMade("generate it as a pdf", TURNS) && K.strongGo("generate it as a pdf") && K.wantsMade("make it very creative use the sites theme", TURNS) && K.strongGo("make it very creative use the sites theme") && K.strongGo("ok do it") && !K.strongGo(TURNS[0].content));
    check("dodges(): his HTML + 'I can't generate the PDF' + Smallpdf is a dodge; his first question back is not", K.dodges(HTML) && !K.dodges(TURNS[1].content) && K.dodges("I cannot make a print-ready PDF from here") && K.dodges("print to PDF from your browser"));
    check("stripCode(): code out, his words kept; onIt(): what he is doing now (print: proof + the print PDF)", !/DOCTYPE|```/.test(K.stripCode(HTML)) && /straight with you/.test(K.stripCode(HTML)) && /making it in bitGen now: an AI background, every part on its own layer/.test(K.onIt("A3 for print")) && /print PDF \(3 mm bleed, crop marks\)/.test(K.onIt("an A3 poster for print")) && !/PDF/.test(K.onIt("an Instagram post")));
    check("designBlock(): never HTML / code / a spec / other apps or converters - bitGen makes the background, pictures and print PDF; never say you can't", /You NEVER write HTML, CSS or any code for a design/.test(K.designBlock()) && /never send him to other apps or online converters/.test(K.designBlock()) && /never say you can't/.test(K.designBlock()));
    // talk() replays 15:43 "generate it as a pdf" - the model answers with HTML again
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A graphic designer.", designer: true, llm_file: "glm-4.7-flash.gguf", bitgen: { speaksAs: "Kev" } }));
    const sys = [], briefs = [];
    const complete = (talkText, briefText) => async (o) => { const s0 = o.messages[0].content;
      if (/Write the design brief for what Tim wants made NOW/.test(s0)) { briefs.push(o); return { ok: true, text: briefText }; }
      sys.push(s0); return { ok: true, text: talkText }; };
    const BRIEF = 'An A3 poster for print: "BITGEN STUDIO", "Free, open-source AI studio for your own computer", "Videos · Images · Music", "No cloud · No subscription", "MIT licensed", "www.tigerart.com.au"; the dark tiger-orange theme of tigerart.com.au';
    const t1 = await M.talk(core, { name: NAME, text: "generate it as a pdf", turns: TURNS, complete: complete(HTML, BRIEF) });
    check("talk(): Tim wants it made now -> the nudge is the last thing in Kevin's prompt", /TIM WANTS IT MADE NOW\. If you know what goes on it, end your answer with the DESIGN: line/.test(sys[0]) && /No HTML, no code[^\n]*$/.test(sys[0]), sys[0] && sys[0].slice(-300));
    check("…no DESIGN line and a dodge (HTML, 'I can't make the PDF'): bitGen starts the design itself - the brief written on HIS LLM from the talk (only what was said), his reply replaced by what he is doing",
      t1.ok && t1.design && t1.design.brief === BRIEF && t1.design.net === true && t1.design.llm === "glm-4.7-flash.gguf" && briefs.length === 1 && briefs[0].llm_file === "glm-4.7-flash.gguf"
      && /tigerart\.com\.au/.test(briefs[0].messages[1].content) && /Tim: generate it as a pdf$/.test(briefs[0].messages[1].content) && /each text that goes ON the piece in double quotes/.test(briefs[0].messages[0].content)
      && /^Right - no more talk, I'm making it in bitGen now/.test(t1.reply) && !/DOCTYPE|Smallpdf|can't/.test(t1.reply), { design: t1.design, reply: t1.reply });
    const t2 = await M.talk(core, { name: NAME, text: "make it very creative use the sites theme", turns: TURNS, complete: complete("Love it - going bold with the tiger stripes.", "") });
    check("…a plain go ('make it very creative…') with a reply that kept its words: the design starts; the brief falls back to Tim's own lines when the model gives none; his words kept",
      t2.design && t2.design.net && /^Make what Tim asked for in this conversation - .*free and mit licensed.*make it very creative use the sites theme/.test(t2.design.brief) && t2.reply === "Love it - going bold with the tiger stripes.", t2.design);
    const t3 = await M.talk(core, { name: NAME, text: TURNS[0].content, turns: [], complete: complete(TURNS[1].content, "x") });
    check("…his first ask: Kevin asks what goes on it (no dodge, no go) - nothing is started, his question kept", !t3.design && t3.reply === TURNS[1].content);
    const t4 = await M.talk(core, { name: NAME, text: "generate it as a pdf", turns: TURNS, complete: complete("On it.\n```html\n<html></html>\n```\nDESIGN: an A3 poster for print: \"BITGEN STUDIO\"", "x") });
    check("…when he DOES write the DESIGN line: that brief, no extra call; any code taken out of his words", t4.design && t4.design.brief === 'an A3 poster for print: "BITGEN STUDIO"' && !t4.design.net && t4.reply === "On it." && briefs.length === 2, t4);
    // the goal: bitGen's own plan, each tool run directly - GLM's plan and tool calls are not needed
    // 3.457.0: "the dark tiger-orange theme of tigerart.com.au" = take that site's pictures and colours first (design_gather, optional - a site
    // that cannot be read never stops the job); offline here: the site is never really read in a test
    const DS = require(path.join(ROOT, "lib", "designSources.js")); DS.HOOK.robots = async () => ""; DS.HOOK.read = async () => { throw new Error("offline (test)"); };
    const tools = GA.toolsFor({}), fp0 = GA.fallbackPlan(BRIEF, tools), fp = fp0.slice(1);
    check("fallbackPlan(): a print poster -> editor_design (the whole brief), editor_proof (the quoted words), editor_print_pdf - each with its tool to run; a website job or a non-design goal -> none",
      fp0[0].direct.tool === "design_gather" && fp0[0].direct.args.site === "https://tigerart.com.au" && fp0[0].direct.args.optional === true
      && fp.map((s) => s.direct.tool).join() === "editor_design,editor_proof,editor_print_pdf" && fp[0].direct.args.brief === BRIEF && fp[1].direct.args.words.join("|") === "BITGEN STUDIO|Free, open-source AI studio for your own computer|Videos · Images · Music|No cloud · No subscription|MIT licensed|www.tigerart.com.au"
      && GA.fallbackPlan("add a menu page to the cafe website", tools).length === 0 && GA.fallbackPlan("tidy my downloads folder", tools).length === 0 && GA.fallbackPlan("an Instagram social post for the sale", tools).length === 1, fp0);
    DB.setComplete(async () => ({ ok: true, text: "Sure! Here's a creative layout with tiger stripes and neon. Hope you like it." }));   // GLM: no JSON
    const asks = [], plannerCalls = [];
    const appRun = async (d) => { asks.push(d.action); const a = d.action;
      if (a.do === "editor_design") return { ok: true, result: JSON.stringify({ did: "designed an A3 poster", layers: a.spec.layers.map((l) => l.name), generating: [a.spec.background.prompt] }) };
      if (a.do === "editor_proof") return { ok: true, result: JSON.stringify({ ok: true, fixed: 1, issues: [{ what: "type too small", fixed: true }] }) };
      if (a.do === "editor_print_pdf") return { ok: true, result: JSON.stringify({ file: "bitgen-poster.pdf", url: "/api/dtp/file/bitgen-poster.pdf", bleedMm: 3, page: { wmm: 297, hmm: 420 } }) };
      return { ok: false, why: "?" }; };
    const g = GA.start(core, { goal: BRIEF, llm_file: "glm-4.7-flash.gguf", who: "Kev", char: NAME, dir: "", appRun, ask: async () => ({ ok: true }),
      complete: async (o) => { plannerCalls.push(o.messages[0].content.slice(0, 40)); return { ok: true, text: "GOOD: it reads well" }; },
      turn: async () => { throw new Error("the model's tool turn should not be needed"); } });
    let v = GA.view(g.id); for (let k = 0; k < 400 && !v.ended; k++) { await new Promise((ok) => setTimeout(ok, 20)); v = GA.view(g.id); }
    const spec = (asks.find((a) => a.do === "editor_design") || {}).spec || {};
    check("Kevin's goal: bitGen's own plan at once (no planning call), each step's tool run directly - designed (the model wrote no layout JSON -> bitGen's layout: his quoted words, an AI background), proofed, the print PDF",
      v.status === "done" && v.plan.map((s) => s.status).join() === "done,done,done,done" && /no pictures from https:\/\/tigerart\.com\.au - offline/.test(v.plan[0].said) && asks.map((a) => a.do).join() === "editor_design,editor_proof,editor_print_pdf"
      && spec.template === true && spec.layers.some((l) => l.text === "BITGEN STUDIO") && spec.layers.some((l) => l.text === "www.tigerart.com.au") && /tiger stripes/.test(spec.background.prompt) && /no text/.test(spec.background.prompt)
      && !plannerCalls.some((c) => /You plan work/.test(c)) && /📄 the print PDF: bitgen-poster\.pdf/.test(v.plan[3].said) && /\/api\/dtp\/file\/bitgen-poster\.pdf/.test(v.plan[3].said), { status: v.status, plan: v.plan.map((s) => [s.status, s.said]), plannerCalls });
    check("…then he looked over his own work (3.441) - the job is his, on his LLM", v.self.length === 1 && v.selfOk === true);
    const fails = []; let n = 0;
    const g2 = GA.start(core, { goal: BRIEF, llm_file: "x", who: "Kev", char: NAME, dir: "", ask: async () => ({ ok: true }), complete: async () => ({ ok: true, text: "GOOD: ok" }), turn: async () => ({ ok: false }),
      appRun: async (d) => { if (d.action.do === "editor_design" && n++ === 0) { fails.push(1); return { ok: false, why: "the image editor is not open" }; } return appRun(d); } });
    let v2 = GA.view(g2.id); for (let k = 0; k < 400 && !v2.ended; k++) { await new Promise((ok) => setTimeout(ok, 20)); v2 = GA.view(g2.id); }
    check("a direct step that fails is tried once more (the editor was not open the first time)", v2.status === "done" && fails.length === 1 && v2.plan[1].tools.map((t) => t.ok).join() === "false,true", v2.plan[1]);
    const g3 = GA.start(core, { goal: "an A3 poster for print: \"SALE\"", llm_file: "x", dir: "", ask: async () => ({ ok: true }), appRun,
      complete: async (o) => /You plan work/.test(o.messages[0].content) ? { ok: true, text: "I'd start with the background, then the title…" } : { ok: true, text: "x" }, turn: async () => ({ ok: true, text: "DONE: ok", steps: [] }) });
    let v3 = GA.view(g3.id); for (let k = 0; k < 400 && !v3.ended; k++) { await new Promise((ok) => setTimeout(ok, 20)); v3 = GA.view(g3.id); }
    check("Tim's own 🎯 goal: the model plans; when its plan cannot be read, bitGen's own plan for the job (not 'the LLM did not give a plan')", v3.status === "done" && v3.plan.length === 3 && v3.plan[0].status === "done", { status: v3.status, summary: v3.summary });
    check("templateSpec(): no quotes - the brief's parts; a web address in the footer; a light brief gets a light page", (() => { const t = DB.templateSpec("a flyer for the Braddon bakery, fresh sourdough every morning, bright and light, braddonbakery.com.au"); const tx = t.layers.map((l) => l.text).filter(Boolean); return tx[0] === "the Braddon bakery" && tx.includes("fresh sourdough every morning") && tx.includes("braddonbakery.com.au") && t.palette[0] === "#f6f1e8"; })(), DB.templateSpec("a flyer for the Braddon bakery, fresh sourdough every morning, bright and light, braddonbakery.com.au").layers.map((l) => l.text));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } DB.setComplete(null); try { const DS = require(path.join(ROOT, "lib", "designSources.js")); Object.keys(DS.HOOK).forEach((k) => { DS.HOOK[k] = null; }); } catch (e) { /* fine */ } THEMES.put(); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
