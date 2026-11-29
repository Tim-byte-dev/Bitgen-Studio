#!/usr/bin/env node
// bitGen Studio 3.32.0 - 👄 LIP SYNC after 🌐 Dub (lib/lipSyncAddon.js, lib/lipSync.js, routes/lipSync.js, ext/timelinedock/dub.js)
// and THE RULE: an install or a download never runs without the waiting pill (static/busy.js).
// Tim: "add both, give the user options, only dl when user selects one to use and it is missing, make a rule to show waiting
// animation for installs or downloads". The engines are NOT run here (no NVIDIA card, no models): a stand-in engine with the
// same command line makes the synced video; ffmpeg is real.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { execFileSync, spawn } = require("child_process");
const ROOT = path.join(__dirname, "..");
const A = require(path.join(ROOT, "lib", "lipSyncAddon.js"));
const L = require(path.join(ROOT, "lib", "lipSync.js"));
const B = require(path.join(ROOT, "static", "busy.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "lips332_"));
const ff = (a) => execFileSync("ffmpeg", ["-y", "-v", "error"].concat(a));
const probe = (f, what) => execFileSync("ffprobe", ["-v", "error", "-show_entries", what, "-of", "csv=p=0", f], { encoding: "utf8" }).trim();
const wait = async (id) => { for (let i = 0; i < 400; i++) { const j = L.job(id); if (j.state !== "running") return j; await new Promise((r) => setTimeout(r, 50)); } return L.job(id); };
const touch = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s || "x"); };

