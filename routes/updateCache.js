// bitGen Studio — the cache cleared after an update (3.257.0), the page's side: lib/updateCache.js. Mounted from routes/index.js.
//   GET /api/update-cache   {cleared: true} + the header Clear-Site-Data: "cache" when settings/last_update.json is 0 (then 1);
//                           else {cleared: false, state: 0 | 1 | null}. static/settingskeep.js asks first thing and reloads once.
"use strict";
const core = require("../lib/core");
const U = require("../lib/updateCache");

function mount(app) {
  try { const r = U.atStart(core.BASE); if (r.updated) console.log(`[update] ${r.from} -> ${r.to}: the cache is cleared at the next page load (settings/last_update.json = 0)`); } catch (e) { /* fine */ }
  app.get("/api/update-cache", (_req, res) => {
    res.set("Cache-Control", "no-store");
    if (!U.pending(core.BASE)) return res.json({ cleared: false, state: U.read(core.BASE) });
    U.cleared(core.BASE);
    res.set("Clear-Site-Data", '"cache"');          // the browser's HTTP cache for bitGen's address (Chromium / Electron, Firefox)
    res.json({ cleared: true, state: 1 });
  });
}

module.exports = { mount };
