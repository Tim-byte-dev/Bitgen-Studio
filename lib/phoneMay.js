// bitGen Studio — lib/phoneMay.js (3.605.0): WHAT A PAIRED PHONE MAY CALL - A LIST OF WHAT IS ALLOWED, EVERYTHING ELSE IS NOT.
//
// An audit Tim had made (2 Jan 2027, BG-A01 "Fix remote API authorization"), proved on the running app: with a paired phone's key
//   GET  /api/config   gave every saved API key, open;
//   POST /API/Config   or /api/config/ changed the programs the studio runs - the list of what a phone may NOT do (lib/localGuard.js, 2.926.0)
//                      compared letter by letter, Express does not care about capitals or a last slash;
//   and of the 1,100 addresses only 11 were on that list: every docker added since was open to the phone.
// So the other way round: the addresses the 📱 app and the browser page really use, method by method, compared exactly (an odd spelling is
// simply not on the list). A new address is closed to the phone until it is written here. scripts/test-phonemay605.js reads the app's own
// code (mobile/www, static/remote.html) and says when it calls something that is not here.
//   phoneMay(method, path)   pure
"use strict";
const N = "[^/]+";                                       // one part of an address
const LIST = {
  GET: ["/remote", "/outputs/" + N, "/passets/(images|video|sound)/" + N,                       // pictures, films and sounds of the open project
    "/api/remote/(me|hello|status)", "/api/remote/lanpair/" + N, "/api/app/(info|update|files|apk)", "/api/comfy/status", "/api/jobs", "/api/jobs/" + N, "/api/outputs",
    "/api/pdf/file/" + N, "/api/voice/stream", "/api/voice/stream/" + N, "/api/characters/voice/" + N, "/api/assistant", "/api/quick/history", "/api/calendar/events",
    "/api/mail/accounts", "/api/mail/" + N + "/(list|message)", "/api/inv/sets", "/api/inv/" + N, "/api/inv/" + N + "/list", "/api/phone", "/api/phone/app/logs/since"],
  POST: ["/api/remote/(pair|upload|chat|voice|lanpair)", "/api/app/(song|video|voice|wake|refs)", "/api/passets", "/api/timeestimate", "/api/comfy/ensure", "/api/genmusic", "/api/genimage", "/api/jobs/" + N + "/cancel",
    "/api/voice/stream/open", "/api/voice/stream/" + N, "/api/voice/stream/" + N + "/close", "/api/characters/speak", "/api/characters/voice/" + N + "/design", "/api/quick/talk", "/api/assistant/(ensure|decide)",
    "/api/calendar/(parse|event)", "/api/calendar/event/delete", "/api/mail/" + N + "/(sync|flags|draft|send)", "/api/mail/" + N + "/ai/reply", "/api/inv/" + N + "/list", "/api/maps/nav",
    "/api/phone/app/(here|logs)", "/api/phone/app/ring/stop", "/api/phone/" + N + "/ring"],
};
const RE = {}; for (const m of Object.keys(LIST)) RE[m] = LIST[m].map((p) => new RegExp("^" + p.replace(/\./g, "\\.") + "$"));
function phoneMay(method, p) {
  const m = String(method || "GET").toUpperCase(), u = String(p || ""); if (/[\\\0]|%2f|%5c|%2e|\/\.{1,2}(\/|$)/i.test(u)) return false;      // no way to step out of a part
  return (RE[m === "HEAD" ? "GET" : m] || []).some((re) => re.test(u));
}
module.exports = { phoneMay, LIST };
