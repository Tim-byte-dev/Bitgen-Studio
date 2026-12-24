// bitGen Studio — routes/mossLayout.js (3.536.0): 🧭 a picture from the image editor's shapes (lib/mossLayout.js). Mounted from routes/index.js right before POST
// /api/genimage (never server.js).
//   POST /api/genimage  {…, layout: {caption, items}}   the layout becomes the prompt MOSS-Image reads, in the pixels of this render; another style = refused in words
//                        {…, regions}             the editor's 🔲 Zones (▦ Regional prompt, one pass) on a MOSS-Image style: its own layout, not areas
//   POST /api/moss/layout/words {layout, llm_file}      ✨ the short words written out by the LLM -> {ok, caption, items: [words]}
"use strict";
const express = require("express");
function mount(app) {
  const ML = require("../lib/mossLayout"), json = express.json({ limit: "512kb" });
  app.post("/api/genimage", (req, res, next) => {
    const b = req.body || {}, zones = b.layout === undefined && Array.isArray(b.regions) && b.regions.length ? ML.ofRegions(b.regions, b.prompt) : null; if (b.layout === undefined && !zones) return next();
    const l = zones || ML.clean(b.layout); if (!l) return res.status(400).json({ error: "the layout has no box with words to it" });
    let style = null; try { style = require("../lib/styles").byId(require("../lib/core").STYLES_DIR, String(b.style_id || "")); } catch (e) { style = null; }
    if (zones) { if (!ML.fits(style)) return next(); delete b.regions; }
    else if (!ML.fits(style)) return res.status(400).json({ error: `"${(style && style.name) || "this style"}" does not read a layout - pick a MOSS-Image style (Settings ▸ Add-ons ▸ MOSS-Image)` });
    const px = (v, d) => Math.max(256, Math.min(4096, Math.round((parseInt(v, 10) || d || 1024) / 16) * 16));
    b.width = px(b.width, style.width); b.height = px(b.height, style.height); b.prompt = ML.prompt(l, b.width, b.height);
    // temporary LoRAs of another model family (Basic Settings' are for the style in the prompt docker) do not ride on MOSS-Image
    if (Array.isArray(b.extra_loras) && b.extra_loras.length) { try { b.extra_loras = require("../lib/characterLoras").fitting(b.extra_loras, style, "image").loras; } catch (e) { /* as they are */ } }
    delete b.layout; next();
  });
  app.post("/api/moss/layout/words", json, async (req, res) => { const b = req.body || {}; try { res.json(Object.assign({ ok: true }, await ML.words(require("../lib/core"), b.layout, { llm_file: String(b.llm_file || "") }))); } catch (e) { res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) }); } });
}
module.exports = { mount };
