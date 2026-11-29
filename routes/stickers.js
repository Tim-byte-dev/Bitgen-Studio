// bitGen Studio — 😀 STICKERS, EMOJI AND GIF OVERLAYS (3.29.0). Mounted by routes/index.js (never server.js); the logic is
// lib/stickers.js, the library is ext/timelinedock/stickers.js.
//
//   GET  /api/stickers                          -> {dir, items: [{name, type, anim, size, mtime, tags}]}   (<projects>/Stickers)
//   GET  /api/stickers/file/:name               -> the file (an SVG can never run script here)
//   POST /api/stickers/import?name=&tags=       raw body -> the item (into the Stickers folder)
//   POST /api/stickers/tags   {name, tags}      -> {name, tags}
//   POST /api/stickers/delete {name}            -> {removed, kept_in}   (Stickers/.deleted)
//   POST /api/stickers/use    {name, secs}      -> {kind: image | video, name, w, h, dur}   (into the project)
//   POST /api/stickers/still?name=              raw PNG (an emoji / a built-in sticker the page drew) -> {kind: "image", name, w, h}
"use strict";
const S = require("../lib/stickers");

function body(req, max) {
  return new Promise((resolve, reject) => {
    const parts = []; let n = 0;
    req.on("data", (c) => { n += c.length; if (n > max) { reject(Object.assign(new Error("the file is too big for a sticker"), { status: 413 })); req.destroy(); return; } parts.push(c); });
    req.on("end", () => resolve(Buffer.concat(parts))); req.on("error", reject);
  });
}
const fail = (res, e) => res.status(e.status || 500).json({ error: e.message });

function mount(app) {
  app.get("/api/stickers", (_req, res) => { try { res.json(S.list()); } catch (e) { fail(res, e); } });
  app.get("/api/stickers/file/:name", (req, res) => {
    try {
      const f = S.filePath(req.params.name);
      res.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src data:");
      res.set("X-Content-Type-Options", "nosniff");
      res.sendFile(f);
    } catch (e) { fail(res, e); }
  });
  app.post("/api/stickers/import", async (req, res) => {
    try { res.json({ ok: true, ...S.importFile(String(req.query.name || "sticker"), await body(req, S.MAX_BYTES + 1), { tags: req.query.tags }) }); } catch (e) { fail(res, e); }
  });
  app.post("/api/stickers/tags", (req, res) => { try { const b = req.body || {}; res.json({ ok: true, ...S.setTags(b.name, b.tags) }); } catch (e) { fail(res, e); } });
  app.post("/api/stickers/delete", (req, res) => { try { res.json({ ok: true, ...S.remove((req.body || {}).name) }); } catch (e) { fail(res, e); } });
  app.post("/api/stickers/use", async (req, res) => { try { const b = req.body || {}; res.json({ ok: true, ...(await S.use(b.name, { secs: b.secs })) }); } catch (e) { fail(res, e); } });
  app.post("/api/stickers/still", async (req, res) => {
    try { res.json({ ok: true, ...S.still(await body(req, S.MAX_BYTES + 1), String(req.query.name || "sticker")) }); } catch (e) { fail(res, e); }
  });
}

module.exports = { mount };
