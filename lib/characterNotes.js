// bitGen Studio — lib/characterNotes.js (3.401.0): 🧠 THE THESIS PARTS OF A CHARACTER, EDITABLE in the character editor (static/charmind.js).
// Tim (16 Dec, verbatim): "only sam(the assistant will have access to my emails )etc., add all the bitgen thesis parts of the character to
// the character editor, assets,wardrobe,knowledge,history,fantasies,mistakes,goals". The thesis: "every file in a character's folder - their
// interests, their hopes, their map of the world, their routine, the corrections they've been given - is one more fact subtracted from the
// model's job" - so the files are what Tim edits, in the original bitGen's own format (characters/<id>/bitgen/, lib/characterMind.js reads
// them on every turn):
//   NOTES        the .info files ("thing | detail | YYYY-MM-DD" lines, # comments kept) + instructions.gen (free text), each with its tab:
//                🎒 assets · 👗 wardrobe · 💭 fantasies · ✏ mistakes (corrections: what it got wrong | what is right) · 🎯 goals (goals, hopes,
//                ambition) · 🧠 more (instructions, profile, about you, family, interests, places, behaviour, words, routine, events)
//   notes(name) / saveNote(name, file, {lines} | {text})
//   knowledge    knowledge/<name>.kind + the monthly .know sections: list, ＋ add, ✎ edit, ✕ remove (status "removed" - only "ok" is believed);
//                the 🌱 proposals waiting for Tim's ✓ (lib/characterLearn.js) are listed with it
//   history      the dated .hist days (newest first, keywords, turn counts), one day's turns, 🔍 search (keywords + words), 🗑 forget a
//                day (moved to history/forgotten/ - its index line goes, so it is never recalled; the file is kept for Tim)
// WHO SEES TIM'S MAIL: only an assistant (profile.assistant - Sam); notes() says so (mail: true / false) - lib/characterMind.js gives the
// mail block to an assistant only (test-mail385 / test-mind401).
// Pure (scripts/test-mind401.js): NOTES, parseInfo, infoText, cleanField.
"use strict";
const fs = require("fs");
const path = require("path");

