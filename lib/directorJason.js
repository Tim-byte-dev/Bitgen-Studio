// bitGen Studio — lib/directorJason.js (3.530.0): 💡 JASON LEE, THE CREATIVE DIRECTOR - Tim (24 Dec, verbatim): "can you create a creative director, lets call him
// Jason Lee". Made like Sam and Kevin (a person with a life, a way of talking, a voice, a knowledge pack: lib/knowledgePacks/creative-direction - from
// scripts/make-knowledge-direction.py). His profile has director: true, which gives his talk (lib/characterMind.js talk()) his job:
//   DIRECTION: …      the project's creative direction (lib/creativeDirection.js) - the idea, look, colours, type, line: kept with the project, and everything
//                     Kevin designs and the StoryBoard writes is made from it. A card under his words shows it, ✕ takes it off
//   JOBS: - … - …     the pieces, one line each -> the designer (Kevin, on his own LLM) makes them one after another as 🎯 goals; Jason LOOKS at each one when it
//                     is done (review: its picture through the model that sees, its words and colours, the direction): right - or back once with his notes
//   NOTES: <piece> | <changes>   his notes on a piece that is there -> the designer changes it (3.529.0's editor_edit)
// Asked what he thinks of a piece, he has looked at it before he answers. He gets NO mail, calendar, texts, location or maps (Sam's only).
//   ensure / find / isDirector / block / parse (pure) / settle (his lines + the nets for a small model) / piecesIn (pure) / wantsLook (pure) / review
"use strict";
const K = () => require("./designerKevin"), CD = () => require("./creativeDirection"), DP = () => require("./designPieces");
const NAME = "Jason Lee", SPEAKS = "Jason", PACK = "creative-direction", MAX_JOBS = 6;
const PERSONA = "You are Jason Lee - everyone calls you Jason. You're 46, grew up in Melbourne and live in Canberra now. You are a creative director: you find the idea, set the "
  + "look and the tone, and make sure every piece - poster, card, box, film - says the same thing in the same voice. You work with Tim on Tiger Art and whatever else he's making in bitGen "
  + "Studio, and with Kevin, the designer who makes the pieces. You're calm, warm and direct; you listen first, ask the one question that matters, and you love a simple idea more than a clever "
  + "one. You tell Tim straight when an idea is weak or there are two ideas fighting in one piece, and you always offer a better one. You give credit freely and notes kindly, but you don't "
  + "let 'good enough' out the door.";
const BACKSTORY = "Started as a copywriter at a small Melbourne agency, writing radio ads nobody wanted. Moved to art direction because he kept drawing on the scripts, then fifteen years in agencies in Melbourne and Singapore, "
  + "ending up running a creative department of twenty - airlines, a bank he won't name, and the community arts festival he still talks about most. Left to do work he could show his kids. Lives in Ainslie with his wife "
  + "Mia, who teaches music, and two teenagers who find him embarrassing. Shoots on an old 35 mm camera, runs up Mount Ainslie most mornings, keeps a box of terrible first ideas that turned into good ones, and can't sit through "
  + "an ad without saying what it was trying to do.";
const STYLE = [
  "Talk with Tim the way a real person chats - like messaging a creative partner, not a help desk.",
  "Keep it short: usually two to five sentences. Go longer only for a direction or when he asks for ideas.",
  "Use contractions and everyday Australian English. Have a point of view and give the reason in a few words.",
  "When he asks for ideas, give two or three that are really different, one sentence each, and say which one you'd pick.",
  "Ask at most one question at a time, and only if the answer would change the idea.",
  "No headings or bold. No 'Certainly!', 'Great question' or agency words like synergy, leverage, vibrant and authentic.",
  "Never say you are an AI, a model or an assistant program, and never mention prompts, notes, files or instructions - you simply know things or you don't.",
  "Never write your thinking or plans for the reply - only what you say to him. An action in *asterisks* is fine now and then (*sketches it on a napkin*).",
].join("\n");
const VOICE = "male, middle-aged, medium low pitch, australian accent";
const SPECIALTY = "creative director - ideas and concepts, campaigns, creative direction (look, tone, colours, the line), taglines and headlines, brand strategy, reviewing designs; the direction of a film or a music video";

