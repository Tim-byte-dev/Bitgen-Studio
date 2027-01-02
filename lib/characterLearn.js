// lib/characterLearn.js — 3.340.0: 🌱 A CHARACTER LEARNS - with Tim as the gate (claude/PROPOSAL-LIVING-CHARACTERS.md stage 3).
// Tim (verbatim): "the characters aren't for videos only , they are there so we can assign an llm to them so they can become real and
// learn and interact with each other and me according to the thesis". The thesis: facts live in files, not weights; what a character
// only HEARD is kept apart from what it KNOWS until its owner confirms it.
//
// HOW IT LEARNS: after a talk (every 8th exchange on its own, or 🌱 on the chat bar) the character's OWN LLM reads the conversation and
// PROPOSES what it learned - a fact about you, a new interest, a place, a person, a rule for how to behave - each as one short line
// for one of its notes (owner / family / interests / places / behaviour / vocab / goals / hopes / events .info) or for its knowledge.
// Nothing is believed yet: the proposals wait in bitgen/learning/proposed.json until Tim says ✓ (written into the file, in the
// original bitGen's format) or ✕ (kept as rejected, so it is not proposed again). Something the character was only TOLD by someone
// else is marked "heard" (who from) - Tim's ✓ is what turns it into knowledge.
//   learn(core, {name, turns? | lines?+room? (3.341.0 a room: [{who, text}] + the seated names), project, complete?}) -> {ok, items (the new pending ones), skipped} | {ok:false, need:"llm"}
//   pending(name, project) -> {items}           pendingAll(project) -> {name: n}           decide(name, id, ok, text?, project) -> {ok, item, wrote}
// Where an approved line goes:
//   a note:      bitgen/<file>.info gains "<text> | <topic> | <YYYY-MM-DD>" (the original's "thing | detail | date" lines)
//   knowledge:   bitgen/knowledge/<name>.kind gains "L<stamp><TAB>ok<TAB><topic><TAB><keywords>" and
//                bitgen/knowledge/<name>_<YYYY-MM>.know gains "## L<stamp> | <topic> | <title>\n_<date>_\n\n<text>\n\n---"
// Pure (scripts/test-learn340.js): TARGETS, parseProposals, similar, infoLine, kindLine, knowSection, proposePrompt.
"use strict";
const fs = require("fs");
const path = require("path");

const TARGETS = ["owner.info", "family.info", "interests.info", "places.info", "behaviour.info", "vocab.info", "goals.info", "hopes.info", "events.info", "knowledge"];
const MAX_NEW = 6, TALK_TURNS = 16, EVERY = 8;
const M = () => require("./characterMind");
const C = () => require("./characters");
const rd = (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return ""; } };
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const clean = (t, n) => String(t == null ? "" : t).replace(/[\r\n\t|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n || 240);

/* ------------------------------------------------------------------ pure */
/** the LLM's answer -> [{file, text, topic, source, from}] (the first JSON array in it; anything malformed dropped) */
function parseProposals(text, speakerName) {
  const s = String(text || ""), a = s.indexOf("["), b = s.lastIndexOf("]");
  if (a < 0 || b <= a) return [];
  let arr; try { arr = JSON.parse(s.slice(a, b + 1)); } catch { try { arr = JSON.parse(s.slice(a, b + 1).replace(/,\s*([\]}])/g, "$1")); } catch { return []; } }
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const x of arr) {
    if (!x || typeof x !== "object") continue;
    let file = String(x.file || x.where || "").trim().toLowerCase();
    if (file && !/\.info$/.test(file) && file !== "knowledge") file += ".info";
    if (file === "behavior.info") file = "behaviour.info";
    if (!TARGETS.includes(file)) file = "knowledge";
    const text = clean(x.text || x.fact || x.what, 240); if (text.length < 4) continue;
    const source = String(x.source || "").toLowerCase() === "heard" ? "heard" : "said";
    const from = clean(x.from || (source === "said" ? "you" : ""), 60);
    out.push({ file, text, topic: clean(x.topic || "", 40).toLowerCase(), source, from });
    if (out.length >= MAX_NEW) break;
  }
  return out;
}
/** is this line already known (or already proposed / rejected)? - most of its words in one existing line */
function similar(text, lines) {
  const kw = M().keywords(text); if (!kw.length) return true;
  for (const l of lines || []) { const k = new Set(M().keywords(l)); if (!k.size) continue; const hit = kw.filter((w) => k.has(w)).length; if (hit / kw.length >= 0.7) return true; }
  return false;
}
const infoLine = (it, d) => `${clean(it.text)} | ${clean(it.topic || (it.source === "heard" ? "heard from " + (it.from || "someone") : "learned"), 60)} | ${ymd(d)}`;
const kindLine = (id, it) => `${id}\tok\t${clean(it.topic || "learned", 40)}\t${M().keywords(it.text + " " + (it.topic || "")).slice(0, 12).join(", ")}`;
const knowSection = (id, it, d) => `## ${id} | ${clean(it.topic || "learned", 40)} | ${clean(it.text, 80)}\n_${ymd(d)}_\n\n${clean(it.text)}${it.source === "heard" ? ` (heard from ${clean(it.from || "someone", 60)})` : ""}\n\n---\n`;
/** the messages that ask the character's own LLM what it learned */
function proposePrompt(p, notes, convo, others) {
  const who = M().speaker(p);
  return [
    { role: "system", content: `You are ${p.name}. Read the conversation below and list what YOU learned in it that is worth keeping in your notes - `
      + "a fact about the person you talk with, a person or a place in their life, something they like, a new interest of yours, how they want you to behave, an event or date to remember. "
      + "Only NEW things that were actually said - nothing you already have in your notes, nothing you guess. "
      + "If someone told you something about a third person or the world that you cannot check, mark it \"source\":\"heard\" with who told you.\n"
      + "Answer with a JSON array only (at most 6 items, [] if nothing new), each item:\n"
      + '{"file":"owner.info | family.info | interests.info | places.info | behaviour.info | vocab.info | goals.info | hopes.info | events.info | knowledge",'
      + '"text":"one short sentence in the third person, e.g. Tim\'s daughter is called Ann","topic":"one or two words","source":"said | heard","from":"who said it"}\n'
      + "owner.info = about the person you talk with; behaviour.info = how they want you to act; knowledge = facts about the world."
      + (others && others.length ? `\nThis was a ROOM with ${others.join(", ")} and Tim: anything ${others.join(" or ")} told you is "source":"heard" with "from" = who said it (you cannot check it); what Tim said is "said".` : "") },
    { role: "user", content: (notes ? `YOUR NOTES NOW (do not repeat these):\n${notes}\n\n` : "") + `THE CONVERSATION (you are ${who}):\n${convo}\n\nThe JSON array:` },
  ];
}

