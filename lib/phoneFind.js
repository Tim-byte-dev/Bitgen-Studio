// bitGen Studio — lib/phoneFind.js (3.398.0): 📱 WHERE ARE MY PHONES - their positions, the trail, 🔔 ring.
//
// Tim (15 Dec, verbatim): "can we use this api to build a gps/find my phone inside bitgen as well?" - his answers: where's my phone,
// ring it, the location trail, a map docker for routes; the phone reports in the background too; the map = OSM or Google, his pick.
// Then: "can you create a small headless app for a second phone that can keep track of it and ring it from the app on pc or my galaxy
// fold z" - so DEVICES from the start: "app" = the paired 📱 bitGen app (3.398.0); finder phones come in 3.400.0.
//   A DEVICE      {id, name, kind: app | finder, sharing, last: {lat, lng, acc, at, battery, charging, bg}, ring: {on, since, by},
//                 ask (a fresh position wanted since), seen}
//   CHECK-IN      here(id, body) from the phone: its position (or none - only "I'm alive"); the answer says whether to ring and
//                 how soon to report again (5 s while ringing / asked, else 60 s).
//   THE TRAIL     every position kept 30 days (config.phone.keepDays), thinned: a point within 25 m and 10 minutes of the last
//                 one only moves the last one's time. Kept on this PC only: <install>/phone/devices.json (gitignored).
//   AWAY          findOnly(method, path): the two calls a lost phone may still make through the relay / tunnel after the 6 hours
//                 away (lib/relayLink.js, lib/remoteGuard.js) - its check-in and stopping its own ring. Nothing else.
// Pure (scripts/test-phone398.js): cleanFix, thin, findOnly, ageText, distM, nextEvery, cleanState.
"use strict";
const fs = require("fs");
const path = require("path");

const KEEP_DAYS = 30, THIN_M = 25, THIN_MS = 10 * 60 * 1000, MAX_TRAIL = 20000, RELAY_DAYS = 14;
function bad(msg, status) { return Object.assign(new Error(msg), { status: status || 400 }); }
const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const ID = /^[a-z][a-z0-9_-]{0,30}$/;

