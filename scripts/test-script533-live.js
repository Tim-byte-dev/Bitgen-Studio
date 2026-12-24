#!/usr/bin/env node
/* bitGen Studio 3.533.0 - 🎬 JESSE PAUL'S SCRIPT THROUGH THE REAL STORYBOARD WRITER (routes/characters.js /api/screenplay {script}): a stand-in for the language model, no
 * ComfyUI. Run by hand (it needs ffmpeg): node scripts/test-script533-live.js */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync: X } = require("child_process"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
const core = require("../lib/core"), S = require("../lib/scenes"), C = require("../lib/characters"), LC = require("../lib/llmChat"), comfy = require("../lib/comfy"), J = require("../lib/scriptJesse"), F = require("../lib/filmPlan");
const P = "t_script533l_" + process.pid, was = core.getProject(), PD = core.projDir(P), WF = path.join(ROOT, "comfy_workflows"), made = [], A = "Zed Lil533", B = "Zed Tom533";
core.makeJob = (p) => ({ id: "j", params: p, log: [] }); comfy.ensure = async () => true;
(async () => {
  let srv = null;
  try {
    core.setProject(P); for (const d of ["video", "sound", "output", "images"]) fs.mkdirSync(path.join(PD, d), { recursive: true });
    const base = path.join(WF, "MMH3_NativeAudio_MV.json");
    if (!fs.existsSync(base)) { fs.copyFileSync(path.join(WF, "MMH3_NativeAudio_MV_fl2va.json"), base); made.push(base); const h = require("crypto").createHash("sha1").update(fs.readFileSync(path.join(WF, "MMH3_NativeAudio_MV.ui.json"))).update("|converter 2.292.0").digest("hex"); fs.writeFileSync(base + ".src", h + "\n"); made.push(base + ".src"); }
    const express = require("express"), app = express(); app.use(express.json({ limit: "20mb" })); require("../routes/characters").mount(app);
    srv = app.listen(0, "127.0.0.1"); await new Promise((ok) => srv.once("listening", ok)); const U = "http://127.0.0.1:" + srv.address().port;
    const post = async (u, b, m) => (await fetch(U + u, { method: m || "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })).json();
    const png = path.join(PD, "x.png"); X("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=64x64", "-frames:v", "1", png]);
    for (const n of [A, B]) { C.writeProfile({ name: n, notes: "", images: [n + ".png"], wardrobe: n === B ? "a brown hat" : "" }, P); fs.mkdirSync(C.charDir(n, P), { recursive: true }); fs.copyFileSync(png, path.join(C.charDir(n, P), n + ".png")); }
    const all = C.list(P), ids = all.filter((c) => [A, B].includes(c.name)).map((c) => c.id); await post("/api/characters/cast", { active: ids }, "PUT"); const cast = C.cast(P), tag = (n) => cast.find((c) => c.name === n).tag;
    // the song: four parts
    X("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=duration=60", path.join(PD, "sound", "Red_Door.wav")]);
    fs.mkdirSync(path.join(PD, "transcripts"), { recursive: true }); fs.writeFileSync(path.join(PD, "transcripts", "Red_Door.srt"), "1\n00:00:16,000 --> 00:00:22,000\nLet them go down\n");
    await post("/api/scenes/style", { name: "MMH3_NativeAudio_MV" }); await post("/api/scenes/from-segments", { song: "Red_Door.wav", durations: [15, 15, 15, 15] });
    const so = J.songOf(core, P, "write it"); check("the song on the StoryBoard: its four parts, and what is sung in each", so && so.onBoard && so.scenes === 4 && so.title === "Red Door" && so.parts[1].words === "Let them go down" && !so.parts[0].words && /EXACTLY 4 scenes: the song on the StoryBoard/.test(J.block({ song: so, cast: [] })) && /2\. \(0:15\) Let them go down/.test(J.block({ song: so, cast: [] })), so);
    { const s = S.load(P); s.plan.prompt_prefix = ["subject_definitions:", "", F.HEAD, `@${tag(A)} wears an old red dress.`, "", "my own note: rain on the glass"]; S.save(s, P); }
    let asks = []; const DO = ["lifts a red door onto her back", "waits at a stop beside the door", "stands the door up and knocks", "walks through it and is gone"];
    LC.complete = async (_c, y) => { asks.push(y); const m = /Write ONLY scene (\d+)/.exec(y.messages[0].content); if (!m) return { ok: true, text: "{}" }; const i = +m[1] - 1, d = DO[i] || "counts stars on the roof of a parked bus"; return { ok: true, text: JSON.stringify({ shots: [{ prompt: [`[Shot ${i + 1}] @${tag(A)} ${d}.`, "", `@${tag(A)} sings the exact supplied vocal audio with natural, precise lip synchronization.`] }] }) }; };
    const script = { title: "The Red Door", idea: "She carries a door.", cast: [A], look: { [A]: "yellow raincoat, short black hair" }, scenes: [{ place: "an old street", beat: "she " + DO[0], time: "grey morning", shot: "wide" }, { place: "a bus stop", beat: "she " + DO[1], time: "morning", shot: "full" }, { place: "the pier", beat: "she " + DO[2], time: "late afternoon", shot: "low" }, { place: "the pier", beat: "she " + DO[3], time: "sunset", shot: "far" }] };
    const r = await post("/api/screenplay", { script, llm_file: "jesse.gguf" }), sys = asks.map((y) => y.messages[0].content);
    check("his script IS the plan: no model asked for another, one call a scene on his LLM", r.ok && asks.length === 4 && asks.every((y) => y.llm_file === "jesse.gguf"), [r.error || r.errors, asks.length]);
    check("each scene's writer is told his place, his moment, his light and his shot", sys.every((t, i) => t.includes(`WHERE: ${script.scenes[i].place}\nWHAT HAPPENS: ${script.scenes[i].beat}`) && t.includes(`THE LIGHT: ${script.scenes[i].time}`)) && /THE SHOT: FULL-LENGTH/.test(sys[1]) && /THE SHOT: LOW ANGLE/.test(sys[2]) && /1\. an old street - she lifts/.test(asks[0].messages[1].content), sys[1].slice(-900));
    const a = await post("/api/screenplay/apply", { plan: r.plan }), st = S.load(P), pre = st.plan.prompt_prefix.join("\n");
    check("on the board: four scenes with their words; the script's clothes instead of the last film's, my own note kept", a.ok && st.list.length === 4 && st.list.every((x, i) => x.prompt.join().includes(DO[i])) && pre.includes(`@${tag(A)} wears yellow raincoat, short black hair.`) && !/old red dress/.test(pre) && /my own note/.test(pre), [a, pre]);
    asks = []; const r2 = await post("/api/screenplay", { script: Object.assign({}, script, { scenes: script.scenes.slice(0, 2) }), llm_file: "" }); check("a script of two scenes for a song of four parts: four scenes, his first and his last - and it is said", r2.ok && asks.length === 4 && asks[0].messages[0].content.includes(script.scenes[0].beat) && asks[3].messages[0].content.includes("WHAT HAPPENS: " + script.scenes[1].beat) && r2.warnings.some((w) => /the script has 2 scene\(s\)/.test(w)), r2.warnings);
    // no song: the script says how many
    await post("/api/scenes/clear", {}); { const s = S.load(P); delete s.audio; delete s.seg_song; s.scene_count = 9; S.save(s, P); } asks = [];
    const five = Object.assign({}, script, { film: true, scenes: script.scenes.concat([{ place: "a field", beat: "the door stands alone", time: "night", shot: "far" }]) }), r3 = await post("/api/screenplay", { script: five });
    check("no song: as many scenes as the script has, whatever the board's Scenes field says", asks.length === 5 && r3.iterative === 5, [asks.length, r3.iterative, r3.error]);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const n of [A, B]) { try { C.remove(n); } catch (e) { /* gone */ } } core.setProject(was); if (srv) srv.close();
  for (const f of made) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } } try { if (/t_script533l_\d+$/.test(PD)) fs.rmSync(PD, { recursive: true, force: true }); } catch (e) { /* left */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
