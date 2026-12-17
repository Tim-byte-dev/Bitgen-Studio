#!/usr/bin/env node
/* bitGen Studio - 3.441.0 🔍 Kevin looks over his own work before "done". Tim (17 Dec, verbatim): "add the library descriptions written by the
 * character and kevin critiquing his own work". lib/selfReview.js (wanted, evidence, messages, parse, fixStep, persona, look), lib/goalAgent.js
 * (the look after the steps: a FIX = one more step, then one more look, at most ROUNDS; r.self / r.selfOk / his words in r.council),
 * lib/localSites.js changedSince, routes/agent.js (who, self), ext/promptdock/ptgoal.js (who sent; the reply says if he is happy). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const core = require(path.join(ROOT, "lib", "core.js")), SR = require(path.join(ROOT, "lib", "selfReview.js")), GA = require(path.join(ROOT, "lib", "goalAgent.js"));
const LS = require(path.join(ROOT, "lib", "localSites.js")), ST = require(path.join(ROOT, "lib", "siteAgentTools.js")).TOOLS, C = require(path.join(ROOT, "lib", "characters.js"));
const SITE = "T441 Bakery " + process.pid, NAME = "T441 Kevin " + process.pid;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function until(id) { for (let k = 0; k < 400; k++) { const v = GA.view(id); if (v.ended) return v; await sleep(20); } return GA.view(id); }
(async () => {
  try {
    check("wanted(): a character's goal (who) is looked over; o.self asks for it on any goal; self:false turns it off; a plain goal is not",
      SR.wanted({ who: "Kevin" }) && SR.wanted({ self: true }) && !SR.wanted({ who: "Kevin", self: false }) && !SR.wanted({}));
    const g = SR.parse("GOOD: every word is on it and it reads from across the room"), f = SR.parse("Looking at it…\nFIX:\n- the date is missing\n2. the logo is too small\n* the h1 repeats the title\n- a fourth thing");
    check("parse(): GOOD -> ok with why; FIX -> its problems (bullets / numbers, at most 3)", g.ok === true && /across the room/.test(g.said) && f.ok === false && f.problems.length === 3 && f.problems[0] === "the date is missing" && f.problems[1] === "the logo is too small", [g, f]);
    check("parse(): neither -> ok null (not taken as a fix); FIX with nothing under it is not a fix", SR.parse("looks fine to me").ok === null && SR.parse("FIX:").ok !== false);
    const m = SR.messages("a poster for Jazz Night", [{ do: "editor_design", status: "done", said: "designed" }], { sites: [{ site: "Cafe", pages: 2, ok: false, problems: [{ file: "index.html", what: "a picture without alt text" }] }], files: [{ site: "Cafe", file: "index.html" }] }, { who: "Kevin", persona: "I am Kevin Smith, a designer.", round: 1 });
    check("messages(): his own mind first, YOUR work, a picky art director, GOOD / FIX; the brief, the steps, bitGen's checks; round 2 says he fixed once",
      /^I am Kevin Smith/.test(m[0].content) && /You are Kevin\. The work below is YOURS/.test(m[0].content) && /picky art director/.test(m[0].content) && /GOOD: <one sentence/.test(m[0].content)
      && /already fixed what you found once/.test(m[0].content) && /THE BRIEF: a poster for Jazz Night/.test(m[1].content) && /1\. editor_design -> done: designed/.test(m[1].content) && /Website Cafe \(2 pages\) - bitGen's check: index\.html: a picture without alt text/.test(m[1].content), m);
    check("fixStep(): the problems as one more step, checked again", /^Fix what I found when I looked over my own work: a; b$/.test(SR.fixStep(["a", "b"]).do) && SR.fixStep(["a"]).self === true);
    // a real character's voice
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A graphic designer who hates sloppy kerning.", designer: true, llm_file: "stand-in.gguf", bitgen: { speaksAs: "Kev" } }));
    check("persona(): the character's own mind is the system prompt of the look (its persona); not a character -> none", /hates sloppy kerning/.test(SR.persona(NAME)) && SR.persona("nobody " + process.pid) === "" && SR.persona("") === "");
    // the goal, end to end: Kevin's own goal on a local website
    LS.create(SITE, undefined, { title: "Bakery" });
    const t0 = Date.now();
    LS.write(SITE, "about.html", '<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="x"><title>About</title></head><body><h1>About</h1><img src="style.css"></body></html>', undefined);
    const ev = SR.evidence(t0 - 1, undefined);
    LS.undo(SITE);
    check("evidence(): the website changed since the goal started, run through bitGen's check (the picture without alt text)", ev.sites.some((s) => s.site === SITE && !s.ok && s.problems.some((p) => /without alt text/.test(p.what))) && ev.files.some((x) => x.site === SITE && x.file === "about.html"), ev);
    check("changedSince(): nothing for a later moment", !LS.changedSince(Date.now() + 1000).some((x) => x.site === SITE));
    const looks = [];
    const plan = JSON.stringify({ steps: [{ do: "site_write the heading", check: "changed" }] });
    const mk = (answers) => async (o) => { const sys = o.messages[0].content; if (/You plan work/.test(sys)) return { ok: true, text: plan }; if (/The work below is YOURS/.test(sys)) { looks.push(o); return { ok: true, text: answers.shift() || "GOOD: fine" }; } return { ok: false, error: "?" }; };
    const turn = async (o) => { const u = o.messages[1].content;
      if (/Fix what I found/.test(u)) { const t = (await ST.site_read.run({ site: SITE, file: "index.html" }, {})).text; await ST.site_write.run({ site: SITE, file: "index.html", text: t.replace('<img src="style.css">', '<img src="style.css" alt="our bread">') }, {}); return { ok: true, text: "DONE: alt text added", steps: [] }; }
      const t = (await ST.site_read.run({ site: SITE, file: "index.html" }, {})).text; await ST.site_write.run({ site: SITE, file: "index.html", text: t.replace("<h1>Bakery</h1>", '<h1>Fresh bread</h1><img src="style.css">') }, {});
      return { ok: true, text: "DONE: heading changed", steps: [] }; };
    const s1 = GA.start(core, { goal: "change the bakery heading", llm_file: "stand-in.gguf", who: "Kev", char: NAME, dir: "", complete: mk(["FIX:\n- the picture has no alt text - add one", "GOOD: the heading is right and the page checks clean"]), turn, ask: async () => ({ ok: true }) });
    const v1 = await until(s1.id);
    check("a FIX: one more step on the plan (his problems), carried out with the tools, then he looks again - GOOD; done", v1.status === "done" && v1.plan.length === 2 && /^Fix what I found when I looked over my own work: the picture has no alt text/.test(v1.plan[1].do) && v1.plan[1].status === "done"
      && v1.self.length === 2 && v1.self[0].ok === false && v1.self[1].ok === true && v1.selfOk === true && looks.length === 2, v1);
    check("…the first look saw bitGen's check of the page HE changed (the alt text) and his own mind; the second knows it is round 2; the site is clean now",
      /without alt text/.test(looks[0].messages[1].content) && /hates sloppy kerning/.test(looks[0].messages[0].content) && /already fixed what you found once/.test(looks[1].messages[0].content) && LS.check(SITE).ok && /Fresh bread/.test(LS.read(SITE, "index.html").text), looks.map((l) => l.messages[1].content));
    check("…his words on the card under the name he goes by (Kev), the summary ends with 🔍 … happy with it; his own mind found by his profile (char)", v1.council.filter((c) => c.role === "looks over own work" && c.who === "Kev").length === 2 && /🔍 Kev looked over the work: happy with it - the heading is right/.test(v1.summary) && v1.who === "Kev", v1.council);
    const walk = (d) => { let t = ""; try { for (const e of fs.readdirSync(d, { withFileTypes: true })) t += e.isDirectory() ? walk(path.join(d, e.name)) : fs.readFileSync(path.join(d, e.name), "utf8"); } catch (e) { /* none */ } return t; };
    check("he remembers what he saw in his own work (his history)", /looking over my own work on "change the bakery heading"\) FIX: the picture has no alt text/.test(walk(require(path.join(ROOT, "lib", "characterMind.js")).mindDir(NAME))));
    looks.length = 0;
    const s2 = GA.start(core, { goal: "change the bakery heading again", llm_file: "x", who: NAME, dir: "", complete: mk(["FIX:\n- the colours clash", "FIX:\n- the colours still clash"]), turn: async () => ({ ok: true, text: "DONE: did it", steps: [] }), ask: async () => ({ ok: true }) });
    const v2 = await until(s2.id);
    check("it always ends: FIX again after the fix round -> no more steps (ROUNDS 1), done, selfOk false, the summary says what is still to fix", v2.status === "done" && v2.plan.length === 2 && v2.self.length === 2 && v2.selfOk === false && /still to fix - the colours still clash/.test(v2.summary) && looks.length === 2, v2);
    looks.length = 0;
    const s3 = GA.start(core, { goal: "x", llm_file: "x", who: NAME, dir: "", complete: mk(["FIX:\n- a thing"]), turn: async (o) => /Fix what I found/.test(o.messages[1].content) ? { ok: true, text: "FAILED: could not", steps: [] } : { ok: true, text: "DONE: ok", steps: [] }, ask: async () => ({ ok: true }) });
    const v3 = await until(s3.id);
    check("a fix step that fails: the goal's work stays done, selfOk false, no second look", v3.status === "done" && v3.plan[1].status === "failed" && v3.selfOk === false && looks.length === 1, v3);
    looks.length = 0;
    const s4 = GA.start(core, { goal: "x", llm_file: "x", dir: "", complete: mk([]), turn: async () => ({ ok: true, text: "DONE: ok", steps: [] }), ask: async () => ({ ok: true }) });
    const v4 = await until(s4.id);
    check("a goal of Tim's own (no who): no look - as before", v4.status === "done" && looks.length === 0 && v4.self.length === 0 && v4.selfOk === null && !/🔍/.test(v4.summary), v4);
    const s5 = GA.start(core, { goal: "x", llm_file: "x", dir: "", self: true, complete: async (o) => /You plan work/.test(o.messages[0].content) ? { ok: true, text: plan } : { ok: false, error: "the model is not loaded" }, turn: async () => ({ ok: true, text: "DONE: ok", steps: [] }), ask: async () => ({ ok: true }) });
    const v5 = await until(s5.id);
    check("asked for (self) but the model does not answer: done anyway, said on the card", v5.status === "done" && v5.selfOk === null && /could not look it over - the model is not loaded/.test(v5.self[0].said), v5.self);
    check("Kevin knows he looks over his own work before it is done (designBlock)", /look it over yourself like an art director would - honest, not kind/.test(require(path.join(ROOT, "lib", "designerKevin.js")).designBlock()));
    const G = require(path.join(ROOT, "ext", "promptdock", "ptgoal.js"));
    check("the reply under the card: 🔍 Kevin looked over it and is happy with it / still sees something to fix", /🔍 Kevin looked over it and is happy with it\./.test(G.summaryOf({ status: "done", plan: [{ status: "done" }], who: "Kevin", selfOk: true }))
      && /🔍 Kevin still sees something to fix - see the card\./.test(G.summaryOf({ status: "done", plan: [{ status: "done" }], who: "Kevin", selfOk: false })) && !/🔍/.test(G.summaryOf({ status: "done", plan: [{ status: "done" }], selfOk: null })));
    const PG = fs.readFileSync(path.join(ROOT, "ext", "promptdock", "ptgoal.js"), "utf8"), RA = fs.readFileSync(path.join(ROOT, "routes", "agent.js"), "utf8");
    check("the page sends who + char (Kevin's DESIGN goal - his profile); the route passes who / char / self to the goal; the card says 🔍 looking it over…", /who: x\.who \|\| "", char: x\.char \|\| x\.who/.test(PG) && /char: r\.who \|\| ""/.test(fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8")) && /char: String\(b\.char/.test(RA) && /🔍 looking it over…/.test(PG) && /who: String\(b\.who \|\| ""\)/.test(RA) && /self: b\.self === true/.test(RA));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { fs.rmSync(LS.siteDir(SITE), { recursive: true, force: true }); } catch (e) { /* fine */ } try { C.remove(NAME); } catch (e) { /* fine */ } }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