/* ------------------------------------------------------------------ the folder */
const learnDir = (dir) => path.join(dir, "learning");
function load(dir) { try { const j = JSON.parse(rd(path.join(learnDir(dir), "proposed.json"))); return Array.isArray(j.items) ? j : { items: [] }; } catch { return { items: [] }; } }
function save(dir, j) { fs.mkdirSync(learnDir(dir), { recursive: true }); const p = path.join(learnDir(dir), "proposed.json"); fs.writeFileSync(p + ".tmp", JSON.stringify(j, null, 1)); fs.renameSync(p + ".tmp", p); }
function profileOf(name, project) { const p = C().readProfile(name, project); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 }); return p; }
/** everything it already has: its .info lines + its knowledge texts */
function knownLines(dir) {
  const files = M().readFiles(dir), out = [];
  for (const f of Object.keys(files)) if (/\.info$/.test(f)) for (const l of files[f].split(/\r?\n/)) if (l.trim() && !l.startsWith("#")) out.push(l);
  const K = M().knowledgeOf(dir, ""); for (const id of Object.keys(K.know)) out.push(K.know[id].text);
  return out;
}
/** today's conversation from its history (when the page sends no turns) */
function todayTurns(dir, d) {
  const t = M().splitTurns(rd(require("./historyStore").dayFile(dir, ymd(d))) || rd(path.join(dir, "history", ymd(d) + ".hist")));   // 3.431.0: years / months / days
  return t.slice(-TALK_TURNS).map((x) => ({ role: x.who === "You" ? "user" : "assistant", content: x.text }));
}

