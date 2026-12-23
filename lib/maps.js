// bitGen Studio — lib/maps.js (3.395.0): 🗺 ROUTES, DISTANCES, TRAVEL TIMES AND BUSES for the characters that may use the internet (Sam).
//
// Tim (15 Dec, verbatim): "can we give same access to google maps and my location from pc or phone when remote to find distance, best
// route etc. bus timetables etc". His answers: BOTH - always a 🗺 Open in Google Maps link (no key), and with his Google Routes API key
// (Settings ▸ General ▸ 🗺 Maps, off by default) the character also gets the numbers itself; buses through Google's transit routing;
// "my location" = the phone's GPS when he asks from the phone, else his saved home / work address on the PC (a PC has no GPS).
//
//   settings()  config.maps = {home, work, google: {on, key}}  - the key encrypted in settings/keys.json (lib/secrets.js maps.google.key)
//   view() / save(b)                       for the Settings box (the key never goes back to the page - only its last 4)
//   mapsUrl({from, to, mode})              https://www.google.com/maps/dir/?api=1&origin=&destination=&travelmode=  (Maps URLs - no key;
//                                          no origin = Google Maps uses where the device is)                                       (pure)
//   placeOf(word, ctx)                     "home" / "work" -> the saved address; "here" / "me" / "my location" -> the phone's position
//                                          (ctx.loc) or, with none, home; anything else as typed                                    (pure)
//   route({from, to, mode, when, arrive}, ctx) -> {from, to, mode, url, summary, distance, duration, legs, via, note}
//          with the key: Routes API computeRoutes (POST https://routes.googleapis.com/directions/v2:computeRoutes, X-Goog-Api-Key,
//          X-Goog-FieldMask - the Essentials fields only: no traffic-aware routing, so a route is billed as Compute Routes Essentials,
//          10,000 free a month as checked 15 Dec 2026); TRANSIT gives the bus / light rail legs (line, headsign, stop, time, stops)
//          without: the link alone and a note that the numbers need the key
//   TOOL                                   the tool loop's maps_route (lib/llmAgent.js shape: risk read, about, args, run)
//   locLine(loc) / contextNote(ctx)        what the character is told about where Tim is                                         (pure)
// Nothing here stores where Tim is: a phone position rides along with that one question only.
"use strict";
const MODES = { drive: "DRIVE", driving: "DRIVE", car: "DRIVE", walk: "WALK", walking: "WALK", bike: "BICYCLE", bicycle: "BICYCLE", bicycling: "BICYCLE", cycle: "BICYCLE",
  transit: "TRANSIT", bus: "TRANSIT", train: "TRANSIT", "light rail": "TRANSIT", tram: "TRANSIT", "public transport": "TRANSIT" };
const URL_MODE = { DRIVE: "driving", WALK: "walking", BICYCLE: "bicycling", TRANSIT: "transit" };
const ENDPOINT = "https://routes.googleapis.com/directions/v2:computeRoutes";
const FIELDS = ["routes.distanceMeters", "routes.duration", "routes.localizedValues", "routes.description", "routes.warnings",
  "routes.legs.steps.travelMode", "routes.legs.steps.transitDetails", "routes.legs.steps.distanceMeters", "routes.legs.steps.staticDuration",
  "routes.polyline.encodedPolyline"].join(",");   // 3.398.0: the line to draw on 🗺 the map (still Compute Routes Essentials)
// 3.400.0: 🧭 the turn-by-turn fields - only when the 📱 app follows a route (lib/mapsNav.js); not Pro / Enterprise triggers on Google's
// SKU page (checked 15 Dec 2026), so still Compute Routes Essentials
const STEP_FIELDS = ["routes.legs.steps.navigationInstruction", "routes.legs.steps.polyline.encodedPolyline", "routes.legs.steps.startLocation", "routes.legs.steps.endLocation"].join(",");
/** 3.398.0: the map in bitGen (📱 Phone docker, 🗺 routes): OpenStreetMap (no key) or Google (Maps JavaScript API, the same key) */
const ENGINES = ["osm", "google"];
const FETCH = { fn: null };   // tests put their own here
function bad(msg, status) { return Object.assign(new Error(msg), { status: status || 400 }); }
const core = () => require("./core");
const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

