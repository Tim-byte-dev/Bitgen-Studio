// bitGen Studio — lib/editorAssist.js (3.55.0, IMAGE-EDITOR-GAP Round 2 item 9): ✨ THE EDITOR ASSISTANT'S PLAN.
// Tim (verbatim): "can u finish round 2"
// The image editor's assistant (ext/imageeditdock/pcassist.js) sends what you asked, what is in the picture (size, layers,
// a selection, your ✏ markup) and WHAT IT CAN DO - the editor's own commands (the ones the menus, the command palette and
// Actions run), its filters / adjustments with their settings, the adjustment-layer kinds. The local LLM (lib/llmChat -
// the prompt docker's model) answers with ONE JSON plan of steps; this file makes it safe: only ids the page listed, at
// most MAX_STEPS steps, numbers inside each setting's range. The page runs the steps (each its own undo step).
//   STEP = {cmd: id}                                      run an editor command (a menu item - some open a dialog)
//        | {filter: id, params: {..}}                     a filter / adjustment straight on the active layer
//        | {adjust_layer: kind, params: {..}}             a new adjustment layer, set
//        | {select: "subject" | "sky" | "all" | "none" | "invert" | "markup", words?: "..."}   (words = by Segment Anything)
//        | {ai: "generate" | "edit" | "remove" | "refine" | "background", prompt, where: "markup" | "selection" | "all",
//           strength?}                                    a ✨ run of your image / edit model (a new layer)
//   plan({ask, state, commands, filters, adjust}) -> {reply, steps}      cleanPlan(o, lists) (pure)      SYSTEM, MAX_STEPS
"use strict";
const SA = require("./slideAi");
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, n);
const MAX_STEPS = 8;
const AI_MODES = ["generate", "edit", "remove", "refine", "background"];
const SELECTS = ["subject", "sky", "all", "none", "invert", "markup", "words"];
let completeFn = null;
function setComplete(fn) { completeFn = fn; }
async function call(o) { return completeFn ? completeFn(o) : require("./llmChat").complete(require("./core"), o); }

const SYSTEM = `You are the assistant inside an image editor. You change the open picture by answering with ONE JSON object
and nothing else:
{"reply": "one short sentence saying what you will do (or answering a question)",
 "steps": [STEP, ...]}   (at most ${MAX_STEPS} steps, in order; [] when nothing should change)
STEP is one of:
 {"filter": "<filter id>", "params": {"<param id>": value}}      a filter or adjustment on the active layer (ids and ranges from FILTERS)
 {"adjust_layer": "<kind>", "params": {"<param id>": value}}   a new adjustment layer (kinds from ADJUSTMENT LAYERS; params as that filter's)
 {"select": "subject|sky|all|none|invert|markup"}              a selection (markup = what the user drew on the picture)
 {"select": "words", "words": "what to find"}                  select things found by words
 {"ai": "generate|edit|remove|refine|background", "prompt": "...", "where": "markup|selection|all", "strength": 10-90}
       generate = draw new content there, edit = change it by the instruction, remove = take it away and fill,
       refine = redraw it lightly (strength), background = a new background behind the selection
 {"cmd": "<command id>"}                                         any other editor command from COMMANDS (some open a dialog)
Rules: use only ids that are listed; prefer a filter / adjustment with settings over a command that opens a dialog; when the
user drew a markup and says "this", "here" or "there", that markup is where - use "where": "markup" or {"select": "markup"};
a question that needs no change gets "steps": [] and the answer in "reply"; write the reply in the user's language.`;

