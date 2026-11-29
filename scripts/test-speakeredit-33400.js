#!/usr/bin/env node
// bitGen Studio 3.34.0 - EDITOR-GAP Round 2 item 2b: EDITING BY WHO SPEAKS (static/speakeredit.js): 🎥 multi-camera
// auto-switch (each speaker's angle, a lead, the shortest shot, a wide angle for the pauses) and ⇵ checkerboard dialogue
// (each speaker's lines onto a track of their own). The page wiring (multicam.js, captions.js) is checked by
// scripts/test-speakeredit-ui.js.
"use strict";
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
const S = require(path.join(ROOT, "static", "speakeredit.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };

const cues = [{ start: 0, end: 2, spk: 0, text: "a" }, { start: 2.1, end: 3, spk: 0, text: "b" }, { start: 3.2, end: 6, spk: 1, text: "c" },
  { start: 6.2, end: 6.8, spk: 0, text: "yes" }, { start: 7, end: 10, spk: 1, text: "d" }, { start: 13, end: 15, spk: 0, text: "e" }, { start: 15.5, end: 16, text: "nobody" }];
const T = S.turns(cues);
check("turns: one speaker's run joined (a pause under 1.2 s), a cue nobody says left out", T.length === 5 && T[0].start === 0 && T[0].end === 3 && T[1].spk === 1 && !T.some((t) => t.start === 15.5), T);
const c1 = S.autoCuts(T, { 0: 0, 1: 1 }, { a: 0, b: 20 });
check("auto-switch: each speaker's angle a moment (0.25 s) before they speak; the 0.6 s \"yes\" does not cut away (shortest shot 1.5 s)",
  JSON.stringify(c1) === JSON.stringify([{ t: 0, a: 0 }, { t: 2.95, a: 1 }, { t: 12.75, a: 0 }]), c1);
const c2 = S.autoCuts(T, { 0: 0, 1: 1 }, { a: 0, b: 20, wide: 2 });
check("...with a wide angle: the 3 s pause (10 - 13 s) goes wide, back to the speaker as they start", JSON.stringify(c2) === JSON.stringify([{ t: 0, a: 0 }, { t: 2.95, a: 1 }, { t: 10.3, a: 2 }, { t: 12.75, a: 0 }]), c2);
const c3 = S.autoCuts(T, { 0: 0, 1: 1 }, { a: 0, b: 20, minShot: 0.3 });
check("...a shorter shortest shot: the \"yes\" gets its own cut", c3.some((c) => c.t === 5.95 && c.a === 0) && c3.some((c) => c.t === 6.75 && c.a === 1), c3);
const c4 = S.autoCuts(T, { 0: "", 1: 1 }, { a: 0, b: 20 });
check("a speaker with no angle keeps the shot: everything on speaker 2's angle", JSON.stringify(c4) === JSON.stringify([{ t: 0, a: 1 }]), c4);
check("nobody has an angle: no cuts (the old ones stay)", S.autoCuts(T, {}, { a: 0 }).length === 0);
const c5 = S.autoCuts(T, { 0: 0, 1: 1 }, { a: 1, b: 9 });
check("kept to the angles' range (starts at its start, nothing after its end)", c5[0].t === 1 && c5.every((c) => c.t < 9), c5);

/* ---- checkerboard */
const v = { name: "talk.mp4", src: "video", start: 10, in: 5, out: 25, dur: 30 }, a2 = { name: "mic2.wav", start: 30, in: 0, out: 10, dur: 10 };
const ck = S.checker([{ c: v, kind: "v1" }, { c: a2, kind: "aud" }], [
  { start: 11, end: 13, spk: 0 }, { start: 13.05, end: 14, spk: 0 }, { start: 14.5, end: 16, spk: 1 }, { start: 10, end: 10.5, spk: 1 }, { start: 31, end: 33, spk: 1 }, { start: 50, end: 51, spk: 0 }, { start: 20, end: 21 }],
  [{ name: "Ann" }, { name: "Sam" }], { pad: 0.15 });
const A = ck.tracks.find((t) => t.spk === 0), B = ck.tracks.find((t) => t.spk === 1);
check("checkerboard: one track per speaker (🗣 Ann, 🗣 Sam), in speaker order", ck.tracks.length === 2 && A.name === "🗣 Ann" && B.name === "🗣 Sam" && ck.tracks[0] === A);
check("Ann's two touching lines are one clip from the source (in = 5 + 0.85, out to 14.15 on the timeline), with a 0.15 s handle",
  A.clips.length === 1 && A.clips[0].name === "talk.mp4" && A.clips[0].start === 10.85 && A.clips[0].in === 5.85 && Math.abs(A.clips[0].out - 9.15) < 1e-6 && A.clips[0].dialogue === 0, A.clips);
check("Sam's lines from both files: the clip's start (no handle before 10 s), the other file's own in point",
  B.clips.length === 3 && B.clips[0].start === 10 && B.clips[0].in === 5 && B.clips.some((c) => c.name === "mic2.wav" && c.start === 30.85 && c.in === 0.85 && Math.abs(c.out - 3.15) < 1e-6), B.clips);
check("a line no clip says (50 s) and one nobody says are left out; the clips that gave lines listed (their own sound goes off)",
  !A.clips.some((c) => c.start > 40) && ck.used.length === 2 && ck.used.includes(v) && ck.used.includes(a2));
const ret = S.checker([{ c: Object.assign({}, v, { fx: { speed: 2 } }), kind: "v1" }], [{ start: 11, end: 13, spk: 0 }], []);
check("a retimed clip is not split (its source times do not follow the timeline's)", ret.tracks.length === 0 && ret.used.length === 0);
check("an unnamed speaker: 🗣 Speaker 2", S.checker([{ c: v }], [{ start: 11, end: 12, spk: 1 }], []).tracks[0].name === "🗣 Speaker 2");

/* ---- wiring */
const mc = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "multicam.js"), "utf8"), cj = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "captions.js"), "utf8"), ix = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8");
check("🎥 Multi-camera: 🗣 Find who speaks (the captions' speakers, else found on the 🎥 Sound - asked for when not here), an angle per speaker, pauses, ⚡ Switch",
  /id="tmcFind"/.test(mc) && /data-tmcspk=/.test(mc) && /id="tmcWide"/.test(mc) && /id="tmcAuto"/.test(mc) && /NI\.ensure\("speakers"/.test(mc) && /capTurns\(\)/.test(mc));
check("💬 Captions ▸ 🗣 Speakers: ⇵ Split the dialogue by speaker / ↩ Join it again; static/speakeredit.js loaded after multicam.js",
  /id="tcapChecker"/.test(cj) && /id="tcapJoin"/.test(cj) && ix.indexOf("/static/speakeredit.js") > ix.indexOf("/static/multicam.js"));
console.log(`\nRESULT: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
