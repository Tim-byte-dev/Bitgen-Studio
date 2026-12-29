// bitGen Studio — lib/robBuild.js (3.572.0): 🧰 A THING BUILT IN THE 📏 SKETCHER BY A LANGUAGE MODEL, GUIDED AND CHECKED BY SCRIPTS (Rob Kosmalski - lib/sketcherRob.js). Tim (29 Dec, verbatim):
// "can we add sketcher specific knowledge to him so he can increase the llm capability? use scripts to guide and check?"
// What the model is bad at is done for it. BEFORE: the sizes in Tim's words worked out in mm, the screws' holes, the usual sizes of such a thing, the ready-made line that comes
// nearest, the two worked examples nearest to it (lib/robExamples.js + what he built well before in this project), the notes that fit (lib/knowledgePacks/sketcher-building).
// AFTER: the steps read without building (ext/pushpulldock/ppbuildlang.js) and sent back with what is wrong; then the page builds them, a script measures the result, and its faults
// - each with the line that mends it - go back to the model. The best round is the one that stays.
//   sizesOf / startLine / worked / examples / scriptOf / score / mend / asked (pure)     write(core, o) -> {script, plan, errors, tries}     look(core, o) -> {ok, changes}
//   keep / list / read / current     builds/<title>.json in the project
"use strict";
const fs = require("fs"), path = require("path"), L = () => require("../ext/pushpulldock/ppbuildlang.js");
const one = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n || 400), r1 = (x) => Math.round(x * 10) / 10;