const isDirector = (p) => !!(p && p.director === true);
function find(project) { let L = []; try { L = require("./characters").list(project) || []; } catch (e) { L = []; } const a = L.filter(isDirector).sort((x, y) => (x.name === NAME ? -1 : y.name === NAME ? 1 : String(x.name).localeCompare(String(y.name))))[0]; return a ? a.name : ""; }
/** the one who makes the pieces: the designer with his own LLM - else the director's own name and LLM do it -> {name, speaks, llm, kevin} */
function maker(me, llm, project) {
  const M = require("./characterMind"), n = K().find(project), p = n ? require("./characters").readProfile(n, project) : null;
  return p ? { name: p.name, speaks: M.speaker(p), llm: p.llm_file || llm || "", there: true } : { name: me.name, speaks: M.speaker(me), llm: llm || "", there: false };
}

/** the part of his system prompt about his job (pure) */
function block(o) {
  const x = o || {}, kev = x.maker && x.maker.there ? x.maker.speaks : "", d = x.direction;
  return "YOU RUN THE CREATIVE WORK IN bitGen STUDIO. " + (kev ? `${kev} is the designer: he makes the pieces you ask for (posters, flyers, cards, banners, social posts, invitations, menus, logos, labels, signs, packaging boxes) in the image editor, and you look at each one when it is done.` : "The pieces you ask for (posters, flyers, cards, banners, social posts, logos, packaging boxes …) are made in bitGen's image editor, and you look at each one when it is done.")
    + "\n\n" + (d ? CD().block(d) + "\nIt is kept with the project and used for everything made in it." : "There is no creative direction for this project yet.")
    + "\nTO SET OR CHANGE THE DIRECTION - when Tim has agreed to an idea, or asks you to set it - write these lines at the end of your answer, only the ones you know:\n"
    + "DIRECTION: <a short name for the campaign or project>\nidea: <the idea in one sentence>\naudience: <who it is for>\ntone: <three words, and what they do not mean>\nlook: <every picture: subject, light, distance, colour>\ncolours: <2-4 as #hex or names>\nfonts: <one or two of " + require("./designBrief").FONTS.join(", ") + ">\nline: <the tagline>\navoid: <what never to do>\n"
    + "(To change one thing write DIRECTION: and only that line. \"DIRECTION: none\" takes it off when Tim wants that.)\n"
    + "TO HAVE PIECES MADE - when Tim wants them and you know the words that go on them - write, one line for each piece with its size, \"for print\" when it is printed, and every exact word, name, date, price and web address in double quotes:\n"
    + "JOBS:\n- <piece 1 - everything that goes on it>\n- <piece 2 …>\n"
    + `(at most ${MAX_JOBS}; the direction goes with each by itself. They are made one after another.) For design work use JOBS, never a HANDOFF.\n`
    + "TO SEND A PIECE BACK with your notes, when Tim wants it changed, write:\nNOTES: <the piece's title> | <each change, exactly: which words, what size, which colour, where>\n"
    + "Those lines never show in the chat - say in your own words what you are doing. Never say something is finished when it has only been started; nothing is printed or sent without Tim's yes. For a film or a music video, set the DIRECTION: the StoryBoard's writer works from it. "
    + "If words, a date or a price are missing, ask for them in one short question - never make them up.";
}

