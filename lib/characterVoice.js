"use strict";
// bitGen Studio — lib/characterVoice.js (3.372.0): 🔊 A CHARACTER SPEAKS IN ITS OWN VOICE. Tim (14 Dec): "characters speaking their own
// voices" (IDEAS: the talk, the 👥 Room, the 🏛 council and 💌 - each character has voices[]). A character's voice, first found wins:
//   1. its profile's tts_voice - a saved TTS voice (Settings ▸ Audio ▸ voices: a clone or a designed voice) picked for it
//   2. a saved TTS voice with the character's own name
//   3. its first voice clip (the character's voices[] - the same clips the videos use) cloned on the fly (OmniVoice transcribes it)
// The words are cleaned first: no code blocks, no markdown marks, no stage directions in *stars* / (brackets), at most 1200 letters.
//   voiceOf(name) -> {name, how: "picked"|"named"|"clip"|"none", voice?, clip?}   speakAs(name, text) -> tts.speak's answer + {how}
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

module.exports = { spoken, voiceOf, speakAs };
