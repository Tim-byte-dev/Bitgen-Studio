// bitGen Studio — lib/gradedJobs.js (3.443.0): 🏅 GRADED JOBS - A STANDING SET OF JOBS A SPECIALIST REDOES, GRADED BY CHECKS, A SCORECARD PER RELEASE.
// Tim (17 Dec, verbatim): "we'll keep kevin to editing local websites in the project , add recipes and the graded jobs". The thesis: "build
// faster than confirm" - a scorecard says, release after release and model after model, whether the specialists got better or worse.
//   JOBS       misc/graded-jobs.json: {fixtures: {name: {site, files}}, jobs: [{id, title, who, goal, fixture?, needs?, checks}]} - who
//              "designer" = the project's designer (🎨 Kevin, lib/designerKevin.js find) unless a character is picked for the run
//   FIXTURE    reset before EVERY job: the project's websites/<site>/ deleted and written again from the fixture's files - so each run starts
//              from the same place (Kevin's real sites are never touched; the fixture has its own name)
//   RUN        one job after another, each an ordinary 🎯 goal on the worker's own LLM (lib/goalAgent.js start - who / char, so he looks over his
//              own work too; recipes off unless asked, so a score measures the worker, not his notes), JOB_MAX_MIN at most a job (then ⏹)
//   GRADE      machine checks only (no LLM judging): done, self_ok, site_ok (lib/localSites.js check), contains / not_contains {file, re}
//              (a regex, any case), file, tool {name} (a step used it), steps_max {n} - a point each
//   SCORECARD  <app>/graded/scorecards/<version>_<stamp>.json + .md: the version, worker, LLM, every job's checks, the total and the change
//              from the last scorecard (the same jobs) - "a scorecard per release"
//   A job that needs the app (needs: "app" - the image editor) runs only while bitGen is open on the page (its tools ask the page).
"use strict";
const fs = require("fs"), path = require("path");
const core = () => require("./core"), LS = () => require("./localSites");
const JOB_MAX_MIN = 20, POLL_MS = 1000;
const FILE = () => path.join(core().BASE || path.join(__dirname, ".."), "misc", "graded-jobs.json");
const OUT = () => path.join(core().BASE || path.join(__dirname, ".."), "graded", "scorecards");
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
let RUN = null, seq = 0;

function load(file) { return JSON.parse(fs.readFileSync(file || FILE(), "utf8")); }
function list(file) { const d = load(file); return (d.jobs || []).map((j) => ({ id: j.id, title: j.title, who: j.who || "", needs: j.needs || "", goal: j.goal, checks: (j.checks || []).length, fixture: j.fixture || "" })); }

/** the job's fixture written fresh into the project (the old copy removed first) -> {site} | null */
function fixture(job, project, data) {
  const d = data || load(), f = job.fixture ? (d.fixtures || {})[job.fixture] : null;
  if (!f) return null;
  const dir = LS().siteDir(f.site, project);
  fs.rmSync(dir, { recursive: true, force: true });
  for (const [rel, text] of Object.entries(f.files || {})) { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); }
  return { site: f.site };
}

/** one check -> {what, ok, why} (pure but for reading the site's files) */
function checkOne(c, v, site, project) {
  const read = (file) => { try { return fs.readFileSync(path.join(LS().siteDir(site, project), file), "utf8"); } catch (e) { return null; } };
  const tools = new Set((v.plan || []).flatMap((s) => (s.tools || []).map((t) => t.tool)));
  switch (c.kind) {
    case "done": return { what: "the goal finished", ok: v.status === "done", why: v.status };
    case "self_ok": return { what: "the worker is happy with his own work", ok: v.selfOk === true, why: v.selfOk === false ? "still to fix" : v.selfOk == null ? "no look" : "" };
    case "site_ok": { if (!site) return { what: "the website checks clean", ok: false, why: "no site" }; const k = LS().check(site, project); return { what: "the website checks clean", ok: k.ok, why: k.ok ? "" : k.problems.map((p) => p.what).slice(0, 3).join("; ") }; }
    case "contains": case "not_contains": {
      const t = read(c.file), hit = t != null && new RegExp(c.re, "i").test(t), want = c.kind === "contains";
      return { what: `${c.file} ${want ? "has" : "has no"} /${c.re}/`, ok: t != null && hit === want, why: t == null ? "no such file" : "" };
    }
    case "file": return { what: `${c.file} is there`, ok: read(c.file) != null, why: "" };
    case "tool": return { what: `used ${c.name}`, ok: tools.has(c.name), why: tools.size ? "used " + [...tools].join(", ") : "no tools" };
    case "steps_max": return { what: `at most ${c.n} steps`, ok: (v.plan || []).length <= c.n, why: (v.plan || []).length + " steps" };
    default: return { what: "unknown check " + c.kind, ok: false, why: "" };
  }
}
/** a finished goal graded -> {points, max, checks} */
function grade(job, v, site, project) {
  const checks = (job.checks || []).map((c) => checkOne(c, v || {}, site, project));
  return { points: checks.filter((c) => c.ok).length, max: checks.length, checks };
}

