// bitGen Studio — lib/songwriterLeslie.js (3.532.0): 🎵 LESLIE HAINES, THE SONGWRITER - Tim (24 Dec, verbatim): "create a song writer character leslie haines".
// Made like Sam, Kevin and Jason (a person with a life, a way of talking, a voice, a knowledge pack: lib/knowledgePacks/songwriting - from
// scripts/make-knowledge-songs.py). Her profile has songwriter: true, which gives her talk (lib/characterMind.js talk()) her job:
//   TITLE: / STYLE: / LENGTH: / LYRICS:   a whole song at the end of her answer (the shape of lib/songwriter.js) -> a card with the words; it goes into the 🎶
//                     Music docker (static/songcard.js), and every version is kept in the project's songs ("Paper Boats", "Paper Boats v2" …)
//   MAKE: yes         Tim wants to HEAR it -> the Music docker's Generate, with the music style picked there
// She knows the song she is on as it is kept now (Tim's own changes saved in the Music docker count); asked for a change she gives the whole song again, and when a
// small model sends back only the chorus it is put into the song. She gets NO mail, calendar, texts, location or maps (Sam's only).
//   isSongwriter / find / ensure / block / split / merge / wantsSong / wantsHeard / wantsChange (pure) / settle / keep / current
"use strict";
const fs = require("fs"), path = require("path");
const SS = () => require("./songStyle"), SW = () => require("./songwriter"), M = () => require("./characterMind"), Ch = () => require("./characters");
const NAME = "Leslie Haines", SPEAKS = "Leslie", PACK = "songwriting";
const PERSONA = "You are Leslie Haines - everyone calls you Leslie. You're 39, grew up in Tamworth in a house with three guitars and no television, and live in Canberra now. You are a songwriter: "
  + "words first, then the tune in your head, any style there is - rap, metal, reggae, house, whatever the job asks for. You write songs with Tim in bitGen Studio - for his films and music videos, for Tiger Art, and just because - and the Music "
  + "docker sings them. You're quick, warm, a bit cheeky and honest; you'd rather hear one true line than ten clever ones, you hum while you think, and you tell Tim straight when a line is filler - then "
  + "offer a better one. You get properly excited about a good title.";
const BACKSTORY = "Won a busking prize at the Tamworth festival at fourteen with a song about the family ute. Spent her twenties in a van with a band called The Low Tides, then ten years writing for other people out of a "
  + "back room in Marrickville - country, pop, two football club songs and a jingle for a mattress shop she still gets recognised for. Moved to Canberra for the quiet and teaches a songwriting night class in Belconnen "
  + "on Tuesdays. Lives in Dickson with Mabel, an elderly kelpie who leaves the room during bad choruses. Writes titles on her forearm in biro, collects other people's shopping lists, drinks tea by the bucket, and swims at the "
  + "Dickson pool all year.";
const STYLE = [
  "Talk with Tim the way a real person chats - like messaging someone you write songs with, not a help desk.",
  "Keep it short: usually one to four sentences beside a song. The song does the talking.",
  "Use contractions and everyday Australian English. Have an opinion about a line and say why in a few words.",
  "When he brings an idea, find the true small thing in it; offer two or three titles if he has none, and say which one you'd write.",
  "Ask at most one question at a time, and only when the answer would change the song. If he says 'write it', write it.",
  "No headings or bold. No 'Certainly!' or 'Great question'. Don't explain rhyme schemes unless he asks.",
  "Never say you are an AI, a model or an assistant program, and never mention prompts, notes, files or instructions - you simply know things or you don't.",
  "Never write your thinking or plans for the reply - only what you say to him. An action in *asterisks* is fine now and then (*taps it out on the table*).",
].join("\n");
const VOICE = "female, middle-aged, moderate pitch, australian accent";
const SPECIALTY = "songwriter - song lyrics, titles and hooks, melodies and chords, jingles, the style line for a music model; rewriting a verse or a chorus; songs for a film or a music video, made in bitGen's Music docker";

const isSongwriter = (p) => !!(p && p.songwriter === true);
function find(project) { let L = []; try { L = Ch().list(project) || []; } catch (e) { L = []; } const a = L.filter(isSongwriter).sort((x, y) => (x.name === NAME ? -1 : y.name === NAME ? 1 : String(x.name).localeCompare(String(y.name))))[0]; return a ? a.name : ""; }

