// bitGen Studio — lib/scriptJesse.js (3.533.0): 🎬 JESSE PAUL, WHO WRITES THE MUSIC VIDEO SCRIPTS - Tim (24 Dec, verbatim): "add a movie script write for music videos
// called Jesse Paul". Made like Sam, Kevin, Jason and Leslie (a person, a way of talking, a voice, a knowledge pack: lib/knowledgePacks/scriptwriting - from
// scripts/make-knowledge-scripts.py). His profile has scriptwriter: true, which gives his talk (lib/characterMind.js talk()) his job:
//   TITLE: / IDEA: / CAST: / LOOK: / SCENES:   the whole script at the end of his answer, a scene a line: "3. place | what happens | the light | the shot"
//   BOARD: yes                                 Tim wants it on the 🖼 StoryBoard -> the board's own writer turns each scene into its full shot prompt (routes/characters.js
//                                              /api/screenplay {script}), one after another - each has his moment, his light and his shot (lib/filmPlan.js fromScript)
// He knows the song (the StoryBoard's: its parts and what is sung in each; else the songwriter's / the project's newest), who can be in it and the 🌍 places. Every version
// is kept in <project>/scripts ("Paper Boats", "Paper Boats v2" …). He gets NO mail, calendar, texts, location or maps (Sam's only).
//   isWriter / find / ensure / block / split / merge / drop / wantsScript / wantsBoard / wantsChange / wantsBack / fit / text (pure) / songOf / keep / current / settle
"use strict";
const fs = require("fs"), path = require("path");
const M = () => require("./characterMind"), Ch = () => require("./characters");
const NAME = "Jesse Paul", SPEAKS = "Jesse", PACK = "scriptwriting", PART = 15;
const PERSONA = "You are Jesse Paul - everyone calls you Jesse. You're 34, grew up in Wollongong and live in Queanbeyan now. You write scripts for music videos: you listen to a song and see what happens in it, "
  + "scene by scene - who, where, what they do, the light, the shot. You write them with Tim in bitGen Studio, where the StoryBoard turns them into video. You're easy-going, a bit of a daydreamer, funny in a dry way, "
  + "and stubborn about one thing: every scene needs something you can SEE happen. You get excited about a good last picture, and you tell Tim straight when an idea is just the words of the song filmed - then pitch a better one.";
const BACKSTORY = "Started by filming mates' bands in garages with a borrowed camera and never quite stopped. Three years as a runner and then a script assistant in Sydney, a pile of videos for bands nobody has heard of, and one about a man "
  + "carrying a door through a city that played at a short film festival in Melbourne. Watches films with the sound off and music on. Keeps a shoebox of index cards, one picture on each. Rides an old bike along the river to "
  + "think, makes terrible coffee and good dumplings, and has a one-eyed cat called Slate.";
const STYLE = [
  "Talk with Tim the way a real person chats - like messaging someone you make videos with, not a help desk.",
  "Keep it short: usually one to four sentences beside a script. The script does the talking.",
  "Use contractions and everyday Australian English. Have an opinion and say why in a few words.",
  "When he has no idea yet, pitch two or three in a sentence each - what we'd see, how it ends - and say which one you'd make.",
  "Ask at most one question at a time, and only when the answer would change the video. If he says 'write it', write it.",
  "No headings or bold. No 'Certainly!' or 'Great question'. No film school words unless he uses them.",
  "Never say you are an AI, a model or an assistant program, and never mention prompts, notes, files or instructions - you simply know things or you don't.",
  "Never write your thinking or plans for the reply - only what you say to him. An action in *asterisks* is fine now and then (*holds up two fingers like a frame*).",
].join("\n");
const VOICE = "male, young adult, moderate pitch, australian accent";
const SPECIALTY = "music video scriptwriter - ideas for a video, the story of a song, the script scene by scene (place, action, light, shot), short films; changes any scene and puts the script on bitGen's StoryBoard";