/* ================================ what a script knows before the model starts ================================ */
const U = { mm: 1, cm: 10, m: 1000, in: 25.4 }, tidy = (w) => " " + String(w || "").replace(/(\d)\s*in (?=height|width|length|depth|diameter|total|all\b)/gi, "$1 mm ").replace(/[×✕]/g, "x").replace(/(\d),(\d{3})\b/g, "$1$2").replace(/millimet(?:re|er)s?/gi, "mm").replace(/centimet(?:re|er)s?/gi, "cm").replace(/\bmet(?:re|er)s?\b/gi, "m").replace(/\binch(?:es)?\b|(?<=\d)"/gi, "in") + " ";
/** "1.2 m long, 80 cm wide and 75 cm high" -> {w: 1200, d: 800, h: 750, all: [...], three: bool} (mm; w = the longer way, along x) */
function sizesOf(words) {
  const s = tidy(words), out = { all: [] }, N = "(\\d+(?:\\.\\d+)?)(?:\\s*(mm|cm|m|in)(?![a-z])(?! (?:a|an|the|each|every|total|all|my|one|from|it|line|place)\\b))?", mm = (v, u) => r1(+v * U[(u || "mm").toLowerCase()]); let m = new RegExp(N + "\\s*(?:x|by)\\s*" + N + "(?:\\s*(?:x|by)\\s*" + N + ")?\\b", "i").exec(s), rest = s;
  if (m) { const u = m[6] || m[4] || m[2] || "mm"; out.w = mm(m[1], m[2] || u); out.d = mm(m[3], m[4] || u); if (m[5]) { out.h = mm(m[5], m[6] || u); out.three = true; } rest = s.replace(m[0], " "); }
  const get = (re) => { const a = new RegExp("(?<![\\dMm.])" + N + "[\\s-]*(?:in\\s+)?(?:" + re + ")\\b", "i").exec(rest) || new RegExp("\\b(?:" + re + ")\\s*(?:of|is|=|:)?\\s*" + N + "\\b", "i").exec(rest); return a && +a[1] > 0 ? mm(a[1], a[2]) : 0; };
  // of a thing made of several sized parts only the first is meant by the first sizes; what stands on or in it has its own
  out.tower = /\b(?:on top|on that|on it|then|standing|stack|tower|posts?|boss|stud|collar|mast|stem|the first|each one)\b/i.test(s); rest = rest.split(/\b(?:with|that has|having|on top|on that|then|for an?|holding)\b/i)[0] + " ";
  const hi = get("high|tall|height"), lo = get("long|length"), wi = get("wide|width"), de = get("deep|depth"), th = get("thick|thickness"), dia = get("diameter|dia|across|round");
  if (hi) out.h = hi; if (lo && wi) { out.w = Math.max(lo, wi); out.d = Math.min(lo, wi); } else if (lo || wi) out.w = lo || wi; if (de) out.d = de; if (th) out.t = th; if (dia) out.dia = dia;
  const hole = new RegExp("(\\d+(?:\\.\\d+)?)\\s*(mm|cm|in)\\s*(?:(?:diameter|dia|round|screw|bolt|mounting)\\s*)*holes?\\b|\\bholes?\\s*(?:of|for a|for)?\\s*" + N, "i").exec(s); if (hole) out.hole = mm(hole[1] || hole[3], hole[2] || hole[4]); const sc = /\bM(2\.5|2|3|4|5|6|8|10|12)\b/.exec(String(words || "")); if (sc) out.screw = "M" + sc[1];
  for (const q of s.matchAll(new RegExp(N, "gi"))) if (q[2]) out.all.push([one(q[0]), mm(q[1], q[2])]); return out;
}
const KIND = [["enclosure", /\b(?:enclosure|project box|electronics (?:box|case)|(?:case|box|housing) for (?:a |an |my )?(?:raspberry|arduino|esp\w*|pcb|circuit|board))\b/i], ["phone_stand", /\b(?:phone|tablet|ipad)\s*(?:stand|holder|dock)\b/i], ["box_with_lid", /\b(?:box|container|case)\b[^.]{0,40}\blid\b|\blid(?:ded)?\s+box\b|\bjewell?ery box\b/i], ["l_bracket", /\b(?:angle|corner|l[- ]?|shelf)\s*brackets?\b|\bbracket\b/i], ["mount_plate", /\b(?:mounting|base|adapter|flat)\s*plate\b|\bplate with\b/i],
  ["shelf", /\b(?:bookcase|book ?shel(?:f|ves)|shelving|shelf unit|shel(?:f|ves))\b/i], ["stool", /\bstool\b/i], ["chair", /\bchairs?\b/i], ["table", /\b(?:table|desk|workbench)\b/i], ["stairs", /\b(?:stairs?|staircase|steps)\b/i], ["knob", /\bknob\b/i], ["wheel", /\bwheels?\b/i], ["bolt", /\bbolt\b/i], ["nut", /\bnut\b/i], ["vase", /\bvase\b/i], ["mug", /\b(?:mug|cup)\b/i], ["lamp", /\blamp\b/i], ["hook", /\bhook\b/i], ["handle", /\bhandle\b/i]];
const MAKES = { table: "table|desk|workbench", shelf: "shelf|shelves|bookcase|bookshelf|shelving", wheel: "wheel", knob: "knob", handle: "handle", hook: "hook", lamp: "lamp", bolt: "bolt", nut: "nut", chair: "chair", stairs: "stairs|staircase|steps" };
/** the ready-made thing his words name as THE thing to build ("a toy car with four wheels" is not a wheel) (pure) */
function kindOf(words) {
  const w = String(words || "").replace(/\b(?:without|no)\s+(?:an?\s+)?\w+/gi, " "); for (const [k, re] of KIND) {
    if (!re.test(w)) continue; if (!MAKES[k]) return k; const m = new RegExp("\\b(?:" + MAKES[k] + ")s?\\b", "i").exec(w), at = m ? m.index : 0, to = m ? at + m[0].length : 0;
    if (/\b(?:with|for|and|on|under|beside|has|plus|like)\s+(?:[\w.-]+\s+){0,4}$/i.test(w.slice(0, at)) || /^\W*(?:lamp|leg|holder|organi[sz]er|cover|runner|saw|cloth)\b/i.test(w.slice(to))) continue; return k;
  } return "";
}
/** the ready-made line that comes nearest, with the sizes in it (pure) */
function startLine(words) {
  const k = kindOf(words), RC = L().RECIPES[k]; if (!RC) return ""; const z = sizesOf(words), def = RC.def, a = {}, put = (key, v) => { if (v > 0 && key in def) a[key] = v; };
  put("w", z.w); put("d", ["bolt", "nut"].includes(k) ? (z.screw ? +z.screw.slice(1) : z.dia) : z.d); put("h", z.h); if ("r" in def && !("w" in def) && z.dia) a.r = z.dia / 2; if (k === "bolt" || k === "handle") put("l", z.w || z.h); if (k === "mount_plate") { if (z.t && !z.three) a.h = z.t; put("hole", z.hole || (z.screw && L().SCREW[z.screw][0])); } else if (k === "l_bracket") { put("t", z.t); put("hole", z.hole || (z.screw && L().SCREW[z.screw][0])); if (z.d && !z.h) a.h = z.d; }
  if (k === "shelf") { put("t", z.t); const n = /\b(\d{1,2}|two|three|four|five|six)\s+shel(?:f|ves)\b/i.exec(words || ""); if (n) a.shelves = { two: 2, three: 3, four: 4, five: 5, six: 6 }[n[1].toLowerCase()] || +n[1]; } if (k === "stairs") { const n = /\b(\d{1,2})\s+steps\b/i.exec(words || ""); if (n) a.steps = +n[1]; } if (k === "enclosure" && z.screw) a.screw = +z.screw.slice(1); if (k === "stool") { if (/\bthree[- ]leg/i.test(words)) a.legs = 3; }
  const name = k.replace(/^(?:box_with_lid|enclosure)$/, "box").replace(/_\w+$/, (t) => (k === "mount_plate" || k === "l_bracket" || k === "phone_stand" ? t : ""));
  return `my_${name} = ${k}${Object.entries(a).map(([q, v]) => ` ${q}=${r1(v)}`).join("")}`;
}
/** the usual sizes of such things (mm) - a guide where Tim gave none */
const USUAL = [[/\b(?:table|dining)\b/i, "dining table 740-760 high, 750-900 deep, 600 of width a person"], [/\b(?:desk|workbench)\b/i, "desk 720-740 high, 600-800 deep; workbench 850-950 high"], [/\bcoffee table\b/i, "coffee table 400-450 high"], [/\b(?:chair|stool|bench|seat|sofa)\b/i, "a seat 430-460 high and 400-450 deep, a back up to 800-950; bar stool 650-750"], [/\b(?:shel(?:f|ves)|book)/i, "shelves 250-300 deep, 280-350 apart, boards 18 thick, no wider than 800 without a support"], [/\bbed\b/i, "mattress: single 920 x 1880, queen 1530 x 2030, king 1830 x 2030; its top about 500 high"],
  [/\b(?:cupboard|cabinet|kitchen|wardrobe)\b/i, "kitchen base cabinet 900 high with its top, 560-600 deep, kick 150 high; wall cabinet 300-350 deep; wardrobe 600 deep"], [/\b(?:stairs?|steps|staircase)\b/i, "steps 115-190 high, 240-355 deep"], [/\b(?:door|window)\b/i, "door 2040 x 820 x 35; window sill about 900 high"], [/\b(?:phone|tablet)\b/i, "a phone about 75 x 160 x 9, with a case 80 x 165 x 12"], [/\b(?:mug|cup)\b/i, "mug 80 across, 95 high, a handle with 25-30 of room"], [/\b(?:pen|pencil)\b/i, "pens 8-12 thick, 140-190 long"], [/\b(?:knob|handle)\b/i, "knob 25-40 across; bow handle holes 96, 128 or 160 apart, 25-30 off the face"],
  [/\b(?:3d ?print|print(?:ed|able)?|clip|enclosure|case)\b/i, "printed parts: walls 2-3, nothing thinner than 1.2; 0.2-0.3 room each side where parts go into each other; floor 2-3"], [/\b(?:raspberry|rpi)\b/i, "Raspberry Pi 4/5 board 85 x 56, holes 2.7 in a 58 x 49 rectangle, 20-25 high with its plugs"], [/\besp32\b/i, "ESP32 dev board about 52 x 28, 10 high"], [/\barduino\b/i, "Arduino Uno board 68.6 x 53.4, 15 high"], [/\bbottle\b/i, "wine bottle 75 across, 300 high; drink bottle 65-75 across"], [/\b(?:car|truck|toy)\b/i, "a toy car 100-150 long, wheels 25-35 across"], [/\b(?:bird|nest)/i, "nest box about 150 x 150 inside, 200-300 high, hole 28-45"], [/\b(?:house|shed|garage|room)\b/i, "a room 2400-2700 high, walls 90-250 thick; for a real house the Sketcher's own house tools (walls, doors, roof) do it better"]];
/** everything worked out for him (pure) */
function worked(words) {
  const z = sizesOf(words), out = [], st = startLine(words); if (z.all.some(([s, v]) => s.replace(/ ?mm$/, "") !== String(v))) out.push("sizes in mm: " + [...new Map(z.all.filter(([s, v]) => s.replace(/ ?mm$/, "") !== String(v))).entries()].map(([s, v]) => `${s} = ${v}`).slice(0, 12).join("; ")); const w = [z.w ? `w=${z.w}` : "", z.d ? `d=${z.d}` : "", z.h ? `h=${z.h}` : "", z.t ? `thick=${z.t}` : ""].filter(Boolean); if (w.length && !z.tower) out.push("the whole thing: " + w.join(" "));
  if (z.screw) { const q = L().SCREW[z.screw]; out.push(`${z.screw}: a hole it goes through ${q[0]}, a hole it cuts its thread in ${q[1]}, head ${q[2]} across, nut ${q[3]} across - or write screw=${z.screw} in the hole line`); }
  const u = USUAL.filter(([re]) => re.test(String(words || ""))).slice(0, 3).map((x) => x[1]); if (u.length) out.push("usual sizes (only where Tim gives none): " + u.join(" | "));
  if (st) out.push(`a ready-made line that comes near: ${st}\n  (use it if it fits and change or add to its parts, or build it in your own way if Tim wants it different)`); return out;
}
const STOP = new Set("the and for with from that this have has are was want make build model please can you could would like some into onto one two three four five six its it's his her our your out off too very just also mm cm rob kosmalski sketcher".split(" ")), keys = (t) => new Set(String(t || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(?:ies)$/, "y").replace(/(?<=\w{3})s$/, "")));
/** the worked examples nearest to it: ours + his own good ones -> [{words, script}] (pure on own) */
function examples(words, own, n) { const Q = keys(words), all = (own || []).map((x) => Object.assign({ own: true }, x)).concat(require("./robExamples")); return all.map((x, i) => { const K = keys(x.words); let s = 0; Q.forEach((w) => { if (K.has(w)) s++; }); return { x, s: s + (x.own && s ? 0.5 : 0), i }; }).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, n || 2).map((q) => q.x); }
let KN = null; /** the notes that fit (his pack, the user's own notes to him are in his talk) */
function notes(words, budget) { try { const M = require("./characterMind"); if (!KN) { const D = path.join(__dirname, "knowledgePacks"), rd = (f) => fs.readFileSync(path.join(D, f), "utf8"); KN = { kind: M.parseKind(rd("sketcher-building.kind")), know: M.parseKnow(rd("sketcher-building.know")) }; } return M.knowledgeFrom(KN.kind.filter((k) => k.topic !== "the Sketcher"), KN.know, words, budget || 1800).map((k) => `- ${k.title}: ${k.text}`); } catch (e) { return []; } }

