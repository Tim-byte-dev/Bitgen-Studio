// bitGen Studio — lib/slideDesign.js (3.539.0): 🎞 KEVIN DESIGNS SLIDES. Tim (24 Dec, verbatim): "kevin should also be able to work on slides and be creative".
// He says what each slide holds and which LOOK suits it; ext/slidesdock/slidelooks.js sets the type and builds it of ordinary slide items, slidekevin.js puts it
// in the Slides docker. A small model that writes no JSON still gives a designed deck (from the words of the brief - nothing invented).
//   design(core, {brief, llm_file, complete, pictures, direction}) -> {deck: {title, theme, motif, slides}, how}      a new presentation
//   change(core, {changes, view, llm_file, complete, pictures})    -> {ops, how, left} | {error}                        the presentation that is open
//   simple(changes, view, o) (pure) -> {ops, whole, left}     what bitGen reads itself
//   cleanOps(ops, view, o) (pure)   parse(text) (pure)   fallback(brief) (pure)   themeOf(plan, brief, direction) (pure)   countOf(brief) (pure)
// An op: {op: "item", slide, item, text?, size?, color?, font?, b?, i?, align?, x?, y?, w?, h?, fill?, delete?} | {op: "add", slide, item} | {op: "look", slide, content} | {op: "insert", after, content}
//        | {op: "remove" | "move" | "notes" | "bg" | "transition" | "logo" | "words" | "picture" | "photo", slide, …} | {op: "theme", theme, motif} | {op: "redesign", only, motif, theme, slides}
// `slide` is a number, or "all".
"use strict";
const SL = require("../ext/slidesdock/slidelooks.js"), SC = require("../ext/slidesdock/slidecore.js");
const CR = () => require("./designCraft"), OD = () => require("./openDoc"), HEXOF = (c) => { const h = require("./designEdit").hexOf(c); return /^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : ""; };
const norm = (s) => String(s || "").toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim(), noQ = (t) => String(t || "").replace(/["“][^"”]*["”]/g, " ~ ");
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8 };

function parse(text) { let t = String(text || ""); const f = /```(?:json)?\s*([\s\S]*?)```/i.exec(t); if (f) t = f[1]; const o = require("./slideAi").parsePlan(t); if (o) return o; const a = /\[[\s\S]*\]/.exec(t); if (a) try { const L = JSON.parse(a[0]); if (Array.isArray(L)) return { changes: L, slides: L }; } catch (e) { /* not JSON */ } return null; }
function countOf(brief) { const m = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve)[\s-]*(?:slides?|pages?)\b/i.exec(noQ(brief)); return m ? Math.max(1, Math.min(30, +m[1] || NUM[m[1].toLowerCase()])) : 0; }
/** a theme: the project's creative direction, else the model's colours when they can be read, else by the words' mood (pure) */
function themeOf(plan, brief, dir) {
  const p = plan || {}, P = SL.palette(`${brief || ""} ${p.mood || ""}`), col = (c) => HEXOF(c), t = Object.assign({}, P), g = p.palette && typeof p.palette === "object" && !Array.isArray(p.palette) ? p.palette : null;
  const asked = /\b(?:in|with|use|using)\b[^.,;]{0,30}\b(?:colou?rs?|red|orange|blue|green|gold|purple|pink|teal|black|white|yellow|brown)\b|\b(?:dark|light|pastel|neon|minimal)\b/i.test(noQ(brief));
  if (g) for (const k of ["bg", "title", "text", "accent", "accent2"]) if (col(g[k])) t[k] = col(g[k]);
  const D = dir && Array.isArray(dir.palette) ? dir.palette.map((c) => col(typeof c === "string" ? c : c && (c.hex || c.color))).filter(Boolean) : [];
  if (D.length >= 2 && !asked) { const bg = D[0], far = D.slice().sort((a, b) => SL.ratio(b, bg) - SL.ratio(a, bg))[0]; Object.assign(t, { name: "Creative direction", bg, title: SL.ratio(far, bg) > 4 ? far : SL.best(bg), text: SL.ratio(far, bg) > 4 ? far : SL.best(bg), accent: D.find((c) => c !== bg && c !== far) || D[1], accent2: D.filter((c) => c !== bg && c !== far)[1] || D[D.length - 1] }); }
  if (SL.ratio(t.title, t.bg) < 4.5) t.title = SL.best(t.bg); if (SL.ratio(t.text, t.bg) < 4.5) t.text = SL.best(t.bg); if (SL.ratio(t.accent, t.bg) < 1.35) t.accent = P.accent !== t.accent && SL.ratio(P.accent, t.bg) > 1.35 ? P.accent : SL.best(t.bg);
  for (const k of ["font", "titleFont"]) { const f = SC.FONTS.find((q) => norm(q) === norm(p[k])); if (f) t[k] = f; } return SC.cleanBrand(t);
}
const LOOKSAY = `- "cover": the first slide - title, sub, picture
- "section": starts a part - a few huge words (title, sub)
- "picture": a full picture with a few words on a panel - title, sub, picture
- "split": half picture, half words - title, points (2-4), picture
- "number": one huge figure - number ("42%"), title, label. Only a figure Tim gave
- "quote": quote, by. Only words Tim gave
- "cards": 3-6 coloured cards - title, points ("Head: a few words")
- "steps": 3-6 numbered steps in a row - title, points ("Head: a few words")
- "compare": two sides - title, left, points, right, points2
- "points": a big title beside ruled lines - title, points (3-5)
- "chart": title, chart {"type": "column | bar | line | pie | doughnut", "cats": [], "series": [{"name", "values": []}]}. Only figures Tim gave
- "table": title, table [["head", "head"], ["cell", "cell"]]
- "words": the words run back to a vanishing point - words (1-4 words), title
- "closing": the last slide - title, sub`;
const RULES = "Rules: be bold - few words, big ideas; never a slide of plain bullets when a picture, cards, steps or one huge number says it better. Never the same look twice in a row; at least five different looks in a deck of eight. Points are short (at most 12 words). Every fact, name, number and quote is Tim's own - invent none, and no web address, price, date or person he did not give. "
  + "\"picture\" = a prompt for an AI picture (subject, light, mood, style; no text or logos in it). \"notes\" = what the speaker says, 1-3 sentences. Write in the language of the request.";