/* ------------------------------ pure ------------------------------ */
/** a position from a phone -> {lat, lng, acc, at, battery?, charging?, bg?} or null (no position) - throws on nonsense */
function cleanFix(b, now) {
  const o = b || {};
  if (o.lat == null && o.lng == null) return null;
  const lat = Number(o.lat), lng = Number(o.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw bad("lat / lng are numbers on the earth");
  const at = Number.isFinite(Number(o.at)) && Number(o.at) > 1e12 && Number(o.at) <= now + 60000 ? Math.round(Number(o.at)) : now;
  const out = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, acc: Number.isFinite(Number(o.acc)) ? Math.max(0, Math.round(Number(o.acc))) : null, at };
  if (Number.isFinite(Number(o.battery))) out.battery = Math.max(0, Math.min(100, Math.round(Number(o.battery))));
  if (o.charging != null) out.charging = !!o.charging;
  if (o.bg != null) out.bg = !!o.bg;
  return out;
}
/** metres between two points (haversine) */
function distM(a, b) {
  const R = 6371000, r = (d) => (d * Math.PI) / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** the trail with one more point: near the last one (25 m, 10 min) = the last one's time moves on (t2); older than keepDays dropped */
function thin(trail, p, now, keepDays) {
  const T = (Array.isArray(trail) ? trail : []).filter((x) => x && now - x.at < (keepDays || KEEP_DAYS) * 864e5);
  const last = T[T.length - 1];
  if (last && p.at >= last.at && distM(last, p) < THIN_M && p.at - last.at < THIN_MS) { last.t2 = p.at; return T; }
  if (last && p.at >= last.at && distM(last, p) < THIN_M && last.t2 && p.at - last.t2 < THIN_MS) { last.t2 = p.at; return T; }
  T.push({ lat: p.lat, lng: p.lng, acc: p.acc, at: p.at });
  return T.length > MAX_TRAIL ? T.slice(-MAX_TRAIL) : T;
}
/** the only calls a phone may make through the relay / Cloudflare after 6 hours away (a lost phone still reports and can be hushed) */
const findOnly = (method, p) => String(method || "").toUpperCase() === "POST" && /^\/api\/phone\/[a-z][a-z0-9_-]{0,30}\/(here|ring\/stop)(\?.*)?$/.test(String(p || ""));
/** "just now" / "4 min ago" / "3 h ago" / "2 days ago" */
function ageText(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 172800 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago";
}
/** how soon the phone reports again (seconds): ringing or asked 5, else 60 */
const nextEvery = (dev, now) => (dev.ring && dev.ring.on) || (dev.ask && now - dev.ask < 3 * 60 * 1000) ? 5 : 60;
function cleanState(s) {
  const o = s && typeof s === "object" ? s : {}, out = { devices: {} };
  for (const [id, d] of Object.entries(o.devices || {})) {
    if (!ID.test(id) || !d || typeof d !== "object") continue;
    out.devices[id] = { id, name: clip(d.name, 60) || (id === "app" ? "📱 bitGen app" : id), kind: d.kind === "finder" ? "finder" : "app", sharing: d.sharing !== false,
      last: d.last && Number.isFinite(d.last.lat) ? d.last : null, ring: d.ring && d.ring.on ? { on: true, since: +d.ring.since || 0, by: clip(d.ring.by, 40) } : { on: false },
      ask: +d.ask || 0, seen: +d.seen || 0, trail: Array.isArray(d.trail) ? d.trail.filter((x) => x && Number.isFinite(x.lat) && Number.isFinite(x.lng) && Number.isFinite(x.at)) : [] };
  }
  return out;
}

/* ------------------------------ the store ------------------------------ */
let DIR = "";
const dir = () => DIR || path.join(require("./core").BASE, "phone");
const file = () => path.join(dir(), "devices.json");
function load() { try { return cleanState(JSON.parse(fs.readFileSync(file(), "utf8"))); } catch (e) { return cleanState({}); } }
function save(S) { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(file() + ".part", JSON.stringify(S)); fs.renameSync(file() + ".part", file()); return S; }
function cfg() { try { const c = require("./core").getConfig() || {}; const p = c.phone || {}; return { keepDays: Math.max(1, Math.min(365, +p.keepDays || KEEP_DAYS)), trail: p.trail !== false }; } catch (e) { return { keepDays: KEEP_DAYS, trail: true }; } }
function devOf(S, id, make) {
  if (!ID.test(String(id || ""))) throw bad("which phone?");
  if (!S.devices[id]) { if (!make) throw bad("no phone " + id + " yet - it shows up when it first reports", 404); S.devices[id] = cleanState({ devices: { [id]: { kind: id === "app" ? "app" : "finder" } } }).devices[id]; }
  return S.devices[id];
}
/** a device's view (no full trail - since = how far back, ms) */
function devView(d, now, since) {
  const t = since ? d.trail.filter((x) => now - (x.t2 || x.at) <= since) : [];
  return { id: d.id, name: d.name, kind: d.kind, sharing: d.sharing, last: d.last, age: d.last ? ageText(now - d.last.at) : "", ring: d.ring, asked: !!d.ask && now - d.ask < 3 * 60 * 1000,
    seen: d.seen, trail: t, points: d.trail.length };
}
/** the phone reports: its position (or none) -> {ring, every} */
function here(id, b, now = Date.now()) {
  const S = load(), d = devOf(S, id, true), body = b || {};
  const fix = cleanFix(body, now);
  if (body.sharing != null) d.sharing = !!body.sharing;
  if (body.name) d.name = clip(body.name, 60);
  d.seen = now;
  if (fix && d.sharing) { d.last = fix; if (cfg().trail) d.trail = thin(d.trail, fix, now, cfg().keepDays); d.ask = 0; }
  if (!d.sharing) { d.last = null; d.trail = []; }   // turned off on the phone: nothing of where it was stays here
  save(S);
  return { ring: !!d.ring.on, every: nextEvery(d, now), sharing: d.sharing };
}
function ring(id, on, by, now = Date.now()) {
  const S = load(), d = devOf(S, id, false);
  d.ring = on ? { on: true, since: now, by: clip(by, 40) || "the PC" } : { on: false };
  if (on) d.ask = now;
  save(S); return devView(d, now, 0);
}
function ask(id, now = Date.now()) { const S = load(), d = devOf(S, id, false); d.ask = now; save(S); return devView(d, now, 0); }
function rename(id, name) { const S = load(), d = devOf(S, id, false); d.name = clip(name, 60) || d.name; save(S); return devView(d, Date.now(), 0); }
function clearTrail(id) { const S = load(), d = devOf(S, id, false); const n = d.trail.length; d.trail = []; save(S); return { cleared: n }; }
function forget(id) { const S = load(); devOf(S, id, false); delete S.devices[id]; save(S); return { ok: true }; }
function view(sinceMs, now = Date.now()) {
  const S = load();
  return { devices: Object.values(S.devices).map((d) => devView(d, now, sinceMs)).sort((a, b) => (a.id === "app" ? -1 : b.id === "app" ? 1 : a.name < b.name ? -1 : 1)), keepDays: cfg().keepDays };
}
/** should lib/relayLink.js keep asking the relay after the 6 hours (a phone shares its position, heard of in the last 14 days)? */
function wantsRelay(now = Date.now()) { return Object.values(load().devices).some((d) => d.sharing && d.seen && now - d.seen < RELAY_DAYS * 864e5); }
/** the route from home (or another place) to a phone - lib/maps.js, with its line to draw */
async function routeTo(id, o) {
  const S = load(), d = devOf(S, id, false);
  if (!d.last) throw bad(d.name + " has not reported where it is yet");
  return require("./maps").route({ from: (o && o.from) || "home", to: d.last.lat + "," + d.last.lng, mode: (o && o.mode) || "drive" }, {});
}
module.exports = { KEEP_DAYS, THIN_M, THIN_MS, cleanFix, distM, thin, findOnly, ageText, nextEvery, cleanState, here, ring, ask, rename, clearTrail, forget, view, wantsRelay, routeTo,
  setDir: (d) => { DIR = d || ""; } };
