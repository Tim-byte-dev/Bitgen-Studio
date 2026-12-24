#!/usr/bin/env node
/* bitGen Studio 3.541.0 - CARRY ON, the app's side (Tim, 24 Dec, about a one-take workflow's join: "yes but build our own custom nodes under
 * bitgen studio"): lib/nativeAudio.js plan (what a Carry on scene sends), lib/scenes.js, lib/ownNodes.js (the nodes into ComfyUI).
 * The runs, the workflow and the join: test-carryon541.py; against a real ComfyUI: test-carryon541-live.py. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const N = require("../lib/nativeAudio"), S = require("../lib/scenes"), O = require("../lib/ownNodes"), H = require("../lib/rootHide");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bgcarry-"));
const f = (n) => { const p = path.join(tmp, n); fs.writeFileSync(p, "x"); return p; };
const take = f("take.avi"), frame = { file: f("end.png"), name: "end", label: "the end of clip_01 - keep its framing" }, sheet = { file: f("ana.png"), name: "ana", tag: "ana", kind: "sheet", label: "Ana" };
const ask = (x) => N.plan({ anchor: "carry", prompt: "@ana walks on.", imgMeta: [sheet], audMeta: [], song: f("s.wav"), window: { start: 15, dur: 10 }, frame, take: { path: take, n: 1, id: "clip_01" }, tmpDir: tmp, n: 2, ...x });
let p = ask();
check("Carry on: the scene's own pictures ride (ref2va), the take before is held - not sent as a reference video", p.mode === "ref2va" && p.carry && p.carry.file === take && p.carry.n === 1 && p.carry.end === undefined && !p.videos.length && p.files.length === 2, p);
check("its words: straight on, without a cut - never \"opens exactly on\"", /carries straight on from <Picture 1>, without a cut/.test(p.prompt) && !/opens exactly on/i.test(p.prompt) && /<Picture 2> walks on/.test(p.prompt), p.prompt);
check("the note says what happens to the scene before", p.notes.some((x) => /Carry on.*scene 1.*held at the start.*cut off/.test(x)), p.notes);
check("a frame picked on the filmstrip: held up to that frame", ask({ take: { path: take, n: 1, id: "a", end: 61 } }).carry.end === 61);
p = ask({ flFirst: { file: frame.file, name: "mine", label: "mine" } });
check("a first frame of his own wins: the scene opens on it (Cont), nothing is held", !p.carry && /opens exactly on <Picture 1>/.test(p.prompt), p.prompt);
p = ask({ frame: null, take: null });
check("no take before it yet: its own pictures, and it is said", !p.carry && p.mode === "ref2va" && p.missing.length > 0 && !/<Picture 1>, without a cut/.test(p.prompt), p.missing);
p = N.plan({ anchor: "continue", prompt: "x", imgMeta: [sheet], audMeta: [], song: f("s.wav"), window: null, frame, take: null, tmpDir: tmp, n: 2 });
check("Cont is as it was", !p.carry && /The clip opens exactly on <Picture 1> and continues from it\./.test(p.prompt) && /OPENS exactly on this picture \(same framing/.test(p.prompt), p.prompt);
check("the board keeps the type; it follows the scene before like First / Cont / Trans, Ref does not", S.safe({ list: [{ n: 2, id: "b", prompt: ["x"], anchor: "carry" }] }).list[0].anchor === "carry"
  && S.follows({ anchor: "carry" }) && S.follows({ anchor: "first" }) && !S.follows({ anchor: "reference" }) && !S.follows({}));
/* the nodes into ComfyUI */
const cn = path.join(tmp, "custom_nodes"), log = []; fs.mkdirSync(cn);
let r = O.put(cn, (l) => log.push(l));
const dest = path.join(cn, O.PACK.folder);
check("bitGen's nodes are put into ComfyUI", r.ok && !r.skipped && fs.existsSync(path.join(dest, "h3_carry.py")) && /put into ComfyUI/.test(log[0]), { r, log });
check("again: nothing to do, nothing said", O.put(cn, (l) => log.push(l)).skipped && log.length === 1, log);
fs.writeFileSync(path.join(dest, "h3_carry.py"), "old");
r = O.put(cn, (l) => log.push(l));
check("an older copy is brought up to date", r.updated && fs.readFileSync(path.join(dest, "h3_carry.py"), "utf8").includes("BitGenH3CarryOn") && /updated/.test(log[1]), log);
fs.renameSync(dest, dest + ".disabled");
check("switched off by the user: left alone", O.put(cn).off === true && !fs.existsSync(dest));
check("no ComfyUI folder: no error", O.put(null).ok === false && O.put(path.join(tmp, "nowhere")).ok === false);
check("the folder is hidden with the app's other ones on Windows", H.plan(["comfy_nodes", "projects"], () => true).some((x) => x.name === "comfy_nodes"));
const own = fs.readFileSync(path.join(__dirname, "..", "comfy_nodes", "ComfyUI-bitGen-Studio", "h3_carry.py"), "utf8"), co = fs.readFileSync(path.join(__dirname, "carryon.py"), "utf8");
check("the names the worker uses are the nodes' names", ["BitGenH3CarryOn", "BitGenH3KeepEnd"].every((x) => own.includes(`"${x}": `) && co.includes(`"${x}"`)));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
