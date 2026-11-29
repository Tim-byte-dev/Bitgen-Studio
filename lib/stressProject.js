// bitGen Studio — lib/stressProject.js (3.38.0, EDITOR-GAP Round 3 item 1): THE STRESS PROJECT - pure.
// Tim: "push to github and lets go next" -> "a stress project + performance harness; fix the worst bottlenecks it shows".
// A long, busy timeline the way a real edit gets (the gap: "1 h, 200+ clips, 4K"), the same every time (a seeded random):
//   V1           back-to-back clips over the whole length (8 - 20 s each), every 5th with a grade + an effect, every
//                3rd with a fade / transition tail
//   video layers 2 - picture-in-picture clips with a move (position / scale keyframes)
//   picture      2 layers of stills (a Ken Burns move), 1 text layer of titles (a fade)
//   sound        music under all of it (loops of the music source), a voice-over track (lines with gaps)
//   captions     a cue every 3 s, markers every minute (some with a length)
//   plan(o) -> {tl, media, counts}   o = {minutes 60, seed 7, uhd false}
//   media(o) -> [{kind: video | images | sound, name, seconds, w, h}] - the source files the harness makes with ffmpeg
//   (6 videos 30 s at 1080p - or 3840 x 2160 for two of them with uhd -, 3 pictures, a 60 s music bed and a 20 s voice)
"use strict";

function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const r3 = (v) => Math.round(v * 1000) / 1000;

function media(o0) {
  const o = o0 || {}, out = [];
  for (let i = 1; i <= 6; i++) out.push({ kind: "video", name: `stress_v${i}.mp4`, seconds: 30, w: o.uhd && i <= 2 ? 3840 : 1920, h: o.uhd && i <= 2 ? 2160 : 1080 });
  for (let i = 1; i <= 3; i++) out.push({ kind: "images", name: `stress_p${i}.png`, w: 1920, h: 1080 });
  out.push({ kind: "sound", name: "stress_music.wav", seconds: 60 });
  out.push({ kind: "sound", name: "stress_voice.wav", seconds: 20 });
  return out;
}

