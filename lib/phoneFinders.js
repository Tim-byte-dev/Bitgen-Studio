// bitGen Studio — lib/phoneFinders.js (3.402.0): 📟 FINDER PHONES - a second phone running the small native 📟 bitGen Finder app
// (mobile-finder/), each with its OWN key that can do two things only: report where it is and stop its own ring.
// Tim (15 Dec, verbatim): "can you create a small headless app for a second phone that can keep track of it and ring it from the app on
// pc or my galaxy fold z"; 16 Dec his picks: a native Java app, Wi-Fi + relay, rung from the PC's 📱 docker and from the Fold's app.
//   PAIRING    on the PC (this computer only): newCode(name) -> {id: "finder1"…, code (6 digits, 10 minutes, one use), hosts (this PC's
//              Wi-Fi addresses:port)}; on the finder phone, ON THE WI-FI: POST /api/phone/finder/claim {code, name, model} (no key - an
//              open path for the Wi-Fi only, lib/remoteGuard.js) -> {id, secret, rk, away} - 5 wrong codes and every open code dies.
//   ITS KEY    "X-Bitgen-Finder: <id>.<secret>" (secret = 32 random bytes, base64url; only its sha256 is kept here) - check(header)
//              -> the finder id or "". lib/remoteGuard.js lets it through for findOnly paths of ITS OWN id (here / ring/stop), on the
//              Wi-Fi, through the Cloudflare tunnel and through the relay - never anything else, never the 6-hour rule (it can do so little).
//   THE RELAY  rk = its own AES-256-GCM relay key (lib/relayBox.js format, the same as the 📱 app's): lib/relayLink.js tries the app's key,
//              then each finder's; a box opened with a finder's key is answered only for that finder's findOnly paths.
//   forget(id) the key goes (the device's trail with it - lib/phoneFind.js forget).
// Kept in <install>/phone/finders.json (gitignored, never in a zip - /phone/).
// Pure (scripts/test-finder402.js): hashOf, parseHeader, codeOk, nextId.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const CODE_MS = 10 * 60 * 1000, MAX_TRIES = 5, MAX_FINDERS = 8;
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
let DIR = "";
const dir = () => DIR || process.env.BITGEN_PHONE_DIR || path.join(require("./core").BASE, "phone");
const file = () => path.join(dir(), "finders.json");
function load() { try { const j = JSON.parse(fs.readFileSync(file(), "utf8")); return { finders: Array.isArray(j.finders) ? j.finders : [], codes: Array.isArray(j.codes) ? j.codes : [], tries: +j.tries || 0 }; } catch (e) { return { finders: [], codes: [], tries: 0 }; } }
function save(S) { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(file() + ".part", JSON.stringify(S, null, 1)); fs.renameSync(file() + ".part", file()); return S; }

/* ------------------------------ pure ------------------------------ */
const hashOf = (secret) => crypto.createHash("sha256").update(String(secret || "")).digest("hex");
/** "finder2.<secret>" -> {id, secret} | null */
function parseHeader(h) { const m = /^(finder\d{1,3})\.([A-Za-z0-9_-]{30,80})$/.exec(String(h || "").trim()); return m ? { id: m[1], secret: m[2] } : null; }
const codeOk = (c) => /^\d{6}$/.test(String(c || ""));
/** the next free id: finder1, finder2 … */
function nextId(S) { for (let i = 1; i < 1000; i++) { const id = "finder" + i; if (!S.finders.some((f) => f.id === id) && !S.codes.some((c) => c.id === id)) return id; } throw bad("too many finders"); }

