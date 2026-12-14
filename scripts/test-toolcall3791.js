#!/usr/bin/env node
/* bitGen Studio 3.379.1: THE LLM's TOOL CALL IN QWEN's XML FORM IS RUN (lib/llmAgent.js parseCall / xmlCall).
 * Tim (14 Dec, Qwen 27B, 🌐 on): "find a picture of a red sportscar" -> the chat's answer WAS the call itself -
 *   <function=web_media_search> <parameter=query> red sports car </parameter> <parameter=kind> images </parameter> </function>
 * "websearch is still not working". bitGen read only <tool>{json}</tool> / <tool_call>{json}</tool_call> / ```tool; a model that falls back
 * to its own training format (Qwen3 / Qwen-Coder: <function=…><parameter=…>; Llama 3.1: <function=NAME>{json}</function>) had its call
 * shown as the answer instead of run. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const A = require(path.join(ROOT, "lib", "llmAgent.js"));
const TIM = "<function=web_media_search>\n<parameter=query>\nred sports car\n</parameter>\n<parameter=kind>\nimages\n</parameter>\n</function>";
let c = A.parseCall(TIM);
check("Tim's exact reply is a call: web_media_search {query: red sports car, kind: images}", c && c.name === "web_media_search" && c.args.query === "red sports car" && c.args.kind === "images", c);
c = A.parseCall("<tool_call>\n" + TIM + "\n</tool_call>");
check("…inside <tool_call> … </tool_call> (Qwen's chat template) - the whole block is the call's raw text", c && c.name === "web_media_search" && c.args.query === "red sports car" && /^<tool_call>/.test(c.raw) && /<\/tool_call>$/.test(c.raw), c);
c = A.parseCall("I'll search.\n<function=web_search>\n<parameter=query>\nnew GPU prices\n</parameter>");
check("…cut off by a stop token (no closing tags): still read; the words before it kept apart", c && c.name === "web_search" && c.args.query === "new GPU prices" && c.before === "I'll search.", c);
c = A.parseCall("<function=web_read>\n<parameter=url>https://example.org/a</parameter>\n</function>");
check("…a value on the same line as its tag", c && c.name === "web_read" && c.args.url === "https://example.org/a", c);
c = A.parseCall("<function=web_search>\n<parameter=q>\ncats\n</parameter>\n</function>");
check("…q is read as query (as with the JSON forms)", c && c.args.query === "cats", c);
c = A.parseCall('<function=web_search>{"query": "llama form"}</function>');
check("the Llama 3.1 form <function=NAME>{json}</function>", c && c.name === "web_search" && c.args.query === "llama form", c);
c = A.parseCall("<function=file_write>\n<parameter=path>\nnotes.txt\n</parameter>\n<parameter=content>\nline one\n  line two\n</parameter>\n</function>");
check("a many-line value keeps its inner lines and indent (a file's text)", c && c.args.content === "line one\n  line two", c);
check("the forms bitGen asks for still work: <tool>{json}</tool>, <tool_call>{json}</tool_call>, ```tool",
  A.parseCall('<tool>{"name": "web_search", "query": "a"}</tool>').args.query === "a" && A.parseCall('<tool_call>{"name": "web_search", "arguments": {"query": "b"}}</tool_call>').args.query === "b"
  && A.parseCall('```tool\n{"name": "web_search", "query": "c"}\n```').args.query === "c");
check("plain words are no call", A.parseCall("A red sports car is usually a Ferrari or a Porsche.") === null);

(async () => {
  // the loop: the model answers with the XML call, the tool runs, its second reply is the answer
  const said = [TIM, "Here are red sports cars [1]."], seen = [];
  const tools = { web_media_search: { risk: "read", about: "find pictures", args: { query: "what", kind: "images" }, async run(a) { seen.push(a); return { kind: "images", query: a.query, results: [{ n: 1, title: "Red car", url: "https://example.org/red.jpg", page: "https://example.org/p" }] }; } } };
  let k = 0;
  const out = await A.run(null, { tools, complete: async () => ({ ok: true, text: said[k++] || "done" }), messages: [{ role: "system", content: "You help." }, { role: "user", content: "find a picture of a red sportscar" }] });
  check("run(): the XML call is RUN (the tool got query + kind) and counted as a step", seen.length === 1 && seen[0].query === "red sports car" && seen[0].kind === "images" && out.steps.length === 1 && out.steps[0].tool === "web_media_search", { seen, steps: out.steps });
  check("…and the answer is the model's words - never the call itself", out.ok && /red sports cars/.test(out.text) && !/<function=|<parameter=/.test(out.text), out.text);
  check("lib/llmAgent.js names the new form; misc/server.js untouched", /3\.379\.1: parseCall also reads Qwen's XML form/.test(fs.readFileSync(path.join(ROOT, "lib", "llmAgent.js"), "utf8")) && !/xmlCall/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