function plan(o0) {
  const o = Object.assign({ minutes: 60, seed: 7, uhd: false }, o0 || {});
  const R = rng(o.seed), pick = (a) => a[Math.floor(R() * a.length)], span = (a, b) => a + R() * (b - a);
  const total = Math.max(1, o.minutes) * 60;
  const vids = media(o).filter((m) => m.kind === "video"), pics = media(o).filter((m) => m.kind === "images");
  const tl = { video: [], v1: { name: "V1", opacity: 1, volume: 1, visible: true, solo: false, muted: false },
               vlayers: [], audio: [], images: [], markers: { ff: null, lf: null, refs: [] }, sel: null, selLayer: null, seqMarkers: [] };
  // V1
  for (let t = 0, i = 0; t < total - 0.5; i++) {
    const len = Math.min(r3(span(8, 20)), r3(total - t)), src = pick(vids), cin = r3(span(0, Math.max(0, src.seconds - len - 0.1)));
    const c = { name: src.name, src: "video", in: cin, out: r3(cin + len), dur: src.seconds, start: r3(t), opacity: 1 };
    if (i % 5 === 0) c.fx = { color: { exposure: r3(span(-0.3, 0.3)), contrast: r3(span(-10, 10)), saturation: r3(span(-15, 15)) }, vfx: { vignette: 30, grain: 10 } };
    if (i % 3 === 0) c.tail = { type: pick(["fade", "dissolve", "wipeleft", "slideleft"]), dur: 0.5 };
    tl.video.push(c);
    t = r3(t + len);
  }
  // video layers: picture in picture with a move
  for (let L = 0; L < 2; L++) {
    const clips = [];
    for (let t = span(5, 30); t < total - 10; t += span(40, 80)) {
      const src = pick(vids), len = r3(span(4, 10)), cin = r3(span(0, src.seconds - len - 0.1));
      clips.push({ name: src.name, src: "video", in: cin, out: r3(cin + len), dur: src.seconds, start: r3(t), opacity: 1,
                   tf: { x: L ? 560 : -560, y: -300, scale: 0.35, rot: 0 },
                   kf: [{ at: 0, x: L ? 900 : -900, op: 0 }, { at: 0.6, x: L ? 560 : -560, op: 1, ease: "out" }, { at: r3(len - 0.6), x: L ? 560 : -560, op: 1 }, { at: len, op: 0 }] });
    }
    tl.vlayers.push({ name: "PiP " + (L + 1), opacity: 1, visible: true, muted: true, clips });
  }
  // pictures (Ken Burns) and titles
  for (let L = 0; L < 2; L++) {
    const clips = [];
    for (let t = span(10, 40); t < total - 8; t += span(50, 90)) {
      const len = r3(span(4, 8));
      clips.push({ name: pick(pics).name, start: r3(t), len, opacity: 1, tf: { x: 0, y: 0, scale: 1, rot: 0 },
                   kf: [{ at: 0, scale: 1, op: 0 }, { at: 0.5, op: 1 }, { at: len, scale: 1.15, op: 1, ease: "inout" }] });
    }
    tl.images.push({ name: "Stills " + (L + 1), opacity: 1, visible: true, clips });
  }
  const titles = [];
  for (let t = 2, n = 1; t < total - 5; t += span(20, 40), n++) {
    titles.push({ start: r3(t), len: 4, opacity: 1, label: "Title " + n,
                  text: { content: "Part " + n + " - a title over the shot", font: "Arial", size: 64, color: "#ffffff", bold: true, italic: false, stroke: "#000000", strokeW: 3, shadow: true, align: "center" },
                  tf: { x: 0, y: 380, scale: 1, rot: 0 }, kf: [{ at: 0, op: 0 }, { at: 0.4, op: 1 }, { at: 3.6, op: 1 }, { at: 4, op: 0 }] });
  }
  tl.images.push({ name: "Titles", opacity: 1, visible: true, text: true, clips: titles });
  // sound: a music bed under everything, a voice-over with gaps
  const music = [], voice = [];
  for (let t = 0; t < total - 0.5; t += 60) music.push({ name: "stress_music.wav", src: "sound", in: 0, out: r3(Math.min(60, total - t)), dur: 60, start: r3(t), vol: 0.6 });
  for (let t = span(3, 10); t < total - 20; t += span(25, 45)) voice.push({ name: "stress_voice.wav", src: "sound", in: 0, out: 20, dur: 20, start: r3(t), vol: 1 });
  tl.audio.push({ name: "Music", volume: 1, muted: false, solo: false, clips: music }, { name: "Voice-over", volume: 1, muted: false, solo: false, role: "voice", clips: voice });
  // captions + markers
  const cues = [];
  for (let t = 0.5; t < total - 3; t += 3) cues.push({ start: r3(t), end: r3(t + 2.6), text: "A caption line number " + (cues.length + 1) + " - words said here" });
  tl.captions = { cues, style: {}, burn: true, srt: true, visible: true, show: "" };
  for (let m = 1; m < o.minutes; m++) tl.seqMarkers.push(Object.assign({ t: m * 60, name: "Minute " + m, color: pick(["green", "red", "blue", "yellow"]), note: "" }, m % 5 === 0 ? { len: 10 } : {}));
  const n = (a) => a.reduce((s, L) => s + (L.clips || []).length, 0);
  const counts = { seconds: total, v1: tl.video.length, vlayers: n(tl.vlayers), pictures: n(tl.images.filter((L) => !L.text)), titles: titles.length,
                   audio: n(tl.audio), cues: cues.length, markers: tl.seqMarkers.length };
  counts.clips = counts.v1 + counts.vlayers + counts.pictures + counts.titles + counts.audio;
  return { tl, media: media(o), counts };
}
module.exports = { plan, media, rng };