(async () => {
  try {
    /* ---- the choices */
    check("three choices: LatentSync 1.6 (18 GB), LatentSync 1.5 (8 GB), MuseTalk 1.5 - with sizes and licences",
      A.ITEMS.map((i) => i.id).join() === "latentsync16,latentsync15,musetalk" && /18 GB/.test(A.item("latentsync16").label) && /8 GB/.test(A.item("latentsync15").label)
      && A.item("latentsync16").hf === "ByteDance/LatentSync-1.6" && A.item("latentsync15").hf === "ByteDance/LatentSync-1.5" && A.item("musetalk").licence === "MIT" && A.ITEMS.every((i) => /GB/.test(i.size)));
    const base = path.join(T, "app");
    const st0 = A.status(base);
    check("nothing here: not installed, each one downloads when first used", !st0.installed && st0.items.every((i) => !i.present) && /downloads when you first use it/.test(st0.note));
    A.files("latentsync16", base).forEach((f) => touch(f));
    const st1 = A.status(base);
    check("LatentSync 1.6's files here: only 1.6 is present (1.5 needs its own model; MuseTalk its own everything)",
      st1.installed && A.present("latentsync16", base) && !A.present("latentsync15", base) && !A.present("musetalk", base) && /LatentSync 1\.6/.test(st1.note), st1.items);
    check("1.5 shares 1.6's code, Python and whisper - it only lacks its own model", A.files("latentsync15", base).filter((f) => !fs.existsSync(f)).map((f) => path.basename(f)).join() === "latentsync_unet_1.5.pt");
    check("requirements: PyTorch, xformers, triton and OpenMMLab are installed bitGen's way (taken out of theirs)",
      JSON.stringify(A.reqLines("torch==2.5.1\ntorchvision==0.20.1\ndiffusers==0.32.2\n# c\nxformers==0.0.28\ntriton\nmmcv==2.0.1\n-e .\nopencv-python==4.9.0.80")) === '["diffusers==0.32.2","opencv-python==4.9.0.80"]');
    const c16 = A.modelsCode(A.item("latentsync16"), "/L"), c15 = A.modelsCode(A.item("latentsync15"), "/L"), cm = A.modelsCode(A.item("musetalk"), "/M");
    check("the downloads: 1.6 -> checkpoints/latentsync_unet.pt, 1.5 -> latentsync_unet_1.5.pt (each from its own repo), whisper tiny.pt once",
      /ByteDance\/LatentSync-1\.6/.test(c16) && /latentsync_unet\.pt"\)\)/.test(c16) && /ByteDance\/LatentSync-1\.5/.test(c15) && /latentsync_unet_1\.5\.pt/.test(c15) && /if not os\.path\.exists\(w\)/.test(c15));
    check("MuseTalk's: its V1.5 U-Net, sd-vae-ft-mse, whisper-tiny, DWPose, face-parse-bisent (Hugging Face), resnet18 (pytorch.org) - nothing from Google Drive",
      ["TMElyralab/MuseTalk", "musetalkV15/unet.pth", "stabilityai/sd-vae-ft-mse", "openai/whisper-tiny", "yzd-v/DWPose", "ManyOtherFunctions/face-parse-bisent", "download.pytorch.org/models/resnet18-5c106cde.pth"].every((k) => cm.includes(k)) && !/drive\.google/.test(cm));

    /* ---- only the picked one downloads */
    const did = [];
    const fake = { base, machine: { python: "py", gpu: {}, env: {} }, hfToken: "",
      engineBase: async (ctx, e) => { did.push("base:" + e); return { ok: true, python: "py", dir: A.paths(base)[e].dir, env: {} }; },
      hfGet: async (ctx, py, code) => { did.push("models:" + (/LatentSync-1\.5/.test(code) ? "latentsync15" : /MuseTalk/.test(code) ? "musetalk" : "latentsync16"));
        (/LatentSync-1\.5/.test(code) ? A.files("latentsync15", base) : /MuseTalk/.test(code) ? A.files("musetalk", base) : []).forEach((f) => touch(f)); return { ok: true }; } };
    const lines = [];
    const r1 = await A.install((l) => lines.push(l), ["latentsync15"], fake);
    check("picking LatentSync 1.5: only its model is downloaded (the code / Python step checks what is there), nothing of MuseTalk",
      r1.ok && JSON.stringify(did) === '["base:latentsync","models:latentsync15"]' && A.present("latentsync15", base) && !A.present("musetalk", base), { r1, did });
    did.length = 0;
    const r2 = await A.install(() => {}, ["latentsync16", "latentsync15"], fake);
    check("picking ones already here: nothing downloaded", r2.ok && did.length === 0, did);
    const r3 = await A.install(() => {}, ["nope"], fake);
    check("an unknown pick: asked in words", !r3.ok && /pick a lip sync engine/.test(r3.error));
    const r4 = await A.install(() => {}, ["musetalk"], Object.assign({}, fake, { engineBase: async () => ({ error: "MuseTalk needs OpenMMLab's mmcv, and there is no ready-made one" }) }));
    check("MuseTalk's mmcv missing: said in words (use LatentSync instead), the others untouched", !r4.ok && /mmcv/.test(r4.error) && A.present("latentsync16", base));

    /* ---- the runner (pure) */
    const ls = path.join(T, "lsdir"); touch(path.join(ls, "configs", "unet", "stage2.yaml"), "model:\n  resolution: 256\n  cross_attention_dim: 384\n");
    const cfg16 = L.pickConfig(ls, "latentsync16", T), cfg15 = L.pickConfig(ls, "latentsync15", T);
    check("LatentSync's U-Net config: 1.5 = stage2.yaml; 1.6 = stage2_512.yaml, or stage2.yaml set to 512 when the code has none",
      cfg15 === path.join(ls, "configs", "unet", "stage2.yaml") && /resolution: 512/.test(fs.readFileSync(cfg16, "utf8")));
    touch(path.join(ls, "configs", "unet", "stage2_512.yaml"));
    check("...the code's own stage2_512.yaml when it has it", L.pickConfig(ls, "latentsync16", T) === path.join(ls, "configs", "unet", "stage2_512.yaml"));
    const la = L.latentArgs({ config: "c.yaml", unet: "latentsync_unet.pt", video: "v.mp4", audio: "a.wav", out: "o.mp4" });
    check("LatentSync's command line (python -m scripts.inference, 20 steps, guidance 1.5)",
      la.join(" ") === `-m scripts.inference --unet_config_path c.yaml --inference_ckpt_path ${path.join("checkpoints", "latentsync_unet.pt")} --inference_steps 20 --guidance_scale 1.5 --video_path v.mp4 --audio_path a.wav --video_out_path o.mp4`);
    const ma = L.museArgs({ task: "t.yaml", res: "r", ffmpegDir: "/ff" });
    check("MuseTalk's: its task file, v15, its U-Net + config, ffmpeg's folder", /--inference_config t\.yaml --result_dir r/.test(ma.join(" ")) && ma.includes("v15") && ma[ma.length - 1] === "/ff"
      && /video_path: "C:\/x\/in\.mp4"/.test(L.museTask({ video: "C:\\x\\in.mp4", audio: "a.wav" })));

    /* ---- the runner with a stand-in engine */
    const proj = path.join(T, "proj"), vid = path.join(proj, "video"); fs.mkdirSync(vid, { recursive: true });
    const clip = path.join(vid, "talk.mp4"), dub = path.join(proj, "dub_talk_es.wav");
    ff(["-f", "lavfi", "-i", "color=c=gray:s=160x90:r=25:d=8", "-f", "lavfi", "-i", "sine=f=300:d=8", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", clip]);
    ff(["-f", "lavfi", "-i", "sine=f=700:d=6", "-ac", "2", "-ar", "48000", dub]);
    const calls = [];
    const runReal = (cmd, args, o) => new Promise((res) => { const c = spawn(cmd, args, { cwd: o && o.cwd, stdio: ["ignore", "ignore", "pipe"] }); let e = ""; c.stderr.on("data", (dd) => { e += dd; }); c.on("close", (code) => { if (code && o && o.log) o.log(e.trim()); res(code); }); });
    let engineSays = null;
    const deps = {
      find: (n) => (n === "talk.mp4" ? clip : n === "dub_talk_es.wav" ? dub : null),
      run: async (cmd, args, o) => {
        if (cmd === "ffmpeg") return runReal(cmd, args, o);
        calls.push({ cmd, args, cwd: o.cwd });
        if (engineSays) { o.log(engineSays); return 1; }
        // the stand-in "engine": the cut picture made pink (so the result is visibly the engine's), at the engine's place
        const g = (k) => args[args.indexOf(k) + 1];
        let out;
        if (args.includes("--video_out_path")) out = g("--video_out_path");
        else { const t = fs.readFileSync(g("--inference_config"), "utf8"); out = path.join(g("--result_dir"), "v15", "lips.mp4"); fs.mkdirSync(path.dirname(out), { recursive: true }); o.vpath = /video_path: "([^"]+)"/.exec(t)[1]; }
        const vin = args.includes("--video_path") ? g("--video_path") : o.vpath;
        return runReal("ffmpeg", ["-y", "-v", "error", "-i", vin, "-vf", "drawbox=c=pink:t=fill", "-c:v", "libx264", "-pix_fmt", "yuv420p", out], o);
      },
      ffmpegDir: () => "/usr/bin",
      adopt: (tmp, name) => { fs.renameSync(tmp, path.join(vid, name)); return { name, kind: "video" }; },
      probe: (f) => +probe(f, "format=duration"),
      cacheDir: () => path.join(proj, "cache", "lipsync"),
      present: () => true,
      paths: () => ({ latentsync: { dir: ls, python: "ls-python" }, musetalk: { dir: path.join(T, "mt"), python: "mt-python" } }),
    };
    fs.mkdirSync(path.join(T, "mt"), { recursive: true });
    const j1 = await wait(L.start({ engine: "latentsync16", name: "talk.mp4", in: 1, out: 7, audio: "dub_talk_es.wav" }, deps).id);
    const outF = j1.result && path.join(vid, j1.result.name);
    check("LatentSync 1.6: run in its own folder with its Python, the 512 config and the 1.6 U-Net", j1.state === "done" && calls[0].cmd === "ls-python" && calls[0].cwd === ls
      && calls[0].args.includes(path.join(ls, "configs", "unet", "stage2_512.yaml")) && calls[0].args.includes(path.join("checkpoints", "latentsync_unet.pt")), { j1, c: calls[0] });
    check("the result: talk_lips_latentsync.mp4 in Video, 6 s (the clip's in..out), the engine's picture with the DUB's sound",
      j1.result.name === "talk_lips_latentsync.mp4" && Math.abs(j1.result.dur - 6) < 0.1 && probe(outF, "stream=codec_type").split("\n").join() === "video,audio"
      && Math.abs(+probe(outF, "format=duration") - 6) < 0.1, j1.result);
    const px = execFileSync("ffmpeg", ["-v", "error", "-ss", "2", "-i", outF, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
    check("...the picture is the engine's (pink here), not the clip's grey", px[0] > 200 && px[1] > 150 && px[1] < px[0], [px[0], px[1], px[2]]);
    check("...the work folder cleaned up", !fs.readdirSync(path.join(proj, "cache", "lipsync")).some((f) => /^work_/.test(f)));
    calls.length = 0;
    const j2 = await wait(L.start({ engine: "musetalk", name: "talk.mp4", in: 0, out: 5, audio: "dub_talk_es.wav" }, deps).id);
    check("MuseTalk: its task file and v15; the result found in its result folder -> talk_lips_musetalk.mp4", j2.state === "done" && calls[0].cmd === "mt-python" && calls[0].args.includes("v15") && j2.result.name === "talk_lips_musetalk.mp4" && Math.abs(j2.result.dur - 5) < 0.1, j2);
    const j3 = await wait(L.start({ engine: "latentsync15", name: "talk.mp4", in: 0, out: 5, audio: "dub_talk_es.wav" }, deps).id);
    check("LatentSync 1.5: stage2.yaml and its own U-Net", j3.state === "done" && calls.slice(-1)[0].args.includes(path.join(ls, "configs", "unet", "stage2.yaml")) && calls.slice(-1)[0].args.includes(path.join("checkpoints", "latentsync_unet_1.5.pt")));
    engineSays = "torch.OutOfMemoryError: CUDA out of memory. Tried to allocate 2.00 GiB";
    const j4 = await wait(L.start({ engine: "latentsync16", name: "talk.mp4", in: 0, out: 5, audio: "dub_talk_es.wav" }, deps).id);
    check("out of memory on 1.6: said, with what to try (1.5 or MuseTalk)", j4.state === "error" && /ran out of memory - try LatentSync 1\.5 \(8 GB\) or MuseTalk/.test(j4.error), j4.error);
    engineSays = "RuntimeError: Face not detected in frame 0";
    const j5 = await wait(L.start({ engine: "latentsync15", name: "talk.mp4", in: 0, out: 5, audio: "dub_talk_es.wav" }, deps).id);
    check("no face: said in words", /no face was found/.test(j5.error), j5.error);
    engineSays = null;
    const thr = (o, dd) => { try { L.start(o, Object.assign({}, deps, dd || {})); return null; } catch (e) { return e; } };
    const e1 = thr({ engine: "musetalk", name: "talk.mp4", in: 0, out: 5, audio: "dub_talk_es.wav" }, { present: () => false });
    check("an engine not installed: 409 - pick it again to download it", e1 && e1.status === 409 && /pick it again to download it/.test(e1.message));
    const e2 = thr({ engine: "musetalk", name: "talk.mp4", in: 0, out: 5, audio: "nope.wav" });
    check("no dub yet: dub the clip first (404)", e2 && e2.status === 404 && /dub the clip first/.test(e2.message));
    const e3 = thr({ engine: "warp", name: "talk.mp4" });
    check("an unknown engine: the three named", e3 && /latentsync16 \| latentsync15 \| musetalk/.test(e3.message));

    /* ---- the page: orig / applyLips / undoLips */
    const win = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "dub.js"), "utf8"), { window: win, document: {}, localStorage: { getItem: () => null, setItem() {} } });
    const W = win.TlDub, c = { name: "talk.mp4", src: "video", in: 1, out: 7, dur: 8, start: 3, dub: { name: "dub_talk_es.wav", to: "es" } };
    W.applyLips(c, { name: "talk_lips_latentsync.mp4", dur: 6, engine: "latentsync16" });
    check("lips synced: the clip plays the synced file (0..6), the original kept; the dub's source stays the original clip",
      c.name === "talk_lips_latentsync.mp4" && c.in === 0 && c.out === 6 && c.lips.name === "talk.mp4" && c.lips.in === 1 && c.lips.out === 7 && JSON.stringify(W.orig(c)) === '{"name":"talk.mp4","in":1,"out":7}' && c.start === 3);
    W.applyLips(c, { name: "talk_lips_musetalk.mp4", dur: 6, engine: "musetalk" });
    check("synced again with another engine: still back to the true original", c.lips.name === "talk.mp4" && c.lips.engine === "musetalk");
    check("↩ Original picture: the clip as it was", W.undoLips(c) && c.name === "talk.mp4" && c.in === 1 && c.out === 7 && c.dur === 8 && !c.lips && !W.undoLips(c));
    const dj = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "dub.js"), "utf8");
    check("the dialog: 👄 engine choice with ✓ for what is here; the picked one is asked for (Download / Cancel) only when missing",
      /id="tdbLips"/.test(dj) && /it\.present \|\| !NI \? Promise\.resolve\(true\) : NI\.ensure\("lipsync_" \+ eng/.test(dj) && /not here yet - it downloads when you press 👄 Sync the lips/.test(dj));
    const ni = fs.readFileSync(path.join(ROOT, "static", "needinstall.js"), "utf8");
    check("the Download / Cancel box has one part per engine, each downloading only its own item",
      ["latentsync16", "latentsync15", "musetalk"].every((id) => new RegExp(`lipsync_${id}: \\{[^}]*status: "/api/lipsync/status\\?engine=${id}", addon: "lipsync", items: \\["${id}"\\]`).test(ni)));

    /* ---- THE RULE: installs and downloads show the waiting pill */
    const routes = fs.readdirSync(path.join(ROOT, "routes")).filter((f) => f.endsWith(".js")).map((f) => fs.readFileSync(path.join(ROOT, "routes", f), "utf8")).join("\n");
    const posts = [...routes.matchAll(/app\.post\(\s*["'`](\/api\/[^"'`]*(?:install|download)[^"'`]*)["'`]/gi)].map((m) => m[1].replace(/:[a-z_]+/gi, "x"));
    const silent = posts.filter((u) => !B.wordsFor("POST", u, "{}"));
    check(`every install / download route of the app (${posts.length}) shows the pill`, posts.length > 20 && silent.length === 0, silent);
    check("the Add-ons job calls keep the pill up until the job is done (install, reinstall, remove, a zip, bintools, SolidCraft)",
      ["/api/addons/lipsync/install", "/api/addons/x/remove", "/api/addons/x/install-zip", "/api/bintools/rife/install-zip", "/api/solidcraft/install"].every((u) => B.followsJob("POST", u))
      && !B.followsJob("GET", "/api/addons/job") && !B.followsJob("POST", "/api/clips/remove") && B.wordsFor("POST", "/api/addons/lipsync/remove") === "Removing: lipsync");
    const front = [];
    const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (!/vendor|node_modules/.test(p)) walk(p); } else if (/\.js$/.test(f.name)) front.push(p); } };
    walk(path.join(ROOT, "static")); walk(path.join(ROOT, "ext"));
    const hush = front.filter((f) => /fetch\([^)]*(install|download)[^)]*h3quiet\s*:\s*true/i.test(fs.readFileSync(f, "utf8")));
    check("no page code silences the pill on an install / download call (h3quiet)", hush.length === 0, hush);
    const bj = fs.readFileSync(path.join(ROOT, "static", "busy.js"), "utf8");
    check("busy.js: the job followed with its last line, skipped when the page shows its own install pill", /function followJob\(/.test(bj) && /\/api\/addons\/job\?from=/.test(bj) && /the page shows its own install pill/.test(bj));
    check("the route is mounted from routes/index.js", /require\("\.\/lipSync"\)\.mount\(app\)/.test(fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8")));
  } catch (e) { F++; console.log("FAIL: threw", e.stack); }
  try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* fine */ }
  console.log(`\nRESULT: ${P} passed, ${F} failed`);
  process.exit(F ? 1 : 0);
})();