/* ------------------------------ settings ------------------------------ */
function settings() {
  const m = (core().getConfig().maps) || {}, g = m.google || {};
  return { home: clip(m.home, 200), work: clip(m.work, 200), google: { on: !!g.on, key: String(g.key || "") }, engine: ENGINES.includes(m.engine) ? m.engine : "osm" };
}
function view() { const s = settings(); return { home: s.home, work: s.work, engine: s.engine, google: { on: s.google.on, hasKey: !!s.google.key, tail: s.google.key ? s.google.key.slice(-4) : "" } }; }
function save(b) {
  const c = core().getConfig(), m = c.maps = Object.assign({ google: {} }, c.maps || {});
  m.google = Object.assign({}, m.google);
  if (b.home != null) m.home = clip(b.home, 200);
  if (b.work != null) m.work = clip(b.work, 200);
  if (b.googleOn != null) m.google.on = !!b.googleOn;
  if (b.engine != null) { if (!ENGINES.includes(b.engine)) throw bad("the map is osm or google"); m.engine = b.engine; }
  if (b.googleKey != null) m.google.key = String(b.googleKey).trim().replace(/[^\x21-\x7e]/g, "").slice(0, 200);
  core().setConfig(c);
  return view();
}

/* ------------------------------ pure ------------------------------ */
/** "bus" / "walking" / "drive" … -> DRIVE | WALK | BICYCLE | TRANSIT (default DRIVE) */
const modeOf = (m) => MODES[String(m || "").toLowerCase().trim()] || (/^(DRIVE|WALK|BICYCLE|TRANSIT)$/.test(String(m || "")) ? String(m) : "DRIVE");
const isLatLng = (v) => !!v && typeof v === "object" && Number.isFinite(+v.lat) && Number.isFinite(+v.lng) && Math.abs(+v.lat) <= 90 && Math.abs(+v.lng) <= 180;
const latLngText = (v) => (+v.lat).toFixed(6) + "," + (+v.lng).toFixed(6);
/** a place as the character wrote it -> {address} | {latLng} | null (empty) */
function placeOf(word, ctx) {
  const c = ctx || {}, w = clip(word, 200), k = w.toLowerCase().replace(/[.!?]+$/, "");
  if (!w) return null;
  if (/^(home|my home|my house|my place)$/.test(k)) return c.home ? { address: c.home, said: "home" } : { missing: "home" };
  if (/^(work|my work|the office|my office|college|the college)$/.test(k)) return c.work ? { address: c.work, said: "work" } : { missing: "work" };
  if (/^(here|me|my location|where i am|current location|my position|i am)$/.test(k)) {
    if (isLatLng(c.loc)) return { latLng: { lat: +c.loc.lat, lng: +c.loc.lng }, said: "where you are" };
    return c.home ? { address: c.home, said: "home (no phone position)" } : { missing: "here" };
  }
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(w);
  if (m && isLatLng({ lat: m[1], lng: m[2] })) return { latLng: { lat: +m[1], lng: +m[2] }, said: w };
  return { address: w, said: w };
}
const urlPart = (p) => (!p ? "" : p.latLng ? latLngText(p.latLng) : p.address);
/** Google Maps URLs - a route for Google Maps (the app on a phone) - no key */
function mapsUrl(o) {
  const q = ["api=1"], from = urlPart(o.from), to = urlPart(o.to);
  if (from) q.push("origin=" + encodeURIComponent(from));
  q.push("destination=" + encodeURIComponent(to || ""));
  q.push("travelmode=" + URL_MODE[modeOf(o.mode)]);
  return "https://www.google.com/maps/dir/?" + q.join("&");
}
const km = (m) => (m == null ? "" : m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(m < 10000 ? 1 : 0) + " km");
const secs = (d) => { const s = parseInt(String(d || "").replace(/s$/, ""), 10); return Number.isFinite(s) ? s : null; };
const mins = (s0) => { if (s0 == null) return ""; const m = Math.max(1, Math.round(s0 / 60)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : ""); };   // 3.527.0: never "1 h 60 min"
/** the local time of an RFC3339 instant in this computer's zone (3.527.0; Sydney's when it does not say) - "8:42 am" */
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } };
function clock(iso, tz) {
  const d = new Date(iso); if (isNaN(d)) return "";
  try { return d.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: tz || (/^(?:|UTC|Etc\/.*)$/.test(zone()) ? "Australia/Sydney" : zone()) }).replace(/\s?([ap])\.?m\.?/i, " $1m").toLowerCase(); } catch (e) { return d.toISOString().slice(11, 16); }
}
/** a Routes API answer -> {distance, duration, legs [{mode, line, vehicle, headsign, from, depart, to, arrive, stops}], summary} (pure) */
function readRoute(j, mode, tz) {
  const r = ((j || {}).routes || [])[0];
  if (!r) return null;
  const lv = r.localizedValues || {}, dist = (lv.distance && lv.distance.text) || km(r.distanceMeters), dur = (lv.duration && lv.duration.text) || mins(secs(r.duration));
  const legs = [], steps = [];
  for (const L of r.legs || []) for (const s of L.steps || []) {
    const t = s.transitDetails;
    // 3.400.0: 🧭 each step for the phone to follow (only when the turn-by-turn fields were asked for)
    if (s.navigationInstruction || (s.polyline && s.polyline.encodedPolyline)) {
      const ni = s.navigationInstruction || {}, tl = (t && t.transitLine) || {};
      steps.push({ text: ni.instructions || "", maneuver: ni.maneuver || "", m: s.distanceMeters || 0, s: secs(s.staticDuration) || 0, poly: (s.polyline && s.polyline.encodedPolyline) || "", mode: s.travelMode || "",
        transit: t ? `${tl.nameShort || tl.name || ""}${t.headsign ? " to " + t.headsign : ""}`.trim() : "" });
    }
    if (t) {
      const sd = t.stopDetails || {}, tl = t.transitLine || {}, lvt = t.localizedValues || {};
      legs.push({ mode: "TRANSIT", line: tl.nameShort || tl.name || "", vehicle: ((tl.vehicle || {}).name || {}).text || (tl.vehicle || {}).type || "", headsign: t.headsign || "",
        from: (sd.departureStop || {}).name || "", depart: (lvt.departureTime && lvt.departureTime.time && lvt.departureTime.time.text) || clock(sd.departureTime, tz),
        to: (sd.arrivalStop || {}).name || "", arrive: (lvt.arrivalTime && lvt.arrivalTime.time && lvt.arrivalTime.time.text) || clock(sd.arrivalTime, tz), stops: t.stopCount || 0 });
    } else if (s.travelMode === "WALK" && mode === "TRANSIT") {
      const last = legs[legs.length - 1];
      if (last && last.mode === "WALK") { last.m += s.distanceMeters || 0; last.s += secs(s.staticDuration) || 0; } else legs.push({ mode: "WALK", m: s.distanceMeters || 0, s: secs(s.staticDuration) || 0 });
    }
  }
  const parts = legs.filter((l) => l.mode === "TRANSIT" || l.m > 60).map((l) => l.mode === "WALK" ? `walk ${km(l.m)} (${mins(l.s)})`
    : `${l.vehicle ? l.vehicle.toLowerCase() + " " : ""}${l.line}${l.headsign ? " to " + l.headsign : ""} from ${l.from}${l.depart ? " at " + l.depart : ""} to ${l.to}${l.arrive ? " (" + l.arrive + ")" : ""}${l.stops ? ", " + l.stops + " stops" : ""}`);
  return { distance: dist, duration: dur, seconds: secs(r.duration), meters: r.distanceMeters || null, steps, legs, poly: (r.polyline && r.polyline.encodedPolyline) || "", description: r.description || "", warnings: r.warnings || [], summary: `${dur}, ${dist}` + (parts.length ? " - " + parts.join("; then ") : r.description ? " via " + r.description : "") };
}
/** what the character is told about where Tim is (pure) */
function contextNote(ctx) {
  const c = ctx || {}, L = [];
  if (isLatLng(c.loc)) L.push(`Tim is asking from his phone, which is at ${latLngText(c.loc)}${c.loc.acc ? " (±" + Math.round(c.loc.acc) + " m)" : ""} - that is "here".`);
  if (c.home) L.push(`Tim's home: ${c.home}.`); if (c.work) L.push(`Tim's work: ${c.work}.`);
  if (!L.length) L.push("Tim has not saved a home or work address (Settings ▸ General ▸ 🗺 Maps) and no phone position came with this question - ask where from if it matters.");
  return L.join(" ");
}

