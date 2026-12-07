// routes/settingsKeep.js — 3.247.0: your settings, theme and layout kept in settings\kept (lib/settingsKeep.js). Mounted from
// routes/index.js before the 100 KB json parser (the page's storage can be a few MB) - never server.js.
//   GET  /api/settings-kept                 the status {saved, keys, frozen, armed, dir}
//   GET  /api/settings-kept/boot?have=0|1   a page starting (static/settingskeep.js, a sync request before anything reads storage)
//   POST /api/settings-kept/save            {storage} (also sendBeacon text/plain when the page closes)
//   POST /api/settings-kept/arm | /fresh    ↺ Load my last settings (the next start) | ✓ Keep the fresh layout
"use strict";
function mount(app) {
  const express = require("express");
  const core = require("../lib/core"), K = require("../lib/settingsKeep");
  const fail = (res, e) => res.status(e.status || 500).json({ error: String((e && e.message) || e) });
  const body = (req) => { const b = req.body; if (typeof b === "string") { try { return JSON.parse(b); } catch { return {}; } } return b || {}; };
  app.get("/api/settings-kept", (req, res) => { try { res.json(K.status(core.BASE)); } catch (e) { fail(res, e); } });
  app.get("/api/settings-kept/boot", (req, res) => { try { res.set("Cache-Control", "no-store"); res.json(K.boot(core.BASE, String(req.query.have) === "1")); } catch (e) { fail(res, e); } });
  app.post("/api/settings-kept/save", express.json({ limit: "12mb" }), express.text({ limit: "12mb", type: "text/plain" }), (req, res) => {
    try { res.json(K.save(core.BASE, body(req).storage)); } catch (e) { fail(res, e); }
  });
  app.post("/api/settings-kept/arm", (req, res) => { try { res.json(K.arm(core.BASE)); } catch (e) { fail(res, e); } });
  app.post("/api/settings-kept/fresh", (req, res) => { try { res.json(K.keepFresh(core.BASE)); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
