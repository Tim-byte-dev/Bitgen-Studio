// lib/goalAgent.js — 3.335.0: 🎯 GOAL MODE - ask for something, the LLM PLANS it, does it ONE STEP AT A TIME with bitGen's tools,
// CHECKS each step and records it (claude/PROPOSAL-AGENT.md stage 1 + 2: the thesis's "a model that never has to remember only has
// to think" applied to doing work - the plan and the log carry the memory, the model only does the step in front of it).
//
// Tim (verbatim): "so i ask for something, the llm builds the plan and executes it with all the tools we have like i would"; then
// "can you add the agent like the thesis describes?"; his answers: Goal mode in the chat, "do the planning and design only send to
// hardware when i approve", the first release = the tool registry + plan / act / check.
//
//   PLAN     one LLM call: the goal + the tools there are -> a short numbered plan, each step with how to check it (parsePlan,
//            at most MAX_PLAN steps)
//   ACT      each step is an ordinary tool turn (lib/llmAgent.js via routes/webSearch.js chatTurn: the 🎛 app, the 🖼 editor
//            (lib/editorAgentTools.js), the 📏 Sketcher, and 🧰 files / 🎮 Unreal / 🌐 web when they are on) - at most STEP_TOOLS
//            tool calls, told to do THIS step only
//   CHECK    the step ends with one line DONE: <what it saw> or FAILED: <why> (stepVerdict); a failed step is tried once more
//            with its reason, then the goal stops there and says why
//   RECORD   <project>/agent/runs/<time>/plan.md (the goal, the steps ✓ / ✗ with what was seen) + log.jsonl (every step and tool)
//   HARDWARE never without you: a tool of risk "hardware" (an editor command that prints / sends to a machine -
//            lib/editorAgentTools.js HARDWARE) waits for your yes on the page (agentTools.ask kind "hardware"), every time.
//   STOP / NOTE  ⏹ between steps; a note you send while it runs is given to the next step (and kept in the log).
//
//   SELF     (3.441.0, lib/selfReview.js) a character's goal (o.who - 🎨 Kevin's DESIGN line) or o.self: the worker looks over his own work on
//            his own LLM before "done" (GOOD / FIX - a FIX is one more step, then one more look); r.self, r.selfOk, his words on the card
//   RECIPE   (3.442.0, lib/goalRecipes.js) the plan starts from a recipe of a similar goal that worked (r.recipe); a finished goal is kept as
//            one on Tim's OK (📒 Keep as a recipe on the card - POST /api/agent/goal/:id/recipe, routes/goalRecipes.js; markKept)
//   COUNCIL (3.343.0, lib/goalCouncil.js) o.council = {planner, critic, rounds}: two characters on their own LLMs plan and review the plan;
//            the critic says at the end whether the goal is met (r.council = what they said, r.verdict)
//   start(core, {goal, llm_file, files, ue, web, app_state, council?}) -> {id}    view(id) / list() / stop(id) / note(id, text)
//   run(core, o) - the loop itself (o.complete / o.turn can be given - the tests do)
// Pure (scripts/test-goal335.js): parsePlan, stepVerdict, planMessages, stepMessages, planMd.
"use strict";
// 3.454.2 (Kevin's poster: "the AI assistant timed out on all three attempts"): an app action may ask an LLM (the ✨ Assistant) or build a
// whole design - 60 s was too short for a 27B model; 5 minutes (a page that never answers still frees the step)
const APP_WAIT = 5 * 60000;
const fs = require("fs");
const path = require("path");

const MAX_PLAN = 12, STEP_TOOLS = 6, KEEP_RUNS = 20;
const RUNS = new Map(); let seq = 0;

