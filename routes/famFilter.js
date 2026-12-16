// bitGen Studio — routes/famFilter.js (2.788.0): Basic Settings' Override lists filtered by the prompt docker's styles
// (lib/famFilter.js, static/famfilter.js).
//   POST /api/famfilter {image: <image style id>, video: <video style id>, files: [{cat, name}]}
//        -> {rules: {image, video}, info: {"<cat>|<name>": {family, category}}}
//        rules: famFilter.rule (families [] = no filter - no style picked, a custom architecture); info: each file's
//        family + type from the 🧩 Model manager's cards, else its name (5000 files at most)
//   3.408.1 POST /api/famfilter/stylefor {kind, card: {family, category, name, place}, current} -> famFilter.styleFor: the prompt docker
//        style that suits a model (the 🧩 Model manager's ☑ Override picks it)
"use strict";
const FF = require("../lib/famFilter");

function styleOf(kind, id) {
  if (!id) return null;
  try {
    const C = require("../lib/core"), S = require("../lib/styles");
    return S.read(C.STYLES_DIR, kind).find((s) => s && (s.id === id || s.name === id)) || null;
  } catch { return null; }
}

function mount(app) {
  app.post("/api/famfilter/stylefor", (req, res) => {
    try {
      const b = req.body || {}, kind = b.kind === "video" ? "video" : "image", c = b.card || {};
      const C = require("../lib/core"), S = require("../lib/styles");
      const card = { family: String(c.family || "").slice(0, 40), category: String(c.category || "").slice(0, 40), name: String(c.name || "").slice(0, 300), place: String(c.place || "local").slice(0, 20) };
      res.json(Object.assign({ ok: true, kind }, FF.styleFor(S.read(C.STYLES_DIR, kind), card, kind, String(b.current || ""))));
    } catch (e) { res.status(500).json({ ok: false, error: String(e.message || e) }); }
  });
  app.post("/api/famfilter", (req, res) => {
    try {
      const b = req.body || {};
      const rules = { image: FF.rule(styleOf("image", String(b.image || "")), "image"),
                      video: FF.rule(styleOf("video", String(b.video || "")), "video") };
      const files = (Array.isArray(b.files) ? b.files : []).slice(0, 5000);
      const info = {};
      if (files.length) {
        const cards = FF.cards(), invs = FF.invs();
        for (const f of files) {
          if (!f || !f.name) continue;
          const k = String(f.cat || "") + "|" + String(f.name);
          if (!info[k]) info[k] = FF.info(String(f.cat || ""), String(f.name), cards, invs);
        }
      }
      res.json({ rules, info });
    } catch (e) { res.status(500).json({ error: String(e.message || e) }); }
  });
}
module.exports = { mount, styleOf };
