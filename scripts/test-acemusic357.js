#!/usr/bin/env node
/* bitGen Studio 3.357.0: 🎵 ACE Music V1 Flash - Tim: "can you add this as one of our music models please"
 * (huggingface.co/audio-cpp/ACE-Music-V1-Flash-GGUF). The music catalogue's first non-ComfyUI arch: engine "audiocpp" (lib/musicArch.json),
 * the add-on that builds audio.cpp + downloads the GGUF (lib/aceMusicAddon.js), the route step (jobFor), the worker branch
 * (misc/music_worker.py run_audiocpp), the starter style and the Settings form (static/muaudiocpp.js). */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "acm357-"));
process.env.BITGEN_ADDON_BASE = tmp;
const AM = require(path.join(ROOT, "lib", "aceMusicAddon.js"));
const cat = JSON.parse(rd("lib/musicArch.json")), arch = cat.archs.find((a) => a.id === "ace-music-v1-flash");
check("the catalogue has ace-music-v1-flash on engine audiocpp, its three GGUFs, Q8_0 the hint, no LoRAs, 600 s max", arch && arch.engine === "audiocpp" && arch.models.length === 3 && arch.model_hint === "ace-music-v1-flash-q8_0.gguf" && arch.loras === false && arch.limits.max_duration === 600, arch);
check("its note names the licence and the ACE Music attribution", /Community License/.test(arch.note) && /attribution/.test(arch.note) && arch.attribution === "ACE Music");
const cfg = { acemusic: {} };
check("nothing installed: missing = audiocpp_cli + a gguf", AM.missing(tmp, { cfg }).map((m) => m.id).join() === "cli,model", AM.missing(tmp, { cfg }));
const j0 = AM.jobFor({ model: "" }, arch, { base: tmp, cfg, gpu: {} });
check("jobFor without the add-on: a 409 naming Settings ▸ Add-ons", j0.status === 409 && /Add-ons/.test(j0.error) && j0.missing.length === 2, j0);
check("jobFor of a ComfyUI arch: nothing", JSON.stringify(AM.jobFor({}, cat.archs.find((a) => a.id === "ace-step-1.5"))) === "{}");
const p = AM.paths(tmp), exe = process.platform === "win32" ? "audiocpp_cli.exe" : "audiocpp_cli";
fs.mkdirSync(path.join(p.build, "bin", "Release"), { recursive: true }); fs.writeFileSync(path.join(p.build, "bin", "Release", exe), "x");
fs.mkdirSync(p.models, { recursive: true }); fs.writeFileSync(path.join(p.models, "ace-music-v1-flash-f16.gguf"), "x");
check("a multi-config build (bin/Release) is found", AM.cliPath(tmp, cfg) === path.join(p.build, "bin", "Release", exe));
check("the style asks for q8_0, only f16 is there: f16 is used", AM.modelPath(tmp, "ace-music-v1-flash-q8_0.gguf") === path.join(p.models, "ace-music-v1-flash-f16.gguf"));
fs.writeFileSync(path.join(p.models, "ace-music-v1-flash-q8_0.gguf"), "x");
check("q8_0 there too: the one the style names", AM.modelPath(tmp, "ace-music-v1-flash-q8_0.gguf").endsWith("q8_0.gguf"));
const own = path.join(tmp, "my_cli"); fs.writeFileSync(own, "x");
check("config acemusic.cli (your own build) wins", AM.cliPath(tmp, { acemusic: { cli: own } }) === own);
const j1 = AM.jobFor({ model: "ace-music-v1-flash-f16.gguf" }, arch, { base: tmp, cfg: { acemusic: { mem_saver: true } }, gpu: { vendor: "nvidia" } });
check("jobFor ready: cli + the picked model + cuda on an NVIDIA card + mem_saver", j1.audiocpp && j1.audiocpp.model.endsWith("f16.gguf") && j1.audiocpp.cuda === true && j1.audiocpp.mem_saver === true, j1);
const a = AM.argv({ cli: "c", model: "m.gguf", caption: "synthwave", lyrics: "[Verse]\nla", seconds: 9999, seed: 42, out: "o.wav", cuda: true, memSaver: true });
check("argv: the model card's line (gen / ace_music / cuda / duration capped 600 / lyrics / mem_saver)", a.join(" ") === "c --task gen --family ace_music --model m.gguf --backend cuda --threads 8 --text synthwave --request-option duration_sec=600 --seed 42 --out o.wav --request-option lyrics=[Verse]\nla --session-option mem_saver=true", a);
const b = AM.argv({ cli: "c", model: "m", caption: "", lyrics: " ", seconds: 1, seed: 1, out: "o" });
check("argv: blank caption -> instrumental music, blank lyrics -> no lyrics option, 5 s floor, cpu", b.includes("instrumental music") && !b.some((x) => /^lyrics=/.test(x)) && b.includes("duration_sec=5") && b.includes("cpu"), b);
const W = rd("misc/music_worker.py");
check("the worker: ENGINE_FOR maps the arch to audiocpp, run_audiocpp runs it, the same flags as lib/aceMusicAddon.js argv", /ENGINE_FOR = \{"ace-music-v1-flash": "audiocpp"\}/.test(W) && /if engine == "audiocpp":\s*\n\s*produced = run_audiocpp/.test(W) && /"--family", "ace_music"/.test(W) && /duration_sec=%d" % max\(5, min\(600/.test(W) && /"--session-option", "mem_saver=true"/.test(W));
check("the worker converts to the picked format and does not need ComfyUI's modules for audio.cpp", /produced\.append\(to_format\(out, params\.get\("audio_format"\), say\)\)/.test(W) && /not params\.get\("audiocpp"\)/.test(W));
const S = require(path.join(ROOT, "lib", "styles.js"));
const R = rd("lib/styles.js");
check("the starter style ACE Music V1 Flash (arch ace-music-v1-flash, q8_0, no workflow)", /name: "ACE Music V1 Flash", kind: "music", arch: "ace-music-v1-flash", model: "ace-music-v1-flash-q8_0.gguf"/.test(R));
check("a style of it needs no workflow (missingSlots)", S.missingSlots({ kind: "music", arch: "ace-music-v1-flash", name: "x" }).length === 0, S.missingSlots({ kind: "music", arch: "ace-music-v1-flash", name: "x" }));
const RT = rd("routes/index.js");
check("the music route asks jobFor and puts p.audiocpp on the job (no cover / sheet music)", /require\("\.\.\/lib\/aceMusicAddon"\)\.jobFor\(st, arch\)/.test(RT) && /p\.audiocpp = acm\.audiocpp/.test(RT));
check("Settings ▸ Add-ons lists 🎵 ACE Music V1 Flash with its licence in needs", /id: "acemusic"/.test(rd("lib/addons.js")) && /ACE Music v1 Flash Community License/.test(rd("lib/addons.js")));
const F = rd("static/muaudiocpp.js"), I = rd("static/index.html");
check("the Settings form: muaudiocpp.js loaded, painted with the form, a GGUF pick replacing the ComfyUI model combo", I.includes('<script src="/static/muaudiocpp.js">') && /H3MuAudiocpp\.paint\(arch, s\)/.test(I) && /s_muggufpick/.test(F) && /engine === "audiocpp"/.test(F));
check("not on server.js", !rd("misc/server.js").includes("aceMusic"));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
