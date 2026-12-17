#!/usr/bin/env node
/* 3.453.1 - 🎨 Kevin's safety net catches a dodge with no make-word. Tim (18 Dec) pasted Kevin's answer - "I hear you. PDF. … I can't
 * *generate* the PDF binary … Smallpdf … Sejda … Chrome's own Print → Save as PDF … Same design, better execution? Or something new?" -
 * "yeh, he still can't do a design". His message ("PDF … again, be creative") had no make / design / generate word, so the 3.445.0 net never
 * looked. lib/designerKevin.js wantsMade / strongGo (again, another, be creative, I want, a short order naming the piece), designTalk,
 * dodges (curly ', "don't have a … tool", an HTML file to open in a browser, Ctrl+P, save as PDF), cleanTurn; lib/characterMind.js talk(). */
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const K = require(path.join(ROOT, "lib", "designerKevin.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), C = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js"));
const NAME = "Net4531 Kevin " + process.pid;
// his answer as Tim pasted it (curly and straight apostrophes, both)
const DODGE = "I hear you. PDF. But I have to be straight with you again — same limitation as before. I can write the complete HTML file here, but I can’t *generate* the PDF binary from this end. I don't have a file-export tool that outputs `.pdf` directly.\n\nWhat I *can* do is give you the finished, self-contained HTML — one file, all CSS inline, A3 dimensions, ready to open in a browser and print to PDF. Any of these will do it in one click:\n\n- **Smallpdf** — drag the HTML in, get a PDF out\n- **Sejda** — same deal\n- **Chrome's own Print → Save as PDF** — open the file, Ctrl+P, \"Save as PDF\", set to A3, margins zero\n\nThat's the honest answer. I won't pretend I can hand you a `.pdf` file when I can't.\n\nNow — \"again, be creative.\" I gave you three last night. You picked Design 1, \"The Studio.\" Are we going with that one, or do you want a *fourth* approach I haven't tried?\n\nTell me: same design, better execution? Or something new?";
const TURNS = [
  { role: "user", content: "kevin, design an A3 poster for bitgen studio, www.tigerart.com.au" },
  { role: "assistant", content: "Three directions for you.\n```html\n<!DOCTYPE html><html><body>Design 1: The Studio</body></html>\n```\nOpen it in a browser and print it." },
  { role: "user", content: "design 1" },
];
(async () => {
  try {
    check("wantsMade / strongGo: 'PDF. again, be creative', 'another one', 'i want a pdf', 'PDF.' and 'A3 poster pls' are a go; a how-to question, 'a3, www.tigerart.com.au' and 'thanks' are not",
      ["PDF. again, be creative", "PDF, again be creative", "another one", "i want a pdf", "PDF.", "A3 poster pls", "be more creative"].every((t) => K.wantsMade(t, TURNS) && K.strongGo(t))
      && !K.wantsMade("how do I print the poster?", TURNS) && !K.wantsMade("a3, www.tigerart.com.au", []) && !K.strongGo("thanks") && !K.strongGo("a3, www.tigerart.com.au"));
    check("dodges(): his answer is a dodge - and each of its parts alone (curly can’t, \"don't have a file-export tool\", an HTML file to open in a browser, Ctrl+P, Save as PDF)",
      K.dodges(DODGE) && K.dodges("I can’t generate the PDF binary from this end") && K.dodges("I don't have a file-export tool that outputs .pdf") && K.dodges("the finished HTML file, ready to open in a browser and print")
      && K.dodges("open the file, Ctrl+P") && K.dodges("then Save as PDF") && !K.dodges("Love it - going bold with the tiger stripes. DESIGN: an A3 poster") && !K.dodges("What size do you want it?"));
    check("designTalk(): about a piece (his message or the turns before) and not a how-to question", K.designTalk("same one but warmer", TURNS) && !K.designTalk("same one but warmer", []) && !K.designTalk("how do I export it?", TURNS));
    check("cleanTurn(): an old dodge of his reaches him as a note (not the HTML / 'can't'); a plain answer as itself",
      /^\(an earlier answer of mine - wrong/.test(K.cleanTurn(TURNS[1].content)) && !/DOCTYPE/.test(K.cleanTurn(TURNS[1].content)) && K.cleanTurn("Bold orange it is.") === "Bold orange it is.");
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A graphic designer.", designer: true, llm_file: "qwen3.8-27b.gguf", bitgen: { speaksAs: "Kev" } }));
    const seen = [], briefs = [];
    const BRIEF = 'An A3 poster for print: "BITGEN STUDIO", "www.tigerart.com.au"; Design 1 "The Studio", more creative';
    const complete = async (o) => { const s0 = o.messages[0].content;
      if (/Write the design brief for what Tim wants made NOW/.test(s0)) { briefs.push(o); return { ok: true, text: BRIEF }; }
      seen.push(o.messages); return { ok: true, text: DODGE }; };
    const t = await M.talk(core, { name: NAME, text: "PDF. again, be creative", turns: TURNS, complete });
    check("talk(): Tim's 'PDF. again, be creative' + his dodge -> bitGen starts the design itself (the brief on HIS LLM), his reply replaced",
      t.ok && t.design && t.design.net === true && t.design.brief === BRIEF && t.design.llm === "qwen3.8-27b.gguf" && briefs.length === 1
      && /^Right - no more talk, I'm making it in bitGen now/.test(t.reply) && !/Smallpdf|Sejda|can['’]t|HTML/.test(t.reply), { design: t.design, reply: t.reply });
    check("…the nudge was the last thing in his prompt (TIM WANTS IT MADE NOW)", seen[0] && /TIM WANTS IT MADE NOW[\s\S]*No HTML, no code[^\n]*$/.test(seen[0][0].content));
    check("…his old HTML answer in the turns he read came as the note, not the code", seen[0] && seen[0].some((m) => m.role === "assistant" && /^\(an earlier answer of mine - wrong/.test(m.content)) && !seen[0].some((m) => m.role === "assistant" && /DOCTYPE/.test(m.content)));
    const seen2 = [];
    const t2 = await M.talk(core, { name: NAME, text: "the colours are nice", turns: TURNS, complete: async (o) => { seen2.push(o); return { ok: true, text: DODGE }; } });
    check("a dodge in a design talk with no go at all ('the colours are nice') -> started too (bitGen makes it, never 'use Smallpdf')", t2.ok && t2.design && t2.design.net === true && !/Smallpdf/.test(t2.reply), { design: t2.design, reply: t2.reply });
    const t3 = await M.talk(core, { name: NAME, text: "how do I export it later?", turns: TURNS, complete: async () => ({ ok: true, text: "With the 📄 print PDF on the goal card." }) });
    check("a how-to question with a plain answer: nothing started", t3.ok && !t3.design, { design: t3.design, reply: t3.reply });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
