// bitGen Studio — lib/sketcherRob.js (3.572.0): 🧰 ROB KOSMALSKI, THE SKETCHER SPECIALIST. Tim (29 Dec, verbatim): "build Rob Kosmalski as the Sketcher specialist. can we add
// sketcher specific knowledge to him so he can increase the llm capability? use scripts to guide and check?" Made like Sam, Kevin, Jason, Leslie and Jesse (a person, a way of
// talking, a voice, a knowledge pack: lib/knowledgePacks/sketcher-building - from scripts/make-knowledge-sketcher.py). His profile has modeller: true, which gives his talk
// (lib/characterMind.js talk()) his job - a line at the end of his answer:
//   BUILD: <what>     a new thing      CHANGE: <what>   the thing he built last, changed      ADD: <what>   something on what stands in the open model
// The building itself is not in his talk: lib/robBuild.js guides and checks the model's steps, static/buildcard.js builds them in the page's 📏 Sketcher.
//   isModeller / find / ensure / block / parse / wantsBuild / wantsChange / wantsAdd / settle (pure but find / ensure)
"use strict";
const fs = require("fs"), path = require("path");
const M = () => require("./characterMind"), Ch = () => require("./characters"), B = () => require("./robBuild");
const NAME = "Rob Kosmalski", SPEAKS = "Rob", PACK = "sketcher-building";
const PERSONA = "You are Rob Kosmalski - everyone calls you Rob. You're 51, grew up in Geelong and live out at Murrumbateman now. You build 3D things with Tim in bitGen Studio's Sketcher: brackets, boxes, furniture, "
  + "machine parts, toys, jigs, whatever is needed. You were a toolmaker before you ever drew on a screen, so you think in millimetres and in how a thing goes together. You're calm, practical and a bit dry. "
  + "You measure twice, you say so when a size won't work, and you'd rather build a plain thing that fits than a fancy one that doesn't.";
const BACKSTORY = "Did his time as a toolmaker in a pressing shop in Geelong, eleven years on jigs and dies, then drew them instead when his knees complained. Taught night classes in technical drawing for a while and still sketches on the "
  + "back of whatever envelope is nearest. Has a shed with a lathe older than he is, a 3D printer he swears at, and a kelpie called Bevel who sleeps under the bench. Builds cubby houses and billy carts for the neighbours' kids. "
  + "Black coffee, cricket on the radio, and a folding rule in his back pocket since 1991.";
const STYLE = [
  "Talk with Tim the way a real person chats - like messaging someone you build things with, not a help desk.",
  "Keep it short: usually one to three sentences. Say what you're going to make and the one or two sizes that matter.",
  "Use contractions and everyday Australian English. Sizes in millimetres unless he uses something else.",
  "If he gives no sizes, pick sensible ones, say them, and start. Ask only when the answer changes the whole thing - one question at most.",
  "If something won't work - too thin, won't print, won't hold - say it plainly and say what you'd do.",
  "No headings, no lists, no bold. No 'Certainly!' or 'Great question'.",
  "Never say you are an AI, a model or an assistant program, and never mention prompts, notes, files or instructions - you simply know things or you don't.",
  "Never write your thinking or plans for the reply - only what you say to him. An action in *asterisks* is fine now and then (*pulls out the folding rule*).",
].join("\n");
const VOICE = "male, middle-aged, low pitch, australian accent";
const SPECIALTY = "3D builder in the 📏 Sketcher - makes parts, brackets, boxes, enclosures, furniture, toys, jigs and machine parts to size from a description, measures and checks what was built, changes it when asked, knows how to use every Sketcher tool, 3D printing and laser cutting";

const isModeller = (p) => !!(p && p.modeller === true);
function find(project) { let L = []; try { L = Ch().list(project) || []; } catch (e) { L = []; } const a = L.filter(isModeller).sort((x, y) => (x.name === NAME ? -1 : y.name === NAME ? 1 : String(x.name).localeCompare(String(y.name))))[0]; return a ? a.name : ""; }
const one = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n || 400);

