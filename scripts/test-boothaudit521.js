#!/usr/bin/env node
/* bitGen Studio — 3.521.0 (Tim: "please do an audit of edit-booth"): the Edit Booth's rules (no browser): the limiter, the tails,
 * keyframes in a ramp, clips cut in two, long step clips, room on a layer, names in every language, a song's own project. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
let P = 0, F = 0;
const check = (n, c, got) => { if (c) { P++; console.log("PASS: " + n); } else { F++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const T = require("../ext/synthdock/synthtlcore.js"), C = require("../ext/synthdock/synthcore.js"), J = JSON.stringify, near = (a, b, t) => Math.abs(a - b) <= t;
const SR = 48000, sine = (n, a, f) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * (f || 200) * i / SR));

/* ---- the limiter */
{ const d = sine(SR, 0.5), k = d.slice(); check("limit(): a mix under the ceiling is not touched at all", T.limit([d, d], SR) === false && d.every((v, i) => v === k[i])); }
{ const L = sine(2 * SR, 0.4), R = sine(2 * SR, 0.2); for (let i = SR; i < SR * 1.2; i++) { L[i] *= 5; R[i] *= 5; }
  const l0 = L.slice(), did = T.limit([L, R], SR); let pk = 0; for (const v of L) pk = Math.max(pk, Math.abs(v));
  check("limit(): what is too loud comes down to 0.98, what is well before it stays to the sample, and it comes back after", did && pk <= 0.98 + 1e-6 && L.slice(0, SR * 0.98).every((v, i) => v === l0[i]) && near(L[SR * 2 - 61] / l0[SR * 2 - 61], 1, 0.02), pk);
  const at = Math.round(SR * 1.1) + 60; check("limit(): left and right go down together (the picture does not move)", near(L[at] / R[at], 2, 0.001), [L[at], R[at]]);
  let step = 0; for (let i = 1; i < L.length; i++) if (Math.abs(l0[i]) > 0.05 && Math.abs(l0[i - 1]) > 0.05) step = Math.max(step, Math.abs(L[i] / l0[i] - L[i - 1] / l0[i - 1])); check("limit(): its gain moves smoothly (no click)", step < 0.02, step); }
{ const d = new Float32Array(1000); d[10] = 1; d[600] = 0.001; check("trimTail(): up to the last sound that is heard, never under the timeline's own length", T.trimTail([d, new Float32Array(1000)], 100) === 600 && T.trimTail([d, d], 800) === 800); }
/* ---- how long it rings */
const nt = (patch, o) => Object.assign({ kind: "notes", start: 0, len: 1, notes: [], patch }, o || {});
check("ring(): a note clip = its release (+ its space, its echo); a clip with a fade out ends there; a sound clip 0; steps = the longest hit",
  near(T.ring(nt({ aR: 2, rMix: 0, dMix: 0 })), 3.25, 1e-6) && T.ring(nt({ aR: 0.1, rMix: 0.5, rSize: 5, dMix: 0 })) > 5 && T.ring(nt({ aR: 0.1, rMix: 0, dMix: 0.5, dTime: 0.5, dFb: 0.5 })) > 3 && T.ring(nt({ aR: 2 }, { fo: 0.2 })) === 0 && T.ring({ src: "my:a", len: 1 }) === 0
  && T.ring({ kind: "steps", rows: [{ src: "kit:kick" }, { src: "kit:crash" }] }, (s) => (s === "kit:crash" ? 2.5 : 0.4)) === 2.5);
{ const tl = T.newTL(); tl.layers[0].clips.push(nt({ aR: 2, rMix: 0, dMix: 0 }), { src: "my:a", start: 0, off: 0, len: 10 }); const a = T.tailOf(tl); tl.layers[1].clips.push({ src: "my:a", start: 9, off: 0, len: 1 }); tl.layers[1].fx.rev = 0.5; check("tailOf(): only what is still ringing at the end counts; a layer's reverb 2.4 s", a === 0 && near(T.tailOf(tl), 2.4, 1e-6), [a, T.tailOf(tl)]); }
/* ---- keyframes */
{ const l = T.newLayer(0); l.keys = [{ t: 0, a: 1, b: 0 }]; const line = () => [0.5, 1, 2, 3, 3.9].map((t) => Math.round(T.env(l.keys, t, 4) * 1000) / 1000).join(); const w = line(); T.addKey(l, 2, 4); const m = line(); T.dropKey(l, 1);
  check("addKey() / dropKey(): a ◆ put into a ramp and taken out again never bends the line", m === w && line() === w && l.keys.length === 1, [w, m, line()]); }
{ const l = T.newLayer(0); l.keys = [{ t: 1, a: 0.2, b: 0.4 }, { t: 3, a: 0.9, b: 0.1 }]; T.dropKey(l, 1); check("dropKey(): a jump there = the line before it stays as it was", l.keys[0].b === 0.4); }
/* ---- clips */
const cl = (s, off, len, o) => Object.assign({ src: "my:a.wav", name: "a", start: s, off, len, gain: 1, fi: 0, fo: 0 }, o || {}), lay = (clips) => Object.assign(T.newLayer(0), { clips });
const pl = (clips) => T.playable(lay(clips)).map((p) => [p.c.start, p.c.off, p.c.len]);
check("playable(): a clip cut in three and left there plays as one", J(pl([cl(0, 0, 1), cl(2, 2, 1), cl(1, 1, 1)])) === J([[0, 0, 3]]), pl([cl(0, 0, 1), cl(2, 2, 1), cl(1, 1, 1)]));
check("…not when one was moved, louder, faded, or another part of the sound", pl([cl(0, 0, 1), cl(1.1, 1, 1)]).length === 2 && pl([cl(0, 0, 1), cl(1, 1, 1, { gain: 0.5 })]).length === 2 && pl([cl(0, 0, 1, { fo: 0.1 }), cl(1, 1, 1)]).length === 2 && pl([cl(0, 0, 1), cl(1, 0, 1)]).length === 2);
{ const a = [cl(0, 0, 1, { fi: 0.2 }), cl(1, 1, 1, { fo: 0.3 })], c = T.playable(lay(a))[0].c; check("…its first fade in and its last fade out stay; the clips themselves are not changed", c.fi === 0.2 && c.fo === 0.3 && a[0].len === 1 && a.length === 2); }
check("room(): 200 clips a layer", T.room({ clips: { length: 199 } }) && !T.room({ clips: { length: 200 } }) && !T.room({ clips: { length: 190 } }, 11) && T.MAXC === 200);
{ const c = T.newSteps(1, 300); c.div = 8; const map = [{ t: 0, bpm: 300 }], all = T.stepEvents(c, map), part = T.stepEvents(c, map, 100, 101); check("stepEvents(): a long clip to its end; only a part of it (for drawing) = the same hits there", all[all.length - 1].t > 299 && part.length > 5 && J(part.filter((e) => e.t >= 100)) === J(all.filter((e) => e.t >= 100 && e.t < 101)), [all.length, part.length]); }
check("a note clip keeps 12000 notes (4000 before)", T.cleanTL({ layers: [{ clips: [{ kind: "notes", start: 0, len: 9, notes: Array.from({ length: 9000 }, (_, i) => ({ m: 60, t: i / 1000, d: 0.1, v: 0.5 })) }] }] }).layers[0].clips[0].notes.length === 9000);
/* ---- names */
check("okSrc() / okSnd(): ..  inside a name is fine; a path, a folder, <> are not", ["my:song..final.mp3", "snd:เพลง (2).wav", "out:" + "x".repeat(200) + ".wav"].every((s) => T.okSrc(s) === s && C.okSnd(s) === s) && ["my:../x.wav", "my:..", "my:.", "my:a/b.wav", "my:a\\b.wav", "my:<b>.wav", "file:x", "my:"].every((s) => T.okSrc(s) === null && C.okSnd(s) === null));
const SF = require("../lib/synthFiles.js"), SS = require("../lib/synthSong.js"), sfx = require("../lib/sfx.js"), core = require("../lib/core.js"), SRC = require("../lib/synthSources.js");
check("a song file's name: letters of every language, no folder, a length that fits", SF.safe("เพลงของฉัน") === "เพลงของฉัน.sfx" && SF.safe("ドラム & bass") === "ドラム & bass.sfx" && SF.safe("..\\..\\x") === "x.sfx" && Buffer.byteLength(SF.safe("ก".repeat(200))) <= 235 && SF.safe("///") === "");
check("a saved song's title too", SS.stemOf("夏の歌.wav") === "夏の歌" && SS.stemOf("...") === "song" && Buffer.byteLength(SS.stemOf("ก".repeat(200))) <= 220);
check("utf8Name(): an upload's name as it was", sfx.utf8Name(Buffer.from("ドラム.wav").toString("latin1")) === "ドラム.wav" && sfx.utf8Name("plain é.wav") === "plain é.wav" && sfx.utf8Name("ドラム.wav") === "ドラム.wav" && sfx.utf8Name("a.wav") === "a.wav");
/* ---- a song and its project */
{ const A = "t521 unit A", dA = core.projDir(A); fs.mkdirSync(path.join(dA, "sound"), { recursive: true }); fs.writeFileSync(path.join(dA, "sound", "only in a.wav"), "RIFF");
  const d = { format: "bitgen-synth", kind: "tl", tl: {} }, open = path.basename(core.projDir(core.getProject()));
  try {
    const w = SF.write("t521 unit song", d, true, A), n = SF.write("t521 unit song", d, false, A), g = SF.write("t521 unit song", d, true, "t521 no such project"), g2 = SF.write("t521 unit song", d, true, "t521 no such project");
    check("write(…, project): into the project it came from (said so); a name there asks; its project gone = the open one, and never over a song there", w.project === A && w.elsewhere === true && fs.existsSync(path.join(dA, "synth", "t521 unit song.sfx")) && n.status === 409 && g.project === open && !g.elsewhere && g2.status === 409, { w, n, g, g2 });
    check("a Sound asset is looked for in the song's project first, then in the open one", !!SRC.fileOf("snd", "only in a.wav", A) && SRC.fileOf("snd", "only in a.wav") === null && SRC.fileOf("snd", "../../x.wav", A) === null && SRC.fileOf("snd", "only in a.wav", "../" + A) === null);
  } finally { fs.rmSync(path.join(dA, "synth", "t521 unit song.sfx"), { force: true }); fs.rmSync(path.join(dA, "sound", "only in a.wav"), { force: true }); for (const x of ["synth", "sound", ""]) try { fs.rmdirSync(path.join(dA, x)); } catch { /* not empty */ } SF.remove("t521 unit song.sfx"); } }
/* ---- the page's code */
const src = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), TJ = src("ext/synthdock/synthtl.js"), JS = src("ext/synthdock/synthdock.js");
check("the timeline is not touched while a layer is rendered (dry / flat are the render's own)", !/l\.mute = false; l\.vol = 1/.test(TJ) && /var tl = JSON\.parse\(JSON\.stringify\(TLD\)\)/.test(TJ));
check("what is kept in the browser is written when the window closes", /addEventListener\("pagehide", flush\)/.test(JS) && /function flush\(\)/.test(JS));
check("no window.prompt / confirm in the booth's timeline and station", !/root\.prompt\(|root\.confirm\(|window\.prompt|window\.confirm/.test(TJ + JS));
console.log(`\nRESULT: ${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
