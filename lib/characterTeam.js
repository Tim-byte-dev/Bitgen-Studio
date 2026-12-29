// bitGen Studio — lib/characterTeam.js (3.407.0): 🤝 THE TEAM - every character knows what the others specialise in, and SENDS TIM TO THE
// SPECIALIST when he asks one of them for something that is another's job; the specialist carries on with his question.
// Tim (16 Dec, verbatim): "let the other characters know what the others specialize in, so if we ask one character they can send us to
// the specialist and continue next".
//
// WHAT A CHARACTER IS TOLD (teamBlock, added to its system prompt in lib/characterMind.js talk()): the other characters that have a
// speciality - their name, the name they go by and the speciality, NOTHING else (no notes, no memory, no mail / calendar / texts:
// those stay Sam's - Tim's standing rule) - plus its own speciality, and one way to pass Tim on, a line of its own:
//     HANDOFF: <their name>
// The line never reaches the chat: talk() returns it as {handoff: {to, speaks}} and the page (index.html chatSend, static/quickchat.js)
// opens the specialist's conversation and asks THEM Tim's own words - never the first character's paraphrase, so nothing private rides
// along. The specialist is told who sent Tim (fromNote) and is not to send him straight back.
//   SPECIALITY    profile.specialty (the character editor's 🎓 Specialty) - or the built-in one: an assistant (Sam, profile.assistant)
//                 and the designer (Kevin, profile.designer - lib/designerKevin.js), the creative director (Jason, profile.director - 3.530.0)
//   specialtyOf(p), teamOf(profiles, me), teamBlock(me, team, from?), parseHandoff(reply, team, o?), fromNote(fromSpeaks), find(team, said)
//   (all pure - scripts/test-team407.js), list(project) -> the team from the characters folder
"use strict";

const ASSISTANT = "Tim's executive assistant - his calendar, appointments and reminders, his mail, texts and calls, Australian employment "
  + "law in the ACT and running the pathway college";
const DESIGNER = "graphic designer - logos and brand identity, stationery (business cards, letterheads), posters, flyers, banners, social "
  + "posts, menus, invitations, packaging and boxes, picture editing; he designs them in bitGen's image editor and Sketcher, and knows how to "
  + "use bitGen's image editor, 📏 Sketcher and timeline inside out (ask him how to do something in them)";   // 3.408.0

const clean = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n || 300);
const speaksOf = (p) => clean((p && p.bitgen && p.bitgen.speaksAs) || (p && p.name ? String(p.name).split(/\s+/)[0] : ""), 60) || clean(p && p.name, 80);

