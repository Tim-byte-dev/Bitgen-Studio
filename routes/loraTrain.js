// bitGen Studio — routes/loraTrain.js (2.520.0): the 🎓 LoRA trainer docker (lib/loraTrain.js, lora_worker.py).
// Mounted from routes/index.js (never server.js).
//   GET    /api/loratrain                        {presets, defaults, optimizers, aitk: {ready, dir}, jobs, captioning, gpu}
//   POST   /api/loratrain/job        {settings}  save a job (new or changed)          DELETE /api/loratrain/job/:name
//   GET    /api/loratrain/dataset/:name          [{file, caption, size}]
//   POST   /api/loratrain/dataset/:name/add?file=<name>   body = the picture (raw)  -> {file}
//   POST   /api/loratrain/dataset/:name/from     {names}  pictures from the gallery / the Image assets
//   POST   /api/loratrain/dataset/:name/caption  {file, caption}
//   DELETE /api/loratrain/dataset/:name/:file
//   POST   /api/loratrain/dataset/:name/autocaption {overwrite}   GET /api/loratrain/captioning
//   GET    /api/loratrain/img/:name/:file        a dataset picture     GET /api/loratrain/sample/:name/:file  a sample
//   GET    /api/loratrain/yaml/:name             {yaml, custom}       POST /api/loratrain/yaml/:name {yaml} ("" = back to generated)
//   POST   /api/loratrain/start/:name            queue the run -> {job}     POST /api/loratrain/install -> {job}
//   GET    /api/loratrain/export/:name           the job as a .zip (config.yaml + dataset) for another machine
//   3.496.0: POST /api/loratrain/check/:name -> {ok, checks} (🩺 the job read by the installed ai-toolkit itself) ·
//   POST /api/loratrain/aitk {dir} ("" = <app>/ai-toolkit) · POST /api/loratrain/aitk/recheck (lib/aitkFind.js)
//   2.521.0 FINE-TUNES (lib/fineTune.js): POST /api/loratrain/install {engine: "unsloth"} · GET/POST /api/loratrain/chat/:name
//   [{messages}] (an LLM job's examples) · POST /api/loratrain/chat/:name/import?file=&replace=1  body = JSONL / JSON / CSV text
//   · 2.585.0 GET / DELETE /api/loratrain/prefs/:name  an LLM job's preference pairs (DPO / ORPO)
//   · GET /api/loratrain/bases  ComfyUI's checkpoints + diffusion models · POST /api/loratrain/merge/:name {cat, base, strength, out}
"use strict";
const fs = require("fs");
const path = require("path");
const LT = require("../lib/loraTrain");
const FTM = require("../lib/fineTune");

