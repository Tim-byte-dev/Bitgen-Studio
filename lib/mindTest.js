// lib/mindTest.js — 3.596.0: 🧪 THE MEMORY TEST: does a character really remember, or does the model only sound like it?
// Tim (1 Jan 2027, verbatim): "do u think we have enough for proof of concept with you doing the modelling direcly in bitgen studio, and sam knowing she is sam and
// remembering who kevin is and she has temporal awareness"; "yeh, put sams test in after the maps".
//
// Twenty fixed questions about a made-up past (lib/mindTestData.js), asked three times each of three readers, all with the SAME model:
//   all    the character as it is when you talk with it: who it is, its sense of time, and its memory (the same search and the same words as in a talk)
//   still  the same without the memory: who it is and what time it is, nothing that happened
//   bare   the model with the character's name and nothing else
// The past is written with the very functions a talk uses, into characters/<id>/memtest/mind - a folder of its own. The character's real talks, notes about you, calendar
// and mail are neither read nor changed; nothing is sent. Of its own files only who it is and how it speaks goes along.
// The answers are marked by fixed rules; a mark that is wrong can be turned round on the page (kept in run.fix, and counted).
//   state(name), run(core, name, {llm, complete?, now?}), stop(name), fix(name, {at, k, id, r}), report(name) -> text
// What it is not: a proof that somebody is in there. It shows whether what was said is found again, in its order, and whether gaps are owned up to.
"use strict";
const fs = require("fs"), path = require("path");
const D = require("./mindTestData"), C = () => require("./characters"), M = () => require("./characterMind"), CM = () => require("./charMemory"), TS = () => require("./timeSense"), LL = () => require("./llmChat"), ST = () => require("./likeness");
const REPEATS = 3, KEEP = 10, KINDS = ["all", "still", "bare"], OWN = ["instructions.gen", "profile.info", "behaviour.info", "vocab.info"], DAY = 86400000;
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 }), pc = (x) => Math.round(x * 100) + " %", rd = (f) => { try { return fs.readFileSync(f, "utf8"); } catch (e) { return ""; } };

/* ---------------- pure */
/** the moment the test plays in: this day, twenty past three in the afternoon - so that "this morning" and "tonight" are both there */
const moment = (d) => { const n = d ? new Date(d) : new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 15, 20); };
const when = (now, p) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - p.d, p.h, p.m);
/** the mark of one answer, a turned one counted as it was turned */
const okOf = (R, k, id, i) => { const f = R.fix && R.fix[k + "/" + id + "/" + i], a = ((R.a[k] || {})[id] || [])[i]; return f == null ? !!(a && a.ok) : !!f; };
/** a question counts as known when more than half of its answers are right */
const known = (R, k, id) => { const n = ((R.a[k] || {})[id] || []).length; let s = 0; for (let i = 0; i < n; i++) if (okOf(R, k, id, i)) s++; return n > 0 && s * 2 > n; };
function scores(R, Q) {
  const hit = (k, g) => Q.filter((q) => (!g || q.g === g) && known(R, k, q.id)).length, rows = KINDS.filter((k) => R.a[k]).map((k) => { const h = hit(k); return { k, hit: h, n: Q.length, p: h / Q.length, range: ST().wilson(h, Q.length) }; });
  const one = {}, two = {}, right = {}; for (const q of Q) { right[q.id] = 1; one[q.id] = known(R, "all", q.id) ? 1 : 0; two[q.id] = known(R, "still", q.id) ? 1 : 0; }
  return { rows, vs: R.a.still ? ST().exact(one, two, right, Q) : null, groups: Object.keys(D.GROUPS).map((g) => ({ g, t: D.GROUPS[g], n: Q.filter((q) => q.g === g).length, all: hit("all", g), still: hit("still", g), bare: hit("bare", g) })), fixed: Object.keys(R.fix || {}).length };
}
/** the result in words; who = the character's name */
function words(S, who) {
  const r = (k) => S.rows.find((x) => x.k === k) || { hit: 0, n: 0 }, a = r("all"), s = r("still"), out = [`${who} knew ${a.hit} of ${a.n}. The same model without the memory knew ${s.hit}, and with nothing but the name ${r("bare").hit}.`], not = S.groups.find((g) => g.g === "not"), w = S.groups.filter((g) => g.g !== "not" && g.all < g.n).map((g) => `${g.t.toLowerCase()} (${g.all} of ${g.n})`);
  out.push(a.hit <= s.hit ? "The memory did not help here. That is a result too: try another model, or look at the answers below." : S.vs.p < 0.05 ? `A difference like this is hardly chance (p ${S.vs.p < 0.001 ? "under 0.001" : "= " + S.vs.p.toFixed(3)}): the memory does it, not the model.` : `The memory looks better, but with twenty questions this can still be chance (p = ${S.vs.p.toFixed(2)}).`);
  if (w.length) out.push("Weak: " + w.join(", ") + "."); out.push(not.all === not.n ? "It owned up to everything it was never told." : `It made something up ${not.n - not.all} of ${not.n} times when it was asked about something it was never told.`); return out;
}
function reportMd(name, R, Q) {
  const S = scores(R, Q), T = { all: `${name}, as in a talk`, still: "The same model without the memory", bare: "The same model with only the name" };
  const L = [`# Memory test: ${name}`, "", `- Made by bitGen Studio ${R.version || ""}, ${R.at.slice(0, 10)}`, `- Model: ${R.llm} (not trained: everything it knew stood in files)`, `- ${Q.length} fixed questions about a made-up past of ${R.talks} talks over ten weeks, each asked ${REPEATS} times of each`, `- Marked by fixed rules${S.fixed ? `; ${S.fixed} marks turned round by hand` : ""}`, "", "| Who answered | Known | 95 % range |", "|---|---|---|", ...S.rows.map((r) => `| ${T[r.k]} | ${r.hit} of ${r.n} (${pc(r.p)}) | ${pc(r.range[0])} to ${pc(r.range[1])} |`), "", ...words(S, name).map((x) => x + "\n"), "## By kind", "", `| | ${name} | No memory | Only the name |`, "|---|---|---|---|", ...S.groups.map((g) => `| ${g.t} | ${g.all} of ${g.n} | ${g.still} of ${g.n} | ${g.bare} of ${g.n} |`), "", "## Every answer", ""];
  for (const q of Q) { L.push(`**${q.q}** (right: ${q.want})`, ""); for (const k of KINDS) for (let i = 0; i < ((R.a[k] || {})[q.id] || []).length; i++) L.push(`- ${okOf(R, k, q.id, i) ? "✓" : "✗"} ${T[k]}: ${String(R.a[k][q.id][i].t).replace(/\s+/g, " ").slice(0, 300)}`); L.push(""); }
  L.push("This shows whether what was said is found again and put in its order, and whether gaps are owned up to. It does not show that somebody is in there.", ""); return L.join("\n");
}

