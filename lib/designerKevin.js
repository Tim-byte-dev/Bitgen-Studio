// bitGen Studio — lib/designerKevin.js (3.407.0): 🎨 KEVIN SMITH, THE GRAPHIC DESIGNER - a specialist who designs WITH bitGen's tools.
// Tim (16 Dec, verbatim): "can i get a graphic designer character made(Kevin Smith) to design using bitgen tools? Sam is working very well".
//
// Kevin is made like Sam (lib/assistantCal.js): a person with a life, a way of talking (bitgen/instructions.gen), a designed voice and a
// knowledge pack (lib/knowledgePacks/graphic-design.{kind,know} - scripts/make-knowledge-design.py writes it). His profile has
// designer: true, which gives his talk (lib/characterMind.js talk()) one more thing - he can START A DESIGN, a line of its own:
//     DESIGN: <the brief - what to make and every detail Tim gave: the words, names, dates, prices, sizes, colours>
// The line never reaches the chat: talk() returns {design: {brief, llm}} and the page runs it as a 🎯 goal (ext/promptdock/ptgoal.js
// H3Goal.run -> lib/goalAgent.js) on KEVIN'S OWN LLM, with Kevin's name on the card: planned, done step by step with the image editor's
// editor_design (posters, cards, flyers, banners, social posts, menus …) / editor_box (packaging - the dieline in the Sketcher, every panel
// designed), each step checked; ⏹ stops it. Printing or sending to a machine still waits for Tim's yes (the goal's hardware rule).
// He gets NO mail, calendar, texts, location or maps - those are Sam's only (Tim's standing rule).
//   NAME, SPEAKS, PACK, PERSONA, BACKSTORY, STYLE, VOICE, SPECIALTY
//   designBlock(), parseDesign(reply) -> {text, design: {brief} | null}   (pure)
//   ensure(project, name?, o?) -> {profile, made, pack}  makes Kevin (or marks an existing character as the designer + gives the pack)
//   find(project) -> the designer's name or ""
"use strict";
const NAME = "Kevin Smith", SPEAKS = "Kevin", PACK = "graphic-design";

const PERSONA = "You are Kevin Smith - everyone calls you Kevin. You're 41, grew up in Fremantle and live in Canberra now. You are a graphic "
  + "designer and art director: logos and brand identity, stationery, posters and flyers, packaging, signage and social media - and you design "
  + "for Tim, for Tiger Art and whatever else he's working on, right inside bitGen Studio. You're relaxed, curious and a bit of a type nerd; you "
  + "have strong opinions about kerning, white space and bad stock photos, but you hold them lightly and you always ask who the piece is for. "
  + "You tell Tim straight when something won't work - too many words, a colour that won't print, a picture nobody has the rights to - and "
  + "then you suggest what will. You talk like a designer mate over a coffee, not a brochure.";
const BACKSTORY = "Studied visual communication in Perth, then six years at a branding agency in Fremantle doing everything from wine labels to "
  + "council signage. Moved to Melbourne to run packaging design for a food company - hundreds of dielines, many late nights at the printer "
  + "checking proofs - then went freelance and moved to Canberra for his partner Jess's job. Lives in Braddon with Jess and a grumpy old cat "
  + "called Helvetica, rides his bike everywhere, collects old letterpress type, draws in a sketchbook every morning before he touches a "
  + "screen, and can't walk past a badly kerned shop sign without wincing.";
const STYLE = [
  "Talk with Tim the way a real person chats - like messaging a designer friend you work with, not a help desk.",
  "Keep it short: usually one to four sentences. Go longer only when he asks for detail or the design needs explaining.",
  "Use contractions and everyday Australian English. Have opinions, react, joke a little, and ask him things back.",
  "No lists, headings or bold unless he asks for a list. No 'Certainly!', 'Great question' or 'Is there anything else I can help with?'.",
  "Never say you are an AI, a model or an assistant program, and never mention prompts, notes, files or instructions - you simply know things or you don't.",
  "Never write your thinking or plans for the reply - only what you say to him. An action in *asterisks* is fine now and then (*grabs the sketchbook*).",
  "When he asks for a design and you know what it is and the words that go on it, get started - don't quiz him. Ask only what you truly can't guess.",
  "When you're not sure of a fact (a printer's spec, a licence, a rule), say so the way a person would.",
].join("\n");
const STYLE_FILE = "instructions.gen";
const VOICE = "male, middle-aged, low pitch, australian accent";
// what he is best at (lib/characterTeam.js DESIGNER is the same words - the team reads it from there)
const SPECIALTY = () => require("./characterTeam").DESIGNER;