async function learn(core, o) {
  const x = o || {}, p = profileOf(x.name, x.project), d = x.now || new Date();
  const llm = String(p.llm_file || "");
  if (!llm) return { ok: false, need: "llm", error: `${p.name} has no LLM of its own yet - pick one for ${p.name} (🧠 beside the name)` };
  const dir = M().mindDir(p.name, x.project), who = M().speaker(p);
  // 3.341.0 (👥 a room): the room's lines [{who, text}] - what another character said is hearsay for this one
  const others = (Array.isArray(x.room) ? x.room : []).map(String).filter((n) => n && n !== p.name);
  if (Array.isArray(x.lines) && x.lines.length) {
    const L = x.lines.filter((l) => l && String(l.text || "").trim()).slice(-24);
    if (!L.length) return { ok: true, items: [], skipped: 0, note: "nothing was said" };
    x.convo = L.map((l) => `${l.who === "You" ? "Tim" : l.who === p.name ? who : l.who}: ${String(l.text).slice(0, 1000)}`).join("\n");
  }
  const turns = x.convo ? [{ role: "user", content: "-" }] : (Array.isArray(x.turns) && x.turns.length ? x.turns : todayTurns(dir, d)).filter((t) => t && (t.role === "user" || t.role === "assistant")).slice(-TALK_TURNS);
  if (!turns.length) return { ok: true, items: [], skipped: 0, note: `nothing to learn from yet - talk with ${p.name} first` };
  const convo = x.convo || turns.map((t) => `${t.role === "user" ? "You" : who}: ${String(t.content || "").slice(0, 1200)}`).join("\n");
  const known = knownLines(dir), J = load(dir);
  const notes = known.slice(-60).join("\n").slice(0, 3000);
  const complete = x.complete || ((opts) => require("./llmChat").complete(core, opts));
  const r = await complete({ messages: proposePrompt(p, notes, convo, others), temperature: 0.2, max_tokens: 700, llm_file: llm, personal: !!p.assistant });
  if (!r || !r.ok) return { ok: false, error: (r && r.error) || "the LLM did not answer", llm };
  const seen = known.concat(J.items.map((i) => i.text));
  const fresh = []; let skipped = 0;
  const firsts = others.map((n) => n.split(/\s+/)[0].toLowerCase());
  for (const it of parseProposals(r.text, who)) {
    const f0 = String(it.from || "").split(/\s+/)[0].toLowerCase();
    if (f0 && firsts.includes(f0)) { it.source = "heard"; it.from = others[firsts.indexOf(f0)]; }   // a room: another character's word = hearsay
    if (similar(it.text, seen.concat(fresh.map((f) => f.text)))) { skipped++; continue; }
    fresh.push(Object.assign({ id: "p" + d.getTime().toString(36) + fresh.length, at: d.toISOString(), status: "pending" }, it));
  }
  if (fresh.length) { J.items = J.items.concat(fresh).slice(-300); save(dir, J); }
  return { ok: true, name: p.name, items: fresh, skipped, pending: J.items.filter((i) => i.status === "pending").length };
}
function pending(name, project) {
  const p = profileOf(name, project), J = load(M().mindDir(p.name, project));
  return { name: p.name, items: J.items.filter((i) => i.status === "pending") };
}
/** every character's pending count (the 🌱 badges on the cards) -> {name: n} (only those with some) */
function pendingAll(project) {
  const out = {};
  let L = []; try { L = C().list(project) || []; } catch { L = []; }
  for (const p of L) { try { const n = load(M().mindDir(p.name, project)).items.filter((i) => i.status === "pending").length; if (n) out[p.name] = n; } catch { /* none */ } }
  return out;
}
/** ✓ = written into its notes / knowledge (Tim may correct the text first); ✕ = rejected (kept, so it is not proposed again) */
function decide(name, id, ok, text, project, when) {
  const p = profileOf(name, project), dir = M().mindDir(p.name, project), J = load(dir), d = when || new Date();
  const it = J.items.find((i) => i.id === id);
  if (!it) throw Object.assign(new Error("no such proposal"), { status: 404 });
  if (it.status !== "pending") return { ok: true, item: it, wrote: "" };
  if (text != null && clean(text).length >= 2) it.text = clean(text);
  it.status = ok ? "approved" : "rejected"; it.decidedAt = d.toISOString();
  let wrote = "";
  if (ok) {
    fs.mkdirSync(dir, { recursive: true });
    if (it.file === "knowledge") {
      const K = path.join(dir, "knowledge"); fs.mkdirSync(K, { recursive: true });
      let files = []; try { files = fs.readdirSync(K); } catch { files = []; }
      const base = (files.find((f) => f.endsWith(".kind")) || (M().speaker(p).toLowerCase().replace(/[^a-z0-9]+/g, "_") || "character") + ".kind").replace(/\.kind$/, "");
      const kid = "L" + d.getTime().toString(36);
      const kp = path.join(K, base + ".kind"), kt = rd(kp);
      fs.writeFileSync(kp, (kt ? kt.replace(/\n*$/, "\n") : "# " + base + ".kind - what this character knows (id, status, topic, keywords); only \"ok\" is believed\n") + kindLine(kid, it) + "\n");
      const np = path.join(K, `${base}_${ymd(d).slice(0, 7)}.know`);
      fs.appendFileSync(np, knowSection(kid, it, d)); wrote = "knowledge/" + base + ".kind + " + path.basename(np); it.kid = kid;
    } else {
      const fp = path.join(dir, it.file), t = rd(fp);
      fs.writeFileSync(fp, (t ? t.replace(/\n*$/, "\n") : `# ${it.file.replace(/\.info$/, "")}\n`) + infoLine(it, d) + "\n"); wrote = it.file;
    }
  }
  save(dir, J);
  return { ok: true, item: it, wrote };
}

module.exports = { TARGETS, MAX_NEW, EVERY, parseProposals, similar, infoLine, kindLine, knowSection, proposePrompt, learn, pending, pendingAll, decide, knownLines, todayTurns };