/* ------------------------------ the route ------------------------------ */
async function postJson(url, body, headers) {
  if (FETCH.fn) return FETCH.fn(url, body, headers);
  const r = await fetch(url, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers), body: JSON.stringify(body), signal: AbortSignal.timeout(20000), redirect: "error" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw bad("Google said: " + clip((j.error && (j.error.message || j.error.status)) || "HTTP " + r.status, 200), 502);
  return j;
}
/** a route: from / to as words ("home", "here", an address), mode, when (ISO, leave at) or arrive (ISO, arrive by) */
async function route(o, ctx0) {
  const s = settings(), ctx = Object.assign({ home: s.home, work: s.work }, ctx0 || {});
  const mode = modeOf(o.mode), to = placeOf(o.to, ctx);
  let from = placeOf(o.from || "here", ctx);
  if (!to) throw bad("where to?");
  if (to.missing) throw bad(`no ${to.missing} address saved - Tim can add it in Settings ▸ General ▸ 🗺 Maps, or say the address`);
  if (from && from.missing) from = null;   // Google Maps itself starts from where the device is
  const url = mapsUrl({ from, to, mode });
  const out = { from: from ? from.said : "where you are (Google Maps' own position)", to: to.said, mode: URL_MODE[mode], url };
  if (!(s.google.on && s.google.key)) return Object.assign(out, { via: "link", note: "Only the Google Maps link - the distance, time and bus legs need the Google Routes API key (Settings ▸ General ▸ 🗺 Maps). Give Tim the link; do not guess numbers." });
  if (!from) return Object.assign(out, { via: "link", note: "No starting point (no phone position, no home address) - give Tim the link, Google Maps starts where he is." });
  const wp = (p) => (p.latLng ? { location: { latLng: { latitude: p.latLng.lat, longitude: p.latLng.lng } } } : { address: p.address });
  const body = { origin: wp(from), destination: wp(to), travelMode: mode, languageCode: "en-AU", regionCode: "au", units: "METRIC" };
  // a time: leave at (any mode) or arrive by (the Routes API takes arrivalTime for TRANSIT only)
  // 3.527.0: "9am tomorrow" is read too; a leave-at in the past goes only with transit (Google refuses it for a drive)
  const t = o.arrive && mode === "TRANSIT" ? o.arrive : o.when; if (t) { let d = new Date(t); if (isNaN(d)) { const w = require("./calendar").parseWhen(String(t)); d = w.ok && !w.allDay ? require("./calendar").toDate(w.start) : d; } if (!isNaN(d) && d > (mode === "TRANSIT" ? Date.now() - 6 * 864e5 : Date.now() + 60000)) body[o.arrive && mode === "TRANSIT" ? "arrivalTime" : "departureTime"] = d.toISOString(); }
  // 3.398.0: every call on Tim's key is counted and priced (lib/googleUsage.js -> 💲 Costs ▸ Google Maps Platform)
  const what = `${from.said || "?"} -> ${to.said || "?"} (${URL_MODE[mode]})`;
  let j; try { j = await postJson(ENDPOINT, body, { "X-Goog-Api-Key": s.google.key, "X-Goog-FieldMask": o.steps ? FIELDS + "," + STEP_FIELDS : FIELDS }); } catch (e) { require("./googleUsage").note("routes", what, false); throw e; }
  require("./googleUsage").note("routes", what, true);
  const R = readRoute(j, mode, ctx.tz);
  if (!R) return Object.assign(out, { via: "google", note: "Google found no route for that - check the places, or give Tim the link." });
  return Object.assign(out, { via: "google", distance: R.distance, duration: R.duration, legs: R.legs, summary: R.summary, warnings: R.warnings, poly: R.poly }, o.steps ? { steps: R.steps, seconds: R.seconds, meters: R.meters } : {});   // 3.400.0
}
async function test() {
  const s = settings(); if (!s.google.key) throw bad("no Google Routes API key saved yet");
  let j; try { j = await postJson(ENDPOINT, { origin: { address: "Parliament House, Canberra ACT" }, destination: { address: "Canberra Centre, Canberra ACT" }, travelMode: "DRIVE", units: "METRIC" }, { "X-Goog-Api-Key": s.google.key, "X-Goog-FieldMask": "routes.distanceMeters,routes.duration" }); }
  catch (e) { require("./googleUsage").note("routes", "✓ Test", false); throw e; }
  require("./googleUsage").note("routes", "✓ Test", true);   // 3.398.0: a test is a billed lookup too
  const R = readRoute(j, "DRIVE");
  if (!R) throw bad("Google answered but found no route", 502);
  return { ok: true, summary: "Parliament House -> Canberra Centre: " + R.summary };
}