/* ---------------- the character's folder */
function who(name, project) { const p = C().readProfile(name, project); if (!p) throw bad("no character " + name, 404); const dir = path.join(C().charDir(p.name, project), "memtest"); return { p, dir, mind: path.join(dir, "mind"), own: M().mindDir(p.name, project), me: M().speaker(p) || p.name }; }
const load = (w) => { try { const S = JSON.parse(rd(path.join(w.dir, "state.json"))); return S && Array.isArray(S.runs) ? S : { runs: [] }; } catch (e) { return { runs: [] }; } };
function save(w, S) { fs.mkdirSync(w.dir, { recursive: true }); const f = path.join(w.dir, "state.json"); fs.writeFileSync(f + ".tmp", JSON.stringify(S, null, 1)); fs.renameSync(f + ".tmp", f); }
const llmOf = (w, o) => String(w.p.llm_prompt ? (o && o.llm) || "" : w.p.llm_file || (o && o.llm) || "").split(/[\\/]/).pop();
/** the made-up past, written as talks are written */
function plant(w, now) {
  fs.rmSync(w.mind, { recursive: true, force: true }); fs.mkdirSync(w.mind, { recursive: true }); for (const f of OWN) { const t = rd(path.join(w.own, f)); if (t) fs.writeFileSync(path.join(w.mind, f), t); }
  const B = D.build(w.me); for (const p of B.past) M().rememberTurns(w.mind, w.me, [{ who: "You", text: p.you }, { who: w.me, text: p.it }], when(now, p)); try { CM().build(w.mind); } catch (e) { /* built at the first question */ } return B;
}
const BRIEF = "\n\nAnswer in one or two short sentences.";
/** what a reader is told before the question: for "all" the same search and the same words as in a talk */
async function sysFor(k, w, q, now) {
  if (k === "bare") return `You are ${w.me}. Somebody you know well talks to you.` + BRIEF; const sys = M().systemPrompt(w.p, { files: M().readFiles(w.mind) }, now); if (k === "still") return sys + BRIEF;
  const F = await CM().findDeep(w.mind, q.q, { now, budget: M().BUDGET }), s2 = sys + "\n\nSINCE YOU LAST TALKED: " + TS().since(w.mind, now), mem = M().memoryText(F.history, F.knowledge, F.notes, s2, now); return s2 + (mem ? "\n\n" + mem : "") + BRIEF;
}

