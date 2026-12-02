#!/usr/bin/env node
/* bitGen Studio 3.126.0: ⚙ Compile with an empty V1 (lib/v1Base.js) + the storyboard's scenes fill an empty V1.
 * Tim: "when storyboard adds clips to the timeline, it skips v1 and compile won't compile without v1. if v1 is empty but
 * other layers exist compile." */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../lib/v1Base.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };

(async () => {
  const lay = (clips) => ({ name: "Scene", clips });
  check("needsBase: V1 empty + a scene on V2 = yes; V1 with a clip = no; nothing anywhere = no; only a title / a sound = yes",
    B.needsBase({ video: [], video_layers: [lay([{ name: "s1.mp4", start: 0, dur: 4 }])] }) && !B.needsBase({ video: [{ name: "a.mp4" }], video_layers: [lay([{ name: "s1.mp4" }])] })
    && !B.needsBase({ video: [], video_layers: [lay([])], images: [], audio: [] }) && B.needsBase({ video: [], images: [{ clips: [{ name: "text_t1.png", start: 0, len: 3 }] }] })
    && B.needsBase({ audio: [{ clips: [{ name: "song.wav", start: 0, dur: 9 }] }] }));
  let asked = null;
  const make = async (o) => { asked = o; return { name: `autoedit-black-${o.W}x${o.H}-${Math.ceil(o.dur)}s.mp4`, dur: Math.ceil(o.dur) }; };
  const t1 = { video: [], video_layers: [lay([{ name: "s1.mp4", src: "output", start: 0, in: 0, out: null, dur: 4.2 }]), lay([{ name: "s2.mp4", src: "output", start: 4.2, in: 0, out: null, dur: 3 }])],
    images: [{ clips: [{ name: "text_t.png", start: 1, len: 2 }] }] };
  const r1 = await B.fill(t1, { make, probe: async () => ({ w: 960, h: 544 }) });
  check("fill: two scenes on V2 / V3 (to 7.2 s) - a black base on V1 the size of the first scene (960 x 544), trimmed to 7.2 s, V1's sound off",
    r1.added && asked.W === 960 && asked.H === 544 && Math.abs(asked.dur - 7.2) < 1e-9 && t1.video.length === 1 && t1.video[0].name === "autoedit-black-960x544-8s.mp4"
    && t1.video[0].src === "video" && t1.video[0].start === 0 && t1.video[0].out === 7.2 && t1.video[0].dur === 8 && t1.video_muted === true && t1.frame === undefined, { r1, v: t1.video, asked });
  const t2 = { video: [], frame: { w: 1280, h: 720 }, audio: [{ clips: [{ name: "song.wav", start: 0, in: 0, out: 12, dur: 30 }] }] };
  let probed = false;
  await B.fill(t2, { make, probe: async () => { probed = true; return { w: 1, h: 1 }; } });
  check("fill: a timeline frame size wins (1280 x 720, nothing probed); only a sound (12 s of it) = a 12 s base", asked.W === 1280 && asked.H === 720 && asked.dur === 12 && !probed && t2.video[0].out === 12, asked);
  const t3 = { video: [], video_layers: [lay([{ name: "s.mp4", start: 0, dur: 5 }])] };
  await B.fill(t3, { make, probe: async () => null });
  check("fill: no frame, the size unknown = 1920 x 1080", asked.W === 1920 && asked.H === 1080);
  const t4 = { video: [{ name: "keep.mp4", dur: 3 }], video_layers: [lay([{ name: "s.mp4", start: 0, dur: 5 }])] };
  const r4 = await B.fill(t4, { make: async () => { throw new Error("must not be called"); } });
  check("fill: V1 already has a clip - nothing changes", !r4.added && t4.video.length === 1 && t4.video[0].name === "keep.mp4" && t4.video_muted === undefined);
  const t5 = { video: [], video_layers: [lay([{ name: "s.mp4", start: 0 }])] };
  const r5 = await B.fill(t5, { make });
  check("fill: nothing with a known length - no base (the route then says the timeline has nothing to compile)", !r5.added && t5.video.length === 0);

  const RT = fs.readFileSync(path.join(__dirname, "../routes/index.js"), "utf8"), TD = fs.readFileSync(path.join(__dirname, "../ext/timelinedock/timelinedock.js"), "utf8");
  const TR = fs.readFileSync(path.join(__dirname, "../ext/timelinedock/tlrender.js"), "utf8"), IX = fs.readFileSync(path.join(__dirname, "../static/index.html"), "utf8");
  check("/api/export fills V1 first (lib/v1Base.js), then refuses only a timeline with nothing on it", /app\.post\("\/api\/export", async \(req, res\) => \{/.test(RT) && RT.indexOf("await v1Base.fill(t)") > 0
    && RT.indexOf("await v1Base.fill(t)") < RT.indexOf('"the timeline has nothing to compile (no clip on any layer)"') && !RT.includes('"timeline has no video clips"'));
  check("the page: ⚙ Compile and ⚡ render ask TlHasContent (any layer), not V1", TD.includes("if (!tlHasContent(tl)) {") && !TD.includes("Add at least one video clip") && TR.includes("TlHasContent(tl)") && !TR.includes("put a clip on V1 first"));
  check("the storyboard's scene goes on V1 while V1 is empty (tlPlaceScene)", IX.includes("if (!(tl.video || []).length) {\n    tl.video = [clip];"));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
