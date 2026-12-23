#!/usr/bin/env node
/* bitGen Studio 3.525.0 - THE STORYBOARD'S AUDIT (Tim, 23 Dec, after his first whole film: "please audit the story board") through the REAL routes
 * (routes/characters.js), with a stand-in for the language model, real little takes and no ComfyUI: a job's params are read, never run.
 * Run by hand (it needs ffmpeg): node scripts/test-storyaudit525-live.js [folder of another bitGen] */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync: X, spawnSync } = require("child_process");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, ".."));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const R = (f) => { try { return require(path.join(ROOT, f)); } catch (e) { return null; } };
const core = R("lib/core.js"), S = R("lib/scenes.js"), C = R("lib/characters.js"), LC = R("lib/llmChat.js"), comfy = R("lib/comfy.js"), SP = R("lib/screenplay.js"), SR = R("lib/sceneRefs.js"), SB = R("lib/storyboard.js");
const P = "t_story525_" + process.pid, was = core.getProject(), PD = core.projDir(P), WF = path.join(ROOT, "comfy_workflows");
const jobs = []; core.makeJob = (p) => { const j = { id: "j" + jobs.length + "_" + process.pid, params: p, project: P, status: "queued", log: [], finished: null }; jobs.push(j); core.jobs.set(j.id, j); return j; };
core.probeAudio = core.probeAudio || (() => true); comfy.ensure = async () => true;
const made = [];
(async () => {
  let srv = null;
  try {
    core.setProject(P); for (const d of ["video", "sound", "output", "images"]) fs.mkdirSync(path.join(PD, d), { recursive: true });
    // the native board's converted graph: any graph will do (nothing renders), with the export's fingerprint beside it
    const base = path.join(WF, "MMH3_NativeAudio_MV.json");
    if (!fs.existsSync(base)) { fs.copyFileSync(path.join(WF, "MMH3_NativeAudio_MV_fl2va.json"), base); made.push(base);
      const h = require("crypto").createHash("sha1").update(fs.readFileSync(path.join(WF, "MMH3_NativeAudio_MV.ui.json"))).update("|converter 2.292.0").digest("hex"); fs.writeFileSync(base + ".src", h + "\n"); made.push(base + ".src"); }
    const express = require(path.join(__dirname, "..", "node_modules", "express")), app = express(); app.use(express.json({ limit: "20mb" })); R("routes/characters.js").mount(app);
    srv = app.listen(0, "127.0.0.1"); await new Promise((ok) => srv.once("listening", ok)); const U = "http://127.0.0.1:" + srv.address().port;
    const post = async (u, b) => (await fetch(U + u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })).json(), get = async (u) => (await fetch(U + u)).json();
    const st = () => S.load(P), row = (n) => S.at(st(), n);
    const film = (f, sec) => X("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=red:s=160x96:r=24:d=${sec}`, "-f", "lavfi", "-i", `sine=frequency=440:duration=${sec}`, "-shortest", f]);
    const land = async (n, sec) => { const j = core.jobs.get(row(n).job); const f = `o_${j.id}.mp4`; film(path.join(PD, "output", f), sec); j.output = f; j.status = "done"; j.finished = 1; await get("/api/scenes"); return row(n); };
    const PNG = path.join(PD, "x.png"), PNG2 = path.join(PD, "y.png"); for (const [f, c] of [[PNG, "blue"], [PNG2, "green"]]) X("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${c}:s=64x64`, "-frames:v", "1", f]);
    const cast = (n, d) => { C.writeProfile({ name: n, notes: "", images: [n + ".png"], ...d }, P); fs.mkdirSync(C.charDir(n, P), { recursive: true }); fs.copyFileSync(PNG, path.join(C.charDir(n, P), n + ".png")); };
    cast("Lilit", { wardrobe: "a blue dress" }); cast("Tomas", {});
    const K = C.cast(P), names = K.map((c) => c.tag);
    const kept = (over) => { const s = st(); s.list.forEach((x) => { const f = `scene${x.n}.mp4`; if (!fs.existsSync(path.join(PD, "video", f))) film(path.join(PD, "video", f), 2); Object.assign(x, { output: f, status: "kept", seed_used: 5, upscaled: f, job: "" }, over || {}); }); S.save(s, P); };
    const plan = (n) => ({ prompt_prefix: SP.buildPrefix(K, {}), shots: Array.from({ length: n }, (_, i) => ({ id: "clip_0" + (i + 1), prompt: [`[Shot ${i + 1}] @${names[0]} walks ${["north", "south", "east", "west"][i]}.`] })) });

    /* ---- edits keep what is done */
    await post("/api/scenes", { plan: plan(4) }); await post("/api/scenes/style", { name: "MMH3_NativeAudio_MV" }); kept();
    await post("/api/scenes/insert", { after: 1 });
    check("a scene put in after scene 1: the three after it keep their ✔, upscaled take and seed (they all fell back to not rendered)", [3, 4, 5].every((n) => row(n).status === "kept" && row(n).upscaled && row(n).seed_used === 5), st().list.map((x) => [x.id, x.status, x.upscaled]));
    await post("/api/scenes/delete", { scenes: [2] });
    check("…and when it is deleted again", st().list.length === 4 && st().list.every((r) => r.status === "kept"), st().list.map((r) => r.status));
    { const s = st(); S.at(s, 3).error = "out of memory"; S.at(s, 4).audio = false; S.save(s, P); await post("/api/scenes/1/prompt", { text: `[Shot 1] @${names[0]} runs.` }); }
    check("why another scene failed, and that its take is silent, stay on their cards when scene 1 is edited", row(3).error === "out of memory" && row(4).audio === false && row(1).edited === true, [row(3).error, row(4).audio, row(1).edited]);
    await post("/api/scenes/2/redo", {}); const j2 = row(2).job; await post("/api/scenes/2/prompt", { text: `[Shot 2] @${names[0]} sits down.` });
    const mid = [row(2).status, row(2).job === j2]; await land(2, 2);
    check("a scene edited while it renders keeps its render: the take lands on it, marked as made from the words before", mid[0] === "running" && mid[1] && /^scene_2_2/.test(row(2).output) && row(2).edited === true && row(2).status === "idle", [mid, row(2).output, row(2).status]);
    { const r = await post("/api/scenes/render", { scenes: [1, 3, 4] }); await post("/api/scenes/4/generate", {}); check("▶ on a scene that waits in the queue takes it out of the queue (it rendered twice)", r.queued === 3 && !(st().pending || []).includes(row(4).id) && row(4).status === "running", st().pending); }
    for (const j of jobs) { j.finished = 1; j.status = "failed"; } { const s = st(); s.pending = []; S.save(s, P); await get("/api/scenes"); }

    /* ---- chapters, clear, movies */
    kept(); await post("/api/scenes/1/chapter", { chapter: "One" }); await post("/api/scenes/2/chapter", { chapter: "One" });
    { const s = st(); SR.setSlot(P, S.at(s, 1), "first", PNG, "mine"); S.save(s, P); SB.setFromFile(P, row(1), PNG, "board picture", ""); }
    await post("/api/scenes/chapters", { name: "Two" });
    check("＋ Chapter empties the board and the next scene 1 starts bare", st().list.length === 0 && (await post("/api/scenes/add", { text: `@${names[0]} waits.`, raw: true })).ok && SB.list(P, st().list).length === 0 && !row(1).fl_first, SB.list(P, st().list));
    { const s = st(); SR.setSlot(P, S.at(s, 1), "first", PNG2, "another"); S.save(s, P); }
    const back = await post("/api/scenes/load", { chapter: "One" }), one = st().list.filter((r) => r.chapter === "One");
    const f1 = one[0] && SR.slotFor(P, one[0], "first");
    check("chapter One comes back with its scenes, takes, First frame and storyboard picture (\"no saved scene files\": emptying the board had deleted them)", back.loaded === 2 && one.length === 2 && one.every((r) => r.status === "kept" && r.output) && !!f1 && fs.readFileSync(f1.file).equals(fs.readFileSync(PNG)) && SB.list(P, one).length === 1, [back.error || back.loaded, one, !!f1]);
    const sv = await post("/api/movies/save", { name: "Film A" }); await post("/api/movies/new", {});
    cast("Lilit", { wardrobe: "a blue dress" }); cast("Tomas", {}); await post("/api/scenes/add", { text: `@${names[0]} waits.`, raw: true });
    { const s = st(); SR.setSlot(P, S.at(s, 1), "first", PNG2, "of the next film"); S.save(s, P); SB.setFromFile(P, row(1), PNG2, "next film", ""); }
    await post("/api/movies/load", { name: "Film A" }); const la = st().list.filter((r) => r.chapter === "One"), g = la[0] && SR.slotFor(P, la[0], "first");
    check("a saved movie brings back its scenes' own pictures, whatever the film made in between did", sv.ok && la.length === 2 && !!g && fs.readFileSync(g.file).equals(fs.readFileSync(PNG)) && SB.list(P, la).some((x) => x.label === "board picture"), [sv, la.length, !!g]);

    /* ---- the writer */
    await post("/api/scenes/clear", {}); X("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=duration=60", path.join(PD, "sound", "song.wav")]);
    await post("/api/scenes/from-segments", { song: "song.wav", durations: [15, 9, 15, 21] });
    const DO = ["row a small boat across the grey lake", "carry lanterns up the stone stairs together", "dance barefoot in the empty market square", "wave from the last carriage of the train"];
    let asks = [], bad = 0, planOk = true, copy = 0;
    LC.complete = async (_c, y) => {
      asks.push(y); const t = y.messages[0].content, m = /Write ONLY scene (\d+)/.exec(t);
      if (!m) return { ok: true, text: planOk ? JSON.stringify({ look: { [names[0]]: "wears a green coat, short red hair", [names[1]]: "a white shirt and grey trousers" }, scenes: DO.map((d, i) => ({ beat: `They ${d}.`, time: ["noon", "late afternoon", "sunset", "night"][i] })) }) : "I would love to help!" };
      const n = +m[1]; if (bad && n === bad) return { ok: true, text: "Sorry, no." };
      const k = copy && n === copy && y.messages.length === 2 ? n - 1 : n;
      return { ok: true, text: JSON.stringify({ shots: [{ prompt: [`[Shot ${n}] @${names[1]} and @${names[0]} ${DO[k - 1]}${k === n ? "" : " again"}.`, "", `@${names[1]} sings the exact supplied vocal audio with natural, precise lip synchronization; mouth fully visible and unobstructed, facing the camera.`] }] }) };
    };
    const mine = SP.buildPrefix(K, {}).concat(["", "MY NOTE: everything in warm 1970s film colours."]); await post("/api/scenes/prefix", { text: mine.join("\n") });
    let r = await post("/api/screenplay", { brief: "create the music video" }); await post("/api/screenplay/apply", { plan: r.plan }); const pre = st().plan.prompt_prefix.join("\n");
    check("a written film keeps the user's own lines in the global prompt (they were replaced)", r.ok && pre.includes("MY NOTE: everything in warm 1970s"), r.error || pre.slice(-300));
    check("…and one look per character is in it, to read and change", /LOOK \(the same in every scene\):\n@\w+ wears a green coat, short red hair\.\n@\w+ wears a white shirt/.test(pre), pre.slice(-300));
    const sys = asks.filter((a) => /Write ONLY scene/.test(a.messages[0].content)).map((a) => a.messages[0].content);
    check("the film is planned first; each scene's writer is told its own moment, light and shot", asks.length === 5 && sys.every((t, i) => t.includes("WHAT HAPPENS: They " + DO[i])) && /THE LIGHT: sunset/.test(sys[2]) && new Set(sys.map((t) => /THE SHOT: ([A-Z -]+)/.exec(t)[1])).size === 4, [asks.length, sys.map((t) => (/THE SHOT: ([^;]+)/.exec(t) || [])[1])]);
    check("no scene is told of \"slow push-ins, dramatic close-ups\" for every scene", !sys.some((t) => /dramatic close-ups/.test(t)));
    asks = []; copy = 3; r = await post("/api/screenplay", { brief: "create the music video" }); copy = 0;
    check("a scene that says the last one again in other words is asked for once more", asks.length === 6 && /market square/.test(row(3).prompt.join(" ")), [asks.length, row(3) && row(3).prompt[0]]);
    check("a rewrite is not told its own last draft as the characters' past", !asks.some((a) => /what has happened to them so far/.test(a.messages[0].content)));
    bad = 3; r = await post("/api/screenplay", { brief: "create the music video" }); bad = 0; const left = st().list.length;
    check("a model that fails at scene 3 says so and where to carry on", /scene 3\/4/.test(r.error || "") && r.from === 3 && r.n === 4 && left === 4, r);
    const w1 = row(1).prompt.join(); asks = []; r = await post("/api/screenplay", { brief: "create the music video", from: 3, n: 4 });
    check("…and carries on: scenes 1 and 2 stay, 3 and 4 are written, by the same plan", r.ok && asks.length === 2 && row(1).prompt.join() === w1 && /market square/.test(row(3).prompt.join()) && /train/.test(row(4).prompt.join()) && /WHAT HAPPENS: They dance barefoot/.test(asks[0].messages[0].content), [r.error, asks.length]);
    { const c0 = LC.complete; let seen = null; LC.complete = async (a, y) => { if (/Write ONLY scene 2/.test(y.messages[0].content)) { seen = (await get("/api/scenes")).writing; await post("/api/screenplay/stop", {}); } return c0(a, y); };
      asks = []; r = await post("/api/screenplay", { brief: "create the music video" }); LC.complete = c0; const after = (await get("/api/scenes")).writing;
      check("the board says which scene is being written; ⏹ ends after it, the board keeps all its scenes", seen && seen.i === 2 && seen.n === 4 && r.stopped === 2 && st().list.length === 4 && !after, [seen, r, after]); }
    planOk = false; r = await post("/api/screenplay", { brief: "create the music video" }); planOk = true; check("a model that gives no plan still writes the film", r.ok && r.plan.shots.length === 4, r.error);
    await post("/api/screenplay/apply", { plan: r.plan });

    /* ---- the renders */
    r = await post("/api/scenes/1/generate", {}); let j = jobs[jobs.length - 1];
    check("a 15 s scene is 360 frames, not 362 (0.08 s of the song played twice at every join)", j.params.frames === 360 && j.params.audio_start === 0, [r.error, j && j.params.frames]);
    check("its prompt: the look of both, the user's note, and no \"mouth fully visible … facing the camera\"", /wears a green coat, short red hair - the same clothes/.test(j.params.prompt) && /white shirt/.test(j.params.prompt) && /1970s/.test(j.params.prompt) && !/mouth fully visible/.test(j.params.prompt) && /never comes closer than head and shoulders/.test(j.params.prompt), j.params.prompt.slice(-700));
    await land(1, 15); await post("/api/scenes/2/generate", {}); j = jobs[jobs.length - 1];
    check("a 9 s scene is 9 s (it was 8.71 s and 0.29 s of black)", j.params.frames === 216, j.params.frames);
    check("a Ref scene is not given the end of the scene before", (j.params.ref_videos || []).length === 0, j.params.ref_videos);
    await land(2, 9); { const s = st(); S.at(s, 3).anchor = "continue"; S.save(s, P); } await post("/api/scenes/3/generate", {}); j = jobs[jobs.length - 1];
    check("…a Cont scene is, and opens on its last frame", (j.params.ref_videos || []).length === 1 && /The clip opens exactly on <Picture 1>/.test(j.params.prompt)); await land(3, 15);
    R("lib/renderSettings.js").save(PD, { ...R("lib/renderSettings.js").read(PD), ref_tail: true }); await post("/api/scenes/2/redo", {}); j = jobs[jobs.length - 1];
    check("…and the ⚙ gives it to Ref scenes again", (j.params.ref_videos || []).length === 1); await land(2, 9);
    await post("/api/scenes/4/generate", {}); j = jobs[jobs.length - 1];
    check("a 21 s song scene is all 21 s, in joined runs (it stopped at 15.08 s)", j.params.frames === 504 && j.params.plan.chunks.length === 2, [j.params.frames, j.params.plan]); await land(4, 21);
    await get("/api/scenes"); check("the takes stand back to back on the Timeline", JSON.stringify(st().list.map((x) => [x.tl_start, x.tl_dur])) === "[[0,15],[15,9],[24,15],[39,21]]", st().list.map((x) => [x.tl_start, x.tl_dur]));
    check("a redone scene knows its earlier take", (row(2).takes || []).length === 1, row(2).takes);
    { const s = st(); film(path.join(PD, "video", "long.mp4"), 15.083333); S.at(s, 1).output = "long.mp4"; S.save(s, P); }
    await post("/api/scenes/3/audio", { start: 24, dur: 12 });
    check("a scene whose stretch of the song was moved says its take is of the old one, and so do the ones after it", !row(1).edited && !row(2).edited && row(3).edited && row(4).edited, st().list.map((x) => x.edited));
    r = await post("/api/movies/compile", {}); j = jobs[jobs.length - 1]; const v = j.params.timeline.video;
    check("Compile shows an older, slightly long take for its stretch only, and names the scenes that changed since", v[0].out === 15 && Math.abs(v[1].start - 15) < 1e-6 && /scene\(s\) 3, 4 changed after their take/.test(r.note), [v.map((x) => [x.start, x.out]), r.note]);

    /* ---- H3_Video_Ref and its kin */
    await post("/api/scenes/style", { name: "H3_Video_Ref" }); const cfg = core.getConfig(); cfg.engine = { ...(cfg.engine || {}), backend: "comfy" }; const gc = core.getConfig; core.getConfig = () => cfg;
    { const s = st(); SR.add(P, S.at(s, 2), [{ path: PNG, originalname: "kitchen.png" }]); S.save(s, P); }
    r = await post("/api/scenes/2/redo", {}); j = jobs[jobs.length - 1]; core.getConfig = gc;
    check("H3_Video_Ref: the scene is as long as its card says, with its own pictures", j.params.frames === 216 && j.params.reference_names.includes("kitchen.png"), [r.error, j.params.frames, j.params.reference_names]);
    check("…and the model is told which picture is whom (the @names went out as they were)", /<Picture 1> is @\w+ - character sheet \(\w+\)/.test(j.params.prompt) && /<Picture \d> and <Picture \d> carry lanterns/.test(j.params.prompt) && /<Video 1> is/.test(j.params.prompt), j.params.prompt.slice(0, 500));

    /* ---- another song */
    for (const q of jobs) if (!q.finished) { q.finished = 1; q.status = "failed"; } await get("/api/scenes");
    X("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=duration=30", path.join(PD, "sound", "other.wav")]); await post("/api/scenes/from-segments", { song: "other.wav", durations: [15, 15] });
    check("another song's blank scenes do not wear the last film's takes and pictures", st().list.length === 2 && st().list.every((x) => !x.output && !(x.refs || []).length && !x.fl_first), st().list.map((x) => [x.id, x.output]));
    // the worker's own arithmetic for a take made in runs
    const py = spawnSync("python3", ["-c", "import sys,json\nsys.path.insert(0,'misc')\nimport worker as W\nW.say=lambda *a,**k:None\ndef f(j):\n  g={'1':{'class_type':'TrimAudioDuration','inputs':{'start_index':0,'duration':1}}}\n  W._fill_trim_window(g,j); i=g['1']['inputs']; return [round(i['start_index'],3),round(i['duration'],3)]\nprint(json.dumps([f({'audio_start':39,'audio_dur':21,'_chunk_offset':0,'_chunk_frames':362}),f({'audio_start':39,'audio_dur':21,'_chunk_offset':361,'_chunk_frames':158}),f({'audio_start':5,'audio_dur':9,'_chunk_offset':0,'_chunk_frames':0})]))"], { cwd: ROOT, encoding: "utf8" });
    check("run 2 of a long scene sings from where run 1 ended (every run got the scene's own start)", (py.stdout || "").trim() === "[[39.0, 15.083], [54.042, 5.958], [5.0, 9.0]]", (py.stdout || "") + (py.stderr || "").slice(-300));
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
  finally {
    if (srv) srv.close(); for (const f of made) try { fs.unlinkSync(f); } catch { /* gone */ }
    for (const n of ["Lilit", "Tomas"]) try { C.remove(n, P); } catch { /* gone */ }
    try { core.setProject(was); } catch { /* fine */ }
    if (/t_story525_\d+$/.test(PD)) fs.rmSync(PD, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
