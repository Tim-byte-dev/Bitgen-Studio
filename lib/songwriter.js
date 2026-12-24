/* bitGen Studio — THE SONGWRITER (2.244.0, Tim verbatim: "when i prompt,
   create a song or make a song, create a song in prompt chat and send the
   lyrics to lyrics in music docker, and style to the style input in music
   docker and title to the title input in music docker").

   The screenplay pattern, for songs: /api/chat detects the ask
   (asksForSong), teaches the LLM the answer shape (FORMAT_NOTE rides the
   system context for that call only), and parses the reply (parse) into
   {title, style, lyrics} — which the response carries as `song` and the
   page pours into the music dock's Title / style caption / Lyrics inputs.
   The parser is tolerant of what chat models actually emit (bold labels,
   stray casing, a closing chat line after the lyrics fenced or labelled),
   and a reply that does not parse is simply a chat reply — never an
   error.
   3.379.2 (Tim: "when i ask the llm to write a song, fill in the audio
   music inputs, right now it sends it to the code docker"): compose /
   generate / pen and "lyrics" count as the ask; LENGTH (seconds) fills the
   Length box; the shape is told never to be a code block; parse is
   tolerant of a missing TITLE (lyrics with section tags still parse), a
   LYRICS label without a colon, lyrics fenced in ``` and labels in a
   fence; the page never hands a song ask to the 💻 Code docker. */
"use strict";

/** "create a song", "make me a song about X", "write a song" — the verb
 *  and the word within one clause. "songbird"/"songs about" don't trip it
 *  without the verb; discussing an existing song doesn't either. */
function asksForSong(text) {
  const t = String(text || "");
  if (!/\b(?:songs?|lyrics)\b/i.test(t)) return false;
  return /\b(?:create|make|write|compose|generate|pen|produce)\b[^.!?\n]{0,60}?\b(?:songs?|lyrics)\b/i.test(t);
}

/** The answer shape, taught to the LLM only when the ask is detected.
 *  TITLE and STYLE are one line each; LYRICS run to the end of the reply
 *  ([verse]/[chorus] tags — the music models' own convention). */
const FORMAT_NOTE = "\n\nTHE USER IS ASKING FOR A SONG. Reply in EXACTLY this "
  + "shape, nothing before TITLE and nothing after the lyrics:\n"
  + "TITLE: <the song's name, one line>\n"
  + "STYLE: <one line for the music model - genre, instruments, voice, "
  + "mood, tempo (e.g. 'warm piano pop, expressive female voice, 88 BPM'); it "
  + "opens with the style the user asked for, never another one>\n"
  + "LENGTH: <how many seconds the song runs, a number like 150>\n"
  + "LYRICS:\n"
  + "[verse]\n<the words, using [verse] / [chorus] / [bridge] tags on their "
  + "own lines>\n"
  + "Plain text - never put any of it in a code block (no ``` fences): it "
  + "goes straight into the app's Music docker.";

/** The reply → {title, style, lyrics} or null (a chat reply is a chat
 *  reply). Labels may arrive bolded (**TITLE:**), any case; the lyrics are
 *  everything after the LYRICS label, code fences stripped. */
const TAG = /^\s*\[(?:intro|verse|pre-?chorus|chorus|bridge|hook|refrain|outro|interlude|instrumental|breakdown|drop|solo)[^\]]*\]\s*$/im;
function parse(reply) {
  const t = String(reply || "").replace(/^\s*```[\w-]*[^\n]*$/gim, "");      // fences (a model that fenced the lyrics anyway)
  const grab = (label) => {
    const m = t.match(new RegExp("^\\s*[#>]*\\s*\\**" + label + "\\**\\s*:\\**\\s*(.+)$", "im"));
    return m ? m[1].replace(/\*+$/g, "").replace(/^["“]|["”]$/g, "").trim() : "";
  };
  const title = grab("TITLE");
  const style = grab("STYLE");
  const lenM = grab("LENGTH").match(/(\d+(?:\.\d+)?)\s*(min|m\b|minutes?)?(?:\D+(\d+))?/i);
  let length = 0;
  if (lenM) length = lenM[2] ? Math.round(+lenM[1] * 60 + (+lenM[3] || 0)) : /:/.test(grab("LENGTH")) ? Math.round(+lenM[1] * 60 + (+lenM[3] || 0)) : Math.round(+lenM[1]);
  const lm = t.match(/^\s*[#>]*\s*\**LYRICS\**\s*:?\**\s*$/im) || t.match(/^\s*[#>]*\s*\**LYRICS\**\s*:\**/im);
  const tm = lm ? null : TAG.exec(t);                                        // no LYRICS label: from the first section tag
  if (!lm && !tm) return null;
  if (!title && !tm && !TAG.test(t.slice(lm.index))) return null;           // no title and no section tags: a chat reply
  let lyrics = (lm ? t.slice(lm.index + lm[0].length) : t.slice(tm.index))
    .replace(/^\s*\**(?:TITLE|STYLE|LENGTH)\**\s*:.*$/gim, "").trim();
  if (!lyrics) return null;
  const out = { title: title.slice(0, 120), style: style.slice(0, 1000), lyrics };
  if (length >= 5 && length <= 600) out.length = length;
  return out;
}

module.exports = { asksForSong, FORMAT_NOTE, parse };