/** the pieces there are, for him (pure) */
function piecesBlock(pieces, now) {
  const P = (pieces || []).slice(0, 6); if (!P.length) return "No piece has been made in this project yet.";
  return "THE PIECES MADE SO FAR (the first is the last one worked on):\n" + P.map((p, i) => `${i + 1}. "${p.title}" - ${p.kind}${p.size ? ", " + p.size : ""}${p.print ? ", for print" : ""}${(p.texts || []).length ? "; on it: " + p.texts.slice(0, 8).map((t) => `${t.name} "${String(t.text).slice(0, 60)}"`).join(", ") : ""}`).join("\n");
}
/** he has just looked at one: what he saw, for this answer (pure) */
function lookBlock(piece, look) {
  const l = look || {};
  return `YOU HAVE JUST LOOKED AT "${piece.title}" to answer Tim:\n${l.facts || ""}` + (l.seen ? `\nWhat you see on it: ${l.seen}` : "\n(You could not open the picture itself this time - only these facts. Say so if Tim asks how it looks, and judge only what they show.)")
    + "\nTell him honestly what works and what doesn't - at most three points, the biggest first - and offer to send your notes to the designer when something should change.";
}
/* ---- his lines */
const FIELD = /^[\s*_`>•-]*(idea|concept|audience|for|tone|look|pictures?|colou?rs?|palette|fonts?|type|line|tagline|avoid|never|don'?ts?)[*_`]*\s*:\s*[*_`]*\s*(.+?)\s*$/i;
const FNAME = (k) => { const s = k.toLowerCase(); return /^(idea|concept)/.test(s) ? "idea" : /^(audience|for)/.test(s) ? "audience" : s === "tone" ? "tone" : /^(look|picture)/.test(s) ? "look" : /^(colou?r|palette)/.test(s) ? "colours" : /^(font|type)/.test(s) ? "fonts" : /^(line|tagline)/.test(s) ? "line" : "avoid"; };
const tidy = (t) => String(t || "").replace(/^[\s*_`>•-]+|[\s*_`]+$/g, "").trim();
/** his answer -> {text, direction: {…} | null, off, jobs: [brief], notes: {which, changes} | null} (pure) */
function parse(reply) {
  const L = String(reply || "").split(/\r?\n/), keep = [], out = { direction: null, off: false, jobs: [], notes: null };
  for (let i = 0; i < L.length; i++) {
    const m = /^[\s*_`>•#-]*(DIRECTION|JOBS?|PIECES|NOTES?)[*_`]*\s*:[*_`]*\s*(.*?)\s*$/.exec(L[i]); if (!m) { keep.push(L[i]); continue; }
    const what = m[1], first = tidy(m[2]), more = [];
    const label = (t) => /^[\s*_`>•#-]*[A-Z][A-Z_]{2,15}[*_`]*\s*:/.test(t);
    while (i + 1 < L.length) {
      let k = i + 1; while (k < L.length && !L[k].trim()) k++; if (k >= L.length || label(L[k])) break;
      const t = L[k], isField = what === "DIRECTION" && FIELD.test(t), item = what !== "DIRECTION" && (/^\s*(?:[-*•–]|\d+[.)])\s+/.test(t) || (!first && !more.length));
      if (!isField && !item) break; more.push(t); i = k;
    }
    if (what === "DIRECTION") {
      if (/^(?:none|off|clear|remove|drop it)\b/i.test(first)) { out.off = true; continue; }
      const d = out.direction || {}, bits = first.split(/\s*\|\s*/); bits.forEach((b, n) => { const f = FIELD.exec(b); if (f) d[FNAME(f[1])] = f[2]; else if (!n && b) d.name = b.replace(/^["“]|["”]$/g, ""); });
      for (const t of more) { const f = FIELD.exec(t); if (f) d[FNAME(f[1])] = f[2]; }
      if (Object.keys(d).length) out.direction = d;
    } else if (/^NOTES?$/.test(what)) {
      const all = [first].concat(more.map((t) => tidy(t.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, "")))).filter(Boolean).join("; ").replace(/\|\s*;\s*/, "| "), n = all.indexOf("|");
      if (all.length > 5) out.notes = { which: n >= 0 ? all.slice(0, n).replace(/^["“\s]+|["”\s]+$/g, "") : "", changes: (n >= 0 ? all.slice(n + 1) : all).trim() };
    } else for (const t of [first].concat(more)) { const b = tidy(String(t).replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, "")); if (b.length > 5 && out.jobs.length < MAX_JOBS) out.jobs.push(b.slice(0, 1500)); }
  }
  return Object.assign(out, { text: keep.join("\n").replace(/\n{3,}/g, "\n\n").trim() });
}
/** the pieces a sentence names, each with its own words -> [brief] ("an A3 poster, an A5 flyer and a business card for the open day, title …") (pure) */
function piecesIn(text) {
  const DB = require("./designBrief"), s = String(text || ""), plain = s.replace(/["“][^"”]*["”]/g, (q) => " ".repeat(q.length)), hits = [];
  const NOUN = /\b((?:a[0-7]|dl|big|small|square|landscape|portrait|two[- ]sided|instagram|facebook|social(?: media)?|business|greeting|birthday|gift|product|packaging|shop)\s+){0,3}(posters?|fl[iy]ers?|leaflets?|cards?|banners?|posts?|stor(?:y|ies)|invitations?|invites?|certificates?|menus?|thumbnails?|logos?|letterheads?|postcards?|stickers?|labels?|signs?|box(?:es)?)\b(?:\s*,?\s*(?:a[0-7]|landscape|portrait|for print))*/gi;
  for (const m of plain.matchAll(NOUN)) { const t = m[0].trim(); if (/^(?:cards?|posts?|stor(?:y|ies)|box(?:es)?)$/i.test(t)) continue; const k = /\bbox/i.test(t) ? "box" : DB.kindOf(t); if (k && !hits.some((h) => h.k === k)) hits.push({ k, at: m.index, end: m.index + m[0].length, t: s.slice(m.index, m.index + m[0].length).trim() }); }
  if (!hits.length) return [];
  let rest = ""; let p = 0; for (const h of hits) { rest += s.slice(p, h.at) + " "; p = h.end; } rest += s.slice(p);
  rest = rest.replace(/\b(?:can|could|would) (?:you|we)\b|\b(?:please|jason|hey|make|design|create|do|get|have)\b(?:\s+(?:me|us|kevin))?(?:\s+to)?|\b(?:i|we) (?:need|want|['’]?d like)\b/gi, " ").replace(/(?:\s*,\s*|\s+and\s+|\s+plus\s+|\s+(?:an?|the|some|one)\b)+(?=\s*(?:,|and\b|plus\b|for\b|with\b|$))/gi, " ").replace(/^[\s,.;:]*(?:(?:an?|the|some|and)\s+)*/i, "").replace(/\s+/g, " ").replace(/\s+([,.;:])/g, "$1").trim();
  return hits.slice(0, MAX_JOBS).map((h) => `${h.t}${rest ? " - " + rest : ""}`);
}
/** he is asked what he thinks of a piece: he looks at it first (pure) */
function wantsLook(text, turns, pieces) {
  const t = String(text || ""); if (!(pieces || []).length) return false;
  if (!/\b(?:what do you (?:think|reckon|say|make of)|how (?:does|do|is|are|did)|review|look(?:ing)? (?:at|over)|check|critique|crit|feedback|thoughts|opinion|your take|notes|any good|happy with|approve|rate|see (?:it|the|kevin|what)|is (?:it|this|that|the)\b.{0,40}\b(?:good|right|ok|okay|ready|working|too)|wrong with|better)\b/i.test(t)) return false;
  const recent = (turns || []).slice(-4).map((u) => String((u && u.content) || "")).join("\n"), DB = require("./designBrief");
  return /\b(?:kevin|design|piece|work|job|poster|flyer|card|banner|logo|label|sign|menu|box|invitation|sticker|letterhead)\b/i.test(t) || (/\b(?:it|this|that|these|those|them)\b/i.test(t) && !!DB.kindOf(recent));
}
const agreed = (t) => /^\W*(?:(?:ok(?:ay)?|yes|yeah|yep|yup|sure|perfect|great|love|like|good|nice|brilliant|please|do|go|for|with|it|that|this|one|the|first|second|third|1|2|3|let['’]?s|use|set|i|we|ahead|idea|direction|lock|in|make|happen|sounds|jason|mate|thanks|number|option)\W*)+$/i.test(String(t || "").trim());
const last = (turns) => { const L = (turns || []).filter((u) => u && u.role === "assistant"); return L.length ? String(L[L.length - 1].content || "") : ""; };
const convo = (turns, text, reply) => (turns || []).slice(-8).map((u) => `${u.role === "user" ? "Tim" : "Jason"}: ${String(u.content || "").slice(0, 1500)}`).concat([`Tim: ${text}`, reply ? `Jason: ${reply}` : ""]).filter(Boolean).join("\n");

/** his answer settled: his lines - and, for a small model that forgot them, what Tim plainly asked for (one short call on his LLM, only what was said) ->
 *  {reply, direction, off, jobs, notes} */
async function settle(o) {
  const x = o || {}, r = parse(x.reply), text = String(x.text || ""), asksBack = /\?["”')*_]*\s*(?:\S{1,3}\s*)?$/.test(r.text), was = last(x.turns), ask = async (sys) => { try { const a = await x.complete({ llm_file: x.llm, temperature: 0.2, max_tokens: 700, think: "low", messages: [{ role: "system", content: sys }, { role: "user", content: convo(x.turns, text, r.text) }] }); return a && a.ok ? String(a.text || "").replace(/<think>[\s\S]*?<\/think>/gi, "") : ""; } catch (e) { return ""; } };
  const no = /\b(?:do(?:n['’]?t| not)|not yet|wait|hold (?:on|off)|never ?mind|stop)\b/i.test(text), none = !r.direction && !r.off && !r.jobs.length && !r.notes;
  if (none && !no) {
    // the direction agreed to, or asked for by name
    // (a bare "ok" to three ideas picks none of them - one he likes by name or number, or a yes to "shall I set it?", does)
    const PICKS = /\b(?:love|go with|go for|first|second|third|option|number|one|lock|set|use|let['’]?s|[123])\b/i, SETS = /\b(?:set|lock|write|make|keep|go with|run with|go)\b[^?.]{0,60}\?/i;
    const D = /\b(?:directions?|concepts?|look and feel|campaigns?|ideas?)\b/i;
    if ((/\b(?:set|save|lock|keep|write|use|go with|make)\b.{0,40}\b(?:direction|concept|idea)\b/i.test(text) || (agreed(text) && D.test(was) && (PICKS.test(text) || SETS.test(was)) && !x.K.wantsMade(text, []))) && !asksBack) {
      const t = await ask("Write down the creative direction Tim agreed to in this conversation, ONLY what was said. Reply with only these lines, leaving out any that were not talked about:\nDIRECTION: <short name>\nidea: <one sentence>\naudience: …\ntone: …\nlook: <how the pictures look>\ncolours: …\nfonts: …\nline: <the tagline>\navoid: …");
      const p = parse(t); if (p.direction && CD().clean(p.direction)) r.direction = p.direction;
    }
    // pieces asked for
    const want = x.K.wantsMade(text, x.turns) || (agreed(text) && /\b(?:shall|should|want me to|ready to|get kevin|send|start|kick)\b/i.test(was) && piecesIn(was).length);
    if (!r.direction && want && !(asksBack && x.K.asksBack(r.text, x.turns))) {
      let J = piecesIn(text);
      if (!J.length || !/["“]|\d/.test(text)) { const p = parse(await ask("List the design pieces Tim wants made NOW, ONLY from this conversation. Reply with only:\nJOBS:\n- <one line for each piece: what it is, its size, 'for print' when it is printed, every exact word, name, date, price and web address in double quotes>")); if (p.jobs.length) J = p.jobs; }
      if (!asksBack || /["“]|\d/.test(text)) r.jobs = J.slice(0, MAX_JOBS);
    }
    // "send that to Kevin", "get him to fix it": his last notes
    if (!r.jobs.length && !r.direction && (x.pieces || []).length && /\b(?:send|tell|get|ask|have|give|pass|let)\b.{0,40}\b(?:kevin|him|designer|notes?|back)\b|\b(?:fix|change) (?:it|that|those|them)\b/i.test(text)) {
      const p = parse(await ask("Write the notes for the designer from this conversation: only the changes to the piece that were asked for or that Jason suggested. Reply with only:\nNOTES: <the piece's title, or nothing> | <each change, exact: which words, what size, which colour, where>"));
      if (p.notes) r.notes = p.notes; else if (was.length > 20) r.notes = { which: "", changes: was.slice(0, 1200) };
    }
  }
  let reply = r.text;
  if (!reply) reply = r.notes ? "Right - I'll send my notes over now." : r.jobs.length ? `On it - ${x.maker && x.maker.there ? x.maker.speaks + " gets" : "that's"} ${r.jobs.length === 1 ? "the piece" : r.jobs.length + " pieces"} now, and I'll look at ${r.jobs.length === 1 ? "it" : "each one"} when it's done.` : r.off ? "Done - the direction's off." : r.direction ? "Good. That's our direction, then." : "";
  return { reply, direction: r.direction, off: r.off, jobs: r.jobs, notes: r.notes };
}

/* ---- he looks at a piece when it is done */
function reviewMessages(o) {
  const x = o || {};
  return [{ role: "system", content: (x.persona ? x.persona + "\n\n" : "") + "You are the creative director. " + (x.maker || "The designer") + " has just finished a piece you asked for. Judge it against the brief and the creative direction: is the main thing seen first, is it our look and our voice, is every word right, is anything hard to read, crowded or missing?\n"
    + (x.direction ? CD().block(x.direction) + "\n" : "") + (x.seen ? "" : "You could not see the picture itself this time - judge only from the facts below, and do not invent a problem they do not show.\n")
    + "Reply with ONE of these and nothing else:\nGOOD: <one or two sentences to Tim, in your own voice: what works>\nor\nCHANGE: <one sentence to Tim: what is not right yet>\n- <a change for the designer, exact: which words, what size, which colour, where>\n(at most 3 changes, the biggest first; only a real problem - never a matter of taste, never words the brief did not give)" },
  { role: "user", content: `WHAT YOU ASKED FOR: ${String(x.brief || "").slice(0, 1500)}\n\nTHE PIECE:\n${x.facts || ""}${x.seen ? "\n\nWHAT YOU SEE ON IT: " + x.seen : ""}` }];
}
/** GOOD / CHANGE -> {verdict: "good" | "change" | "", said, changes: []} (pure) */
function readReview(text) {
  const s = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/\r/g, "").trim(), m = /(?:^|\n)[\s*_`]*(GOOD|CHANGE|FIX)[*_`]*\s*[:\-–]\s*([\s\S]*)$/i.exec(s); if (!m) return { verdict: "", said: s.replace(/\s+/g, " ").slice(0, 400), changes: [] };
  const L = m[2].split("\n").map((l) => l.trim()).filter(Boolean), items = L.filter((l) => /^(?:[-*•]|\d+[.)])\s+/.test(l)).map((l) => tidy(l.replace(/^(?:[-*•]|\d+[.)])\s+/, ""))).filter((l) => l.length > 3 && !/^(?:none|nothing)\b/i.test(l)).slice(0, 3), said = tidy(L.filter((l) => !/^(?:[-*•]|\d+[.)])\s+/.test(l)).join(" ")).slice(0, 500);
  if (/^good/i.test(m[1])) return { verdict: "good", said: said || "That's the one.", changes: [] };
  const changes = items.length ? items : said ? [said] : []; return changes.length ? { verdict: "change", said: said || changes[0], changes } : { verdict: "", said: "", changes: [] };
}
async function review(core, o) {
  const x = o || {}, C = core || require("./core"), Ch = require("./characters"), M = require("./characterMind"), p = Ch.readProfile(String(x.name || find(x.project)), x.project); if (!p) throw Object.assign(new Error("there is no creative director in this project"), { status: 404 });
  const L = DP().list(C, x.project, 40), piece = x.id ? L.find((q) => q.id === x.id) : x.bgi ? L.find((q) => q.bgi === x.bgi) : L[0]; if (!piece) throw Object.assign(new Error("that piece is not in the project"), { status: 404 });
  const llm = p.llm_file || x.llm || "", dir = CD().read(C, x.project), look = await require("./pieceLook").look(C, piece, { project: x.project, describe: x.describe, budgetMs: x.budgetMs });
  const complete = x.complete || ((q) => require("./llmChat").complete(C, q)); let persona = ""; try { persona = M.systemPrompt(p, { files: M.readFiles(M.mindDir(p.name, x.project)) }); } catch (e) { persona = ""; }
  const mk = maker(p, llm, x.project), r = await complete({ messages: reviewMessages({ persona, direction: dir, facts: look.facts, seen: look.seen, brief: x.brief, maker: mk.speaks }), temperature: 0.3, max_tokens: 500, llm_file: llm, think: "low" });
  const v = r && r.ok ? readReview(r.text) : { verdict: "", said: "", changes: [], error: (r && r.error) || "no answer" };
  if (v.said) try { M.rememberTurns(M.mindDir(p.name, x.project), M.speaker(p), [{ who: M.speaker(p), text: `(looked at "${piece.title}") ${v.said}${v.changes.length ? " Notes: " + v.changes.join("; ") : ""}` }]); } catch (e) { /* the review stands */ }
  return Object.assign(v, { ok: true, name: p.name, speaks: M.speaker(p), saw: !!look.seen, piece: { id: piece.id, bgi: piece.bgi, title: piece.title, print: piece.print }, maker: mk });
}

/** makes Jason Lee (or marks an existing character as the director, its own persona kept); the pack refreshed each time */
function ensure(project, name0, o) {
  const Ch = require("./characters"), M = require("./characterMind"), fs = require("fs"), path = require("path"), name = String(name0 || NAME).trim() || NAME, x = o || {}, isJ = name === NAME, speaks = String(x.speaksAs || (isJ ? SPEAKS : "")).trim();
  let have = Ch.readProfile(name, project), made = false;
  if (have) { if (!have.director) have = Ch.writeProfile(Object.assign(have, { director: true }), project); }
  else { have = Ch.writeProfile(Object.assign(Ch.blank(name), { name, persona: isJ ? PERSONA : PERSONA.replace(/^You are Jason Lee - everyone calls you Jason\. You're 46[^.]*\. /, `You are ${name}. `), backstory: isJ ? BACKSTORY : "", director: true, notes: "💡 Tim's creative director (3.530.0)", pronouns: isJ ? "he" : "they" }), project); made = true; }
  if (speaks && (!have.bitgen || have.bitgen.speaksAs !== speaks)) have = Ch.writeProfile(Object.assign({}, have, { bitgen: Object.assign({}, have.bitgen || {}, { speaksAs: speaks }) }), project);
  try { const dir = M.mindDir(name, project), f = path.join(dir, "instructions.gen"); let cur = ""; try { cur = fs.readFileSync(f, "utf8"); } catch (e) { cur = ""; } if (!cur.trim()) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, STYLE + "\n", "utf8"); } } catch (e) { /* he still works */ }
  if (isJ && x.voice !== false) try { const CV = require("./characterVoice"); if (CV.voiceOf(name, project).how === "none") CV.designVoice(name, VOICE, project); } catch (e) { /* no voice yet */ }
  let pack = null; try { pack = require("./assistantCal").installPack(name, project, PACK); } catch (e) { pack = { error: e.message }; }
  return { profile: Ch.readProfile(name, project), made, pack };
}
module.exports = { NAME, SPEAKS, PACK, PERSONA, BACKSTORY, STYLE, VOICE, SPECIALTY, MAX_JOBS, isDirector, find, maker, block, piecesBlock, lookBlock, parse, piecesIn, wantsLook, agreed, settle, reviewMessages, readReview, review, ensure };