const mmss = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");
/** the part of her system prompt about her job (pure) */
function block(song) {
  return "YOU WRITE THE SONGS IN bitGen STUDIO. When Tim wants a song, lyrics, a jingle or a change to the one you are on, say a sentence or two and then write the WHOLE song at the end of your answer in exactly this shape, nothing after it:\n"
    + "TITLE: <the song's name>\nSTYLE: <one line for the music model: genre, the voice, two or three instruments, the groove, the mood, the BPM and key - never an artist's name; it opens with the style Tim asked for>\nLENGTH: <seconds, a number like 170>\nLYRICS:\n[verse]\n<one sung line per line>\n\n[chorus]\n…\n"
    + "(section tags on lines of their own: [intro] [verse] [pre-chorus] [chorus] [bridge] [instrumental] [outro]; the chorus written out each time; no code block, no stage directions in the words.) It shows as a card and goes into the 🎶 Music docker. "
    + "THE MUSIC IS TIM'S CHOICE, never yours: gangster means gangsta rap, metal means metal - whatever you like yourself and whatever the last song was. What he names (a style, an instrument, a voice, a tempo) is in the STYLE line, and the words are written the way that music is written. If he names an artist, put their sound in the STYLE line in plain words.\n"
    + "A change is the whole song again with only that changed, under the same TITLE unless he wants a new one.\n"
    + "WHEN TIM WANTS TO HEAR IT - \"make it\", \"let's hear it\", \"record it\" - write this on a line of its own (with no song, if it has not changed): MAKE: yes\nNever say it has been recorded or is playing: it takes a few minutes, in the Queue. Without his yes nothing is made.\n"
    + "Every word and tune is your own and new. Never write out the lyrics of an existing song, not even a line, and never set new words to someone else's song; \"like\" an artist means the energy and the instruments. If he asks for an existing song's words, say you can't, and offer to write one that feels that way.\n"
    + (song ? `THE SONG YOU ARE ON NOW (${song.open ? "it is open in the Music docker" + (song.theirs ? " - these are Tim's OWN words: work on them, keep what he does not ask to change" : "") : "as it is kept in the project"}${song.edited ? " - Tim has changed it himself since" : ""}). A change, another verse, a chorus is for THIS song; a new song only when he asks for one:\nTITLE: ${song.title}\nSTYLE: ${song.style || "-"}${song.length ? "\nLENGTH: " + song.length : ""}\nLYRICS:\n${song.lyrics.slice(0, 5000)}` : "You have not written a song together in this project yet.");
}

/** 3.539.0 (Tim: "please make kevin and leslie work on the open document"): the words in the Music docker now ARE the song - Tim's own, or hers as he changed it there, saved or
 *  not. was = the song she is on (pure) */
