#!/usr/bin/env node
// bitGen Studio 3.37.0 - EDITOR-GAP Round 2 item 5: 🎯 AI FOCUS and 🙂 FACE RETOUCH on a clip. The settings (static/clipfx.js
// normFocus / normRetouch), the page's pure parts (ext/timelinedock/tlfocus.js), the add-on (lib/lookAddon.js - pip and the
// model downloads stood in for), the look job (lib/lookFx.js - the Python program stood in for by a process that writes the
// file), the compile's hand-off (lib/clipFx.js forJob -> look_file) and the wiring. scripts/look_fx.py itself: test-lookfx.py
// (real onnxruntime / OpenCV); the page and a real compile: test-look-ui.js.
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { EventEmitter } = require("events");
const ROOT = path.join(__dirname, "..");
const FX = require(path.join(ROOT, "static", "clipfx.js"));
const TL = require(path.join(ROOT, "ext", "timelinedock", "tlfocus.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "look337_"));

(async () => {
  /* ---- the settings */
  const n = FX.normalize({ vfx: { focus: { x: 2, y: -1, amount: 150, keys: [{ t: 3, x: 0.9 }, { t: -1 }, { t: 1, y: 0.2 }] }, retouch: { smooth: 40, warm: 99 } } });
  check("focus: x / y kept in the picture, blur to 100, keys sorted (a negative time dropped), each with the point it is missing",
    n.vfx.focus.x === 1 && n.vfx.focus.y === 0 && n.vfx.focus.amount === 100 && n.vfx.focus.zone === 20 && n.vfx.focus.keys.map((k) => k.t).join() === "1,3" && n.vfx.focus.keys[0].x === 1 && n.vfx.focus.keys[1].y === 0, n);
  check("retouch: warm kept to ±50; a look that does nothing is no look at all", n.vfx.retouch.warm === 50 && FX.normFocus({ amount: 0 }) === null && FX.normRetouch({ smooth: 0, bright: 0, warm: 0 }) === null);
  /* ---- the page's pure parts */
  const p1 = TL.pickPoint({ cx: 960, cy: 540, w: 1920, h: 1080, rot: 0 }, { x: 480, y: 270 });
  const p2 = TL.pickPoint({ cx: 500, cy: 500, w: 200, h: 100, rot: 90 }, { x: 500, y: 590 });
  check("⌖ pickPoint: a click -> the clip's own picture (0..1) - rotated too; outside = null", p1.x === 0.25 && p1.y === 0.25 && p2 && p2.x === 0.95 && Math.abs(p2.y - 0.5) < 1e-9 && TL.pickPoint({ cx: 0, cy: 0, w: 10, h: 10 }, { x: 50, y: 0 }) === null, [p1, p2]);
  const f = { keys: [{ t: 1, x: 0.1, y: 0.1 }] };
  TL.addKey(f, 3, 0.9, 0.5); TL.addKey(f, 1.02, 0.4, 0.4);
  check("◆ addKey: sorted, a key at (nearly) the same moment replaced", f.keys.length === 2 && f.keys[0].x === 0.4 && f.keys[1].t === 3, f.keys);
  /* ---- the add-on */
  process.env.BITGEN_ADDON_BASE = T;
  const A = require(path.join(ROOT, "lib", "lookAddon.js"));
  check("add-on: nothing here - not installed, both parts offered (sizes said)", !A.status().installed && A.status().items.map((i) => i.id).join() === "depth,face" && /99 MB/.test(A.status().items[0].size));
  const calls = [];
  const deps = { base: T, machine: { python: "python3", gpu: {}, env: {} },
    venvFor: async (ctx, o) => { fs.mkdirSync(path.dirname(A.paths(T).python), { recursive: true }); fs.writeFileSync(A.paths(T).python, "py"); calls.push("venv " + o.range); return { python: A.paths(T).python }; },
    run: async (py, args) => { calls.push("pip " + args.slice(2, 6).join(" ")); return 0; },
    hfGet: async (ctx, py, code) => { const m = /hf_hub_download\("([^"]+)", "([^"]+)", local_dir="([^"]+)"/.exec(code); const p = path.join(m[3], m[2]); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, "onnx"); calls.push("get " + m[1] + "/" + m[2]); return {}; } };
  const i1 = await A.install(() => {}, ["face"], deps);
  check("install ['face']: the venv, the packages once, ONLY YuNet downloaded - the depth model not", i1.ok && A.present("face", T) && !A.present("depth", T)
    && calls.filter((c) => /^get /.test(c)).join() === "get opencv/face_detection_yunet/face_detection_yunet_2023mar.onnx" && calls.some((c) => /onnxruntime/.test(c)), calls);
  calls.length = 0;
  const i2 = await A.install(() => {}, ["depth", "face"], deps);
  check("install ['depth', 'face'] later: the packages not again, only the depth model (onnx/model.onnx from onnx-community, Small)",
    i2.ok && A.present("depth", T) && !calls.some((c) => /^pip/.test(c)) && calls.join() === "venv 3.10 - 3.13,get onnx-community/depth-anything-v2-small/onnx/model.onnx", calls);
  /* ---- the look job */
  const core = require(path.join(ROOT, "lib", "core.js"));
  const L = require(path.join(ROOT, "lib", "lookFx.js"));
  const CF = require(path.join(ROOT, "lib", "clipFx.js"));
  const name = "zz_look_" + process.pid + ".mp4";
  const vdir = core.pDir("video"); fs.mkdirSync(vdir, { recursive: true });
  const asset = path.join(vdir, name); fs.writeFileSync(asset, "a video");
  const vfx = { focus: { x: 0.3, y: 0.4, amount: 70 }, retouch: { smooth: 60 } };
  const s = L.settings(vfx);
  check("settings: both looks normalized; none = null", s.focus.amount === 70 && s.retouch.smooth === 60 && L.settings({ blur: 3 }) === null);
  check("keyOf: a cache name per file and settings", L.keyOf(asset, s) !== L.keyOf(asset, L.settings({ focus: { x: 0.31, amount: 70 } })) && /^zz_look_\d+_[0-9a-f]{16}\.mp4$/.test(L.keyOf(asset, s)));
  const none = { present: () => false, paths: () => A.paths(T) };
  const m1 = L.want({ name, focus: vfx.focus, retouch: vfx.retouch }, { addon: none });
  check("not installed: state missing, need = the parts it asks for (depth + face) - nothing started", m1.state === "missing" && m1.need.addon === "look" && m1.need.items.join() === "depth,face", m1);
  check("...only focus asked: only depth needed", L.want({ name, focus: vfx.focus }, { addon: none }).need.items.join() === "depth");
  let seen = null;
  const fake = (py, args) => {
    seen = { py, args };
    const ch = new EventEmitter(); ch.stdout = new EventEmitter(); ch.stderr = new EventEmitter();
    setTimeout(() => { ch.stdout.emit("data", Buffer.from("PROG 5 10\n")); }, 5);
    setTimeout(() => { fs.writeFileSync(args[2], "the look"); ch.stdout.emit("data", Buffer.from("PROG 10 10\nDONE {}\n")); ch.emit("close", 0); }, 30);
    return ch;
  };
  const have = { present: () => true, paths: () => A.paths(T) };
  const w1 = L.want({ name, focus: vfx.focus, retouch: vfx.retouch }, { addon: have, spawn: fake, python: "the-venv-python" });
  await new Promise((r) => setTimeout(r, 15));
  const w2 = L.want({ name, focus: vfx.focus, retouch: vfx.retouch }, { addon: have });
  await new Promise((r) => setTimeout(r, 60));
  const w3 = L.want({ name, focus: vfx.focus, retouch: vfx.retouch }, { addon: have });
  check("want: queued, then working with its progress (PROG lines), then ready - the add-on's Python ran look_fx.py <src> <tmp> <opts>",
    w1.state === "queued" && w2.state === "working" && w2.progress === 0.5 && w3.state === "ready" && w3.url === "/api/clipfx/look/file/" + w3.file
    && seen.py === "the-venv-python" && /look_fx\.py$/.test(seen.args[0]) && seen.args[1] === asset && /\.part\.mp4$/.test(seen.args[2]), [w1, w2, w3, seen && seen.args]);
  const made = L.ready(name, vfx);
  check("ready(name, vfx): the made file; fileFor serves only a made .mp4 in the cache", made && fs.readFileSync(made, "utf8") === "the look" && L.fileFor(w3.file) === made && L.fileFor("../../x.mp4") === null);
  const fj = CF.forJob({ vfx }, { name, in: 0, out: 2, dur: 2 });
  const fj2 = CF.forJob({ vfx: { focus: { x: 0.9, amount: 70 } } }, { name, in: 0, out: 2, dur: 2 });
  check("the compile's view (clipFx.forJob): look_file when made, look_missing when not", fj.look_file === made && !fj.look_missing && fj2.look_missing && !fj2.look_file);
  const failing = (py, args) => { const ch = new EventEmitter(); ch.stdout = new EventEmitter(); ch.stderr = new EventEmitter(); setTimeout(() => { ch.stderr.emit("data", Buffer.from("Traceback\nValueError: no frames\n")); ch.emit("close", 1); }, 5); return ch; };
  const v2 = { focus: { x: 0.11, amount: 50 } };
  L.want({ name, focus: v2.focus }, { addon: have, spawn: failing });
  await new Promise((r) => setTimeout(r, 40));
  const fl = L.want({ name, focus: v2.focus }, { addon: have, spawn: failing });
  let again = null;
  const w5 = L.want({ name, focus: v2.focus, retry: true }, { addon: have, spawn: (py, args) => { again = args; return fake(py, args); } });
  check("a failed run stays failed with the last line of what went wrong (polling never restarts it); retry: true starts it again",
    fl.state === "failed" && fl.error === "ValueError: no frames" && w5.state === "queued" && await new Promise((r) => setTimeout(() => r(!!again), 20)), [fl, w5]);
  await new Promise((r) => setTimeout(r, 60));
  try { fs.unlinkSync(L.ready(name, v2)); } catch { /* ok */ }
  try { fs.unlinkSync(made); } catch { /* ok */ }
  fs.unlinkSync(asset);
  /* ---- wiring */
  const html = read("ext", "timelinedock", "clipfx.js"), cv = read("ext", "timelinedock", "canvas.js"), ext = JSON.parse(read("ext", "timelinedock", "ext.json"));
  check("wiring: the ✨ Effects panel shows and wires it; the canvas plays the look file; the extension loads tlfocus.js; the route is mounted; nothing in server.js",
    /TlFocus\.html\(c, v\)/.test(html) && /TlFocus\.wire\(c, vx, commit\)/.test(html) && /TlFocus\.url\(c\)/.test(cv) && /toComp: toComp/.test(cv) && ext.scripts.includes("tlfocus.js")
    && /require\("\.\/lookFx"\)\.mount\(app\)/.test(read("routes", "index.js")) && !/lookFx|lookAddon/.test(read("misc", "server.js")));
  const ni = read("static", "needinstall.js"), cr = read("scripts", "clipfx_render.py");
  check("the Download / Cancel box has each part (look_depth, look_face - one item each); the compile renders from look_file",
    /look_depth: \{[^}]*addon: "look", items: \["depth"\]/.test(ni) && /look_face: \{[^}]*addon: "look", items: \["face"\]/.test(ni)
    && /fx\.get\("look_file"\)/.test(cr) && /src = Path\(fx\["look_file"\]\)/.test(cr) && /id: "look"/.test(read("lib", "addons.js")));
  const gi = read(".gitignore");
  check("the add-on's folder is this machine's: gitignored (and misc/_gitignore the same), never in a zip", /^\/look\/$/m.test(gi) && read("misc", "_gitignore") === gi && /! -path "\.\/look\/\*"/.test(read("scripts", "make_zips.sh")));
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\n${P} passed, ${F} failed`);
  process.exit(F ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed", e && e.stack); process.exit(1); });
