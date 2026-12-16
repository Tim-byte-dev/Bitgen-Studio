// bitGen Studio — lib/characterSelfie.js (3.403.0): 🤳 A SELFIE FROM A SPECIALIST - a photo (or a short video) of themselves, right now.
// Tim (16 Dec, verbatim): "when talking to a specialist, can we add a selfie button and a video selfie button to the prompt chat (icon only
// buttons) use the styles that are set in the prompt docker. get the llm to generate the pictures or videos. use the characters photo as
// reference image or their refmod if it exists."
//   THE WORDS   the character's OWN LLM (its persona, notes - 👗 wardrobe, places - the time of day, the last turns of the talk) writes
//               SAY: <the line it sends with it>  and  PROMPT: <the picture / video prompt, third person, a phone selfie at arm's length>
//   THE LIKENESS  its first picture (profile.images[0]) goes to the render as the first reference (the page puts it in the reference dock
//               for that one render) and its RefMod (profile.refmod - 🧬 Extract RefMod) rides too: routes/index.js /api/generate's
//               `character` field -> refmods (an H3 graph splices it; any other graph says it has no place for it and uses the photo)
//   THE RENDER  the page: the prompt docker's style for that kind (static/quickchat.js selfie() -> generateFrom), the result back in the talk
//   It knows only what any character knows - never Tim's location (that is Sam's alone, and only for routes) - so "where" is its own life.
//   prompt(core, {name, kind: image | video, turns, project, llm_file, now, complete}) -> {ok, say, prompt, kind, photo, refmod} | {ok:false, need}
// Pure (scripts/test-selfie403.js): ASK, parse, fallbackPrompt.
"use strict";
const fs = require("fs");
const path = require("path");

const ASK = {
  image: "Tim asked you for a SELFIE - a photo you take of yourself right now, with your phone at arm's length. Think about where you would be at this "
    + "time of day in your life, what you are wearing (your wardrobe notes), what you are doing and how you feel. Answer in exactly this shape, nothing else:\n"
    + "SAY: <one short line you send with the photo, as you, to Tim>\n"
    + "PROMPT: <the picture, in English, 2-4 sentences, THIRD person: \"a selfie of a <age> <man/woman> …\" - your look as your notes say it, the clothes, "
    + "the place and its light, the expression, a phone camera held at arm's length, natural, photographic>",
  video: "Tim asked you for a VIDEO SELFIE - a few seconds filmed on your phone, held at arm's length, right now. Think about where you would be at this "
    + "time of day in your life, what you are wearing (your wardrobe notes) and what you would do or say to him in those seconds. Answer in exactly this "
    + "shape, nothing else:\nSAY: <one short line you send with the video, as you, to Tim>\n"
    + "PROMPT: <the video, in English, 2-4 sentences, present tense, THIRD person: \"a <age> <man/woman> films a selfie video …\" - your look, the clothes, "
    + "the place and its light, what you do and say (in quotes), the phone held at arm's length moving a little with you>",
};
/** the LLM's answer -> {say, prompt} (SAY / PROMPT lines - bold, bullets and a stray label tolerated; no PROMPT = the whole answer) */
function parse(text) {
  const out = { say: "", prompt: "" }; let cur = null;
  for (const raw of String(text || "").split(/\r?\n/)) {
    const l = raw.replace(/^[\s*_`>•-]+/, "").replace(/[*_`]+\s*$/, "").trim(); if (!l) continue;
    let m;
    if ((m = /^\**say\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = "say"; out.say = m[1].replace(/^["“]|["”]$/g, "").trim(); continue; }
    if ((m = /^\**(?:image |video )?prompt\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = "prompt"; out.prompt = m[1].trim(); continue; }
    if (cur) out[cur] += " " + l;
  }
  if (!out.prompt) out.prompt = String(text || "").replace(/^\s*say\s*:.*$/im, "").trim();
  out.say = out.say.slice(0, 300).trim(); out.prompt = out.prompt.replace(/\s+/g, " ").slice(0, 1500).trim();
  return out;
}
/** no answer from the LLM: a plain prompt from the profile (its age / notes / wardrobe line) */
function fallbackPrompt(p, kind) {
  const who = [p.age ? p.age + "-year-old" : "", p.type === "person" ? "person" : p.subtype || p.type || "person"].filter(Boolean).join(" ");
  return (kind === "video" ? `a ${who} films a short selfie video on a phone held at arm's length, smiling and talking to the camera` : `a selfie of a ${who}, phone held at arm's length, natural light, candid`)
    + (p.notes ? ", " + String(p.notes).slice(0, 300) : "") + (p.wardrobe ? ", wearing " + String(p.wardrobe).slice(0, 160) : "");
}

async function prompt(core, o) {
  const x = o || {}, M = require("./characterMind"), C = require("./characters");
  const kind = x.kind === "video" ? "video" : "image";
  const p = C.readProfile(x.name, x.project); if (!p) throw Object.assign(new Error("no character " + x.name), { status: 404 });
  let llm = String(p.llm_file || "");
  if (p.llm_prompt) llm = String(x.llm_file || "").split(/[\\/]/).pop();
  if (!llm) return { ok: false, need: "llm", error: `${p.name} needs an LLM to think up the ${kind === "video" ? "video" : "photo"} (🧠 beside the name)` };
  const dir = M.mindDir(p.name, x.project), now = x.now || new Date();
  const look = [p.age && `AGE: ${p.age}`, p.height && `HEIGHT: ${p.height}`, p.notes && `HOW YOU LOOK: ${String(p.notes).slice(0, 600)}`, p.wardrobe && `WHAT YOU WEAR: ${String(p.wardrobe).slice(0, 300)}`].filter(Boolean).join("\n");
  const messages = [{ role: "system", content: M.systemPrompt(p, { files: M.readFiles(dir) }, now) + (look ? "\n\nYOUR LOOK:\n" + look : "") }]
    .concat((x.turns || []).slice(-6).filter((t) => t && (t.role === "user" || t.role === "assistant")).map((t) => ({ role: t.role, content: String(t.content || "").slice(0, 1500) })))
    .concat([{ role: "user", content: ASK[kind] }]);
  const complete = x.complete || ((y) => require("./llmChat").complete(core, y));
  let r; try { r = await complete({ messages, llm_file: llm, temperature: 0.8, max_tokens: 400, think: "low" }); } catch (e) { r = { ok: false, error: e.message }; }
  let w = r && r.ok && !r.fromReasoning ? parse(M.cleanReply(r.text, p)) : { say: "", prompt: "" };
  if (!w.prompt) w = { say: w.say, prompt: fallbackPrompt(p, kind) };
  if (!w.say) w.say = kind === "video" ? "Here you go!" : "Here's me right now.";
  try { M.remember(dir, M.speaker(p), kind === "video" ? "(a video selfie, please)" : "(a selfie, please)", `${w.say}\n(sent a ${kind === "video" ? "video selfie" : "selfie"}: ${w.prompt.slice(0, 300)})`, now); } catch (e) { /* the selfie still goes */ }
  // 3.408.3: its likeness - its first picture, else its dataset's (lib/characterPortrait.js); none = the page makes a portrait from its
  // description first (static/charselfie.js) and it becomes the character's picture
  const lk = require("./characterPortrait").likeness(p, x.project);
  return { ok: true, name: p.name, kind, say: w.say, prompt: w.prompt, llm, byLlm: !!(r && r.ok), photo: lk.photo, photoName: lk.photoName, likeness: lk.from, refmod: String(p.refmod || "") };
}
module.exports = { ASK, parse, fallbackPrompt, prompt };