/** the tool loop's tool (lib/llmAgent.js shape) - ctx.maps = {home, work, loc, found: []} from the character's turn */
const TOOL = { risk: "read", about: "a route between two places - distance, travel time and (by bus / light rail) the legs with times, plus a Google Maps link",
  args: { from: "where from: home, work, here (Tim's phone position) or an address - default here", to: "where to: an address, a place name with its suburb, home or work", mode: "drive, walk, bike or transit (bus / light rail)", when: "optional: leave at, ISO date-time", arrive: "optional, transit only: be there by, ISO date-time" },
  async run(a, ctx) {
    const m = (ctx && ctx.maps) || {}, r = await route({ from: a.from, to: a.to, mode: a.mode, when: a.when, arrive: a.arrive }, m);
    (m.found = m.found || []).push({ label: `${r.to}${r.mode === "transit" ? " by bus / light rail" : r.mode === "walking" ? " on foot" : r.mode === "bicycling" ? " by bike" : ""}`, url: r.url, summary: r.summary || "", poly: r.poly || "" });   // 3.398.0: + the line (📍 On the map)
    return r;
  } };
/** how the tool's answer reads to the model */
function resultText(r) {
  if (r.error) return `TOOL RESULT maps_route: ${r.error}`;
  return `TOOL RESULT maps_route (${r.via === "google" ? "Google Routes API" : "link only"}): from ${r.from} to ${r.to} (${r.mode})` + (r.summary ? `\n${r.summary}` : "")
    + (r.warnings && r.warnings.length ? `\nwarnings: ${r.warnings.join("; ")}` : "") + (r.note ? `\n${r.note}` : "") + `\nThe Google Maps link is shown to Tim under your answer - do not paste it.`;
}
/** 3.398.0: Google's encoded polyline -> [[lat, lng], …] (pure; static/bgmap.js has the same for the page) */
function decodePoly(s) {
  const out = []; let i = 0, lat = 0, lng = 0; const t = String(s || "");
  while (i < t.length) {
    for (const k of [0, 1]) {
      let shift = 0, res = 0, b;
      do { b = t.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20 && i < t.length + 1);
      const d = res & 1 ? ~(res >> 1) : res >> 1; if (k) lng += d; else lat += d;
    }
    out.push([lat / 1e5, lng / 1e5]);
  }
  return out;
}
module.exports = { ENGINES, decodePoly, MODES, URL_MODE, ENDPOINT, FIELDS, STEP_FIELDS, FETCH, settings, view, save, modeOf, isLatLng, placeOf, mapsUrl, km, mins, clock, readRoute, contextNote, route, test, TOOL, resultText };
