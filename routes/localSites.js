// routes/localSites.js - 3.440.0 🌐 the project's local websites (lib/localSites.js), mounted from routes/index.js (never server.js):
//   GET  /api/localsites                     the sites [{site, files, pages, updated, url}]
//   GET  /api/localsites/:site/check         a designer's check {ok, pages, problems, url}
//   POST /api/localsites/:site/undo          the last change taken back
//   GET  /api/localsites/:site/<file>        the preview: the site's files as they are (static - a .php page is shown as text, not run)
"use strict";
const path = require("path");
const fs = require("fs");
function mount(app) {
  const S = () => require("../lib/localSites");
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: e.message || String(e) });
  app.get("/api/localsites", (req, res) => { try { res.json({ ok: true, sites: S().list(req.query.project || undefined) }); } catch (e) { send(res, e); } });
  app.get("/api/localsites/:site/check", (req, res) => { try { res.json(S().check(req.params.site, req.query.project || undefined)); } catch (e) { send(res, e); } });
  app.post("/api/localsites/:site/undo", (req, res) => { try { res.json(Object.assign({ ok: true }, S().undo(req.params.site, (req.body || {}).project || undefined))); } catch (e) { send(res, e); } });
  app.get(/^\/api\/localsites\/([^/]+)\/(.+)$/, (req, res) => {
    try {
      const d = S().siteDir(decodeURIComponent(req.params[0])), rel = decodeURIComponent(req.params[1]);
      if (rel.split("/").some((p) => p === ".." || p.startsWith("."))) return res.status(404).end();
      const f = path.resolve(d, rel);
      if (!f.startsWith(path.resolve(d) + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return res.status(404).send("not in the site");
      if (/\.php$/i.test(f)) return res.type("text/plain").send(fs.readFileSync(f, "utf8"));
      res.set("Cache-Control", "no-store").sendFile(f);
    } catch (e) { send(res, e); }
  });
}
module.exports = { mount };