/* ------------------------------ the store ------------------------------ */
/** 🖥 ＋ a finder phone (this computer only - the route checks): a code to type on the finder, the PC's Wi-Fi addresses */
function newCode(name, now = Date.now()) {
  const S = load(); S.codes = S.codes.filter((c) => now - c.at < CODE_MS);
  if (S.finders.length >= MAX_FINDERS) throw bad(`${MAX_FINDERS} finder phones at most - forget one first`);
  const id = nextId(S), code = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
  S.codes.push({ id, code, name: clip(name, 60) || "Finder phone", at: now }); S.tries = 0; save(S);
  let hosts = []; try { const R = require("./remote"), port = parseInt(process.env.H3_PORT, 10) || 8311; hosts = R.lanCandidates().map((c) => `${c.ip}:${port}`); } catch (e) { hosts = []; }
  return { id, code, name: S.codes[S.codes.length - 1].name, hosts, expires: now + CODE_MS, remote: (() => { try { return require("./remote").enabled(); } catch (e) { return false; } })() };
}
/** what a finder is told about reaching this PC away from the Wi-Fi: {mode: "relay", url, id} | {mode: "tunnel", url} | null (its own relay key separately) */
function awayInfo() {
  try {
    const A = require("./remoteAway"), m = A.mode();
    if (m === "cloudflare") { const s = require("./cfTunnel").status(); return s.url ? { mode: "tunnel", url: s.url } : null; }
    if (m === "relay") { const r = (require("./core").getConfig().remote || {}).relay || {}; const R = require("./relayLink"); const st = R.status(); return r.id ? { mode: "relay", url: st.url, id: r.id } : null; }
  } catch (e) { /* none */ }
  return null;
}
/** 📟 the finder phone, on the Wi-Fi, with the code -> its key (shown once) */
function claim(b, now = Date.now()) {
  const x = b || {}, S = load(); S.codes = S.codes.filter((c) => now - c.at < CODE_MS);
  if (!codeOk(x.code)) throw bad("the 6-digit code from the PC's 📱 docker");
  const c = S.codes.find((k) => k.code === String(x.code));
  if (!c) {
    S.tries = (S.tries || 0) + 1; if (S.tries >= MAX_TRIES) { S.codes = []; S.tries = 0; save(S); throw bad("too many wrong codes - make a new one on the PC", 403); }
    save(S); throw bad("that code is not right (or older than 10 minutes) - check the PC's 📱 docker", 403);
  }
  const secret = crypto.randomBytes(32).toString("base64url"), rk = require("./relayBox").newKey();
  S.codes = S.codes.filter((k) => k !== c); S.tries = 0;
  S.finders = S.finders.filter((f) => f.id !== c.id).concat([{ id: c.id, name: clip(x.name, 60) || c.name, model: clip(x.model, 80), hash: hashOf(secret), rk, at: now }]);
  save(S);
  try { require("./phoneFind").here(c.id, { sharing: true, name: clip(x.name, 60) || c.name }, now); } catch (e) { /* shows up at its first report */ }
  return { ok: true, id: c.id, name: clip(x.name, 60) || c.name, secret, rk, away: awayInfo() };
}
/** an X-Bitgen-Finder header -> its finder id, or "" */
function check(header) {
  const p = parseHeader(header); if (!p) return "";
  const f = load().finders.find((x) => x.id === p.id); if (!f) return "";
  const a = Buffer.from(hashOf(p.secret)), b2 = Buffer.from(String(f.hash || ""));
  return a.length === b2.length && crypto.timingSafeEqual(a, b2) ? f.id : "";
}
/** [{id, rk}] for lib/relayLink.js */
function relayKeys() { return load().finders.map((f) => ({ id: f.id, rk: f.rk })); }
function list() { return load().finders.map((f) => ({ id: f.id, name: f.name, model: f.model, at: f.at })); }
function forget(id) { const S = load(), n = S.finders.length; S.finders = S.finders.filter((f) => f.id !== id); save(S); return { ok: S.finders.length < n }; }
/** the paths a finder may call: its own check-in and stopping its own ring */
function allowed(id, method, p) {
  const u = String(p || "").split("?")[0];
  return String(method || "").toUpperCase() === "POST" && (u === `/api/phone/${id}/here` || u === `/api/phone/${id}/ring/stop`);
}
module.exports = { CODE_MS, MAX_TRIES, MAX_FINDERS, hashOf, parseHeader, codeOk, nextId, newCode, claim, check, relayKeys, list, forget, allowed, awayInfo, setDir: (d) => { DIR = d || ""; } };
