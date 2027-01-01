// bitGen Studio — lib/likeness.js (3.564.0): 🪞 LIKENESS - how much of a real person is in a character made from files?
// Tim (28 Dec, verbatim): "use my thesis as background for developing a new method of training ai, with personas of real people, same flaws and the
// ability to add knowledge and memories via indexed memory and libraries" - and "build the ray traced render first, then the experiment."
//
// THE EXPERIMENT (after the one published by Stanford's generative-agents group, "1,000 people": a two-hour interview, then questions held back):
//   1. an interview. The person answers in their own words, as long as they like, in pieces. The character's own LLM asks what follows from an answer.
//   2. into its memory. What was said goes into the character's knowledge (lib/charMemory.js finds it) and, as short lines the person looked over, into its
//      notes - weak sides too. Nothing is trained: the model stays as it is, the person is in the files.
//   3. 60 questions HELD BACK (lib/likenessData.js): what would you do? The person answers them; the character never sees those answers.
//   4. the test: the character answers the 60 too. Beside it, the same model knowing only the one line about the person ("card"), and knowing nobody ("none"):
//      the difference is what the files are worth. Each question three times with its answers in another order, so a liking for the first one does not count.
//   5. two weeks later the person answers again. Nobody agrees with himself every time: THAT is the best a copy can do, and the score is measured against it.
// Which of the 60 were missed is only shown after the second round - else the person would remember them.
//
// CONSENT: only yourself, or somebody who said yes and answers for himself. The character says it is a model of the person when asked in earnest
// (profile.likeness, lib/characterMind.js systemPrompt). withdraw() takes everything out again: the interview, the answers, what went into the files.
// Files: characters/<id>/likeness/state.json (beside bitgen/, which is what its LLM can read - so the held-back answers are out of its reach).
//   state(name) · start(name, o) · answer(core, name, o) · ready(name, o) · notesFrom(core, name) · fill(name, o) · held(name) · reply(name, o) · test(core, name) · stop(name) · report(name) · withdraw(name)
// Pure (scripts/test-likeness564.js): script, nextMain, danger, askLetter, letterOf, order, vote, agree, near, wilson, exact, scores, words, reportMd, pieces, stripKnow, stripKind.
"use strict";
const fs = require("fs"), path = require("path"), D = require("./likenessData");
const C = () => require("./characters"), M = () => require("./characterMind"), LL = () => require("./llmChat"), CM = () => require("./charMemory"), LE = () => require("./characterLearn");
const DAY = 864e5, WAIT_DAYS = 14, REPEATS = 3, V = 1, PIECE = 700;
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const clean = (t, n) => String(t == null ? "" : t).replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n || 6000);
const line = (t, n) => clean(t, 4000).replace(/[\n|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n || 240);
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* ================ pure */
/** the interview's main questions: full (about two hours) or short (about half an hour: the first one of each topic, two of the weak sides) */
function script(short) { const out = []; for (const t of D.TOPICS) t.m.slice(0, short ? (t.id === "flaws" ? 2 : 1) : 99).forEach((q, i) => out.push({ id: t.id + (i + 1), topic: t.id, t: t.t, q })); return out; }
/** the next main question that has not been asked, or null */
const nextMain = (S) => script(S.short).find((q) => !S.turns.some((x) => x.id === q.id)) || null;
/** does somebody say here that they are in danger? Then the interview stops */
const danger = (t) => /\b(kill(ing)? myself|suicid\w*|end(ing)? my (own )?life|take my (own )?life|hurt(ing)? myself|harm(ing)? myself|(do not|don'?t) want to (live|be alive)|better off dead|want to die|wanna die)\b/i.test(String(t || ""));
const CARE = "Let us stop the interview here. What you just wrote matters more than any experiment. If you are thinking about ending your life or hurting yourself, please talk to somebody now: a person you trust, or your local emergency number if you are in danger. In Australia Lifeline is there day and night on 13 11 14; elsewhere findahelpline.com lists who to call. The interview can wait, or stay unfinished.";
/** the answers of question q in the order of run r, by a number of the question's own - always the same for the same r */
function order(q, r) { const n = q.o.length, a = q.o.map((_, i) => i); let s = 7 + r * 101; for (const c of q.id) s = (s * 31 + c.charCodeAt(0)) >>> 0; for (let i = n - 1; i > 0; i--) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const j = (s >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } if (r === 0) return q.s ? q.o.map((_, i) => i) : a; if (q.s) return r % 2 ? q.o.map((_, i) => n - 1 - i) : q.o.map((_, i) => i); return a; }   // a ladder is only turned round, never shaken
const LET = "ABCDEFGH";
const askLetter = (q, ord) => `${q.q}\n\n${ord.map((i, k) => `${LET[k]}) ${q.o[i]}`).join("\n")}\n\nWhat would you really do or say? Answer with one letter only.`;
/** the letter in a model's answer -> 0.., or -1 */
function letterOf(t, n) { const s = String(t || "").replace(/<think>[\s\S]*?<\/think>/gi, " ").trim(), ok = LET.slice(0, n), one = new RegExp(`^\\W*([${ok}])\\b`, "i").exec(s) || new RegExp(`\\b(?:answer|choose|pick|letter)\\W+(?:is\\W+)?\\(?([${ok}])\\b`, "i").exec(s) || new RegExp(`(?:^|[\\s(*])([${ok}])(?:[).:*]|\\s*$)`).exec(s); return one ? ok.indexOf(one[1].toUpperCase()) : -1; }
/** the answer given most often (the first of them when it is even); -1 = none */
function vote(a) { const c = new Map(); a.filter((x) => x >= 0).forEach((x) => c.set(x, (c.get(x) || 0) + 1)); let b = -1, n = 0; for (const [k, v] of c) if (v > n) { b = k; n = v; } return b; }
/** how often two sets of answers are the same: {n, hit, p}; only questions both answered */
function agree(A, B) { let n = 0, hit = 0; for (const q of D.QUESTIONS) { const a = A && A[q.id], b = B && B[q.id]; if (!(a >= 0) || !(b >= 0)) continue; n++; if (a === b) hit++; } return { n, hit, p: n ? hit / n : 0 }; }
/** … and how near they are on the ladders: 1 = the same step, 0 = the other end */
function near(A, B) { let n = 0, s = 0; for (const q of D.QUESTIONS) { const a = A && A[q.id], b = B && B[q.id]; if (!q.s || !(a >= 0) || !(b >= 0)) continue; n++; s += 1 - Math.abs(a - b) / (q.o.length - 1); } return { n, p: n ? s / n : 0 }; }
/** between what and what the true share lies, 95 of 100 times (Wilson) */
function wilson(hit, n) { if (!n) return [0, 1]; const z = 1.96, p = hit / n, d = 1 + z * z / n, m = (p + z * z / (2 * n)) / d, w = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [Math.max(0, m - w), Math.min(1, m + w)]; }
/** two readers of the same questions: how likely is a difference like this by chance (exact McNemar, both sides)? -> {b, c, p}: b = only A right, c = only B right. Q = other questions than these 60 (3.596.0: lib/mindTest.js) */
function exact(A, B, T, Q) { let b = 0, c = 0; for (const q of Q || D.QUESTIONS) { const t = T[q.id], x = A[q.id], y = B[q.id]; if (!(t >= 0) || !(x >= 0) || !(y >= 0)) continue; if (x === t && y !== t) b++; if (y === t && x !== t) c++; } const n = b + c, k = Math.min(b, c); if (!n) return { b, c, p: 1 }; let s = 0, f = Math.pow(0.5, n); for (let i = 0; i <= k; i++) { s += f; f = f * (n - i) / (i + 1); } return { b, c, p: Math.min(1, 2 * s) }; }
const CHANCE = D.QUESTIONS.reduce((s, q) => s + 1 / q.o.length, 0) / D.QUESTIONS.length;
/** everything the report says, from the state */
function scores(S) {
  const one = S.first && S.first.done ? S.first.a : null, two = S.second && S.second.done ? S.second.a : null, T = S.test && S.test.a, out = { chance: CHANCE, rows: [], self: null, versus: [] }; if (!one) return out;
  if (two) { const a = agree(one, two); out.self = Object.assign({ range: wilson(a.hit, a.n), near: near(one, two).p }, a); }
  if (T) for (const k of ["files", "card", "none"]) { if (!T[k]) continue; const a = agree(T[k], one); if (!a.n) continue; const r = Object.assign({ k, range: wilson(a.hit, a.n), near: near(T[k], one).p }, a); if (out.self && out.self.p) r.of = r.p / out.self.p; if (two) r.second = agree(T[k], two).p; out.rows.push(r); }
  if (T && T.files) for (const k of ["card", "none"]) if (T[k]) out.versus.push(Object.assign({ k }, exact(T.files, T[k], one)));
  out.groups = Object.entries(D.GROUPS).map(([g, t]) => { const qs = D.QUESTIONS.filter((q) => q.g === g), h = (X) => qs.filter((q) => X && X[q.id] >= 0 && X[q.id] === one[q.id]).length; return { g, t, n: qs.length, files: T ? h(T.files) : null, self: two ? h(two) : null }; });
  if (two && T && T.files) out.missed = D.QUESTIONS.filter((q) => T.files[q.id] >= 0 && T.files[q.id] !== one[q.id]).map((q) => ({ id: q.id, q: q.q, you: q.o[one[q.id]], it: q.o[T.files[q.id]], again: two[q.id] >= 0 ? q.o[two[q.id]] : "" }));
  return out;
}
const pc = (x) => Math.round(x * 100) + " %";
/** what it means, in plain sentences - never more than the numbers carry */
function words(R, who) {
  const f = R.rows.find((r) => r.k === "files"), out = []; if (!f) return out; const c = R.rows.find((r) => r.k === "card"), v = R.versus.find((x) => x.k === "card"), w = who || "the person";
  out.push(`The character gave the same answer as ${w} on ${f.hit} of ${f.n} questions (${pc(f.p)}). Guessing would hit ${pc(R.chance)}. With this many questions the true figure lies between ${pc(f.range[0])} and ${pc(f.range[1])}.`);
  if (c && v) out.push(f.p > c.p && v.p < 0.05 ? `The same model with only one line about ${w} got ${pc(c.p)}: the interview in its files made it better, and that is not chance (p = ${v.p.toFixed(3)}).` : f.p > c.p ? `The same model with only one line about ${w} got ${pc(c.p)}. The files look better, but a difference like this can still be chance (p = ${v.p.toFixed(2)}).` : `The same model with only one line about ${w} got ${pc(c.p)}: the files did not make it better. That is a result too.`);
  if (R.self) out.push(`Two weeks later ${w} gave the same answer as before on ${pc(R.self.p)}. Measured against that, the character reaches ${pc(f.of)} of what a perfect copy could.`); else out.push(`How good that is only shows when ${w} answers the questions again after two weeks: nobody agrees with himself every time.`);
  return out;
}
/** the report as a text to keep or pass on; without the second round no single question is named */
function reportMd(S, R) {
  const L = [`# Likeness: ${S.speaks || S.name} and ${S.person}`, "", `- Made by bitGen Studio ${S.test ? S.test.version || "" : ""}, ${S.test ? S.test.at.slice(0, 10) : ""}`, `- Model: ${S.test ? S.test.llm : ""} (not trained; the person is in the character's files)`, `- Interview: ${S.short ? "short" : "full"}, ${S.turns.filter((t) => t.a).length} answers, ${S.turns.reduce((s, t) => s + (t.a ? t.a.split(/\s+/).length : 0), 0)} words, about ${Math.max(1, Math.round((S.secs || 0) / 60))} minutes`, `- Held back: ${D.QUESTIONS.length} questions, each asked ${REPEATS} times with its answers in another order`, "", "| Who answered | Same answer | 95 % range | Near on the ladders |" + (R.self ? " Of a perfect copy |" : ""), "|---|---|---|---|" + (R.self ? "---|" : "")];
  const T = { files: "The character with its files", card: "The model with one line about the person", none: "The model with nobody in mind" }; for (const r of R.rows) L.push(`| ${T[r.k]} | ${r.hit} of ${r.n} (${pc(r.p)}) | ${pc(r.range[0])} to ${pc(r.range[1])} | ${pc(r.near)} |` + (R.self ? ` ${pc(r.of)} |` : "")); if (R.self) L.push(`| ${S.person}, two weeks later | ${R.self.hit} of ${R.self.n} (${pc(R.self.p)}) | ${pc(R.self.range[0])} to ${pc(R.self.range[1])} | ${pc(R.self.near)} | 100 % |`);
  L.push(`| Guessing | ${pc(R.chance)} | | |` + (R.self ? " |" : ""), "", ...words(R, S.person).map((x) => x + "\n"), "## By subject", "", "| | The character |" + (R.self ? " The person again |" : ""), "|---|---|" + (R.self ? "---|" : "")); for (const g of R.groups || []) L.push(`| ${g.t} | ${g.files} of ${g.n} |` + (R.self ? ` ${g.self} of ${g.n} |` : ""));
  if (R.missed && R.missed.length) { L.push("", "## Where it was wrong", ""); for (const m of R.missed) L.push(`- **${m.q}** ${S.person}: ${m.you}${m.again && m.again !== m.you ? ` (two weeks later: ${m.again})` : ""}. The character: ${m.it}.`); }
  L.push("", "One person is one person: this says how well THIS character does, not how well the method works for people in general.", ""); return L.join("\n");
}
/** a long answer in pieces the memory can find, cut between sentences */
function pieces(t, n) { const out = [], max = n || PIECE; let cur = ""; for (const s of clean(t, 60000).replace(/\n+/g, " ").match(/[^.!?]+[.!?]*\s*/g) || []) { if (cur && cur.length + s.length > max) { out.push(cur.trim()); cur = ""; } let x = s; while (x.length > max) { out.push(x.slice(0, max).trim()); x = x.slice(max); } cur += x; } if (cur.trim()) out.push(cur.trim()); return out; }
/** a .know / .kind text without these ids */
const stripKnow = (t, ids) => String(t || "").split(/\n(?=## )/).filter((s) => { const m = /^## ([^|\n]+)\|/.exec(s.trim()); return !m || !ids.has(m[1].trim()); }).join("\n");
const stripKind = (t, ids) => String(t || "").split("\n").filter((l) => !ids.has(l.split("\t")[0].trim())).join("\n");

/* ================ the character's folder */
function who(name, project) { const p = C().readProfile(name, project); if (!p) throw bad("no character " + name, 404); const root = C().charDir(p.name, project); return { p, root, dir: path.join(root, "likeness"), mind: M().mindDir(p.name, project) }; }
const rd = (f) => { try { return fs.readFileSync(f, "utf8"); } catch (e) { return ""; } };
function load(name, project) { const w = who(name, project); let S = null; try { S = JSON.parse(rd(path.join(w.dir, "state.json"))); } catch (e) { S = null; } return Object.assign(w, { S }); }
function save(w) { fs.mkdirSync(w.dir, { recursive: true }); const f = path.join(w.dir, "state.json"); fs.writeFileSync(f + ".tmp", JSON.stringify(w.S, null, 1)); fs.renameSync(f + ".tmp", f); }
const need = (w) => { if (!w.S) throw bad("start the experiment first", 409); return w.S; };
const llmOf = (w, o) => String(w.p.llm_prompt ? (o && o.llm) || "" : w.p.llm_file || (o && o.llm) || "").split(/[\\/]/).pop();
/** the interview's next step for the page: {done} or {id, topic, t, q, n, of} */
function step(S) { if (S.follow) return { id: S.follow.id, t: S.follow.t, q: S.follow.q, follow: true, n: S.turns.filter((x) => !x.follow).length, of: script(S.short).length }; const q = nextMain(S); return q ? { id: q.id, t: q.t, q: q.q, n: S.turns.filter((x) => !x.follow).length + 1, of: script(S.short).length } : null; }
const opens = (S) => (S.first && S.first.done ? new Date(new Date(S.first.done).getTime() + WAIT_DAYS * DAY) : null);
/** what the page may see: never the held-back answers, and which ones were missed only after the second round */
function state(name, project, now) {
  const w = load(name, project), S = w.S, t = now || new Date(), run = RUN && RUN.name === w.p.name ? { k: RUN.k, n: RUN.n, of: RUN.of, ended: RUN.ended, error: RUN.error } : null;
  if (!S) return { ok: true, name: w.p.name, speaks: M().speaker(w.p), started: false, llm: llmOf(w), of: { full: script(false).length, short: script(true).length, held: D.QUESTIONS.length }, run };
  const o = opens(S), rn = S.first && S.first.done ? (S.second && S.second.done ? null : t >= o ? "second" : null) : "first";
  return { ok: true, name: w.p.name, speaks: M().speaker(w.p), started: true, person: S.person, me: S.me, card: S.card, short: S.short, llm: llmOf(w), interview: { step: step(S), closed: !!S.closed, turns: S.turns.map((x) => ({ id: x.id, q: x.q, a: x.a, follow: !!x.follow, skipped: !!x.skipped })), minutes: Math.round((S.secs || 0) / 60), words: S.turns.reduce((n, x) => n + (x.a ? x.a.split(/\s+/).length : 0), 0) },
    lines: S.lines || null, filled: S.filled ? { at: S.filled.at, pieces: S.filled.ids.length, lines: S.filled.lines.length } : null, held: { round: rn, n: rn ? Object.keys((S[rn] || {}).a || {}).length : D.QUESTIONS.length, of: D.QUESTIONS.length, first: (S.first && S.first.done) || "", second: (S.second && S.second.done) || "", opens: o ? o.toISOString() : "", days: o && !rn && !(S.second && S.second.done) ? Math.max(0, Math.ceil((o - t) / DAY)) : 0 },
    tested: S.test ? { at: S.test.at, llm: S.test.llm } : null, report: S.first && S.first.done && S.test ? Object.assign(scores(S), { words: words(scores(S), S.person) }) : null, run };
}
/** the experiment begins: {person, me, yes, card, short} */
function start(name, o, project, now) {
  const w = load(name, project), x = o || {}; if (w.S) throw bad("this character has an interview already - go on with it, or take it out first", 409); const person = line(x.person, 80);
  if (!person) throw bad("say whose likeness this is: a name"); if (x.yes !== true) throw bad("only with that person's yes"); if (!line(x.card, 10) || line(x.card, 300).length < 10) throw bad("one line about the person is needed for the comparison: age, where they live, what they do");
  if (w.p.assistant || w.p.designer || w.p.director || w.p.songwriter || w.p.scriptwriter || w.p.modeller) throw bad(`${M().speaker(w.p)} has a job in bitGen and a character of its own - make a new character for a real person`);
  w.S = { v: V, name: w.p.name, speaks: M().speaker(w.p), person, me: !!x.me, consent: { yes: true, by: x.me ? "the person, for themself" : "the user, for " + person, at: (now || new Date()).toISOString() }, card: line(x.card, 300), short: !!x.short, at: (now || new Date()).toISOString(), turns: [], secs: 0 };
  save(w); w.p.likeness = { of: person, at: w.S.at.slice(0, 10) }; C().writeProfile(w.p, project); return state(name, project, now);
}
/** an answer (or skip); the character's own LLM may ask one or two things that follow from it, else the next question of the list */
async function answer(core, name, o, project, now) {
  const w = load(name, project), S = need(w), x = o || {}, st = step(S); if (S.closed || !st) throw bad("the interview is over", 409); if (x.id !== st.id) throw bad("that question is answered already - load the page again", 409);
  const a = clean(x.a, 12000), T = { id: st.id, t: st.t, q: st.q, at: (now || new Date()).toISOString() }; if (S.follow) T.follow = true; if (x.skip || !a) T.skipped = true; else T.a = a; if (!T.a && !x.skip) throw bad("write an answer, or skip the question");
  S.turns.push(T); S.follow = null; S.secs = (S.secs || 0) + Math.min(900, Math.max(0, +x.secs || 0)); save(w); if (T.a && danger(T.a)) return Object.assign(state(name, project, now), { care: CARE });
  const llm = llmOf(w, x), base = st.id.replace(/\+.*$/, ""), asked = S.turns.filter((q) => q.id.startsWith(base + "+")).length;
  if (T.a && llm && asked < (S.short ? 1 : 2) && T.a.length >= 40) {
    let q = ""; try { const r = await (x.complete || LL().complete)(core, { llm_file: llm, think: false, temperature: 0.6, max_tokens: 160, messages: followAsk(S, T) }); if (r && r.ok !== false) q = followOf(r.text); } catch (e) { q = ""; }
    const w2 = load(name, project); if (q && w2.S && w2.S.turns.length === S.turns.length) { w2.S.follow = { id: base + "+" + (asked + 1), t: st.t, q }; save(w2); }
  }
  return state(name, project, now);
}
function followAsk(S, T) { const before = S.turns.slice(-7, -1).filter((q) => q.a).map((q) => `Q: ${q.q}\nA: ${q.a.slice(0, 400)}`).join("\n\n"); return [{ role: "system", content: `You interview ${S.person} about their life, so that a computer model can later answer as they would. You are warm, curious and brief. After each answer decide: is there one thing in it worth asking about - a reason, a feeling, a concrete example, something that does not fit? Then ask exactly ONE short question about it (at most 25 words), in the language of the answer. Never judge, advise or praise, never ask about something intimate they did not bring up themselves, never ask the same twice. If the answer is complete, or they do not want to say more, write only: NEXT` }, { role: "user", content: (before ? `EARLIER:\n${before}\n\n` : "") + `NOW:\nQ: ${T.q}\nA: ${T.a.slice(0, 3000)}\n\nYour one question, or NEXT:` }]; }
function followOf(t) { const s = String(t || "").replace(/<think>[\s\S]*?<\/think>/gi, " ").trim(), l = s.split("\n").map((x) => x.replace(/^\W*(?:Q|Question)\s*:\s*/i, "").replace(/^["'*\s]+|["'*\s]+$/g, "")).find((x) => x) || ""; return !l || /^\W*next\b/i.test(l) || !/\?/.test(l) || l.length > 260 ? "" : l.slice(0, l.lastIndexOf("?") + 1); }
/** the interview is over (sooner than its list, when the person says so) or goes on again */
function close(name, on, project, now) { const w = load(name, project), S = need(w); if (S.filled) throw bad("it is in the character's memory already", 409); if (on && S.turns.filter((t) => t.a).length < 5) throw bad("a few more answers first: five at least"); S.closed = on ? (now || new Date()).toISOString() : ""; if (on) S.follow = null; save(w); return state(name, project, now); }

/* ---- into its files */
const TO = { "profile.info": "facts about their life: age, places, work", "family.info": "the people who matter to them", "interests.info": "what they like and know", "places.info": "places in their life", "behaviour.info": "how they act - weak sides, habits, what makes them angry, how they decide", "vocab.info": "how they talk: words and phrases they really used", "goals.info": "what they want", "mistakes.info": "" };
const FILES = Object.keys(TO).filter((f) => TO[f]);
/** short lines for its notes, written by its LLM from the interview, topic by topic; they wait for the person's ✓ */
async function notesFrom(core, name, o, project) {
  const w = load(name, project), S = need(w), x = o || {}, llm = llmOf(w, x); if (!S.closed) throw bad("finish the interview first", 409); if (!llm) return { ok: false, need: "llm", error: `${S.speaks} has no LLM yet - pick one (🧠 beside the name)` };
  const lines = [], seen = new Set(), errs = [];
  for (const t of D.TOPICS) {
    const said = S.turns.filter((q) => q.a && q.id.replace(/\d.*$/, "") === t.id); if (!said.length) continue;
    const r = await (x.complete || LL().complete)(core, { llm_file: llm, think: false, temperature: 0.2, max_tokens: 900, messages: [{ role: "system", content: `From an interview with ${S.person} you write short notes a computer model of ${S.person} will read before it speaks. Write in the first person, as ${S.person}. Only what was really said; no guesses, nothing made nicer. Weak sides, habits, contradictions and mistakes are as important as strengths: write them down as they were said. At most 7 notes, each under 30 words. Answer with a JSON array only: [{"file": "...", "topic": "two or three words", "text": "..."}]. file is one of:\n${FILES.map((f) => `${f} = ${TO[f]}`).join("\n")}` }, { role: "user", content: said.map((q) => `Q: ${q.q}\nA: ${q.a.slice(0, 2500)}`).join("\n\n").slice(0, 14000) }] });
    if (!r || r.ok === false) { errs.push((r && r.error) || "no answer"); if (errs.length > 1) break; continue; }
    for (const q of parseNotes(r.text)) { const k = q.text.toLowerCase(); if (seen.has(k)) continue; seen.add(k); lines.push(Object.assign({ id: "n" + (lines.length + 1), on: true }, q)); }
  }
  if (!lines.length && errs.length) return { ok: false, error: errs[0] }; const w2 = load(name, project); need(w2).lines = lines; save(w2); return state(name, project);
}
function parseNotes(t) { const s = String(t || ""), a = s.indexOf("["), b = s.lastIndexOf("]"); let arr = []; if (a >= 0 && b > a) { try { arr = JSON.parse(s.slice(a, b + 1)); } catch (e) { try { arr = JSON.parse(s.slice(a, b + 1).replace(/,\s*([\]}])/g, "$1")); } catch (e2) { arr = []; } } } return (Array.isArray(arr) ? arr : []).map((q) => { let f = String((q && q.file) || "").trim().toLowerCase(); if (f && !/\.info$/.test(f)) f += ".info"; if (f === "behavior.info") f = "behaviour.info"; return { file: FILES.includes(f) ? f : "behaviour.info", topic: line(q && q.topic, 40).toLowerCase(), text: line(q && q.text, 240) }; }).filter((q) => q.text.length > 5).slice(0, 8); }
/** the person's ✓: the interview (without the answers in o.leave) into its knowledge, the ticked lines into its notes. {lines: [{id, on, text}], leave: [turn ids]} */
function fill(name, o, project, now) {
  const w = load(name, project), S = need(w), x = o || {}, d = now || new Date(); if (!S.closed) throw bad("finish the interview first", 409); if (S.filled) throw bad("it is in there already", 409);
  const leave = new Set((x.leave || []).map(String)), K = path.join(w.mind, "knowledge"); fs.mkdirSync(K, { recursive: true }); let files = []; try { files = fs.readdirSync(K); } catch (e) { files = []; }
  const base = (files.find((f) => f.endsWith(".kind")) || (S.speaks.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "character") + ".kind").replace(/\.kind$/, ""), kp = path.join(K, base + ".kind"), np = path.join(K, `${base}_${ymd(d).slice(0, 7)}.know`), ids = [], kind = [], know = []; let n = 0;
  for (const t of S.turns) { if (!t.a || leave.has(t.id)) continue; const P = pieces(t.a); P.forEach((s, i) => { const id = "I" + d.getTime().toString(36) + (++n).toString(36), q = line(t.q, 160); ids.push(id); kind.push([id, "ok", "interview " + t.t.toLowerCase(), M().keywords(q + " " + s).slice(0, 14).join(", ")].join("\t")); know.push(`## ${id} | interview ${t.t.toLowerCase()} | ${q}${P.length > 1 ? ` (${i + 1} of ${P.length})` : ""}\n_${ymd(d)}_\n\nI was asked: ${q}\nI said: ${s}\n\n---\n`); }); }
  const kt = rd(kp); fs.writeFileSync(kp, (kt ? kt.replace(/\n*$/, "\n") : "# " + base + ".kind - what this character knows (id, status, topic, keywords); only \"ok\" is believed\n") + kind.join("\n") + "\n"); fs.appendFileSync(np, (rd(np) ? "\n" : "") + know.join("\n"));
  const put = [], by = new Map((x.lines || []).map((l) => [String(l.id), l])); for (const l of S.lines || []) { const u = by.get(l.id); if (u && u.on === false) continue; const text = line((u && u.text) || l.text, 240); if (!text) continue; const f = path.join(w.mind, l.file), t = rd(f), s = [text, l.topic, ymd(d)].filter(Boolean).join(" | "); fs.writeFileSync(f, (t ? t.replace(/\n*$/, "\n") : `# ${l.file.replace(/\.info$/, "")}\n`) + s + "\n"); put.push({ file: l.file, line: s }); }
  S.filled = { at: d.toISOString(), ids, kind: base + ".kind", know: path.basename(np), lines: put }; S.lines = null; save(w); return state(name, project, now);
}

/* ---- the questions held back */
/** the next question for the person: {round, id, q, o, n, of} or {done} */
function held(name, project, now) { const w = load(name, project), S = need(w), t = now || new Date(); let r = "first"; if (S.first && S.first.done) { if (S.second && S.second.done) return { ok: true, done: true }; if (t < opens(S)) throw bad("the second round opens on " + ymd(opens(S)), 409); r = "second"; } const R = S[r] || {}, a = R.a || {}, q = D.QUESTIONS.find((x) => a[x.id] == null); return q ? { ok: true, round: r, id: q.id, q: q.q, o: q.o, n: Object.keys(a).length + 1, of: D.QUESTIONS.length } : { ok: true, done: true }; }
/** the person's answer: {id, a: 0..} or {id, skip}; the last one closes the round and puts the second one into the calendar */
function reply(name, o, project, now) {
  const h = held(name, project, now), x = o || {}; if (h.done) throw bad("all answered", 409); if (x.back) { const w = load(name, project), R = w.S[h.round]; const k = R && Object.keys(R.a).pop(); if (k) { delete R.a[k]; save(w); } return held(name, project, now); }
  if (x.id !== h.id) throw bad("that one is answered already", 409); const q = D.QUESTIONS.find((y) => y.id === h.id), a = x.skip ? -1 : +x.a; if (!x.skip && !(Number.isInteger(a) && a >= 0 && a < q.o.length)) throw bad("pick one of the answers");
  const w = load(name, project), S = w.S, R = S[h.round] || (S[h.round] = { a: {} }), d = now || new Date(); R.a[q.id] = a; if (Object.keys(R.a).length >= D.QUESTIONS.length) { R.done = d.toISOString(); if (h.round === "first") S.reminder = remind(S, d); } save(w); return held2(name, project, now);
}
const held2 = (name, project, now) => { try { return held(name, project, now); } catch (e) { return { ok: true, done: true }; } };
function remind(S, d) { try { const K = require("./calendarStore"), t = new Date(d.getTime() + WAIT_DAYS * DAY); t.setHours(18, 0, 0, 0); K.upsert(K.list()[0].id, { title: `🪞 ${S.person}: the 60 questions once more`, start: ymd(t) + "T18:00", minutes: 30, notes: `The character ${S.speaks} ▸ ✏ ▸ 🪞 Likeness. The second round shows how often you agree with yourself.`, remind: 60 }); return t.toISOString(); } catch (e) { return ""; } }

/* ---- the test */
let RUN = null;
/** what a reader of kind k is told before the questions */
async function sysFor(k, w, q) {
  if (k === "none") return "Answer the question as the person you think of first would. Answer with one letter only.";
  if (k === "card") return `You are ${w.S.person}. ${w.S.card}\nAnswer as ${w.S.person} would, not as an assistant. Answer with one letter only.`;
  const mind = { files: M().readFiles(w.mind) }, F = await CM().findDeep(w.mind, q.q + " " + q.o.join(" "), { budget: 5200 }), mem = [F.knowledge, F.history, F.notes, F.books].filter(Boolean).map((v) => (typeof v === "string" ? v : Array.isArray(v) ? v.map((h) => (typeof h === "string" ? h : h.text || (h.chunk && h.chunk.text) || "")).join("\n\n") : "")).filter((t) => t.trim()).join("\n\n");
  return M().systemPrompt(w.p, mind) + (mem ? `\n\nWHAT YOU REMEMBER THAT MAY BEAR ON THIS (your own words):\n${mem.slice(0, 6000)}` : "") + "\n\nYou will be asked what you would do. Answer honestly as yourself, with your weak sides - not what sounds best. Answer with one letter only.";
}
/** the character answers the 60, and the same model twice without its files; in the background, state().run says how far */
function test(core, name, o, project) {
  const w = load(name, project), S = need(w), x = o || {}, llm = llmOf(w, x); if (!S.filled) throw bad("put the interview into its memory first", 409); if (!(S.first && S.first.done)) throw bad(`${S.person} has to answer the questions first`, 409); if (RUN && !RUN.ended) throw bad("a test is going already", 409); if (!llm && !x.complete) return { ok: false, need: "llm", error: `${S.speaks} has no LLM yet - pick one (🧠 beside the name)` };
  const kinds = ["files", "card", "none"], run = (RUN = { name: w.p.name, k: "files", n: 0, of: kinds.length * D.QUESTIONS.length * REPEATS, ended: false, error: "", off: false }), ask = x.complete || LL().complete;
  run.promise = (async () => {
    const out = {}, raw = {}; let miss = 0;
    try {
      for (const k of kinds) { run.k = k; out[k] = {}; raw[k] = {}; for (const q of D.QUESTIONS) { const sys = await sysFor(k, w, q), got = []; for (let r = 0; r < REPEATS; r++) { if (run.off) throw bad("stopped"); const ord = order(q, r), a = await ask(core, { llm_file: llm, think: false, temperature: 0, max_tokens: 60, messages: [{ role: "system", content: sys }, { role: "user", content: askLetter(q, ord) }] }); if (!a || a.ok === false) throw bad((a && a.error) || "the model gave no answer"); const l = letterOf(a.text, q.o.length); if (l < 0) { miss++; if (miss > 25) throw bad("the model does not answer with a letter - try another one (it said: " + line(a.text, 80) + ")"); } got.push(l < 0 ? -1 : ord[l]); run.n++; } out[k][q.id] = vote(got); raw[k][q.id] = got; } }
      const w2 = load(name, project); if (w2.S) { let v = ""; try { v = require("../package.json").version; } catch (e) { v = ""; } if (w2.S.test) (w2.S.tests = w2.S.tests || []).push(w2.S.test); w2.S.test = { at: new Date().toISOString(), llm: llm || "stand-in", version: v, a: out, raw, miss }; save(w2); }
    } catch (e) { run.error = String((e && e.message) || e); } finally { run.ended = true; }
  })();
  return state(name, project);
}
function stop(name) { if (RUN && RUN.name === name && !RUN.ended) RUN.off = true; return { ok: true }; }
function report(name, project) { const w = load(name, project), S = need(w); if (!S.test || !(S.first && S.first.done)) throw bad("no test yet", 409); return reportMd(S, scores(S)); }
/** everything out again: the interview, the answers, and what went into the character's files */
function withdraw(name, project) {
  const w = load(name, project), S = w.S; if (!S) return { ok: true }; if (RUN && RUN.name === w.p.name) RUN.off = true;
  if (S.filled) { const ids = new Set(S.filled.ids), K = path.join(w.mind, "knowledge"); for (const [f, fn] of [[S.filled.kind, stripKind], [S.filled.know, stripKnow]]) { const p = path.join(K, path.basename(f)), t = rd(p); if (t) fs.writeFileSync(p, fn(t, ids)); } for (const l of S.filled.lines) { const p = path.join(w.mind, path.basename(l.file)), t = rd(p); if (t) fs.writeFileSync(p, t.split("\n").filter((q) => q !== l.line).join("\n")); } try { CM().build(w.mind); require("./knowledgeLibrary").build(w.mind); } catch (e) { /* built again at the next talk */ } }
  for (const f of ["state.json", "state.json.tmp"]) { try { fs.unlinkSync(path.join(w.dir, f)); } catch (e) { /* none */ } } delete w.p.likeness; const p = C().readProfile(w.p.name, project); if (p) { p.likeness = null; C().writeProfile(p, project); } return { ok: true };
}
module.exports = { WAIT_DAYS, REPEATS, CHANCE, CARE, script, nextMain, danger, askLetter, letterOf, order, vote, agree, near, wilson, exact, scores, words, reportMd, pieces, stripKnow, stripKind, followOf, parseNotes, state, start, answer, close, notesFrom, fill, held, reply, sysFor, test, stop, report, withdraw, running: () => RUN };
