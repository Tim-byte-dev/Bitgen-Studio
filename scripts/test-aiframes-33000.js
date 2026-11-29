#!/usr/bin/env node
// bitGen Studio 3.30.0 - EDITOR-GAP Round 1 item 7: AI FRAME INTERPOLATION as a clip's Speed ▸ Frames choice (RIFE) and
// 🔏 C2PA CONTENT CREDENTIALS on export. Tim: "go for next".
//   lib/binTools.js (the installer: which files of a release are kept, .zip and .tar.gz, the download path, status / remove);
//   static/clipfx.js keeps blend "ai"; lib/clipFx.rifeKeys; scripts/rife_frames.py with a STAND-IN rife (a script with the
//   same command line - the real rife-ncnn-vulkan is not run here) through scripts/clipfx_render.py with real ffmpeg: the
//   slowed frames are the in-between ones, the cache, the CPU retry, the fall-backs to optical flow;
//   lib/c2pa.js (settings, AI-made from the clips, the manifest, the signer) and scripts/c2pa_sign.py through
//   scripts/deliver.py finish() with a STAND-IN c2patool (the real one is not run here).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { execFileSync, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const B = require(path.join(ROOT, "lib", "binTools.js"));
const FX = require(path.join(ROOT, "static", "clipfx.js"));
const C = require(path.join(ROOT, "lib", "c2pa.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "aif330_"));
const py = (code, env) => execFileSync("python3", ["-c", "import sys,json; sys.path.insert(0, " + JSON.stringify(path.join(ROOT, "scripts")) + ")\n" + code], { encoding: "utf8", env: Object.assign({}, process.env, env || {}) });
const ff = (args) => execFileSync("ffmpeg", ["-y", "-v", "error"].concat(args));
const zipOf = (out, files) => execFileSync("python3", ["-c", "import sys,zipfile,json\nz=zipfile.ZipFile(sys.argv[1],'w')\nfor n,d in json.loads(sys.argv[2]).items(): z.writestr(n,d)\nz.close()", out, JSON.stringify(files)]);
const tgzOf = (out, files) => execFileSync("python3", ["-c", "import sys,tarfile,json,io\nt=tarfile.open(sys.argv[1],'w:gz')\nfor n,d in json.loads(sys.argv[2]).items():\n b=d.encode(); i=tarfile.TarInfo(n); i.size=len(b); t.addfile(i,io.BytesIO(b))\nt.close()", out, JSON.stringify(files)]);
const framesOf = (f) => +execFileSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", f], { encoding: "utf8" }).trim();
const yavg = (f) => execFileSync("ffmpeg", ["-v", "error", "-i", f, "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-", "-f", "null", "-"], { encoding: "utf8" })
  .split("\n").filter((l) => /YAVG=/.test(l)).map((l) => +l.split("=")[1]);

try {
  /* ---- lib/binTools.js: what is downloaded and kept */
  check("the releases are pinned: RIFE 20221029 (nihui), C2PA Tool v0.26.72 (contentauth) - a download per system",
    B.assetFor("rife", "win32").url === "https://github.com/nihui/rife-ncnn-vulkan/releases/download/20221029/rife-ncnn-vulkan-20221029-windows.zip"
    && /ubuntu\.zip$/.test(B.assetFor("rife", "linux").url) && /macos\.zip$/.test(B.assetFor("rife", "darwin").url)
    && B.assetFor("c2pa", "win32").url === "https://github.com/contentauth/c2pa-rs/releases/download/c2patool-v0.26.72/c2patool-v0.26.72-x86_64-pc-windows-msvc.zip"
    && /x86_64-unknown-linux-gnu\.tar\.gz$/.test(B.assetFor("c2pa", "linux").url) && B.platformOf("freebsd") === "linux");
  check("RIFE: only the program, its OpenMP runtime, the licence and the rife-v4.6 model are kept (the top folder taken off)",
    B.keepOf("rife", "rife-ncnn-vulkan-20221029-windows/rife-ncnn-vulkan.exe", "win32") === "rife-ncnn-vulkan.exe"
    && B.keepOf("rife", "rife-ncnn-vulkan-20221029-windows/vcomp140.dll", "win32") === "vcomp140.dll"
    && B.keepOf("rife", "x/rife-v4.6/flownet.bin", "win32") === "rife-v4.6/flownet.bin" && B.keepOf("rife", "x/rife-v4/flownet.bin", "win32") === null
    && B.keepOf("rife", "x/rife-anime/flownet.param", "linux") === null && B.keepOf("rife", "x/rife-ncnn-vulkan.exe", "linux") === null
    && B.keepOf("rife", "x/rife-ncnn-vulkan", "linux") === "rife-ncnn-vulkan" && B.keepOf("rife", "x/../evil.exe", "win32") === null && B.keepOf("rife", "toplevel.exe", "win32") === null);
  check("C2PA Tool: the program, its README and the test signing certificate + key (nothing else of sample/)",
    B.keepOf("c2pa", "c2patool/c2patool.exe", "win32") === "c2patool.exe" && B.keepOf("c2pa", "c2patool/sample/es256_certs.pem") === "sample/es256_certs.pem"
    && B.keepOf("c2pa", "c2patool/sample/es256_private.key") === "sample/es256_private.key" && B.keepOf("c2pa", "c2patool/sample/test.json") === null
    && B.keepOf("c2pa", "c2patool/CHANGELOG.md") === null);
  const tgz = path.join(T, "c.tar.gz");
  tgzOf(tgz, { "c2patool/c2patool": "#!/bin/sh\n", "c2patool/README.md": "r", "c2patool/sample/es256_certs.pem": "CERT", "c2patool/sample/es256_private.key": "KEY", "c2patool/sample/ps256.pem": "x", ["c2patool/" + "d".repeat(120) + ".txt"]: "long" });
  const ents = B.untar(fs.readFileSync(tgz));
  check("untar reads a .tar.gz (and a GNU / pax long name)", ents.length === 6 && ents.find((e) => e.name === "c2patool/sample/es256_certs.pem").data.toString() === "CERT"
    && ents.some((e) => e.name === "c2patool/" + "d".repeat(120) + ".txt"), ents.map((e) => e.name));
  B.setBase(T);
  const r1 = B.unpack("c2pa", fs.readFileSync(tgz), "c.tar.gz");
  const cdir = B.dir("c2pa");
  check("unpack a .tar.gz: 4 files kept, the program made runnable, version.json written; status installed",
    r1.ok && r1.files === 4 && fs.existsSync(path.join(cdir, "sample", "es256_certs.pem")) && !fs.existsSync(path.join(cdir, "sample", "ps256.pem"))
    && (process.platform === "win32" || (fs.statSync(path.join(cdir, "c2patool")).mode & 0o111)) && B.status("c2pa").installed && B.status("c2pa").version === "0.26.72", { r1, st: B.status("c2pa") });
  const zbad = path.join(T, "bad.zip"); zipOf(zbad, { "rife-ncnn-vulkan-20221029-windows/rife-ncnn-vulkan.exe": "x" });
  const r2 = B.unpack("rife", fs.readFileSync(zbad), "bad.zip");
  check("a release for another system: said in words (no program for this computer), nothing left behind",
    !r2.ok && /no rife-ncnn-vulkan for this computer/.test(r2.error) && !fs.existsSync(B.dir("rife")) && !fs.existsSync(B.dir("rife") + ".new"), r2);
  const zr = path.join(T, "rife.zip");
  zipOf(zr, { "rife-ncnn-vulkan-20221029-ubuntu/rife-ncnn-vulkan": "#!/bin/sh\n", "rife-ncnn-vulkan-20221029-ubuntu/LICENSE": "MIT", "rife-ncnn-vulkan-20221029-ubuntu/rife-v4.6/flownet.bin": "B", "rife-ncnn-vulkan-20221029-ubuntu/rife-v4.6/flownet.param": "P", "rife-ncnn-vulkan-20221029-ubuntu/rife-v2.3/flownet.bin": "old" });
  const lines = [];
  (async () => {
    let dlUrl = null;
    const r3 = await B.install("rife", (l) => lines.push(l), {}, { download: async (url, to) => { dlUrl = url; fs.copyFileSync(zr, to); return { ok: true }; } });
    const kept = fs.existsSync(path.join(B.dir("rife"), "rife-v4.6", "flownet.param")) && !fs.existsSync(path.join(B.dir("rife"), "rife-v2.3"));
    check("install: downloads this system's release, keeps rife-v4.6 only, says it in the log",
      r3.ok && dlUrl === B.assetFor("rife").url && kept && lines.some((l) => /installed/.test(l)) && (process.platform === "win32" || !!B.exe("rife")), { r3, dlUrl, lines });
    const r4 = await B.install("rife", () => {}, {}, { download: async () => ({ ok: false, error: "offline" }) });
    check("a failed download says where to get the file by hand - the installed one is kept", !r4.ok && /offline/.test(r4.error) && /github\.com\/nihui\/rife-ncnn-vulkan\/releases/.test(r4.error) && fs.existsSync(B.dir("rife")), r4);
    const r5 = await B.install("c2pa", () => {}, { zip: tgz });
    check("install from a file you downloaded (offline)", r5.ok && B.status("c2pa").installed, r5);
    check("remove: the folder goes", B.remove("rife").ok && !fs.existsSync(B.dir("rife")) && !B.status("rife").installed && B.status("rife").note === "not installed");
    let threw = null; try { B.status("nope"); } catch (e) { threw = e; }
    check("an unknown tool: 404 in words", threw && threw.status === 404 && /no tool called nope/.test(threw.message));
    await B.install("rife", () => {}, { zip: zr });
    rest();
  })().catch((e) => { F++; console.log("FAIL: async", e.stack); done(); });
} catch (e) { F++; console.log("FAIL: threw", e.stack); done(); }

function rest() {
  try {
    /* ---- the add-on list, the Download / Cancel box */
    const A = require(path.join(ROOT, "lib", "addons.js"));
    const ar = A.LIST.find((a) => a.id === "rife"), ac = A.LIST.find((a) => a.id === "c2pa");
    check("Settings ▸ Add-ons lists RIFE and C2PA Tool, each with 📦 install from a file (/api/bintools/<id>/install-zip) and its licence",
      ar && ac && ar.zip.url === "/api/bintools/rife/install-zip" && ac.zip.url === "/api/bintools/c2pa/install-zip" && /MIT/.test(ar.needs) && /Apache-2\.0/.test(ac.needs) && /TEST certificate/.test(ac.needs)
      && typeof ar.install({}) === "function" && /MB/.test(ar.size));
    const ni = fs.readFileSync(path.join(ROOT, "static", "needinstall.js"), "utf8");
    check("the Download / Cancel box knows both (status /api/bintools/<id>, the add-on's install)", /rife: \{ name: "RIFE[^}]+status: "\/api\/bintools\/rife", addon: "rife"/.test(ni) && /c2pa: \{ name: "C2PA Tool[^}]+status: "\/api\/bintools\/c2pa", addon: "c2pa"/.test(ni));
    const rt = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("routes/binTools.js is mounted from routes/index.js (not server.js)", /require\("\.\/binTools"\)\.mount\(app\)/.test(rt) && !/binTools|c2pa/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")));

    /* ---- the setting and the job's keys */
    check("clipfx keeps Frames = ai (and still drops an unknown one)", FX.normalize({ speed: 0.5, blend: "ai" }).blend === "ai" && FX.normalize({ speed: 0.5, blend: "magic" }).blend === undefined);
    const CF = require(path.join(ROOT, "lib", "clipFx.js"));
    const k1 = CF.rifeKeys({ blend: "ai" });
    check("rifeKeys: the program + its rife-v4.6 model when RIFE is installed", process.platform === "win32" || (k1.rife && k1.rife.exe === B.exe("rife") && k1.rife.model === path.join(B.dir("rife"), "rife-v4.6") && !k1.rife_missing), k1);
    check("rifeKeys: nothing for the other Frames choices", JSON.stringify(CF.rifeKeys({ blend: "flow" })) === '{"blend":"flow"}');
    B.remove("rife");
    check("rifeKeys: rife_missing when it is not installed (the compile uses optical flow and says so)", CF.rifeKeys({ blend: "ai" }).rife_missing === true);

    /* ---- scripts/rife_frames.py */
    const fac = JSON.parse(py("import rife_frames as R\nprint(json.dumps([R.factor({'segments':[{'s':x}]}) for x in (1, 0.5, 0.4, 0.25, 0.1, 2)] + [R.factor({'segments':[{'s':1},{'s':0.3},{'s':0}]}), R.factor({'segments':[{'s':-0.5}]}), R.factor({})]))"));
    check("the factor: the slowest speed rounded up (50 % x2, 40 % x3, 25 % x4, 10 % x8 - the most), a freeze ignored, backwards counts",
      JSON.stringify(fac) === "[1,2,3,4,8,1,4,2,1]", fac);
    const src = path.join(T, "src.mp4");
    // black frames 2 s at 10 fps with a tone; the stand-in RIFE makes each NEW frame white, so white frames = in-betweens
    ff(["-f", "lavfi", "-i", "color=c=black:s=160x90:r=10:d=2", "-f", "lavfi", "-i", "sine=f=440:d=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src]);
    const white = path.join(T, "white.png"); ff(["-f", "lavfi", "-i", "color=c=white:s=160x90", "-frames:v", "1", white]);
    const stand = path.join(T, "fake-rife", "rife-ncnn-vulkan"); fs.mkdirSync(path.join(path.dirname(stand), "rife-v4.6"), { recursive: true });
    fs.writeFileSync(stand, "#!/usr/bin/env python3\n"
      + "import sys, os, shutil, json\n"
      + "a = sys.argv[1:]; g = lambda k: a[a.index(k) + 1] if k in a else None\n"
      + "open(os.environ['FAKE_RIFE_LOG'], 'a').write(json.dumps(a) + '\\n')\n"
      + "if os.environ.get('FAKE_RIFE_GPU_FAILS') and g('-g') != '-1': sys.exit(3)\n"
      + "src = sorted(f for f in os.listdir(g('-i')) if f.endswith('.png')); n = int(g('-n')); k = n // len(src)\n"
      + "for i in range(n):\n"
      + "    shutil.copyfile(os.path.join(g('-i'), src[i // k]) if i % k == 0 else os.environ['FAKE_RIFE_WHITE'], os.path.join(g('-o'), '%08d.png' % (i + 1)))\n");
    fs.chmodSync(stand, 0o755);
    const rlog = path.join(T, "rife.log"), cache = path.join(T, "cache");
    const env = { FAKE_RIFE_LOG: rlog, FAKE_RIFE_WHITE: white };
    const render = (fx, wd, extra) => JSON.parse(py("import clipfx_render as R\nmsgs=[]\nimport subprocess\nrun=lambda a, echo_cmd=False: subprocess.run(a).returncode\n"
      + "c=json.loads(" + JSON.stringify(JSON.stringify({ path: src, in: 0.5, out: 1.5, dur: 2, fx })) + ")\n"
      + "o=R.render(c, " + JSON.stringify(wd) + ", 1, msgs.append, run)\nprint(json.dumps({'o':o,'msgs':msgs}))", Object.assign({}, env, extra || {})));
    const wd1 = fs.mkdtempSync(path.join(T, "wd_"));
    const fxAi = { segments: [{ q0: 0, q1: 1, s: 0.25 }], blend: "ai", tl_len: 4, rife: { exe: stand, model: path.join(path.dirname(stand), "rife-v4.6"), cache } };
    const r = render(fxAi, wd1);
    const ys = yavg(r.o.path), wh = ys.filter((y) => y > 200).length;
    check("a 25 % clip with Frames = AI: RIFE asked for 4x the frames of the played second (10 -> 40), one call, with the rife-v4.6 model",
      fs.readFileSync(rlog, "utf8").trim().split("\n").length === 1 && /"-n", "40"/.test(fs.readFileSync(rlog, "utf8")) && /rife-v4\.6/.test(fs.readFileSync(rlog, "utf8")), fs.readFileSync(rlog, "utf8"));
    check("the slowed clip is 4 s at the clip's own 10 fps, and 3 of every 4 frames are RIFE's in-betweens (no frame repeated)",
      Math.abs(r.o.out - 4) < 0.01 && Math.abs(framesOf(r.o.path) - 40) <= 1 && wh >= 28 && wh <= 31 && ys.length - wh >= 9, { out: r.o.out, n: framesOf(r.o.path), wh, all: ys.length });
    check("the log: AI frames (RIFE x4), the clip's own name", r.msgs.some((m) => /src\.mp4: .*AI frames \(RIFE x4\)/.test(m)) && r.o.fx_src === "src.mp4", r.msgs);
    const cached = fs.readdirSync(cache).filter((f) => /^rife_[0-9a-f]{16}\.mkv$/.test(f));
    check("the dense stretch is kept in the project's cache (with its sound); the work folders are cleaned up",
      cached.length === 1 && /audio/.test(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", path.join(cache, cached[0])], { encoding: "utf8" }))
      && !fs.readdirSync(wd1).some((f) => /_in$|_out$/.test(f)), { cached, wd: fs.readdirSync(wd1) });
    const has = (f, t) => spawnSync("ffmpeg", ["-v", "info", "-ss", String(t), "-t", "0.3", "-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" }).stderr;
    const mv = (t) => { const mm = /mean_volume: (-?[\d.]+) dB/.exec(has(r.o.path, t)); return mm ? +mm[1] : -99; };
    check("the sound comes with it, slowed to the 4 s (a tone at the start and at the end)", mv(0.2) > -30 && mv(3.5) > -30, [mv(0.2), mv(3.5)]);
    const r2 = render(fxAi, fs.mkdtempSync(path.join(T, "wd_")));
    check("compiled again: from the cache - RIFE is not run a second time", fs.readFileSync(rlog, "utf8").trim().split("\n").length === 1 && r2.msgs.some((m) => /from the cache/.test(m)), r2.msgs);
    fs.rmSync(cache, { recursive: true, force: true }); fs.writeFileSync(rlog, "");
    const r3 = render(fxAi, fs.mkdtempSync(path.join(T, "wd_")), { FAKE_RIFE_GPU_FAILS: "1" });
    const calls = fs.readFileSync(rlog, "utf8").trim().split("\n");
    check("RIFE failing on the graphics card: once more on the CPU (-g -1), said", calls.length === 2 && /"-g", "-1"/.test(calls[1]) && r3.msgs.some((m) => /on the CPU/.test(m)) && Math.abs(r3.o.out - 4) < 0.01, { calls, msgs: r3.msgs });
    const rm = render(Object.assign({}, fxAi, { rife: undefined, rife_missing: true }), fs.mkdtempSync(path.join(T, "wd_")));
    check("RIFE not installed: optical flow instead, said (Settings ▸ Add-ons ▸ RIFE), the clip still slowed", rm.msgs.some((m) => /AI frames: RIFE is not installed - optical flow instead/.test(m)) && Math.abs(rm.o.out - 4) < 0.01, rm.msgs);
    const g = JSON.parse(py("import clipfx_render as R\ninfo={'fps':10,'video':True,'audio':False,'alpha':False,'w':160,'h':90}\nfx={'segments':[{'q0':0,'q1':1,'s':0.25}],'blend':'flow'}\nprint(json.dumps(R.graph(fx, info, 1.0)[0]))"));
    check("... optical flow is minterpolate (as before)", /minterpolate=fps=10/.test(g));
    const sp = JSON.parse(py("import rife_frames as R\nprint(json.dumps([R.prepass({'blend':'ai','segments':[{'s':0.5}],'rife':{'exe':'x','model':'y'}}, {'video':True,'alpha':True}, 'a', 0, 1, '.', 1, print, None), R.prepass({'blend':'ai','segments':[{'s':1}]}, {'video':True}, 'a', 0, 1, '.', 1, print, None), R.prepass({'blend':'flow','segments':[{'s':0.5}]}, {'video':True}, 'a', 0, 1, '.', 1, print, None)]))"));
    check("a see-through clip: optical flow (RIFE has no alpha); not slowed or another Frames choice: RIFE not used", /see-through/.test(sp[0].fallback) && sp[1] === null && sp[2] === null, sp);
    const ky = JSON.parse(py("import rife_frames as R\nprint(json.dumps([R.key(" + JSON.stringify(src) + ",0.5,1,4), R.key(" + JSON.stringify(src) + ",0.5,1,4), R.key(" + JSON.stringify(src) + ",0.6,1,4), R.key(" + JSON.stringify(src) + ",0.5,1,8)]))"));
    check("the cache key: the same stretch = the same key; another in point or factor = another", ky[0] === ky[1] && ky[0] !== ky[2] && ky[0] !== ky[3]);

    /* ---- lib/c2pa.js */
    check("settings: off = null; a bad AI choice -> auto; a bad algorithm -> es256", C.normalize(null) === null && C.normalize({ on: false }) === null
      && C.normalize({ on: true, ai: "maybe", alg: "rot13" }).ai === "auto" && C.normalize({ on: true, alg: "rot13" }).alg === "es256" && C.normalize({ on: true, alg: "ps256" }).alg === "ps256");
    let e1 = null; try { C.normalize({ on: true, cert: path.join(T, "nope.pem"), key: path.join(T, "nope.key") }); } catch (e) { e1 = e; }
    let e2 = null; try { C.normalize({ on: true, cert: white }); } catch (e) { e2 = e; }
    check("your own signer: both files must be there (400 in words)", e1 && e1.status === 400 && /certificate .*nope\.pem is not there/.test(e1.message) && e2 && /needs both/.test(e2.message));
    const tl = (srcs, layer) => ({ video: srcs.map((s, i) => ({ name: "c" + i + ".mp4", src: s })), video_layers: layer ? [{ clips: [{ name: "l.mp4", src: layer }] }] : [] });
    check("AI-made from the clips: the app's renders (the Gallery) vs your own imported video, the video layers counted too",
      C.aiOf(tl(["output", "output"])).level === "all" && C.aiOf(tl(["video", "output"])).level === "some" && C.aiOf(tl(["video"])).level === "none"
      && C.aiOf(tl(["video"], "output")).level === "some" && C.aiOf(tl(["video"], "output")).total === 2 && C.aiOf({}).level === "none");
    const m = C.manifest({ version: "3.30.0", level: "some", when: "2026-11-29T00:00:00.000Z" });
    check("the manifest: created by bitGen Studio 3.30.0, when, AI composite (IPTC compositeWithTrainedAlgorithmicMedia)",
      m.claim_generator_info[0].name === "bitGen Studio" && m.claim_generator_info[0].version === "3.30.0" && m.assertions[0].label === "c2pa.actions"
      && m.assertions[0].data.actions[0].action === "c2pa.created" && m.assertions[0].data.actions[0].digitalSourceType === "http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia"
      && m.assertions[0].data.actions[0].when === "2026-11-29T00:00:00.000Z" && /trainedAlgorithmicMedia$/.test(C.manifest({ level: "all" }).assertions[0].data.actions[0].digitalSourceType)
      && C.manifest({ level: "none" }).assertions[0].data.actions[0].digitalSourceType === undefined, m);
    const fakeDir = path.join(T, "c2pa"); fs.mkdirSync(path.join(fakeDir, "sample"), { recursive: true });
    fs.writeFileSync(path.join(fakeDir, "sample", "es256_certs.pem"), "CERT"); fs.writeFileSync(path.join(fakeDir, "sample", "es256_private.key"), "KEY");
    const j1 = C.forJob({ on: true }, tl(["output", "video"]), { exe: "/x/c2patool", dir: fakeDir, version: "3.30.0" });
    check("forJob: the test certificate when you have none (test: true), es256, AI level from the clips",
      j1.tool === "/x/c2patool" && j1.test === true && j1.alg === "es256" && j1.sign_cert === path.join(fakeDir, "sample", "es256_certs.pem") && j1.level === "some" && j1.ai_clips === 1 && j1.clips === 2, j1);
    const own = path.join(T, "me.pem"), ownk = path.join(T, "me.key"); fs.writeFileSync(own, "C"); fs.writeFileSync(ownk, "K");
    const j2 = C.forJob({ on: true, ai: "no", cert: own, key: ownk, alg: "ps256" }, tl(["output"]), { exe: "/x/c2patool", dir: fakeDir, version: "3" });
    const j3 = C.forJob({ on: true, ai: "yes" }, tl(["video"]), { exe: "/x/c2patool", dir: fakeDir });
    check("your own signer and algorithm; AI-made no / yes override the clips", j2.test === false && j2.sign_cert === own && j2.private_key === ownk && j2.alg === "ps256" && j2.level === "none" && j3.level === "some");
    check("C2PA Tool not installed: {missing} (the log says nothing was signed); off: null",
      C.forJob({ on: true }, tl(["video"]), { exe: null }).missing === true && C.forJob({ on: false }, tl(["video"]), { exe: "/x" }) === null);

    /* ---- scripts/c2pa_sign.py through deliver.finish, with a stand-in c2patool */
    const fake = path.join(T, "fake-c2pa", "c2patool"); fs.mkdirSync(path.dirname(fake), { recursive: true });
    fs.writeFileSync(fake, "#!/usr/bin/env python3\n"
      + "import sys, json, os\n"
      + "a = sys.argv[1:]; g = lambda k: a[a.index(k) + 1]\n"
      + "open(os.environ['FAKE_C2PA_LOG'], 'a').write(json.dumps(a) + '\\n')\n"
      + "if 'bad' in a[0]: sys.stderr.write('Error: unsupported file\\n'); sys.exit(1)\n"
      + "if os.path.exists(g('-o')) and '-f' not in a: sys.exit(4)\n"
      + "m = json.load(open(g('-m')))\n"
      + "open(g('-o'), 'wb').write(open(a[0], 'rb').read() + b'C2PA' + json.dumps(m).encode())\n"
      + "print(json.dumps({'manifests': {}}))\n");
    fs.chmodSync(fake, 0o755);
    const mov = path.join(T, "out", "proj.mp4"); fs.mkdirSync(path.dirname(mov), { recursive: true });
    ff(["-f", "lavfi", "-i", "color=c=gray:s=160x90:r=10:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", mov]);
    const before = fs.statSync(mov).size;
    const clog = path.join(T, "c2pa.log");
    const cfg = Object.assign({}, j1, { tool: fake });
    const out = JSON.parse(py("import deliver\nmsgs=[]\nimport subprocess\nrun=lambda a, echo_cmd=False: subprocess.run(a).returncode\n"
      + "made=deliver.finish(" + JSON.stringify(mov) + ", {'c2pa': json.loads(" + JSON.stringify(JSON.stringify(cfg)) + ")}, msgs.append, run)\nprint(json.dumps({'made':made,'msgs':msgs}))", { FAKE_C2PA_LOG: clog }));
    const buf = fs.readFileSync(mov), at = buf.lastIndexOf("C2PA"), man = at > 0 ? JSON.parse(buf.slice(at + 4).toString()) : null;
    check("no formats in the queue: the master is still signed (c2patool <file> -m <manifest> -o <copy> -f, the copy replaces it)",
      man && fs.statSync(mov).size > before && JSON.parse(fs.readFileSync(clog, "utf8").trim()).slice(1, 3)[0] === "-m" && /"-f"\]$/.test(fs.readFileSync(clog, "utf8").trim()), out);
    check("... its manifest: the file's title, the signer (es256, the test certificate + key), no timestamp server (offline)",
      man && man.title === "proj.mp4" && man.alg === "es256" && man.sign_cert === j1.sign_cert && man.private_key === j1.private_key && !("ta_url" in man) && man.assertions[0].data.actions[0].action === "c2pa.created", man);
    check("... the log: partly made by AI, the TEST certificate said (viewers show it as untrusted), proj.mp4 signed",
      out.msgs.some((x) => /partly made by AI; signed with C2PA's TEST certificate/.test(x)) && out.msgs.some((x) => /proj\.mp4 signed/.test(x)) && !fs.readdirSync(path.dirname(mov)).some((f) => /\.c2pa\./.test(f)), out.msgs);
    const files = ["a.webm", "b.mov", "bad.mp4", "c.wav", "d.mkv"].map((n) => { const f = path.join(T, "out", n); fs.writeFileSync(f, "data-" + n); return f; });
    const sg = JSON.parse(py("import c2pa_sign as S\nmsgs=[]\nr=S.sign(" + JSON.stringify(files.concat([files[1], path.join(T, "out", "gone.mp4")])) + ", json.loads(" + JSON.stringify(JSON.stringify(cfg)) + "), msgs.append)\nprint(json.dumps({'r':r,'msgs':msgs}))", { FAKE_C2PA_LOG: clog }));
    check("signed: MOV and WAV; WebM / MKV left as they are (not a C2PA format); a failure said with C2PA Tool's words; a file twice or gone skipped",
      JSON.stringify(sg.r.signed) === '["b.mov","c.wav"]' && JSON.stringify(sg.r.skipped) === '["a.webm","d.mkv"]' && JSON.stringify(sg.r.failed) === '["bad.mp4"]'
      && sg.msgs.some((x) => /bad\.mp4: signing failed - Error: unsupported file/.test(x)) && fs.readFileSync(files[0], "utf8") === "data-a.webm" && fs.readFileSync(files[3]).includes("C2PA")
      && fs.readFileSync(files[2], "utf8") === "data-bad.mp4", sg);
    const miss = JSON.parse(py("import c2pa_sign as S\nmsgs=[]\nr=S.sign(['x.mp4'], {'missing': True}, msgs.append)\nprint(json.dumps({'r':r,'msgs':msgs}))"));
    check("C2PA Tool missing at the compile: said, nothing signed, the export not failed", miss.r.signed.length === 0 && /not installed - nothing was signed/.test(miss.msgs[0]), miss);
    const plain = JSON.parse(py("import deliver\nmsgs=[]\nprint(json.dumps(deliver.finish(" + JSON.stringify(mov) + ", {}, msgs.append, None)))"));
    check("without 🔏 the export is as before (nothing signed, no deliverables)", Array.isArray(plain) && plain.length === 0);

    /* ---- the page */
    const dv = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "deliver.js"), "utf8"), td = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "timelinedock.js"), "utf8");
    check("📤 Export ▸ 🔏 Content Credentials: the switch asks for C2PA Tool (Download / Cancel); your signer stays on this computer",
      /H3NeedInstall\.ensure\("c2pa"/.test(dv) && /localStorage\.setItem\(SIGNER_KEY/.test(dv) && /c2pa: c2pa \}/.test(dv) && /c2pa: o\.nest \|\| o\.preview/.test(td));
    const cx = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "clipfx.js"), "utf8");
    check("Speed ▸ Frames: AI (RIFE), and picking it asks for RIFE", /\["ai", "AI \(RIFE\)"\]/.test(cx) && /H3NeedInstall\.ensure\("rife"/.test(cx));
    check("a nested timeline's fingerprint ignores 🔏", /"deliverHw", "c2pa"/.test(fs.readFileSync(path.join(ROOT, "lib", "nest.js"), "utf8")));
  } catch (e) { F++; console.log("FAIL: threw", e.stack); }
  done();
}
function done() {
  try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* fine */ }
  console.log(`\nRESULT: ${P} passed, ${F} failed`);
  process.exit(F ? 1 : 0);
}