/** the worker for a job: the character picked, else the designer -> {char, who, llm} */
function worker(job, o, project) {
  const C = require("./characters"), M = require("./characterMind");
  const name = String((o && o.char) || (job.who === "designer" ? require("./designerKevin").find(project) : "") || "");
  if (!name) throw bad("there is no designer in this project yet - add 🎨 Kevin first (✨ quick prompt ▸ 🎭 ▸ 🎨 Add your designer)", 409);
  const p = C.readProfile(name, project);
  if (!p) throw bad(`no character "${name}"`, 404);
  if (!p.llm_file) throw bad(`${p.name} has no LLM of his own yet - pick one (🧠)`, 409);
  return { char: p.name, who: M.speaker(p), llm: p.llm_file };
}

const pct = (p, m) => (m ? Math.round((p / m) * 1000) / 10 : 0);
function version() { try { return require(path.join(core().BASE || path.join(__dirname, ".."), "package.json")).version; } catch (e) { return "?"; } }
function stamp(t) { return new Date(t).toISOString().replace(/[:.]/g, "-").slice(0, 19); }

/** the scorecards, newest first -> [{file, version, at, percent, points, max, char, llm, jobs}] */
function scorecards(dir) {
  const D = dir || OUT(); let L = []; try { L = fs.readdirSync(D).filter((f) => f.endsWith(".json")); } catch (e) { return []; }
  return L.map((f) => { try { const s = JSON.parse(fs.readFileSync(path.join(D, f), "utf8")); return { file: f, version: s.version, at: s.at, percent: s.percent, points: s.points, max: s.max, char: s.char, llm: s.llm, jobs: (s.jobs || []).map((j) => j.id), delta: s.delta }; } catch (e) { return null; } })
    .filter(Boolean).sort((a, b) => b.at - a.at);
}
function readCard(file, dir) { const f = String(file || ""); if (!/^[\w.-]+\.json$/.test(f)) throw bad("no such scorecard", 404); try { return JSON.parse(fs.readFileSync(path.join(dir || OUT(), f), "utf8")); } catch (e) { throw bad("no such scorecard", 404); } }

/** the scorecard as text (pure) */
function md(s) {
  const L = [`# 🏅 Graded jobs - bitGen Studio ${s.version}`, "", `${new Date(s.at).toISOString().slice(0, 16).replace("T", " ")} UTC · ${s.char || "?"} on ${s.llm || "?"}${s.recipes ? " · with recipes" : ""}`, "",
    `**${s.points} of ${s.max} checks - ${s.percent}%**` + (s.delta != null ? ` (${s.delta >= 0 ? "+" : ""}${s.delta} points from ${s.prev && s.prev.version ? s.prev.version : "the last one"})` : ""), ""];
  for (const j of s.jobs || []) {
    L.push(`## ${j.ok ? "✓" : "✗"} ${j.title} - ${j.points} / ${j.max}` + (j.secs ? ` (${j.secs} s)` : ""), "", `> ${j.goal}`, "");
    for (const c of j.checks || []) L.push(`- ${c.ok ? "✓" : "✗"} ${c.what}${!c.ok && c.why ? " - " + c.why : ""}`);
    if (j.error) L.push(`- ⚠ ${j.error}`);
    if (j.said) L.push("", "_" + String(j.said).replace(/\n/g, " ").slice(0, 400) + "_");
    L.push("");
  }
  return L.join("\n");
}