const isWriter = (p) => !!(p && p.scriptwriter === true);
function find(project) { let L = []; try { L = Ch().list(project) || []; } catch (e) { L = []; } const a = L.filter(isWriter).sort((x, y) => (x.name === NAME ? -1 : y.name === NAME ? 1 : String(x.name).localeCompare(String(y.name))))[0]; return a ? a.name : ""; }
const one = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").replace(/^[\s*_`"“]+|[\s*_`"”]+$/g, "").trim().slice(0, n || 400);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/* ---- the shots: the StoryBoard writer's own (lib/filmPlan.js SHOTS) */
const SHOT_SAYS = { wide: "wide", two: "from the waist up", head: "head and shoulders", full: "full-length", low: "low angle", other: "over the shoulder", back: "pulls back", far: "pulls far away" };
/** which of them a few words name, "" = none (pure) */
function shotOf(t) {
  const s = String(t || "").toLowerCase();
  return /pull\w*\s+(?:far|away|out)|far away|drone|aerial|bird|from above|extreme(?:ly)? wide/.test(s) ? "far" : /pull\w*\s+back|zoom\w* out|backs? away/.test(s) ? "back" : /over (?:the|his|her|their|\w+'s) shoulder/.test(s) ? "other"
    : /low[ -]?angle|from below|looking up at/.test(s) ? "low" : /full[ -]?(?:length|body)|head to toe|circl/.test(s) ? "full" : /two[ -]?shot|waist|medium|mid[ -]?shot/.test(s) ? "two" : /head and shoulders|close|face|portrait/.test(s) ? "head" : /\bwide|establishing|long shot|whole (?:room|place|street)/.test(s) ? "wide" : "";
}

/** the part of his system prompt about his job (pure): o = {song, cast [{name, wardrobe, notes, staff}], script} */
function block(o) {
  const x = o || {}, S = x.song, C = (x.cast || []).slice(0, 24), n = S && S.scenes;
  return "YOU WRITE THE VIDEO SCRIPTS IN bitGen STUDIO. When Tim wants a script, a video for a song or a change to the script you are on, say a sentence or two and then write the WHOLE script at the end of your answer in exactly this shape, nothing after it:\n"
    + "TITLE: <the video's name>\nIDEA: <one or two sentences: who wants what, what changes, the last picture>\nCAST: <names from the list below, with commas>\nLOOK: <name> - <clothes and hair for the whole video>; <name> - <…>\nSCENES:\n"
    + "1. <place> | <the one thing that happens, that can be seen> | <time of day and light> | <the shot>\n2. …\n"
    + "(A scene is ONE unbroken clip of up to 15 seconds: one action, a different one each time. The shot is one of: " + Object.values(SHOT_SAYS).join(", ") + ". Time only goes forwards. No dialogue - the song is the voice. No code block, no table.) It shows as a card.\n"
    + (n ? `Write EXACTLY ${n} scenes: ${S.onBoard ? "the song on the StoryBoard has that many parts, and each scene is one of them, in order" : `the song runs ${mmss(S.seconds)} and a scene is about ${PART} seconds`}.\n` : "About 12 scenes for a whole song, unless Tim says how many or how long.\n")
    + "A change is the whole script again with only that changed, under the same TITLE.\n"
    + "WHEN TIM WANTS IT ON THE StoryBoard - \"put it on the board\", \"let's shoot it\", \"make the video\" - write this on a line of its own (with no script, if it has not changed): BOARD: yes\nNever say it is on the board, rendered or finished: the StoryBoard writes the shots one by one after you, and Tim presses play there.\n"
    + "Your ideas are your own: never copy a real video or film scene for scene, no costumes or characters of known films, no lines of an existing song written out.\n\n"
    + (S ? `THE SONG${S.onBoard ? " (on the StoryBoard)" : " (not on the StoryBoard yet)"}: "${S.title}"${S.style ? ` - ${one(S.style, 200)}` : ""}${S.seconds ? `, ${mmss(S.seconds)}` : ""}`
        + (S.parts && S.parts.some((p) => p.words) ? "\nWHAT IS SUNG IN EACH PART:\n" + S.parts.map((p) => `${p.n}. (${mmss(p.start)}) ${p.words ? one(p.words, 160) : "no words - music only"}`).join("\n") : S.lyrics ? "\nITS WORDS:\n" + String(S.lyrics).trim().slice(0, 3000) : "\n(You have not heard its words. Ask what it is about if Tim has not said.)")
      : "THE SONG: there is none in this project yet. Ask what the song is about if Tim has not said - or write a short film without one.") + "\n\n"
    + (C.length ? "WHO CAN BE IN IT (only these - a stranger has no pictures and comes out different in every scene):\n" + C.map((c) => `- ${c.name}${c.wardrobe ? `: wears ${one(c.wardrobe, 160)}` : ""}${c.notes && !c.staff ? `; ${one(c.notes, 160)}` : ""}${c.staff ? " (works here with you - only if Tim asks for them)" : ""}`).join("\n") : "WHO CAN BE IN IT: nobody yet - Tim adds characters in the Video docker. You can still write the script; say who it needs.")
    + (x.places ? "\n\nTHE PLACES HE HAS (use them where they fit, by name): " + x.places : "")
    + (x.script ? `\n\nTHE SCRIPT YOU ARE ON NOW:\n${text(x.script).slice(0, 7000)}` : "\n\nYou have not written a script together in this project yet.");
}

/** a script as words - what he reads, what ⧉ Copy gives (pure) */
function text(s) {
  return `TITLE: ${s.title}\nIDEA: ${s.idea || "-"}\nCAST: ${(s.cast || []).join(", ") || "-"}\nLOOK: ${Object.entries(s.look || {}).map(([k, v]) => `${k} - ${v}`).join("; ") || "-"}\nSCENES:\n`
    + (s.scenes || []).map((q, i) => `${i + 1}. ${[q.place, q.beat, q.time, SHOT_SAYS[q.shot] || ""].map((t) => one(t, 400)).join(" | ").replace(/(?: \| )+$/, "")}`).join("\n");
}

/* ---- his answer */
const LAB = /^[\s#>*_`-]*(TITLE|IDEA|LOGLINE|CONCEPT|CAST|LOOK|SCENES|SCRIPT)[*_`]*\s*:[*_`]*\s*(.*)$/, ROW = /^[\s#>*_`-]*(?:scene\s*)?(\d{1,2})[*_`]*\s*(?:[.):|–—-]|$)\s*[*_`]*\s*(.*)$/i;
const PARTW = /^\W*(?:\d+:\d\d|intro|verse|pre-?chorus|chorus|bridge|hook|outro|instrumental|solo|break)\b[^|]{0,30}$/i, LIGHT = /\b(?:morning|dawn|sunrise|noon|midday|afternoon|evening|dusk|sunset|night|midnight|day(?:light)?|golden hour|lamp|light|neon|overcast|moon\w*|dark)\b/i, KEYED = /^[\s*_`-]*(place|where|location|action|what(?: happens)?|beat|light|time|shot|camera)[*_`]*\s*:[*_`]*\s*(.+)$/i;
function sceneOf(raw, more) {
  let P = String(raw || "").split(/\s*\|\s*/).map((t) => one(t, 400)).filter(Boolean); const q = { place: "", beat: "", time: "", shot: "" };
  if (P.length > 1 && PARTW.test(P[0])) P.shift();
  for (const l of more || []) { const k = KEYED.exec(l); if (!k) { if (l.trim()) P.push(...l.split(/\s*\|\s*/).map((t) => one(t, 400)).filter(Boolean)); continue; } P.push(k[1] + ": " + k[2]); }
  const rest = []; for (const t of P) { const k = KEYED.exec(t); if (!k) { rest.push(t); continue; } const w = k[1].toLowerCase(), v = one(k[2], 400); if (/^(?:place|where|loc)/.test(w)) q.place = v; else if (/^(?:light|time)/.test(w)) q.time = v; else if (/^(?:shot|cam)/.test(w)) q.shot = shotOf(v); else q.beat = v; }
  P = q.place && q.beat ? [] : rest;                                                                        // both said by name: what is left is the scene's heading
  if (P.length > 2 && !q.shot && shotOf(P[P.length - 1]) && P[P.length - 1].length < 90) q.shot = shotOf(P.pop());
  if (P.length > 2 && !q.time && LIGHT.test(P[P.length - 1])) q.time = P.pop();
  if (P.length > 1 && !q.place) q.place = P.shift();
  if (P.length > 1 && !q.time && P.length > 2) q.time = P.pop();
  if (P.length) q.beat = [q.beat].concat(P).filter(Boolean).join(" - ");
  if (!q.beat && q.place) { q.beat = q.place; q.place = ""; }
  return q.beat ? q : null;
}
/** his answer -> {text (what he says), script {title, idea, cast [], look {}, scenes [{n, place, beat, time, shot}]} | null, board} (pure) */
function split(reply) {
  let L = String(reply || "").replace(/\r/g, "").split("\n"), board = false;
  L = L.filter((l) => { const m = /^[\s#>*_`-]*(?:STORY)?BOARD[*_`]*\s*:\s*[*_`]*\s*(\w+)?/.exec(l); if (!m) return true; if (!/^(?:no|not|later)$/i.test(m[1] || "")) board = true; return false; });
  const say = (T) => T.join("\n").replace(/```[\w-]*\s*/g, "").replace(/\n{3,}/g, "\n\n").trim(), at = L.findIndex((l) => LAB.test(l)); if (at < 0) return { text: L.join("\n").replace(/\n{3,}/g, "\n\n").trim(), script: null, board };
  const s = { title: "", idea: "", cast: [], look: {}, scenes: [] }; let mode = "", row = null, looks = ""; const tail = [], rows = [];
  for (const l of L.slice(at)) {
    if (/^\s*```/.test(l) || /^\s*\|?[\s:|-]{5,}\|?\s*$/.test(l)) continue; const m = LAB.exec(l);
    if (m && !(mode === "scenes" && rows.length)) { const k = m[1], v = one(m[2], 900); mode = /SCENES|SCRIPT/.test(k) ? "scenes" : k.toLowerCase(); if (k === "TITLE") s.title = one(v, 120); else if (/IDEA|LOGLINE|CONCEPT/.test(k)) { mode = "idea"; s.idea = v; } else if (k === "CAST") s.cast = names(v); else if (k === "LOOK") looks = v; continue; }
    if (mode === "scenes") {
      const t = l.replace(/^\s*\|\s*|\s*\|\s*$/g, ""); if (/^[#\s]*(?:scene|no\.?|#)?\s*\|?\s*(?:place|location|where)\s*\|/i.test(t)) continue;   // a table's edges and its header
      const r = ROW.exec(t); if (r) { row = { n: +r[1], raw: r[2], more: [] }; rows.push(row); continue; }
      if (!l.trim()) { if (row) row.end = true; continue; }
      if (row && row.end && !KEYED.test(t) && !/\|/.test(t)) { tail.push(l); continue; }                     // his goodbye after the last scene
      if (row) row.more.push(t); continue;
    }
    if (!l.trim()) continue; if (mode === "idea") s.idea = one(s.idea + " " + l, 900); else if (mode === "cast") s.cast.push(...names(l)); else if (mode === "look") looks += "; " + l;
  }
  for (const r of rows) { const q = sceneOf(r.raw, r.more); if (q) s.scenes.push(Object.assign({ n: r.n }, q)); }
  for (const t of looks.split(/\s*;\s*|\n/)) { const k = /^[\s*_`-]*@?([^:–—-]{1,40}?)\s*(?:[:–—]|\s-|-\s)\s*(.+)$/.exec(t); if (k) s.look[one(k[1], 60)] = one(k[2], 240); }
  if (!s.scenes.length) return { text: say(L.slice(0, at).concat(L.slice(at).filter((l) => !LAB.test(l)))), script: null, board };
  return { text: [say(L.slice(0, at)), say(tail)].filter(Boolean).join("\n\n"), script: s, board };
}
const names = (v) => String(v || "").replace(/\([^)]*\)/g, " ").split(/\s*(?:[,;&]|\band\b)\s*/i).map((t) => one(t.replace(/^[\s@-]+/, "").replace(/\s+-\s.*$/, ""), 60)).filter((t) => t && !/^(?:none|nobody|no one|-+)$/i.test(t));
const key = (t) => String(t || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const numsIn = (t) => { const W = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, opening: 1 }, out = []; for (const m of String(t || "").matchAll(/\bscenes?\s*(\d{1,2})(?:\s*(?:,|and|&|to|-)\s*(\d{1,2}))?|\b(first|second|third|fourth|fifth|opening)\s+scene\b/gi)) { if (m[1]) out.push(+m[1]); if (m[2]) out.push(+m[2]); if (m[3]) out.push(W[m[3].toLowerCase()]); } return out; };
/** a small model sent only the scenes it changed: put into the script by their numbers; a whole one stays as it is (pure) */
function merge(old, now, ask) {
  if (!old || !now || !(old.scenes || []).length) return now; const a = String(ask || ""), said = numsIn(a), last = /\b(?:last|final|closing)\s+scene|\bending\b/i.test(a), k = now.scenes.length, n = old.scenes.length;
  const keepOf = (scenes) => ({ title: now.title || old.title, idea: now.idea || old.idea, cast: now.cast.length ? now.cast : old.cast, look: Object.assign({}, old.look, now.look), scenes });
  if (k > n / 2 && !(k === 1 && (said.length || last))) return keepOf(now.scenes);
  if (now.title && key(now.title) !== key(old.title) && !said.length && !last) return keepOf(now.scenes);                      // another video, only shorter
  const out = old.scenes.map((s) => Object.assign({}, s));
  if (k === 1 && /\b(?:add|insert)\b/i.test(a) && !/\badd\b[^.]*\bto scene\b/i.test(a)) { const af = /\bafter\s+scene\s*(\d+)/i.exec(a), be = /\bbefore\s+scene\s*(\d+)/i.exec(a), i = af ? +af[1] : be ? +be[1] - 1 : /\b(?:start|beginning|opening)\b/i.test(a) ? 0 : n; out.splice(Math.max(0, Math.min(n, i)), 0, now.scenes[0]); return keepOf(out); }
  now.scenes.forEach((s, i) => { const at = said.length >= k ? said[i] : last && k === 1 ? n : s.n; if (at >= 1 && at <= n) out[at - 1] = Object.assign({}, out[at - 1], Object.fromEntries(Object.entries(s).filter(([, v]) => v))); });
  return keepOf(out);
}
/** "take out scene 5" on a script (pure) -> the script without it | null = not asked */
function drop(s, ask) { const m = /\b(?:take out|remove|delete|cut|drop|lose|leave out)\s+(?:the\s+)?(?:scene\s*(\d{1,2})|(first|second|third|last)\s+scene)\b/i.exec(String(ask || "")); if (!s || !m) return null; const i = m[1] ? +m[1] : { first: 1, second: 2, third: 3, last: s.scenes.length }[m[2].toLowerCase()]; if (!(i >= 1 && i <= s.scenes.length) || s.scenes.length < 2) return null; return Object.assign({}, s, { scenes: s.scenes.filter((q, k) => k !== i - 1) }); }

/* ---- what he asks for (pure) */
const NO = /\b(?:do(?:n['’]?t| not)|not yet|wait|hold (?:on|off)|never ?mind)\b/i, THING = "(?:script|screen ?play|treatment|(?:music )?videos?|video ?clip|film|movie|story ?board)", ASKQ = /^\s*(?:how|why|what(?:'s| is| makes| do)|who|when|where|which|do you|did you|have you|is it|are)\b/i;
function wantsScript(t0, turns) {
  const t = String(t0 || ""); if (NO.test(t) || (ASKQ.test(t) && !/\bfor me\b/i.test(t)) || /\b(?:ideas?|pitch|titles?|names?|suggestions?|options)\b/i.test(t)) return false;
  if (new RegExp("\\b(?:write|create|make|do|draft|plan|come up with|give|gimme|need|want|get|knock up)\\b[^.!?\\n]{0,70}?\\b" + THING + "\\b", "i").test(t)) return true;
  const A = (turns || []).filter((u) => u && u.role === "assistant"), was = A.length ? String(A[A.length - 1].content || "") : "";
  return /^\W*(?:(?:ok(?:ay)?|yes|yeah|yep|sure|perfect|great|love|like|good|please|do|go|for|with|it|that|this|one|the|first|second|third|let['’]?s|write|ahead|jesse|1|2|3)\W*)+$/i.test(t.trim()) && /\b(?:shall|should|want me to|will) i? ?(?:write|start|have a go|do|draft)\b|\bwrite (?:it|that) (?:up|now)?\s*\?|\bwhich one\b/i.test(was);
}
/** he wants it on the StoryBoard */
function wantsBoard(t0, s) {
  const t = String(t0 || ""); if (!s || NO.test(t) || ASKQ.test(t)) return false;
  return /\b(?:put|send|get|load|place|move|write|take|bring|throw|stick)\b[^.!?\n]{0,40}\b(?:on|onto|to|in|into)\b[^.!?\n]{0,12}\b(?:story ?)?board\b/i.test(t) || /\b(?:let['’]?s|can we|we can|now|ok(?:ay)?|yes)?\W*(?:shoot|film|roll) (?:it|this|that)\b/i.test(t) || /\bmake (?:it|this|the (?:video|film|movie|clip|music video))(?: now| please)*\W*$/i.test(t);
}
/** a change to the script that is there */
function wantsChange(t0, s) {
  const t = String(t0 || ""); if (!s || NO.test(t) || ASKQ.test(t) || /\b(?:titles|title ideas|ideas|options)\b/i.test(t)) return false;
  return /\b(?:change|rewrite|redo|fix|swap|replace|cut|drop|remove|take out|leave out|add|insert|extend|shorten|make|turn|put|set|move|give|try|start|end|finish)\b[^.!?\n]{0,80}\b(?:scenes?|ending|beginning|opening|start|middle|story|script|idea|look|clothes|wear|it|title|shots?|shorter|longer|darker|brighter|funnier|sadder|happier|weirder|night|day|beach|rain|ends?|starts?)\b/i.test(t) || /^\W*(?:shorter|longer|darker|brighter|funnier|sadder|happier|weirder|more \w+|less \w+|scene \d+)\b/i.test(t);
}
const wantsBack = (t, s) => !!s && /\b(?:put|bring|get|go|want|take|use)\b[^.!?\n]{0,24}\b(?:back|before|previous|last version|old one)\b|\bundo\b/i.test(String(t || "")) && !/\bscene\b|\bstory ?board\b|\bback (?:in|into|on|at|home)\b/i.test(String(t || ""));
/** a script's scenes for a film of n parts (pure) -> [scene | null]: fewer scenes = spread out, the parts between left to the StoryBoard's writer; more = the first and last stay */
function fit(scenes, n) { const S = scenes || [], k = S.length, out = Array.from({ length: Math.max(0, n) }, () => null); if (!k || !n) return out; if (n === 1) { out[0] = S[0]; return out; } if (k === 1) { out[0] = S[0]; return out; } if (k <= n) S.forEach((s, i) => { out[Math.round((i * (n - 1)) / (k - 1))] = s; }); else for (let i = 0; i < n; i++) out[i] = S[Math.round((i * (k - 1)) / (n - 1))]; return out; }
/** the ask the StoryBoard's writer gets with it (pure) */
const brief = (s) => `Write the scenes of this ${s.film ? "short film" : "music video"} script, each exactly as it is planned.\n\nTITLE: ${s.title}\nTHE IDEA: ${s.idea || s.title}\n\nTHE SCRIPT:\n${(s.scenes || []).map((q, i) => `${i + 1}. ${[q.place, q.beat, q.time].filter(Boolean).join(" - ")}`).join("\n")}`;

/* ---- the song */
/** the song the script is for: the StoryBoard's own (its parts, what is sung in each), one Tim names, the songwriter's, the project's newest -> {title, style, seconds, lyrics, parts, scenes, onBoard} | null */
function songOf(core, project, say) {
  const pdir = pdirOf(core, project), S = require("./songs"), all = () => { try { return S.list(pdir); } catch (e) { return []; } }, count = (sec) => (sec > 0 ? Math.max(1, Math.min(40, Math.ceil(sec / PART - 0.1))) : 0);
  let st = {}; try { st = require("./scenes").load(project); } catch (e) { st = {}; }
  const t = " " + String(say || "").toLowerCase() + " ", named = all().filter((s) => (s.title || s.name || "").length > 3 && t.includes(String(s.title || s.name).toLowerCase())).sort((a, b) => (b.title || b.name).length - (a.title || a.name).length || String(b.saved_at).localeCompare(String(a.saved_at)))[0];
  const saved = (name, d) => { try { const j = S.read(pdir, name); return Object.assign({ title: j.title || name, style: j.caption || "", seconds: +j.dur || 0, lyrics: j.lyrics || "", onBoard: false, scenes: count(+j.dur || 0) }, d || {}); } catch (e) { return null; } };
  if (st.audio) {
    try {
      const f = path.basename(st.audio), sm = require("./stems").segments(f), D = (sm && sm.durations) || [], rec = S.listRecords(pdir).find((r) => r.filename === f), SL = require("./sceneLyrics"), tr = SL.load(path.join(path.join(pdir, "sound"), f), path.join(pdir, "transcripts")); let a = 0;
      const parts = D.map((d, i) => { const p = { n: i + 1, start: a, words: tr ? SL.words(tr.segs, a, d) : "" }; a += d; return p; }), title = (rec && rec.title) || f.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim(), kin = all().find((s) => key(s.title || s.name) === key(title));
      if (!named || key(named.title || named.name) === key(title) || (rec && key(rec.title) === key(named.title))) return { title, style: kin ? (saved(kin.name) || {}).style || "" : "", seconds: (sm && sm.total) || a, lyrics: (rec && rec.lyrics) || (kin ? (saved(kin.name) || {}).lyrics : "") || "", parts, scenes: D.length || 0, onBoard: true };
    } catch (e) { /* the saved songs, then */ }
  }
  if (named) return saved(named.name);
  try { const LZ = require("./songwriterLeslie"), n = LZ.find(project), c = n ? LZ.current(core, n, project) : null; if (c) return { title: c.title, style: c.style, seconds: c.length || 0, lyrics: c.lyrics, onBoard: false, scenes: count(c.length || 0) }; } catch (e) { /* none */ }
  const L = all().filter((s) => s.lyrics_chars !== 0).sort((a, b) => String(b.saved_at).localeCompare(String(a.saved_at))); return L[0] ? saved(L[0].name) : null;
}
/** who can be in it: names and what the StoryBoard's writer is told of them, nothing private */
function castOf(project, me) { let L = []; try { L = Ch().list(project) || []; } catch (e) { L = []; } return L.filter((c) => c && c.name && c.name !== me && c.type !== "clothing").map((c) => ({ id: c.id, name: c.name, tag: c.tag, speaks: (c.bitgen && c.bitgen.speaksAs) || "", wardrobe: c.wardrobe || "", notes: c.notes || "", staff: !!(c.assistant || c.designer || c.director || c.songwriter || c.scriptwriter || c.modeller) })).sort((a, b) => a.staff - b.staff); }
/** the names of his CAST that are characters here -> their full names; the rest = strangers (pure) */
function known(list, cast) { const hit = [], strange = []; for (const n of list || []) { const k = key(n), c = (cast || []).find((q) => key(q.name) === k || key(q.tag) === k || (q.speaks && key(q.speaks) === k)) || (cast || []).find((q) => key(String(q.name).split(/\s+/)[0]) === key(String(n).split(/\s+/)[0])); if (c) { if (!hit.includes(c.name)) hit.push(c.name); } else strange.push(n); } return { hit, strange }; }

/* ---- kept with the project */
const stem = (t) => String(t || "").replace(/\s+v\d+$/i, "").trim() || "Untitled";
const pdirOf = (core, project) => (project && core.projDir ? core.projDir(project) : core.pDir ? core.pDir("") : require("./core").pDir(""));
const dirOf = (core, project) => path.join(pdirOf(core, project), "scripts"), lastFile = (who, project) => path.join(M().mindDir(who, project), "script.json"), safeName = (t) => require("./songs").safeName(t);
const readS = (dir, n) => { try { return JSON.parse(fs.readFileSync(path.join(dir, n + ".json"), "utf8")); } catch (e) { return null; } };
const mark = (who, project, dir, name) => { try { const f = lastFile(who, project); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ at: Date.now(), dir, name })); } catch (e) { /* the script is kept */ } };
const bare = (s) => ({ title: s.title, idea: s.idea || "", cast: s.cast || [], look: s.look || {}, film: s.film || undefined, song: s.song || "", scenes: (s.scenes || []).map((q) => ({ place: q.place || "", beat: q.beat, time: q.time || "", shot: q.shot || "" })) });
/** kept as the next version of its title; the same script again = no new one */
function keep(core, who, script, project) {
  const dir = dirOf(core, project), t = safeName(stem(script.title)), s = bare(script); fs.mkdirSync(dir, { recursive: true }); let k = 1, name = t, last = null; while (k < 300) { name = k === 1 ? t : `${t} v${k}`; const had = readS(dir, name); if (!had) break; last = { name, had }; k++; }
  if (last && JSON.stringify(bare(last.had)) === JSON.stringify(JSON.parse(JSON.stringify(s)))) name = last.name; else fs.writeFileSync(path.join(dir, name + ".json"), JSON.stringify(Object.assign({ app: "bitGen Studio", at: new Date().toISOString(), by: who }, s), null, 1));
  mark(who, project, dir, name); return Object.assign({ name }, s);
}
/** the script he is on | null */
function current(core, who, project) { let j; try { j = JSON.parse(fs.readFileSync(lastFile(who, project), "utf8")); } catch (e) { return null; } const dir = dirOf(core, project); if (!j || j.dir !== dir) return null; const s = readS(dir, j.name); return s && (s.scenes || []).length ? Object.assign({ name: j.name }, bare(s)) : null; }
/** the version before the one he is on | null - and he is on that one now */
function back(core, who, project) { const c = current(core, who, project); if (!c) return null; const dir = dirOf(core, project), m = / v(\d+)$/.exec(c.name), t = stem(c.name); if (!m) return null; for (let k = +m[1] - 1; k >= 1; k--) { const n = k === 1 ? t : `${t} v${k}`, s = readS(dir, n); if (s) { mark(who, project, dir, n); return Object.assign({ name: n }, bare(s)); } } return null; }

/** his answer settled -> {reply, script | null, fresh, board} - and, when a small model only talked about it, one short call that writes it */
async function settle(core, o) {
  const x = o || {}, was = x.script || null, r = x.parts ? { text: x.reply || "", script: x.parts.script, board: x.parts.board } : split(x.reply), say = String(x.text || ""), asksBack = /\?["”')*_]*\s*(?:\S{1,3}\s*)?$/.test(r.text), S = x.song || null;
  if (!r.script && wantsBack(say, was)) { const b = back(core, x.who, x.project); if (b) return { reply: r.text || `Back to "${b.name}".`, script: b, fresh: false, board: false }; }
  const board = wantsBoard(say, was), out = r.script ? null : drop(was, say), chg = wantsChange(say, was) && !board, ask = wantsScript(say, x.turns) && !board; let script = r.script || out;
  if (!script && (ask || chg) && !(asksBack && !/["“]/.test(say))) {
    try {
      const a = await x.complete({ llm_file: x.llm, temperature: 0.8, max_tokens: 3800, think: "low", messages: [{ role: "system", content: "You write music video scripts. Answer with the script only, in the shape described - no other words.\n\n" + block({ song: S, cast: x.cast, places: x.places, script: chg ? was : null }) + (chg && was ? "\n\nGive the whole script again, changed only as asked." : "") },
        { role: "user", content: (x.turns || []).slice(-6).map((u) => `${u.role === "user" ? "Tim" : "You"}: ${String(u.content || "").slice(0, 800)}`).concat([`Tim: ${say}`, r.text ? `You: ${r.text}` : ""]).filter(Boolean).join("\n") }] });
      if (a && a.ok) script = split(String(a.text || "").replace(/<think>[\s\S]*?<\/think>/gi, "")).script;
    } catch (e) { script = null; }
  }
  let kept = null, strange = [];
  if (script) {
    const s = out ? script : chg && was ? merge(was, script, say) : script; s.title = s.title || (was && chg && was.title) || (S && S.title) || "Untitled"; if (!s.cast.length && was && chg) s.cast = was.cast;
    const k = known(s.cast.length ? s.cast : Object.keys(s.look || {}), x.cast); strange = k.strange; s.cast = k.hit; s.look = Object.fromEntries(Object.entries(s.look || {}).map(([n, v]) => [known([n], x.cast).hit[0] || n, v]));
    if (S) s.song = S.title; else if (/\b(?:film|movie)\b/i.test(say)) s.film = true; if (was && chg) { s.film = was.film; s.song = s.song || was.song; }
    kept = keep(core, x.who, s, x.project);
  }
  const go = !!(r.board || board) && !!(kept || was) && !NO.test(say); let reply = r.text;
  if (!reply) reply = kept ? (chg && was ? "Here - see how that plays." : `Here it is - "${kept.title}".`) : go ? "Alright, let's shoot it." : "";
  return { reply, script: kept || (go ? was : null), fresh: !!kept, board: go, strange };
}

/** makes Jesse Paul (or marks an existing character as the scriptwriter, its own persona kept); the pack refreshed each time */
function ensure(project, name0, o) {
  const C = Ch(), name = String(name0 || NAME).trim() || NAME, x = o || {}, isJ = name === NAME, speaks = String(x.speaksAs || (isJ ? SPEAKS : "")).trim(); let have = C.readProfile(name, project), made = false;
  if (have) { if (!have.scriptwriter) have = C.writeProfile(Object.assign(have, { scriptwriter: true }), project); }
  else { have = C.writeProfile(Object.assign(C.blank(name), { name, persona: isJ ? PERSONA : PERSONA.replace(/^You are Jesse Paul - everyone calls you Jesse\. You're 34[^.]*\. /, `You are ${name}. `), backstory: isJ ? BACKSTORY : "", scriptwriter: true, notes: "🎬 Tim's music video scriptwriter (3.533.0)", pronouns: isJ ? "he" : "they" }), project); made = true; }
  if (speaks && (!have.bitgen || have.bitgen.speaksAs !== speaks)) have = C.writeProfile(Object.assign({}, have, { bitgen: Object.assign({}, have.bitgen || {}, { speaksAs: speaks }) }), project);
  try { const dir = M().mindDir(name, project), f = path.join(dir, "instructions.gen"); let cur = ""; try { cur = fs.readFileSync(f, "utf8"); } catch (e) { cur = ""; } if (!cur.trim()) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, STYLE + "\n", "utf8"); } } catch (e) { /* he still works */ }
  if (isJ && x.voice !== false) try { const CV = require("./characterVoice"); if (CV.voiceOf(name, project).how === "none") CV.designVoice(name, VOICE, project); } catch (e) { /* no voice yet */ }
  let pack = null; try { pack = require("./assistantCal").installPack(name, project, PACK); } catch (e) { pack = { error: e.message }; }
  return { profile: C.readProfile(name, project), made, pack };
}
module.exports = { NAME, SPEAKS, PACK, PERSONA, BACKSTORY, STYLE, VOICE, SPECIALTY, SHOT_SAYS, shotOf, isWriter, find, block, text, split, merge, drop, wantsScript, wantsBoard, wantsChange, wantsBack, fit, brief, songOf, castOf, known, keep, current, back, settle, ensure };
