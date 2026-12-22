#!/usr/bin/env node
/* bitGen Studio 3.499.0 - 💻 the Code docker takes only code, kept in the project as .bgc files. Tim (22 Dec): "code should only load code
 * files (.bgc). it is loading music files on default". Pure: isCode + filesOf (ext/codedock/codedock.js); lib/codeAnswers.js in a temp
 * project folder (write / list / clean / migrate / remove). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const CD = require(path.join(ROOT, "ext", "codedock", "codedock.js"));
const F = "```";
try {
  const song = `Here's your song:\n${F}music\n[verse]\nCity lights are fading\n[chorus]\nOh oh\n${F}\nStyle: synth-pop`;
  check("a song (```music) is NOT code - nothing for the Code docker (it came back as file1.music at every start)", CD.filesOf(song).length === 0);
  const mixed = `${F}sfx\nrain on a tin roof\n${F}\n${F}image\na red car at dusk\n${F}\n${F}lyrics\n[verse] la\n${F}\n${F}text\njust some words\n${F}\n${F}python\nprint("hi")\n${F}\n${F}\nint x = f(2);\n${F}\n${F}\n[verse]\nno code here\n${F}`;
  const got = CD.filesOf(mixed).map((f) => f.name + ":" + f.lang);
  check("sound / picture / lyrics / plain-text fences left out; python and an untagged block that is code kept; untagged lyrics left out", got.join() === "script.py:python,file2.txt:text", got);
  const keep = CD.filesOf(`${F}cpp main.ino\nvoid setup(){}\nvoid loop(){}\n${F}\n${F}wiring\n{"parts":[],"wires":[]}\n${F}\n${F}blueprint\n{"name":"G","nodes":[]}\n${F}\n${F}python unreal\nimport unreal\n${F}\n${F}dockerfile\nFROM node:20\n${F}`);
  check("code kinds still taken: a sketch, ⚡ wiring, 🧩 a blueprint, 🎮 Unreal Python, a Dockerfile", keep.map((f) => f.kind).join() === "file,wiring,blueprint,unreal,file" && keep[0].name === "main.ino", keep.map((f) => f.name + ":" + f.kind));
  check("isCode: by language, else the file name, else the text", CD.isCode("js") && !CD.isCode("music") && !CD.isCode("song", "a.js") && CD.isCode("", "app.ts") && !CD.isCode("text", "notes.txt", "hello there")
    && CD.isCode("", "", "def f(x):\n  return x") && !CD.isCode("", "", "[chorus]\nla la"));

  // the .bgc store in a temp project
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "bgc499-")), core = require(path.join(ROOT, "lib", "core.js")), pDir0 = core.pDir;
  core.pDir = (k) => path.join(T, k);
  try {
    const CA = require(path.join(ROOT, "lib", "codeAnswers.js"));
    const w = CA.write({ at: Date.UTC(2026, 11, 22, 9, 30), title: "a blink sketch", files: [{ name: "blink.ino", lang: "cpp", kind: "file", text: "void setup(){}\n" }, { name: "file1.music", lang: "music", kind: "file", text: "[verse] la\n" }] });
    const raw = JSON.parse(fs.readFileSync(path.join(T, "code", w.name), "utf8"));
    check("write: projects/<p>/code/<time>-<title>.bgc - its code only (the music file dropped)", /^20261222-093000-a-blink-sketch\.bgc$/.test(w.name) && raw.app === "bitGen Studio" && raw.v === 1 && raw.files.length === 1 && raw.files[0].name === "blink.ino", { w, raw });
    let e1 = null; try { CA.write({ title: "my song", files: [{ name: "file1.music", lang: "music", text: "[verse]" }] }); } catch (e) { e1 = e; }
    check("…an answer with no code is refused (nothing written)", e1 && /only code files/.test(e1.message) && fs.readdirSync(path.join(T, "code")).length === 1);
    fs.writeFileSync(path.join(T, "code", "old-song.bgc"), JSON.stringify({ at: Date.now(), title: "song", files: [{ name: "file1.music", lang: "music", text: "[verse] la" }] }));
    fs.writeFileSync(path.join(T, "code", "notes.txt"), "not ours");
    const L = CA.list();
    check("list: only .bgc files, only ones that still have code (an old song .bgc loads as nothing), newest first", L.length === 1 && L[0].name === w.name && L[0].files[0].name === "blink.ino", L);
    const m = CA.migrate([{ at: Date.now() - 5000, title: "song", files: [{ name: "file1.music", lang: "music", text: "[verse]" }] }, { at: Date.UTC(2026, 11, 23), title: "web app", files: [{ name: "index.html", lang: "html", text: "<html></html>" }] }]);
    check("migrate: the browser's old list - its code answers written, the song left behind", m.written === 1 && CA.list()[0].title === "web app", { m, l: CA.list().map((a) => a.title) });
    CA.remove(w.name);
    check("remove: its .bgc gone; ../x.bgc stays in the code folder (the file above it untouched); a name that is not a .bgc is refused", !fs.existsSync(path.join(T, "code", w.name)) && (fs.writeFileSync(path.join(T, "x.bgc"), "{}"), CA.remove("../x.bgc"), fs.existsSync(path.join(T, "x.bgc"))) && (() => { try { CA.remove("a.txt"); return false; } catch (e) { return true; } })());
  } finally { core.pDir = pDir0; fs.rmSync(T, { recursive: true, force: true }); }
  const R = fs.readFileSync(path.join(ROOT, "routes", "codeDock.js"), "utf8"), J = fs.readFileSync(path.join(ROOT, "ext", "codedock", "codedock.js"), "utf8");
  check("routes: GET / POST /api/codedock/answers, /migrate, DELETE /:name; the docker loads them at start and drops its old browser list",
    /app\.get\("\/api\/codedock\/answers"/.test(R) && /app\.post\("\/api\/codedock\/answers\/migrate"/.test(R) && /app\.delete\("\/api\/codedock\/answers\/:name"/.test(R)
    && /render\(\); loadKept\(\);/.test(J) && /localStorage\.removeItem\(KEY\)/.test(J) && /post\("\/api\/codedock\/answers", ans\)/.test(J));
} catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