/** what this character is best at ("" = nothing said): its own words first, else the built-in one for Sam / Kevin */
function specialtyOf(p) {
  if (!p) return "";
  const own = clean(p.specialty, 300);
  if (own) return own;
  if (p.assistant) return ASSISTANT;
  if (p.director === true) return require("./directorJason").SPECIALTY;   // 3.530.0
  if (p.designer) return DESIGNER;
  if (p.modeller === true) return require("./sketcherRob").SPECIALTY;   // 3.572.0
  if (p.scriptwriter === true) return require("./scriptJesse").SPECIALTY;   // 3.533.0
  if (p.songwriter === true) return require("./songwriterLeslie").SPECIALTY;   // 3.532.0
  return "";
}
/** the OTHER characters with a speciality -> [{name, speaks, specialty}] (A-Z by the name they go by) */
function teamOf(profiles, me) {
  const mine = String((me && me.name) || me || "");
  return (profiles || []).filter((p) => p && p.name && p.name !== mine && specialtyOf(p))
    .map((p) => ({ name: String(p.name), speaks: speaksOf(p), specialty: specialtyOf(p) }))
    .sort((a, b) => a.speaks.localeCompare(b.speaks) || a.name.localeCompare(b.name));
}
/** the specialist a HANDOFF line names: the full name, the name they go by, or a first name - exact first */
function find(team, said) {
  const s = clean(String(said == null ? "" : said).replace(/^[\s@"'*_`]+|[\s"'*_`.!]+$/g, ""), 120).toLowerCase();
  if (!s) return null;
  const T = team || [];
  return T.find((m) => m.name.toLowerCase() === s) || T.find((m) => m.speaks.toLowerCase() === s)
    || T.find((m) => m.name.toLowerCase().split(/\s+/)[0] === s.split(/\s+/)[0] && (s.split(/\s+/).length === 1 || m.name.toLowerCase().startsWith(s))) || null;
}
/** the part of the system prompt about the team (an empty string when no one else has a speciality) */
function teamBlock(me, team, from) {
  const T = team || [];
  const own = specialtyOf(me);
  if (!T.length) return own ? `YOUR SPECIALITY: ${own}.` : "";
  const lines = T.map((m) => `- ${m.speaks}${m.speaks !== m.name ? ` (${m.name})` : ""}: ${m.specialty}`);
  return (own ? `YOUR SPECIALITY: ${own}.\n\n` : "")
    + "THE TEAM - the other specialists Tim works with (this is all you know about them: their names and what each is best at):\n"
    + lines.join("\n")
    + "\n\nWhen Tim asks you for something that is clearly one of THEIR specialities and not yours, don't try to do it yourself: say in a "
    + "sentence, in your own words, who is best for it, and put this on a line of its own at the end of your answer:\n"
    + "HANDOFF: <their name> | <one sentence TO them saying what Tim wants, Tim in the third person - e.g. \"Tim is looking to get some "
    + "business cards designed.\" - not his question, never asking them who is best>\n"
    + "Tim is then taken straight to them with that note and they carry on from there. Hand off only when the job really is theirs - "
    + "chatting, your opinion and anything you can do well yourself stay with you. Never pass on anything Tim told you in private; the note "
    + "says the job only. Don't write the HANDOFF line anywhere else, and never more than one."
    + (from ? `\n\nTim has just been passed to you by ${clean(from, 60)} with the note below because it is your speciality - talk to Tim about it and take it from here, `
      + `don't send him back to ${clean(from, 60)}.` : "");
}
/** a short note in the receiver's turn (also its history line) */
const fromNote = (fromSpeaks) => fromSpeaks ? `(${clean(fromSpeaks, 60)} sent Tim to you with this)` : "";
/** the HANDOFF line out of a reply -> {text (without it), handoff: {to, speaks} | null}; o.from = who sent Tim here (never straight back),
 *  o.me = this character's name (never to itself) */
function parseHandoff(reply, team, o) {
  const x = o || {}, keep = []; let handoff = null;
  for (const line of String(reply || "").split(/\r?\n/)) {
    const m = /^[\s*_`>•-]*HAND[\s-]?OFF[*_`]*\s*(?:TO)?\s*[:\-–→][*_`]*\s*(.+?)\s*$/i.exec(line);
    if (!m) { keep.push(line); continue; }
    if (handoff) continue;
    const hit = find(team, m[1].replace(/[*_`]+$/g, "").split(/[|,(]/)[0]);
    if (!hit || hit.name === x.me || (x.from && (hit.name === x.from || hit.speaks === x.from))) continue;
    handoff = { to: hit.name, speaks: hit.speaks };
    // 3.461.0 (Tim: "she sent a message to kevin asking who is the best person to design business cards instead of saying to kevin, tim is
    // looking to design some business cards"): the note after "|" - about Tim, in the third person, not a question back to them
    const b = briefOk(m[1].split("|").slice(1).join("|")); if (b) handoff.brief = b;
  }
  let text = keep.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (handoff && !text) text = `${handoff.speaks} is the one for that - I'll pass you over.`;
  return { text, handoff };
}
/** 3.461.0: a hand-off note that will do - says Tim, isn't a "who is best …" question, doesn't talk to Tim as "you" -> the note | "" (pure) */
function briefOk(t) {
  const b = clean(String(t || "").replace(/^[\s"'“”*_`]+|[\s"'“”*_`]+$/g, ""), 300);
  if (b.length < 8 || !/\bTim\b/.test(b)) return "";
  if (/\b(who|which (?:one|person))\b[^.?!]*\b(best|good|right|can|could|should|would)\b/i.test(b) || /\b(you|your)\b/i.test(b.replace(/\bTim\b/g, ""))
    && /\?\s*$/.test(b)) return "";
  return /[.!?]$/.test(b) ? b : b + ".";
}
/** 3.461.0: the note when its LLM wrote none - Tim's words turned round to the third person ("who can design business cards for me?" ->
 *  "Tim is looking for someone to design business cards for him."), else quoted (pure) */
function briefFrom(text) {
  let t = clean(String(text || "").replace(/\s+/g, " ").trim(), 400); if (!t) return "Tim needs a hand with something that is your speciality.";
  const him = (x) => x.replace(/\bI'm\b/gi, "he's").replace(/\bI am\b/gi, "he is").replace(/\bI\b/g, "he").replace(/\b(me|myself)\b/gi, "him")
    .replace(/\bmy\b/gi, "his").replace(/\bmine\b/gi, "his").replace(/\bwe\b/gi, "they").replace(/\bour\b/gi, "their").replace(/\bus\b/gi, "them");
  const m = /^(?:hey|hi|sam|so|ok(?:ay)?)?[,\s]*(?:who|which (?:one|person)|is there (?:someone|anyone)|do (?:you|we) (?:know|have) (?:someone|anyone|a person))\b[^?]*?\b(?:to|who can|that can|who could|that could|for|can)\s+(.+?)[?.!]*$/i.exec(t);
  if (m && m[1].length > 3) return "Tim is looking for someone to " + him(m[1]).replace(/^(?:help (?:him )?(?:with|to)\s+)?/i, (h) => h) + ".";
  const n = /^(?:i(?:'d| would) like|i want|i need|i'm looking|i am looking)\s+(?:to\s+|for\s+)?(.+?)[?.!]*$/i.exec(t);
  if (n && n[1].length > 3) return "Tim " + (/looking/i.test(t.slice(0, 16)) ? "is looking " + (/^for\b/i.test(t.split(/looking\s+/i)[1] || "") ? "for " : "to ") : /need/i.test(t.slice(0, 8)) ? "needs " + (/^to\b/i.test(t.split(/need\s+/i)[1] || "") ? "to " : "") : "would like " + (/^to\b/i.test(t.split(/(?:like|want)\s+/i)[1] || "") ? "to " : "")) + him(n[1]) + ".";
  return `Tim is looking for help with this: "${t.slice(0, 300)}"`;
}
/** the team as the characters folder has it (the profiles) */
function list(project) {
  let L = []; try { L = require("./characters").list(project) || []; } catch (e) { L = []; }
  return L;
}

module.exports = { briefOk, briefFrom, ASSISTANT, DESIGNER, specialtyOf, speaksOf, teamOf, find, teamBlock, fromNote, parseHandoff, list };
