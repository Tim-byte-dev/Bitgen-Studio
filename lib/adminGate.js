// bitGen Studio — lib/adminGate.js (3.184.0): IS THIS PC SIGNED IN TO THE bitGen COMMUNITY AS AN ADMIN? (3.185.0: … OR A TESTER?)
//
// Tim (verbatim): "maybe hide uncensored models from dl, if user adds them to their folder on their own then use them. Au has
// strict laws . if user logs into community as admin then show the uncensored models".
//
//   The community server's "me" answers {user, admin: bool} (community/API.md); this keeps that answer for 10 minutes per
//   sign-in token (signed out / another account = asked again), so a synchronous list (Settings ▸ Add-ons) can read it.
//   refresh(force)  -> Promise<bool>   asks the server (signed out = false at once; no answer = false)
//   isAdmin()       -> bool            the kept answer (stale or none = false, and a refresh started in the background)
//   isTester()      -> bool            3.185.0: a tester (admins are testers) - the updater follows main, not stable (lib/updater.js)
//   set(v, tester) / clear()           tests
"use strict";
const TTL = 10 * 60 * 1000;
let kept = null;                                  // {admin, tester, token, at}
let busy = null;
const C = () => require("./community");
const tokenNow = () => { try { return C().token() || ""; } catch (e) { return ""; } };
const fresh = (t) => !!(kept && kept.token === t && Date.now() - kept.at < TTL);
async function refresh(force) {
  const t = tokenNow();
  if (!t) { kept = { admin: false, tester: false, token: "", at: Date.now() }; return false; }
  if (!force && fresh(t)) return kept.admin;
  if (busy) return busy;
  busy = (async () => {
    let admin = false, tester = false;
    try { const j = await C().call("me", {}); admin = !!(j && j.ok !== false && j.admin === true); tester = admin || !!(j && j.ok !== false && j.tester === true); } catch (e) { admin = false; }
    kept = { admin, tester, token: tokenNow(), at: Date.now() };
    return admin;
  })().finally(() => { busy = null; });
  return busy;
}
function isAdmin() {
  const t = tokenNow();
  if (fresh(t)) return kept.admin;
  if (t) refresh().catch(() => {});
  return false;
}
function isTester() {
  const t = tokenNow();
  if (fresh(t)) return !!kept.tester;
  if (t) refresh().catch(() => {});
  return false;
}
/** 3.185.0: the kept answer about testing (a refresh first, at most ms) -> bool */
async function testerNow(ms) {
  try { await Promise.race([refresh(), new Promise((r) => setTimeout(r, ms || 4000))]); } catch (e) { /* as kept */ }
  return isTester();
}
/** 3.185.0: a "me" answer seen elsewhere (lib/community.js call) - kept as the newest */
function note(j) { if (j && j.ok !== false) kept = { admin: j.admin === true, tester: j.admin === true || j.tester === true, token: tokenNow(), at: Date.now() }; }
function set(v, tester) { kept = { admin: !!v, tester: !!v || !!tester, token: tokenNow(), at: Date.now() }; }
function clear() { kept = null; }
module.exports = { TTL, refresh, isAdmin, isTester, testerNow, note, set, clear };