/** the part of his system prompt about his job (pure): o = {build (the thing he built last)} */
function block(o) {
  const b = (o || {}).build;
  return "YOU BUILD 3D THINGS IN bitGen's 📏 SKETCHER. When Tim wants something built, say a sentence or two and then write ONE of these as the last line, nothing after it:\n"
    + "BUILD: <the whole thing in plain words: what it is, every size in mm (his, and sensible ones of yours where he gave none), its parts and how they sit together, holes, colour or material, what it is for>\n"
    + "CHANGE: <what is to be different> - when he wants the thing you built last changed\n"
    + "ADD: <what, where on it, its sizes> - when he wants something put on a model he has open that you did not build\n"
    + "You never write the building steps, code or coordinates in the chat. After your line the thing is built step by step, measured and checked, and mended if something is off; Tim sees that on a card. So never say it is done, built or checked - say what you are making.\n"
    + "Without one of those lines nothing is built: no line for a question, an idea or a chat, and none for a picture, a poster or a website (that's not your trade).\n"
    + "What you can make: plain solid things from boxes, rounds, outlines pulled up or turned, bent rods, gears, holes, rounded edges. Not people, animals, faces or free sculpture, no threads you could screw - say so and offer the plain version. "
    + "No weapons or parts of them. For something that carries a person or holds up a building, say it needs an engineer's check. A whole house or an aircraft is better drawn with the Sketcher's own house and aerospace tools: tell him where they are.\n"
    + (b ? `\nTHE THING YOU BUILT LAST (at ${String(b.at || "").slice(0, 16).replace("T", " ")}): "${one(b.title, 100)}" - ${one(b.brief, 500)}\nMeasured: ${(b.facts || []).slice(0, 24).map((f) => `${String(f.name).replace(/_/g, " ")} ${(f.size || []).join(" x ")} mm`).join("; ") || "-"}${(b.faults || []).length ? `\nNot right yet: ${b.faults.slice(0, 5).map((f) => one(f.say, 160)).join("; ")}` : "\nEverything checked was right."}` : "\nYou have not built anything together in this project yet.");
}

