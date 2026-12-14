#!/usr/bin/env node
/* bitGen Studio — 3.386.0 unit tests: 🗂 SAM CHATS LIKE A PERSON AND NEVER SHOWS HER THINKING.
 * Tim (15 Dec, verbatim): "don't show sam thinking, she should be more of a roleplay assistant that i can chat with like a human".
 * lib/llmChat.js stripThinking (every thinking format; a closing </think> with no opening one) + readReply's fromReasoning;
 * lib/characterMind.js dropMeta / cleanReply, talk() with thinking OFF and a reasoning-only reply never shown; lib/assistantCal.js Sam as a
 * person (PERSONA / BACKSTORY / STYLE -> bitgen/instructions.gen), upgrade() of a 3.383 Sam (Tim's own edits kept);
 * lib/characterInitiative.js the brief as a message from her, thinking off. Characters of the test's own; the LLM is a stand-in. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
process.env.BITGEN_CALENDAR_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "sam386-"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const L = require(path.join(ROOT, "lib", "llmChat.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const A = require(path.join(ROOT, "lib", "assistantCal.js"));
const I = require(path.join(ROOT, "lib", "characterInitiative.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));

const cases = [
  ["Okay, the user wants a greeting. Keep it short.</think>\n\nHey Tim!", "Hey Tim!", "a closing </think> with no opening one (the template opened it in the prompt)"],
  ["<think>plan</think>Hi", "Hi", "<think> … </think>"],
  ["<thinking>a</thinking>Yes", "Yes", "<thinking>"],
  ["<reasoning>a</reasoning>Yes", "Yes", "<reasoning>"],
  ["[THINK]plan[/THINK]G'day", "G'day", "Mistral [THINK]"],
  ["◁think▷hmm◁/think▷Righto", "Righto", "Kimi ◁think▷"],
  ["<|begin_of_thought|>x<|end_of_thought|>Sure", "Sure", "<|begin_of_thought|>"],
  ["<|channel|>analysis<|message|>hmm<|end|><|start|>assistant<|channel|>final<|message|>Morning!<|return|>", "Morning!", "gpt-oss: only the final channel"],
  ["<|channel|>analysis<|message|>only thoughts", "", "gpt-oss analysis alone = no answer"],
  ["Sure thing.<think>cut off mid-thought", "Sure thing.", "an unclosed block (cut off)"],
  ["I think the meeting's at 2. Think so, anyway.", "I think the meeting's at 2. Think so, anyway.", "the word 'think' in plain speech is kept"],
];
for (const [i, o, n] of cases) check("stripThinking: " + n, L.stripThinking(i) === o, L.stripThinking(i));
const rr = L.readReply({ choices: [{ message: { content: "", reasoning_content: "Tim says hi, I should answer warmly." }, finish_reason: "length" }] });
check("readReply: an answer made only of reasoning_content is marked fromReasoning (a character never shows it)", rr.ok && rr.fromReasoning === true, rr);
check("…a normal answer is not", L.readReply({ choices: [{ message: { content: "Hi" } }] }).fromReasoning === undefined);

const P = { name: "Samantha Guy", bitgen: { speaksAs: "Sam" } };
const cl = [
  ["The user is asking about the board. I should reply warmly and briefly.\n\nAh, the board's Thursday at 2 - want the papers?", "Ah, the board's Thursday at 2 - want the papers?", "a leading paragraph about 'the user' / 'I should reply'"],
  ["Thinking: he wants coffee.\n\nCoffee? Always.", "Coffee? Always.", "a 'Thinking:' paragraph"],
  ["Let me check my notes on long service leave.\n\nSeven years in the ACT gets you about six weeks.", "Seven years in the ACT gets you about six weeks.", "'Let me check my notes' paragraph"],
  ["**Response:** Morning Tim!", "Morning Tim!", "a 'Response:' label"],
  ["Sam: Hey you.", "Hey you.", "her own name as a speaker label (as before)"],
  ["Honestly, the board was a circus today.\n\nThe user manual for the new printer is useless though.", "Honestly, the board was a circus today.\n\nThe user manual for the new printer is useless though.", "only LEADING paragraphs go - and a reply that is all one paragraph is never emptied"],
  ["Okay so the board meets at 2.", "Okay so the board meets at 2.", "ordinary speech ('Okay so') is kept"],
];
for (const [i, o, n] of cl) check("cleanReply: " + n, M.cleanReply(i, P) === o, M.cleanReply(i, P));

check("Sam is a person: her persona (age, Canberra, friends as much as colleagues, never invents a rate), a life story (partner, dog, Mount Ainslie), she / her",
  /everyone calls you Sam/.test(A.PERSONA) && /You're 44/.test(A.PERSONA) && /academic director of a small pathway college in Canberra/.test(A.PERSONA) && /friends as much as colleagues/.test(A.PERSONA)
  && /never invent a rate/.test(A.PERSONA) && /academic director/.test(A.BACKSTORY) && /Biscuit/.test(A.BACKSTORY) && /Mount Ainslie/.test(A.BACKSTORY) && !/3\.38/.test(A.BACKSTORY));
check("her style: short like a chat, contractions, asks back, no lists / 'Certainly!', never AI / prompts / notes, never her thinking, actions only in *asterisks*, calendar and mail only when they matter",
  /one to four sentences/.test(A.STYLE) && /contractions/.test(A.STYLE) && /ask him things back/.test(A.STYLE) && /No lists/.test(A.STYLE) && /Certainly!/.test(A.STYLE)
  && /Never say you are an AI/.test(A.STYLE) && /never mention prompts, notes/.test(A.STYLE) && /Never write your thinking/.test(A.STYLE) && /\*asterisks\*/.test(A.STYLE) && /don't recite them/.test(A.STYLE));
