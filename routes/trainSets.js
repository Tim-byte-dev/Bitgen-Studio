// bitGen Studio — routes/trainSets.js (3.497.0): the trainer's DATASETS on their own (lib/trainSets.js) + the ✨ captioner pick
// (lib/captionUse.js). Tim (22 Dec): "no job yet + pictures should create a dataset not job. allow user to open and edit saved
// datasets" + "add a dropdown to dataset to choose the llm/vllm to use to autocaption. allow user to stop autocaptioning".
//   GET    /api/trainsets                          {sets: [{ref, kind, name, label, count, captioned}], captioners: [...], use}
//   POST   /api/trainsets            {name}        ＋ a new dataset -> {ref, sets}
//   POST   /api/trainsets/folder     {path}        3.519.0: 📂 a folder on this PC (or an ai-toolkit) as dataset(s), where it is -> {refs, sets}
//   POST   /api/trainsets/remove     {ref}         🗑 a ds: dataset (moved into datasets/.removed/); a dir: one is only taken off the list
//   POST   /api/trainsets/rename     {ref, name}   3.500.0: ✏ a ds: dataset renamed (its folder moved; its jobs follow) -> {ref, jobs, sets}
//   GET    /api/trainsets/files?ref=               [{file, caption, size, kind}]
//   POST   /api/trainsets/add?ref=&file=   body = the picture / clip (raw) -> {file}
//   POST   /api/trainsets/from   {ref, names}      pictures from the gallery / Image assets
//   POST   /api/trainsets/caption {ref, file, caption}
//   POST   /api/trainsets/drop    {ref, file}      ✕ a picture out (moved into the dataset's .removed/)
//   GET    /api/trainsets/file?ref=&file=          the picture / clip itself
//   POST   /api/trainsets/autocaption {ref, overwrite, use, job}   ✨ (job = a training job whose trigger / instruction apply)
//   POST   /api/trainsets/autocaption/stop          ⏹    GET /api/trainsets/captioning  the state
//   POST   /api/trainsets/use {use}                 the captioner kept for next time
"use strict";
const fs = require("fs");
const path = require("path");