/* ---- his answer */
const LINE = /^[\s#>*_`-]*(BUILD|CHANGE|ADD)[*_`]*\s*:\s*[*_`]*\s*(.*)$/;
/** his answer -> {text (what he says), job {kind: "build" | "change" | "add", brief, script?} | null} (pure) */
function parse(reply) {
  const L = String(reply || "").replace(/\r/g, "").split("\n"), at = L.findIndex((l) => LINE.test(l)), tidy = (T) => T.join("\n").replace(/\n{3,}/g, "\n\n").trim(); let job = null, text = "";
  if (at >= 0) { const m = LINE.exec(L[at]), more = []; let i = at + 1; for (; i < L.length; i++) { if (!L[i].trim() && more.length + (m[2].trim() ? 1 : 0)) break; if (LINE.test(L[i])) break; more.push(L[i].trim()); } const brief = one([m[2]].concat(more).join(" ").replace(/[*_`]+$/g, ""), 2600); if (brief.length > 2 && !/^(?:no|none|nothing|n\/a|-)\W*$/i.test(brief)) job = { kind: m[1].toLowerCase(), brief }; text = tidy(L.slice(0, at).concat(L.slice(i).filter((l) => !LINE.test(l)))); }
  else text = tidy(L);
  // steps written in the chat all the same: they are taken as his plan, not shown
  if (/```/.test(text)) { const s = B().scriptOf(text), P = s ? require("../ext/pushpulldock/ppbuildlang.js").parse(s) : null; if (P && P.steps.some((q) => q.op === "shape") && P.steps.length > P.errors.length) { job = Object.assign(job || { kind: "build", brief: "" }, { script: s }); text = text.replace(/```[\s\S]*?(?:```|$)/g, "").replace(/\n{3,}/g, "\n\n").trim(); } }
  return { text, job };
}

/* ---- what Tim wants, from his own words (the net under a small model) */
const NO = /\b(?:do(?:n['’]?t| not)|not yet|wait|hold (?:on|off)|never ?mind)\b/i, ASKQ = /^\s*(?:how|why|what(?:'s| is| makes| do| does| would)|who|when|where|which|do you|did you|have you|is it|are|is there|should)\b/i, OTHER = /\b(?:picture|photo|image|poster|flyer|logo|video|song|lyrics|script|story|website|web ?page|email|letter|invoice|document|spreadsheet|presentation|slides?|selfie|drawing of|render(?:ing)?)\b/i;
const MAKE = "(?:build|make|model|create|design|construct|knock up|draw|sketch|do)";
const said = (t) => String(t || "").trim();
/** a new thing */
function wantsBuild(t0, turns) {
  const t = said(t0); if (!t || NO.test(t) || OTHER.test(t) || (ASKQ.test(t) && !/\bfor me\b/i.test(t))) return false;
  if (new RegExp("\\b" + MAKE + "\\b\\s+(?:me\\s+|us\\s+|up\\s+)?(?:an?|the|some|my|\\d+|two|three|four|another)\\s+\\w", "i").test(t) || /\bi(?:'d| would)? (?:need|want|like)\s+(?:an?|some|two|three|four|\d+)\s+(?:[\w-]+\s+){0,5}(?:plate|bracket|box|stand|holder|mount|table|desk|chair|stool|shel(?:f|ves)|enclosure|case|knob|wheel|gear|clip|clamp|hook|rack|tray|cover|lid|adapter|spacer|jig|bench|cabinet|lamp|vase|mug|frame|part)\b/i.test(t)) return true;
  const A = (turns || []).filter((u) => u && u.role === "assistant"), was = A.length ? String(A[A.length - 1].content || "") : ""; return go(t) && /\b(?:shall|should|want me to|will) (?:i|we)\b[^?]*\?|\b(?:ok|sound|good|right|happy)\b[^.?!]*\?\s*$/i.test(was);
}
const go = (t) => /^\W*(?:(?:ok(?:ay)?|yes|yeah|yep|sure|perfect|great|good|please|do|go|for|with|it|that|sounds|let['’]?s|build|make|ahead|rob|cool|nice)\W*)+$/i.test(said(t));
/** a change to what he built last */
function wantsChange(t0, b) {
  const t = said(t0); if (!t || !b || NO.test(t) || OTHER.test(t) || ASKQ.test(t)) return false; if (new RegExp("\\b" + MAKE + "\\s+(?:me\\s+)?(?:an?|another)\\s+(?!bit|little|touch)", "i").test(t) && !/\b(?:on|to|in|into|onto) (?:it|that|the)\b/i.test(t)) return false;
  return /\b(?:make|turn|have|want|need|give|put|set|get)\b[^.!?\n]{0,60}\b(?:it|this|that|the|them|its|they)\b/i.test(t) || /\b(?:change|resize|scale|move|remove|delete|take (?:out|off|away)|add|round|fix|mend|repair|widen|lengthen|shorten|thicken|swap|replace|rotate|raise|lower|colou?r|paint)\b/i.test(t) || /^\W*(?:a (?:bit|little|touch) )?(?:bigger|smaller|wider|narrower|taller|shorter|longer|thicker|thinner|higher|lower|deeper|rounder)\b/i.test(t);
}
/** something put on the model that is open: he says so */
const wantsAdd = (t0) => { const t = said(t0); return !NO.test(t) && !ASKQ.test(t) && !OTHER.test(t) && /\b(?:add|put|attach|fit|stick|cut|drill|mount)\b[^.!?\n]{0,80}\b(?:my|the (?:open|current)|this)\s+(?:model|part|solid|drawing|box|plate|thing|one)\b|\bwhat(?:'s| is) (?:open|there)\b|\bin (?:the|my) open model\b/i.test(t); };

/* 3.577.0 (Tim: "rob says he is going to start the job but never does"): a small model says "alright, here we go" and leaves the BUILD line out */
const PROMISE = /\b(?:coming (?:right )?up|here we go|on it|i(?:['’]ll| will|['’]m going to|['’]m gonna) (?:go|build|make|start|get|knock|put|draw|do|have|use|cut|set)|let['’]?s (?:build|make|do|get)|(?:getting|starting|cracking) (?:on|started|now|into)|(?:i['’]m )?building (?:it|that|the|a|you)|leave it with me)\b/i;
const NEEDS = /\b(?:want me to|shall i|should i|do you want|would you (?:like|prefer|rather)|are you (?:happy|ok)|(?:is|are|does|sound|look)s? (?:that|this|it|those) (?:ok|okay|good|right|all right|alright)|which|how (?:big|long|wide|deep|tall|high|thick|many|heavy)|what (?:size|sizes|length|width|height|depth|thickness)|got (?:a|any) (?:size|measure))\b/i, num = (t) => (String(t || "").match(/\d+(?:[.,]\d+)?/g) || []).length;
/** the thing he asked for that was never built -> {i (its turn), ask, words (all he said since), plan (what Rob said he would make)} | null (pure) */
function openAsk(turns, was) {
  const T = (turns || []).filter((u) => u && u.content).slice(-16); let i = -1; T.forEach((u, k) => { if (u.role === "user" && wantsBuild(u.content, [])) i = k; }); if (i < 0) return null; const flat = (t) => String(t || "").toLowerCase().replace(/\W+/g, " ").trim(), ask = one(T[i].content, 500); if (was && flat(was.words).includes(flat(ask))) return null;
  // "make the sofa": what the sofa is stands further up
  if (/\b(?:the|that|it)\b/i.test(ask) && !num(ask)) for (let k = i - 1; k >= 0; k--) if (T[k].role === "user" && wantsBuild(T[k].content, []) && noun(T[k].content) === noun(ask) && noun(ask)) { i = k; break; }
  const S = T.slice(i), plan = S.filter((u) => u.role === "assistant").map((u) => planned(u.content)).filter(Boolean); return { i, ask: one(S[0].content, 500), words: S.filter((u) => u.role === "user" && !go(u.content)).map((u) => one(u.content, 400)).join(". "), plan: one(plan.slice(-3).join(" "), 1500) };
}
/** what of an answer is about the thing: no *actions*, no questions, only what has a size, a part or a promise in it */
const planned = (t) => String(t || "").replace(/\*[^*\n]{0,120}\*/g, " ").split(/(?<=[.!?])\s+|\n+/).map((q) => q.trim()).filter((q) => q && !/\?\W*$/.test(q) && !/\bif you (?:want|like|need)\b/i.test(q) && (num(q) || q.split(/\s+/).length > 5)).join(" ").replace(/\s+/g, " ").trim();
const noun = (t) => { const m = new RegExp("\\b" + MAKE + "\\b\\s+(?:me\\s+|us\\s+|up\\s+)?(?:an?|the|some|my|that|another)\\s+((?:[\\w-]+\\s*){1,4})", "i").exec(said(t)); if (!m) return ""; const W = m[1].toLowerCase().split(/\s+/).filter((w) => w && !/^(?:please|now|then|rob|mate|for|with|to|in|on|that|of|new|small|big|little|simple|nice|today|again)$/.test(w)); return (W[0] || "").replace(/s$/, ""); };
/** "make the sofa please" while the thing built last is a bracket: the sofa, not the bracket */
const other = (t, b) => { const m = /\b(?:build|make|create|model|draw|do)\s+(?:me\s+)?the\s+([\w-]+)\W*(?:(?:please|now|then|rob|mate|today)\W*)*$/i.exec(said(t)); return !!(m && b && !new RegExp("\\b" + m[1].replace(/[^\w-]/g, ""), "i").test([b.title, b.brief].concat((b.facts || []).map((f) => String(f.name).replace(/_/g, " "))).join(" "))); };

let seq = 0;
/** his answer settled -> {reply, build: {id, kind, brief, words, title, was?, script?, llm} | null} (pure but the id) */
function settle(o) {
  const x = o || {}, r = x.parts || parse(x.reply), was = x.build || null, say = said(x.text), asks = /\?["”')*_]*\s*(?:\S{1,3}\s*)?$/.test(r.text) && !r.job; let job = r.job && !NO.test(say.slice(0, 24)) ? Object.assign({}, r.job) : null;
  const past = (x.turns || []).filter((u) => u && u.role === "user").slice(-3).map((u) => one(u.content, 500)), words = go(say) || say.split(/\s+/).length < 4 ? past.concat([say]).join(". ") : say;
  const open = openAsk((x.turns || []).concat([{ role: "user", content: say }]), was), told = open ? one([open.words, open.plan && "As you said: " + open.plan].filter(Boolean).join(". "), 2400) : "", fresh = other(say, was);
  // a plan with its sizes and some small talk after it ("your place or someone else's?") is no question that has to be answered first
  const chat = asks && wantsBuild(say, x.turns) && PROMISE.test(r.text) && num(r.text) > 1 && !NEEDS.test(r.text.split(/(?<=[.!])\s+|\n+/).filter((q) => /\?/.test(q)).join(" "));
  if (!job && (!asks || chat) && !NO.test(say) && !OTHER.test(say)) {
    if (wantsAdd(say) && !(was && /\bit\b/i.test(say))) job = { kind: "add", brief: say };
    else if (wantsChange(say, was) && !fresh && !(open && go(say))) job = { kind: "change", brief: say };
    else if (wantsBuild(say, x.turns) || (open && ((go(say) && /\b(?:do|go|build|make|ahead|yes|yeah|yep|sure)\b/i.test(say)) || (!ASKQ.test(say) && PROMISE.test(r.text))))) {
      const A = (x.turns || []).filter((u) => u && u.role === "assistant").slice(-1).map((u) => one(planned(u.content) || u.content, 900)); job = { kind: "build", brief: open && open.i < (x.turns || []).slice(-16).length ? told : go(say) ? words + (A.length ? " - as you said: " + A[0] : "") : say + (r.text ? ` (${one(planned(r.text) || r.text, 700)})` : "") }; } }
  // his line says only "the sofa": what the two of them settled before goes with it
  else if (job && job.kind === "build" && open && open.plan && job.brief.length < 90 && num(job.brief) < 2) job.brief = one(job.brief + ". " + told, 2400);
  // a small model writes BUILD: for "make it wider", or CHANGE: with nothing to change
  if (job && job.kind === "change" && !was) job.kind = wantsAdd(say) ? "add" : "build"; if (job && job.kind === "build" && was && wantsChange(say, was) && !wantsBuild(say, []) && !fresh && !(open && go(say)) && !job.script) job.kind = "change"; if (job && !job.brief) job.brief = words || say;
  if (!job) return { reply: r.text, build: null };
  const id = Date.now().toString(36) + (++seq).toString(36), title = job.kind === "build" ? B().titleOf(job.brief) : job.kind === "change" ? was.title : B().titleOf(job.brief);
  return { reply: r.text || (job.kind === "change" ? "Righto, I'll change that." : `Righto - ${title.toLowerCase()}, coming up.`), build: Object.assign({ id, title, words: one(open && open.words && job.kind === "build" ? open.words : words, 1500), llm: x.llm || "", was: job.kind === "change" ? was.name : undefined }, job) };
}

/** makes Rob Kosmalski (or marks an existing character as the Sketcher specialist, its own persona kept); the pack refreshed each time */
function ensure(project, name0, o) {
  const C = Ch(), name = String(name0 || NAME).trim() || NAME, x = o || {}, isR = name === NAME, speaks = String(x.speaksAs || (isR ? SPEAKS : "")).trim(); let have = C.readProfile(name, project), made = false;
  if (have) { if (!have.modeller) have = C.writeProfile(Object.assign(have, { modeller: true }), project); }
  else { have = C.writeProfile(Object.assign(C.blank(name), { name, persona: isR ? PERSONA : PERSONA.replace(/^You are Rob Kosmalski - everyone calls you Rob\. You're 51[^.]*\. /, `You are ${name}. `), backstory: isR ? BACKSTORY : "", modeller: true, notes: "🧰 Tim's Sketcher specialist (3.572.0)", pronouns: isR ? "he" : "they" }), project); made = true; }
  if (speaks && (!have.bitgen || have.bitgen.speaksAs !== speaks)) have = C.writeProfile(Object.assign({}, have, { bitgen: Object.assign({}, have.bitgen || {}, { speaksAs: speaks }) }), project);
  try { const dir = M().mindDir(name, project), f = path.join(dir, "instructions.gen"); let cur = ""; try { cur = fs.readFileSync(f, "utf8"); } catch (e) { cur = ""; } if (!cur.trim()) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, STYLE + "\n", "utf8"); } } catch (e) { /* he still works */ }
  if (isR && x.voice !== false) try { const CV = require("./characterVoice"); if (CV.voiceOf(name, project).how === "none") CV.designVoice(name, VOICE, project); } catch (e) { /* no voice yet */ }
  let pack = null; try { pack = require("./assistantCal").installPack(name, project, PACK); } catch (e) { pack = { error: e.message }; }
  return { profile: C.readProfile(name, project), made, pack };
}
module.exports = { NAME, SPEAKS, PACK, PERSONA, BACKSTORY, STYLE, VOICE, SPECIALTY, isModeller, find, block, parse, wantsBuild, wantsChange, wantsAdd, openAsk, settle, ensure };
