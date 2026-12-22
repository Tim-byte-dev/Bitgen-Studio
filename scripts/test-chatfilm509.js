#!/usr/bin/env node
/* bitGen Studio 3.509.0 - 🎬 a chat becomes a film (Tim: "the uncontrolled story is more chatting with the llm, getting selfies and videos and
 * compiling into a movie"). lib/chatFilm.js: which lines go with which picture, the captions, and (with ffmpeg) a real timeline from a
 * character's own history and album in a temp folder - its voice stood in. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), ROOT = path.join(__dirname, ".."), L = (f) => require(path.join(ROOT, "lib", f));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1000))); } };
const HAS_FF = (process.env.PATH || "").split(path.delimiter).some((d) => ["ffmpeg", "ffmpeg.exe"].some((x) => fs.existsSync(path.join(d, x))));
(async () => {
  const F = L("chatFilm.js"), m = (h, mi, s) => new Date(2026, 11, 22, h, mi, s || 0).getTime();
  const T = [[9, 0, 1, "hi riley"], [9, 0, 0, "Morning! *smiles* I am at the café."], [9, 5, 1, "what are you eating?"], [9, 5, 0, "Pasta. I should not, but look at it."], [9, 6, 1, "is it good"], [9, 6, 0, "Amazing. Let us go to the beach after."], [9, 40, 1, "ok bye"]]
    .map(([h, mi, you, text], i) => ({ at: m(h, mi, i), you: !!you, who: you ? "You" : "Riley", text }));
  const I = [{ file: "beach.mp4", kind: "video", at: m(9, 30), say: "Let us go to the beach after." }, { file: "pasta.png", kind: "picture", at: m(9, 20), say: "Pasta. I should not, but look at it." }];
  const M = F.momentsOf(T, I);
  check("the picture made 15 minutes later still goes with the line it was made for, before the video", M.map((x) => x.file).join() === "pasta.png,beach.mp4", M.map((x) => x.file));
  check("each with what was said since the one before; your last words and the answer ticked", M[0].lines.length === 4 && M[0].lines.map((l) => +l.on).join("") === "0011" && M[1].lines.length === 2 && M[1].lines.every((l) => l.on), M);
  check("actions are not words to say; what came after the last picture is counted", M[0].lines[1].text === "Morning! I am at the café." && M[1].after === 1, M[0].lines[1]);
  check("a picture with no words is matched by its time", F.momentsOf(T, [{ file: "x.png", kind: "picture", at: m(9, 5, 30), say: "" }])[0].lines.length === 4);
  const long = "One sentence here. " + "Another one that is quite a bit longer than the first. ".repeat(12), s = F.shorten(long); check("a long answer: its first whole sentences", s.length <= 260 && /\.$/.test(s) && long.startsWith(s), s);
  const q = F.cuesOf("Pasta. I should not, but look at it - it is the best thing I have eaten in this whole city, and I have tried them all.", 10, 6);
  check("captions: short pieces that fill the line's time exactly", q.length >= 2 && q[0].start === 10 && q[q.length - 1].end === 16 && q.every((c, i) => c.text.length <= 80 && (!i || c.start === q[i - 1].end)), q);
  if (!HAS_FF) console.log("SKIP: no ffmpeg here - the real timeline"); else {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "cf509-")), core = L("core.js"), C = L("characters.js"), A = L("characterAlbum.js"), TL = L("timelines.js");
    const k = { projDir: core.projDir, pDir: core.pDir, readProfile: C.readProfile, charDir: C.charDir };
    core.projDir = () => D; core.pDir = (x) => { const d = path.join(D, x); fs.mkdirSync(d, { recursive: true }); return d; }; C.readProfile = (n) => (n === "Riley" ? { name: "Riley", id: "r" } : null); C.charDir = () => path.join(D, "riley");
    try {
      const md = path.join(D, "riley", "media"); fs.mkdirSync(path.join(md, "pictures"), { recursive: true }); fs.mkdirSync(path.join(md, "videos"));
      const ff = (a) => L("chatFilm.js")._ff(["-v", "error", "-y", ...a]);
      await ff(["-f", "lavfi", "-i", "testsrc=s=360x640", "-frames:v", "1", path.join(md, "pictures", "pasta.png")]);
      await ff(["-f", "lavfi", "-i", "testsrc=s=270x480:r=24:d=2", "-f", "lavfi", "-i", "sine=d=2", "-shortest", path.join(md, "videos", "beach.mp4")]);
      fs.writeFileSync(path.join(md, "album.json"), JSON.stringify({ items: I.map((x) => Object.assign({ shot: x.kind === "video" ? "video-selfie" : "selfie" }, x)) }));
      const MM = L("characterMind.js"), dir = MM.mindDir("Riley"); for (let i = 0; i < 6; i += 2) MM.remember(dir, "Riley", T[i].text, T[i + 1].text, new Date(T[i].at));
      const R = F.read("Riley", ""); check("read(): the newest day with a shot, its moments from her real history file and album", R.date === "2026-12-22" && R.moments.length === 2 && R.moments[0].lines.length === 4 && /\/album\/Riley\/file\/pictures\//.test(R.moments[0].url), R);
      const spoke = []; const speak = async (t) => { spoke.push(t); const n = `say${spoke.length}.wav`; await ff(["-f", "lavfi", "-i", "sine=d=1.5", path.join(core.pDir("sound"), n)]); return { name: n, duration: 1.5 }; };
      const spec = { date: R.date, moments: R.moments.map((x) => Object.assign({}, x, { lines: x.lines.filter((l) => l.on) })) };
      F.build("Riley", spec, { speak }); let twice = ""; try { F.build("Riley", spec, { speak }); } catch (e) { twice = e.message; } await F._done(); const st = F.state(), r = st.result, tl = r && TL.read(D, r.timeline), t = tl && (tl.tl || tl);
      check("build(): done, a second one refused meanwhile", !st.busy && !st.error && r.timeline === "Riley chat 2026-12-22" && /already/.test(twice), st);
      check("she speaks her line for the picture; the video says its own (not twice); yours are captions only", spoke.length === 1 && /^Pasta/.test(spoke[0]) && t.audio[0].clips.length === 1 && t.captions.cues.some((c) => c.text === "– what are you eating?") && t.captions.cues.some((c) => /beach/.test(c.text)), [spoke, t && t.captions]);
      const ends = t.video.every((c, i) => !i || Math.abs(c.start - (t.video[i - 1].start + t.video[i - 1].out)) < 0.002);
      check("V1 end to end: the moving picture, the video's first frame under your words, the video - tall, every file there", t.video.length === 3 && ends && t.frame.w === 1080 && t.frame.h === 1920 && t.video.every((c) => fs.existsSync(path.join(D, "video", c.name)) && Math.abs(core.probeDuration(path.join(D, "video", c.name)) - c.dur) < 0.1), t.video);
      check("the picture stands as long as it takes to say it all", Math.abs(t.video[0].dur - (F.readSecs("what are you eating?") + 0.35 + 1.5 + 0.35 + 0.6)) < 0.1, t.video[0]);
      F.build("Riley", Object.assign({}, spec, { captions: false }), { speak: async () => { throw new Error("no engine"); } }); await F._done(); const s2 = F.state(), t2 = (TL.read(D, s2.result.timeline).tl || TL.read(D, s2.result.timeline));
      check("no voice: said, the film is still made, on a timeline of its own", s2.result.timeline === "Riley chat 2026-12-22 2" && /voice did not work \(no engine\)/.test(s2.notes.join()) && !t2.audio.length && !t2.captions, s2);
      F.build("Riley", spec, { speak }); F.stop(); await F._done(); check("⏹ stops it", F.state().error === "stopped" && !F.state().busy, F.state());
    } catch (e) { check("no error", false, e.stack); }
    Object.assign(core, { projDir: k.projDir, pDir: k.pDir }); Object.assign(C, { readProfile: k.readProfile, charDir: k.charDir }); fs.rmSync(D, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
