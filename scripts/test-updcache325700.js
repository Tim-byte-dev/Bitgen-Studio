#!/usr/bin/env node
/* bitGen Studio 3.257.0 - the cache cleared after an update: settings/last_update.json (lib/updateCache.js) - 0 written by an update
 * (lib/updater.js, or a new version at the start), the desktop app's own clear (a faked session: HTTP / code / shader /
 * CacheStorage / service workers, never the storage) then 1; the page's request (routes/updateCache.js) answers Clear-Site-Data
 * "cache" once; the wiring; the website's note (a reply to "Updating issues"). */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const U = require("../lib/updateCache.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
(async () => {
  const B = fs.mkdtempSync(path.join(os.tmpdir(), "uc3257-"));
  fs.writeFileSync(path.join(B, "package.json"), JSON.stringify({ version: "3.257.0" }));
  check("no file = nothing to do (null, not pending)", U.read(B) === null && !U.pending(B));
  U.updated(B);
  check("an update: settings/last_update.json holds the one value 0 -> pending", fs.readFileSync(path.join(B, "settings", "last_update.json"), "utf8").trim() === "0" && U.pending(B));
  const calls = [], ses = { defaultSession: { clearCache: async () => calls.push("cache"), clearCodeCaches: async () => calls.push("code"), clearStorageData: async (o) => calls.push("storage:" + o.storages.join("+")) } };
  const r = await U.clearSession(B, ses);
  check("the desktop app's clear: the HTTP cache, compiled code, shader cache + CacheStorage + service workers - NOT local storage - then 1",
    r.cleared && calls.join() === "cache,code,storage:shadercache+cachestorage+serviceworkers" && !calls.join().includes("localstorage") && U.read(B) === 1 && fs.readFileSync(path.join(B, "settings", "last_update.json"), "utf8").trim() === "1", { r, calls });
  const again = await U.clearSession(B, ses);
  check("…cleared once: a second start leaves the cache alone", again.cleared === false && calls.length === 3);
  fs.writeFileSync(path.join(B, "settings", "last_update.json"), '{"cleared": 0}');
  check("{\"cleared\": 0} is read too", U.pending(B));
  U.cleared(B);
  fs.mkdirSync(path.join(B, "settings", "kept"), { recursive: true }); fs.writeFileSync(path.join(B, "settings", "kept", "kept.json"), JSON.stringify({ version: "3.256.0" }));
  const s1 = U.atStart(B);
  check("atStart: a version other than the kept settings' (an update by git pull / a new zip / the installer) -> 0", s1.updated && s1.from === "3.256.0" && s1.to === "3.257.0" && U.pending(B), s1);
  fs.writeFileSync(path.join(B, "settings", "kept", "kept.json"), JSON.stringify({ version: "3.257.0" })); U.cleared(B);
  check("…the same version: nothing", !U.atStart(B).updated && U.read(B) === 1);
  // the route over HTTP: a pending 0 answers Clear-Site-Data "cache" once
  const express = require("express"), core = require("../lib/core.js"), was = core.BASE; let app, srv;
  try {
    core.BASE = B; U.updated(B);
    app = express(); require("../routes/updateCache.js").mount(app); srv = await new Promise((ok) => { const s = app.listen(0, "127.0.0.1", () => ok(s)); });
    const url = "http://127.0.0.1:" + srv.address().port + "/api/update-cache";
    const a = await fetch(url), aj = await a.json(), b = await fetch(url), bj = await b.json();
    check("GET /api/update-cache: 0 -> {cleared: true} + Clear-Site-Data: \"cache\" (no-store), the file now 1; next time nothing, no header",
      aj.cleared === true && a.headers.get("clear-site-data") === '"cache"' && /no-store/.test(a.headers.get("cache-control")) && bj.cleared === false && !b.headers.get("clear-site-data") && U.read(B) === 1, { aj, bj });
  } catch (e) { fail++; console.log("FAIL: the route - " + e.message); }
  finally { if (srv) srv.close(); core.BASE = was; }
  const UP = read("lib", "updater.js"), RI = read("routes", "index.js"), IX = read("static", "index.html"), EM = read("electron", "main.js"), SV = read("misc", "server.js"), PG = read("static", "updatecache.js");
  check("wiring: the updater writes 0 when files changed; routes/updateCache mounted (not server.js); the page's FIRST script is updatecache.js (reloads once, CacheStorage + service workers too); the desktop app clears before its window",
    /require\("\.\/updateCache"\)\.updated\(/.test(UP) && /require\("\.\/updateCache"\)\.mount\(app\)/.test(RI) && !/updateCache/.test(SV)
    && IX.indexOf('<script src="/static/updatecache.js">') > 0 && IX.indexOf('<script src="/static/updatecache.js">') < IX.indexOf('<script src="/static/safelayout.js">')
    && /loc\.reload\(\)/.test(PG) && /h3\.ucReloaded/.test(PG) && /caches\.delete/.test(PG) && /unregister/.test(PG)
    && EM.indexOf("UC.clearSession(ROOT, session)") > EM.indexOf("await startServer()") && EM.indexOf("UC.clearSession(ROOT, session)") < EM.indexOf("createWindow();\n  }"));
  const N = JSON.parse(read("community", "notes", "updating-issues-cache.json"));
  check("the website: a note that REPLIES to the \"Updating issues\" discussion (help), saying clearing the cache fixes it before 3.257.0 and how",
    N.reply_to === "Updating issues" && N.category === "help" && /^[a-z0-9-]{3,30}$/.test(N.key) && N.lines.join("\n").length < 8000 && /3\.257\.0/.test(N.lines.join(" ")) && /clear/i.test(N.lines.join(" ")) && /Ctrl\+Shift\+R/.test(N.lines.join(" ")));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
