/* bitGen Studio — lib/llmThink.js (3.182.0): HOW HARD THE LLM THINKS - the prompt docker's 💭 button (ext/promptdock/llmthink.js).
 * Tim (verbatim): "add a small icon only button that drops down a list of Highest, High,Medium, Low for the llm (next to llm
 * button) for mode".
 *
 *   config.llm.think = "highest" | "high" | "medium" | "low" (default "low" = thinking off - what every reply did before).
 *   Sent to llama-server (and an external endpoint) as chat_template_kwargs: enable_thinking + reasoning_effort - Qwen4's template
 *   reads reasoning_effort (xhigh / high / low / off - its model card), Qwen3 / Gemma read enable_thinking; a template that knows
 *   neither ignores them. The thinking comes back apart (reasoning_content) or in <think> blocks llmChat already drops - only the
 *   answer is used. Thinking spends tokens before the answer, so the reply's budget grows with the level.
 * Pure (scripts/test-llmthink3182.js): LEVELS, levelOf, kwargs(level), extraTokens(level).
 */
"use strict";
const LEVELS = [
  { id: "highest", label: "Highest", effort: "xhigh", think: true, extra: 16384 },
  { id: "high", label: "High", effort: "high", think: true, extra: 8192 },
  { id: "medium", label: "Medium", effort: "low", think: true, extra: 4096 },
  { id: "low", label: "Low", effort: "off", think: false, extra: 0 },
];
const DEFAULT = "low";
/** a level id (anything else = the default) */
function levelOf(v) { const s = String(v || "").toLowerCase(); return LEVELS.some((l) => l.id === s) ? s : DEFAULT; }
const find = (v) => LEVELS.find((l) => l.id === levelOf(v));
/** what llama-server's chat template gets */
function kwargs(level) { const L = find(level); return { enable_thinking: L.think, reasoning_effort: L.effort }; }
/** room added to the reply's max_tokens for the thinking */
function extraTokens(level) { return find(level).extra; }
module.exports = { LEVELS, DEFAULT, levelOf, kwargs, extraTokens };