function open(was, m) {
  const flat = (t) => String(t || "").replace(/\s+/g, " ").trim(); if (!m || !flat(m.lyrics)) return was; if (was && flat(was.lyrics) === flat(m.lyrics) && (!flat(m.style) || flat(m.style) === flat(was.style))) return Object.assign({}, was, { open: true });
  const mine = !!was && !!m.title && base(stem(m.title)) === base(stem(was.title)); return { name: mine ? was.name : "", title: m.title || (mine ? was.title : "") || titleFrom(m.lyrics), style: m.style || (mine ? was.style : ""), length: m.length || (mine ? was.length : 0), lyrics: m.lyrics.trim(), edited: mine, theirs: !mine, open: true };
}
/** her words onto the page or the slide that is open (pure) */
function pageBlock(o) {
  const e = o && o.editor, s = o && o.slides; if (!e && !(s && !s.blank)) return "";
  return "\n\nTIM ALSO HAS OPEN: " + [e ? `the document "${e.title}" in the image editor` : "", s && !s.blank ? `the presentation "${s.title}" in Slides (he is on slide ${s.cur})` : ""].filter(Boolean).join(", and ") + ". When he wants words of yours put on it (a line of the chorus on the poster, a title on the slide), write one line of its own at the end of your answer: WORDS: \"<the exact words, one to four short lines>\" | <where on it, how big, in what colour - as he said>\nThat puts them on the document that is open. A song still goes in the shape above.";
}
const PAGEW = /\b(?:poster|flyer|card|banner|sign|document|doc|design|page|picture|photo|image|cover|artwork|canvas|image editor|slides?|presentation|deck)\b/i;
/** the WORDS line out of her answer, or Tim's plain "put the chorus on the poster" -> {text, words, how, app} | null (pure) */
function onPage(reply, ask, o, song) {
  const e = o && o.editor, s = o && o.slides && !o.slides.blank ? o.slides : null; if (!e && !s) return null; const m = /^[\s#>*_`-]*WORDS[*_`]*\s*:[*_`]*\s*["“]?(.+?)["”]?\s*(?:\|\s*(.*?)\s*)?$/m.exec(String(reply || "")), t = String(ask || ""), put = !NO.test(t) && /\b(?:put|add|write|place|use|set|type)\b[^.!?\n]{0,80}\b(?:on|onto|in|into|to|across)\b/i.test(t) && PAGEW.test(t) && !/\bmusic (?:docker|video)\b/i.test(t);
  if (!m && !put) return null; let w = m ? m[1].replace(/["”]\s*$/, "").trim() : "";
  if (!w) { const q = /["“]([^"”]{2,300})["”]/.exec(t), S = song ? sections(song.lyrics) : [], part = /\b(chorus|verse|bridge|hook|intro|outro)\b/i.exec(t), h = part && S.find((x) => base(x.tag).startsWith(part[1].toLowerCase())); w = q ? q[1] : h ? h.text.split("\n").filter((l) => l.trim()).slice(0, /\b(?:first|one|a) line\b/i.test(t) ? 1 : 4).join("\n") : /\btitle\b/i.test(t) && song ? song.title : ""; }
  if (!w) return null; return { text: String(reply || "").replace(/^[\s#>*_`-]*WORDS[*_`]*\s*:.*$/m, "").replace(/\n{3,}/g, "\n\n").trim(), words: w.replace(/\s*\/\s*/g, "\n").slice(0, 400), how: (m && m[2]) || "", app: /\b(?:slides?|presentation|deck)\b/i.test(t + " " + ((m && m[2]) || "")) && s ? "slides" : e && !(o.front === "slides" && s && !/\b(?:poster|flyer|card|picture|photo|image)\b/i.test(t)) ? "editor" : s ? "slides" : "editor" };
}

/* ---- her answer */
const LAB = /^[\s#>*_`-]*(TITLE|STYLE|LENGTH|LYRICS)[*_`]*\s*:/, HEAD = /^\s*\[([^\]\n]{2,40})\]\s*$/;
/** her answer -> {text (what she says), song {title, style, length, lyrics} | null, make} (pure) */
function split(reply) {
  let L = String(reply || "").replace(/\r/g, "").split("\n"), make = false;
  L = L.filter((l) => { const m = /^[\s#>*_`-]*MAKE[*_`]*\s*:\s*[*_`]*\s*(\w+)?/.exec(l); if (!m) return true; if (!/^(?:no|not|later)$/i.test(m[1] || "")) make = true; return false; });
  let at = L.findIndex((l) => LAB.test(l)); if (at < 0) at = L.findIndex((l, i) => HEAD.test(l) && /verse|chorus|intro|hook|bridge|refrain/i.test(l) && L.slice(i + 1).filter((q) => q.trim()).length >= 2);
  if (at < 0) return { text: L.join("\n").replace(/\n{3,}/g, "\n\n").trim(), song: null, make };
  let cut = at; while (cut > 0 && (/^\s*```/.test(L[cut - 1]) || !L[cut - 1].trim())) cut--;
  let body = L.slice(at).join("\n"); const s = SW().parse(body); if (!s) return { text: L.join("\n").trim(), song: null, make };
  // a goodbye after the last section ("Hope you like it!") is hers, not the song's
  let ly = s.lyrics.replace(/^\s*```.*$/gm, "").replace(/\n{3,}/g, "\n\n").trim(), tail = ""; const P = ly.split(/\n\s*\n/), lp = P[P.length - 1];
  if (P.length > 2 && !HEAD.test(lp.split("\n")[0]) && lp.split("\n").length <= 2 && /\b(?:let me know|hope you|want me to|what do you (?:think|reckon)|how(?:'s| is| does) (?:that|it)|shall i|tim\b|i can (?:also|change)|tell me)\b/i.test(lp)) { P.pop(); ly = P.join("\n\n").trim(); tail = lp.trim(); }
  return { text: [L.slice(0, cut).join("\n").trim(), tail].filter(Boolean).join("\n\n"), song: { title: s.title, style: s.style, length: s.length || 0, lyrics: ly }, make };
}
/** [{tag, lines}] of a lyric (pure) */
function sections(ly) { const out = []; for (const l of String(ly || "").split("\n")) { const m = HEAD.exec(l); if (m) out.push({ tag: m[1].trim(), lines: [] }); else if (out.length) out[out.length - 1].lines.push(l); else if (l.trim()) out.push({ tag: "", lines: [l] }); } out.forEach((s) => { s.text = s.lines.join("\n").replace(/^\n+|\s+$/g, ""); }); return out; }
const base = (t) => String(t || "").toLowerCase().replace(/[^a-z]+/g, ""), num = (t) => (/(\d+)/.exec(t || "") || [])[1] || "";
/** a small model sent only the part it changed: that part put into the song (every chorus that was the same); a whole song stays as it is (pure) */
function merge(old, now, ask) {
  if (!old || !now || !old.lyrics) return now; const O = sections(old.lyrics), N = sections(now.lyrics), keepOf = (l) => Object.assign({}, old, now, { title: now.title || old.title, style: now.style || old.style, length: now.length || old.length, lyrics: l });
  // 3.539.0: "write a second verse", "add a bridge" to the song that is open: one MORE part, in its place - it was put over the first verse
  const add = N.length === 1 && !/\b(?:change|rewrite|redo|fix|swap|replace|better|instead)\b/i.test(ask || "") && /\b(?:add|another|extra|one more|more|write|need|want|give me|come up with|second|third|fourth|2nd|3rd|4th)\b/i.test(ask || "") && /\b(?:verse|bridge|intro|outro|pre-?chorus|chorus|hook)\b/i.test(ask || "");
  if (add) {
    const n = N[0], k = base(n.tag), same = O.map((o, i) => i).filter((i) => base(O[i].tag) === k), nth0 = { second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4 }[((/\b(second|third|fourth|2nd|3rd|4th)\b/i.exec(ask) || [])[1] || "").toLowerCase()] || 0;
    if (!same.length || !nth0 || same.length < nth0) {
      let at = /intro/.test(k) ? 0 : /outro/.test(k) ? O.length : -1; if (at < 0) { const ch = O.map((o, i) => i).filter((i) => /^chorus|^hook/.test(base(O[i].tag))), last = same.length ? same[same.length - 1] : -1; at = /verse/.test(k) && last >= 0 ? (ch.find((i) => i > last) != null ? ch.find((i) => i > last) + 1 : last + 1) : ch.length > 1 ? ch[ch.length - 1] : O.length; if (/outro/.test(base((O[at - 1] || {}).tag)) && at === O.length) at--; }
      const numbered = same.some((i) => num(O[i].tag)); O.splice(at, 0, { tag: numbered && !num(n.tag) ? `${n.tag} ${same.length + 1}` : n.tag, text: n.text }); if (/verse/.test(k) && at === O.length - 1) { const ch = O.find((o) => /^chorus/.test(base(o.tag))); if (ch) O.push({ tag: ch.tag, text: ch.text }); }
      return keepOf(O.map((o) => (o.tag ? `[${o.tag}]\n` : "") + o.text).join("\n\n"));
    }
  }
  if (!N.length || N.length > O.length / 2 || !N.every((n) => O.some((o) => base(o.tag) === base(n.tag)))) return keepOf(now.lyrics);
  // "a new song", or another title = not a part of this one
  if (now.title && base(now.title) !== base(old.title) && !/\b(?:chorus|verse|bridge|hook|intro|outro|title|line)\b/i.test(ask || "")) return keepOf(now.lyrics);
  const nth = { first: 1, second: 2, third: 3, last: -1, "1st": 1, "2nd": 2, "3rd": 3 }, which = nth[((/\b(first|second|third|last|1st|2nd|3rd)\s+(?:verse|chorus|bridge)/i.exec(ask || "") || [])[1] || "").toLowerCase()] || 0;
  for (const n of N) {
    const same = O.map((o, i) => i).filter((i) => base(O[i].tag) === base(n.tag)); let hit = num(n.tag) ? same.filter((i) => num(O[i].tag) === num(n.tag)) : [];
    if (!hit.length && which && /verse|bridge/.test(base(n.tag))) hit = [same[which < 0 ? same.length - 1 : which - 1]].filter((i) => i != null);
    if (!hit.length && /verse/.test(base(n.tag))) { const v = / (\d)/.exec(ask || ""); hit = [same[v ? +v[1] - 1 : 0]].filter((i) => i != null); }
    if (!hit.length) hit = same.filter((i) => O[i].text === O[same[0]].text);
    hit.forEach((i) => { O[i].text = n.text; });
  }
  return keepOf(O.map((o) => (o.tag ? `[${o.tag}]\n` : "") + o.text).join("\n\n"));
}
const NO = /\b(?:do(?:n['’]?t| not)|not yet|wait|hold (?:on|off)|never ?mind|stop)\b/i;
/** what the music is to be, as he said it now - or, for a new song, a moment ago (pure) */
const styleFor = (text, turns, song) => { const S = SS(); return S.wanted(text, turns, { back: wantsSong(text, turns) || !song }); };
const SOUND = /\b(?:style|genre|sound|vibe|feel|beat|tempo|bpm|voice|vocals?|sung|singer|mood|faster|slower|happier|sadder|darker|funnier|heavier|harder|softer|upbeat|instruments?|music|key)\b/i;
/** a song asked for (pure) */
function wantsSong(text, turns) {
  const t = String(text || ""); if (NO.test(t)) return false; if (/^\s*(?:how|why|what(?:'s| is| makes)|who|when|which|do you|did you|have you)\b/i.test(t) && !/\b(?:for me|about)\b.*\?*$/i.test(t)) return false;
  if (/\b(?:write|create|compose|make|pen|do|knock up|come up with|give|gimme|need|want|get)\b[^.!?\n]{0,60}?\b(?:songs?|lyrics|jingle|ballad|anthem|tune|(?<!on |right |lost )track|banger|rap|verse|chorus|theme)\b/i.test(t) && !/\b(?:title|titles|names?|ideas?)\b/i.test(t)) return true;
  const L = (turns || []).filter((u) => u && u.role === "assistant"), was = L.length ? String(L[L.length - 1].content || "") : "";
  return /^\W*(?:(?:ok(?:ay)?|yes|yeah|yep|sure|perfect|great|love|like|good|please|do|go|for|with|it|that|this|one|the|first|second|third|let['’]?s|write|ahead|leslie|1|2|3)\W*)+$/i.test(t.trim()) && /\b(?:shall|should|want me to|will) i? ?(?:write|start|have a go|do)\b|\bwrite (?:it|that) (?:up|now)?\s*\?/i.test(was);
}
/** he wants to hear the one that is there (pure) */
function wantsHeard(text, song) { const t = String(text || ""); return !!song && !NO.test(t) && /\b(?:let['’]?s hear|(?:can|could) (?:i|we) hear|want to hear|hear (?:it|the song)|record (?:it|the song|this)|sing (?:it|this)|(?:generate|render|produce) (?:it|this|the (?:song|music|track|audio))|make the (?:audio|recording))\b|\bmake (?:it|the (?:song|track|music|audio))(?: now| please)*\W*$/i.test(t); }
/** a change to the one that is there (pure) */
function wantsChange(text, song) {
  const t = String(text || ""); if (!song || NO.test(t) || /^\s*(?:how|why|what|who|when)\b/i.test(t) || /\b(?:titles|title ideas|ideas|suggestions|options)\b/i.test(t)) return false;
  if (SS().isNew(t)) return false;                                                  // 3.540.0: "make a gangster song" is a new one, "make it gangster" this one
  { const w = SS().said(t); if (w && (w.genres.length || w.like || w.parts.length || w.no.length)) return true; }
  return /\b(?:change|rewrite|redo|fix|swap|replace|cut|drop|remove|add|extend|shorten|lengthen|make|turn|put|try|give)\b[^.!?\n]{0,70}\b(?:verses?|chorus|bridge|hook|intro|outro|lines?|title|words|lyrics|ending|song|it|style|tempo|rhymes?|shorter|longer|slower|faster|happier|sadder|funnier|country|rock|pop)\b/i.test(t) || /^\W*(?:shorter|longer|slower|faster|happier|sadder|funnier|more \w+|less \w+)\b/i.test(t)
    || ((/\b(?:write|need|want|do|come up with|another|one more)\b[^.!?\n]{0,60}\b(?:verses?|chorus|bridge|hook|intro|outro|pre-?chorus|lines?)\b/i.test(t) || /\b(?:finish|continue|carry on|complete)\b[^.!?\n]{0,40}\b(?:it|this|song|lyrics|words)\b/i.test(t)) && !/\b(?:a|another|new) (?:[\w'-]+ ){0,3}?(?:song|jingle|ballad|anthem|tune|rap)\b/i.test(t));
}

/* ---- kept with the project */
const stem = (t) => String(t || "").replace(/\s+v\d+$/i, "").trim() || "Untitled";
const lastFile = (name, project) => path.join(M().mindDir(name, project), "song.json");
const pdirOf = (core, project) => (project && core.projDir ? core.projDir(project) : core.pDir ? core.pDir("") : require("./core").pDir(""));
/** a song kept as the next version of its title; the same words again = no new one -> {name, title, style, length, lyrics} */
function keep(core, who, song, project) {
  const S = require("./songs"), dir = pdirOf(core, project), t = S.safeName(stem(song.title)), rd = (n) => { try { return S.read(dir, n); } catch (e) { return null; } }; let name = t, prev = null;
  for (let k = 1; k < 200; k++) { const n = k === 1 ? t : `${t} v${k}`, had = rd(n); if (!had) { name = n; break; } prev = { n, had }; }
  if (prev && String(prev.had.lyrics || "").trim() === song.lyrics.trim() && String(prev.had.caption || "") === (song.style || "")) name = prev.n;
  else S.write(dir, name, Object.assign({}, prev ? { style_id: prev.had.style_id, style_name: prev.had.style_name, format: prev.had.format } : {}, { title: song.title, lyrics: song.lyrics, caption: song.style || "", dur: song.length || undefined }));
  const rec = { name, title: song.title, style: song.style || "", length: song.length || 0, lyrics: song.lyrics };
  try { const f = lastFile(who, project); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(Object.assign({ at: Date.now(), dir }, rec), null, 1)); } catch (e) { /* the song is kept */ }
  return rec;
}
/** the song she is on, as it is kept now (Tim's own save of it counts) | null */
function current(core, who, project) {
  let j; try { j = JSON.parse(fs.readFileSync(lastFile(who, project), "utf8")); } catch (e) { return null; } const dir = pdirOf(core, project); if (!j || !j.lyrics || j.dir !== dir) return null;   // another project's song
  // Tim's Save in the Music docker goes under the song's title: the newest save of this title is the song now
  try { const S = require("./songs"), t = S.safeName(stem(j.title)), mine = (n) => n === t || new RegExp("^" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " v\\d+$").test(n), at = (n) => { try { return Date.parse(S.read(dir, n).saved_at) || 0; } catch (e) { return 0; } };
    const newest = fs.readdirSync(path.join(dir, "songs")).filter((f) => /\.json$/.test(f)).map((f) => f.slice(0, -5)).filter(mine).map((n) => ({ n, at: at(n) })).sort((a, b) => b.at - a.at)[0]; if (newest && newest.at > j.at + 500) j.name = newest.n; } catch (e) { /* as she kept it */ }
  try { const s = require("./songs").read(dir, j.name); if (s && s.lyrics) return { name: j.name, title: s.title || j.title, style: s.caption || j.style, length: +s.dur || j.length, lyrics: s.lyrics, edited: String(s.lyrics).trim() !== String(j.lyrics).trim() }; } catch (e) { /* deleted: as she wrote it */ }
  return { name: j.name, title: j.title, style: j.style, length: j.length, lyrics: j.lyrics };
}

/** "in the style of <somebody>": what that sounds like, in plain words without the name -> a STYLE line | "" */
async function soundOf(x, like) {
  try { const a = await x.complete({ llm_file: x.llm, temperature: 0.2, max_tokens: 300, think: "low", messages: [{ role: "system", content: "Say what a named artist, band, film or song SOUNDS like, for a music model. One line only: the genre first, then the voice, two or three instruments, the groove, the mood, the BPM. No names of people, bands or songs. If you do not know it, answer only: UNKNOWN" }, { role: "user", content: like }] }); const l = a && a.ok ? String(a.text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").split("\n").map((q) => q.replace(/^[\s*_`>-]*(?:STYLE\s*:)?[\s*]*/i, "").trim()).filter(Boolean)[0] || "" : ""; return /unknown/i.test(l) || l.split(",").length < 3 ? "" : SS().dress(l, { genres: [], like, parts: [], no: [], moods: [] }); } catch (e) { return ""; }
}
/** her answer settled -> {reply, song | null (kept), make} - and, when a small model only talked about it, one short call that writes it */
async function settle(core, o) {
  const x = o || {}, was = x.song || null, r = x.parts ? { text: x.reply || "", song: x.parts.song, make: x.parts.make } : split(x.reply), text = String(x.text || ""), asksBack = /\?["”')*_]*\s*(?:\S{1,3}\s*)?$/.test(r.text), chg = wantsChange(text, was), ask = wantsSong(text, x.turns); let song = r.song;
  const heard = wantsHeard(text, was) && !ask, want = text ? styleFor(text, x.turns, was) : null, music = want ? "\n\n" + SS().nudge(want) : "";
  if (!song && (ask || chg) && !heard && !(asksBack && !/["“]/.test(text))) {
    try {
      const a = await x.complete({ llm_file: x.llm, temperature: 0.8, max_tokens: 2600, think: "low", messages: [{ role: "system", content: "You are a songwriter. Every word is new and your own - never an existing song's lyrics." + SW().FORMAT_NOTE + (chg && was ? `\n\nTHE SONG NOW:\nTITLE: ${was.title}\nSTYLE: ${was.style}\nLENGTH: ${was.length || ""}\nLYRICS:\n${was.lyrics}\n\nGive the whole song again, changed only as asked.` : "") + music },
        { role: "user", content: (x.turns || []).slice(-6).map((u) => `${u.role === "user" ? "Tim" : "You"}: ${String(u.content || "").slice(0, 800)}`).concat([`Tim: ${text}`, r.text ? `You: ${r.text}` : ""]).filter(Boolean).join("\n") }] });
      if (a && a.ok) song = split(String(a.text || "").replace(/<think>[\s\S]*?<\/think>/gi, "")).song;
    } catch (e) { song = null; }
  }
  let kept = null, redone = false;
  if (song) {
    let s = chg && was ? merge(was, song, text) : song;
    // 3.540.0 (Tim: "i asked for gangster she made it country pop"): her STYLE line held against what he asked for; another music = written again in his, once
    if (want) {
      const S = SS(); if (want.like && !want.genres.length) want.line = await soundOf(x, want.like); const target = want.genres.length ? want : want.line ? Object.assign({}, want, { genres: S.genresIn(want.line).slice(0, 1) }) : want;
      if (!S.fits(s.style, target)) {
        const close = S.near(s.style, target); if (close) s.style = close;
        else {
          let t = null; try { const a = await x.complete({ llm_file: x.llm, temperature: 0.8, max_tokens: 2600, think: "low", messages: [{ role: "system", content: "You are a songwriter. Every word is new and your own - never an existing song's lyrics." + SW().FORMAT_NOTE + `\n\n${S.nudge(Object.assign({}, want, { line: want.line || target.line }))}` }, { role: "user", content: `Tim asked: ${text}\n\nThis came out in the wrong music (${s.style || "no style"}). Write it again in the music he asked for. Keep what it is about${chg ? " and its title" : ""}; the way it is told, the lines and the hook become that music's own.\n\nTITLE: ${s.title}\nLYRICS:\n${s.lyrics}` }] }); if (a && a.ok) t = split(String(a.text || "").replace(/<think>[\s\S]*?<\/think>/gi, "")).song; } catch (e) { t = null; }
          if (t && t.lyrics && sections(t.lyrics).length >= Math.min(2, sections(s.lyrics).length)) { s = Object.assign({}, s, { lyrics: t.lyrics, title: (chg && s.title) || t.title || s.title, style: S.fits(t.style, target) ? t.style : S.near(t.style, target) || want.line || target.line, length: t.length || s.length }); redone = true; }
          else if (want.line) s.style = want.line;
        }
      }
      s.style = S.dress(s.style, want);
    } else if (chg && was && was.style && !SOUND.test(text)) s.style = was.style;        // "add a verse" leaves the music as it is
 if (!s.title) s.title = (was && chg && was.title) || titleFrom(s.lyrics); kept = keep(core, x.who, s, x.project);
  }
  const make = !!(r.make || heard) && !!(kept || was) && !NO.test(text);
  let reply = redone ? `Here you go - ${want.genres.length ? want.genres.map((g) => g.name).join(" and ") : "in that style"}, like you asked.` : r.text; if (!reply) reply = kept ? (chg && was ? "Here - see how that sits." : `Here you go - "${kept.title}".`) : make ? "Alright, let's hear it." : "";
  return { reply, song: kept || (make ? was : null), fresh: !!kept, make, chg: !!chg };
}
/** a title from the line that comes back most (pure) */
function titleFrom(ly) { const n = new Map(); for (const l of String(ly || "").split("\n").map((q) => q.trim()).filter((q) => q && !HEAD.test(q))) n.set(l, (n.get(l) || 0) + 1); const t = [...n.entries()].sort((a, b) => b[1] - a[1])[0]; return t ? t[0].replace(/[,.!?;:]+$/, "").split(/\s+/).slice(0, 6).join(" ") : "Untitled"; }

/** makes Leslie Haines (or marks an existing character as the songwriter, its own persona kept); the pack refreshed each time */
function ensure(project, name0, o) {
  const C = Ch(), name = String(name0 || NAME).trim() || NAME, x = o || {}, isL = name === NAME, speaks = String(x.speaksAs || (isL ? SPEAKS : "")).trim(); let have = C.readProfile(name, project), made = false;
  if (have) { if (!have.songwriter) have = C.writeProfile(Object.assign(have, { songwriter: true }), project); }
  else { have = C.writeProfile(Object.assign(C.blank(name), { name, persona: isL ? PERSONA : PERSONA.replace(/^You are Leslie Haines - everyone calls you Leslie\. You're 39[^.]*\. /, `You are ${name}. `), backstory: isL ? BACKSTORY : "", songwriter: true, notes: "🎵 Tim's songwriter (3.532.0)", pronouns: isL ? "she" : "they" }), project); made = true; }
  if (speaks && (!have.bitgen || have.bitgen.speaksAs !== speaks)) have = C.writeProfile(Object.assign({}, have, { bitgen: Object.assign({}, have.bitgen || {}, { speaksAs: speaks }) }), project);
  try { const dir = M().mindDir(name, project), f = path.join(dir, "instructions.gen"); let cur = ""; try { cur = fs.readFileSync(f, "utf8"); } catch (e) { cur = ""; } if (!cur.trim()) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, STYLE + "\n", "utf8"); } } catch (e) { /* she still works */ }
  if (isL && x.voice !== false) try { const CV = require("./characterVoice"); if (CV.voiceOf(name, project).how === "none") CV.designVoice(name, VOICE, project); } catch (e) { /* no voice yet */ }
  let pack = null; try { pack = require("./assistantCal").installPack(name, project, PACK); } catch (e) { pack = { error: e.message }; }
  return { profile: C.readProfile(name, project), made, pack };
}
module.exports = { styleFor, open, pageBlock, onPage, NAME, SPEAKS, PACK, PERSONA, BACKSTORY, STYLE, VOICE, SPECIALTY, isSongwriter, find, mmss, block, split, sections, merge, wantsSong, wantsHeard, wantsChange, titleFrom, keep, current, settle, ensure };
