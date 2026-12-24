#!/usr/bin/env node
/* bitGen Studio 3.541.0 - CARRY ON through the REAL routes (routes/characters.js, scenes.js): what the StoryBoard's "Carry on" sends to the worker,
 * with real little takes and no ComfyUI (a job's params are read, never run). By hand (needs ffmpeg): node scripts/test-carryon541-board.js */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync: X } = require("child_process");
const ROOT = path.join(__dirname, ".."), R = (f) => require(path.join(ROOT, f));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
const core = R("lib/core.js"), S = R("lib/scenes.js"), C = R("lib/characters.js"), comfy = R("lib/comfy.js"), SP = R("lib/screenplay.js"), SR = R("lib/sceneRefs.js"), EV = R("lib/extendVideo.js");
const P = "t_carry541_" + process.pid, was = core.getProject(), PD = core.projDir(P), WF = path.join(ROOT, "comfy_workflows"), made = [], jobs = [];
core.makeJob = (p) => { const j = { id: "j" + jobs.length + "_" + process.pid, params: p, project: P, status: "queued", log: [], finished: null }; jobs.push(j); core.jobs.set(j.id, j); return j; };
comfy.ensure = async () => true;
(async () => {
  let srv = null;
  try {
    core.setProject(P); for (const d of ["video", "sound", "output", "images", "raw"]) fs.mkdirSync(path.join(PD, d), { recursive: true });
    const base = path.join(WF, "MMH3_NativeAudio_MV.json");      // the native board's converted graph: any will do, nothing renders
    if (!fs.existsSync(base)) { fs.copyFileSync(path.join(WF, "MMH3_NativeAudio_MV_fl2va.json"), base); made.push(base);
      const h = require("crypto").createHash("sha1").update(fs.readFileSync(path.join(WF, "MMH3_NativeAudio_MV.ui.json"))).update("|converter 2.292.0").digest("hex"); fs.writeFileSync(base + ".src", h + "\n"); made.push(base + ".src"); }
    const express = require("express"), app = express(); app.use(express.json({ limit: "20mb" })); R("routes/characters.js").mount(app);
    srv = app.listen(0, "127.0.0.1"); await new Promise((ok) => srv.once("listening", ok)); const U = "http://127.0.0.1:" + srv.address().port;
    const post = async (u, b) => (await fetch(U + u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })).json();
    const st = () => S.load(P), row = (n) => S.at(st(), n), set = (n, x) => { const s = st(); Object.assign(S.at(s, n), x); S.save(s, P); };
    const film = (f, c, s, codec) => X("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${c}:s=160x96:r=24:d=${s}`, "-f", "lavfi", "-i", `sine=duration=${s}`, "-shortest", ...(codec || []), f]);
    const PNG = path.join(PD, "x.png"); X("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=64x64", "-frames:v", "1", PNG]);
    C.writeProfile({ name: "Lilit", notes: "", images: ["Lilit.png"], wardrobe: "a blue dress" }, P); fs.mkdirSync(C.charDir("Lilit", P), { recursive: true }); fs.copyFileSync(PNG, path.join(C.charDir("Lilit", P), "Lilit.png"));
    const K = C.cast(P), tag = K[0].tag;
    X("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=duration=60", path.join(PD, "sound", "song.wav")]);
    await post("/api/scenes", { plan: { prompt_prefix: SP.buildPrefix(K, {}), shots: [1, 2, 3].map((n) => ({ id: "clip_0" + n, prompt: [`[Shot ${n}] @${tag} walks.`] })) } });
    const go = async (n) => { const k = jobs.length, r = await post(`/api/scenes/${n}/generate`, {}); const j = jobs[k]; if (j) { j.status = "failed"; j.finished = 1; } const s = st(); s.list.forEach((x) => { if (x.job) { x.job = ""; x.status = x.output ? "kept" : "idle"; } }); S.save(s, P); return { p: j && j.params, r }; };

    let r = await post("/api/scenes/anchors", { anchor: "carry" });
    check("All: Carry on - every scene but the first, which has nothing before it", r.ok && st().list.map((x) => x.anchor).join() === "reference,carry,carry" && /Carry on/.test(r.note), [r, st().list.map((x) => x.anchor)]);
    r = await post("/api/scenes/3/anchor", { anchor: "first" }); check("one scene's own choice", r.ok && row(3).anchor === "first" && (await post("/api/scenes/3/anchor", { anchor: "sideways" })).error, r);

    /* the Native audio Workflow, a song */
    await post("/api/scenes/style", { name: "MMH3_NativeAudio_MV" }); { const s = st(); s.audio = "song.wav"; S.save(s, P); }
    set(1, { audio_start: 0, audio_dur: 10 }); set(2, { audio_start: 10, audio_dur: 9 }); set(3, { audio_start: 19, audio_dur: 9 });
    let g = await go(2);
    check("nothing rendered before it: its own pictures only, and it says why", g.p && !g.p.carry_from && /no rendered take yet/.test(JSON.stringify(g.r)), g);
    film(path.join(PD, "video", "scene1.mp4"), "red", 10); set(1, { output: "scene1.mp4", status: "kept" });
    g = await go(2);
    check("scene 2 carries on from scene 1's take: the job says which file is held, its cast sheet rides", g.p && g.p.mode === "ref2va" && g.p.carry_from && g.p.carry_from.n === 1 && path.basename(g.p.carry_from.file) === "scene1.mp4" && g.p.carry_from.end === undefined
      && g.p.reference_files.length === 2 && !g.p.ref_videos.length && g.p.frames === 216 && g.p.audio_start === 10 && /without a cut/.test(g.p.prompt), g.p || g.r);
    film(path.join(PD, "raw", "scene1.avi"), "red", 10, ["-c:v", "ffv1", "-c:a", "pcm_s16le"]);
    g = await go(2); check("its lossless master is used when there is one", g.p.carry_from.file === path.join(PD, "raw", "scene1.avi"), g.p.carry_from);
    await post("/api/scenes/1/pick-frame", { time: 5 }); g = await go(2);
    check("a frame picked on scene 1's filmstrip (5 s): held up to that frame", row(2).anchor === "carry" && g.p.carry_from.end === 121, g.p.carry_from);
    set(2, { cont_src: undefined, cont_time: undefined, anchor: "continue" }); g = await go(2); check("Cont is as it was: the last 3 s as a reference video, nothing held", !g.p.carry_from && g.p.ref_videos.length === 1, g.p);
    set(2, { anchor: "reference" }); g = await go(2); check("so is Ref", !g.p.carry_from && !g.p.ref_videos.length);

    /* a scene of a screenplay (no song), longer than one run */
    { const s = st(); delete s.audio; S.save(s, P); } set(2, { anchor: "carry", audio_dur: 24 }); g = await go(2);
    check("a 24 s scene with no song is 24 s (it was cut to 15), in joined runs", g.p && g.p.frames === 576 && g.p.no_song && g.p.pipeline === "chunked" && !!g.p.carry_from && /joined runs/.test(JSON.stringify(g.r)), g.p || g.r);

    /* the reference flow */
    const flow = (R("lib/styles.js").read(core.STYLES_DIR, "video").find((x) => EV.isRefFlow(x.name)) || {}).name;
    if (flow) { await post("/api/scenes/style", { name: flow }); set(2, { anchor: "carry", audio_dur: 9 });
      const cfg = core.getConfig(), be = (cfg.engine || {}).backend; cfg.engine = { ...(cfg.engine || {}), backend: "comfy" }; const get0 = core.getConfig; core.getConfig = () => cfg;
      g = await go(2); core.getConfig = get0; cfg.engine.backend = be;
      check(`${flow}: carries on too`, g.p && g.p.carry_from && g.p.carry_from.file === path.join(PD, "raw", "scene1.avi"), g.p || g.r); }
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  finally { if (srv) srv.close(); core.setProject(was); for (const f of made) fs.rmSync(f, { force: true }); fs.rmSync(PD, { recursive: true, force: true }); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