/** a run in the background -> {id} (one at a time); o: {ids, char, recipes, complete, turn, ask, out} (the last four for tests) */
function run(cr, o) {
  const x = o || {};
  if (RUN && !RUN.ended) throw bad("the graded jobs are already running - ⏹ stop them first", 409);
  const data = load(x.file), all = data.jobs || [], ids = Array.isArray(x.ids) && x.ids.length ? x.ids : all.map((j) => j.id);
  const jobs = all.filter((j) => ids.includes(j.id));
  if (!jobs.length) throw bad("pick at least one job");
  let project = ""; try { project = cr.getProject(); } catch (e) { project = ""; }
  const w = worker(jobs[0], x, project || undefined);   // checked first: no designer / no LLM says so at once
  const started = Date.now();
  RUN = { id: "r" + started.toString(36) + (++seq), started, ended: 0, stopReq: false, version: version(), char: w.char, llm: w.llm, recipes: !!x.recipes,
    jobs: jobs.map((j) => ({ id: j.id, title: j.title, goal: j.goal, needs: j.needs || "", status: "waiting", points: 0, max: (j.checks || []).length, checks: [] })), file: "" };
  const R = RUN;
  (async () => {
    const GA = require("./goalAgent");
    for (let k = 0; k < jobs.length; k++) {
      const job = jobs[k], J = R.jobs[k];
      if (R.stopReq) { J.status = "skipped"; continue; }
      J.status = "running"; const t0 = Date.now();
      try {
        const ww = worker(job, x, project || undefined), fx = fixture(job, project || undefined, data);
        const g = GA.start(cr, { goal: job.goal, llm_file: ww.llm, who: ww.who, char: ww.char, recipe: x.recipes ? undefined : false, dir: x.dir,
          complete: x.complete, turn: x.turn, ask: x.ask });
        J.goal_id = g.id;
        let v = GA.view(g.id);
        while (!v.ended) {
          if (R.stopReq || Date.now() - t0 > JOB_MAX_MIN * 60000) { GA.stop(g.id); if (!R.stopReq) J.error = `stopped after ${JOB_MAX_MIN} minutes`; }
          await new Promise((ok) => setTimeout(ok, x.poll || POLL_MS)); v = GA.view(g.id);
        }
        const gr = grade(job, v, fx && fx.site, project || undefined);
        Object.assign(J, gr, { status: "graded", ok: gr.points === gr.max, said: v.summary || "" });
      } catch (e) { J.status = "failed"; J.error = String((e && e.message) || e); J.checks = (job.checks || []).map((c) => ({ what: c.kind, ok: false, why: "not run" })); }
      J.secs = Math.round((Date.now() - t0) / 1000);
    }
    // the scorecard
    const points = R.jobs.reduce((a, j) => a + (j.points || 0), 0), max = R.jobs.reduce((a, j) => a + (j.max || 0), 0);
    const same = scorecards(x.out).find((s) => s.jobs.join() === R.jobs.map((j) => j.id).join());
    const card = { version: R.version, at: Date.now(), char: R.char, llm: R.llm, recipes: R.recipes, points, max, percent: pct(points, max),
      prev: same ? { file: same.file, version: same.version, percent: same.percent, points: same.points } : null, delta: same ? points - same.points : null,
      jobs: R.jobs.map((j) => ({ id: j.id, title: j.title, goal: j.goal, ok: !!j.ok, points: j.points || 0, max: j.max, secs: j.secs, checks: j.checks, error: j.error || "", said: j.said || "" })) };
    try {
      const D = x.out || OUT(); fs.mkdirSync(D, { recursive: true });
      const base = `${R.version}_${stamp(card.at)}`; fs.writeFileSync(path.join(D, base + ".json"), JSON.stringify(card, null, 1)); fs.writeFileSync(path.join(D, base + ".md"), md(card));
      R.file = base + ".json";
    } catch (e) { R.error = "the scorecard could not be saved - " + e.message; }
    R.points = points; R.max = max; R.percent = card.percent; R.delta = card.delta; R.ended = Date.now();
  })();
  return { id: R.id };
}
function view() { return RUN ? JSON.parse(JSON.stringify(RUN)) : null; }
function stop() { if (!RUN || RUN.ended) return false; RUN.stopReq = true; return true; }

module.exports = { JOB_MAX_MIN, FILE, OUT, load, list, fixture, checkOne, grade, worker, scorecards, readCard, md, run, view, stop };
