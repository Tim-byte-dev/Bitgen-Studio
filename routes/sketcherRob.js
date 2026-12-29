// bitGen Studio — routes/sketcherRob.js (3.572.0): 🧰 Rob Kosmalski, the Sketcher specialist (lib/sketcherRob.js) and his building (lib/robBuild.js). Mounted from routes/index.js.
//   GET  /api/rob                 {name, speaksAs, build} ("" = not made yet; build = what he built last in this project | null)
//   POST /api/rob/ensure          {name?} -> {ok, name, made, llm_file, speaksAs, pack}
//   POST /api/rob/write           {kind, brief, words, was? (a kept build's name), here? [facts], last? {script, errors, faults, facts, changes}, llm} -> {ok, script, plan, errors, tries, from}
//   POST /api/rob/look            {brief, pictures [data URL]} -> {ok, changes, seen}
//   POST /api/rob/keep            the build -> {ok, build}          GET /api/rob/builds -> [{name, title, at, ok}]          GET /api/rob/build?name= | ?id= -> {build}
"use strict";
const express = require("express");
function mount(app) {
  const json = express.json({ limit: "24mb" }), S = () => require("../lib/sketcherRob"), B = () => require("../lib/robBuild"), core = require("../lib/core");
  const bad = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) }), pj = (q) => q.project || undefined;
  const wrap = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { bad(res, e); } };
  app.get("/api/rob", wrap((req, res) => { const n = S().find(pj(req.query)), p = n ? require("../lib/characters").readProfile(n, pj(req.query)) : null; res.json({ name: n, speaksAs: p ? require("../lib/characterMind").speaker(p) : "", build: B().current(core, pj(req.query)) }); }));
  app.post("/api/rob/ensure", json, wrap((req, res) => { const b = req.body || {}, r = S().ensure(pj(b), b.name ? String(b.name).slice(0, 80) : undefined, { speaksAs: b.speaksAs }); res.json({ ok: true, name: r.profile.name, made: r.made, llm_file: r.profile.llm_file || "", speaksAs: (r.profile.bitgen || {}).speaksAs || "", pack: r.pack }); }));
  app.post("/api/rob/write", json, wrap(async (req, res) => {
    const b = req.body || {}, was = b.was ? B().read(core, b.was, pj(b)) : null, kind = b.kind === "change" && was ? "change" : b.kind === "add" ? "add" : "build"; if (!String(b.brief || b.words || "").trim()) throw Object.assign(new Error("say what to build"), { status: 400 });
    const r = await B().write(core, { kind, brief: b.brief, words: b.words, was, here: Array.isArray(b.here) ? b.here : [], last: b.last && b.last.script ? b.last : null, own: B().good(core, pj(b)), llm: b.llm }); res.status(r.ok ? 200 : 502).json(r);
  }));
  app.post("/api/rob/look", json, wrap(async (req, res) => { const b = req.body || {}; res.json(await B().look(core, { brief: b.brief, pictures: b.pictures })); }));
  app.post("/api/rob/keep", json, wrap((req, res) => { const b = req.body || {}; if (!String(b.script || "").trim()) throw Object.assign(new Error("no steps to keep"), { status: 400 }); res.json({ ok: true, build: B().keep(core, b, pj(b)) }); }));
  app.get("/api/rob/builds", wrap((req, res) => res.json({ list: B().list(core, pj(req.query)).map((x) => ({ name: x.name, title: x.title, at: x.at, id: x.id, parts: x.facts.length, ok: !x.faults.length })) })));
  app.get("/api/rob/build", wrap((req, res) => { const q = req.query; res.json({ build: q.id ? B().list(core, pj(q)).find((x) => x.id === q.id) || null : B().read(core, q.name, pj(q)) }); }));
}
module.exports = { mount };