function designMessages(brief, o) {
  const x = o || {}, n = x.count || 8;
  return [{ role: "system", content: "You are Kevin, a graphic designer who hates boring slides. You design a presentation: for every slide what it holds and the LOOK that suits it - bitGen sets the type and builds it. Answer with ONE JSON object and nothing else:\n"
    + "{\"title\": \"…\", \"mood\": \"three words\", \"palette\": {\"bg\": \"#rrggbb\", \"title\": \"#rrggbb\", \"text\": \"#rrggbb\", \"accent\": \"#rrggbb\", \"accent2\": \"#rrggbb\"}, \"titleFont\": \"Impact | Georgia | Garamond | Trebuchet MS | Segoe UI\", \"font\": \"Segoe UI | Calibri | Georgia\", \"motif\": \"" + SL.MOTIFS.join(" | ") + "\",\n \"slides\": [{\"look\": \"cover\", \"title\": \"…\", \"sub\": \"…\", \"picture\": \"…\", \"notes\": \"…\"}, …]}\n\nTHE LOOKS:\n" + LOOKSAY + "\n\n" + RULES
    + ((x.pictures || []).length ? "\nTim's own pictures, to use with \"photo\": \"p1\" instead of \"picture\": " + x.pictures.map((p) => `${p.id} = ${String(p.desc || "").slice(0, 100)}`).join("; ") + ". His logo is put on by bitGen - no slide for it." : "") + (x.direction ? "\nThe project's creative direction: " + x.direction : "") },
    { role: "user", content: `TIM WANTS: ${String(brief || "").slice(0, 6000)}\n\n${n} slides. The JSON:` }];
}
/** a deck from the words of the brief alone (pure) - no model, nothing invented */
function fallback(brief) {
  const b = String(brief || ""), about = (/\b(?:about|on|for|of|called|titled)\s+(?:the\s+|my\s+|our\s+)?([^,.;:\n"“”]{3,60}?)(?=\s+(?:with|in|using|and (?:make|be|put|add))\b|[,.;:\n]|$)/i.exec(noQ(b)) || [])[1] || "", qd = [...b.matchAll(/["“]([^"”]{2,160})["”]/g)].map((m) => m[1].trim());
  const title = (qd[0] || about || "Presentation").replace(/^\w/, (c) => c.toUpperCase()), lines = b.split(/\n|(?<=[.!?;])\s+/).map((t) => t.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter((t) => t.length > 3 && t.length < 220), facts = lines.filter((t, i) => (i || lines.length === 1 ? true : false) && !/^\W*(?:please|can you|could you|make|create|design|build|i want|i need|use|add|put|include|no |don't)\b/i.test(t)).concat(qd.slice(1));
  const S = [{ look: "cover", title, sub: "", picture: `${title}, striking, cinematic light, high detail` }], P = facts.slice(0, 18); for (const f of P.splice(0)) { const m = /(?:^|\s)(\$?\d[\d,.]*\s?(?:%|percent|million|billion|k)?)(?=\s|$)/i.exec(f); if (m && f.length < 90 && /%|percent|million|\$/.test(f) && !S.some((s) => s.number)) S.push({ look: "number", number: m[1].replace(/\s?percent/i, "%").trim(), title: (f.trim().startsWith(m[1]) ? f.trim().slice(m[1].length) : f).replace(/\s+/g, " ").replace(/^[\s,:-]+|[\s.]+$/g, "") }); else P.push(f.replace(/[.;]$/, "")); }
  for (let i = 0; i < P.length; i += 4) { const g = P.slice(i, i + 4); S.push(g.length > 1 ? { look: i % 8 ? "points" : "cards", title: i ? title : about ? about.replace(/^\w/, (c) => c.toUpperCase()) : title, points: g } : { look: "section", title: g[0] }); }
  if (S.length === 1) S.push({ look: "words", words: title.split(/\s+/).slice(0, 4).join(" ") }); S.push({ look: "closing", title: "Thank you", sub: title }); return { title, slides: S };
}
/** what the brief asks for in so many words, in the plan (pure): vanishing point words */
function ensurePlan(plan, brief) { const a = CR().asked(brief), W = OD().wordsFor(brief)[0]; if (a.plane && !plan.slides.some((s) => s.look === "words")) { const w = (W || plan.title || "").split(/\s+/).slice(0, 5).join(" "); if (w) plan.slides.splice(Math.min(1, plan.slides.length), 0, { look: "words", words: w, title: "" }); } return plan; }
const photo = (s, P) => { const p = s && s.photo && (P || []).find((q) => q.id === String(s.photo).trim()); if (p) { s.photoSrc = p.src; delete s.picture; } if (s) delete s.photo; return s; };
/** his logo asked for in these words -> {src, recolor?, where?} | null */
function logoFor(t, pictures) {
  const q = noQ(t); if (!CR().LOGO.test(q) || /\b(?:no|without|remove|delete|take off|lose)\s+(?:the |my |any |a )?logo/i.test(q)) return null; const p = CR().logoOf(pictures); if (!p) return null; const C = CR().logoColour(t) || {}, w = /\b(top|upper|bottom|lower)[ -]?(left|right)\b/i.exec(q);
  return Object.assign({ src: p.src }, C.recolor ? { recolor: C.recolor } : C.preset ? { recolor: { Gold: "#d4a017", Chrome: "#b8c0cc", Neon: "#19e3ff" }[C.preset] || "" } : {}, w ? { where: (/^[tu]/i.test(w[1]) ? "t" : "b") + w[2][0].toLowerCase() } : {});
}
async function design(core, o) {
  const x = o || {}, LC = require("./llmChat"), complete = x.complete || ((y) => LC.complete(core, y)), brief = String(x.brief || "").trim(), n = countOf(brief) || 8; if (!brief) return { error: "say what the slides are about" };
  const msgs = designMessages(brief, { count: n, pictures: x.pictures, direction: x.direction ? require("./creativeDirection").lines(x.direction).join("; ") : "" }); let plan = null, why = "";
  for (let k = 0; k < 2 && !plan; k++) {
    let r; try { r = await complete({ messages: msgs, temperature: 0.7, max_tokens: Math.min(7000, 900 + n * 330), llm_file: x.llm_file || undefined, think: "low" }); } catch (e) { r = { ok: false, error: e.message }; }
    if (!r || !r.ok) { why = (r && r.error) || "the LLM did not answer"; break; } const p = parse(LC.stripThinking ? LC.stripThinking(String(r.text || "")) : r.text);
    if (p && Array.isArray(p.slides) && p.slides.filter((s) => s && typeof s === "object").length) { plan = p; plan.slides = p.slides.filter((s) => s && typeof s === "object").slice(0, Math.max(n + 2, 3)); } else { why = "its answer was no slide plan"; msgs.push({ role: "assistant", content: String(r.text || "").slice(0, 4000) }, { role: "user", content: "That was not the JSON. Reply with ONLY the JSON object with \"slides\"." }); }
  }
  const own = !plan; if (own) plan = fallback(brief); plan.title = String(plan.title || plan.slides[0].title || "Presentation").trim().slice(0, 120); ensurePlan(plan, brief); plan.slides.forEach((s) => photo(s, x.pictures));
  return { how: own ? "bitGen's own (" + why + ")" : "model", deck: { title: plan.title, theme: themeOf(own ? null : plan, brief, x.direction ? require("./creativeDirection").theme(x.direction) || x.direction : null), motif: SL.MOTIFS.includes(plan.motif) ? plan.motif : "", slides: plan.slides, logo: logoFor(brief, x.pictures) } };
}

/* ---- the presentation that is open */
const ALLW = /\b(?:all|every|each|whole|entire)\b[^.,;]{0,24}\b(?:slides?|deck|presentation|page|titles?|one)\b|\b(?:the|my|these|those|our) (?:slides|deck|presentation|slide ?show|power ?point|titles)\b|\beverywhere\b|\bthroughout\b/i;
/** which slides a few words mean -> [index] (pure); none said = the slide he is on */
function which(t, view, dflt) {
  const q = noQ(t), n = view.slides.length, out = new Set(); for (const m of q.matchAll(/\bslides?\s*(?:number |no\.? |#)?(\d{1,2})(?:\s*(?:-|to|–)\s*(\d{1,2}))?(?:(?:\s*,\s*|\s*(?:and|&)\s*)(\d{1,2}))*/gi)) { const a = +m[1], b = +m[2] || a; for (let i = a; i <= b && i <= n; i++) out.add(i - 1); for (const k of m[0].replace(/\d+\s*(?:-|to|–)\s*\d+/, "").matchAll(/\d{1,2}/g)) if (+k[0] <= n) out.add(+k[0] - 1); }
  const w = /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|last|title|cover|opening|closing|final)\s+(?:slide|page)\b/i.exec(q); if (w) { const k = w[1].toLowerCase(); out.add(/last|closing|final/.test(k) ? n - 1 : /title|cover|opening/.test(k) ? 0 : NUM[k] - 1); }
  const L = [...out].filter((i) => i >= 0 && i < n); if (L.length) return L; if (/\bthis (?:slide|one|page)\b/i.test(q)) return [view.cur - 1]; if (ALLW.test(q)) return view.slides.map((s, i) => i); return dflt === "all" ? view.slides.map((s, i) => i) : [view.cur - 1];
}
const CNAMES = Object.keys(require("./designEdit").COLOURS).sort((a, b) => b.length - a.length).join("|"), CRE = "(#[0-9a-f]{6}|" + CNAMES + ")";
const CREATIVE = /\b(?:more |really |very |super |be |get )?(?:creative|exciting|interesting|modern|professional|designed|stylish|visual|eye[- ]?catching|punchy|fun|engaging|nicer|better|prettier|beautiful|awesome|wow)\b|\b(?:re-?design|re-?style|jazz (?:it|them|this)? ?up|spice|liven|make ?over|boring|plain|dull|polish)\b/i;
function simple(changes, view, o) {
  const x = o || {}, ops = [], left = []; const Q = []; const all = String(changes || "").replace(/[‘’]/g, "'").trim().replace(/["“]([^"”]*)["”]/g, (m, a) => { Q.push(a); return "\u0001" + (Q.length - 1) + "\u0001"; }), back = (s) => String(s || "").replace(/\u0001(\d+)\u0001/g, (m, n) => '"' + Q[+n] + '"');
  const bare = (s) => back(s).trim().replace(/^["“\s]+|["”\s.!]+$/g, ""), lg = logoFor(changes, x.pictures); let logoDone = false;
  const titleOf = (s) => s.items.find((i) => i.role === "title") || s.items.filter((i) => i.type === "text" && i.text).sort((a, b) => b.size - a.size)[0];
  for (const p0 of all.split(/\s*[;\n]\s*|\.\s+(?=[A-Z])|,?\s+(?:and|then|plus)\s+(?=(?:make|change|remove|delete|take|swap|replace|set|move|put|turn|add|give|my logo|the logo|a )\b)|,\s*(?=(?:make|change|remove|delete|replace|set|move|put|add|give)\b)/i)) {
    const part = back(p0).trim().replace(/^(?:(?:can|could|would) (?:you|we) |please |just |now |also |hey kevin,? |kevin,? |i(?:'d| would)? (?:want|like|need)(?: you to)? |tim (?:is looking for|wants|needs) )+/i, "").replace(/[\s,]*(?:please|thanks|mate|for me)?[.!?\s]*$/i, "").trim(); if (!part) continue; const q = noQ(part); let m, ok = false;
    if (lg && CR().LOGO.test(q)) { if (!logoDone) { const L = which(part, view, /\bslides\b|\bdeck\b|\bpresentation\b/i.test(q) ? "all" : ""); ops.push(Object.assign({ op: "logo", slides: L }, lg)); logoDone = true; } if (!CR().asked(part).plane) continue; ok = true; }
    if (CR().asked(part).plane) { const w = OD().wordsFor(part)[0] || (titleOf(view.slides[which(part, view)[0]]) || {}).text || ""; if (w) { ops.push({ op: "words", slide: which(part, view)[0], text: w.replace(/\s+/g, " ").slice(0, 60), color: HEXOF((new RegExp("\\b" + CRE + "\\b", "i").exec(q) || [])[1]) }); continue; } }
    if ((m = /^(?:remove|delete|drop|lose|get rid of|take out)\s+(?:the\s+)?(?:slides?\s*#?\d|(?:this|last|first|second|third|fourth|fifth|final) slide)/i.exec(part))) { const L = which(part, view); if (L.length < view.slides.length) { ops.push(...L.sort((a, b) => b - a).map((i) => ({ op: "remove", slide: i }))); continue; } }
    if ((m = /^move\s+slide\s*#?(\d+)\s+(?:to (?:position |place |number |slide )?#?(\d+)|(before|after) slide #?(\d+)|to the (start|end|front|back))/i.exec(part)) && +m[1] <= view.slides.length) { const a = +m[1] - 1, n = view.slides.length; let b = m[2] ? +m[2] - 1 : m[4] ? (m[3].toLowerCase() === "before" ? +m[4] - 1 : +m[4]) - (a < +m[4] - 1 ? 1 : 0) : /start|front/i.test(m[5]) ? 0 : n - 1; b = Math.max(0, Math.min(n - 1, b)); ops.push({ op: "move", slide: a, to: b }); continue; }
    if ((m = new RegExp("^(?:make|change|turn|set|colou?r)\\s+(?:the\\s+|all (?:the )?|every )?(?:slides?'?s? )?back ?grounds?(?:\\s+colou?r)?(?:\\s+(?:of|on|for)\\s+[^.]*?)?\\s+(?:to\\s+|into\\s+)?" + CRE + "\\b", "i").exec(part))) { ops.push({ op: "bg", slides: which(part, view, /\bbackgrounds\b|\ball\b|\bevery\b/i.test(q) ? "all" : ""), color: HEXOF(m[1]) }); continue; }
    if ((m = new RegExp("^(?:make|change|turn|set|colou?r)\\s+(?:the\\s+|all (?:the )?|every )?(titles?|headings?|text|words|points|bullets)(?:\\s+colou?r)?(?:\\s+(?:of|on|for|in)\\s+[^.]*?)?\\s+(?:to\\s+|into\\s+)?" + CRE + "\\b", "i").exec(part))) { const many = /^(?:titles|headings)$/i.test(m[1]) || ALLW.test(q); for (const i of which(part, view, many ? "all" : "")) { const s = view.slides[i], T = titleOf(s), L = /title|heading/i.test(m[1]) ? [T] : s.items.filter((q2) => q2.type === "text" && q2.text && (/text|words/i.test(m[1]) || q2 !== T)); for (const it of L) if (it) ops.push({ op: "item", slide: i, item: it.n, color: HEXOF(m[2]) }); } continue; }
    if ((m = /^make\s+(?:the\s+|all (?:the )?)?(titles?|headings?|text|words|points|bullets)(?:\s+(?:on|of|in)\s+.+?)?\s+(?:a (?:bit|little|lot) |much )?(bigger|larger|smaller|bold|bolder)\b/i.exec(part))) { const f = /smaller/i.test(m[2]) ? 0.82 : 1.22; for (const i of which(part, view, /s$/i.test(m[1]) && /titles|headings/i.test(m[1]) || ALLW.test(q) ? "all" : "")) { const s = view.slides[i], T = titleOf(s), L = /title|heading/i.test(m[1]) ? [T] : s.items.filter((q2) => q2.type === "text" && q2.text && (/text|words/i.test(m[1]) || q2 !== T)); for (const it of L) if (it) ops.push(/bold/i.test(m[2]) ? { op: "item", slide: i, item: it.n, b: true } : { op: "item", slide: i, item: it.n, size: Math.round(it.size * f) }); } continue; }
    if ((m = /^(?:change|replace|swap|correct|fix|update)\s+(?:the\s+)?(.+?)\s+(?:to|with|for|into)\s+(.+)$/i.exec(part))) {
      const a0 = m[1].replace(/\s+(?:on|of) (?:slide \d+|this slide|(?:the )?(?:first|last|second|third) slide)$/i, ""), a = bare(a0), b = bare(m[2].replace(/\s+on (?:slide \d+|this slide|every slide|all (?:the )?slides)$/i, "")), re = new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"), "i"), part2 = /^(?:title|heading)$/i.test(a), said = /\bslide\b/i.test(q); let hit = 0;
      for (const i of said ? which(part, view) : part2 ? [view.cur - 1] : view.slides.map((s, j) => j)) for (const it of view.slides[i].items) if (it.type === "text" || it.type === "shape") { if (part2 ? it === titleOf(view.slides[i]) : a.length > 1 && re.test(it.text || "")) { ops.push({ op: "item", slide: i, item: it.n, text: part2 ? b : it.text.replace(re, () => b) }); hit++; } } if (hit) continue;
    }
    if (/^(?:please\s+)?(?:let|make|have)\b.*\bslides?\b.*\bmorph\b|^(?:please\s+)?morph\s+(?:the\s+|all\s+|every\s+)?slides?\b/i.test(part)) { ops.push({ op: "transition", slides: which(part, view, "all"), to: "morph" }); continue; }      // 3.578.0
    if ((m = /^(?:add|use|set|put|make|give)\b.*?\b(fade|push|wipe|zoom|morph)\b.*\btransitions?\b|\btransitions?\b.*\b(fade|push|wipe|zoom|morph)\b/i.exec(part))) { ops.push({ op: "transition", slides: which(part, view, "all"), to: (m[1] || m[2]).toLowerCase() }); continue; }
    if (CREATIVE.test(q) && !/\b(?:titles?|words?|text|points?|pictures?|wording|notes?|colou?rs?)\b/i.test(q) && part.split(/\s+/).length < 16) { const L = which(part, view, /\bthis slide\b|\bslide \d/i.test(q) ? "" : "all"); ops.push({ op: "redesign", only: L.length === view.slides.length ? null : L, ask: true }); continue; }
    if (!ok) left.push(part);
  }
  return { ops, whole: !left.length && !!ops.length, left };
}
function changeMessages(changes, view, o) {
  const x = o || {}, r = (v, of) => Math.round((v / of) * 100) / 100, L = view.slides.map((s, i) => `SLIDE ${i + 1}${i === view.cur - 1 ? " (Tim is on it)" : ""}: ` + JSON.stringify({ items: s.items.map((it) => Object.assign({ item: it.n, is: it.type === "shape" ? "shape " + (it.shape || "") : it.role && it.type === "text" ? it.role : it.type }, it.text ? { text: String(it.text).slice(0, 400), size: it.size, color: it.color } : {}, it.fill ? { fill: it.fill } : {}, { x: r(it.x, view.w), y: r(it.y, view.h), w: r(it.w, view.w), h: r(it.h, view.h) }, it.table ? { table: it.table } : {})), notes: s.notes ? s.notes.slice(0, 200) : undefined }));
  return [{ role: "system", content: "You are Kevin, a graphic designer working on the presentation that is open. You see every slide as it is now. Write ONLY what must change so it does what Tim asks - everything you do not name stays exactly as it is.\n\nReply with ONLY JSON: {\"changes\": [ … ]}, each one of:\n"
    + "- {\"slide\": 2, \"item\": 3, \"text\": \"…\", \"size\": 40, \"color\": \"#rrggbb\", \"font\": \"…\", \"b\": true, \"align\": \"left | center | right\", \"fill\": \"#rrggbb\", \"x\", \"y\", \"w\", \"h\"} - only the keys that change (x, y, w, h are shares of the slide); \"delete\": true takes it out\n"
    + "- {\"slide\": 2, \"look\": \"cards\", \"title\": \"…\", \"points\": [\"Head: words\"]} - the whole slide designed again in that look (what you leave out stays as it is)\n- {\"insert\": {\"look\": \"split\", \"title\": \"…\", \"points\": [], \"picture\": \"…\"}, \"after\": 3} - a new slide\n"
    + "- {\"slide\": 2, \"add\": {\"type\": \"text | shape\", \"text\": \"…\", \"shape\": \"" + SC.SHAPES.join(" | ") + "\", \"fill\", \"color\", \"size\", \"x\", \"y\", \"w\", \"h\"}} - in a free part of the slide\n- {\"slide\": 2, \"picture\": \"<a prompt for an AI picture>\"}; {\"slide\": 2, \"words\": \"TIGER ART\"} = vanishing point words; {\"slide\": 2, \"notes\": \"…\"}; {\"slide\": 2, \"bg\": \"#rrggbb\"}; {\"slide\": 4, \"delete\": true}; {\"slide\": 4, \"move\": 2}\n"
    + "- {\"theme\": {\"bg\", \"title\", \"text\", \"accent\", \"accent2\": \"#rrggbb\", \"titleFont\", \"font\"}, \"motif\": \"" + SL.MOTIFS.join(" | ") + "\"} - the whole deck's colours and fonts\n\"slide\": \"all\" works for bg.\n\nTHE LOOKS:\n" + LOOKSAY + "\n\n" + RULES
    + ((x.pictures || []).length ? "\nTim's own pictures (\"photo\": \"p1\" in a look or on a slide): " + x.pictures.map((p) => `${p.id} = ${String(p.desc || "").slice(0, 100)}`).join("; ") : "") },
  { role: "user", content: `"${view.title}" NOW:\n${L.join("\n")}\n\nTIM WANTS: ${String(changes || "").slice(0, 4000)}` }];
}
const HOLDS = ["title", "sub", "points", "points2", "left", "right", "number", "label", "quote", "by", "words", "picture", "photo", "chart", "table", "notes"];
/** the model's changes as ops that can be done (pure) */
function cleanOps(L, view, o) {
  const x = o || {}, n = view.slides.length, out = [], num = (v, a, b) => { const k = typeof v === "string" && /%\s*$/.test(v) ? parseFloat(v) / 100 : +v; return v != null && v !== "" && Number.isFinite(k) ? Math.max(a, Math.min(b, k)) : undefined; };
  const cont = (c) => { const q = {}; for (const k of HOLDS) if (c[k] !== undefined && c[k] !== null) q[k] = c[k]; q.look = SL.LOOKS.includes(c.look) ? c.look : ""; return photo(q, x.pictures); };
  for (const c of (Array.isArray(L) ? L : []).slice(0, 80)) {
    if (!c || typeof c !== "object") continue;
    if (c.theme && typeof c.theme === "object") { const t = {}; for (const k of SC.BRAND_KEYS) if (HEXOF(c.theme[k])) t[k] = HEXOF(c.theme[k]); for (const k of ["font", "titleFont"]) { const f = SC.FONTS.find((q) => norm(q) === norm(c.theme[k])); if (f) t[k] = f; } if (Object.keys(t).length) out.push({ op: "theme", theme: t }); if (c.slide == null) continue; }
    if (c.insert && typeof c.insert === "object") { const q = cont(c.insert); if (Object.keys(q).length > 1) out.push({ op: "insert", after: Math.max(0, Math.min(n, Number.isFinite(+c.after) && c.after != null ? Math.round(+c.after) : view.cur)), content: q }); continue; }
    const all = /^all$/i.test(String(c.slide)), i = all ? -1 : Math.round(+c.slide) - 1, s = view.slides[i]; if (!all && !s) continue; const T = all ? view.slides.map((q, j) => j) : [i];
    if (HEXOF(c.bg)) out.push({ op: "bg", slides: T, color: HEXOF(c.bg) }); if (all) continue;
    if (c.item == null && c.delete === true) { if (n > 1) out.push({ op: "remove", slide: i }); continue; } if (c.move != null && Number.isFinite(+c.move)) { out.push({ op: "move", slide: i, to: Math.max(0, Math.min(n - 1, Math.round(+c.move) - 1)) }); continue; }
    if (c.item != null) {
      const it = s.items.find((q) => q.n === +c.item); if (!it) continue; const p = { op: "item", slide: i, item: it.n }; if (c.delete === true) { p.delete = true; out.push(p); continue; }
      if (typeof c.text === "string" && c.text.trim() && c.text !== it.text && it.type !== "image") p.text = c.text.replace(/\\n/g, "\n").slice(0, 4000); const z = num(c.size, 8, 300); if (z !== undefined && Math.round(z) !== Math.round(it.size || 0)) p.size = z > 8 ? Math.round(z) : undefined; if (HEXOF(c.color) && HEXOF(c.color) !== it.color) p.color = HEXOF(c.color); if (HEXOF(c.fill) && it.type === "shape" && HEXOF(c.fill) !== it.fill) p.fill = HEXOF(c.fill);
      const f = SC.FONTS.find((q) => norm(q) === norm(c.font)); if (f) p.font = f; for (const k of ["b", "i"]) if (typeof c[k] === "boolean") p[k] = c[k]; if (["left", "center", "right"].includes(c.align)) p.align = c.align;
      for (const [k, of] of [["x", view.w], ["y", view.h], ["w", view.w], ["h", view.h]]) { const v = num(c[k], -0.2, 1.2); if (v !== undefined && Math.abs(v * of - it[k]) > 6) p[k] = Math.round(v * of); } if (p.size === undefined) delete p.size; if (Object.keys(p).length > 3) out.push(p); continue;
    }
    if (c.add && typeof c.add === "object") { const a = c.add, sh = a.type === "shape" || (a.shape && !a.text), q = { type: sh ? "shape" : "text", text: String(a.text || "").slice(0, 2000), shape: SC.SHAPES.includes(a.shape) ? a.shape : "rect", fill: HEXOF(a.fill), color: HEXOF(a.color), size: num(a.size, 8, 300), b: a.b === true, align: a.align, x: num(a.x, 0, 1), y: num(a.y, 0, 1), w: num(a.w, 0.01, 1), h: num(a.h, 0.005, 1) }; if (sh || q.text.trim()) out.push({ op: "add", slide: i, item: q }); continue; }
    if (c.look || c.title !== undefined || c.points !== undefined || c.quote !== undefined || c.number !== undefined || c.chart || c.table) { out.push({ op: "look", slide: i, content: cont(c) }); continue; }
    if (typeof c.words === "string" && c.words.trim()) out.push({ op: "words", slide: i, text: c.words.trim().slice(0, 60), color: HEXOF(c.color) }); if (typeof c.picture === "string" && c.picture.trim()) out.push({ op: "picture", slide: i, prompt: c.picture.trim().slice(0, 400) }); if (c.photo) { const p = (x.pictures || []).find((q) => q.id === String(c.photo).trim()); if (p) out.push({ op: "photo", slide: i, src: p.src }); }
    if (typeof c.notes === "string") out.push({ op: "notes", slide: i, text: c.notes.slice(0, 4000) }); if (SC.TRANSITIONS.includes(c.transition)) out.push({ op: "transition", slides: [i], to: c.transition });
  }
  return out;
}
/** a new look for the whole deck: the model picks the looks, the pictures and the colours - never the words (bitGen's own choice when it cannot) */
async function restyle(op, view, changes, complete, llm_file, dir) {
  const plainTheme = view.theme !== "brand" && ["plain", ""].includes(view.theme), L = view.slides.map((s, i) => `${i + 1}. ` + JSON.stringify(s.holds)), out = { op: "redesign", only: op.only || null, looks: {}, extra: {}, motif: "", theme: null }; let P = null;
  try { const r = await complete({ messages: [{ role: "system", content: "You are Kevin, a graphic designer who hates boring slides. Tim's presentation gets a new design; every word of it stays. For each slide pick the LOOK that suits what it holds, never the same one twice running, and a picture prompt where a picture would help (no text in it). Reply with ONLY JSON: {\"mood\": \"three words\", \"motif\": \"" + SL.MOTIFS.join(" | ") + "\", \"palette\": {\"bg\", \"title\", \"text\", \"accent\", \"accent2\": \"#rrggbb\"}, \"titleFont\": \"Impact | Georgia | Garamond | Trebuchet MS | Segoe UI\", \"slides\": [{\"slide\": 1, \"look\": \"cover\", \"picture\": \"…\"}]}\n\nTHE LOOKS:\n" + LOOKSAY }, { role: "user", content: `"${view.title}":\n${L.join("\n")}\n\nTIM SAID: ${String(changes).slice(0, 1500)}` }], temperature: 0.7, max_tokens: 400 + view.slides.length * 110, llm_file: llm_file || undefined, think: "low" }); if (r && r.ok) P = parse(require("./llmChat").stripThinking ? require("./llmChat").stripThinking(String(r.text || "")) : r.text); } catch (e) { P = null; }
  for (const s of (P && Array.isArray(P.slides) ? P.slides : [])) { const i = Math.round(+(s && s.slide)) - 1; if (!view.slides[i]) continue; if (SL.LOOKS.includes(s.look)) out.looks[i] = s.look; if (typeof s.picture === "string" && s.picture.trim()) out.extra[i] = { picture: s.picture.trim().slice(0, 300) }; }
  if (P && SL.MOTIFS.includes(P.motif)) out.motif = P.motif; if ((plainTheme || (P && P.palette && /\bcolou?rs?\b/i.test(changes))) && !op.only) out.theme = themeOf(P, `${changes} ${view.title} ${view.slides.map((s) => s.title).join(" ")}`, dir); out.model = !!P; return out;
}
async function change(core, o) {
  const x = o || {}, LC = require("./llmChat"), complete = x.complete || ((y) => LC.complete(core, y)), view = x.view, S = simple(x.changes, view, x); let ops = S.ops, how = "words", why = "";
  if (!S.whole) {
    const msgs = changeMessages(x.changes, view, x);
    for (let k = 0; k < 2; k++) {
      let r; try { r = await complete({ messages: msgs, temperature: 0.4, max_tokens: 4000, llm_file: x.llm_file || undefined, think: "low" }); } catch (e) { r = { ok: false, error: e.message }; }
      if (!r || !r.ok) { why = (r && r.error) || "the LLM did not answer"; break; } const p = parse(LC.stripThinking ? LC.stripThinking(String(r.text || "")) : r.text), L = p ? cleanOps(p.changes || p.ops || (p.slide != null || p.insert ? [p] : p.slides) || [], view, x) : [];
      if (L.length) { const own = S.ops.filter((q) => ["logo", "words"].includes(q.op) && !L.some((z) => z.op === q.op)); ops = L.concat(own); how = "model"; break; } why = p ? "it named nothing that changes" : "its answer was not the JSON asked for"; msgs.push({ role: "assistant", content: String(r.text || "").slice(0, 3000) }, { role: "user", content: "That changes nothing. Reply with ONLY {\"changes\": [ … ]} using the slide and item numbers above." });
    }
  }
  const at = ops.findIndex((q) => q.op === "redesign" && q.ask); if (at >= 0) ops[at] = await restyle(ops[at], view, x.changes, complete, x.llm_file, x.direction ? require("./creativeDirection").theme(x.direction) || x.direction : null);
  if (!ops.length) return { error: `could not work out what to change on the slides (${String(why || "nothing to change").slice(0, 160)}) - say it as "make the titles bigger", "change … to …", "put my logo on every slide" or "make slide 3 more creative"` };
  return { ops, how, left: how === "words" ? S.left : [] };
}
module.exports = { design, change, simple, cleanOps, parse, fallback, themeOf, countOf, which, logoFor, ensurePlan, designMessages, changeMessages };
