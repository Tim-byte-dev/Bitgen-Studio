/* bitGen Studio — the image editor's server side for IMAGE-EDITOR-GAP Round 1 item 4 (3.48.0, lib/imageEditAi.js).
 * Mounted from routes/index.js BEFORE the global 100 KB json parser (the layers' pictures are bigger) - never server.js.
 *
 *   POST /api/imageedit/layernames        {layers: [{id, data: "data:image/png;base64,…"}]} -> {names: [{id, name}]}
 *                                         (🧹 Layer Cleanup - the local vision model names each layer)
 *   POST /api/imageedit/c2pa?ext=png&ai=1&title=…   the picture's bytes -> the same picture with 🔏 Content Credentials
 *   POST /api/imageedit/depth             the picture's bytes -> its depth (PNG, 16 bits over R / G) for ✨ Relight (3.52.0);
 *                                         409 {need: "look_depth"} while the depth model is not installed
 *   POST /api/imageedit/assist            {ask, state, commands, filters, adjust} -> {reply, steps} (3.55.0, ✨ the editor
 *                                         assistant - lib/editorAssist.js, the local LLM) */
"use strict";
const express = require("express");

function mount(app) {
  const A = () => require("../lib/imageEditAi");
  const fail = (res, e) => res.status(e.status || 500).json(Object.assign({ ok: false, error: e.message || String(e) }, e.need ? { need: e.need } : {}));
  app.post("/api/imageedit/layernames", express.json({ limit: "120mb" }), async (req, res) => {
    try { res.json({ ok: true, names: await A().nameLayers((req.body || {}).layers) }); } catch (e) { fail(res, e); }
  });
  app.post("/api/imageedit/c2pa", express.raw({ type: () => true, limit: 64 * 1024 * 1024 + 1024 }), async (req, res) => {
    try {
      const q = req.query || {}, ext = String(q.ext || "png").toLowerCase();
      const r = await A().signImage(req.body, ext, { ai: q.ai === "1" || q.ai === "true", title: String(q.title || "").slice(0, 120) });
      res.set("Content-Type", ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png");
      res.set("X-C2PA-Test-Signer", r.test ? "1" : "0");
      res.send(r.buffer);
    } catch (e) { fail(res, e); }
  });
  app.post("/api/imageedit/assist", express.json({ limit: "4mb" }), async (req, res) => {
    try { res.json(Object.assign({ ok: true }, await require("../lib/editorAssist").plan(req.body || {}))); } catch (e) { fail(res, e); }
  });
  app.post("/api/imageedit/depth", express.raw({ type: () => true, limit: 64 * 1024 * 1024 + 1024 }), async (req, res) => {
    try { res.set("Content-Type", "image/png"); res.send(await A().depthImage(req.body)); } catch (e) { res.removeHeader("Content-Type"); fail(res, e); }
  });
}

module.exports = { mount };
