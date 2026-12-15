#!/usr/bin/env node
/* bitGen Studio — 3.400.0 unit tests: 🗺 THE PHONE APP'S MAP + GPS, "to follow the route" (Tim, 15 Dec, verbatim: "can we add the map to
 * the app and give it gps? to follow the route"). lib/maps.js asks for the turn-by-turn fields only for the phone (Sam's routes keep their
 * field mask; no traffic-aware routing - Compute Routes Essentials); lib/mapsNav.js joins the steps' lines into one path with where each
 * step starts; POST /api/maps/nav; mobile/www/lib/nav.js's geometry: distance along the line, off the route, the next turn and how far,
 * what is left, the ETA, what is said and when; the page wiring (the 🗺 tab, Leaflet, 📍 Follow from Sam). Google is a stand-in
 * (lib/maps.js FETCH.fn); Tim's map settings are put back; the Google usage goes to a temp folder. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const MP = require(path.join(ROOT, "lib", "maps.js"));
const MN = require(path.join(ROOT, "lib", "mapsNav.js"));
const GU = require(path.join(ROOT, "lib", "googleUsage.js"));
const N = require(path.join(ROOT, "mobile", "www", "lib", "nav.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const GTMP = fs.mkdtempSync(path.join(os.tmpdir(), "nav400-")); GU.setDir(GTMP);

function enc(pts) {   // Google's encoded polyline (the test's own writer)
  let o = "", pl = 0, pg = 0;
  const e = (v) => { v = v < 0 ? ~(v << 1) : v << 1; let s = ""; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
  for (const [a, b] of pts) { const la = Math.round(a * 1e5), lo = Math.round(b * 1e5); o += e(la - pl) + e(lo - pg); pl = la; pg = lo; }
  return o;
}
// a route in Canberra: south 556 m, left (east) 455 m, right (south) 556 m
const P0 = [-35.27, 149.13], P1 = [-35.275, 149.13], P2 = [-35.275, 149.135], P3 = [-35.28, 149.135];
const S1 = [P0, [-35.2725, 149.13], P1], S2 = [P1, [-35.275, 149.1325], P2], S3 = [P2, [-35.2775, 149.135], P3];
const GOOGLE = { routes: [{ distanceMeters: 1567, duration: "240s", localizedValues: { distance: { text: "1.6 km" }, duration: { text: "4 mins" } }, polyline: { encodedPolyline: enc([P0, P1, P2, P3]) },
  legs: [{ steps: [
    { distanceMeters: 556, staticDuration: "80s", travelMode: "DRIVE", polyline: { encodedPolyline: enc(S1) }, navigationInstruction: { maneuver: "DEPART", instructions: "Head south on Northbourne Ave" } },
    { distanceMeters: 455, staticDuration: "70s", travelMode: "DRIVE", polyline: { encodedPolyline: enc(S2) }, navigationInstruction: { maneuver: "TURN_LEFT", instructions: "Turn left onto Barry Dr" } },
    { distanceMeters: 556, staticDuration: "90s", travelMode: "DRIVE", polyline: { encodedPolyline: enc(S3) }, navigationInstruction: { maneuver: "TURN_RIGHT", instructions: "Turn right onto Marcus Clarke St\nDestination will be on the left" } }] }] }] };

(async () => {
  // ---------- the server ----------
  check("STEP_FIELDS: navigationInstruction, the step's line, start / end - and Sam's own FIELDS never ask for them",
    /routes\.legs\.steps\.navigationInstruction/.test(MP.STEP_FIELDS) && /routes\.legs\.steps\.polyline\.encodedPolyline/.test(MP.STEP_FIELDS) && /startLocation/.test(MP.STEP_FIELDS) && !/navigationInstruction/.test(MP.FIELDS));
  const R = MP.readRoute(GOOGLE, "DRIVE");
  check("readRoute: the steps (Google's words, the manoeuvre, metres, seconds, the line), the whole time in seconds and metres",
    R.steps.length === 3 && R.steps[1].text === "Turn left onto Barry Dr" && R.steps[1].maneuver === "TURN_LEFT" && R.steps[1].m === 455 && R.steps[1].s === 70 && R.steps[1].poly === enc(S2) && R.seconds === 240 && R.meters === 1567 && R.summary === "4 mins, 1.6 km", R);
  const J = MN.joinSteps(R.steps, R.poly);
  check("joinSteps: the steps' lines end to end (the shared corners once) - each step's start in the path (0, 2, 4)", J.path.length === 7 && J.steps.map((s) => s.i).join() === "0,2,4" && J.path[2][0] === -35.275 && J.path[4][1] === 149.135, J);
  const J2 = MN.joinSteps(R.steps.map((s) => Object.assign({}, s, { poly: "" })), R.poly);
  check("…steps without lines: the route's line, the steps placed by their metres on the phone (i null)", J2.path.length === 4 && J2.steps.every((s) => s.i === null), J2);
  const cfg0 = JSON.parse(JSON.stringify(core.getConfig().maps || null));
  try {
    MP.save({ home: "1 Limestone Ave, Braddon ACT", work: "", googleOn: false, googleKey: "" });
    const n0 = await MN.plan({ to: "home", mode: "drive" }, { home: "1 Limestone Ave, Braddon ACT" });
    check("plan with no position: not ok, the Google Maps link, wait for the blue dot", n0.ok === false && /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&/.test(n0.url) && /blue dot/.test(n0.note), n0);
    const n1 = await MN.plan({ to: "Civic", mode: "walk", loc: { lat: -35.27, lng: 149.13 } }, {});
    check("plan with no Google key: not ok, the Google Maps link (it navigates itself) and why", n1.ok === false && /travelmode=walking/.test(n1.url) && /key/i.test(n1.note), n1);
    MP.save({ googleOn: true, googleKey: "AIzaTEST400" });
    const seen = []; MP.FETCH.fn = async (url, body, headers) => { seen.push({ url, body, headers }); return GOOGLE; };
    const n2 = await MN.plan({ to: "Marcus Clarke St", mode: "car", loc: { lat: -35.27, lng: 149.13, acc: 8 } }, {});
    const h = seen[0] && seen[0].headers, b = seen[0] && seen[0].body;
    check("plan: ONE Routes call from the phone's position (latLng), the turn-by-turn fields in the mask, no traffic-aware routing (Essentials)",
      seen.length === 1 && /routes\.legs\.steps\.navigationInstruction/.test(h["X-Goog-FieldMask"]) && h["X-Goog-FieldMask"].startsWith(MP.FIELDS) && b.origin.location.latLng.latitude === -35.27 && b.travelMode === "DRIVE" && !("routingPreference" in b) && b.destination.address === "Marcus Clarke St", seen[0]);
    check("…-> {ok, path, steps (i 0 / 2 / 4), seconds 240, 4 mins, 1.6 km, the link}", n2.ok && n2.path.length === 7 && n2.steps.length === 3 && n2.steps[2].i === 4 && n2.seconds === 240 && n2.duration === "4 mins" && n2.distance === "1.6 km" && /^https:\/\/www\.google\.com\/maps\/dir\//.test(n2.url) && n2.mode === "driving", n2);
    check("…counted and priced like every Google call (💲 Costs): 1 route this month", (GU.month().skus.find((s) => s.sku === "routes") || {}).calls === 1, GU.month().skus);
    seen.length = 0; await MP.route({ to: "Civic", mode: "drive" }, { loc: { lat: -35.27, lng: 149.13 } });
    check("Sam's routes are unchanged: no turn-by-turn fields asked for", seen.length === 1 && seen[0].headers["X-Goog-FieldMask"] === MP.FIELDS);
    MP.FETCH.fn = async () => ({ routes: [] });
    const n3 = await MN.plan({ to: "Nowhere", loc: { lat: -35.27, lng: 149.13 } }, {});
    check("…Google finds nothing: not ok, the link and a note", n3.ok === false && n3.url && /no route/i.test(n3.note), n3);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { MP.FETCH.fn = null; const c = core.getConfig(); if (cfg0) c.maps = cfg0; else delete c.maps; core.setConfig(c); }
  const H = {}; require(path.join(ROOT, "routes", "maps.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
  check("POST /api/maps/nav is a route (routes/maps.js -> lib/mapsNav.js plan)", typeof H["POST /api/maps/nav"] === "function" && /require\("\.\.\/lib\/mapsNav"\)\.plan/.test(rd("routes", "maps.js")));

  // ---------- the phone's geometry ----------
  const nav = { to: "Marcus Clarke St", mode: "driving", path: J.path, steps: J.steps, seconds: 240 };
  const c = N.cum(J.path), total = c[c.length - 1];
  check("dist / cum: the line is about 1,567 m (556 + 455 + 556)", Math.abs(total - 1567) < 12 && Math.abs(N.dist(P0, P1) - 556) < 3, total);
  const pr = N.project(J.path, c, { lat: -35.2725, lng: 149.1302 });
  check("project: a fix 18 m east of the first street -> 278 m along, 18 m off", Math.abs(pr.d - 278) < 4 && Math.abs(pr.off - 18) < 3, pr);
  check("starts: each step's start in metres (0, 556, 1011)", N.starts(J.steps, c).map(Math.round).join() === [0, Math.round(c[2]), Math.round(c[4])].join() && Math.abs(c[2] - 556) < 3);
  check("starts without lines: by their metres, scaled to the line", N.starts(J2.steps, N.cum(J2.path)).map((x) => Math.round(x / 10)).join() === N.starts(J.steps, c).map((x) => Math.round(x / 10)).join());
  const s0 = N.state(nav, { lat: -35.2701, lng: 149.13 });
  check("state at the start: Google's first step (\"Head south …\" 🚩), all of it left, 4 min", s0.next.k === 0 && /Head south/.test(s0.next.text) && N.arrowOf(s0.next.maneuver) === "🚩" && Math.abs(s0.left - total) < 15 && Math.round(s0.leftS) > 230, s0);
  nav.started = true;
  const s1 = N.state(nav, { lat: -35.2735, lng: 149.13 }, 300);
  check("state on the first street: next \"Turn left onto Barry Dr\" ⬅ in ~165 m; ~1,180 m and ~3 min left", s1.k === 0 && s1.next.k === 1 && s1.next.text === "Turn left onto Barry Dr" && N.arrowOf(s1.next.maneuver) === "⬅" && Math.abs(s1.next.in - 167) < 8 && Math.abs(s1.left - (total - 389)) < 8 && Math.round(s1.leftS / 60) === 3, s1);
  const s2 = N.state(nav, { lat: -35.2779, lng: 149.135 }, 1100);
  check("state on the last street: next = arrive (🏁) in ~233 m", s2.k === 2 && s2.next.k === -1 && /^Arrive at Marcus Clarke St/.test(s2.next.text) && N.arrowOf("ARRIVE") === "🏁" && Math.abs(s2.next.in - 233) < 8 && !s2.arrived, s2);
  check("state at the end: arrived (within 25 m)", N.state(nav, { lat: -35.2799, lng: 149.135 }, 1500).arrived === true);
  const back = { path: [[0, 0], [0, 0.001], [0.0001, 0.001], [0.0001, 0]], steps: [] }, bc = N.cum(back.path);
  check("project with where you were: of two nearly-as-close bits of a road that doubles back, the one ahead", N.project(back.path, bc, { lat: 0.00005, lng: 0.0003 }, 250).d > 200 && N.project(back.path, bc, { lat: 0.00005, lng: 0.0003 }, 20).d < 100);
  let t = null; t = N.offTrack(t, 60, 10); t = N.offTrack(t, 70, 10);
  const two = t.off; t = N.offTrack(t, 80, 10);
  check("off the route: more than 45 m for 3 fixes in a row (not 2); back on resets; a poor fix (± 90 m) needs more than 90 m", !two && t.off === true && N.offTrack(t, 10, 10).off === false && N.offTrack(N.offTrack(N.offTrack(null, 80, 90), 80, 90), 80, 90).off === false);
  let said = {}, q = N.cues("driving", { k: 1, text: "Turn left onto Barry Dr", in: 280 }, said);
  const far = q.say; q = N.cues("driving", { k: 1, text: "Turn left onto Barry Dr", in: 250 }, q.said); const again = q.say;
  q = N.cues("driving", { k: 1, text: "Turn left onto Barry Dr", in: 40 }, q.said);
  check("said: \"In 300 metres, turn left onto Barry Dr\" once (~300 m driving), then \"Turn left onto Barry Dr\" at ~50 m", far === "In 300 metres, turn left onto Barry Dr" && !again && q.say === "Turn left onto Barry Dr", [far, again, q.say]);
  const w = N.cues("walking", { k: 2, text: "Turn right", in: 70 }, {});
  check("…on foot it is closer (~80 m ahead, ~20 m at it); the first step is said once at the start", w.say === "In 70 metres, turn right" && N.cues("walking", { k: 0, text: "Head south", in: 0 }, {}).say === "Head south" && !N.cues("walking", { k: 0, text: "Head south", in: 0 }, { "0s": 1 }).say);
  check("fmtDist / sayDist / fmtMins / clockOf", N.fmtDist(163) === "160 m" && N.fmtDist(42) === "40 m" && N.fmtDist(1530) === "1.5 km" && N.fmtDist(23400) === "23 km" && N.sayDist(1000) === "1 kilometre" && N.sayDist(2400) === "2.4 kilometres"
    && N.fmtMins(30) === "1 min" && N.fmtMins(3900) === "1 h 5 min" && N.clockOf(new Date(2026, 11, 16, 14, 5)) === "2:05 pm");

  // ---------- the pages ----------
  const IX = rd("mobile", "www", "index.html"), AJ = rd("mobile", "www", "app.js"), SJ = rd("mobile", "www", "lib", "sam.js"), NJ = rd("mobile", "www", "lib", "nav.js"), CSS = rd("mobile", "www", "app.css");
  check("the app: a 🗺 Map tab (after 🗂 Sam) with its section; Leaflet's css + js from the app's own vendor/leaflet, loaded before lib/nav.js and app.js",
    /<button data-v="sam">🗂<span>Sam<\/span><\/button>\s*<button data-v="map">🗺<span>Map<\/span><\/button>/.test(IX) && /<section id="v-map" class="view" hidden>/.test(IX) && /href="vendor\/leaflet\/leaflet\.css"/.test(IX)
    && IX.indexOf('src="vendor/leaflet/leaflet.js"') < IX.indexOf('src="lib/nav.js"') && IX.indexOf('src="lib/nav.js"') < IX.indexOf('src="app.js"') && fs.existsSync(path.join(ROOT, "mobile", "www", "vendor", "leaflet", "leaflet.js")) && fs.existsSync(path.join(ROOT, "mobile", "www", "vendor", "leaflet", "LICENSE-leaflet.txt")));
  check("…every id the page code uses is in the section", ["navTo", "navGo", "navRecent", "navModes", "navQuick", "navMsg", "navOpen", "navNext", "navArrow", "navNextText", "navNextIn", "navMap", "navFollow", "navBar", "navLeft", "navReroute", "navList", "navVoice", "navEnd", "navSteps"].every((id) => IX.includes(`id="${id}"`)));
  check("app.js: show() knows \"map\" and tells BGNav when it is shown; BGNav gets the api and its own voice (speak(t, true) - not the Talk tab's switch); Sam gets follow()",
    /"sam", "map"\]\.forEach/.test(AJ) && /BGNav\.shown\(v === "map"\)/.test(AJ) && /BGNav\.mount\(\{ api: api, say: function \(t\) \{ return speak\(t, true\); \}, hush: hush \}\)/.test(AJ) && /function speak\(text, always\)/.test(AJ) && /follow: function \(to, mode\) \{ if \(!window\.BGNav\) return; show\("map"\); BGNav\.go\(to, mode\); \}/.test(AJ));
  check("🗂 Sam's routes on the phone: 📍 Follow (the link's destination + mode)", /📍 Follow/.test(SJ) && JSON.stringify(require(path.join(ROOT, "mobile", "www", "lib", "sam.js")).routeOf("https://www.google.com/maps/dir/?api=1&origin=a&destination=Canberra%20Centre&travelmode=transit")) === JSON.stringify({ to: "Canberra Centre", mode: "transit" }));
  check("nav.js: high-accuracy GPS, OSM tiles with the credit, the screen kept on while following, ↻ only by hand (never a call by itself)",
    /enableHighAccuracy: true/.test(NJ) && /tile\.openstreetmap\.org/.test(NJ) && /OpenStreetMap contributors/.test(NJ) && /navigator\.wakeLock\.request\("screen"\)/.test(NJ) && /\$\("navReroute"\)\.onclick = function \(\) \{ if \(st\.nav\) go\(st\.nav\.to, st\.nav\.mode\); \}/.test(NJ) && (NJ.match(/\/api\/maps\/nav/g) || []).length === 2 && /#v-map:not\(\[hidden\]\)/.test(CSS));
  check("NOTICE.md names the app's own Leaflet copy", /mobile\/www\/vendor\/[\s\S]{0,200}leaflet\/LICENSE-leaflet\.txt/.test(rd("misc", "NOTICE.md")));

  GU.setDir(""); fs.rmSync(GTMP, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
