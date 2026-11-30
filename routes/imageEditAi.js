/* bitGen Studio — the image editor's server side for IMAGE-EDITOR-GAP Round 1 item 4 (3.48.0, lib/imageEditAi.js).
 * Mounted from routes/index.js BEFORE the global 100 KB json parser (the layers' pictures are bigger) - never server.js.
 *
 *   POST /api/imageedit/layernames        {layers: [{id, data: "data:image/png;base64,…"}]} -> {names: [{id, name}]}
 *                                         (🧹 Layer Cleanup - the local vision model names each layer)
 *   POST /api/imageedit/c2pa?ext=png&ai=1&title=…   the picture's bytes -> the same picture with 🔏 Content Credentials
 *   POST /api/imageedit/depth             the picture's bytes -> its depth (PNG, 16 bits over R / G) for ✨ Relight (3.52.0);
 *                                         409 {need: "look_depth"} while the depth model is not installed
 *   POST /api/imageedit/assist            {ask, state, commands, filters, adjust} -> {reply, steps} (3.55.0, ✨ the editor
 *                                         assistant - lib/editorAssist.js, the local LLM)
 *   3.57.0 (Round 3 item 11) 📷 CAMERA RAW (lib/rawImage.js, the 📷 RAW files add-on - lib/rawAddon.js):
 *   GET  /api/imageedit/raw/status        {installed, note, ext} (static/needinstall.js's "raw" part, pcraw.js)
 *   POST /api/imageedit/raw/open?name=…   the RAW file's bytes -> {id, name, info: {w, h, shot: {mul, kelvin, tint}, meta}, thumb};
 *                                         409 {need: "raw"} while rawpy is not installed, 422 = LibRaw cannot read it
 *   GET  /api/imageedit/raw/thumb?id=…    the camera's own preview inside the file (JPEG / PNG)
 *   POST /api/imageedit/raw/develop       {id, opts} -> the developed PNG (X-Raw-Meta: {w, h, gain, mul, opts})
 *   POST /api/imageedit/raw/wb            {id, x, y} -> {mul, kelvin, tint} (🎯 the white balance from a neutral spot)
 *   POST /api/imageedit/raw/close         {id} - the temp copy removed */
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
  const R = () => require("../lib/rawImage");
  app.get("/api/imageedit/raw/status", (req, res) => {
    try { res.json(Object.assign({ ok: true, ext: R().EXT }, require("../lib/rawAddon").status())); } catch (e) { fail(res, e); }
  });
  app.post("/api/imageedit/raw/open", express.raw({ type: () => true, limit: 400 * 1024 * 1024 + 1024 }), async (req, res) => {
    try { res.json(Object.assign({ ok: true }, await R().open(req.body, String((req.query || {}).name || "")))); } catch (e) { fail(res, e); }
  });
  app.get("/api/imageedit/raw/thumb", (req, res) => {
    try { const t = R().thumb(String((req.query || {}).id || "")); res.set("Content-Type", t.type); res.send(t.buffer); } catch (e) { fail(res, e); }
  });
  app.post("/api/imageedit/raw/develop", express.json({ limit: "64kb" }), async (req, res) => {
    try {
      const b = req.body || {}, r = await R().develop(String(b.id || ""), b.opts || {});
      res.set("X-Raw-Meta", JSON.stringify(r.meta)); res.set("Content-Type", "image/png"); res.send(r.png);
    } catch (e) { fail(res, e); }
  });
  app.post("/api/imageedit/raw/wb", express.json({ limit: "16kb" }), async (req, res) => {
    try { const b = req.body || {}; res.json(Object.assign({ ok: true }, await R().wbPick(String(b.id || ""), b.x, b.y))); } catch (e) { fail(res, e); }
  });
  app.post("/api/imageedit/raw/close", express.json({ limit: "16kb" }), (req, res) => {
    try { res.json({ ok: true, closed: R().close(String((req.body || {}).id || "")) }); } catch (e) { fail(res, e); }
  });
  app.post("/api/imageedit/depth", express.raw({ type: () => true, limit: 64 * 1024 * 1024 + 1024 }), async (req, res) => {
    try { res.set("Content-Type", "image/png"); res.send(await A().depthImage(req.body)); } catch (e) { res.removeHeader("Content-Type"); fail(res, e); }
  });
}

module.exports = { mount };