function mount(app, ctx) {
  const express = require("express");
  const T = require("../lib/trainSets");
  const U = require("../lib/captionUse");
  const core = (ctx && ctx.core) || require("../lib/core");
  const wrap = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { res.status(e.status || 500).json({ error: String((e && e.message) || e) }); } };
  const useNow = () => U.migrate(core, String(((core.getConfig() || {}).loratrain || {}).caption_use || ""));
  app.get("/api/trainsets", wrap((_req, res) => res.json({ sets: T.sets(), captioners: U.options(core), use: useNow(), aitk_sets: T.R.aitkSets() })));
  app.post("/api/trainsets/folder", express.json(), wrap((req, res) => { const refs = T.addFolder((req.body || {}).path); res.json({ refs, sets: T.sets() }); }));
  app.post("/api/trainsets", express.json(), wrap((req, res) => { const ref = T.create((req.body || {}).name); res.json({ ref, sets: T.sets() }); }));
  app.post("/api/trainsets/remove", express.json(), wrap((req, res) => res.json({ ok: T.drop((req.body || {}).ref), sets: T.sets() })));
  app.post("/api/trainsets/rename", express.json(), wrap((req, res) => { const b = req.body || {}, ref = T.rename(b.ref, b.name);
    res.json({ ok: true, ref, jobs: ref !== b.ref ? require("../lib/loraTrain").retarget(b.ref, ref) : [], sets: T.sets() }); }));
  // 3.515.0: {job} its own pictures moved to datasets/<job> -> {ref, sets}
  app.post("/api/trainsets/share", express.json(), wrap((req, res) => { const ref = require("../lib/loraTrain").toShared((req.body || {}).job); res.json({ ok: true, ref, sets: T.sets(), jobs: require("../lib/loraTrain").list() }); }));
  app.get("/api/trainsets/files", wrap((req, res) => res.json(T.files(String(req.query.ref || "")))));
  app.post("/api/trainsets/add", express.raw({ type: () => true, limit: "512mb" }),
    wrap((req, res) => res.json({ ok: true, file: T.add(String(req.query.ref || ""), String(req.query.file || "image.png"), req.body) })));
  app.post("/api/trainsets/from", express.json(), wrap((req, res) => {
    const b = req.body || {}, added = [];
    const pd = core.projDir(core.getProject());
    const dirs = [core.pDir("output"), path.join(pd, "final"), pd, core.pDir("images")];
    for (const n of (Array.isArray(b.names) ? b.names : []).slice(0, 300)) {
      const base = path.basename(String(n));
      const f = dirs.map((d) => path.join(d, base)).find((p) => fs.existsSync(p));
      if (!f || !T.IMG.test(f)) continue;
      added.push(T.add(String(b.ref || ""), base, fs.readFileSync(f)));
    }
    res.json({ added });
  }));
  // 3.507.0: an edit model's before pictures (lib/trainRefs.js). paths = picked in the Open dialog; file = the picture they belong to, "" = each
  // goes to the dataset picture of its name
  const TR = require("../lib/trainRefs");
  app.post("/api/trainsets/before", express.json(), wrap((req, res) => {
    const b = req.body || {}, dir = T.dirOf(b.ref), names = T.files(b.ref).map((x) => x.file), added = [], no = [];
    for (const p of (Array.isArray(b.paths) ? b.paths : []).slice(0, 500)) {
      const f = b.file || TR.match(String(p), names);
      if (!f) { no.push(path.basename(String(p)) + ": no picture of that name in the dataset"); continue; }
      try { if (!TR.IMG.test(String(p))) throw new Error("not a png, jpg or webp"); TR.set(dir, f, fs.readFileSync(String(p)), String(p), 0, +b.max || 3); added.push(f); } catch (e) { no.push(path.basename(String(p)) + ": " + e.message); }
    }
    res.json({ added, no });
  }));
  app.post("/api/trainsets/before/drop", express.json(), wrap((req, res) => { const b = req.body || {}; res.json({ ok: TR.unset(T.dirOf(b.ref), String(b.file || ""), +b.slot || 1) }); }));
  app.get("/api/trainsets/before", wrap((req, res) => {
    const l = TR.list(T.dirOf(String(req.query.ref || "")))[path.basename(String(req.query.file || "")).replace(/\.[^.]+$/, "")], k = Math.max(1, Math.min(3, +req.query.slot || 1));
    if (!l || !l[k - 1]) return res.status(404).end();
    res.sendFile(path.join(TR.slotDir(T.dirOf(String(req.query.ref)), k), l[k - 1]), { dotfiles: "allow" });
  }));
  app.post("/api/trainsets/caption", express.json(), wrap((req, res) => { const b = req.body || {}; T.setCaption(b.ref, b.file, b.caption); res.json({ ok: true }); }));
  app.post("/api/trainsets/drop", express.json(), wrap((req, res) => { const b = req.body || {}; res.json({ ok: T.remove(b.ref, b.file) }); }));
  app.get("/api/trainsets/file", wrap((req, res) => {
    const p = T.filePath(String(req.query.ref || ""), String(req.query.file || ""));
    if (!p) return res.status(404).end();
    res.sendFile(p);
  }));
  app.post("/api/trainsets/autocaption", express.json(), wrap((req, res) => {
    const b = req.body || {};
    const use = b.use !== undefined ? String(b.use || "") : useNow();
    const o = { overwrite: !!b.overwrite, use };
    if (b.job) {   // a job's trigger word / a vision job's instruction
      try {
        const LT = require("../lib/loraTrain");
        const s = LT.normalize(JSON.parse(fs.readFileSync(path.join(LT.jobDir(b.job), "job.json"), "utf8")));
        if (s.kind === "vision") Object.assign(o, { prompt: s.instruction, max_tokens: 400 });
        else { if (s.trigger && s.trigger_in_captions) o.trigger = s.trigger; o.prompt = require("../lib/trainSubjects").ask(s.subject); }   // 3.515.0: a style is not described like a person
      } catch { /* no such job - captions as they are */ }
    }
    res.json(T.autoCaption(String(b.ref || ""), o));
  }));
  app.post("/api/trainsets/autocaption/stop", wrap((_req, res) => res.json(T.stopCaption())));
  app.get("/api/trainsets/captioning", wrap((_req, res) => res.json(T.state())));
  app.post("/api/trainsets/use", express.json(), wrap((req, res) => {
    const c = core.getConfig() || {};
    c.loratrain = Object.assign({}, c.loratrain || {}, { caption_use: String((req.body || {}).use || "").slice(0, 600) });
    core.setConfig(c);
    res.json({ use: c.loratrain.caption_use });
  }));
}

module.exports = { mount };
