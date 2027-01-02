#!/usr/bin/env node
/* 3.454.2 - Kevin's A3 poster stopped at step 1 (Tim, 18 Dec): "editor_design … rejected the brief again with the same format error" x7, "the
 * AI assistant timed out on all three attempts". lib/editorAgentTools.js editor_design: the designer's model not answering, or a spec the
 * editor refuses = bitGen's own layout (designBrief.templateSpec), said in the result; editor_assist on the agent's own model (ctx.llm_file ->
 * the page -> lib/editorAssist.js plan); lib/goalAgent.js waits 5 min for an app action (was 60 s). */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const T = require(path.join(ROOT, "lib", "editorAgentTools.js")).TOOLS, DB = require(path.join(ROOT, "lib", "designBrief.js")), EA = require(path.join(ROOT, "lib", "editorAssist.js"));
const THEMES = require(path.join(ROOT, "lib", "designTheme.js")).snapshot(require(path.join(ROOT, "lib", "core.js")));   // 3.457.0: no house style left behind
const BRIEF = "An A3 poster (297x420 mm) for print. Brand: Tiger Art. Website: 'www.tigerart.com.au'. Creative, an AI tiger background.";
(async () => {
  try {
    const sent = [];
    const ctx = (refuse) => ({ llm_file: "qwen3.8-27b.gguf", appDone: [], app: async (d) => { sent.push(d.action); const s = d.action.spec || {};
      if (refuse && refuse(s)) return { ok: false, why: "the design has no layers" };
      return { ok: true, result: JSON.stringify({ did: "designed " + (s.title || ""), size: [3508, 4961], pages: ["Front"], layers: (s.layers || []).map((L) => ({ name: L.name })), generating: [{ layer: "Background", prompt: "tiger" }] }) }; } });
    // 1. the designer's model times out
    DB.setComplete(async () => ({ ok: false, error: "no first word in 300 s" }));
    let c = ctx(), r = await T.editor_design.run({ brief: BRIEF }, c);
    check("his model does not answer for the layout -> bitGen's own layout is built (layers + the AI background), said in the result - no error",
      sent.length === 1 && Array.isArray(sent[0].spec.layers) && sent[0].spec.layers.length > 2 && /bitGen's own layout - the model did not answer/.test(r.layout) && r.generating.length === 1 && c.appDone.some((t) => /bitGen's own layout/.test(t)), { layout: r.layout, done: c.appDone });
    check("…the web address is on it", JSON.stringify(sent[0].spec).includes("www.tigerart.com.au"));
    // 2. his model writes a spec the editor refuses -> retried with bitGen's own
    sent.length = 0;
    DB.setComplete(async () => ({ ok: true, text: JSON.stringify({ title: "x", layers: [{ type: "text", name: "Bad" }] }) }));
    c = ctx((s) => s.title === "x"); r = await T.editor_design.run({ brief: BRIEF }, c);
    check("the editor refuses the model's layout -> built again with bitGen's own (two page calls), said why", sent.length === 2 && sent[0].spec.title === "x" && sent[1].spec.title !== "x" && /the editor refused the model's layout \(the design has no layers\)/.test(r.layout), { n: sent.length, layout: r.layout });
    // 3. a good spec from the model: used, no fallback
    sent.length = 0;
    DB.setComplete(async () => ({ ok: true, text: JSON.stringify({ title: "Tiger", layers: [{ type: "text", name: "Title", text: "TIGER ART" }] }) }));
    c = ctx(); r = await T.editor_design.run({ brief: BRIEF }, c);
    check("his good layout is used as it is", sent.length === 1 && sent[0].spec.title === "Tiger" && r.layout === "the designer's");
    // 4. bitGen's own refused too -> the real reason comes back
    sent.length = 0; DB.setComplete(async () => ({ ok: false, error: "x" }));
    let err = ""; try { await T.editor_design.run({ brief: BRIEF }, ctx(() => true)); } catch (e) { err = e.message; }
    check("bitGen's own layout refused as well -> the editor's reason, once (no endless retry)", err === "the design has no layers" && sent.length === 1, { err, n: sent.length });
    DB.setComplete(null);
    // 5. editor_assist on the agent's model
    sent.length = 0;
    await T.editor_assist.run({ text: "make it warmer" }, { llm_file: "qwen3.8-27b.gguf", appDone: [], app: async (d) => { sent.push(d.action); return { ok: true, result: JSON.stringify({ did: "✨ warmer", steps: [] }) }; } });
    check("editor_assist hands the page the agent's model (no swap to the prompt docker's)", sent[0].do === "editor_assist" && sent[0].llm_file === "qwen3.8-27b.gguf");
    check("…and says it edits - it does not make a new picture / AI background (editor_design does)", /does not make a new picture or an AI background/.test(T.editor_assist.about));
    const seen = []; EA.setComplete(async (o) => { seen.push(o); return { ok: true, text: '{"reply":"warmer","steps":[]}' }; });
    await EA.plan({ ask: "make it warmer", state: { w: 100, h: 100, layers: [] }, llm_file: "qwen3.8-27b.gguf" });
    await EA.plan({ ask: "make it warmer", state: { w: 100, h: 100, layers: [] } });
    EA.setComplete(null);
    check("the ✨ Assistant's plan runs on the model it is given (else the prompt docker's, as before)", seen[0].llm_file === "qwen3.8-27b.gguf" && !("llm_file" in seen[1]), seen.map((o) => o.llm_file));
    const pa = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "pcassist.js"), "utf8"), pg = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "pcagent.js"), "utf8"), ga = fs.readFileSync(path.join(ROOT, "lib", "goalAgent.js"), "utf8");
    check("the page passes it through (pcagent -> E.assist.ask(text, {llm_file}) -> the request)", /E\.assist\.ask\(String\(x\.text \|\| ""\), \{ llm_file: x\.llm_file \|\| "" \}\)/.test(pg) && /llmFile \? \{ llm_file: llmFile \} : \{\}/.test(pa));
    check("a 🎯 goal waits 5 minutes for an app action (was 60 s)", /const APP_WAIT = 5 \* 60000;/.test(ga) && /agentTools"\)\.ask\(d, APP_WAIT, o\.owner\)/.test(ga) && !/ask\(d, 60000\)/.test(ga));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  THEMES.put();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