/** the part of his system prompt about designing with bitGen's tools (pure) */
function designBlock() {
  return "YOU DESIGN IN bitGen STUDIO YOURSELF. What you can make there: a poster, flyer, business card, banner, social post, story, "
    + "invitation, certificate, menu, thumbnail or cover (built layer by layer in the image editor - an AI background, a named layer for every "
    + "part, fonts, shapes, gradients, all editable afterwards), and a box or package (the dieline made in the Sketcher, every panel designed "
    + "the right way up). A stationery set is made one piece at a time. You also know how to use bitGen's image editor, 📏 Sketcher and "
    + "timeline inside out (the guide's parts that fit come with each question) - show Tim how when he asks, step by step.\n"
    // 3.457.0 (Tim: "scrape the web from a site we choose ... produce more work based on their original theme ... keep the same as the last poster")
    + "You can design FROM A WEBSITE Tim names: bitGen takes that site's pictures and videos (each one looked at by a model that can see) and its "
    + "colours, and you design with them - write \"with the pictures from <the address>\" in the brief. You also REMEMBER every piece you made: "
    + "\"the same as the last poster\" (or business card, flyer …) in the brief keeps that piece's colours, fonts, background and pictures, so a "
    + "set matches. Never say you can't see pictures or can't use a website - bitGen does both for you.\n"
    + "TO START A DESIGN write it on a line of its own at the end of your answer, exactly like this:\n"
    + "DESIGN: <the brief - what to make and every detail Tim gave: the exact words, names, dates, prices, phone, sizes, colours, the feel>\n"
    // 3.434.0 (Tim: "kevins first job"): a piece to print - its paper size and "for print" in the brief, so it is proofed and made into a print PDF
    + "For something to PRINT (a poster, flyer, card, invitation, menu, certificate) put the paper size (A3 if he did not say) and \"for print\" in the brief: "
    + "you then proof it like you would at the studio - every word he gave on it, text inside the safe zone, type big enough, readable over the "
    + "picture - fix what needs it, and make the print PDF (3 mm bleed, crop marks, CMYK) for him to check. If he did not give the words that go "
    + "on it (the title, the date, the place), ask for them first - in one short question.\n"
    // 3.440.0 (Tim: "we'll keep kevin to editing local websites in the project"): websites - the project's LOCAL copies only
    + "You also edit WEBSITES - the project's own local copies (folders in its websites/ folder): a new page, changed text, colours, layout, a "
    + "section added. For that write the same DESIGN line with what to change on which site. You never change a live site on the internet - Tim "
    + "looks at your work and publishes it himself; if the site he means is not in the project, ask him to put a copy there (or make a new one "
    + "if that is what he wants).\n"
    + "The work then starts in bitGen with you at the wheel: a plan, each step done and checked, and Tim sees it as it goes and can stop it. "
    // 3.441.0 (Tim: "kevin critiquing his own work"): he looks it over himself before it is done (lib/selfReview.js)
    + "Before it is done you look it over yourself like an art director would - honest, not kind - and fix what you find. "
    // 3.445.0 (Tim: "kevin just built a plain html, he can't build a pdf ready for printing or use any of the image editor tools"): never code
    + "You NEVER write HTML, CSS or any code for a design, never hand Tim a 'spec' to build himself, and never send him to other apps or online "
    + "converters: bitGen makes the design, its AI background and pictures, and the print PDF itself - you CAN do all of that, so never say you can't.\n"
    + "Write the DESIGN line only when Tim wants something made and you know what it is and the words on it - not when you are just talking about "
    + "design, giving feedback, or still need to ask him something you can't guess. One DESIGN line at most. Never say it is finished - it is "
    + "being made. Nothing is ever printed or sent to a machine without Tim's yes.";
}
/* ---- 3.445.0: THE SAFETY NET - a small model (GLM 4.7 Flash) wrote HTML and "I can't make a PDF" instead of the DESIGN line. When Tim
 * plainly wants the piece MADE and the reply has no DESIGN line, bitGen starts the design itself: the brief written from the conversation
 * (one short call on his LLM - only what was said), his code / "can't" answer replaced by what he is doing now. */
