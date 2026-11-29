// bitGen Studio — routes/mediaFind.js (3.35.0): 🔎 AI search of all media + ★ ratings / 🏷 tags / smart bins.
// lib/mediaIndex.js (the index + the ✨ describe job), lib/mediaSearch.js (the query), lib/smartBins.js. Mounted by
// routes/index.js (never server.js). The page: static/mediafind.js (the Assets dock).
//   GET  /api/mediafind/status             {total, described, pending, rated, tagged, tags, vision, asr, running}
//   GET  /api/mediafind/vision             {installed}   (static/needinstall.js's "vision" part asks here)
//   GET  /api/mediafind/search?q=&limit=   {results: [{key, src, kind, name, score, cover, hits, snippet, rating, flag,
//                                           tags, auto, mtime, scope, desc}], total}
//   GET  /api/mediafind/meta?keys=k1,k2    {items: [entry]}
//   POST /api/mediafind/meta {keys, rating, flag, tags, add, remove}   -> {ok, items}
//   POST /api/mediafind/index {keys, force, vision, words}             -> {id}   (409 while one runs)
//   GET  /api/mediafind/index/:id          {state, step, done, total, log, result, error}
//   POST /api/mediafind/index/:id/cancel
//   GET  /api/mediafind/bins               {bins}       POST /api/mediafind/bins {name, q} -> {bin}
//   POST /api/mediafind/bins/:id {name, q} -> {bin}     DELETE /api/mediafind/bins/:id
"use strict";
const I = require("../lib/mediaIndex");
const Q = require("../lib/mediaSearch");
const B = require("../lib/smartBins");
const fail = (res, e) => res.status((e && e.status) || 500).json({ error: String((e && e.message) || e) });

let lastId = "";
async function visionInstalled() {
  try { if (await require("../lib/gpuSplit").llmTarget("vlm")) return true; } catch { /* local */ }
  try { return require("../lib/captioner").scan(require("../lib/core")).length > 0; } catch { return false; }
}
function results(q, limit) {
  const all = I.entries();
  const by = new Map(all.map((e) => [e.key, e]));
  const hits = Q.search(all, q, { limit: Math.max(1, Math.min(1000, parseInt(limit, 10) || 300)) });
  return { total: all.length, results: hits.map((h) => {
    const e = by.get(h.key) || {};
    return Object.assign({}, h, { rating: e.rating, flag: e.flag, tags: e.tags, auto: e.auto, mtime: e.mtime, scope: e.scope, desc: e.desc ? e.desc.slice(0, 600) : "" });
  }) };
}

function mount(app) {
  const J = require("express").json({ limit: "1mb" });
  app.get("/api/mediafind/status", async (_req, res) => {
    try {
      let asr = false;
      try { asr = !!(await require("../lib/asr").status()).installed; } catch { asr = false; }
      let running = "";
      try { if (lastId && I.job(lastId).state === "running") running = lastId; } catch { /* gone */ }
      res.json(Object.assign({ ok: true }, I.stats(), { vision: await visionInstalled(), asr, running }));
    } catch (e) { fail(res, e); }
  });
  app.get("/api/mediafind/vision", async (_req, res) => res.json({ installed: await visionInstalled() }));
  app.get("/api/mediafind/search", (req, res) => {
    try { res.json(Object.assign({ ok: true, q: String(req.query.q || "") }, results(String(req.query.q || ""), req.query.limit))); } catch (e) { fail(res, e); }
  });
  app.get("/api/mediafind/meta", (req, res) => {
    try {
      const want = new Set(String(req.query.keys || "").split(",").filter(Boolean));
      res.json({ ok: true, items: I.entries().filter((e) => !want.size || want.has(e.key)) });
    } catch (e) { fail(res, e); }
  });
  app.post("/api/mediafind/meta", J, (req, res) => {
    try { const b = req.body || {}; res.json(I.setMeta(b.keys, { rating: b.rating, flag: b.flag, tags: b.tags, add: b.add, remove: b.remove })); } catch (e) { fail(res, e); }
  });
  app.post("/api/mediafind/index", J, (req, res) => {
    try {
      const b = req.body || {};
      const r = I.start({ keys: Array.isArray(b.keys) ? b.keys.map(String) : null, force: !!b.force, vision: b.vision !== false, words: b.words !== false });
      lastId = r.id;
      res.json({ ok: true, id: r.id });
    } catch (e) { fail(res, e); }
  });
  app.get("/api/mediafind/index/:id", (req, res) => { try { res.json(I.job(req.params.id)); } catch (e) { fail(res, e); } });
  app.post("/api/mediafind/index/:id/cancel", (req, res) => { try { res.json(I.cancel(req.params.id)); } catch (e) { fail(res, e); } });
  app.get("/api/mediafind/bins", (_req, res) => { try { res.json({ ok: true, bins: B.list() }); } catch (e) { fail(res, e); } });
  app.post("/api/mediafind/bins", J, (req, res) => { try { res.json({ ok: true, bin: B.add(req.body || {}) }); } catch (e) { fail(res, e); } });
  app.post("/api/mediafind/bins/:id", J, (req, res) => { try { res.json({ ok: true, bin: B.update(req.params.id, req.body || {}) }); } catch (e) { fail(res, e); } });
  app.delete("/api/mediafind/bins/:id", (req, res) => { try { res.json(B.remove(req.params.id)); } catch (e) { fail(res, e); } });
}
module.exports = { mount, results };