/* ------------------------------------------------------------------ pure */
/** the plan in an LLM's reply -> [{do, check}] (JSON {"steps": [...]} / [...], or numbered lines "1. … | check: …") */
function parsePlan(text) {
  const s = String(text || "");
  const tidy = (x) => String(x == null ? "" : x).replace(/\s+/g, " ").trim().slice(0, 400);
  const fromList = (arr) => arr.map((st) => typeof st === "string" ? split(st) : st && typeof st === "object"
    ? { do: tidy(st.do || st.step || st.action || st.what || st.text), check: tidy(st.check || st.verify || st.done_when || "") } : null)
    .filter((x) => x && x.do).slice(0, MAX_PLAN);
  function split(line) {
    const m = /^(.*?)(?:\s*[|—–-]+\s*|\s*[;(]\s*)(?:check|verify|done when|so that)\s*[:=]?\s*(.+?)\)?\s*$/i.exec(line);
    return m ? { do: tidy(m[1]), check: tidy(m[2]) } : { do: tidy(line), check: "" };
  }
  const j = /```(?:json)?\s*([\s\S]*?)```/i.exec(s), raw = j ? j[1] : s;
  for (const cand of [raw, (/\{[\s\S]*\}/.exec(raw) || [""])[0], (/\[[\s\S]*\]/.exec(raw) || [""])[0]]) {
    if (!cand) continue;
    try { const v = JSON.parse(cand); const L = Array.isArray(v) ? v : v && (v.steps || v.plan); if (Array.isArray(L)) { const out = fromList(L); if (out.length) return out; } } catch (e) { /* not JSON */ }
  }
  const lines = s.split(/\r?\n/).map((l) => /^\s*(?:\d{1,2}[.)]|[-*•])\s+(.+)$/.exec(l)).filter(Boolean).map((m) => m[1].replace(/\*\*/g, ""));
  return fromList(lines);
}
/** a goal that changes / makes a WEBSITE (not a poster that names one: "… website tigerart.com.au" goes ON it) (pure) */
function siteJob(goal) {
  const from = require("./designTheme").siteOf(goal);
  let t = String(goal || "").replace(/["“][^"”]*["”]/g, " ");
  if (from) t = t.replace(/\b(?:the\s+|my\s+|our\s+)?(?:web\s*site|web\s*page)\b/gi, " ");
  t = t.replace(/\bweb\s*site(?:['’]s)?\s*:?\s*(?:(?:address|url|link|is|at)\b|(?:https?:\/\/|www\.)?[\w-]+\.[a-z]{2,}\S*)/gi, " ");
  const W = "(?:web\\s*sites?|web\\s*pages?|home\\s*page|landing\\s*page|site_\\w+)";
  if (!new RegExp("\\b" + W + "\\b", "i").test(t)) return false;
  if (!require("./designBrief").kindOf(t)) return true;
  return new RegExp("\\b(?:add|update|change|edit|fix|replace|remove|rewrite|put|insert|improve|move|new)\\b[^.]{0,80}\\b" + W, "i").test(t) || new RegExp("\\b(?:make|build|create|design)\\s+(?:me\\s+|us\\s+)?(?:an?\\s+|the\\s+|my\\s+|our\\s+|new\\s+)*(?:[\\w-]+\\s+){0,2}" + W, "i").test(t);
}
/** a goal that is a box / package - "a box for my business cards" is one, "a poster for our packaging firm" is not (pure) */
function boxJob(goal) {
  const t = String(goal || "").replace(/["“][^"”]*["”]/g, " "); if (!require("./boxBrief").isBox(t)) return false;
  const at = t.search(/\b(?:box(?:es)?|cartons?|packag(?:e|es|ing)|mailer|dieline|sleeve)\b/i), DB = require("./designBrief");
  const p = DB.kindOfAll.map(([, re]) => t.search(re)).filter((i) => i >= 0); if (!p.length) return true;
  return at >= 0 && (at < Math.min(...p) || /\b(?:cards?|gift|label|menu|poster)\s+(?:box(?:es)?|packaging)\b/i.test(t));
}
/** 3.445.0: bitGen's own plan for a design / print job when a small model's plan cannot be read (Tim: GLM 4.7 Flash) - pure */
function fallbackPlan(goal, tools) {
  const g = String(goal || ""), T = tools || {}, DB = require("./designBrief");
  // 3.457.0: a site the pictures come FROM ("with the pictures from tigerart.com.au") is no website job (lib/designTheme.js siteOf)
  const from = require("./designTheme").siteOf(g);
  if (siteJob(g)) return [];
  // 3.528.0: a box has its own steps too (its plan was the model's alone: one it could not write = "no plan I could read")
  if (T.editor_box && boxJob(g)) return [{ do: "editor_box with the whole request: " + g.slice(0, 380), check: "the dieline and every panel (editor_state)", direct: { tool: "editor_box", args: { brief: g } } }];
  if (!T.editor_design || !(DB.kindOf(g) || /\b(poster|flyer|leaflet|brochure|card|banner|invitation|invite|certificate|menu|thumbnail|cover|social (?:media )?post|story|sign)s?\b/i.test(g))) return [];
  // each step also says which tool to run with what (direct) - so a model whose tool calls fail still gets the job done
  const words = DB.wordsOf(g).slice(0, 20), size = DB.sizeOfBrief(g, DB.kindOf(g));
  const steps = from && T.design_gather ? [{ do: "design_gather - the pictures and videos from " + from + ", each looked at", check: "the pictures are listed with what each shows", direct: { tool: "design_gather", args: { site: from, optional: true } } }] : [];
  steps.push({ do: "editor_design with the whole request: " + g.slice(0, 380), check: "every part is on its own layer and the background is generated (editor_state)", direct: { tool: "editor_design", args: { brief: g } } });
  if ((/\b(print(?:ed|ing|er|s)?|pdf|a[0-7]\b|dl\b|bleed)/i.test(g) || (size && size.dpi)) && T.editor_proof && T.editor_print_pdf) {
    steps.push({ do: "editor_proof the design (every word from the brief on it, text in the safe zone, type big enough, readable over the background) and fix what it finds", check: "the proof shows no problems", direct: { tool: "editor_proof", args: { words } } });
    steps.push({ do: "editor_print_pdf - the print PDF with 3 mm bleed and crop marks", check: "the PDF's address is given", direct: { tool: "editor_print_pdf", args: {} } });
  }
  return steps;
}
/** 3.529.0 (Tim: "can we make him edit his last job?"): the steps of a change to a piece that is there - the change, then (a piece for print, or a PDF asked
 *  for) the proof and its print PDF again (pure) */
function editPlan(e, tools) {
  const T = tools || {}, x = e || {}, ch = String(x.changes || "").trim();
  // 3.539.0 (Tim: "kevin should also be able to work on slides and be creative"): the presentation that is open, or a new one (lib/slideAgentTools.js)
  if (x.app === "slides") return !T.slides_design ? [] : [x.mode === "open" ? { do: `slides_edit "${x.title || "the open presentation"}": ${ch.slice(0, 380)}`, check: "only what was asked is different", direct: { tool: "slides_edit", args: { changes: ch } } }
    : { do: "slides_design with the whole request: " + ch.slice(0, 380), check: "every slide has a look of its own", direct: { tool: "slides_design", args: { brief: ch } } }];
  if (!T.editor_edit) return [];
  const PRINT = () => (T.editor_proof && T.editor_print_pdf ? [{ do: "editor_proof the piece (text in the safe zone, type big enough, readable) and fix what it finds", check: "the proof shows no problems", direct: { tool: "editor_proof", args: { words: [] } } }, { do: "editor_print_pdf - the print PDF with 3 mm bleed and crop marks", check: "the PDF's address is given", direct: { tool: "editor_print_pdf", args: {} } }] : []);
  if (x.mode === "into" && x.doc && x.size) return [{ do: `editor_design on the page that is open ("${x.title}"): ${ch.slice(0, 380)}`, check: "every part is on its own layer of that page (editor_state)", direct: { tool: "editor_design", args: { brief: ch, into: Object.assign({ doc: x.doc }, x.size) } } }].concat(x.print ? PRINT() : []);
  if (x.doc) return [{ do: ch ? `editor_edit "${x.title}", the document that is open: ${ch.slice(0, 380)}` : `open "${x.title}"`, check: "only what was asked is different", direct: { tool: "editor_edit", args: { changes: ch, doc: x.doc, title: x.title, idea: x.idea || "", id: x.id || undefined, bgi: x.id ? undefined : x.bgi || undefined } } }].concat(x.print ? PRINT() : []);
  const steps = [{ do: ch ? `editor_edit "${x.title || "the last piece"}": ${ch.slice(0, 380)}` : `open "${x.title || "the last piece"}"`, check: "only what was asked is different", direct: { tool: "editor_edit", args: { changes: ch, id: x.id || undefined, bgi: x.id ? undefined : x.bgi } } }];
  if ((x.print || /\b(?:pdf|print)\b/i.test(ch)) && T.editor_proof && T.editor_print_pdf) steps.push({ do: "editor_proof the piece again (text in the safe zone, type big enough, readable) and fix what it finds", check: "the proof shows no problems", direct: { tool: "editor_proof", args: { words: [] } } }, { do: "editor_print_pdf - its print PDF made again", check: "the PDF's address is given", direct: { tool: "editor_print_pdf", args: {} } });
  return steps;
}
/** what a design tool's answer says about the piece, kept for the worker's own look (r.piece) and turned into lines (pure) */
function learn(piece, tool, res) {
  const p = piece || {}, v = res || {};
  if (tool === "editor_design" || tool === "editor_box") { p.design = { size: v.size, pages: v.pages, layout: v.layout || "", theme: v.theme || "", pictures: (v.generating || []).map((x) => x.layer).concat((v.placed || []).map((x) => x)) }; if (v.box) p.box = v.box; delete p.proof; delete p.pdf; }
  if (tool === "editor_edit") { p.design = { size: v.size, pages: v.pages, layout: "", theme: "", pictures: (v.generating || []).map((y) => y.layer).concat(v.placed || []) }; p.edit = { did: [].concat(v.did || []), left: v.left || [], layers: v.layers || [] }; p.bgi = v.bgi || p.bgi; if (v.doc) p.doc = v.doc; delete p.proof; delete p.pdf; }
  if (tool === "editor_design" || tool === "editor_box") p.bgi = v.bgi || "";
  if (tool === "slides_design" || tool === "slides_edit") p.slides = v;
  if (tool === "editor_proof") p.proof = { still: v.still || [], fixed: v.fixed || [], checks: v.checks || [], texts: v.texts || [], page: v.page };
  if (tool === "editor_print_pdf") p.pdf = { file: v.file, page: v.page, missing: v.missing || [] };
  return p;
}
function facts(piece) {
  const p = piece || {}, out = [];
  if (p.design) out.push(`- the page: ${(p.design.size || []).join(" × ")} px${(p.design.pages || []).length > 1 ? ", " + p.design.pages.join(" + ") : ""}${p.proof && p.proof.page ? ` (${p.proof.page.wmm} × ${p.proof.page.hmm} mm)` : ""}`);
  if (p.design && p.design.pictures.length) out.push("- AI / placed pictures: " + p.design.pictures.map(String).join(", "));
  if (p.edit) out.push("- changed: " + p.edit.did.join("; ") + (p.edit.left.length ? " (NOT done: " + p.edit.left.join("; ") + ")" : ""));
  if (p.edit && !p.proof) for (const t of p.edit.layers.filter((l) => l.type === "text" && !l.hidden).slice(0, 24)) out.push(`- text ${t.page ? t.page + " / " : ""}${t.name}: "${String(t.text).replace(/\s+/g, " ")}" (${t.pt} pt, ${t.color})`);
  if (p.box) out.push(`- the box: ${p.box.style || ""} ${p.box.L} × ${p.box.W} × ${p.box.H} mm`);
  if (p.proof) {
    for (const t of p.proof.texts.slice(0, 24)) out.push(`- text ${t.page ? t.page + " / " : ""}${t.name}: "${t.text}" (${t.pt} pt printed)`);
    out.push("- the proof: " + (p.proof.still.length ? "still to fix: " + p.proof.still.join("; ") : "nothing left to fix") + (p.proof.checks.length ? " (" + p.proof.checks.join("; ") + ")" : ""));
  }
  if (p.pdf) out.push(`- the print PDF is made: ${p.pdf.file}${p.pdf.page ? ` (${p.pdf.page.wmm} × ${p.pdf.page.hmm} mm)` : ""}`);
  return out;
}
/** the step's last word on itself: DONE: … / FAILED: … ({ok, said, checked}); no verdict = done, not checked */
function stepVerdict(text) {
  const s = String(text || "").trim();
  const f = /(?:^|\n)\s*\**\s*FAILED\b\**\s*[:\-–]?\s*([^\n]*)/i.exec(s);
  const d = /(?:^|\n)\s*\**\s*DONE\b\**\s*[:\-–]?\s*([^\n]*)/i.exec(s);
  if (f && (!d || f.index > d.index)) return { ok: false, said: (f[1] || "it did not work").trim().slice(0, 500), checked: true };
  if (d) return { ok: true, said: (d[1] || "done").trim().slice(0, 500), checked: true };
  return { ok: true, said: s.replace(/\s+/g, " ").slice(0, 300) || "done", checked: false };
}
/** the planning call's messages: the goal + the tools there are (names and what each does) */
function planMessages(goal, tools, notes, o) {
  const T = Object.entries(tools || {}).map(([n, t]) => `- ${n}: ${String(t.about || "").slice(0, 160)}`).join("\n");
  const msgs = [
    { role: "system", content: "You plan work in bitGen Studio (a local AI studio: an image editor, a 3D Sketcher, video / picture generation, a timeline) "
      + "for the user's goal. You do not do the work now - you write the PLAN a worker will follow one step at a time with these tools:\n" + T
      + `\n\nReply with ONLY JSON: {"steps": [{"do": "<one concrete action with the tool and values to use>", "check": "<what to look at afterwards to know it worked>"}]}`
      + `\nAt most ${MAX_PLAN} steps, usually 2-6. One action per step, in order. Use only what the tools can do; if the goal needs something they cannot, `
      + "make the last step say what the user must do themselves. Never plan printing, laser jobs or sending anything to a machine unless the goal asks for it "
      + "(those always wait for the user's approval)." + require("./aboutYou").block()
      + (tools && tools.editor_design ? " For a poster, flyer, business card, banner, social post, invitation, certificate, menu or thumbnail plan ONE step: editor_design with the user's whole request and every detail (it designs and builds every layer and generates the background), then a step to check the editor's state." : "")   // 3.349.0
      // 3.434.0 (Tim: "kevins first job"): a piece FOR PRINT is proofed and made into the print file - nothing is printed or sent
      + (tools && tools.editor_proof && tools.editor_print_pdf ? " When the piece is for PRINT (a poster, flyer, business card, invitation, certificate or menu to print - or the user says print, printer, A3, A4, A2, A5) plan these steps: 1. editor_design (the whole request, the paper size); 2. editor_proof with words = every exact word, name, date, time, place and price the user gave (wait until the AI pictures are in - proof again if it says they are still coming); 3. if it lists anything still to fix: fix it (editor_layer text for a missing word, at a sensible x / y / size) and editor_proof again; 4. editor_print_pdf. Then say what was checked and fixed and where the print PDF is - the user checks it; never print or send it." : "")
      // 3.440.0 (Tim: "we'll keep kevin to editing local websites in the project"): a LOCAL website in the project - read, change, check
      + (tools && tools.site_write ? " For a change to a WEBSITE (update / add a page / change the text, colours or layout of a site) plan: 1. site_list (which "
        + "local website, its files), 2. site_read the file(s) to change, 3. site_edit each change (the exact old text -> the new; site_write only for a NEW page - only what the brief asks, the rest stays as it is), "
        + "4. site_check (titles, headings, phones, alt text, broken links) and fix what it finds. Only the project's LOCAL websites can be changed - never a live site "
        + "on the internet; if there is no local copy, the last step says so (or site_new makes a new site when that is what was asked)." : "")
      + (tools && tools.editor_edit ? " For a CHANGE to a piece that was already designed (its words, colours, sizes, something added or taken out) plan ONE step: editor_edit with every change in the user's words - never editor_design, which makes a new one." : "")   // 3.529.0
      // 3.457.0 🌐: pictures / a theme FROM a site the user named; "the same as the last poster" is editor_design's own (it remembers each piece)
      + (tools && tools.design_gather ? " When the user wants pictures, videos or the look of a WEBSITE they name used in a design, plan design_gather (that site) first, then editor_design with the whole brief (it uses those pictures and colours). A brief that says the same as / like the last poster (or business card …) goes to editor_design as it is - it keeps that piece's colours, fonts and pictures." : "")
      + (tools && tools.editor_box ? " For a box, carton, product package, gift box, tray or sleeve plan ONE step: editor_box with the user's whole request (it picks the box style and size, makes the dieline in the Sketcher, opens it in the image editor and designs every panel the right way up, generating the pictures), then a step to check the editor's state (its box: the panels)." : "") },   // 3.360.0
    { role: "user", content: "GOAL: " + String(goal || "").slice(0, 4000) + (notes && notes.length ? "\nNOTES FROM THE USER: " + notes.join(" / ") : "") },
  ];
  // 3.442.0 📒: a recipe that worked for a similar goal (lib/goalRecipes.js) - the plan starts from it
  if (o && o.recipe) msgs[0].content += require("./goalRecipes").hint(o.recipe);
  return msgs;
}
/** one step's messages (the plan so far is the memory - the model gets only what it needs for this step) */
function stepMessages(goal, plan, i, o) {
  const st = plan[i], x = o || {};
  const done = plan.slice(0, i).map((p, k) => `${k + 1}. ${p.do} -> ${p.status === "done" ? "done: " + (p.said || "") : p.status}`).join("\n");
  return [
    { role: "system", content: "You are carrying out ONE step of a plan for the user's goal in bitGen Studio. Do this step with the tools, "
      + "then CHECK it (read the state with a state tool - do not assume), then reply with ONE line:\nDONE: <what you saw that shows it worked>\n"
      + "or\nFAILED: <why, in a sentence>\nDo nothing beyond this step. Never print or send anything to a machine unless this step says so - the user is asked first." + require("./aboutYou").block() },
    { role: "user", content: `GOAL: ${String(goal).slice(0, 2000)}\n${done ? "STEPS DONE SO FAR:\n" + done + "\n" : ""}`
      + `NOW STEP ${i + 1} of ${plan.length}: ${st.do}\nCHECK: ${st.check || "look at the result"}`
      + (x.retry ? `\nTHE LAST TRY FAILED: ${x.retry} - try once more another way.` : "")
      + (x.notes && x.notes.length ? "\nNOTES FROM THE USER (follow them): " + x.notes.join(" / ") : "") },
  ];
}
/** plan.md - the run as you read it */
function planMd(r) {
  const mark = { done: "✓", failed: "✗", doing: "…", todo: " ", skipped: "–" };
  return `# 🎯 ${r.goal}\n\n${new Date(r.started).toISOString()} · ${r.status}${r.llm ? " · " + r.llm : ""}\n\n`
    + r.plan.map((p, i) => `${i + 1}. [${mark[p.status] || " "}] ${p.do}${p.check ? "\n   check: " + p.check : ""}${p.said ? "\n   → " + p.said : ""}`
      + (p.tools && p.tools.length ? "\n   tools: " + p.tools.map((t) => t.tool + (t.ok ? "" : " (✗)")).join(", ") : "")).join("\n")
    + (r.council && r.council.length ? "\n\n## 🏛 Council\n" + r.council.map((t) => `- **${t.who}** (${t.role}): ${String(t.text).replace(/\n/g, " / ")}`).join("\n") : "")
    + (r.notes.length ? "\n\nNotes: " + r.notes.join(" / ") : "") + (r.summary ? "\n\n" + r.summary : "") + "\n";
}

/* ------------------------------------------------------------------ the loop */
function runDir(core, project, started) {
  try {
    const base = path.join(core.projDir(project || core.getProject()), "agent", "runs");
    const d = path.join(base, new Date(started).toISOString().replace(/[:.]/g, "-").slice(0, 19));
    fs.mkdirSync(d, { recursive: true });
    return d;
  } catch (e) { return ""; }
}
function save(r) {
  if (!r.dir) return;
  try { fs.writeFileSync(path.join(r.dir, "plan.md"), planMd(r)); } catch (e) { /* the run goes on */ }
}
function logLine(r, entry) {
  if (!r.dir) return;
  try { fs.appendFileSync(path.join(r.dir, "log.jsonl"), JSON.stringify(Object.assign({ t: Date.now() }, entry)) + "\n"); } catch (e) { /* fine */ }
}
/** the tools a goal may use (for the plan's list) - the same set the step turns get */
function toolsFor(o) {
  const LA = require("./llmAgent");
  const t = Object.assign({}, o.web ? LA.TOOLS : {}, require("./appActions").TOOLS, require("./editorAgentTools").TOOLS, require("./sketchAgentTools").TOOLS, require("./siteAgentTools").TOOLS, require("./slideAgentTools").TOOLS);   // 3.440.0: 🌐
  if (o.files) Object.assign(t, require("./agentTools").TOOLS);
  if (o.ue) Object.assign(t, require("./ueAgentTools").TOOLS);
  return t;
}
async function run(core, r, o) {
  const complete = o.complete || ((opts) => require("./llmChat").complete(core, opts));
  const turn = o.turn || ((opts) => require("../routes/webSearch").chatTurn(core, opts));
  const upd = () => { r.at = Date.now(); save(r); };
  if (!Array.isArray(r.self)) r.self = [];
  try {
    // PLAN
    r.status = "planning"; upd();
    let plan;
    // 3.442.0 📒: a recipe of a similar goal that worked (lib/goalRecipes.js) - the plan starts from it (o.recipe === false: not)
    const own = o.edit ? editPlan(o.edit, toolsFor(o)) : o.char && !(o.council && o.council.planner) ? fallbackPlan(r.goal, toolsFor(o)) : [];   // 3.445.0: a character's design / print job
    const rec = o.recipe === false || own.length ? null : require("./goalRecipes").find(r.goal, { char: r.char });   // 3.528.0: the card said "started from the recipe" when bitGen's own steps ran
    if (rec) { r.recipe = { name: rec.name, score: rec.score }; logLine(r, { kind: "recipe", name: rec.name, score: rec.score }); upd(); }
    if (own.length) { plan = own; logLine(r, { kind: "plan-builtin", why: "a design job - bitGen's own steps, each tool run directly" }); }
    else if (o.council && o.council.planner && o.council.critic) {          // 3.343.0: 🏛 the council plans it (lib/goalCouncil.js)
      const cp = await require("./goalCouncil").plan(core, { goal: r.goal, tools: toolsFor(o), notes: r.notes, planner: o.council.planner, critic: o.council.critic,
        rounds: o.council.rounds, project: r.project || undefined, complete: o.complete, recipe: rec });
      r.council = cp.talk; plan = cp.plan; logLine(r, { kind: "council", talk: cp.talk, llms: cp.llms });
    } else {
      const p = await complete({ messages: planMessages(r.goal, toolsFor(o), r.notes, { recipe: rec }), temperature: 0.3, max_tokens: 1200, llm_file: o.llm_file });
      if (!p || !p.ok) throw new Error("the LLM could not plan it" + (p && p.error ? " - " + p.error : ""));
      plan = parsePlan(p.text);
    }
    if (!plan.length) { plan = fallbackPlan(r.goal, toolsFor(o)); if (plan.length) logLine(r, { kind: "plan-fallback", why: "the LLM's plan could not be read - bitGen's own plan for this kind of job" }); }   // 3.445.0
    // 3.528.0: a character's own job (a website change) whose plan its model could not write: the whole job as one step, with its tools
    if (!plan.length && (o.char || o.who)) { plan = [{ do: r.goal.slice(0, 400), check: "it is done - look at the result with a state / check tool" }]; logLine(r, { kind: "plan-fallback", why: "the LLM's plan could not be read - the job as one step" }); }
    if (!plan.length) throw new Error("the LLM did not give a plan I could read");
    r.plan = plan.map((s) => Object.assign(s, { status: "todo", said: "", tools: [] }));
    logLine(r, { kind: "plan", steps: r.plan.map((s) => ({ do: s.do, check: s.check })) });
    r.status = "running"; upd();
    const site = siteJob(r.goal);                                          // 3.528.0: a page is written whole - more room, more tools a step
    if (r.noted == null) r.noted = 0; r.piece = r.piece || {};
    // ACT + CHECK, one step at a time - step(i) -> "done" | "failed" | "stopped" (3.441.0: a function, so a self-review's fix step runs the same way)
    const step = async (i) => {
      const st = r.plan[i];
      let retry = "";
      for (let attempt = 0; attempt < 2; attempt++) {
        if (r.stopReq) { st.status = "skipped"; r.plan.slice(i + 1).forEach((x) => { x.status = "skipped"; }); return "stopped"; }
        st.status = "doing"; r.current = i; upd();
        if (st.direct) {                                                   // 3.445.0: the tool itself, no model in between
          const args = Object.assign({}, st.direct.args);
          // 3.528.0: a note sent before the design is made goes into its brief (✎ Note did nothing on these steps)
          if (st.direct.tool === "editor_edit" && args.changes && r.notes.length > r.noted) { args.changes += ". " + r.notes.slice(r.noted).join(". "); st.direct.args.changes = args.changes; r.noted = r.notes.length; }
          if (args.brief && r.notes.length > r.noted) { args.brief += "\nTim also said (follow it): " + r.notes.slice(r.noted).join(" / "); r.noted = r.notes.length; }
          const ctx = { core, llm_file: o.llm_file || "", app: o.appRun || ((d) => require("./agentTools").ask(d, APP_WAIT, o.owner)), ask: o.ask, appDone: [], stopped: () => r.stopReq, project: r.project || undefined, complete: o.complete };
          try {
            const T = toolsFor(o)[st.direct.tool]; if (!T) throw new Error("no tool " + st.direct.tool);
            const res = await T.run(args, ctx); st.res = res; learn(r.piece, st.direct.tool, res);
            st.tools.push({ tool: st.direct.tool, ok: true, detail: (ctx.appDone || []).join(" · ").slice(0, 300) });
            st.status = "done"; st.said = (ctx.appDone || []).join(" · ") || "done"; logLine(r, { kind: "step", n: i + 1, attempt: attempt + 1, ok: true, direct: st.direct.tool, said: st.said }); upd(); return "done";
          } catch (e) {
            const why = String((e && e.message) || e); st.tools.push({ tool: st.direct.tool, ok: false, detail: why.slice(0, 300) }); st.said = why; retry = why;
            logLine(r, { kind: "step", n: i + 1, attempt: attempt + 1, ok: false, direct: st.direct.tool, said: why }); if (args.brief && args.brief !== st.direct.args.brief) st.direct.args.brief = args.brief; continue;
          }
        }
        const out = await turn({ messages: stepMessages(r.goal, r.plan, i, { retry, notes: r.notes }), temperature: 0.3, max_tokens: site ? 6000 : 1500, llm_file: o.llm_file,
          complete: o.complete, web: !!o.web, files: !!o.files, app: true, ue: !!o.ue, appState: o.app_state || null, maxSteps: site ? STEP_TOOLS * 2 : STEP_TOOLS, ask: o.ask, skills: false, owner: o.owner, stopped: () => r.stopReq,   // 3.605.0: ⏹ ends the step that is running, not only the next one
          onStep: (s) => { st.tools.push(s); upd(); } });
        if (out && Array.isArray(out.steps)) for (const s of out.steps) if (!st.tools.includes(s)) st.tools.push(s);
        if (r.stopReq && (!out || !out.ok || out.stopped)) { st.status = "skipped"; r.plan.slice(i + 1).forEach((x) => { x.status = "skipped"; }); return "stopped"; }   // 3.605.0: "stopped after 3 steps" is not an answer that says it is done
        const v = out && out.ok ? stepVerdict(out.text) : { ok: false, said: (out && out.error) || "the LLM did not answer", checked: true };
        logLine(r, { kind: "step", n: i + 1, attempt: attempt + 1, ok: v.ok, checked: v.checked, said: v.said, tools: (out && out.steps) || [] });
        if (v.ok) { st.status = "done"; st.said = v.said + (v.checked ? "" : " (not checked)"); upd(); return "done"; }
        st.said = v.said; retry = v.said;
      }
      if (r.stopReq) { st.status = "skipped"; r.plan.slice(i + 1).forEach((x) => { x.status = "skipped"; }); return "stopped"; }   // 3.528.0: ⏹ in the middle of a step is a stop, not a failure
      st.status = "failed"; upd(); return "failed";
    };
    const put = (at, steps) => r.plan.splice(at, 0, ...steps.map((x) => Object.assign(x, { status: "todo", said: "", tools: [], self: true })));
    // 3.529.0: a change to the piece this goal made goes through editor_edit (it sees every layer) - not a model turn with single layer commands
    const change = (what, label) => ({ do: label, check: "only that is different", soft: true, direct: { tool: "editor_edit", args: { changes: what, bgi: r.piece.bgi || undefined, doc: r.piece.bgi ? undefined : r.piece.doc, inner: true } } });
    // 3.528.0: the proof and the print PDF made again after a change (the PDF Tim opened was the one from BEFORE Kevin's own fix)
    const again = () => { const D = (t) => r.plan.find((x) => x.direct && x.direct.tool === t && x.status === "done"), p = D("editor_proof"), d = D("editor_print_pdf");
      return d ? [p, d].filter(Boolean).map((x) => ({ do: x === d ? "editor_print_pdf - the print PDF made again with the change in it" : "editor_proof the piece again after the change", check: x.check, soft: true, direct: { tool: x.direct.tool, args: Object.assign({}, x.direct.args) } })) : []; };
    for (let i = 0; i < r.plan.length; i++) {
      const got = await step(i), st = r.plan[i];
      if (got === "failed" && st.soft) continue;
      if (got === "done" && st.direct && !r.stopReq) {
        // words of Tim's the proof did not find: added (his model, one step), then proofed again - before the PDF, not after
        const miss = st.direct.tool === "editor_proof" && !r.wordFix && st.res && (st.res.missing || []).length ? st.res.missing : [];
        if (miss.length) {
          r.wordFix = true; const z = (r.piece.design && r.piece.design.size) || [];
          put(i + 1, [(r.piece.bgi || r.piece.doc) && toolsFor(o).editor_edit ? change(`Add these words, they are missing: ${miss.map((w) => `"${w}"`).join(", ")} - in a free part of the page`, "Add the missing words: " + miss.map((w) => `"${w}"`).join(", ")) : { do: `Add the missing words to the piece in the image editor: ${miss.map((w) => `"${w}"`).join(", ")} - editor_state first, then editor_layer {action: "text", text, x, y, size, color} for each, in a free part of the page${z.length ? ` (${z[0]} × ${z[1]} px; a small line is about ${Math.round(z[1] * 0.028)} px)` : ""}`, check: "each is a text layer now (editor_state)", soft: true },
            { do: "editor_proof the piece again after the change", check: st.check, soft: true, direct: { tool: "editor_proof", args: Object.assign({}, st.direct.args) } }]);
        }
        // a note sent after the design was made: its own step, then the proof / PDF again when they were already done
        if (r.notes.length > r.noted) {
          const n = r.notes.slice(r.noted); r.noted = r.notes.length;
          put(i + 1, [r.piece.slides ? { do: "Tim's note: " + n.join(" / "), check: "it is changed", soft: true, direct: { tool: "slides_edit", args: { changes: n.join(". ") } } } : (r.piece.bgi || r.piece.doc) && toolsFor(o).editor_edit ? change(n.join(". "), "Tim's note: " + n.join(" / ")) : { do: "Do what Tim's note says, on the piece open in the image editor: " + n.join(" / "), check: "it is changed (editor_state)", soft: true }].concat(again()));
        }
      }
      if (got === "stopped") { r.status = "stopped"; upd(); return r; }
      if (got === "failed") { r.plan.slice(i + 1).forEach((x) => { x.status = "skipped"; }); r.status = "failed"; r.summary = `Stopped at step ${i + 1}: ${r.plan[i].said}`; upd(); return r; }
    }
    // 3.441.0 🔍 (Tim: "kevin critiquing his own work"): the worker looks over his own work before "done" (lib/selfReview.js) - a FIX is one
    // more step, then one more look; at most SR.ROUNDS fix rounds. A character's goal (o.who) always; o.self asks for it on any goal.
    const SR = require("./selfReview");
    // 3.539.0: what he does on Tim's own document (or on slides) is what Tim asked for and no more - his own second thoughts never change it
    const tims = !!(o.edit && (o.edit.app === "slides" || (o.edit.doc && !o.edit.bgi && o.edit.mode !== "into")));
    if (SR.wanted(o) && !tims) {
      for (let round = 0; round <= SR.ROUNDS; round++) {
        if (r.stopReq) break;
        r.status = "reviewing"; r.current = -1; upd();
        const ev = SR.evidence(r.started, r.project || undefined, facts(r.piece));
        const v = await SR.look(core, { goal: r.goal, plan: r.plan, evidence: ev, who: r.who, char: r.char, llm_file: o.llm_file, project: r.project || undefined, round, complete: o.complete });
        const who = r.who || "the worker";
        r.self.push({ round, ok: v.ok, said: v.said, problems: v.problems, sites: ev.sites.map((x) => ({ site: x.site, ok: x.ok, problems: x.problems.length })) });
        r.council = (r.council || []).concat([{ who, role: "looks over own work", text: v.text || v.said }]);
        logLine(r, { kind: "self", round, ok: v.ok, said: v.said, evidence: ev.sites });
        SR.remember(r.char || r.who, r.goal, v.text || v.said, r.project || undefined);
        r.selfOk = v.ok;
        if (v.ok !== false || round === SR.ROUNDS) break;
        r.plan.push(Object.assign(r.piece.bgi && r.piece.design && toolsFor(o).editor_edit ? Object.assign(change(v.problems.join(". "), SR.fixStep(v.problems).do), { self: true }) : SR.fixStep(v.problems), { status: "todo", said: "", tools: [] }));
        r.status = "running"; upd();
        const got = await step(r.plan.length - 1);
        if (got !== "done") { r.selfOk = false; break; }
        for (const x of again()) { put(r.plan.length, [x]); r.status = "running"; upd(); if ((await step(r.plan.length - 1)) === "stopped") break; }
      }
    }
    r.status = "done";
    r.summary = r.plan.map((s, i) => `${i + 1}. ${s.do} - ${s.said}`).join("\n")
      + (r.self.length ? `\n🔍 ${r.who || "the worker"} looked over the work: ` + (r.selfOk === true ? "happy with it - " : r.selfOk === false ? "still to fix - " : "") + r.self[r.self.length - 1].said : "");
    if (o.council && o.council.critic) {                                 // 3.343.0: 🏛 the critic's last word - is the goal met?
      try { const v = await require("./goalCouncil").review(core, { goal: r.goal, plan: r.plan, critic: o.council.critic, project: r.project || undefined, complete: o.complete });
        r.council = (r.council || []).concat(v.talk); r.verdict = v.ok; if (v.talk.length) r.summary += `\n🏛 ${v.talk[0].who}: ${v.talk[0].text}`; } catch (e) { /* the work is done anyway */ }
    }
    upd(); return r;
  } catch (e) {
    r.status = "failed"; r.summary = String((e && e.message) || e); upd(); return r;
  } finally {
    r.ended = Date.now(); r.current = -1; save(r); logLine(r, { kind: "end", status: r.status, summary: r.summary });
  }
}
/** a new goal, run in the background -> {id} (the page polls view(id)) */
function start(core, o) {
  const goal = String((o && o.goal) || "").trim();
  if (!goal) throw Object.assign(new Error("say what you want done"), { status: 400 });
  for (const r of RUNS.values()) if (!r.ended) throw Object.assign(new Error("a goal is already running - stop it first (⏹)"), { status: 409 });
  const started = Date.now(), id = "g" + started.toString(36) + (++seq);
  let project = ""; try { project = core.getProject(); } catch (e) { project = ""; }
  const r = { id, goal: goal.slice(0, 4000), who: String(o.who || "").slice(0, 80), char: String(o.char || o.who || "").slice(0, 120), self: [], selfOk: null, status: "starting", plan: [], notes: [], council: [], verdict: null, current: -1, started, at: started, ended: 0, summary: "", llm: String(o.llm_file || ""), project, stopReq: false };
  r.dir = o.dir === undefined ? runDir(core, project, started) : o.dir;
  RUNS.set(id, r);
  while (RUNS.size > KEEP_RUNS) RUNS.delete(RUNS.keys().next().value);
  const owner = { id: "goal:" + id, from: r.who || "the 🎯 goal" }, ask = o.ask || ((d) => require("./agentTools").ask(d, 0, owner));   // 3.605.0: its questions are its own
  const p = run(core, r, Object.assign({}, o, { ask, owner }));
  r.done = p;
  return { ok: true, id };
}
const pub = (r) => r && { id: r.id, goal: r.goal, who: r.who || "", char: r.char || "", self: r.self || [], selfOk: r.selfOk == null ? null : r.selfOk,
  recipe: r.recipe || null, kept: r.kept || "", keepable: r.ended ? require("./goalRecipes").keepable({ status: r.status, selfOk: r.selfOk, verdict: r.verdict, plan: r.plan }) : false, status: r.status, council: r.council || [], verdict: r.verdict == null ? null : r.verdict, current: r.current, started: r.started, ended: r.ended, summary: r.summary, notes: r.notes,
  dir: r.dir, plan: r.plan.map((p) => ({ do: p.do, check: p.check, status: p.status, said: p.said, self: !!p.self, tools: (p.tools || []).map((t) => ({ tool: t.tool, ok: t.ok, detail: t.detail })) })) };
/** 3.442.0: the goal was kept as a recipe (its card says so) */
function markKept(id, name) { const r = RUNS.get(String(id)); if (r) { r.kept = String(name || ""); logLine(r, { kind: "kept", name: r.kept }); } return !!r; }
function view(id) { const r = RUNS.get(String(id)); if (!r) throw Object.assign(new Error("no such goal"), { status: 404 }); return pub(r); }
function list() { return [...RUNS.values()].map(pub).reverse(); }
function stop(id) { const r = RUNS.get(String(id)); if (!r) return false; r.stopReq = true; try { require("./agentTools").cancelFor("goal:" + r.id, "the goal was stopped"); } catch (e) { /* none */ } return true; }
function note(id, text) { const r = RUNS.get(String(id)); const t = String(text || "").trim().slice(0, 600); if (!r || !t || r.ended) return false; r.notes.push(t); logLine(r, { kind: "note", text: t }); return true; }

module.exports = { MAX_PLAN, STEP_TOOLS, parsePlan, stepVerdict, planMessages, stepMessages, planMd, toolsFor, run, start, view, list, stop, note, RUNS, markKept, editPlan, fallbackPlan, siteJob, boxJob, learn, facts };
