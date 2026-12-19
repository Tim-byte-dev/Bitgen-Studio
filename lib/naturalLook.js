// bitGen Studio — lib/naturalLook.js (3.428.0): 🙂 CHARACTERS LOOK NATURAL in their pictures and videos - no blushing, no flushed face.
// Tim (17 Dec, verbatim): "can we have the characters look natural for the videos and pictures, no blushing , or flush face. they are
// starting to look like santa."
// Where it comes from: the words a shot is written with (the character's own LLM, the screenplay writer - "she blushes", "rosy cheeks",
// "flushed from the run", "sun-kissed"), lib/characterLoras-era look lines ("flushed and sweaty" - lib/characterLook.js, fixed there) and
// picture models' habit of reddening cheeks with "smiling, warm light". So for a shot with a character in it:
//   clean(prompt)        the blush / flush words taken out (whole phrases; the commas tidied) - pure
//   natural(prompt)      clean + one line asking for natural skin (never "no blush" - a model reads the word, not the "no") - pure
//   negative(neg)        the blush words added to the negative prompt (once) - pictures; a video model uses it only through true CFG
//   scene(prompt, castL) natural() when a StoryBoard scene has a character in it (lib/characterLoras.js forCast who), else as it was
// Used by routes/index.js (/api/genimage b.character, /api/generate f.character - 🤳 🎥 📷 📹 and the portrait) and routes/characters.js
// (the three StoryBoard scene paths). Tests: scripts/test-natural428.js.
"use strict";

// the phrases (longest first) - each with what is next to it: "with rosy cheeks", "cheeks flushed pink", "a slight blush", "blushing"
const ADV = "(?:slightly|faintly|lightly|deeply|softly|gently|a little|a bit|very|bright|bright red|deep red|red|pink|crimson|scarlet|rosy|warm|subtle|soft|faint|light|slight|deep|gentle)";
const WHY = "(?:(?:with|from)\\s+(?:embarrassment|excitement|heat|exertion|pleasure|joy|shyness|pride|happiness|effort|the\\s+(?:heat|cold|sun|run|wind|exercise|workout|wine|climb)))";
const ON = "(?:(?:on|across|over|in)\\s+(?:her|his|their|its|the)\\s+(?:cheeks|face|nose))";
const PHRASES = [
  // "his cheeks turning red", "face going pink with embarrassment"
  new RegExp("(?:\\b(?:her|his|their|its|the)\\s+)?\\b(?:cheeks?|face|nose|complexion)\\s+(?:(?:turning|turned|turns|turn|going|went|gone|getting|got|is|are|was|were|looks?|looking|flushing)\\s+)?(?:(?:slightly|a little|bright|deep|very)\\s+)?(?:red|pink|rosy|crimson|flushed|reddened|scarlet)\\b(?:\\s+" + WHY + ")?", "gi"),
  // "with a slight blush on her cheeks", "she blushes deeply and looks away", "flushed and sweaty", "a light flush from the run" - the verb /
  // noun with its lead-in and what follows (a following "and" too, so the sentence still reads); not "flushed the toilet / flush out"
  new RegExp("(?:\\b(?:with|and)\\s+)?(?:\\b(?:a|an|her|his|their|its)\\s+)?(?:\\b" + ADV + "\\s+)*\\b(?:blush(?:es|ed|ing)?|flush(?:es|ed|ing)?)\\b(?!\\s+(?:the|a|an|it|out|down|away|toilet|water|them|him|her)\\b)(?:\\s+" + ADV + ")*(?:\\s+(?:cheeks?|face))?(?:\\s+" + WHY + ")?(?:\\s+" + ON + ")?(?:\\s+" + WHY + ")?(?:\\s+and\\b\\s*)?", "gi"),
  // "rosy cheeks", "with red cheeks from the cold", "her pink face"
  new RegExp("(?:\\b(?:with|and)\\s+)?(?:\\b(?:her|his|their|its|a|an)\\s+)?(?:\\b(?:slightly|lightly|deeply|bright(?:ly)?|very)\\s+)?\\b(?:rosy|red(?:dened)?|pink(?:ish)?|ruddy|apple|glowing|rouged|reddish|crimson|cherry|flushed)[ -](?:cheek(?:s|ed)?|face(?:d)?|nose|complexion)\\b(?:\\s+" + WHY + ")?(?:\\s+from\\s+(?:the\\s+)?[a-z]+)?", "gi"),
  // the single words
  /\b(?:sun-?kissed|sunburn(?:ed|t)?|wind-?burn(?:ed|t)?|ruddy|rosy-cheeked|red-faced|red-nosed|pink-cheeked|apple-cheeked)\b(?:\s+(?:skin|face|cheeks|glow|complexion))?/gi,
  /\bglow(?:ing)?\s+(?:of\s+)?(?:pink|red|warmth)\s+(?:in|on)\s+(?:her|his|their|the)\s+(?:cheeks|face)\b/gi
];
// 3.462.0 (Tim: "the minimax skin is looking very shiny and plasticy now, it used to look good"): "even skin tone" read as retouched skin -
// the line asks for texture and a matte finish now
const NATURAL = "realistic skin texture with fine pores, matte natural skin";
const NEG = ["blush", "blushing", "flushed face", "red cheeks", "rosy cheeks", "red nose", "sunburn", "oversaturated skin"];

function tidy(s) {
  return String(s).replace(/\(\s*\)/g, "").replace(/\s+([,.;:!?])/g, "$1").replace(/([,;:])(?:\s*[,;:])+/g, "$1").replace(/\b(and|with)\s*([,.;])/gi, "$2")
    .replace(/,\s*(and|with)\s*(?=[,.;]|$)/gi, "").replace(/^\s*[,;:]\s*/gm, "").replace(/[ \t]{2,}/g, " ").replace(/\s+$/gm, "").trim();
}
function clean(prompt) {
  let s = String(prompt == null ? "" : prompt);
  for (const re of PHRASES) s = s.replace(re, "");
  return tidy(s);
}
function natural(prompt) {
  const s = clean(prompt);
  if (!s) return s;
  if (s.toLowerCase().includes(NATURAL)) return s;
  return s + (/[.,;:!?]$/.test(s) ? " " : ", ") + NATURAL;
}
function negative(neg) {
  const cur = String(neg || "").trim(), have = new Set(cur.toLowerCase().split(/\s*,\s*/).filter(Boolean)), add = NEG.filter((w) => !have.has(w));
  return add.length ? (cur ? cur.replace(/[,\s]+$/, "") + ", " : "") + add.join(", ") : cur;
}
function scene(prompt, castL) { return castL && Array.isArray(castL.who) && castL.who.length ? natural(prompt) : prompt; }
module.exports = { PHRASES, NATURAL, NEG, clean, natural, negative, scene };