const NOTES = [
  { file: "assets.info", tab: "assets", label: "Assets", about: "What they own - a car, a house, tools, a pet … (thing | detail)" },
  { file: "accommodation.info", tab: "home", label: "Accommodation", about: "Where they live - a house, a flat, a room … (what it is | where, how big, who with)" },
  // 3.419.0: 🧺 the inventory, counted - what they buy / are given is added, what they eat / use / spend taken off (lib/characterInventory.js)
  { file: "inventory.info", tab: "assets", label: "Inventory", about: "What they have, counted - food, drinks, cash, things that get used up (how many · where). Bought / given = added; eaten / used / spent = taken off" },
  { file: "wardrobe.info", tab: "wardrobe", label: "Wardrobe", about: "What they wear and like to wear, in words - they can talk about it (the clothing pictures for videos are below)" },
  // 3.469.0 (Tim: "… and action image8"): 🎬 what they do - sitting cross-legged, running, cooking - 📷 a picture of each (the pose); its LLM
  // names the one in its shot by its tag (PICS:) and that picture goes with it
  { file: "actions.info", tab: "actions", label: "Actions", about: "What they do and how they pose - sitting cross-legged, running, cooking … (action | detail); 📷 a picture of each - the one in a shot goes with it as the pose" },
  { file: "fantasies.info", tab: "fantasies", label: "Fantasies", about: "Daydreams and what-ifs - they know these are not real" },
  { file: "mistakes.info", tab: "mistakes", label: "Mistakes", about: "Corrections you gave them - what they got wrong | what is right. Read on every turn, so they stop repeating it" },
  { file: "goals.info", tab: "goals", label: "Goals", about: "What they are working towards (goal | by when / why)" },
  { file: "hopes.info", tab: "goals", label: "Hopes", about: "What they hope for" },
  { file: "ambition.info", tab: "goals", label: "Ambition", about: "The big one - who they want to become" },
  { file: "instructions.gen", tab: "more", label: "Instructions", raw: true, about: "How they speak and behave - read on every turn (free text)" },
  { file: "profile.info", tab: "more", label: "Profile notes", about: "Facts about themselves" },
  { file: "owner.info", tab: "more", label: "About you", about: "What they know about you" },
  { file: "family.info", tab: "more", label: "Family", about: "Their people (name | who they are)" },
  { file: "interests.info", tab: "more", label: "Interests", about: "What they like" },
  // 3.422.0: 🛋 the rooms of their home (a picture each - lib/characterPictures.js)
  { file: "rooms.info", tab: "home", label: "Rooms", about: "The rooms of their home - what each is like (room | what is in it, the light, the feel); 📷 a picture of each" },
  // 3.418.0: 🏠 Home & places - where they live, and the places around it with the distance and the time each way (lib/characterPlaces.js -
  // a trip with Tim times them: "let's go for a drive" … "there's a corner shop here")
  { file: "places.info", tab: "home", label: "Places", about: "The places around them - how far from home and how long walking, by bus, train, car or plane (~ = worked out from the distance; a trip with you times them)", places: true },
  { file: "behaviour.info", tab: "more", label: "Behaviour", about: "How they act" },
  { file: "vocab.info", tab: "more", label: "Words they use", about: "Their words and sayings" },
  { file: "tasks.info", tab: "more", label: "Routine", about: "Their day - tasks and when" },
  { file: "events.info", tab: "more", label: "Events", about: "What happened, when" },
];
const MAX_LINES = 400, MAX_RAW = 20000;
const M = () => require("./characterMind");
const C = () => require("./characters");
const rd = (p) => { try { return fs.readFileSync(p, "utf8"); } catch (e) { return ""; } };
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const cleanField = (t, n) => String(t == null ? "" : t).replace(/[\r\n\t|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n || 300);
const noteOf = (file) => NOTES.find((n) => n.file === file) || null;

/* ------------------------------ pure ------------------------------ */
/** an .info file -> {head: [# lines], lines: [{text, detail, date}]} ("thing | detail | date"; a line without bars = text alone) */
function parseInfo(t) {
  const head = [], lines = [];
  for (const l of String(t || "").split(/\r?\n/)) {
    if (!l.trim()) continue;
    if (/^\s*#/.test(l)) { if (!lines.length) head.push(l.trimEnd()); continue; }
    const c = l.split("|").map((x) => x.trim());
    const date = c.length > 1 && /^\d{4}-\d{2}-\d{2}$/.test(c[c.length - 1]) ? c.pop() : "";
    lines.push({ text: c[0] || "", detail: c.slice(1).join(" | "), date });
  }
  return { head, lines };
}
/** back to the file: the head comments, then "text | detail | date" (the original bitGen's shape) */
function infoText(head, lines) {
  return (head || []).concat((lines || []).map((l) => [l.text, l.detail, l.date].filter((x, i) => i === 0 || x).join(" | "))).join("\n") + "\n";
}

/* ------------------------------ the character ------------------------------ */
function who(name, project) {
  const p = C().readProfile(name, project); if (!p) throw bad("no character " + name, 404);
  return { p, dir: M().mindDir(p.name, project) };
}
function notes(name, project) {
  const { p, dir } = who(name, project);
  return { ok: true, name: p.name, speaks: M().speaker(p), assistant: !!p.assistant, mail: !!p.assistant,
    // 3.430.0: 🏷 wardrobe and asset lines carry their ids (lib/characterItems.js)
    notes: NOTES.map((n) => { const t = rd(path.join(dir, n.file)); return Object.assign({}, n, n.raw ? { text: t } : { lines: require("./characterItems").sync(dir, n.file, parseInfo(t).lines) }); }) };
}
/** one note saved: lines [{text, detail, date}] (an .info) or text (instructions.gen); a line without a date gets today's */
function saveNote(name, file, b, project, now) {
  const n = noteOf(String(file || "")); if (!n) throw bad("not one of the character's notes: " + file);
  const { dir } = who(name, project), fp = path.join(dir, n.file), d = now || new Date();
  fs.mkdirSync(dir, { recursive: true });
  if (n.raw) {
    const t = String((b && b.text) || "").replace(/\r\n/g, "\n").slice(0, MAX_RAW);
    fs.writeFileSync(fp, t.trim() ? t.replace(/\n*$/, "\n") : ""); return { ok: true, file: n.file, text: t };
  }
  const lines = (Array.isArray(b && b.lines) ? b.lines : []).slice(0, MAX_LINES).map((l) => ({ text: cleanField(l && l.text, 300), detail: cleanField(l && l.detail, 400), date: /^\d{4}-\d{2}-\d{2}$/.test(String(l && l.date || "")) ? l.date : ymd(d), id: String((l && l.id) || "").slice(0, 12) })).filter((l) => l.text);
  // 3.418.0: 🗺 places - the ways not given are worked out from the distance (or the distance from a timed way) - lib/characterPlaces.js
  if (n.places) { const PL = require("./characterPlaces"); for (const l of lines) if (l.detail) l.detail = PL.detailOf(PL.fill(PL.parseDetail(l.detail))); }
  const head = parseInfo(rd(fp)).head; if (!head.length) head.push(`# ${n.file.replace(/\.info$/, "")} - ${n.about}`);
  fs.writeFileSync(fp + ".part", infoText(head, lines)); fs.renameSync(fp + ".part", fp);
  return { ok: true, file: n.file, lines: require("./characterItems").sync(dir, n.file, lines) };   // 3.430.0: 🏷 their ids kept (wardrobe / assets)
}

/* ------------------------------ knowledge ------------------------------ */
function kindFile(dir, p) {
  const K = path.join(dir, "knowledge"); let files = []; try { files = fs.readdirSync(K); } catch (e) { files = []; }
  const base = (files.find((f) => f.endsWith(".kind")) || (M().speaker(p).toLowerCase().replace(/[^a-z0-9]+/g, "_") || "character") + ".kind").replace(/\.kind$/, "");
  return { K, base, files, kp: path.join(K, base + ".kind") };
}
function knowledge(name, project) {
  const { p, dir } = who(name, project), { K, files, kp } = kindFile(dir, p);
  const kind = M().parseKind(rd(kp)), know = {};
  for (const f of files.filter((x) => x.endsWith(".know"))) { const s = M().parseKnow(rd(path.join(K, f))); for (const id of Object.keys(s)) know[id] = Object.assign({ file: f }, s[id]); }
  const entries = kind.filter((e) => e.status !== "removed").map((e) => Object.assign({ id: e.id, status: e.status, topic: e.topic, keywords: e.keywords }, know[e.id] ? { title: know[e.id].title, text: know[e.id].text, date: know[e.id].date } : { title: "", text: "", date: "" }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  let pending = []; try { pending = require("./characterLearn").pending(p.name, project).items.map((i) => ({ id: i.id, file: i.file, text: i.text, topic: i.topic, source: i.source, from: i.from })); } catch (e) { pending = []; }
  return { ok: true, name: p.name, entries, pending };
}
/** {do: add | edit | remove, id?, topic, title, text} - Tim's own entries are believed at once (status ok) */
function knowEdit(name, b, project, now) {
  const x = b || {}, { p, dir } = who(name, project), { K, base, kp } = kindFile(dir, p), d = now || new Date(), L = require("./characterLearn");
  fs.mkdirSync(K, { recursive: true });
  const kindTxt = rd(kp) || `# ${base}.kind - what this character knows (id, status, topic, keywords); only "ok" is believed\n`;
  if (x.do === "add") {
    const text = cleanField(x.text, 900); if (text.length < 2) throw bad("what do they know? (a sentence or two)");
    const id = "T" + d.getTime().toString(36), it = { text, topic: cleanField(x.topic, 40) || "from Tim" };
    fs.writeFileSync(kp, kindTxt.replace(/\n*$/, "\n") + L.kindLine(id, it) + "\n");
    const sec = L.knowSection(id, it, d).replace(/^## ([^|]+)\| ([^|]*) \| [^\n]*/, `## $1| $2 | ${cleanField(x.title || text, 80)}`);
    fs.appendFileSync(path.join(K, `${base}_${ymd(d).slice(0, 7)}.know`), sec);
    return Object.assign({ added: id }, knowledge(name, project));
  }
  const id = String(x.id || ""); if (!/^[\w.-]{1,60}$/.test(id)) throw bad("which entry?");
  const lines = kindTxt.split(/\r?\n/), at = lines.findIndex((l) => l.split("\t")[0].trim() === id);
  if (at < 0) throw bad("no such entry", 404);
  if (x.do === "remove") { const c = lines[at].split("\t"); c[1] = "removed"; lines[at] = c.join("\t"); fs.writeFileSync(kp, lines.join("\n")); return Object.assign({ removed: id }, knowledge(name, project)); }
  if (x.do !== "edit") throw bad("do: add, edit or remove");
  const text = cleanField(x.text, 900); if (text.length < 2) throw bad("what do they know?");
  const topic = cleanField(x.topic, 40) || lines[at].split("\t")[2] || "learned";
  lines[at] = [id, "ok", topic, M().keywords(text + " " + topic).slice(0, 12).join(", ")].join("\t"); fs.writeFileSync(kp, lines.join("\n"));
  let files = []; try { files = fs.readdirSync(K).filter((f) => f.endsWith(".know")); } catch (e) { files = []; }
  const head = `## ${id} | ${topic} | ${cleanField(x.title || text, 80)}\n_${ymd(d)}_\n\n${text}\n\n---\n`;
  let done = false;
  for (const f of files) {
    const fp = path.join(K, f), t = rd(fp), re = new RegExp("(^|\\n)## " + id.replace(/[.]/g, "\\.") + "\\s*\\|[\\s\\S]*?(?=\\n## |$)");
    if (re.test(t)) { fs.writeFileSync(fp, t.replace(re, (m0, pre) => pre + head.replace(/\n$/, ""))); done = true; break; }
  }
  if (!done) fs.appendFileSync(path.join(K, `${base}_${ymd(d).slice(0, 7)}.know`), head);
  return Object.assign({ edited: id }, knowledge(name, project));
}

/* ------------------------------ history ------------------------------ */
function history(name, q, project) {
  const { dir } = who(name, project), days = M().historyDays(dir).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const want = String(q || "").trim().toLowerCase(), kw = new Set(M().keywords(want));
  const out = [], hits = [];
  for (const d of days) {
    const t = rd(d.file), turns = M().splitTurns(t);
    const match = !want || d.keywords.some((k) => kw.has(k)) || t.toLowerCase().includes(want);
    if (!match) continue;
    out.push({ date: d.date, keywords: d.keywords.slice(0, 14), turns: turns.length });
    if (want && hits.length < 40) for (const tn of turns) if (tn.text.toLowerCase().includes(want) || M().keywords(tn.text).some((k) => kw.has(k))) { hits.push({ date: d.date, time: tn.time, who: tn.who, text: tn.text.slice(0, 400) }); if (hits.length >= 40) break; }
  }
  return { ok: true, days: out.slice(0, 400), total: days.length, hits };
}
function historyDay(name, date, project) {
  const { dir } = who(name, project), d = M().historyDays(dir).find((x) => x.date === String(date || ""));
  if (!d) throw bad("no conversation that day", 404);
  return { ok: true, date: d.date, turns: M().splitTurns(rd(d.file)) };
}
/** 🗑 a day forgotten: its index line goes (never recalled again), the file moves to history/forgotten/ (kept for Tim) */
function forget(name, date, project) {
  const { dir } = who(name, project), d = M().historyDays(dir).find((x) => x.date === String(date || ""));
  if (!d) throw bad("no conversation that day", 404);
  const ip = path.join(path.dirname(d.file), "index"), lines = rd(ip).split(/\r?\n/);
  fs.writeFileSync(ip, lines.filter((l) => !(/^\s*(day|legacy)\s*\|/.test(l) && (l.split("|")[1] || "").trim() === d.date)).join("\n").replace(/\n*$/, "\n"));
  try { require("./historyStore").forgotten(dir, d.date); } catch (e) { /* an old-shape history has no levels above */ }   // 3.605.0: out of the month, the year and the meaning vectors too
  const fd = path.join(dir, "history", "forgotten"); fs.mkdirSync(fd, { recursive: true });
  try { fs.renameSync(d.file, path.join(fd, path.basename(d.file))); } catch (e) { /* the index line is gone - it is not recalled */ }
  return { ok: true, forgot: d.date };
}

module.exports = { NOTES, MAX_LINES, parseInfo, infoText, cleanField, notes, saveNote, knowledge, knowEdit, history, historyDay, forget };
