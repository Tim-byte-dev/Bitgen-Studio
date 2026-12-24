// bitGen Studio - lib/realita.js (3.543.0): SENSENOVA-REALITA, A CHARACTER THAT TALKS - what a render with one of its two video styles needs.
// Tim: "is this worth adding? https://huggingface.co/sensenova" ... "ok, lets go with your suggestion" (an optional add-on with its own video
// style, to compare with his H3 selfies).
//
// Realita (SenseTime, a fine-tune of MiniMax H3) keeps ONE person talking in one framing: a picture, a description, and short lines with their
// moments. It works in pieces of 17 frames that look back at the ones before, so ComfyUI needs bitGen's own node for it
// (comfy_nodes/ComfyUI-bitGen-Studio/h3_talk.py); scripts/realita.py turns the prompt into its two kinds of words.
//   H3 Realita (speaks your words)       it says what the prompt says; a sound = whose voice it is
//   H3 Realita (follows a recording)     the lips follow the sound, word for word; the clip is as long as it
//   kindOf(style)  -> "talk" | "recording" | null
//   ceiling(style) -> 957 | 0          the longest clip in one go (39.9 s)
//   forGenerate({style, pictures, sounds, frames, characterVoice}) -> {error} | {mode, frames, notes} | null (another style)
"use strict";
const path = require("path");
const CEILING = 957, FPS = 24;
const WF = { talk: "comfy_workflows/h3_realita_talk.json", recording: "comfy_workflows/h3_realita_recording.json" };
const STYLES = { talk: "H3 Realita (speaks your words)", recording: "H3 Realita (follows a recording)" };

function kindOf(st) {
  const s = st && st.kind === "video" ? [st.workflow].concat(Object.values(st.workflows || {})).map((x) => String(x || "").replace(/\\/g, "/")) : [];
  const m = s.map((x) => /(?:^|\/)h3_realita_(talk|recording)\.json$/i.exec(x)).find(Boolean);
  return m ? m[1].toLowerCase() : null;
}
const ceiling = (st) => (kindOf(st) ? CEILING : 0);
/** frames on H3's grid (17n + 5), at most the ceiling */
const grid = (n) => Math.min(CEILING, Math.max(22, Math.ceil((Math.max(1, n) - 5) / 17) * 17 + 5));

function forGenerate(o, deps) {
  const x = o || {}, kind = kindOf(x.style), notes = [];
  if (!kind) return null;
  if (!(x.pictures > 0)) return { error: `"${x.style.name}" needs a picture of the person as the clip begins - it keeps that picture's framing. Put one in the References docker` };
  let frames = Math.max(1, parseInt(x.frames, 10) || 120);
  if (kind === "recording") {
    const snd = (x.sounds || []).find((p) => p !== x.characterVoice);
    if (!snd) return { error: `"${x.style.name}" makes the lips follow a recording - put the speech (or a song's vocals) in the References docker, or pick "${STYLES.talk}"` };
    const sec = ((deps && deps.duration) || require("./core").probeDuration)(snd);
    if (sec > 0) {
      frames = Math.min(CEILING, Math.max(5, Math.round(sec * FPS)));
      notes.push(`Realita: ${(frames / FPS).toFixed(1)} s - as long as ${path.basename(snd)}` + (sec * FPS > CEILING + 1 ? ` (it is ${sec.toFixed(0)} s; ${Math.floor(CEILING / FPS)} s fit in one go)` : ""));
    }
  } else if (frames > CEILING) { notes.push(`Realita makes up to ${Math.floor(CEILING / FPS)} s in one go - the clip is that long, not ${(frames / FPS).toFixed(0)} s`); frames = CEILING; }
  if (x.pictures > 1) notes.push("Realita works from one picture - the first one");
  return { mode: "ref2va", kind, frames, notes };
}
module.exports = { CEILING, WF, STYLES, kindOf, ceiling, grid, forGenerate };