function mount(app) {
  const express = require("express");
  const core = require("../lib/core");
  // 3.500.1 (Tim: "lora still doesn't start training - EBADF: bad file descriptor, write"): an error that is not one of ours (no status - a
  // file system / system error) says WHERE it happened (the first app frame of its stack) and its syscall + path, so the next report finds it
  const whereOf = (e) => { const fr = String((e && e.stack) || "").split("\n").slice(1).map((l) => l.trim()).find((l) => /[\\/](lib|routes|misc)[\\/]/.test(l)) || "";
    const m = /[\\/]((?:lib|routes|misc)[\\/][^:()]+):(\d+)/.exec(fr); return m ? m[1].replace(/\\/g, "/") + ":" + m[2] : ""; };
  const fail = (res, e) => { const st = e && e.status, w = !st ? whereOf(e) : "";
    if (!st) { try { console.error("[loratrain] " + ((e && e.stack) || e)); } catch (er) { /* no console (the desktop app) */ } }
    res.status(st || 500).json({ error: String((e && e.message) || e) + (w ? " (at " + w + (e.syscall ? ", " + e.syscall : "") + (e.path ? " " + e.path : "") + ")" : "") }); };
  const wrap = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { fail(res, e); } };
  app.get("/api/loratrain", wrap((_req, res) => {
    let gpu = null;
    try { const p = require("../lib/setupGpu").detect(); gpu = p.main ? { name: p.main.name, vram_gb: p.vram_gb } : null; } catch { gpu = null; }
    res.json({ presets: LT.allPresets(), table_from: require("../lib/aitkModels").load(require("../lib/aitkFind").dirFast()).from, defaults: LT.DEFAULTS, optimizers: LT.OPTIMIZERS, aitk: LT.aitk(), orphan: require("../lib/trainRoom").orphan(core), outputs_dir: core.pDir("output"), jobs: LT.list(), captioning: LT.captionState(),
      loras_dir: LT.lorasDir(), gpu, kinds: LT.KINDS, ft: FTM.FT, quants: FTM.QUANTS, unsloth: FTM.unsloth(), vision_instruction: FTM.VISION_INSTRUCTION, subjects: require("../lib/trainSubjects").LIST });
  }));
  app.post("/api/loratrain/job", wrap((req, res) => res.json({ ok: true, settings: LT.save((req.body || {}).settings || {}), jobs: LT.list() })));
  app.delete("/api/loratrain/job/:name", wrap((req, res) => res.json({ ok: LT.remove(req.params.name), jobs: LT.list() })));
  app.get("/api/loratrain/dataset/:name", wrap((req, res) => res.json(LT.dataset(req.params.name))));
  app.post("/api/loratrain/dataset/:name/add", express.raw({ type: () => true, limit: "512mb" }),   // 3.496.0: clips
    wrap((req, res) => res.json({ ok: true, file: LT.addImage(req.params.name, String(req.query.file || "image.png"), req.body) })));
  app.post("/api/loratrain/dataset/:name/from", wrap((req, res) => {
    const b = req.body || {}, added = [];
    // the gallery's pictures (output/, final/, the project folder) and the Image assets
    const pd = core.projDir(core.getProject());
    const dirs = [core.pDir("output"), path.join(pd, "final"), pd, core.pDir("images")];
    for (const n of (Array.isArray(b.names) ? b.names : []).slice(0, 200)) {
      const base = path.basename(String(n));
      const f = dirs.map((d) => path.join(d, base)).find((p) => fs.existsSync(p));
      if (!f || !LT.IMG_EXT.test(f)) continue;
      added.push(LT.addImage(req.params.name, path.basename(f), fs.readFileSync(f)));
    }
    res.json({ ok: true, added });
  }));
  app.post("/api/loratrain/dataset/:name/caption", wrap((req, res) => res.json({ ok: LT.setCaption(req.params.name, (req.body || {}).file, (req.body || {}).caption) })));
  app.delete("/api/loratrain/dataset/:name/:file", wrap((req, res) => res.json({ ok: LT.removeImage(req.params.name, req.params.file) })));
  app.post("/api/loratrain/dataset/:name/autocaption", wrap(async (req, res) => res.json(await LT.autoCaption(req.params.name, !!(req.body || {}).overwrite))));
  app.get("/api/loratrain/captioning", wrap((_req, res) => res.json(LT.captionState())));
  // 3.507.0: a sample prompt's reference pictures (lib/trainRefs.js), picked in the Open dialog
  const TR = require("../lib/trainRefs");
  app.post("/api/loratrain/ref/:name", wrap((req, res) => { const d = LT.jobDir(req.params.name); if (!fs.existsSync(d)) return res.status(404).json({ error: "no such job" });
    res.json({ files: ((req.body || {}).paths || []).slice(0, 3).map((p) => { if (!TR.IMG.test(String(p))) { const e = new Error("a reference picture is a png, jpg or webp"); e.status = 400; throw e; } return TR.addRef(d, String(p), fs.readFileSync(String(p))); }) }); }));
  app.get("/api/loratrain/ref/:name/:file", wrap((req, res) => { const f = path.join(TR.refsDir(LT.jobDir(req.params.name)), path.basename(req.params.file)); if (!TR.IMG.test(f) || !fs.existsSync(f)) return res.status(404).end(); res.sendFile(f); }));
  app.get("/api/loratrain/img/:name/:file", wrap((req, res) => {
    const f = path.join(LT.dsDir(req.params.name), path.basename(req.params.file));   // 3.497.0: the dataset the job trains on
    if (!LT.MEDIA_EXT.test(f) || !fs.existsSync(f)) return res.status(404).end();
    res.sendFile(f);
  }));
  app.get("/api/loratrain/sample/:name/:file", wrap((req, res) => {
    const n = LT.cleanName(req.params.name);
    const f = path.join(LT.jobDir(n), "output", n, "samples", path.basename(req.params.file));
    if (!fs.existsSync(f)) return res.status(404).end();
    res.sendFile(f);
  }));
  app.get("/api/loratrain/yaml/:name", wrap((req, res) => res.json(LT.yamlFor(req.params.name, { generated: req.query.generated === "1" }))));
  app.post("/api/loratrain/yaml/:name", wrap((req, res) => res.json({ ok: true, custom: LT.setYaml(req.params.name, (req.body || {}).yaml) })));
  app.post("/api/loratrain/start/:name", wrap((req, res) => res.json(LT.start(req.params.name, { fresh: req.query.fresh === "1" || !!(req.body || {}).fresh }))));   // 3.498.0: 🧹 Start fresh
  app.post("/api/loratrain/orphan/stop", wrap((_req, res) => res.json({ ok: require("../lib/trainRoom").stopOrphan(core) })));   // 3.505.0
  app.get("/api/loratrain/log/:name", wrap((req, res) => {   // 3.504.0: the last run's whole log (lib/trainRoom.js)
    const l = require("../lib/trainRoom").last(LT.jobDir(LT.cleanName(req.params.name)));
    if (!l) return res.status(404).json({ error: "no run of this job has a log yet" });
    res.type("text/plain; charset=utf-8").send(fs.readFileSync(l.file, "utf8") + (l.app.length ? "\n--- the app's own crash log ---\n" + l.app.join("\n") + "\n" : ""));
  }));
  app.post("/api/loratrain/check/:name", wrap(async (req, res) => res.json(await LT.check(req.params.name))));
  app.post("/api/loratrain/aitk", wrap((req, res) => res.json(require("../lib/aitkFind").setDir((req.body || {}).dir))));
  app.post("/api/loratrain/aitk/recheck", wrap((_req, res) => res.json(require("../lib/aitkFind").recheck())));
  app.post("/api/loratrain/install", wrap((req, res) => res.json(LT.install(String((req.body || {}).engine || "")))));
  app.get("/api/loratrain/chat/:name", wrap((req, res) => (req.query.file ? res.type("application/x-ndjson").sendFile(FTM.chatFile(LT.jobDir(req.params.name)), { dotfiles: "allow" }) : res.json(FTM.readChat(LT.jobDir(req.params.name))))));
  app.post("/api/loratrain/chat/:name", express.json({ limit: "64mb" }), wrap((req, res) => {
    const d = LT.jobDir(req.params.name); if (!fs.existsSync(d)) return res.status(404).json({ error: "no such job" });
    res.json({ ok: true, examples: FTM.writeChat(d, Array.isArray(req.body) ? req.body : (req.body || {}).chats) });
  }));
  app.post("/api/loratrain/chat/:name/import", express.text({ type: () => true, limit: "64mb" }), wrap((req, res) => {
    const d = LT.jobDir(req.params.name); if (!fs.existsSync(d)) return res.status(404).json({ error: "no such job" });
    res.json(Object.assign({ ok: true }, FTM.importChat(d, typeof req.body === "string" ? req.body : "", String(req.query.file || ""), req.query.replace === "1")));
  }));
  // 2.585.0: an LLM job's PREFERENCE PAIRS (dataset/prefs.jsonl - DPO / ORPO; 🔁 Compare LLMs fills them)
  app.get("/api/loratrain/prefs/:name", wrap((req, res) => res.json(FTM.readPrefs(LT.jobDir(req.params.name)))));
  app.delete("/api/loratrain/prefs/:name", wrap((req, res) => res.json({ ok: true, prefs: FTM.writePrefs(LT.jobDir(req.params.name), []) })));
  app.get("/api/loratrain/bases", wrap((_req, res) => res.json(FTM.bases())));
  app.post("/api/loratrain/merge/:name", wrap((req, res) => {
    const n = LT.cleanName(req.params.name), d = LT.jobDir(n);
    const s = LT.normalize(Object.assign(JSON.parse(fs.existsSync(path.join(d, "job.json")) ? fs.readFileSync(path.join(d, "job.json"), "utf8") : "{}"), { name: n }));
    if (s.kind !== "lora") return res.status(400).json({ error: "only a picture LoRA is baked into a checkpoint" });
    res.json(FTM.merge(n, d, s, req.body || {}));
  }));
  app.get("/api/loratrain/export/:name", wrap((req, res) => {
    const z = LT.exportZip(req.params.name);
    res.set("Content-Type", "application/zip");
    res.set("Content-Disposition", `attachment; filename="${z.name}"`);
    res.send(z.data);
  }));
}
module.exports = { mount };
