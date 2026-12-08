/* bitGen Studio — static/updatecache.js (3.257.0): THE CACHE CLEARED AFTER AN UPDATE - the page's side. The FIRST script in the head.
 * Tim: "after bitgen updates clear the cache on restart ... onload if cache is not cleared after an update then clear it ... the cache
 * seems to cause issues after each update". settings/last_update.json (lib/updateCache.js) is 0 after an update until the cache is
 * cleared: the desktop app clears its own before the window opens (electron/main.js); a browser gets it here - one quick request
 * (GET /api/update-cache) answers Clear-Site-Data: "cache" when it is 0 (the server then writes 1), the page's CacheStorage and
 * service workers go too, and the page loads ONCE more, from fresh files. Your settings, theme and layout are not touched. */
(function (root) {
  "use strict";
  var loc = root.location, ss = null;
  try { ss = root.sessionStorage; } catch (e) { ss = null; }
  var r = null;
  try { var x = new XMLHttpRequest(); x.open("GET", "/api/update-cache", false); x.send(null); r = JSON.parse(x.responseText || "{}"); } catch (e) { r = null; }
  root.H3UpdateCache = { answer: r };
  if (!r || !r.cleared) { try { if (ss && r) ss.removeItem("h3.ucReloaded"); } catch (e) { /* fine */ } return; }
  try { if (ss && ss.getItem("h3.ucReloaded")) return; if (ss) { ss.setItem("h3.ucReloaded", "1"); ss.setItem("h3.keptNote", "🧹 bitGen Studio was updated - its cache was cleared so the new version loads clean (settings\\last_update.json)."); } } catch (e) { /* fine */ }
  try { if (root.caches && root.caches.keys) root.caches.keys().then(function (ks) { ks.forEach(function (k) { root.caches.delete(k); }); }); } catch (e) { /* none */ }
  try { if (root.navigator && root.navigator.serviceWorker && root.navigator.serviceWorker.getRegistrations) root.navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (s) { s.unregister(); }); }); } catch (e) { /* none */ }
  root.H3UpdateCache.reloading = true;
  try { console.log("[bitGen] updated - the cache was cleared, loading the new version"); } catch (e) { /* fine */ }
  root.setTimeout(function () { loc.reload(); }, 60);   // a moment for the CacheStorage / service workers to go
})(typeof window !== "undefined" ? window : globalThis);
