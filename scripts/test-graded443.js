#!/usr/bin/env node
/* bitGen Studio - 3.443.0 🏅 GRADED JOBS: a standing set of jobs a specialist redoes, graded by checks, a scorecard per release. Tim (17 Dec,
 * verbatim): "we'll keep kevin to editing local websites in the project , add recipes and the graded jobs". misc/graded-jobs.json,
 * lib/gradedJobs.js (list, fixture, checkOne, grade, worker, run, view, stop, scorecards, readCard, md), routes/gradedJobs.js,
 * static/gradedjobs.js (Settings ▸ Skills ▸ 🏅). Runs in a project of its own; the jobs' goals are the REAL lib/goalAgent.js with a stand-in
 * model that does the work with the REAL site tools. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const core = require(path.join(ROOT, "lib", "core.js")), G = require(path.join(ROOT, "lib", "gradedJobs.js")), LS = require(path.join(ROOT, "lib", "localSites.js")), C = require(path.join(ROOT, "lib", "characters.js"));
const ST = require(path.join(ROOT, "lib", "siteAgentTools.js")).TOOLS;
const PROJ = "t443graded" + process.pid, OUT = fs.mkdtempSync(path.join(os.tmpdir(), "bg443-")), P0 = core.getProject();
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function until() { for (let k = 0; k < 600; k++) { const v = G.view(); if (v && v.ended) return v; await sleep(25); } return G.view(); }
(async () => {
  try {
    const D = G.load(), L = G.list();
    check("misc/graded-jobs.json: 5 jobs (4 on a practice website, 1 poster that needs the app), every check of a known kind, every regex valid",
      L.map((j) => j.id).join() === "site-heading,site-phone,site-page,site-access,poster-print" && L[4].needs === "app" && D.jobs.every((j) => j.checks.every((c) => ["done", "self_ok", "site_ok", "contains", "not_contains", "file", "tool", "steps_max"].includes(c.kind) && (!c.re || new RegExp(c.re, "i"))))
      && D.fixtures.bakery.site === "Graded Bakery");
    core.setProject(PROJ);
    const fx = G.fixture(D.jobs[0], PROJ, D), dir = LS.siteDir("Graded Bakery", PROJ);
    fs.writeFileSync(path.join(dir, "index.html"), "spoilt"); fs.writeFileSync(path.join(dir, "extra.html"), "x");
    G.fixture(D.jobs[0], PROJ, D);
    check("fixture(): the practice site written fresh before every job (a spoilt file and a stray one gone)", fx.site === "Graded Bakery" && /<h1>Our Bakery<\/h1>/.test(fs.readFileSync(path.join(dir, "index.html"), "utf8")) && !fs.existsSync(path.join(dir, "extra.html")) && fs.existsSync(path.join(dir, "loaf.svg")));
    const v = { status: "done", selfOk: true, plan: [{ tools: [{ tool: "site_read" }, { tool: "site_write" }] }, { tools: [{ tool: "site_check" }] }] };
    const one = (c, vv) => G.checkOne(c, vv || v, "Graded Bakery", PROJ);
    check("checkOne(): done, self_ok, contains / not_contains (any case), file, tool, steps_max", one({ kind: "done" }).ok && one({ kind: "self_ok" }).ok && one({ kind: "contains", file: "index.html", re: "<h1>our bakery" }).ok
      && !one({ kind: "not_contains", file: "index.html", re: "Our Bakery" }).ok && one({ kind: "file", file: "style.css" }).ok && !one({ kind: "file", file: "about.html" }).ok
      && one({ kind: "tool", name: "site_check" }).ok && !one({ kind: "tool", name: "editor_design" }).ok && one({ kind: "steps_max", n: 2 }).ok && !one({ kind: "steps_max", n: 1 }).ok);
    const sk = one({ kind: "site_ok" });
    check("checkOne(): site_ok runs the designer's check (the practice site's picture has no alt text - on purpose)", !sk.ok && /without alt text/.test(sk.why), sk);
    check("…a missing file is a fail with why; failed / no look say why", !one({ kind: "contains", file: "nope.html", re: "x" }).ok && one({ kind: "contains", file: "nope.html", re: "x" }).why === "no such file"
      && one({ kind: "self_ok" }, { selfOk: null }).why === "no look" && one({ kind: "done" }, { status: "failed" }).why === "failed");
    const gr = G.grade(D.jobs[0], v, "Graded Bakery", PROJ);
    check("grade(): a point a check", gr.max === 7 && gr.points === gr.checks.filter((c) => c.ok).length, gr);
    try { C.remove("Grader Kevin"); } catch (e) { /* none */ }
    if (!require(path.join(ROOT, "lib", "designerKevin.js")).find(PROJ)) {
      let e1 = ""; try { G.worker(D.jobs[0], {}, PROJ); } catch (e) { e1 = e.message; }
      check("worker(): no designer -> says to add Kevin", /no designer in this project yet - add 🎨 Kevin/.test(e1), e1);
    } else console.log("NOTE: a designer is already here - the 'no designer' check is skipped");
    C.writeProfile(Object.assign(C.blank("Grader Kevin"), { name: "Grader Kevin", persona: "A designer.", designer: true, bitgen: { speaksAs: "GK" } }), PROJ);
    let e2 = ""; try { G.worker(D.jobs[0], { char: "Grader Kevin" }, PROJ); } catch (e) { e2 = e.message; }
    check("…a designer with no LLM -> says to pick one", /Grader Kevin has no LLM of his own yet/.test(e2), e2);
    const pr = C.readProfile("Grader Kevin", PROJ); pr.llm_file = "stand-in.gguf"; C.writeProfile(pr, PROJ);
    const w = G.worker(D.jobs[0], { char: "Grader Kevin" }, PROJ);
    check("…the worker picked (else the designer), the name he goes by and his own LLM", w.char === "Grader Kevin" && w.who === "GK" && w.llm === "stand-in.gguf", w);
    // a run: heading done right, phone done right, the page job fails
    const looks = [];
    const complete = async (o) => { const s = o.messages[0].content, u = o.messages[1].content;
      if (/The work below is YOURS/.test(s)) { looks.push(o.llm_file); return { ok: true, text: "GOOD: done as asked" }; }
      if (/You plan work/.test(s)) return { ok: true, text: JSON.stringify({ steps: [{ do: "do it: " + u.slice(6, 120), check: "the file changed" }] }) };
      return { ok: false, error: "?" }; };
    const turn = async (o) => { const u = o.messages[1].content, ctx = {};
      const rd = async () => (await ST.site_read.run({ site: "Graded Bakery", file: "index.html" }, ctx)).text;
      if (/main heading/.test(u)) { await ST.site_write.run({ site: "Graded Bakery", file: "index.html", text: (await rd()).replace("<h1>Our Bakery</h1>", "<h1>Fresh bread every morning</h1>") }, ctx); return { ok: true, text: "DONE: heading changed", steps: [{ tool: "site_read", ok: true }, { tool: "site_write", ok: true }] }; }
      if (/phone number/.test(u)) { await ST.site_write.run({ site: "Graded Bakery", file: "index.html", text: (await rd()).replace("02 6000 0000", "02 6100 0000") }, ctx); return { ok: true, text: "DONE: number changed", steps: [{ tool: "site_write", ok: true }] }; }
      return { ok: true, text: "FAILED: I could not do that", steps: [] }; };
    let busy = "";
    const r1 = G.run(core, { char: "Grader Kevin", ids: ["site-heading", "site-phone", "site-page"], complete, turn, ask: async () => ({ ok: true }), dir: "", out: OUT, poll: 20 });
    try { G.run(core, { ids: ["site-heading"], out: OUT }); } catch (e) { busy = e.message; }
    check("run(): starts in the background ({id}); a second run while it goes is refused", /^r/.test(r1.id) && /already running/.test(busy), busy);
    const R = await until();
    const J = Object.fromEntries(R.jobs.map((j) => [j.id, j]));
    check("…each job an ordinary goal as Kevin (his LLM - his own look too); heading 7/7, phone 7/7; the page job failed - its points say so", R.ended && J["site-heading"].points === 7 && J["site-phone"].points === 7 && J["site-page"].status === "graded" && J["site-page"].points <= 1 && looks.every((l) => l === "stand-in.gguf") && looks.length === 2,
      R.jobs.map((j) => [j.id, j.status, j.points, j.max, j.checks.filter((c) => !c.ok).map((c) => c.what + " " + c.why), j.error]));
    check("…every job starts from the practice site as it was (the phone job saw 'Our Bakery' again, not the heading job's change)", J["site-phone"].checks.find((c) => /Our Bakery/.test(c.what)).ok);
    const S = G.scorecards(OUT), card = G.readCard(R.file, OUT);
    check("the scorecard: <version>_<time>.json + .md - version, worker, LLM, the points (14 or 15 of 20), no earlier one to compare", S.length === 1 && S[0].file === R.file && card.version === require(path.join(ROOT, "package.json")).version && card.char === "Grader Kevin" && card.llm === "stand-in.gguf"
      && card.max === 20 && card.points >= 14 && card.delta === null && fs.existsSync(path.join(OUT, R.file.replace(/\.json$/, ".md"))), S);
    const M = fs.readFileSync(path.join(OUT, R.file.replace(/\.json$/, ".md")), "utf8");
    check("…its text: the total and %, each job ✓ / ✗ with its checks and why", /# 🏅 Graded jobs - bitGen Studio/.test(M) && new RegExp(`\\*\\*${card.points} of 20 checks - ${card.percent}%\\*\\*`).test(M) && /## ✓ Change a website's heading - 7 \/ 7/.test(M) && /## ✗ Add a page and link it/.test(M) && /- ✗ about\.html is there/.test(M), M.slice(0, 900));
    // a second run of the same jobs - the change from the last scorecard; ⏹ skips the rest
    await sleep(1100);
    const turn2 = async (o) => /phone number/.test(o.messages[1].content) ? { ok: true, text: "FAILED: no", steps: [] } : turn(o);
    G.run(core, { char: "Grader Kevin", ids: ["site-heading", "site-phone", "site-page"], complete, turn: turn2, ask: async () => ({ ok: true }), dir: "", out: OUT, poll: 20 });
    const R2 = await until();
    check("the next scorecard of the same jobs says the change (fewer points: the phone job failed this time)", R2.delta < 0 && G.readCard(R2.file, OUT).prev.file === R.file && G.scorecards(OUT)[0].file === R2.file, { delta: R2.delta, file: R2.file });
    await sleep(1100);
    const slow = async (o) => { await sleep(150); return turn(o); };
    G.run(core, { char: "Grader Kevin", ids: ["site-heading", "site-phone"], complete, turn: slow, ask: async () => ({ ok: true }), dir: "", out: OUT, poll: 20 });
    await sleep(60); const stopped = G.stop(); const R3 = await until();
    check("⏹ stop(): the job running stops, the rest skipped; a scorecard all the same", stopped && R3.jobs[1].status === "skipped" && !!R3.file, R3.jobs.map((j) => j.status));
    check("readCard(): only a scorecard's own name (no paths)", (() => { try { G.readCard("../x.json", OUT); return false; } catch (e) { return e.status === 404; } })());
    // the routes, called as express would (no network): a fake app keeps the handlers
    const H0 = {}, fake = { get: (u, f) => { H0["GET " + u] = f; }, post: (u, f) => { H0["POST " + u] = f; } };
    require(path.join(ROOT, "routes", "gradedJobs.js")).mount(fake);
    const call = (k, req) => new Promise((ok) => { const res = { st: 200, status(c) { this.st = c; return this; }, json(o) { ok({ st: this.st, o }); }, type() { return this; }, send(t) { ok({ st: this.st, t }); } }; H0[k](Object.assign({ body: {}, query: {}, params: {} }, req), res); });
    const rj = await call("GET /api/graded/jobs"), rr = await call("GET /api/graded/run"), rs = await call("POST /api/graded/run/stop");
    check("routes: GET /api/graded/jobs (the 5), GET /api/graded/run (the last run), POST …/stop (nothing running -> false), the scorecards list / one / its text",
      rj.o.jobs.length === 5 && rr.o.id === G.view().id && rs.o.ok === false && Object.keys(H0).join() === "GET /api/graded/jobs,POST /api/graded/run,GET /api/graded/run,POST /api/graded/run/stop,GET /api/graded/scorecards,GET /api/graded/scorecards/:file", Object.keys(H0));
    const I = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8"), H = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8"), GI = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8"), P = fs.readFileSync(path.join(ROOT, "static", "gradedjobs.js"), "utf8");
    check("routes/gradedJobs.js mounted from routes/index.js; the 🏅 panel in Settings ▸ Skills (#s_graded + static/gradedjobs.js); scorecards are user state (gitignored)",
      /require\("\.\/gradedJobs"\)\.mount\(app\)/.test(I) && /<div id="s_graded"><\/div>/.test(H) && /<script src="\/static\/gradedjobs\.js"><\/script>/.test(H) && /^\/graded\/$/m.test(GI) && /▶ Run/.test(P) && /never by an LLM/.test(P));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove("Grader Kevin"); } catch (e) { /* fine */ } try { core.setProject(P0); } catch (e) { /* fine */ } fs.rmSync(core.projDir(PROJ), { recursive: true, force: true }); fs.rmSync(OUT, { recursive: true, force: true }); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