/** the page's lists -> the text the LLM reads (compact: one line each) */
function listsText(l) {
  const a = l || {};
  const cmds = (a.commands || []).slice(0, 700).map((c) => `${clip(c.id, 60)} = ${clip(c.label, 60)}`).join("\n");
  const flt = (a.filters || []).slice(0, 220).map((f) => `${clip(f.id, 40)} = ${clip(f.name, 50)}${(f.params || []).length ? " (" + f.params.slice(0, 12).map((p) => p.type === "range" ? `${p.id} ${p.min}..${p.max}` : p.type === "select" ? `${p.id} ${(p.options || []).slice(0, 8).join("|")}` : p.type === "check" ? `${p.id} true|false` : p.type === "color" ? `${p.id} #rrggbb` : p.id).join(", ") + ")" : ""}`).join("\n");
  const adj = (a.adjust || []).slice(0, 80).map((k) => clip(k, 40)).join(", ");
  return `FILTERS:\n${flt}\n\nADJUSTMENT LAYERS: ${adj}\n\nCOMMANDS:\n${cmds}`;
}
/** a value made to fit a param's description */
function fitParam(p, v) {
  if (!p) return undefined;
  if (p.type === "range") { const n = Number(v); if (!Number.isFinite(n)) return undefined; return Math.max(+p.min, Math.min(+p.max, n)); }
  if (p.type === "check") return v === true || v === "true" || v === 1;
  if (p.type === "select") { const o = (p.options || []).map(String), s = String(v); return o.includes(s) ? s : o.find((x) => x.toLowerCase() === s.toLowerCase()); }
  if (p.type === "color") return /^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : undefined;
  return undefined;
}
function fitParams(f, params) {
  const out = {}, src = params && typeof params === "object" ? params : {};
  for (const p of (f && f.params) || []) { if (!(p.id in src)) continue; const v = fitParam(p, src[p.id]); if (v !== undefined) out[p.id] = v; }
  return out;
}
/** the LLM's answer made safe against the page's lists -> {reply, steps} */
function cleanPlan(o, lists) {
  const p = o && typeof o === "object" ? o : {}, L = lists || {};
  const cmdIds = new Set((L.commands || []).map((c) => c.id)), fById = new Map((L.filters || []).map((f) => [f.id, f])), adj = new Set(L.adjust || []);
  const steps = [];
  for (const s of (Array.isArray(p.steps) ? p.steps : []).slice(0, 24)) {
    if (!s || typeof s !== "object" || steps.length >= MAX_STEPS) continue;
    if (s.filter != null) { const f = fById.get(String(s.filter)); if (f) steps.push({ filter: f.id, params: fitParams(f, s.params) }); continue; }
    if (s.adjust_layer != null) { const k = String(s.adjust_layer); if (adj.has(k)) steps.push({ adjust_layer: k, params: fitParams(fById.get(k), s.params) }); continue; }
    if (s.select != null) {
      const k = String(s.select).toLowerCase(); if (!SELECTS.includes(k)) continue;
      if (k === "words") { const w = clip(s.words || s.prompt, 120); if (w) steps.push({ select: "words", words: w }); continue; }
      steps.push({ select: k }); continue;
    }
    if (s.ai != null) {
      const m = String(s.ai).toLowerCase(); if (!AI_MODES.includes(m)) continue;
      const where = ["markup", "selection", "all"].includes(s.where) ? s.where : "selection";
      const st = { ai: m, prompt: clip(s.prompt, 600), where };
      if (m === "refine") st.strength = Math.max(10, Math.min(90, Math.round(+s.strength || 40)));
      if ((m === "generate" || m === "edit" || m === "background") && !st.prompt) continue;
      steps.push(st); continue;
    }
    if (s.cmd != null) { const id = String(s.cmd); if (cmdIds.has(id)) steps.push({ cmd: id }); continue; }
  }
  return { reply: clip(p.reply || p.answer || p.say, 600), steps };
}
async function plan(o) {
  const a = o || {}, ask = clip(a.ask, 2000);
  if (!ask) throw bad("say what to do with the picture");
  const st = a.state && typeof a.state === "object" ? a.state : {};
  const layers = (Array.isArray(st.layers) ? st.layers : []).slice(-30).map((x) => `${clip(x.name, 40)} (${clip(x.type, 12)}${x.visible === false ? ", hidden" : ""}${x.active ? ", ACTIVE" : ""})`).join("; ");
  const user = `THE PICTURE: ${+st.w || 0} x ${+st.h || 0} px; layers bottom to top: ${layers || "(none)"}; ${st.selection ? "there is a selection" : "no selection"}; ${st.markup ? "the user DREW A MARKUP on the picture" : "no markup"}.\n\n`
    + listsText(a) + `\n\nTHE USER: ${ask}`;
  const r = await call(Object.assign({ messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }], temperature: 0.2, max_tokens: 1200 },
    a.llm_file ? { llm_file: String(a.llm_file).slice(0, 200) } : {}));   // 3.454.2: an agent's ask on the agent's own model
  if (!r || !r.ok) throw bad("the LLM did not answer" + (r && r.error ? ": " + r.error : " - is it running? (the prompt docker's model)"), 502);
  const p = SA.parsePlan(r.text);
  if (!p) return { reply: clip(r.text, 600) || "I could not make a plan from that - try saying it another way", steps: [] };
  return cleanPlan(p, a);
}
module.exports = { SYSTEM, MAX_STEPS, AI_MODES, SELECTS, setComplete, listsText, fitParam, fitParams, cleanPlan, plan };
