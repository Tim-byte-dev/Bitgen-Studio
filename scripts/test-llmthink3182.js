#!/usr/bin/env node
/* bitGen Studio 3.182.0 - Tim: "add a small icon only button that drops down a list of Highest, High,Medium, Low for the llm
 * (next to llm button) for mode". lib/llmThink.js (the levels -> chat_template_kwargs + the extra tokens), llmChat's request,
 * the default (Low = off, as before), the button's script. (The page: scripts/test-llmthink3182-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), TH = require(path.join(ROOT, "lib", "llmThink.js")), UI = require(path.join(ROOT, "ext", "promptdock", "llmthink.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
check("four levels Highest / High / Medium / Low; anything else = Low", TH.LEVELS.map((l) => l.label).join() === "Highest,High,Medium,Low" && TH.levelOf("HIGH") === "high" && TH.levelOf("x") === "low" && TH.levelOf() === "low");
check("the kwargs: Highest = think, Qwen4 xhigh; High = high; Medium = Qwen4 low; Low = thinking OFF (Qwen4 off)",
  JSON.stringify(TH.kwargs("highest")) === '{"enable_thinking":true,"reasoning_effort":"xhigh"}' && TH.kwargs("high").reasoning_effort === "high" && TH.kwargs("medium").reasoning_effort === "low" && TH.kwargs("medium").enable_thinking
  && JSON.stringify(TH.kwargs("low")) === '{"enable_thinking":false,"reasoning_effort":"off"}' && JSON.stringify(TH.kwargs(undefined)) === JSON.stringify(TH.kwargs("low")));
check("room for the thinking: 16384 / 8192 / 4096 more tokens, none at Low", [TH.extraTokens("highest"), TH.extraTokens("high"), TH.extraTokens("medium"), TH.extraTokens("low")].join() === "16384,8192,4096,0");
const C = read("lib/llmChat.js"), K = read("lib/core.js");
check("llmChat: the request carries TH.kwargs(think) and max_tokens + TH.extraTokens (not for a remote with its own body); a caller's opts.think wins; config llm.think default 'low'",
  /chat_template_kwargs: TH\.kwargs\(think\)/.test(C) && /TH\.extraTokens\(think\)/.test(C) && /think = opts\.think != null \? opts\.think : \(config\.llm && config\.llm\.think\)/.test(C) && /think: "low",/.test(K) && !/enable_thinking: false/.test(C));
check("the describe (vision) model still never thinks", /chat_template_kwargs: \{ enable_thinking: false \}/.test(read("lib/captioner.js")));
check("the button's levels match the server's; its tooltip says the level", UI.LEVELS.map((l) => l[0]).join() === TH.LEVELS.map((l) => l.id).join() && /^LLM thinking: High - /.test(UI.tipOf("high")) && /Low/.test(UI.tipOf("nope")));
const S = read("ext/promptdock/llmthink.js"), E = JSON.parse(read("ext/promptdock/ext.json"));
check("💭 right after 🧠 Start LLM, an icon-only menu button; a pick saved as llm.think; loaded with the prompt docker",
  /st\.insertAdjacentElement\("afterend", b\)/.test(S) && /b\.textContent = "💭"/.test(S) && /aria-haspopup", "menu"/.test(S) && /JSON\.stringify\(\{ llm: \{ think: cur \} \}\)/.test(S) && E.scripts.includes("llmthink.js"));
check("nothing in misc/server.js", !/llmThink/.test(read("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