/* ================================ the model writes the steps ================================ */
const SYS = () => "You build 3D things for bitGen's Sketcher by writing a short list of steps in its own building language. A program builds each line exactly, measures the result and tells you what is wrong.\n\n" + L().GUIDE
  + "\n\nHOW TO DO IT WELL\n1. First one or more lines starting with # plan: every part, its size, where it stands and what it touches.\n2. Set the main sizes with let, and write every other number as a sum of them (w/2 - 10). Then a part always sits where it should.\n3. at= is the MIDDLE of a part's bottom. Something 20 thick on a leg 400 high: at=…,…,400. Parts of one object touch; nothing hangs in the air; nothing runs into something else unless you join or cut it.\n"
  + "4. Give parts plain names (seat, leg_1). After cut A B or join A B the name B is gone.\n5. Join and cut first, round edges (fillet) last and small - less than half the thinnest side.\n6. Leave 0.2-0.3 mm of room each side between printed parts that go into each other.\n7. Give the parts a colour or material. End with 1-4 expect lines for what matters: the sizes Tim gave, what must touch.\n8. No threads, springs or free sculpture: build the plain shape. 5 to 40 lines is usual.\n\nAnswer with the steps only, in one ``` block. No other words.";
function ask(o) {
  const x = o || {}, W = one(x.words, 1200), out = []; if (x.kind === "change" && x.was && x.was.script) out.push(`WHAT YOU BUILT: "${one(x.was.title, 100)}"\n\`\`\`\n${String(x.was.script).trim()}\n\`\`\`${(x.was.facts || []).length ? "\nMeasured: " + facts(x.was.facts) : ""}`);
  if (x.kind === "change" && x.was && (x.was.faults || []).length) out.push("STILL WRONG WITH IT: " + x.was.faults.slice(0, 8).map((f) => f.say + (f.fix ? " -> " + f.fix : "")).join("; "));
  if (x.kind === "add" && (x.here || []).length) out.push("ALREADY IN THE MODEL (use these names; do not build them again):\n" + x.here.slice(0, 40).map((f) => `- ${f.name}: ${f.size.join(" x ")} mm, from ${f.from.join(",")} to ${f.to.join(",")}`).join("\n"));
  out.push((x.kind === "change" ? "CHANGE IT: " : x.kind === "add" ? "ADD TO IT: " : "BUILD: ") + one(x.brief || W, 2400)); if (W && one(x.brief) !== W) out.push("TIM'S OWN WORDS: " + W);
  const wk = worked(W + " . " + (x.kind === "change" ? "" : one(x.brief, 1200))); if (wk.length) out.push("WORKED OUT FOR YOU:\n- " + wk.join("\n- ")); const nt = notes(W + " " + one(x.brief, 1200)); if (nt.length) out.push("NOTES THAT FIT:\n" + nt.join("\n"));
  if (x.kind !== "change") out.push("EXAMPLES OF GOOD STEPS (for how it is written - build what Tim wants, not these):\n" + examples(W + " " + one(x.brief, 800), x.own, 2).map((e) => `"${e.words}"\n\`\`\`\n${String(e.script).trim()}\n\`\`\``).join("\n"));
  out.push(x.kind === "change" ? "Give the WHOLE list of steps again with the change made; everything else stays exactly as it was." : x.kind === "add" ? "Write only the NEW steps." : "Write the steps."); return out.join("\n\n");
}
const facts = (F) => (F || []).slice(0, 40).map((f) => `${f.name} ${(f.size || []).join(" x ")} at ${(f.from || []).join(",")}..${(f.to || []).join(",")}`).join("; ");
const STEP = /^\s*(?:#|\/\/|(?:let|var|const|for|expect|cut|join|intersect|fillet|round|chamfer|shell|hollow|holes?|drill|move|turn|rotate|mirror|row|ring|repeat|array|color|colour|material|paint|group|delete|remove|use)\b|(?:\d{1,3}[.)]\s*)?[A-Za-z_]\w*\s*[=:]\s*\w)/i;
/** the steps out of an answer: the code block(s), else the lines that are steps (pure) */
function scriptOf(answer) {
  const t = String(answer || "").replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/\r/g, ""), B = [...t.matchAll(/```[\w-]*[ \t]*\n?([\s\S]*?)(?:```|$)/g)].map((m) => m[1].trim()).filter((b) => /\w\s*=\s*\w/.test(b)); let s = B.length ? B.sort((a, b) => b.length - a.length)[0] : t.split("\n").filter((l) => STEP.test(l)).join("\n");
  s = s.split("\n").map((l) => l.replace(/\s+$/, "")).filter((l) => !/^\s*(?:BUILD|CHANGE|ADD)\s*:/.test(l)).join("\n").trim(); return s.length > 24000 ? s.slice(0, 24000) : s;
}
const planOf = (s) => String(s || "").split("\n").filter((l) => /^\s*#/.test(l)).map((l) => l.replace(/^\s*#+\s*(?:plan\s*:?\s*)?/i, "").trim()).filter(Boolean).join("; ").slice(0, 600);
const shapesIn = (s, o) => { try { const p = L().parse(s, o); return [...new Set(p.steps.filter((q) => q.op === "shape" || q.op === "copy").map((q) => q.name))]; } catch (e) { return []; } };
/** what is wrong with the steps before anything is built (pure) -> [{line, why}] */
function before(script, o) {
  const x = o || {}, here = (x.here || []).map((f) => f.name), p = L().parse(script, { names: here }), E = p.errors.slice(), made = new Set(here), gone = new Map(); if (!p.steps.some((s) => s.op !== "group" && s.op !== "color")) E.push({ line: 0, why: "there is nothing to build in it" });
  const need = (n, line) => { if (made.has(n) || p.groups[n]) return; if (E.length < 14) E.push({ line, why: gone.has(n) ? `${n} is gone: line ${gone.get(n)} used it up` : `there is no part called ${n} at that line` }); };
  for (const s of p.steps) { if (s.op === "shape" || s.op === "copy") { if (s.op === "copy") need(s.a, s.line); made.add(s.name); gone.delete(s.name); continue; } if (s.op === "group") continue; if (s.op === "combine") { need(s.a, s.line); need(s.b, s.line); made.delete(s.b); gone.set(s.b, s.line); continue; } for (const n of s.list || [s.a]) { need(n, s.line); if (s.op === "delete") { made.delete(n); gone.set(n, s.line); } } }
  if (x.kind === "change" && x.was && x.was.script && !/\b(?:remove|delete|without|take (?:out|off|away)|get rid|no more|start (?:again|over)|instead|replace)\b/i.test(x.brief + " " + x.words)) { const old = shapesIn(x.was.script), now = new Set(shapesIn(script)), lost = old.filter((n) => !now.has(n)); if (old.length > 2 && lost.length > old.length / 2) E.push({ line: 0, why: `you left out ${lost.slice(0, 12).join(", ")} - give the whole list again, with the change in it` }); }
  return E;
}
const listed = (E) => E.slice(0, 12).map((e) => `- ${e.line ? "line " + e.line + ": " : ""}${e.why}`).join("\n");
/* ---- a model TRAINED on the building language (3.573.0, lib/sketcherSet.js) knows it by heart: it gets short words, always in the same shape as in its training */
const SHORT = "You write building steps for bitGen's Sketcher. Answer with the steps only.";
function askShort(o) {
  const x = o || {}, W = one(x.words, 1200), b = one(x.brief || W, 2400), l = x.last && x.last.script ? x.last : null, out = [(x.kind === "change" ? "CHANGE: " : x.kind === "add" ? "ADD: " : "BUILD: ") + b]; if (W && W !== b) out.push("IN HIS WORDS: " + W); if (x.kind === "add" && (x.here || []).length) out.push("ALREADY THERE:\n" + x.here.slice(0, 40).map((f) => `- ${f.name}: ${f.size.join(" x ")}, from ${f.from.join(",")} to ${f.to.join(",")}`).join("\n"));
  if (x.kind !== "change") { const wk = worked(W + (b !== W ? " . " + b : "")); if (wk.length) out.push("WORKED OUT:\n- " + wk.map((t) => t.split("\n")[0]).join("\n- ")); } if (x.kind === "change" && x.was && x.was.script && !l) out.push("THE STEPS NOW:\n" + String(x.was.script).trim());
  if (l) { const E = l.errors || [], F = (l.faults || []).slice(0, 8); out.push("YOUR LAST STEPS:\n" + String(l.script).trim(), "WRONG WITH THEM:\n" + (E.length ? listed(E.slice(0, 8)) + (F.length ? "\n" : "") : "") + F.map((f) => `- ${f.say}${f.fix ? " -> " + f.fix : ""}`).concat((l.changes || []).map((t) => "- " + t)).join("\n")); } return out.join("\n\n");
}
/** the faults a build came back with, as the model is told them (pure) */
function faultsAsk(x) { const E = x.errors || [], F = (x.faults || []).slice(0, 12), c = (x.changes || []); return "I built your steps and measured them." + (E.length ? "\nThese lines did not work:\n" + listed(E) : "") + (F.length ? "\nWhat is wrong with the result:\n" + F.map((f) => `- ${f.say}${f.fix ? " -> " + f.fix : ""}`).join("\n") : "") + (c.length ? "\nLooking at a picture of it:\n" + c.map((t) => "- " + t).join("\n") : "") + ((x.facts || []).length ? "\nMeasured now: " + facts(x.facts) : "") + "\n\nMend it - rather change the number that is wrong than add a move - and give the WHOLE list of steps again in one ``` block."; }

/** the same by a model of our own that was trained on the language (lib/sketcherModel.js): short words, the faults in one message - as in its training */
async function writeShort(core, o) {
  const x = o, complete = x.complete || ((q) => require("./llmChat").complete(core, q)); let last = x.last || null, best = null, why = "", tries = 0; while (tries < 3) {
    tries++; const a = await complete({ messages: [{ role: "system", content: SHORT }, { role: "user", content: askShort(Object.assign({}, x, { last })) }], llm_file: x.llm, temperature: tries > 1 || last ? 0.35 : 0.15, max_tokens: 3000, think: "low" }); if (!a || !a.ok) { why = (a && a.error) || "the LLM did not answer"; break; } const s = scriptOf(a.fromReasoning ? "" : a.text), E = s ? before(s, x) : [{ line: 0, why: "there were no steps in the answer" }]; if (s && (!best || E.length < best.errors.length)) best = { script: s, errors: E }; if (!E.length) break; if (s) last = { script: s, errors: E, faults: [], facts: [] };
  } if (!best || !L().parse(best.script).steps.length) return { ok: false, error: why || "the Sketcher model did not write any steps", tries }; return { ok: true, script: best.script, errors: best.errors, plan: planOf(best.script), tries, from: "sketcher-model", asked: x.kind === "add" ? [] : asked(x.words) };
}
/** the steps, written and read back up to three times until they can be built: o = {kind, brief, words, was, here, own, last {script, errors, faults, facts, changes}, llm, complete} */
async function write(core, o) {
  if (o && require("./sketcherModel").isTrained(o.llm)) return writeShort(core, o); const x = o || {}, complete = x.complete || ((q) => require("./llmChat").complete(core, q)), msgs = [{ role: "system", content: SYS() }, { role: "user", content: ask(x) }]; if (x.last && x.last.script) msgs.push({ role: "assistant", content: "```\n" + x.last.script + "\n```" }, { role: "user", content: faultsAsk(x.last) });
  let best = null, why = "", tries = 0; for (; tries < 3; ) {
    tries++; const a = await complete({ messages: msgs, llm_file: x.llm || "", temperature: x.last ? 0.45 : 0.3, max_tokens: 5000, think: "low" }); if (!a || !a.ok) { why = (a && a.error) || "the LLM did not answer"; break; } const s = scriptOf(a.fromReasoning ? "" : a.text), E = s ? before(s, x) : [{ line: 0, why: "there were no steps in your answer" }];
    if (s && (!best || E.length < best.errors.length)) best = { script: s, errors: E }; if (!E.length) break; if (s) msgs.push({ role: "assistant", content: "```\n" + s + "\n```" }); else msgs.push({ role: "assistant", content: one(a.text, 300) || "…" }); msgs.push({ role: "user", content: "These lines cannot be built:\n" + listed(E) + "\n\nGive the WHOLE list of steps again with them mended, in one ``` block." }); if (msgs.length > 8) msgs.splice(x.last ? 4 : 2, 2);
  }
  let from = "llm"; if (!best || (!L().parse(best.script).steps.length)) { const st = x.strict ? "" : x.kind === "build" || !x.kind ? startLine(x.words + " " + (x.brief || "")) : ""; if (!st) return { ok: false, error: why || "the language model did not write any steps - ask again, or give Rob a bigger model (🧠 beside his name)", tries }; best = { script: "# plan: the ready-made one, in Tim's sizes\n" + st, errors: [] }; from = "ready-made"; }
  return { ok: true, script: best.script, errors: best.errors, plan: planOf(best.script), tries, from, asked: x.kind === "add" ? [] : asked(x.words) };
}

/* ================================ after it is built ================================ */
const score = (r) => L().score(r), mend = (s, f, m) => L().mend(s, f, m);   // the page counts the same way (ppbuildlang.js)
const asked = (words) => (/^(?:bolt|nut)$/.test(kindOf(words)) ? [] : L().asked(words));   // a bolt's length leaves its head out

const LOOK = "This is a 3D model from in front (first picture) and from behind (second picture). It should be: ";
/** a model that sees looks at it: only what is plainly missing or wrong comes back -> {ok, changes [], seen} */
async function look(core, o) {
  const x = o || {}, P = (x.pictures || []).slice(0, 2).map((d) => /^data:(image\/\w+);base64,(.+)$/s.exec(String(d))).filter(Boolean); if (!P.length) return { ok: false, changes: [], why: "no pictures" }; const say = [], describe = x.describe || ((f) => require("./captioner").describe(core, f));
  const Q = LOOK + one(x.brief, 700) + "\n\nIs a part of it plainly missing, in the wrong place, the wrong way round or far too big or small? Judge the shape only, never colour, finish, background or detail that was not asked for. If it is right, answer: OK\nIf not, answer with one or two lines: CHANGE: <the part and what is wrong with it>";
  for (let i = 0; i < P.length; i++) { let timer = null; try { const d = await Promise.race([describe([{ buffer: Buffer.from(P[i][2], "base64"), mimetype: P[i][1], originalname: "model.jpg", max_tokens: 160, prompt: Q.replace("from in front (first picture) and from behind (second picture)", i ? "from behind" : "from in front and above") }]), new Promise((ok) => { timer = setTimeout(() => ok(null), x.budgetMs || 90000); })]); const s = String((d && d[0]) || "").trim(); if (s && !/returned nothing|^(?:error|sorry)/i.test(s)) say.push(s); } catch (e) { if (!say.length) return { ok: false, changes: [], why: one(e && e.message, 200) }; } finally { clearTimeout(timer); } }
  if (!say.length) return { ok: false, changes: [], why: "no model that sees" }; const C = say.map((s) => s.split("\n").map((l) => /CHANGE\s*[:\-]\s*(.+)/i.exec(l)).filter(Boolean).map((m) => one(m[1], 240)).filter((t) => t.length > 6 && !/^(?:none|nothing|no change|ok)\b/i.test(t)));
  // a thing seen from one side only may just be hidden there: both looks must have something to say
  const both = C.every((c) => c.length); return { ok: true, changes: both ? [...new Set(C.flat())].slice(0, 3) : [], seen: say.map((s) => one(s, 300)) };
}

/* ================================ kept with the project ================================ */
const pdirOf = (core, project) => (project && core.projDir ? core.projDir(project) : core.pDir ? core.pDir("") : require("./core").pDir("")), dirOf = (core, project) => path.join(pdirOf(core, project), "builds");
const safe = (t) => require("./songs").safeName(t), stem = (t) => String(t || "").replace(/\s+v\d+$/i, "").trim() || "Build", readB = (d, n) => { try { return JSON.parse(fs.readFileSync(path.join(d, n + ".json"), "utf8")); } catch (e) { return null; } };
/** a title from the words: "a mounting plate 100 x 60 with …" -> "Mounting plate" (pure) */
function titleOf(brief) { let t = one(brief, 200).replace(/^(?:please\s+|can you\s+|could you\s+|i (?:want|need)\s+|build\s+|make\s+|model\s+|create\s+|design\s+|draw\s+|me\s+)+/i, "").replace(/^(?:an?|the|my|some)\s+/i, "").split(/\s*(?:[,.;:(]|\bwith\b|\bthat\b|\bfor\b|\bwhich\b|\bfrom\b|\d)/i)[0].trim(); t = t.split(/\s+/).slice(0, 5).map((w) => (/^[a-z]+[A-Z]+$/.test(w) ? w.toLowerCase() : w)).join(" "); return t ? t[0].toUpperCase() + t.slice(1) : "Build"; }
/** b = {id, title, brief, words, script, facts, faults, notes, place, rounds, by, llm} -> kept as the next version of its title (the same id: written over) */
function keep(core, b, project) {
  const d = dirOf(core, project), t = safe(stem(b.title || titleOf(b.brief))); fs.mkdirSync(d, { recursive: true }); let k = 1, name = t; const had = b.id ? list(core, project).find((x) => x.id === b.id) : null; if (had) name = had.name; else while (fs.existsSync(path.join(d, name + ".json")) && k < 400) name = `${t} v${++k}`;
  const rec = { app: "bitGen Studio", at: new Date().toISOString(), id: String(b.id || Date.now().toString(36)).slice(0, 40), title: one(b.title || t, 120), brief: one(b.brief, 3000), words: one(b.words, 1500), kind: b.kind || "build", script: String(b.script || "").slice(0, 60000), facts: (b.facts || []).slice(0, 200), faults: (b.faults || []).slice(0, 40), notes: (b.notes || []).slice(0, 10), place: b.place || null, rounds: b.rounds || 1, by: one(b.by, 80), llm: one(b.llm, 200) };
  fs.writeFileSync(path.join(d, name + ".json"), JSON.stringify(rec, null, 1)); return Object.assign({ name }, rec);
}
function list(core, project) { const d = dirOf(core, project); let F = []; try { F = fs.readdirSync(d).filter((f) => f.endsWith(".json")); } catch (e) { return []; } return F.map((f) => { const n = f.slice(0, -5), r = readB(d, n); return r && r.script ? Object.assign({ name: n }, r) : null; }).filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at))); }
const read = (core, name, project) => { const n = path.basename(String(name || "")), r = readB(dirOf(core, project), n); return r ? Object.assign({ name: n }, r) : null; };
const current = (core, project) => list(core, project)[0] || null;
/** what he built with nothing wrong: the next model learns from it (his best teacher is his own good work) */
const good = (core, project) => list(core, project).filter((b) => b.kind === "build" && !(b.faults || []).length && b.script.length < 3000).slice(0, 40).map((b) => ({ words: b.words || b.brief, script: b.script }));
module.exports = { SHORT, askShort, writeShort, sizesOf, kindOf, startLine, worked, examples, notes, SYS, ask, scriptOf, planOf, before, faultsAsk, write, score, mend, asked, look, titleOf, keep, list, read, current, good };