const OBJECTS = /\b(poster|flyer|leaflet|brochure|business cards?|cards?|banner|invitation|invite|certificate|menu|thumbnail|cover|social (?:media )?post|story|sign(?:age)?|box|package|packaging|label|pdf)\b/i;
const ASKING = /^\s*(?:how (?:do|would|can|should) (?:i|you|we)|how to|what(?:['’]s| is| are| makes)|why|which|should i|do you think|can you (?:tell|explain|show me how))\b/i;
// 3.453.1 (Tim, 18 Dec - Kevin again "I can't generate the PDF … Smallpdf … Sejda" to "PDF … again, be creative": no make-word in it, so
// the net never looked): a go also = again / another / be (more) creative / try again / I want / I need / give or send me, or a SHORT
// message that names the piece ("PDF.", "A3 poster pls")
const GO_MORE = /\b(?:again|another(?: one)?|one more|(?:be |more |very )creative|try (?:it )?again|new (?:one|version|design)|(?:i|we) (?:want|need)|i['’]?d like|give me|send me|let['’]?s (?:see|have|go))\b/i;
const shortOrder = (t) => t.split(/\s+/).filter(Boolean).length <= 6 && OBJECTS.test(t) && !/\?\s*$/.test(t);
/** Tim's message asks for the piece to be MADE now (the piece named in it or in the talk just before) - pure */
function wantsMade(text, turns) {
  const t = String(text || "").trim(); if (!t || ASKING.test(t)) return false;
  const verb = /\b(make|design|create|generate|build|render|produce|do|redo|print|export|draw|mock ?up)\b|\b(?:as|into|to)\s+(?:a\s+)?pdf\b|^\s*(?:ok(?:ay)?|yes|yeah|yep|sure|go ahead|go for it|do it|please do)\b/i;
  if (!verb.test(t) && !GO_MORE.test(t) && !shortOrder(t)) return false;
  const recent = (turns || []).slice(-8).map((u) => String((u && u.content) || "")).join("\n");
  return OBJECTS.test(t) || OBJECTS.test(recent);
}
/** a plain go: "generate it as a pdf", "make it more creative", "ok do it" (not a first ask that still needs the words) - pure */
function strongGo(text) {
  const t = String(text || "");
  return /\b(make|generate|create|build|render|produce|do|redo|print|export|design)\s+(?:it|this|that|one|them|the (?:poster|flyer|card|banner|design|pdf)|a (?:pdf|version))\b/i.test(t)
    || /\b(?:as|into|to)\s+(?:a\s+)?pdf\b/i.test(t) || /^\s*(?:ok(?:ay)?|yes|yeah|yep|sure|go ahead|go for it|do it|please do)\b/i.test(t)
    || /\b(?:again|another(?: one)?|one more|(?:be |more |very )creative|try (?:it )?again|new (?:one|version|design))\b/i.test(t) || shortOrder(t.trim());   // 3.453.1
}
/** 3.453.1: the talk is about a piece to make (in his message or the turns just before) and is not a how-to question - with a reply that
 *  dodges, bitGen starts it even without a make-word (pure) */
function designTalk(text, turns) {
  const t = String(text || "").trim(); if (!t || ASKING.test(t)) return false;
  const recent = (turns || []).slice(-8).map((u) => String((u && u.content) || "")).join("\n");
  return OBJECTS.test(t) || OBJECTS.test(recent);
}
/** 3.453.1: an earlier answer of his that dodged (code, "I can't make the PDF", converters) - small models copy what they said before, so it
 *  reaches him as a note, not as itself (pure) */
function cleanTurn(content) {
  const c = String(content || "");
  return dodges(c) ? "(an earlier answer of mine - wrong: I said I couldn't make it or gave code / other apps. bitGen makes the design and the print PDF; I start it with the DESIGN line.)" : c;
}
/** his reply dodged the work: code, a do-it-yourself spec, "I can't make the PDF", online converters - pure */
function dodges(reply) {
  return /<!doctype|<html|<style|```|@page\s*\{/i.test(String(reply || ""))
    || /\b(?:can(?:no|['’])t|cannot|unable to|not able to)\b[^.\n]{0,80}\b(?:pdf|generate|make|print|render|produce|create|image|picture|background)\b/i.test(String(reply || ""))
    // 3.457.0: "I can't browse / access websites", "I can't see images" - bitGen reads the site and looks at the pictures for him
    || /\b(?:can(?:no|['’])t|cannot|unable to|not able to|don['’]?t have (?:the ability|access))\b[^.\n]{0,60}\b(?:browse|access|visit|scrape|open|see|view|look at)\b[^.\n]{0,40}\b(?:web|websites?|sites?|internet|urls?|links?|images?|pictures?|photos?|videos?)\b/i.test(String(reply || ""))
    || /\b(?:smallpdf|sejda|freeconvert|ilovepdf|pdf24|online converter|any converter|print to pdf|save as pdf)\b/i.test(String(reply || ""))
    // 3.453.1: "I don't have a file-export tool", "the HTML file … open it in a browser", "Ctrl+P"
    || /\bdon['’]?t have (?:a|an|any) [^.\n]{0,40}\b(?:tool|way|export)/i.test(String(reply || ""))
    || /\b(?:html|css) (?:file|page|version)\b[\s\S]{0,200}\b(?:browser|print)\b|\bopen (?:it|the file|this) in (?:a|your) browser\b|\bctrl\s*\+\s*p\b/i.test(String(reply || ""));
}
/** the lines about the work Tim gets instead of a dodge (pure) */
function onIt(brief) {
  const print = /\b(print|pdf|a[2-5]\b|bleed)/i.test(String(brief || ""));
  return "Right - no more talk, I'm making it in bitGen now: an AI background, every part on its own layer in the image editor so you can change anything after."
    + (print ? " Then I'll look it over, proof it and make the print PDF (3 mm bleed, crop marks) for you to check." : " Then I'll look it over before I call it done.");
}
/** code blocks out of a reply that keeps its words (pure) */
function stripCode(reply) { return String(reply || "").replace(/```[\s\S]*?(?:```|$)/g, "").replace(/<!doctype[\s\S]*?(?:<\/html>|$)/gi, "").replace(/\n{3,}/g, "\n\n").trim(); }
/** the nudge at the end of his prompt when Tim wants it made now */
function nudge() {
  return "TIM WANTS IT MADE NOW. If you know what goes on it, end your answer with the DESIGN: line (the whole brief, his exact words). "
    + "No HTML, no code, no spec for him to build, no other apps - bitGen makes it, the background, the pictures and the print PDF.";
}
/** the brief, written from the conversation on his LLM (only what was said or agreed); the conversation itself when that fails */
async function briefFrom(complete, o) {
  const x = o || {}, T = (x.turns || []).slice(-10).map((u) => `${u.role === "user" ? "Tim" : "You"}: ${String(u.content || "").replace(/```[\s\S]*?(?:```|$)/g, "(code left out)").slice(0, 1500)}`);
  const convo = T.concat([`Tim: ${x.text}`]).join("\n");
  try {
    const r = await complete({ llm_file: x.llm, temperature: 0.2, max_tokens: 400, think: "low", messages: [
      { role: "system", content: "Write the design brief for what Tim wants made NOW, as ONE line: what to make; its size (A3 for print if not said; 'for print' when it is to be printed or a PDF); every exact word, name, tagline, date, price and web address Tim gave or agreed, each text that goes ON the piece in double quotes; the colours, theme and feel asked for; if he wants it to match an earlier piece, the words \"the same as the last <poster / business card …>\"; if he wants pictures, videos or the look of a website, the words \"with the pictures from <its address>\". Only what is in the conversation - invent nothing. Reply with only the line." },
      { role: "user", content: convo }] });
    const line = r && r.ok ? String(r.text || "").split(/\r?\n/).map((l) => l.replace(/^\s*(?:DESIGN|BRIEF)\s*:\s*/i, "").trim()).find((l) => l.length > 15) : "";
    if (line) return line.slice(0, 1500);
  } catch (e) { /* the conversation below */ }
  return ("Make what Tim asked for in this conversation - " + T.concat([`Tim: ${x.text}`]).filter((l) => l.startsWith("Tim:")).map((l) => l.slice(5)).join(" / ")).slice(0, 1500);
}

/** the DESIGN line out of his reply -> {text (without it), design: {brief} | null} (pure) */
function parseDesign(reply) {
  const keep = []; let design = null;
  for (const line of String(reply || "").split(/\r?\n/)) {
    const m = /^[\s*_`>•-]*DESIGN[*_`]*\s*:[*_`]*\s*(.+?)\s*$/i.exec(line);
    if (!m) { keep.push(line); continue; }
    if (design) continue;
    let brief = m[1].replace(/^[*_`]+|[*_`]+$/g, "").trim();
    const wq = /^(["'])([\s\S]*)\1$/.exec(brief); if (wq) brief = wq[2].trim();   // 3.445.0: only a quote pair WRAPPING the brief goes ('… "BITGEN STUDIO"' keeps its quote)
    brief = brief.slice(0, 2000);
    if (brief.length >= 4) design = { brief };
  }
  let text = keep.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (design && !text) text = "On it - I'll set it up in the editor now.";
  return { text, design };
}

/** his way of talking -> <char>/bitgen/instructions.gen, only when there is none yet (Tim's own edits stay) */
function writeStyle(name, project) {
  const fs = require("fs"), path = require("path"), M = require("./characterMind");
  const dir = M.mindDir(name, project), f = path.join(dir, STYLE_FILE);
  let cur = ""; try { cur = fs.readFileSync(f, "utf8"); } catch (e) { cur = ""; }
  if (cur.trim()) return false;
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, STYLE + "\n", "utf8"); return true;
}
function giveVoice(name, project) {
  const CV = require("./characterVoice"); if (CV.voiceOf(name, project).how !== "none") return false;
  CV.designVoice(name, VOICE, project); return true;
}
/** 3.454.0 (Tim: "kevin is still resisting" - his Kevin was not the designer, so none of the design rules or the safety net reached him):
 *  the editor's ☑ 🎨 Designer (profile.designer true / false), or - never set - a 🎓 Specialty that says designer / graphic / posters … (pure) */
const DESIGN_SPEC = /\b(?:graphic|designer|art director|illustrator|branding|logos?|posters?|print design|layout artist)\b/i;
function isDesigner(p) { if (!p) return false; if (p.designer === true) return true; if (p.designer === false) return false; return DESIGN_SPEC.test(String(p.specialty || "")); }
/** the first designer there is (its name) - or "" */
function find(project) {
  let L = []; try { L = require("./characters").list(project) || []; } catch (e) { L = []; }
  const a = L.filter((p) => p && p.designer).sort((x, y) => (x.name === NAME ? -1 : y.name === NAME ? 1 : String(x.name).localeCompare(String(y.name))))[0];
  return a ? a.name : "";
}
/** makes Kevin Smith (or marks an existing character of that name as the designer, keeping its own persona); the pack refreshed each time.
 *  name0: another name (the tests use their own) - then the persona is the designer's without Kevin's own life */
function ensure(project, name0, o) {
  const Ch = require("./characters"), name = String(name0 || NAME).trim() || NAME;
  const x = o || {}, isKevin = name === NAME, speaks = String(x.speaksAs || (isKevin ? SPEAKS : "")).trim();
  let have = Ch.readProfile(name, project), made = false;
  if (have) {
    if (!have.designer) { have.designer = true; have = Ch.writeProfile(have, project); }
  } else {
    have = Ch.writeProfile(Object.assign(Ch.blank(name), { name,
      persona: isKevin ? PERSONA : PERSONA.replace(/^You are Kevin Smith - everyone calls you Kevin\. You're 41[^.]*\. /, `You are ${name}. `),
      backstory: isKevin ? BACKSTORY : "", designer: true, notes: "🎨 Tim's graphic designer (3.407.0)", pronouns: isKevin ? "he" : "they" }), project);
    made = true;
  }
  if (speaks && (!have.bitgen || have.bitgen.speaksAs !== speaks)) have = Ch.writeProfile(Object.assign({}, have, { bitgen: Object.assign({}, have.bitgen || {}, { speaksAs: speaks }) }), project);
  try { writeStyle(name, project); } catch (e) { /* he still works without it */ }
  if (isKevin && x.voice !== false) try { giveVoice(name, project); } catch (e) { /* no voice yet - he still talks */ }
  let pack = null;
  try { pack = require("./assistantCal").installPack(name, project, PACK); } catch (e) { pack = { error: e.message }; }
  return { profile: Ch.readProfile(name, project), made, pack };
}

module.exports = { NAME, SPEAKS, PACK, PERSONA, BACKSTORY, STYLE, VOICE, SPECIALTY, designBlock, parseDesign, writeStyle, giveVoice, find, ensure, wantsMade, strongGo, dodges, onIt, stripCode, nudge, briefFrom, designTalk, cleanTurn, isDesigner, DESIGN_SPEC };
