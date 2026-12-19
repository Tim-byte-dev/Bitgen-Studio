"use strict";
// bitGen Studio — lib/characterVoice.js (3.372.0): 🔊 A CHARACTER SPEAKS IN ITS OWN VOICE. Tim (14 Dec): "characters speaking their own
// voices" (IDEAS: the talk, the 👥 Room, the 🏛 council and 💌 - each character has voices[]). A character's voice, first found wins:
//   1. its profile's tts_voice - a saved TTS voice (Settings ▸ Audio ▸ voices: a clone or a designed voice) picked for it
//   2. a saved TTS voice with the character's own name
//   3. its first voice clip (the character's voices[] - the same clips the videos use) cloned on the fly (OmniVoice transcribes it)
// The words are cleaned first: no code blocks, no markdown marks, no stage directions in *stars* / (brackets), at most 1200 letters.
//   voiceOf(name) -> {name, how: "picked"|"named"|"clip"|"none", voice?, clip?}   speakAs(name, text) -> tts.speak's answer + {how}
// 3.389.0: setVoice(name, voice) / designVoice(name, instruct) - picked from its 🎭 menu or the phone app.
// Pure (Node: scripts/test-charvoice372.js): spoken(text).
const fs = require("fs"), path = require("path");

/** what is worth saying out loud: the prose of a reply */
function spoken(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")                         // code / prompt blocks
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*?([^*]+)\*\*?/g, (m, t) => (/^\s*[a-z][^.!?]*$/i.test(t) && m.startsWith("*") && !m.startsWith("**") ? " " : t))   // *smiles* (an action) out, **bold** kept
    .replace(/\(([^)]{0,80})\)/g, (m, t) => (/^\s*(laughs?|sighs?|smiles?|pauses?|whispers?|grins?|nods?)\b/i.test(t) ? " " : m))
    .replace(/^#+\s*/gm, "").replace(/^\s*[-*•]\s+/gm, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ").trim().slice(0, 1200);
}

function voiceOf(name, project) {
  const characters = require("./characters"), tts = require("./tts");
  const c = characters.readProfile(name, project);
  if (!c) return { name, how: "none", why: `no character called ${name}` };
  const has = (v) => { try { return !!(v && tts.readVoice(v)); } catch { return false; } };
  if (has(c.tts_voice)) return { name: c.name, how: "picked", voice: c.tts_voice };
  if (has(c.name)) return { name: c.name, how: "named", voice: c.name };
  const clip = (c.voices || []).map((f) => path.join(characters.charDir(c.name, project), f)).find((f) => fs.existsSync(f));
  if (clip) return { name: c.name, how: "clip", clip };
  return { name: c.name, how: "none", why: `${c.name} has no voice yet - add a voice clip to the character (or pick a saved voice for it)` };
}

async function speakAs(name, text, project) {
  const tts = require("./tts"), say = spoken(text);
  if (!say) throw new Error("nothing to say");
  const v = voiceOf(name, project);
  if (v.how === "none") throw new Error(v.why);
  const stem = `${String(v.name).replace(/[^A-Za-z0-9]+/g, "_")}_says_${new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14)}`;
  const r = v.voice ? await tts.speak(say, v.voice, stem) : await tts.speak(say, null, stem, { ref: { path: v.clip, text: "", name: v.name } });
  return Object.assign({}, r, { how: v.how, who: v.name });
}

/* 3.389.0 (Tim: "can i add a voice to sam?"): a character's voice is picked or designed here (its 🎭 right-click ▸ 🔊 Voice…, the phone
 * app's 🗂 Sam ▸ 🔊). setVoice(name, voice): a saved TTS voice (Settings ▸ Audio ▸ voices) as its tts_voice ("" = none - its own name /
 * clip again). designVoice(name, instruct): a DESIGNED voice from a description (OmniVoice: "female, middle-aged, moderate pitch,
 * australian accent") saved under the character's own name and picked. */
function setVoice(name, voice, project) {
  const characters = require("./characters"), tts = require("./tts");
  const c = characters.readProfile(name, project); if (!c) throw new Error(`no character called ${name}`);
  const v = String(voice || "").trim();
  if (v) { let ok = false; try { ok = !!tts.readVoice(v); } catch (e) { ok = false; } if (!ok) throw new Error(`no saved voice called "${v}" (Settings ▸ Audio ▸ voices)`); }
  const p = characters.writeProfile(Object.assign({}, c, { tts_voice: v }), project);
  return Object.assign({ ok: true }, voiceOf(p.name, project));
}
function designVoice(name, instruct, project) {
  const characters = require("./characters"), tts = require("./tts");
  const c = characters.readProfile(name, project); if (!c) throw new Error(`no character called ${name}`);
  const vname = String(c.name).replace(/[^A-Za-z0-9._ -]+/g, "").trim().slice(0, 48) || "voice";
  tts.saveDesignVoice(vname, instruct);                                   // its own errors: no description / a clone of that name
  return setVoice(c.name, vname, project);
}

/** 3.471.0 (Tim: "<picture4> will be the users picture + refmod + voice .. for minimax h3 video"): its first voice clip (the character's
 *  voices[] - the clips the StoryBoard's videos use) -> {path, file} | null */
function clipOf(name, project) {
  try {
    const characters = require("./characters"), c = characters.readProfile(name, project); if (!c || !Array.isArray(c.voices) || !c.voices.length) return null;
    const file = path.basename(String(c.voices[0])), p = path.join(characters.charDir(c.name, project), file);
    return fs.existsSync(p) ? { path: p, file, name: c.name } : null;
  } catch (e) { return null; }
}
module.exports = { spoken, voiceOf, speakAs, setVoice, designVoice, clipOf };
