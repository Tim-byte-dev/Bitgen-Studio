// bitGen Studio — lib/openDoc.js (3.539.0): 📂 THE DOCUMENT THAT IS OPEN IS THE ONE THEY WORK ON. Tim (24 Dec, verbatim): "please check kevin and leslie
// again, i asked for a vanishing point text and my logo and it gave me a generic new document - please make kevin and leslie work on the open document
// unless i ask for a new design. if no document is open then create a new document. kevin should also be able to work on slides and be creative".
// Kevin knew only the pieces he had made himself (lib/designPieces.js); what stood open in the image editor never reached him, so anything else was a new design.
// The page sends what is open with every message to a character (static/opendocs.js -> {front, editor, slides, music}):
//   clean(o) (pure)                 that snapshot made safe | null
//   block(open, o) (pure)           what the designer is told: what is open, the EDIT: open | … and SLIDES: … lines
//   decide(text, turns, open, o) (pure) -> {app: "editor" | "slides", how: "open" | "new" | "", whole, words}
//        open = on the document that is open; new = he said new / another / from scratch, or named a whole different piece while a finished one is open;
//        "" = no work asked for here, or it is a piece he named (lib/designerKevin.js changeOf has it)
//   parseSlides(reply) (pure)       the SLIDES line out of his answer -> {text, slides: {how, words} | null}
//   settle(o) (pure)                his answer + the decision -> {design, reply} | null (the ordinary way)
//   ensure(ops, changes, view, pictures) (pure) -> [what was added]   what was asked for in so many words and a small model left out: vanishing point words, the logo …
"use strict";
const DK = () => require("./designerKevin"), DB = () => require("./designBrief"), CR = () => require("./designCraft"), DP = () => require("./designPieces");
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, n), low = (t) => String(t || "").toLowerCase();
const noQ = (t) => String(t || "").replace(/["“][^"”]*["”]/g, " ~ ");

function clean(o) {
  if (!o || typeof o !== "object") return null; const out = { front: "", editor: null, slides: null, music: null }, n = (v) => Math.max(0, Math.min(60000, Math.round(+v || 0)));
  const e = o.editor; if (e && typeof e === "object" && n(e.w) && n(e.h)) out.editor = { doc: str(e.doc, 40), title: str(e.title, 120), bgi: str(e.bgi, 120), w: n(e.w), h: n(e.h), wmm: +e.wmm > 0 ? Math.round(+e.wmm * 10) / 10 : 0, hmm: +e.hmm > 0 ? Math.round(+e.hmm * 10) / 10 : 0, dpi: n(e.dpi), pages: (Array.isArray(e.pages) ? e.pages : []).slice(0, 12).map((p) => str(p, 40)), blank: e.blank === true,
    layers: (Array.isArray(e.layers) ? e.layers : []).slice(0, 40).map((l) => ({ name: str(l && l.name, 60), type: str(l && l.type, 12), text: str(l && l.text, 160) })) };
  const s = o.slides; if (s && typeof s === "object") out.slides = { title: str(s.title, 120), blank: s.blank === true, cur: Math.max(1, n(s.cur) || 1), count: Math.max(1, n(s.count) || 1), slides: (Array.isArray(s.slides) ? s.slides : []).slice(0, 40).map((t) => str(t, 90)) };
  const m = o.music; if (m && typeof m === "object" && str(m.lyrics, 20000)) out.music = { title: str(m.title, 120), style: str(m.style, 400), length: Math.min(600, n(m.length)), lyrics: String(m.lyrics).replace(/\r/g, "").trim().slice(0, 12000) };
  out.front = ["editor", "slides"].includes(o.front) && out[o.front] ? o.front : out.editor ? "editor" : out.slides ? "slides" : "";
  return out.editor || out.slides || out.music ? out : null;
}

/* ---- what he asks for */
const PIECE = "(?:posters?|fl[iy]ers?|leaflets?|brochures?|business cards?|cards?|postcards?|banners?|invitations?|invites?|certificates?|menus?|thumbnails?|letterheads?|stickers?|labels?|signs?|(?:album |book |podcast |magazine )?covers?|(?:social |instagram |facebook )?posts?|stor(?:y|ies)|logos?)";
const DOCW = "(?:documents?|docs?|designs?|files?|canvas|project|artwork|layout|" + PIECE + "|ones?|versions?|presentations?|decks?|slide ?shows?|songs?)";
const NEW = new RegExp("\\b(?:new|another|separate|different|fresh|blank|second|extra|one more)\\s+(?:[\\w'-]+\\s+){0,3}?" + DOCW + "\\b|\\bfrom scratch\\b|\\bstart (?:again|over|afresh|fresh)\\b|\\b(?:in|as|into|open|create|make|start) an? new (?:one|tab|window|file)\\b", "i");
const NOTNEW = new RegExp("\\b(?:not|don['’]?t|do not|never|no|without|instead of|rather than)\\s+(?:[\\w'’-]+\\s+){0,5}?(?:new|another|separate|different|fresh|blank|second)\\s+(?:[\\w'-]+\\s+){0,2}?" + DOCW + "\\b", "gi");
const HERE = new RegExp("\\b(?:open|opened|current|existing|same)\\s+(?:[\\w'-]+\\s+){0,2}?" + DOCW.replace("|ones?", "|ones?|page|picture|photo|image|slides?") + "\\b|\\bthis (?:[\\w'-]+\\s+)?(?:" + DOCW + "|page|picture|photo|image|slide)\\b|\\bon (?:this|here|it)\\b|\\b(?:what|the one)(?:['’]s| is| i have| i['’]ve got)? (?:already )?open\\b|\\bi have open\\b", "i");
const WHOLE = new RegExp("\\b(?:an?|some|two|three|four|my|our)\\s+(?:[\\w'’-]+\\s+){0,4}?" + PIECE + "\\b", "i");
const PUTVERB = new RegExp("\\b(?:add|put|place|insert|include|stick|drop|use|replace|swap|change|move|remove|delete|give|bring)\\b[^.;!?]{0,40}$", "i");
const SLIDEW = /\b(?:slides?|slide ?shows?|decks?|presentations?|power ?points?|pptx?|keynote)\b/i;
const EDITW = new RegExp("\\bimage[- ]?editor\\b|\\b" + PIECE.replace("|stor(?:y|ies)|logos?", "") + "\\b", "i");
const DO = /\b(?:make|create|design|do|draw|write|build|generate|add|put|place|insert|include|use|give|set|turn|change|fix|correct|swap|replace|update|tweak|adjust|move|shift|remove|delete|take|get rid of|cut|clip|curve|arch|bend|rotate|tilt|warp|fade|cent(?:re|er)|align|rename|recolou?r|restyle|redesign|redo|rework|improve|finish|fill|jazz|spice|liven|tidy|polish|brighten|darken|lighten|shorten|animate|illustrate|continue|carry on|wants?|needs?|looking for|would like|['’]d like|(?:can|could|may) (?:i|we) (?:have|get)|let['’]?s have|have a go|try|go)\b/i;
const THING = /\b(?:vanishing|perspective|text|words?|title|sub ?title|heading|headline|tagline|slogan|letters?|lettering|type|fonts?|logos?|emblem|back ?grounds?|pictures?|photos?|images?|colou?rs?|price|date|day|time|venue|address|phone|e-?mail|web ?sites?|shapes?|circles?|stars?|hearts?|badges?|frames?|borders?|lines?|bars?|icons?|layers?|shadows?|glow|outline|gradient|puzzle|jigsaw|arc|curve|mask|clipping|blend|light(?:s|ing)?|spot ?lights?|layout|spacing|margins?|page|documents?|designs?|charts?|graphs?|tables?|points?|bullets?|notes|quotes?|theme|look|style|it|this|that|them|everything|creative|bigger|smaller|bolder|brighter|darker)\b/i;

const wantsNew = (t) => NEW.test(noQ(t).replace(NOTNEW, " "));
const saysHere = (t) => HERE.test(noQ(t)) || new RegExp(NOTNEW.source, "i").test(noQ(t));
/** a whole piece named as a thing to be made ("a poster for the market"), not something to put on one ("add a sign", "with my logo") -> its words | "" */
function wholePiece(t0) {
  const t = noQ(t0).replace(/\b(?:my|our|his|the|this|that|jason['’]?s) logos?\b/gi, " ~ "), m = WHOLE.exec(t); if (!m) return "";
  const before = t.slice(0, m.index); if (PUTVERB.test(before)) return ""; if (/\b(?:on|onto|to|in|into|of|from|like|for)\s*$/i.test(before)) return "";
  if (/^(?:my|our)\b/i.test(m[0]) && !/\b(?:make|design|create|do|need|want)\W*(?:me|us)?\W*$/i.test(before)) return "";
  return m[0];
}
const done = (e) => e.layers.filter((l) => l.type === "text" && l.text).length >= 3;
/** what this message means for what is open (pure). o = {pieces, his} */
function decide(text, turns, open, o) {
  const x = o || {}, none = { app: "", how: "", whole: "", words: "" }, K = DK(); let t = String(text || "").trim(); if (!t || t.length > 4000) return none;
  const S = open || {}, un = /\b(?:undo|put (?:it|that) back|revert)\b/i.test(t);
  // "yes, do it": what he asked for just before
  if (t.split(/\s+/).length < 9 && !DO.test(t.replace(/\b(?:do|go|go ahead|start|try)\b(?: (?:it|that|for it|ahead|on))?/gi, " ")) && K.strongGo(t, turns)) { const u = (turns || []).filter((q) => q && q.role === "user").reverse().slice(0, 4).map((q) => String(q.content || "")).find((q) => DO.test(noQ(q)) && (THING.test(noQ(q)) || SLIDEW.test(q))); if (u) t = u; }
  const q = noQ(t);
  if (/^\s*(?:so |ok(?:ay)?,? |and |but )?(?:how (?:do|would|can|should|does|did|much|many|long|big|is|are)\b|how to\b|what(?:['’]s| is| are| was| do| does| did| size| colou?r| font)\b|why (?!don|not)|which\b|who\b|when\b|where\b|should i\b|do you (?:think|like|know)\b|did (?:you|it)\b|have you\b|is (?:it|the|that|this)\b|are (?:the|they|you)\b)/i.test(t)) return none;
  if (/\b(?:do(?:n['’]?t| not))\s+(?:make|do|change|touch|start|design|print)\b(?![^.;]*\bnew\b)|^\s*(?:no|nah|wait|stop|hold (?:on|off)|cancel|never ?mind|leave it)\b(?![^.;]*\b(?:make|put|add|use|on the)\b)/i.test(t)) return none;
  if (K.siteTalk(t, []) && !EDITW.test(q) && !SLIDEW.test(q) && (/\bhome ?page\b|\bweb ?pages?\b|\b(?:html|css)\b/i.test(q) || !/\bweb ?site (?:address|name|line)\b|\b(?:add|put|include|use|with)\b[^.;]{0,30}\bweb ?site\b|\.(?:com|au|net|org|shop)\b/i.test(t))) return none;
  if (require("./goalAgent").boxJob(t) && !SLIDEW.test(q) && !saysHere(t)) return none;
  const works = DO.test(q) && (THING.test(q) || SLIDEW.test(q) || EDITW.test(q) || Object.keys(CR().asked(t)).length > 0) || (wantsNew(t) && !/\b(?:car|job|house|phone|year)\b/i.test(q))
    || (t.split(/\s+/).length < 16 && !/\?\s*$/.test(t) && (Object.keys(CR().asked(t)).length > 0) && !/\b(?:is|are|was|were|looks?|looked|love|loved|like|liked|hate|nice|great|good|cool|thanks|awesome|perfect)\b/i.test(q)); if (!works && !un) return none;
  const app = SLIDEW.test(q) && !(EDITW.test(q) && !/\bslides?\b/i.test(q)) ? "slides" : EDITW.test(q) ? "editor" : S.front || "editor";
  const nw = wantsNew(t), here = saysHere(t), doc = S[app] || null;
  if (app === "slides") {
    const full = /\b(?:an?|some|the)\s+(?:[\w'-]+\s+){0,4}?(?:slide ?shows?|decks?|presentations?|power ?points?)\b/i.test(q) && /\b(?:make|create|build|design|write|do|generate|prepare|need|want)\b/i.test(q) && !/\b(?:to|in|on|into|of) (?:the|my|this|our)\b[^.;]{0,20}\b(?:slide ?show|deck|presentation)\b/i.test(q);
    if (!doc) return { app, how: "new", whole: "presentation", words: t };
    if (nw && !here && !/\bnew slides?\b/i.test(q.replace(/\bslide ?shows?\b/gi, ""))) return { app, how: "new", whole: "presentation", words: t };
    if (doc.blank && !un) return { app, how: "new", whole: "presentation", words: t, blank: true };
    return { app, how: full && !here && !/\b(?:this|it|better|nicer)\b/i.test(q) ? "new" : "open", whole: full ? "presentation" : "", words: t };
  }
  if (x.his) return none;
  const whole = wholePiece(t), pieces = x.pieces || [], cur = doc && doc.bgi ? pieces.find((p) => low(p.bgi) === low(doc.bgi)) : null;
  if (!here && !nw) {                                                             // a piece of his, by its name or "your last job": that one
    const plain = (s) => low(s).replace(/\.bgi$/, "").replace(/\b(?:poster|flyer|card|business card|design|banner|logo)\b/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim(), flat = " " + low(q).replace(/[^\p{L}\p{N}]+/gu, " ") + " ";
    if (/\b(?:last|previous|earlier) (?:job|piece|design|work|one|poster|flyer|card|business card|banner|logo|menu|sign|label|letterhead|invitation|certificate|box)\b/i.test(q) && !(cur && pieces[0] === cur)) return none;
    if (pieces.some((p) => { const w = plain(p.title); return w.length > 3 && flat.includes(" " + w + " ") && !(cur && p === cur); }) && !whole) return none;
    const said = /\b(?:the|that|your) ((?:business )?[a-z]+)\b/gi; for (const m of q.matchAll(said)) { const k = DB().kindOf(m[1]); if (k && k !== "logo" && (!cur || cur.kind !== k) && pieces.some((p) => p.kind === k) && !(doc && low(doc.title).includes(k))) return none; }
  }
  if (!doc) return whole || nw || !pieces.length || !K.wantsChange(t, turns, pieces) ? { app, how: "new", whole, words: t } : none;
  if (nw && !here) return { app, how: "new", whole, words: t };
  if (whole && !here) {
    const size = DB().sizeOfBrief(t, DB().kindOf(whole)), ar = doc.w / doc.h, other = size && Math.abs(size.w / size.h / ar - 1) > 0.12, small = /\bbusiness card/i.test(whole) && (doc.wmm > 140 || (Math.abs(ar - 90 / 55) > 0.2 && Math.abs(ar - 55 / 90) > 0.03));
    if (other || small || (!doc.blank && done(doc))) return { app, how: "new", whole, words: t, kept: !doc.blank };      // a finished piece is never written over by a different one
  }
  return { app, how: "open", whole: whole && doc.blank ? whole : "", words: t, blank: doc.blank };
}

/* ---- what he is told, and his line */
function block(open, o) {
  const x = o || {}, S = open || {}, e = S.editor, s = S.slides, L = [];
  if (e) L.push(`OPEN NOW IN THE IMAGE EDITOR${S.front === "editor" && s ? " (the one Tim is on)" : ""}: "${e.title || "Untitled"}", ${e.wmm ? `${e.wmm} × ${e.hmm} mm` : `${e.w} × ${e.h} px`}${e.pages.length > 1 ? ", pages " + e.pages.join(" + ") : ""}${e.blank ? " - an empty page" : ": " + (e.layers.map((l) => (l.text ? `${l.name || "text"} "${l.text.slice(0, 60)}"` : l.name || l.type)).slice(0, 16).join(", ") || "a picture")}.`);
  if (s) L.push(`OPEN NOW IN SLIDES${S.front === "slides" ? " (the one Tim is on)" : ""}: "${s.title}", ${s.blank ? "empty" : `${s.count} slides, he is on slide ${s.cur}: ` + s.slides.map((t, i) => `${i + 1}. ${t || "(no title)"}`).slice(0, 20).join("; ")}.`);
  if (!x.words) {
    if (e) L.push("YOU WORK ON THE DOCUMENT THAT IS OPEN. Whatever Tim asks for - words, vanishing point text, his logo, a picture, a change - goes on it with this line at the end of your answer:\nEDIT: open | <everything he asked for, in his exact words>\nThe DESIGN line starts a NEW document: only when he asks for a new one, or for a whole different piece.");
    else L.push("Nothing is open in the image editor: a design starts a new document there (the DESIGN line).");
    L.push("YOU ALSO DESIGN SLIDES in bitGen's Slides docker, and you do it like a designer, never a page of bullet points: full pictures, one huge number, a quote, cards, steps, a comparison, a chart, colour blocks, vanishing point words, Tim's logo. The line for it:\n"
      + (s && !s.blank ? "SLIDES: open | <what to change or add, in his exact words>   (the presentation that is open - always this one unless he asks for a new one)\n" : "") + "SLIDES: new | <what it is about, how many slides, every fact and word he gave>\nOne line at most: DESIGN, EDIT or SLIDES.");
  }
  return L.join("\n");
}
/** the last thing he reads when there is work to do (pure) */
function nudge(d, open) {
  if (d.app === "slides") return d.how === "open" ? `TIM WANTS THIS DONE ON THE PRESENTATION THAT IS OPEN ("${open.slides.title}"). End your answer with the line: SLIDES: open | <everything he asked for, in his exact words>` : "TIM WANTS A PRESENTATION MADE NOW. End your answer with the line: SLIDES: new | <what it is about and every word and fact he gave>";
  return d.how === "open" ? `TIM WANTS THIS ON THE DOCUMENT THAT IS OPEN ("${open.editor.title || "Untitled"}"), not on a new one. End your answer with the line: EDIT: open | <everything he asked for, in his exact words>. Only ask him something if you truly cannot guess it.` : DK().nudge();
}
function parseSlides(reply) {
  let hit = null; const L = String(reply || "").split(/\r?\n/), keep = [];
  for (let i = 0; i < L.length; i++) {
    const m = /^[\s*_`>•#-]*SLIDES[*_`]*\s*:[*_`]*\s*(.*?)\s*$/.exec(L[i]); if (!m) { keep.push(L[i]); continue; }
    let body = m[1]; while (i + 1 < L.length && /^\s*(?:[-*•–]|\d+[.)])\s+\S/.test(L[i + 1])) body += (body ? "; " : "") + L[++i].replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, "").trim();
    const k = /^["“']?(open|new|this|the open one|a new one)["”']?\s*(?:[|:–-]\s*|$)/i.exec(body), words = (k ? body.slice(k[0].length) : body).replace(/^[*_`"\s]+|[*_`\s]+$/g, "").trim(); if (!hit && (words.length > 3 || k)) hit = { how: k ? (/new/i.test(k[1]) ? "new" : "open") : "", words: words.slice(0, 3000) };
  }
  return { text: keep.join("\n").replace(/\n{3,}/g, "\n\n").trim(), slides: hit };
}
/** his answer and the decision -> {design: {brief, edit}, reply} | null. o = {d, open, edit, design, slides, text, reply, dodged, pieces} (pure)
 *  The words that count are Tim's own; what the model wrote is only added when it says more than he did in this message. */
function settle(o) {
  const x = o || {}, d = x.d || {}, open = x.open || {}, line = x.slides || x.edit || x.design, asked = /\?["”')*_]*\s*(?:\S{1,3}\s*)?$/.test(String(x.reply || "").trim());
  const toOpen = x.edit && /^(?:the )?(?:open|opened|current|this)(?: (?:one|document|piece|design))?$/i.test(x.edit.which || ""), named = x.edit && x.edit.which && !toOpen && x.pieces && x.pieces.length ? DP().pick(x.pieces, x.edit.which) : null;
  let app = d.app, how = d.how, words = d.words || "";
  if (!how) { if (x.slides) { app = "slides"; how = x.slides.how === "open" && open.slides && !open.slides.blank ? "open" : "new"; } else if (toOpen && open.editor) { app = "editor"; how = "open"; } else return null; }
  else if (!line && !x.dodged && asked && !/["“]/.test(String(x.text || ""))) return null;        // he asks something first
  else if (app === "editor" && x.slides && !EDITW.test(noQ(words))) { app = "slides"; how = d.how === "new" ? "new" : x.slides.how === "new" || !open.slides || open.slides.blank ? "new" : "open"; }
  const mine = x.slides ? x.slides.words : x.edit ? x.edit.changes : x.design ? x.design.brief : "", t0 = words || mine || String(x.text || "");
  // "yes do it" / "put it on there": the model's line has the whole of it; else Tim's own words, with what the model added behind them
  const thin = noQ(t0).split(/\s+/).length < 7 && mine.length > t0.length, all = thin ? mine : t0;
  if (app === "slides") {
    const title = how === "open" ? open.slides.title : "", brief = thin || !mine ? all : mine.length > all.length * 1.2 ? all + "\nThe designer's idea: " + mine : all;
    return { design: { brief: how === "open" ? `Slides "${title}": ${all}` : `Slides: ${all}`, edit: { app: "slides", mode: how, title: title || "the presentation", changes: brief, print: false } }, reply: x.reply };
  }
  if (how === "new") return null;                                                  // the ordinary way: the DESIGN line / the net
  const idea = !thin && mine && low(mine) !== low(all) ? mine.slice(0, 900) : "", e = open.editor; if (!e) return null; if (named && low(named.bgi) !== low(e.bgi) && !saysHere(x.text)) return null;
  const P = (x.pieces || []).find((p) => p.bgi && low(p.bgi) === low(e.bgi)), base = { app: "editor", doc: e.doc, title: e.title || "the open document", id: P ? P.id : "", bgi: P ? e.bgi : "" };
  if (d.whole && e.blank && Math.max(e.w, e.h) <= 8000) { const b = thin || !mine ? all : `${all}\n${mine}`; return { design: { brief: all, edit: Object.assign(base, { mode: "into", changes: b, print: /\b(?:print|pdf)\b/i.test(all), size: { w: e.w, h: e.h, wmm: e.wmm, hmm: e.hmm, dpi: e.dpi } }) }, reply: x.reply }; }
  const pdf = /\bpdf\b/i.test(all) && !/["“]|\b(?:change|bigger|smaller|add|put|remove|text|logo)\b/i.test(all);
  return { design: { brief: pdf ? `The print PDF of "${base.title}"` : `On "${base.title}": ${all}`, edit: Object.assign(base, { mode: "edit", changes: pdf ? "" : all, idea, print: pdf || (!!P && !!P.print) || /\bpdf\b/i.test(all) }) }, reply: x.reply };
}
/** a brief that lost what Tim asked for in so many words (vanishing point text, his logo) gets his words back (pure) */
function whole(brief, words) { let b = String(brief || ""), w = String(words || "").trim(); if (!w) return b;
  const W = wordsFor(w).filter((t) => !new RegExp('["“]' + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '["”]', "i").test(b)); for (const t of W) if (!/["“]/.test(w)) w = w.replace(t, () => `"${t}"`); if (W.length && low(b).includes(low(W[0]))) b = `${b.replace(/[\s.]+$/, "")}. The words on it: ${W.map((t) => `"${t}"`).join(", ")}`; const A = CR().asked(b), lost = Object.keys(CR().asked(w)).some((k) => !A[k]) || (CR().LOGO.test(noQ(w)) && !CR().LOGO.test(noQ(b))) || wordsFor(w).some((t) => !low(b).includes(low(t))); return lost ? `${b.replace(/[\s.]+$/, "")}. Tim's own words: ${w}`.slice(0, 2400) : b; }
/** his words when the model gave none that fit (pure) */
const onIt = (e) => (e.app === "slides" ? (e.mode === "open" ? `Righto - working on "${e.title}" in Slides now.` : "Righto - making the slides now.") : e.mode === "into" ? `Righto - designing it on the page you have open ("${e.title}").` : `Righto - doing that on "${e.title}", the document you have open.`);

/* ---- the net under a change: what he asked for in so many words */
/** words he wants set: "…text saying X" / quoted (pure) */
function wordsFor(t) {
  const s = String(t || ""), qd = [...s.matchAll(/["“]([^"”]{1,160})["”]/g)].map((m) => m[1].trim()).filter(Boolean); if (qd.length) return qd;
  const m = /\b(?:that (?:says|reads)|which says|saying|reading|says|with the words?|(?:the )?words?|text)\s*[:-]?\s+(?!(?:on|in|at|to|and|with|that|which|saying|says|reading|effect|of|going|for|should|like|into|onto|from|my|a|an|it|lying|the)\b)([^,.;!?\n]{2,60}?)(?=\s+(?:and|with|in|on|using|plus)\s+(?:my|the|a|an|our|it)\b|[,.;!?\n]|$)/i.exec(s); return m ? [m[1].trim()] : [];
}
/** the emptiest band across a piece {y, h} (shares), from what has words or is a small picture on it (pure) */
function band(layers, least) {
  const B = (layers || []).filter((l) => !l.back && !l.hidden && l.h > 0 && (l.type === "text" || (l.type === "pixel" && l.w * l.h < 0.5) || (l.type === "shape" && l.w * l.h < 0.25))).map((l) => [Math.max(0, l.y - 0.01), Math.min(1, l.y + l.h + 0.01)]).sort((a, b) => a[0] - b[0]);
  let at = 0.05, best = { y: 0.5, h: 0 }; for (const [a, b] of B.concat([[0.95, 1]])) { if (a - at > best.h) best = { y: at, h: a - at }; at = Math.max(at, b); } if (best.h >= (least || 0.14)) return Object.assign(best, { free: true });
  return { y: 0.55, h: 0.36, free: false };
}
function ensure(ops, changes, view, pictures) {
  const a = CR().asked(changes), added = [], L = (view && view.layers) || [], page = (view.pages || []).length > 1 ? view.pages[0] : undefined, W = wordsFor(changes), low0 = low(changes), say = CR().SAY;
  const hasOp = (k) => ops.some((o) => (o.add || o)[k]), T = L.filter((l) => l.type === "text" && !l.hidden).sort((p, q) => q.size - p.size), ink = () => { const c = T[0] && T[0].color; return c || "#ffffff"; };
  const txt = () => ops.find((o) => o.add && (o.add.type === "text" || o.add.text)) || null;
  // the words he gave are on it, or are put on it (only when he asks for text to be made)
  const wants = Object.keys(a).some((k) => /^(?:plane|path|preset|extrude|warp)$/.test(k)) || /\b(?:add|put|write|make|create|want|need|have|do)\b[^.;]{0,40}\b(?:text|words?|title|heading|lettering|letters)\b/.test(low0);
  const has = (w) => L.some((l) => l.text && low(l.text).replace(/\s+/g, " ").includes(low(w))) || ops.some((o) => low((o.add || o).text || "").replace(/\s+/g, " ").includes(low(w)));
  if (wants && W.length && !has(W[0])) { const b = band(L, 0.1); ops.push({ add: { type: "text", name: "Title", text: W[0], x: 0.08, y: b.y + b.h * 0.2, w: 0.84, size: Math.min(0.13, Math.max(0.05, b.h * 0.5)), font: (T[0] && T[0].font) || "Impact", weight: 800, color: ink(), align: "center" }, page }); added.push(`"${W[0]}"`); }
  // the layer the look goes on: the new words, else the words he names, else the biggest there is
  const target = () => { const n = txt(); if (n) return n.add; const l = (W.length && T.find((q) => low(q.text).includes(low(W[0])))) || T[0]; if (!l) return null; let o = ops.find((q) => q.layer === l.n && !q.delete); if (!o) { o = { layer: l.n }; ops.push(o); } return o; };
  if (a.plane && !hasOp("plane") && !/\b(?:remove|delete|take (?:it )?(?:off|out|away)|lose|get rid of|undo)\b/i.test(changes)) {
    const t = target(); if (t) {
      const had = Object.values((view && view.planes) || {}).flat(), nm = had.find((n) => new RegExp(a.plane, "i").test(n)) || "";
      if (!nm) { const own = t.layer != null ? L.find((l) => l.n === t.layer) : null, b = band(L.filter((l) => l !== own), 0.16), y1 = b.y + b.h - 0.02, y0 = Math.max(b.y + 0.01, y1 - 0.44), wall = a.plane === "wall"; ops.unshift({ planes: [{ name: a.plane, corners: wall ? [[0.05, y0], [0.72, y0 + (y1 - y0) * 0.24], [0.72, y1 - (y1 - y0) * 0.2], [0.05, y1]] : [[0.36, y0], [0.64, y0], [1.04, y1], [-0.04, y1]] }], page }); }
      t.plane = Object.assign({ name: nm || a.plane, x: 0.5, y: 0.5, w: 0.92 }, a.plane === "floor" ? { stretch: true } : {}); for (const k of ["path", "warp", "x", "y"]) if (t.layer != null) delete t[k]; else if (k === "path" || k === "warp") delete t[k]; added.push(say.plane);
    }
  }
  const less = /\b(?:remove|delete|take (?:it )?(?:off|out|away)|lose|get rid of|undo|turn off|softer|less|lighter shadow)\b/i.test(changes);
  if (a.plane === "floor" && /vanishing/i.test(changes)) for (const o of ops) { const t = o.add || o; if (t.plane && typeof t.plane === "object" && t.plane.stretch === undefined && (t.text || t.type === "text")) t.plane.stretch = true; }
  const look = (k, v) => { if (!a[k] || less || hasOp(k)) return; const t = target(); if (t && !(k === "path" && t.plane)) { t[k] = v; added.push(say[k]); } };
  look("preset", a.preset); look("extrude", { depth: 0.012 }); look("warp", { style: a.warp, bend: 35 }); look("path", a.path && { kind: a.path.kind, bend: 0.25 }); look("shadow", { color: "#000000", opacity: 0.55, distance: 0.006, size: 0.012 });
  if (a.light && !/\b(?:remove|turn off|less|darker)\b/i.test(changes) && !ops.some((o) => o.lighting !== undefined)) { ops.push({ lighting: a.light, page }); added.push(say.light); }
  // his logo: "with my logo", "vanishing point text and my logo"
  const lp = CR().logoOf(pictures), q = noQ(changes);
  if (lp && /\b(?:my|our|the|his|tim['’]?s|tiger art|bitgen)\s+(?:[\w'-]+\s+){0,2}?logos?\b|\bwith (?:a |the )?logo\b|\blogo too\b/i.test(q) && !/\b(?:no|without|remove|delete|take (?:off|out|away)|lose)\s+(?:the |my |any |a )?logo/i.test(q) && !L.some((l) => l.type === "pixel" && !l.back && CR().LOGO.test(l.name)) && !ops.some((o) => { const p = o.add || o; return p.src || (o.add && CR().LOGO.test(p.name || "")); })) {
    const B = L.filter((l) => !l.back && !l.hidden && l.type !== "light" && (l.type !== "pixel" || l.w * l.h < 0.5)).map((l) => ({ type: l.type === "pixel" ? "image" : l.type, x: l.x, y: l.y, w: l.w, h: l.h, text: l.text })).concat(ops.filter((o) => o.add).map((o) => o.add)), pl = ops.find((o) => o.planes); if (pl) { const c = pl.planes[0].corners; B.push({ type: "image", x: 0, y: Math.min(...c.map((p) => p[1])), w: 1, h: Math.max(...c.map((p) => p[1])) - Math.min(...c.map((p) => p[1])) }); }
    ops.push({ add: Object.assign({ type: "image", name: "Logo", src: lp.id || lp.src, cutout: true }, CR().logoColour(changes) || {}, CR().freeBox(B, view.w / view.h)), page }); added.push("your logo");
  }
  return added;
}
module.exports = { whole, clean, decide, block, nudge, parseSlides, settle, onIt, ensure, wordsFor, band, wantsNew, saysHere, wholePiece };
