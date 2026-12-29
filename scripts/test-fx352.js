#!/usr/bin/env node
/* bitGen Studio 3.352.0: every puzzle-tool effect on its own FX layer (non-destructive, editable), the glass over the layer it was made on
 * (that layer shows through the panes and completely where a pane is out), an effect made before moved onto an FX layer when clicked; the
 * 💬 LLM chat's 🎭 picker - right-click a character: ✏ edit, 🧠 its LLM - and 🧭 "Use Prompt Docker LLM" for a character.
 * Tim: "the puzzle tools are not making new layers, and it is putting the mosaic picture behind the stained glass, all of the fx need to go
 * on a separate layer (adjustment layer) that will keep them editable and non destructive. Add right click context next to a characters
 * name in the dropdown (llmchat) to edit the character, add llm dropdown to use for that character, add "use Prompt Docker LLM" to the list"
 * The real run: scripts/test-fx352-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
(async () => {
  const PZ = rd("ext/imageeditdock/pcpuzzle.js"), QW = rd("static/qpwho.js"), QS = rd("static/quickchat.js"), IX = rd("static/index.html");
  check("🧩 always an FX layer: no ☐ New layer, a click / Filter ▸ 🪟 / 🧱 / 🧩 all make one (make = asNewLayer), E.puzzle.apply kept for scripts",
    !/data-pznew/.test(PZ) && /const newLayer = true;/.test(PZ) && /const make = \(L, patch\) => !!asNewLayer\(L, patch\);/.test(PZ) && /busy\("Making a new FX layer over \\"" \+ L\.name \+ "\\"", \(\) => asNewLayer\(L\)\); return false;/.test(PZ) && /on its own FX layer/.test(PZ));
  check("…the layer clicked stays SHOWN under it when what is behind is 🖼 the picture (glass / stones / shards) - hidden for a jigsaw and bullet holes; Behind on the bar switches it (put -> syncSrc)",
    /const keepSrc = \(p\) => \{ const o = norm\(p\); return !!o\.src && o\.look !== "pieces" && o\.look !== "bullets" && o\.hole === "picture"; \};/.test(PZ) && /L\.visible = keep;/.test(PZ) && /x\.styles\.puzzle = norm\(Object\.assign\(\{\}, pzOf\(x\), patch, \{ on: true \}\)\); syncSrc\(x\);/.test(PZ));
  check("…the bar's Behind on an FX layer: 🖼 \"<the layer>\" (shown under it) or 🏞 the layers below it",
    /🖼 "\$\{srcN\}" \(shown under it\)/.test(PZ) && /🏞 the layers below it/.test(PZ));
  check("…an effect made ON a layer before (Tim's Background): a click moves it to an FX layer over it (toFx - the layer as it was), Filter ▸ 🪟 / 🧱 too",
    /function toFx\(L\)/.test(PZ) && /if \(cp && !cp\.src\) \{ busy\("Moving the effect to its own FX layer", \(\) => toFx\(cur\)\); return false; \}/.test(PZ) && (PZ.match(/const N = toFx\(L\); if \(N\) put\(N,/g) || []).length === 2 && /toFx, keepSrc, newLayer: \(\) => newLayer/.test(PZ));
  check("…a hidden layer's drop shadow drawn by its FX layer (a copy); pieces / cut lines / .svg named after the layer, not \"… - puzzle\"; leaving 🧩 pieces gives the glass its own Behind",
    /N\.styles = keep \? \{ puzzle: p \} : Object\.assign\(JSON\.parse\(JSON\.stringify\(rest\)\), \{ puzzle: p \}\);/.test(PZ) && /E\.makeLayer\(nameOf\(L\) \+ " piece "/.test(PZ) && /E\.makeLayer\(nameOf\(L\) \+ " cut lines"/.test(PZ) && /if \(was === "pieces" && look !== "pieces"\) opt\.hole = "";/.test(PZ));
  // 🎭 the picker (pure)
  const W = require(path.join(ROOT, "static", "qpwho.js"));
  const ch = W.llmChoices([{ value: "C:\\models\\qwen4.gguf", label: "Qwen 4 (local)" }, "/m/gemma.gguf", { value: "/x/qwen4.gguf", label: "dup" }, ""]);
  check("🧠 its LLM list: 🧭 Use Prompt Docker LLM first, then the prompt docker's models by file name (once each, its labels)",
    ch.length === 3 && ch[0].value === "@prompt" && ch[0].label === "🧭 Use Prompt Docker LLM" && ch[1].value === "qwen4.gguf" && ch[1].label === "Qwen 4 (local)" && ch[2].value === "gemma.gguf", ch);
  check("…what it uses now: 🧭 when llm_prompt, else its own file, else nothing", W.llmValue({ llm_prompt: true, llm_file: "a.gguf" }) === "@prompt" && W.llmValue({ llm_file: "/m/a.gguf" }) === "a.gguf" && W.llmValue({}) === "" && W.llmValue(null) === "");
  const rows = W.rowsOf(["Zed", { name: "Ann" }, "Zed", ""], "Zed");
  check("🎭 our list: 💬 bitGen assistant, the characters A-Z (once, marked as characters, the one answering on), ＋ Add new… and ⤓ Import… last",
    rows.map((r) => r.value).join("|") === "|Ann|Zed|__assistant|__designer|__director|__songwriter|__scriptwriter|__modeller|__new|__import"   /* 3.407.0: 🎨 */ && rows[1].char && rows[2].on && !rows[0].on && !rows[3].char, rows);
  check("…right-click / ⋯ beside a name: ✏ Edit <name>… (the Video docker's character card) and 🧠 its LLM (✓ = now), saved by POST /api/characters/llm; Escape / a click outside closes",
    /✏ Edit \$\{esc\(name\)\}…/.test(QW) && /data-more=/.test(QW) && /oncontextmenu/.test(QW) && /#chList \.chcard/.test(QW) && /"\/api\/characters\/llm"/.test(QW) && /e\.key === "Escape"/.test(QW) && /\$\{c\.value === cur \? "✓ " : ""\}/.test(QW));
  check("the LLM chat uses it: the 🎭 box opens our list, 🧠 #qpLlm beside it while a character answers, the question carries the prompt docker's LLM; qpwho.js loads before quickchat.js",
    /root\.H3QpWho\.attach\(\{ sel: w, llm: \$\("qpLlm"\)/.test(QS) && /el\("select", \{ id: "qpLlm"/.test(QS) && /(?:JSON\.stringify\(|const qbody = )\{ name, text: t, llm_file: llmName\(\)(?:, from)?(?:, immersive: [^}]*\))? \}/   /* 3.407.0: from  3.421.0: 🎭 immersive */.test(QS) && /root\.H3QpWho\.fillLlm\(S\.who\)/.test(QS)
    && IX.indexOf('src="/static/qpwho.js"') > 0 && IX.indexOf('src="/static/qpwho.js"') < IX.indexOf('src="/static/quickchat.js"'));
  // 🧭 on the server
  const core = require(path.join(ROOT, "lib", "core")), C = require(path.join(ROOT, "lib", "characters")), M = require(path.join(ROOT, "lib", "characterMind")), Q = require(path.join(ROOT, "lib", "quickChat"));
  const NAME = "Prompty Fx" + process.pid;
  try {
    C.writeProfile(Object.assign(C.blank(NAME), { persona: "A tidy specialist." }));
    M.setLlm(NAME, "/models/own.gguf"); M.setLlm(NAME, "@prompt");
    const p1 = C.readProfile(NAME), m1 = M.mindOf ? null : null;
    check("setLlm \"@prompt\": the character uses the prompt docker's LLM (llm_prompt) - its own model kept for the rooms / council", p1.llm_prompt === true && p1.llm_file === "own.gguf", p1);
    let seen = null; const fake = async (o) => { seen = o; return { ok: true, text: "Fine." }; };
    let r = await M.talk(core, { name: NAME, text: "hello", llm_file: "C:\\m\\docker-pick.gguf", complete: fake });
    check("talk with 🧭: the prompt docker's model (sent with the question) is the one it thinks with", r.ok && seen && seen.llm_file === "docker-pick.gguf", { r, llm: seen && seen.llm_file });
    seen = null; r = await M.talk(core, { name: NAME, text: "hello", complete: fake });
    check("…none picked in the prompt docker: refused, saying so (need: llm)", r.ok === false && r.need === "llm" && /prompt docker/.test(r.error) && seen === null, r);
    M.setLlm(NAME, "/models/other.gguf");
    check("…a model of its own again turns 🧭 off", C.readProfile(NAME).llm_prompt === false && C.readProfile(NAME).llm_file === "other.gguf");
    let got = null; Q.setTalk(async (y) => { got = y; return { ok: true, name: y.name, reply: "ok" }; });
    await Q.talkWith(NAME, "hi", { llm_file: "pick.gguf" }); Q.setTalk(null);
    check("the LLM chat's talk passes the prompt docker's LLM on (quickChat.talkWith -> characterMind.talk), and both routes take llm_file",
      got && got.llm_file === "pick.gguf" && /llm_file: b\.llm_file \? String\(b\.llm_file\) : ""/.test(rd("routes/quickChat.js")) && /llm_file: b\.llm_file \? String\(b\.llm_file\) : ""/.test(rd("routes/characterTalk.js")), got);
    check("GET /api/characters/mind reports llm_prompt", /llm_prompt: !!p\.llm_prompt/.test(rd("lib/characterMind.js")));
  } finally { try { C.remove(NAME); } catch (e) { /* fine */ } try { Q.clear && Q.clear("char:" + NAME); } catch (e) { /* fine */ } }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