check("the calendar and mail blocks say: don't recite them in conversation", /don't recite the calendar/.test(A.contextBlock([], new Date(2026, 11, 16, 9))) && /only when he asks or something is urgent/.test(require(path.join(ROOT, "lib", "assistantMail.js")).mailBlock([], new Date())));

(async () => {
  const NEW = "Sam386 New", OLD = "Sam386 Old", MINE = "Sam386 Mine", OTHER = "Sam386 Other";
  const style = (n) => { try { return fs.readFileSync(path.join(M.mindDir(n), "instructions.gen"), "utf8"); } catch (e) { return ""; } };
  try {
    const e = A.ensure(undefined, NEW, { sam: true });
    check("ensure (new): her style is written to bitgen/instructions.gen; the persona is the person", e.made && style(NEW).trim() === A.STYLE && e.profile.persona === A.PERSONA && e.profile.backstory === A.BACKSTORY);
    const e2 = A.ensure(undefined, "Sam386 Jo");
    check("…another name gets the same person, under its own name", /^You are Sam386 Jo\. You are Tim's executive assistant/.test(e2.profile.persona) && style("Sam386 Jo").trim() === A.STYLE, e2.profile.persona.slice(0, 80));
    Ch.remove("Sam386 Jo");
    // a Sam made by 3.383 - 3.385 (the old words, no style file)
    Ch.writeProfile(Object.assign(Ch.blank(OLD), { name: OLD, persona: A.PERSONA_383, backstory: A.BACKSTORY_383, assistant: true, llm_file: "stand-in.gguf", bitgen: { speaksAs: "Sam" } }));
    Ch.writeProfile(Object.assign(Ch.blank(MINE), { name: MINE, persona: "Tim's own words for her.", backstory: A.BACKSTORY_383, assistant: true, llm_file: "stand-in.gguf" }));
    fs.mkdirSync(M.mindDir(MINE), { recursive: true }); fs.writeFileSync(path.join(M.mindDir(MINE), "instructions.gen"), "Talk like a pirate.\n");
    let seen = null;
    const complete = async (o) => { seen = o; return { ok: true, text: "Okay, Tim greets me. I should reply warmly.</think>\n\nHey you! *puts the kettle on* How was the drive in?" }; };
    const r = await M.talk({ BASE: ROOT }, { name: OLD, text: "morning sam", now: new Date(2026, 11, 16, 9), complete, mailInbox: () => [] });
    const sys = seen.messages[0].content, up = Ch.readProfile(OLD);
    check("talk: thinking is OFF for a character whatever the 💭 level (think: 'low')", seen.think === "low", seen.think);
    check("…the thinking before a lone </think> never reaches Tim - only what she says", r.ok && r.reply === "Hey you! *puts the kettle on* How was the drive in?", r.reply);
    check("…a 3.383 Sam becomes the person (persona + backstory saved) and gets her style file; her prompt has it under HOW YOU SPEAK AND BEHAVE",
      up.persona === A.PERSONA && up.backstory === A.BACKSTORY && style(OLD).trim() === A.STYLE && /HOW YOU SPEAK AND BEHAVE:\nTalk with Tim the way a real person chats/.test(sys) && /You're 44/.test(sys), { p: up.persona.slice(0, 60) });
    await M.talk({ BASE: ROOT }, { name: MINE, text: "hi", now: new Date(2026, 11, 16, 9), complete, mailInbox: () => [] });
    const mine = Ch.readProfile(MINE);
    check("…Tim's own persona and style file are never replaced (only the untouched built-in words move)", mine.persona === "Tim's own words for her." && mine.backstory === A.BACKSTORY && style(MINE) === "Talk like a pirate.\n" && /Talk like a pirate/.test(seen.messages[0].content));
    const r2 = await M.talk({ BASE: ROOT }, { name: OLD, text: "you there?", now: new Date(2026, 11, 16, 9), complete: async () => ({ ok: true, text: "Tim asks if I am there, I should answer.", fromReasoning: true }), mailInbox: () => [] });
    check("…a reply made only of thinking is not shown: a plain message says what happened", !r2.ok && /Sam did not get to an answer/.test(r2.error) && !/I should answer/.test(r2.error), r2);
    const r3 = await M.talk({ BASE: ROOT }, { name: OLD, text: "you there?", now: new Date(2026, 11, 16, 9), complete: async () => ({ ok: true, text: "<think>only this" }), mailInbox: () => [] });
    check("…nor a reply that is nothing but an unfinished <think>", !r3.ok && /did not get to an answer/.test(r3.error), r3);
    Ch.writeProfile(Object.assign(Ch.blank(OTHER), { name: OTHER, persona: "a pirate", llm_file: "stand-in.gguf" }));
    await M.talk({ BASE: ROOT }, { name: OTHER, text: "ahoy", complete });
    check("an ordinary character: thinking off too, its persona untouched, no style file written", seen.think === "low" && Ch.readProfile(OTHER).persona === "a pirate" && style(OTHER) === "");
    // the brief
    Ch.writeProfile(Object.assign({}, Ch.readProfile(NEW), { llm_file: "stand-in.gguf" }));
    seen = null;
    const b = await I.compose({ BASE: ROOT }, { name: NEW, now: new Date(2026, 11, 16, 9, 30), mailInbox: () => [], complete: async (o) => { seen = o; return { ok: true, text: "<think>brief time</think>Morning! Quiet one today - Biscuit dragged me up Mount Ainslie at six. Coffee at ten?" }; } });
    check("☀ the brief: thinking off, a warmer temperature, written as a message from her (no lists, ends human), and no thinking shown",
      seen.think === "low" && seen.temperature === 0.7 && /texting a colleague and friend/.test(seen.messages[1].content) && b.ok && b.text === "Morning! Quiet one today - Biscuit dragged me up Mount Ainslie at six. Coffee at ten?", { t: seen.temperature, text: b.text });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const n of [NEW, OLD, MINE, OTHER, "Sam386 Jo"]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  fs.rmSync(process.env.BITGEN_CALENDAR_DIR, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
