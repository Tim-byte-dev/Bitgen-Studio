#!/usr/bin/env node
/* bitGen Studio 3.511.0 - "for the captioning add multimodal models to the dropdown too, like qwen4" (Tim): lib/llmEyes.js + lib/captionUse.js
 * with real (tiny) GGUF files in a temp LLM folder and a stand-in model that answers. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), ROOT = path.join(__dirname, ".."), L = (f) => require(path.join(ROOT, "lib", f));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got).slice(0, 1200)); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eyes511-")), str = (s) => { const b = Buffer.from(s), l = Buffer.alloc(8); l.writeBigUInt64LE(BigInt(b.length)); return Buffer.concat([l, b]); };
const gguf = (f, name) => { const h = Buffer.alloc(24); h.write("GGUF", 0, "latin1"); h.writeUInt32LE(3, 4); h.writeBigUInt64LE(1n, 16); const t = Buffer.alloc(4); t.writeUInt32LE(8); fs.writeFileSync(path.join(dir, f), Buffer.concat([h, str("general.name"), t, str(name)])); };
(async () => {
  const E = L("llmEyes.js"), U = L("captionUse.js"), T = L("trainSets.js"), Q = "Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf";
  gguf(Q, "Qwen4-35B-A3B"); gguf(Q.replace("00001-of", "00002-of"), "x"); gguf("mtp-Qwen4-35B-A3B-Q8_0.gguf", "mtp"); gguf("nemotron-omni-Q4_K_M.gguf", "Nemotron Omni"); gguf("mmproj-F16.gguf", "Nemotron Omni"); gguf("Qwen3-14B-Q4_K_M.gguf", "Qwen3 14B");
  const by = () => Object.fromEntries(E.list(dir).map((m) => [m.file, m]));
  const a = by();
  check("every chat model once (no parts, heads or projectors); the one with its own vision file sees, Qwen4 is offered its file, a text model neither", Object.keys(a).length === 3 && a["nemotron-omni-Q4_K_M.gguf"].mmproj === "mmproj-F16.gguf" && !a[Q].mmproj && a[Q].get.id === "llm_qwen4_eyes" && !a["Qwen3-14B-Q4_K_M.gguf"].mmproj && !a["Qwen3-14B-Q4_K_M.gguf"].get, a);
  const n = (f) => (E.needs(f) || {}).id;
  check("each family gets its own file, never another's", n("Qwen4-35B-A3B-Uncensored-Q6_K.gguf") === "llm_qwen4u_eyes" && n("Qwen3.8-27B-Q8_0.gguf") === "llm_qwen38_eyes" && n("gemma-4-31B-it-UD-Q4_K_XL.gguf") === "llm_gemma4_31b_eyes" && n("gemma-4-12B-it-qat-UD-Q4_K_XL.gguf") === "llm_gemma4_12b_eyes" && n("Qwen3.5-9B-Q8_0.gguf") === "llm_qwen35_9b_eyes" && !n("Qwen3-8B-Q4_K_M.gguf") && !n("Qwen4-8B-Q4_K_M.gguf"));
  const o = U.optionsFrom({ llms: E.list(dir) }).filter((x) => /^llm:/.test(x.id));
  check("the dropdown: those that see first, then the one that needs its file (with ⬇), a text model greyed out", o.length === 3 && /^👁 nemotron/.test(o[0].label) && !o[0].get && o[1].id === "llm:" + Q && /needs its vision file/.test(o[1].label) && o[1].get.file === Q && !o[1].disabled && o[2].disabled, o);
  let asked = null, answer = "<think>\n\n</think>\n\na red cup on a table"; const srv = http.createServer((q, s) => { let b = ""; q.on("data", (d) => { b += d; }); q.on("end", () => { asked = JSON.parse(b); s.setHeader("Content-Type", "application/json"); s.end(JSON.stringify({ choices: [{ message: { content: answer } }] })); }); }); await new Promise((r) => srv.listen(0, r));
  const cfg = { llm: { port: srv.address().port }, captioner: {} }, loads = []; let st = {};
  const core = { BASE: dir, getConfig: () => cfg, llmPaths: () => ({ dir, exe: "" }), llmVision: () => ({ file: "", mmproj: "" }), ensureLlama: async (f) => { loads.push(f); if (/14B/.test(f)) throw new Error("not enough memory"); st = { file: f, mmproj: by()[f].mmproj }; }, llamaState: () => st };
  // ⬇
  const done = async () => { for (let i = 0; i < 100 && E.state().busy; i++) await new Promise((r) => setTimeout(r, 20)); return E.state(); };
  let got = null; E.get(Q, { core, download: async (m, x) => { got = [m.repo, m.file, L("setupModels.js").destPath(m, x.paths)]; gguf(path.basename(got[2]), "Qwen4-35B-A3B"); return { ok: true }; } }); const g = await done();
  check("⬇: the right file, into the LLM folder under the model's own name - and now it sees", !g.error && got[0] === "unsloth/Qwen4-35B-A3B-GGUF" && got[1] === "mmproj-F16.gguf" && got[2] === path.join(dir, "mmproj-Qwen4-35B-A3B-F16.gguf") && by()[Q].mmproj === "mmproj-Qwen4-35B-A3B-F16.gguf" && by()["nemotron-omni-Q4_K_M.gguf"].mmproj === "mmproj-F16.gguf", [g, got, by()]);
  E.get(Q, { core, download: async () => ({ ok: false, error: "404" }) }); check("a failed download says why", (await done()).error === "404");
  let no = ""; try { E.get("Qwen3-14B-Q4_K_M.gguf", { core }); } catch (e) { no = e.message; } check("no file known: said", /knows no vision file/.test(no), no);
  const pic = path.join(dir, "p.png"); fs.writeFileSync(pic, "png");
  const text = await U.describeWith(core, "llm:" + Q, { path: pic, mimetype: "image/png" }, { prompt: "Caption it", max_tokens: 160 });
  check("a caption by Qwen4: it is loaded, gets the picture and the question with thinking off; an empty <think> is not in the caption", text === "a red cup on a table" && loads.join() === Q && asked.messages[0].content[0].type === "image_url" && asked.messages[0].content[1].text === "Caption it" && asked.max_tokens === 160 && asked.chat_template_kwargs.enable_thinking === false, [text, loads, asked]);
  answer = ""; let em = ""; try { await U.describeWith(core, "llm:" + Q, { path: pic }, {}); } catch (e) { em = e.message; } check("an empty answer is an error, not a caption", /wrote nothing/.test(em), em);
  const ds = path.join(dir, "ds"); fs.mkdirSync(ds); for (const f of ["a.png", "b.png", "c.png"]) fs.writeFileSync(path.join(ds, f), "x");
  T.R.dsRoot = () => dir;
  let tries = 0; T.autoCaption("ds:ds", {}, async () => { tries++; throw Object.assign(new Error("it will not load"), { fatal: true }); }); for (let i = 0; i < 50 && T.state().busy; i++) await new Promise((r) => setTimeout(r, 20));
  check("a model that will not load is tried once, not for every picture", tries === 1 && /will not load/.test(T.state().error) && !T.state().busy, [tries, T.state()]);
  check("a pick kept from before still works", U.migrate(core, "local:" + path.join(dir, Q)) === "llm:" + Q && U.migrate(core, "local:/else/x.gguf") === "local:/else/x.gguf" && U.parseUse("llm:" + Q).kind === "llm");
  srv.close(); fs.rmSync(dir, { recursive: true, force: true }); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
