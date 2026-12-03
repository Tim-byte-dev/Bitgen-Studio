#!/usr/bin/env node
/* bitGen Studio 3.158.0 - 🎬 3D → VIDEO: a rough 3D render (grey shapes, a stand-in figure, the camera move) becomes a real-looking
 * MiniMax H3 shot - the layout / movement / timing / camera from the clip, the look from the picture, H3's own sound. An engine of
 * the character-swap dialog (lib/motion3d.js + lib/rippleSwap ENGINES + routes/swapdlg queue / ✎ Write prompt + misc/swap_worker.py
 * keep_audio / selflift + scripts/swap_graph.selflift - its Python side: scripts/test-m3dv315800.py). Tim: "do both". */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, ".."), rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const M3 = require(path.join(ROOT, "lib", "motion3d.js")), RS = require(path.join(ROOT, "lib", "rippleSwap.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  const p0 = M3.promptFor("A woman tips the first domino; the camera chases the falling line to a glass of water.", "domino clicks, one plop");
  check("promptFor: the structured prompt - subject_definitions (<Subject 1> = <Picture 1>; <Video 1> = layout / movement / timing / camera, not the look), summary [reference generation] = your words, retention_analysis (fully_preserved / attribute_transfer, the grey shapes are proxies), the soundscape, no music",
    /^subject_definitions:\n<Subject 1> is the character in <Picture 1>/.test(p0) && /<Video 1> is a rough 3D layout render/.test(p0) && /summary:\n\[reference generation\] A woman tips the first domino/.test(p0)
    && /<Video 1> - attribute_transfer: use its layout/.test(p0) && /fully_preserved/.test(p0) && /proxies/.test(p0) && /overall_soundscape:\ndomino clicks, one plop/.test(p0) && /non_diegetic_music:\nN\/A$/.test(p0), p0);
  check("promptFor: no words = a photoreal version of the layout; no sound = natural scene sound, no music", /\[reference generation\] A photorealistic live-action version of the 3D layout/.test(M3.promptFor("")) && M3.promptFor("").includes(M3.DEFAULT_SOUND));
  const full = "subject_definitions:\n<Subject 1> is the man in <Picture 1>.\n\nretention_analysis:\n<Video 1> - attribute_transfer: the route.";
  check("a text that is already a 3D → video prompt (names <Video 1> + attribute_transfer) goes as it is; <Image 1> -> <Picture 1>", M3.promptFor(full) === full && M3.isFullPrompt(full) && !M3.isFullPrompt("Replace the subject in <Video 1> with <Picture 1>") && /<Picture 1>/.test(M3.promptFor("the man in <Image 1>")));

  /* jobParams on real files */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "m3d-")), vid = path.join(tmp, "greybox.mp4"), pic = path.join(tmp, "hero.png"), wf = path.join(ROOT, "comfy_workflows", "MiniMax_H3_Swap.json");
  fs.writeFileSync(vid, "x"); fs.writeFileSync(pic, "x");
  try {
    const p = M3.jobParams({ workflow: wf, video: vid, image: pic, text: "a chase across the table", sound: "", start: 1, dur: 5, width: 1344, height: 768, seed: 7, cfg: {}, selflift: true });
    check("jobParams: the swap job (mode swap, the window, the size) + 3D → Video: its prompt, no Character Swap LoRA, keep_audio false (H3's own sound), selflift asked",
      p.mode === "swap" && p.motion3d === true && p.swap_lora === false && p.keep_audio === false && p.selflift === true && /attribute_transfer/.test(p.prompt) && /a chase across the table/.test(p.prompt) && !/Replace the subject/.test(p.prompt) && p.start === 1 && p.dur === 5 && p.short_side === 768 && p.seed === 7, p);
    check("summary: what is what (the clip = layout / motion / camera, the picture = the look), SelfLift, H3 makes the sound", /3D → Video: greybox\.mp4 \(1s \+ 5s\) as the layout \/ motion \/ camera, hero\.png as the look/.test(M3.summary(p)) && /SelfLift/.test(M3.summary(p)) && /H3 makes the sound/.test(M3.summary(p)), M3.summary(p));
    const e1 = M3.jobParams({ workflow: wf, video: pic, image: pic }), e2 = M3.jobParams({ workflow: wf, video: vid, image: vid }), e3 = M3.jobParams({ workflow: wf, video: vid, image: pic, vr: { mode: "sbs" } });
    check("refusals in its own words: the 3D render must be a video, the look a picture; VR off", /3D → Video needs the 3D render as a VIDEO/.test(e1.error) && /a PICTURE of the character \(the look\)/.test(e2.error) && /turn VR off/.test(e3.error), { e1, e2, e3 });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }

  /* ✎ Write prompt for this engine */
  let seenFiles = null;
  const ok = await M3.write({ describe: async (f) => { seenFiles = f; return ["a tall woman in a red coat, photo", "grey boxes in a winding line on a long table; a cube on a ledge; the camera low at the near end"]; },
    complete: async () => ({ ok: true, text: "Here is the prompt:\n```\nsubject_definitions:\n<Subject 1> is the woman in <Picture 1>.\n\nsummary:\n[reference generation] Dominoes fall.\n\nretention_analysis:\n<Video 1> - attribute_transfer: route, timing, camera.\n```" }) },
    { picture: { path: "/x.png" }, frame: { buffer: Buffer.from("j"), mimetype: "image/jpeg" }, wishes: "dominoes on a teak table" });
  check("✎ Write prompt: the vision model gets the character picture AND a frame of the 3D clip (what each shape stands for, the camera); the LLM is told the six sections; its fenced answer cleaned",
    seenFiles.length === 2 && /3D LAYOUT render/.test(seenFiles[1].prompt) && /subject_definitions: \/ summary: \/ retention_analysis:/.test(ok.messages[0].content) && /THE 3D LAYOUT/.test(ok.messages[1].content) && /dominoes on a teak table/.test(ok.messages[1].content)
    && !ok.fallback && /^subject_definitions:/.test(ok.prompt) && ok.described && ok.framed, ok);
  const fb = await M3.write({ describe: async () => ["a robot", "a ramp and a ball"], complete: async () => ({ ok: true, text: "Sure! The robot rolls a ball." }) }, { picture: {}, frame: { buffer: Buffer.from("j") }, wishes: "" });
  check("an answer that is not one = composed from the descriptions (the template + the layout + the character)", fb.fallback && /The 3D layout shows: a ramp and a ball/.test(fb.prompt) && /The character: a robot/.test(fb.prompt) && /attribute_transfer/.test(fb.prompt), fb.prompt);

  /* the engine, the settings, the routes, the worker, the page */
  check("rippleSwap: the engine h3_3d (3D → Video (H3)) - not a first-frame engine; ⚙ selflift (off by default)", RS.engineOf("h3_3d") === "h3_3d" && !RS.usesFirstFrame("h3_3d") && RS.ENGINES.some((e) => e.id === "h3_3d" && /3D → Video/.test(e.label)) && RS.settingsBlank().selflift === false && RS.settingsSafe({ selflift: true }).selflift === true && RS.settingsSafe({ selflift: "yes" }).selflift === false);
  const RT = rd("routes", "swapdlg.js"), W = rd("misc", "swap_worker.py"), UI = rd("static", "swapdlg.js");
  check("routes/swapdlg: the 3D engine queues M3.jobParams (selflift from ⚙, VR passed so it is refused) on the H3 path; a retry keeps the engine; ✎ Write prompt uses M3.write on it",
    /const M3 = require\("\.\.\/lib\/motion3d"\)/.test(RT) && /\(m3 \? M3 : swap\)\.jobParams\(/.test(RT) && /selflift: RS\.settingsSafe\(st\.settings\)\.selflift/.test(RT) && /if \(m3\) return \{ job, seed, vr: null, engine: M3\.ENGINE, note: M3\.summary\(p\) \}/.test(RT)
    && /engine: r0\.engine/.test(RT) && /\(m3w \? M3 : swapPrompt\)\.write\(/.test(RT));
  check("swap_worker: the clip cut WITHOUT sound when keep_audio is false and the original audio not put back (H3's own stays); SelfLift swapped in after the steps are set, only when ComfyUI has the node and not on an ⏫ upscale",
    /audio=params\.get\("keep_audio", True\) is not False/.test(W) && /if clip_a and params\.get\("keep_audio", True\) is not False:/.test(W) && /if params\.get\("selflift"\) and not params\.get\("upscale_stage"\):/.test(W)
    && W.indexOf("SG.selflift(") > W.indexOf("graph = swap_basic(graph, params)") && /SG\.pick_upscaler\(_comfy\.combo_listed\(base, SG\.SELFLIFT, "upscaler_model"\)\)/.test(W));
  check("the dialog: Engine ▸ 3D → Video (H3) with its explanation; ⚙ SelfLift sampler (#ssSelfLift) read + saved",
    /<option value="h3_3d">3D → Video \(H3\)<\/option>/.test(UI) && /j\.engine === "h3_3d" \? "🎬 3D → Video/.test(UI) && /class="ssSelfLift"/.test(UI) && /selflift: g\("ssSelfLift"\)\.checked/.test(UI) && /g\("ssSelfLift"\)\.checked = set\.selflift === true/.test(UI));
  check("no workflow file copied from the source repository (no licence) - bitGen's own swap graph is used", !fs.readdirSync(path.join(ROOT, "comfy_workflows")).some((f) => /3d_to_video|ganloss/i.test(f)));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
