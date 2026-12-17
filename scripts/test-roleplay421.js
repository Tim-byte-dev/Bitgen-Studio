#!/usr/bin/env node
/* bitGen Studio — 3.421.0 unit tests: 🎭 IMMERSIVE ROLEPLAY + 🔊 SOUNDS HEARD, NOT DESCRIBED. Tim (16 Dec, verbatim): "for the roleplay, can
 * we have the sound fx made instead of the character describing, like instead of say the car wheels are screeching, have a sfx of the car
 * wheels screeching, or its raining, have the sfx play" and "make the roleplay immersive".
 * lib/roleplay.js (block, parse, keyOf, pick, promptOf, sounds / status with stand-in jobs), lib/characterMind.js talk (immersive),
 * routes/roleplay.js, static/roleplay.js (unspoken, delayOf), the chats' hooks. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const R = require(path.join(ROOT, "lib", "roleplay.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const RJ = require(path.join(ROOT, "static", "roleplay.js"));
const NAME = "Role421 Maya Chen";

// ---------- the words ----------
const B = R.block();
check("block: stay in the scene (never an AI, never step out), speak out loud, *actions*, the senses, react - and SOUNDS ARE HEARD, NOT DESCRIBED with the cue shapes",
  /never say you are an AI, a model or a character/.test(B) && /short \*actions\* between stars/.test(B) && /what you see, feel, smell and do/.test(B) && /SOUNDS ARE HEARD, NOT DESCRIBED/.test(B)
  && /\[SFX: tyres screeching on wet asphalt\]/.test(B) && /\[SFX: steady rain on a tin roof \(loop\)\]/.test(B) && /\[SFX: stop\]/.test(B) && /at most 3 cues/.test(B));
const p = R.parse("*grips the wheel* Hold on! [SFX: tyres screeching on wet asphalt] We made it.\n[SFX: steady rain on a tin roof (loop)]\n**[sound: a door slams]**");
check("parse: each cue shown as *🔊 …* where it was; one-shots and a loop (said, or a lasting sound like rain); where it falls",
  /Hold on! \*🔊 tyres screeching on wet asphalt\* We made it\./.test(p.text) && p.cues.length === 3 && p.cues[0].text === "tyres screeching on wet asphalt" && p.cues[0].loop === false && p.cues[0].at > 20
  && p.cues[1].text === "steady rain on a tin roof" && p.cues[1].loop === true && p.cues[2].text === "a door slams" && !p.cues[2].loop, p);
const p2 = R.parse("It's quiet now. [SFX: stop] [SFX: wind howling]");
check("…[SFX: stop] = the place goes quiet (no mark in the text); wind = a lasting sound", p2.cues[0].stop === true && p2.cues[1].loop === true && !/stop/.test(p2.text), p2);
check("…at most 4 cues; no cue = the text as it was", R.parse("[SFX: a] [SFX: b1] [SFX: c1] [SFX: d1] [SFX: e1]".replace(/\[SFX: a\]/, "[SFX: aa]")).cues.length === 4 && R.parse("Hello there.").cues.length === 0 && R.parse("Hello there.").text === "Hello there.");
check("keyOf: the sound's words (tyres = tyre, slams = slam), the small words out", R.keyOf("Tyres screeching on wet asphalt") === "tyre-screeching-wet-asphalt" && R.keyOf("a door slams") === "door-slam" && R.keyOf("breaking glass") === "breaking-glass");
check("pick: made before (its key); Tim's own \"rain.wav\" for \"heavy rain\" (half the words), not for \"heavy rain on a tin roof\"; nothing that fits = \"\"",
  R.pick("a door slams", ["rolesfx-door-slam.wav", "door.wav"]) === "rolesfx-door-slam.wav" && R.pick("heavy rain", ["rain.wav", "car.wav"]) === "rain.wav" && R.pick("heavy rain on a tin roof", ["rain.wav"]) === "" && R.pick("a dog barks", ["cat meow.wav"]) === "");
check("promptOf: a one-shot = close, isolated sound effect; a loop = steady seamless ambience; never music or speech",
  /^tyres screeching, sound effect, close, clear, isolated, no music, no speech$/.test(R.promptOf("tyres screeching", false)) && /^rain, ambience, steady, seamless loop, field recording, no music, no speech$/.test(R.promptOf("rain", true)));
check("page: unspoken (the 🔊 marks are not read out), delayOf (where it falls - at the voice's pace, ≤ 12 s)",
  RJ.unspoken("Hold on! *🔊 tyres screeching* We made it.") === "Hold on! We made it." && RJ.delayOf(28, true) === 2000 && RJ.delayOf(60, false) === 1000 && RJ.delayOf(9999, true) === 12000);

(async () => {
  const lib = fs.mkdtempSync(path.join(os.tmpdir(), "role421-")), saved = Object.assign({}, R.deps);
  try {
    // ---------- the sounds (the SFX library + made ones - stand-in jobs) ----------
    const files = ["rain.wav"], jobs = {}; let made = 0;
    Object.assign(R.deps, {
      list: () => files.slice(),
      makeJob: (pp) => { made++; const id = "j" + made; jobs[id] = { status: "running", output: "rolesfx_x.flac", graph: pp.graph }; return id; },
      job: (id) => jobs[id], outFile: () => { const f = path.join(lib, "out.flac"); fs.writeFileSync(f, "x"); return f; },
      add: (src, name) => { files.push(name); return { name }; }, seed: () => 7,
    });
    const s1 = R.sounds([{ text: "heavy rain", loop: true }, { text: "tyres screeching on wet asphalt", loop: false }]);
    check("sounds: \"heavy rain\" from Tim's own SFX library at once; the tyres MADE (Stable Audio Open, 5 s, its prompt) - a job",
      s1[0].ready && s1[0].url === "/api/sfx/file/rain.wav" && !s1[1].ready && s1[1].job === "j1" && s1[1].key === "tyre-screeching-wet-asphalt" && made === 1
      && jobs.j1.graph["5"].inputs.seconds === 5 && /tyres screeching on wet asphalt, sound effect/.test(jobs.j1.graph["3"].inputs.text) && jobs.j1.graph["1"].inputs.ckpt_name === "stable-audio-open-1.0.safetensors", [s1, jobs.j1 && jobs.j1.graph["3"]]);
    const s2 = R.sounds([{ text: "tyres screeching on wet asphalt" }]);
    check("…the same sound asked again while it is made: the same job (not a second)", s2[0].job === "j1" && made === 1);
    check("status: still making -> {job, state}", R.status("tyre-screeching-wet-asphalt").state === "running");
    jobs.j1.status = "done";
    const st = R.status("tyre-screeching-wet-asphalt");
    check("…done -> into the library as rolesfx-<key>.wav -> {ready, url}", st.ready && st.name === "rolesfx-tyre-screeching-wet-asphalt.wav" && st.url === "/api/sfx/file/rolesfx-tyre-screeching-wet-asphalt.wav", st);
    const s3 = R.sounds([{ text: "Tyres screeching on wet asphalt!" }]);
    check("…the next time it plays at once (made before - from the library)", s3[0].ready && s3[0].name === "rolesfx-tyre-screeching-wet-asphalt.wav" && made === 1, s3);
    const s4 = R.sounds([{ text: "steady rain on a tin roof", loop: true }]);
    check("a lasting sound made as a loop: 20 s, an ambience prompt, its own key (-loop)", s4[0].key === "steady-rain-tin-roof-loop" && jobs.j2.graph["5"].inputs.seconds === 20 && /seamless loop/.test(jobs.j2.graph["3"].inputs.text), s4);
    jobs.j2.status = "failed"; jobs.j2.models_missing = [{ name: "stable-audio-open-1.0.safetensors" }];
    check("…a failed one says why (models not found)", /models not found: stable-audio-open-1\.0\.safetensors/.test(R.status("steady-rain-tin-roof-loop").error || ""));
    check("needs: Stable Audio Open's files for the page's models check", JSON.stringify(R.needs().files) === '[{"name":"stable-audio-open-1.0.safetensors","cat":"checkpoints"},{"name":"t5_base.safetensors","cat":"text_encoders"}]');
    // ---------- the routes ----------
    const H = {}; require(path.join(ROOT, "routes", "roleplay.js")).mount({ get: (pp, ...f) => { H["GET " + pp] = f[f.length - 1]; }, post: (pp, ...f) => { H["POST " + pp] = f[f.length - 1]; } });
    const call = (k, req) => new Promise((res) => H[k](req, { status(c) { this.c = c; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); } }));
    const rs = await call("POST /api/roleplay/sfx", { body: { cues: [{ text: "heavy rain", loop: true }] } });
    const rk = await call("GET /api/roleplay/sfx/:key", { params: { key: "nothing-at-all" } });
    const rn = await call("GET /api/roleplay/needs", {});
    check("routes: POST sfx, GET a sound (unknown = 404), GET needs", rs.ok && rs.sounds[0].ready && rk.code === 404 && rn.files.length === 2, [rs, rk.code]);

    // ---------- the talk ----------
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Maya" } }));
    let seen = null;
    const answer = "*grips the wheel* Hold on! [SFX: tyres screeching on wet asphalt] Made it. [SFX: steady rain on the windscreen (loop)]";
    const r1 = await M.talk(core, { name: NAME, text: "watch out!", turns: [], immersive: true, complete: async (y) => { seen = y; return { ok: true, text: answer }; } });
    check("talk (🎭 on): she is told the roleplay rule; her cues -> sfx, shown as *🔊 …* in her words",
      /ROLEPLAY - you are IN the scene/.test(seen.messages[0].content) && r1.ok && r1.sfx.length === 2 && r1.sfx[0].text === "tyres screeching on wet asphalt" && r1.sfx[1].loop === true && /\*🔊 tyres screeching on wet asphalt\*/.test(r1.reply), r1);
    const r0 = await M.talk(core, { name: NAME, text: "hi", turns: [], complete: async (y) => { seen = y; return { ok: true, text: "Hi! [SFX: a bell]" }; } });
    check("talk (🎭 off): no rule, no sounds - the words as they came", !/ROLEPLAY - you are IN the scene/.test(seen.messages[0].content) && r0.sfx.length === 0 && r0.reply === "Hi! [SFX: a bell]", r0);

    // ---------- the page (source) ----------
    const QC = rd("static", "quickchat.js"), PT = rd("ext", "promptdock", "pttalk.js"), IX = rd("static", "index.html"), RQ = rd("routes", "quickChat.js"), RT = rd("routes", "characterTalk.js"), LQ = rd("lib", "quickChat.js"), RI = rd("routes", "index.js"), SV = rd("misc", "server.js"), RS = rd("static", "roleplay.js");
    check("the ✨ quick prompt: 🎭 beside 📹 (hidden until someone is picked), sends immersive, reacts to the answer (voice + sounds), another character = quiet",
      /v\.after\(root\.H3Roleplay\.button\("qpicon", "qpImm"\)\)/.test(QC) && /"qpVideo", "qpImm"\]/.test(QC) && /immersive: !!\(root\.H3Roleplay && root\.H3Roleplay\.on\(\)\)/.test(QC)
      && /root\.H3Roleplay\.react\(j\.name \|\| name, j\)/.test(QC) && /root\.H3Roleplay\.stop\(\);   \/\/ 3\.421\.0: another character/.test(QC) && /immersive: !!b\.immersive/.test(RQ) && /immersive: !!\(o && o\.immersive\)/.test(LQ));
    check("the prompt chat: 🎭 beside 📹 (#chatImm), sends immersive, its answer reacted to",
      /root\.H3Roleplay\.button\("", "chatImm"\)/.test(PT) && /immersive: !!\(root\.H3Roleplay && root\.H3Roleplay\.on\(\)\)/.test(PT) && /sfx: j\.sfx \|\| \[\]/.test(PT)
      && /H3Roleplay\.react\(r\.who, \{ reply: r\.text, sfx: r\.sfx \|\| \[\](?:, spoken: !!r\.spoken)? \}\)/.test(IX) /* 3.447.0: spoken */ && /immersive: !!b\.immersive/.test(RT) && /<script src="\/static\/roleplay\.js"><\/script>/.test(IX));
    check("static/roleplay.js: the models checked before a sound is made (⬇ Download / Cancel), a one-shot made too late kept for next time, a loop soft under the talk",
      /H3ModelsFound\.ensure\(\{ files:/.test(RS) && /Date\.now\(\) - t0 > 45000/.test(RS) && /a\.loop = true/.test(RS) && /fade\(a, 0\.35, 1500\)/.test(RS) && /H3CharVoice\.say\(name, text\)/.test(RS));
    check("routes/roleplay.js mounted from routes/index.js - never server.js", /require\("\.\/roleplay"\)\.mount\(app\)/.test(RI) && !/roleplay/.test(SV));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  Object.assign(R.deps, saved); R.jobs.clear();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(lib, { recursive: true, force: true }); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