/* ---------------- the run, in the background */
let RUN = null;
function run(core, name, o, project) {
  const w = who(name, project), x = o || {}, llm = llmOf(w, x); if (RUN && !RUN.ended) throw bad("a test is going already", 409); if (!llm && !x.complete) return { ok: false, need: "llm", error: `${w.me} has no LLM yet - pick one (🧠 beside the name)` };
  const now = moment(x.now), B = plant(w, now), R = (RUN = { name: w.p.name, k: KINDS[0], n: 0, of: KINDS.length * B.questions.length * REPEATS, q: "", ended: false, error: "", off: false }), ask = x.complete || LL().complete;
  R.promise = (async () => {
    const a = {}; try {
      for (const k of KINDS) { R.k = k; a[k] = {}; for (const q of B.questions) { R.q = q.q; const sys = await sysFor(k, w, q, now), L = (a[k][q.id] = []); for (let i = 0; i < REPEATS; i++) {
        if (R.off) throw bad("stopped"); const r = await ask(core, { llm_file: llm, think: "low", temperature: 0.8, max_tokens: 900, messages: [{ role: "system", content: sys }, { role: "user", content: q.q }] }); if (!r || r.ok === false) throw bad((r && r.error) || "the model gave no answer");
        const t = M().cleanReply(r.text, w.p); L.push({ t: t.slice(0, 600), ok: D.mark(q, t, now) }); R.n++; } } }
      const S = load(w); let v = ""; try { v = require("../package.json").version; } catch (e) { v = ""; } S.runs.push({ at: new Date().toISOString(), llm: llm || "stand-in", version: v, me: w.me, now: now.toISOString(), talks: B.past.length, a, fix: {} }); while (S.runs.length > KEEP) S.runs.shift(); save(w, S);
    } catch (e) { R.error = String((e && e.message) || e); } finally { R.ended = true; }
  })();
  return state(name, project);
}
function stop(name) { if (RUN && RUN.name === name && !RUN.ended) RUN.off = true; return { ok: true }; }
function state(name, project) {
  const w = who(name, project), S = load(w), B = D.build(w.me), last = S.runs[S.runs.length - 1], r = RUN && RUN.name === w.p.name ? { k: RUN.k, n: RUN.n, of: RUN.of, q: RUN.q, ended: RUN.ended, error: RUN.error } : null;
  return { ok: true, name: w.p.name, speaks: w.me, llm: llmOf(w), of: { q: B.questions.length, talks: B.past.length, repeats: REPEATS, calls: KINDS.length * B.questions.length * REPEATS }, groups: D.GROUPS, run: r,
    runs: S.runs.map((R) => { const s = scores(R, B.questions); return { at: R.at, llm: R.llm, version: R.version, all: s.rows[0].hit, still: (s.rows[1] || {}).hit, bare: (s.rows[2] || {}).hit, n: B.questions.length }; }),
    last: last ? (() => { const s = scores(last, B.questions); return { at: last.at, llm: last.llm, scores: s, words: words(s, w.me), answers: B.questions.map((q) => ({ id: q.id, g: q.g, q: q.q, want: q.want, r: Object.fromEntries(KINDS.map((k) => [k, { known: known(last, k, q.id), a: ((last.a[k] || {})[q.id] || []).map((y, i) => ({ t: y.t, ok: okOf(last, k, q.id, i), fixed: !!(last.fix && last.fix[k + "/" + q.id + "/" + i] != null) })) }])) })) }; })() : null };
}
/** the person turns a mark round (twice = as the rules had it) */
function fix(name, o, project) { const w = who(name, project), S = load(w), R = S.runs[S.runs.length - 1], x = o || {}, a = R && R.a[x.k] && R.a[x.k][x.id] && R.a[x.k][x.id][+x.i]; if (!a) throw bad("no such answer", 404); const id = x.k + "/" + x.id + "/" + (+x.i); R.fix = R.fix || {}; if (R.fix[id] == null) R.fix[id] = !a.ok; else delete R.fix[id]; save(w, S); return state(name, project); }
function report(name, project) { const w = who(name, project), S = load(w), R = S.runs[S.runs.length - 1]; if (!R) throw bad("no test yet", 409); return reportMd(w.me, R, D.build(w.me).questions); }
module.exports = { REPEATS, KINDS, moment, when, known, scores, words, reportMd, plant, sysFor, run, stop, state, fix, report, who, running: () => RUN };
