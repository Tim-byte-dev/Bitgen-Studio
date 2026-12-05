// bitGen Studio — lib/adminGate.js (3.184.0): IS THIS PC SIGNED IN TO THE bitGen COMMUNITY AS AN ADMIN?
//
// Tim (verbatim): "maybe hide uncensored models from dl, if user adds them to their folder on their own then use them. Au has
// strict laws . if user logs into community as admin then show the uncensored models".
//
//   The community server's "me" answers {user, admin: bool} (community/API.md); this keeps that answer for 10 minutes per
//   sign-in token (signed out / another account = asked again), so a synchronous list (Settings ▸ Add-ons) can read it.
//   refresh(force)  -> Promise<bool>   asks the server (signed out = false at once; no answer = false)
//   isAdmin()       -> bool            the kept answer (stale or none = false, and a refresh started in the background)
//   set(v) / clear()                   tests
"use strict";
const TTL = 10 * 60 * 1000;
let kept = null;                                  // {admin, token, at}
let busy = null;
const C = () => require("./community");
const tokenNow = () => { try { return C().token() || ""; } catch (e) { return ""; } };
const fresh = (t) => !!(kept && kept.token === t && Date.now() - kept.at < TTL);
async function refresh(force) {
  const t = tokenNow();
  if (!t) { kept = { admin: false, token: "", at: Date.now() }; return false; }
  if (!force && fresh(t)) return kept.admin;
  if (busy) return busy;
  busy = (async () => {
    let admin = false;
    try { const j = await C().call("me", {}); admin = !!(j && j.ok !== false && j.admin === true); } catch (e) { admin = false; }
    kept = { admin, token: tokenNow(), at: Date.now() };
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
function set(v) { kept = { admin: !!v, token: tokenNow(), at: Date.now() }; }
function clear() { kept = null; }
module.exports = { TTL, refresh, isAdmin, set, clear };
