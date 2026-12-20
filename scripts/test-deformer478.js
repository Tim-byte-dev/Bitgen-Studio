#!/usr/bin/env node
/* 3.478.0 - Tim (21 Dec): "https://facebookresearch.github.io/DeFormer/ can you add this to audio-edit booth? is it worth it?"
 * 🎼 12 stems: Settings ▸ Add-ons ▸ 🎼 12 stems (lib/deformerAddon.js - its own Python, the gated CC BY-NC weights), the Edit Booth's job
 * (lib/singVoice.js separate12, POST /api/sing/stems12, scripts/deformer_local.py) and button (ext/synthdock/synthsing.js stems12 / fit).
 * The helper was run end to end in the build sandbox on a tiny random-weight DeFormer (the real one does not fit its 8 GB on the CPU). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
(async () => {
  try {
    /* 1 the add-on */
    const D = require(path.join(ROOT, "lib", "deformerAddon.js"));
    const base = fs.mkdtempSync(path.join(os.tmpdir(), "dfm-")), P = D.paths(base);
    check("not installed: its Python, the code, its packages, a model; CC BY-NC said", D.missing(base).length === 4 && !D.ready(base) && /not installed/.test(D.status(base).note) && /CC BY-NC 4\.0 - non-commercial/.test(D.status(base).note));
    check("the Download box ticks: DeFormer-M by default (the best), -S not", JSON.stringify(D.status(base).items.map((i) => [i.id, i.dflt])) === '[["m",true],["s",false]]');
    check("its 12 stems in DeFormer's order, each with words", D.STEMS.length === 12 && D.STEMS[0] === "drums" && D.STEMS[11] === "strings" && D.STEMS.every((s) => D.NICE[s]));
    const SA = require(path.join(ROOT, "lib", "speechAddons.js")), realOk = SA.pythonOk; SA.pythonOk = async () => ({ ver: "3.12" });
    const calls = [], cache = path.join(base, "hfcache", "deformer_m.pt");
    const run = async (exe, args, o) => {
      calls.push(path.basename(exe) + " " + args.join(" ") + (o && o.env && o.env.HF_TOKEN ? " [token]" : ""));
      if (args[0] === "-m" && args[1] === "venv") { fs.mkdirSync(path.dirname(P.python), { recursive: true }); fs.writeFileSync(P.python, "#!"); return 0; }
      if (args[0] === "-c" && /hf_hub_download/.test(args[1])) { fs.mkdirSync(path.dirname(cache), { recursive: true }); fs.writeFileSync(cache, "pt"); if (o && o.log) o.log(cache, false); return 0; }
      return 0;
    };
    const fetchRepo = async (_u, dest) => { fs.mkdirSync(path.join(dest, "deformer"), { recursive: true }); fs.writeFileSync(path.join(dest, "deformer", "inference.py"), "x"); return { ok: true }; };
    let r;
    try { r = await D.install({ base, run, python: "/usr/bin/python3", gpu: { cuda: false, torch: [] }, uv: "uv", log: () => {}, fetchRepo, hfToken: "hf_x", picks: ["m"] }); } finally { SA.pythonOk = realOk; }
    const txt = calls.join("\n");
    check("install (no NVIDIA card here): its venv, torch + torchaudio 2.8 (CPU wheels), soundfile / numpy / huggingface_hub, only DeFormer-M with the token",
      r && r.ok && /torch==2\.8\.0 torchaudio==2\.8\.0 --index-url https:\/\/download\.pytorch\.org\/whl\/cpu/.test(txt) && /soundfile/.test(txt) && /deformer_m\.pt.*\[token\]/.test(txt) && !/deformer_s\.pt/.test(txt), { r, txt: txt.slice(0, 800) });
    check("…the checkpoint's path (what hf_hub_download printed) kept in its marker; ready with M", D.ckptOf("m", base) === cache && D.ready(base) && D.haveModels(base).m && !D.haveModels(base).s && /ready - Edit Booth ▸ 🎼 12 stems \(DeFormer-M\)/.test(D.status(base).note));
    const SA2 = require(path.join(ROOT, "lib", "speechAddons.js")); SA2.pythonOk = async () => ({ ver: "3.12" });
    const base2 = fs.mkdtempSync(path.join(os.tmpdir(), "dfm2-"));
    const runNo = async (exe, args, o) => { if (args[0] === "-m" && args[1] === "venv") { const p2 = D.paths(base2).python; fs.mkdirSync(path.dirname(p2), { recursive: true }); fs.writeFileSync(p2, "#!"); return 0; } return args[0] === "-c" && /hf_hub_download/.test(args[1]) ? 1 : 0; };
    let r2; try { r2 = await D.install({ base: base2, run: runNo, python: "/usr/bin/python3", gpu: { cuda: false, torch: [] }, uv: "uv", log: () => {}, fetchRepo }); } finally { SA2.pythonOk = realOk; }
    check("the gated weights refused: it says how (accept the terms on huggingface.co/facebook/DeFormer, the token in Settings)", r2 && !r2.ok && /GATED: open https:\/\/huggingface\.co\/facebook\/DeFormer, accept its terms/.test(r2.error), r2);

    /* 2 the booth's job */
    const SV = require(path.join(ROOT, "lib", "singVoice.js"));
    process.env.BITGEN_ADDON_BASE = base2;
    let e409 = null; try { SV.separate12({ sample: "x.wav" }); } catch (e) { e409 = e; }
    check("not installed: 409 needs deformer (the booth opens its Download box)", e409 && e409.status === 409 && e409.needs === "deformer", e409 && { s: e409.status, n: e409.needs });
    process.env.BITGEN_ADDON_BASE = base;
    const SS = require(path.join(ROOT, "lib", "synthSamples.js"));
    const smpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dfmsmp-")), song = path.join(smpDir, "song.wav"); fs.writeFileSync(song, "RIFF");
    const realFile = SS.fileOf, realAdd = SS.add, added = [];
    SS.fileOf = (n) => (n === "dry song.wav" ? song : null);
    SS.add = (f, name) => { added.push(name); return { name }; };
    let sent = null;
    SV.setRun(async (py, script, body) => {
      sent = { py, script, body };
      const mk = (n, db) => { const f = path.join(body.out_dir, `song_${n}.wav`); fs.writeFileSync(f, "RIFF"); return { name: n, file: f, db }; };
      return { stems: [mk("drums", -14.2), mk("bass", -16), mk("vocals", -12.5), mk("e_guitar", -20)], quiet: [{ name: "sitar", db: -80 }], device: "cuda", seconds: 41 };
    });
    try {
      const j = SV.separate12({ sample: "dry song.wav" });
      for (let k = 0; k < 50 && j.state === "running"; k++) await new Promise((ok) => setTimeout(ok, 20));
      check("the job: deformer_local.py in its Python with the M checkpoint, the code dir, quiet under -50 dBFS left out", sent && /deformer_local\.py$/.test(sent.script) && sent.py === P.python && sent.body.ckpt === cache && sent.body.src === P.src && sent.body.quiet_db === -50 && sent.body.file === song, sent);
      check("…each stem into My samples with its words (\"song - electric guitar.wav\"); the result names them and the silent ones",
        j.state === "done" && added.join("|") === "song - drums.wav|song - bass.wav|song - vocals.wav|song - electric guitar.wav" && j.result.stems.map((x) => x.label).join() === "drums,bass,vocals,electric guitar" && j.result.quiet.join() === "sitar" && j.result.model === "m", { state: j.state, err: j.error, added, res: j.result });
    } finally { SV.setRun(null); SS.fileOf = realFile; SS.add = realAdd; delete process.env.BITGEN_ADDON_BASE; }

    /* 3 the page */
    const sing = read("ext/synthdock/synthsing.js");
    const fitSrc = sing.slice(sing.indexOf("  function fit(stems, free) {"), sing.indexOf("  function stems12(i) {"));
    const fit = new Function(fitSrc + "; return fit;")();
    const st = [{ name: "drums", db: -14 }, { name: "bass", db: -16 }, { name: "vocals", db: -12 }, { name: "piano", db: -30 }, { name: "strings", db: -25 }];
    const f = fit(st, 3);
    check("fit: room for 3 - the 3 loudest, in DeFormer's order (drums, bass, vocals); piano and strings named as left off", f.add.map((x) => x.name).join() === "drums,bass,vocals" && f.off.map((x) => x.name).join() === "piano,strings", f);
    check("…room for all: all of them", fit(st, 16).add.length === 5 && !fit(st, 16).off.length);
    check("the booth: 🎼 12 stems beside ✂ Separate vocals, locked while a job runs; its vocals layer is a vocals layer (▶ sings it); stem roles kept on save",
      /id="sySingStems"/.test(read("ext/synthdock/dock.html")) && /"sySingSep", "sySingStems"/.test(sing) && /x\.name === "vocals" \? "vocals" : "stem:" \+ x\.name/.test(sing) && /\^stem:\[a-z_\]\{2,16\}\$/.test(read("ext/synthdock/synthtlcore.js")));
    check("the wiring: POST /api/sing/stems12 + GET /api/deformer (routes/singVoice.js, not server.js); the Download box part; Settings ▸ Add-ons",
      /\/api\/sing\/stems12/.test(read("routes/singVoice.js")) && /\/api\/deformer/.test(read("routes/singVoice.js")) && !/deformer/i.test(read("misc/server.js")) && /deformer: \{ name: "12 stems \(DeFormer\)"/.test(read("static/needinstall.js")) && require(path.join(ROOT, "lib", "addons.js")).LIST.some((a) => a.id === "deformer"));
    const py = read("scripts/deformer_local.py");
    check("the helper: DeFormer's own Separator / load_model, the song's own rate, quiet stems not written, bf16 only on the card when asked", /from deformer import Separator, load_model, read_audio, write_audio/.test(py) && /if db < quiet_db:/.test(py) && /torch\.autocast\("cuda", dtype=torch\.bfloat16\)/.test(py) && /half = bool\(job\.get\("half"\)\) and dev == "cuda"/.test(py));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
