#!/usr/bin/env node
/* bitGen Studio 3.395.0 units: 🗺 ROUTES, DISTANCES AND BUSES FOR SAM (lib/maps.js, its tool in lib/characterMind.js's tool loop, routes/maps.js,
 * the 📍 position from the phone). Tim (15 Dec, verbatim): "can we give same access to google maps and my location from pc or phone when remote to
 * find distance, best route etc. bus timetables etc" - his answers: both (a Google Maps link always; numbers with his Routes API key), buses
 * through Google, location = the phone's GPS when asked from the phone, else his saved home / work. Google is a stand-in here (no network);
 * its answers are shaped as Google's Routes API docs show them (checked 15 Dec 2026). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const MP = require(path.join(ROOT, "lib", "maps.js"));
// 3.398.0: every route is counted (lib/googleUsage.js) - this test's stand-in Google is counted in a tmp folder, never in Tim's usage/
const GU = require(path.join(ROOT, "lib", "googleUsage.js")), GTMP = fs.mkdtempSync(path.join(require("os").tmpdir(), "maps395-"));
GU.setDir(GTMP);
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const throws = async (fn, re) => { try { await fn(); return false; } catch (e) { return re.test(e.message); } };
const C = { home: "12 Example St, Ainslie ACT 2602", work: "1 College Rd, Bruce ACT", loc: { lat: -35.2809, lng: 149.13, acc: 12 } };

(async () => {
  // ---- pure
  check("modeOf: bus / light rail / transit -> TRANSIT, walking -> WALK, bike -> BICYCLE, anything else DRIVE", MP.modeOf("bus") === "TRANSIT" && MP.modeOf("light rail") === "TRANSIT" && MP.modeOf("walking") === "WALK" && MP.modeOf("bike") === "BICYCLE" && MP.modeOf("") === "DRIVE" && MP.modeOf("TRANSIT") === "TRANSIT");
  check("placeOf: home / work -> the saved addresses; here / me / my location -> the phone's position; coordinates; an address as typed",
    MP.placeOf("home", C).address === C.home && MP.placeOf("Work", C).address === C.work && MP.placeOf("here", C).latLng.lat === -35.2809 && MP.placeOf("my location", C).said === "where you are"
    && MP.placeOf("-35.3, 149.1", C).latLng.lng === 149.1 && MP.placeOf("Canberra Airport", C).address === "Canberra Airport" && MP.placeOf("", C) === null);
  check("…here with no phone position = home; home not saved = missing", MP.placeOf("here", { home: C.home }).address === C.home && MP.placeOf("home", {}).missing === "home" && MP.placeOf("here", {}).missing === "here");
  check("mapsUrl: Google Maps URLs (api=1, origin, destination, travelmode) - no key; no origin = Maps starts where the device is",
    MP.mapsUrl({ from: MP.placeOf("here", C), to: { address: "Canberra Airport" }, mode: "bus" }) === "https://www.google.com/maps/dir/?api=1&origin=-35.280900%2C149.130000&destination=Canberra%20Airport&travelmode=transit"
    && MP.mapsUrl({ to: { address: "Civic" }, mode: "walk" }) === "https://www.google.com/maps/dir/?api=1&destination=Civic&travelmode=walking");
  check("contextNote: the phone's position (this question), home, work; nothing saved -> ask where from", /from his phone, which is at -35\.280900,149\.130000 \(±12 m\)/.test(MP.contextNote(C)) && /home: 12 Example St/.test(MP.contextNote(C)) && /ask where from/.test(MP.contextNote({})));
  const TR = { routes: [{ distanceMeters: 9100, duration: "1860s", localizedValues: { distance: { text: "9.1 km" }, duration: { text: "31 mins" } }, legs: [{ steps: [
    { travelMode: "WALK", distanceMeters: 300, staticDuration: "240s" }, { travelMode: "WALK", distanceMeters: 120, staticDuration: "90s" },
    { travelMode: "TRANSIT", distanceMeters: 7800, transitDetails: { stopDetails: { departureStop: { name: "Ainslie Shops" }, departureTime: "2026-12-16T21:42:00Z", arrivalStop: { name: "City Interchange" }, arrivalTime: "2026-12-16T21:58:00Z" },
      localizedValues: { departureTime: { time: { text: "8:42 am" } }, arrivalTime: { time: { text: "8:58 am" } } }, headsign: "City", stopCount: 9, transitLine: { nameShort: "R3", vehicle: { type: "BUS", name: { text: "Bus" } } } } },
    { travelMode: "WALK", distanceMeters: 450, staticDuration: "360s" }] }] }] };
  const R = MP.readRoute(TR, "TRANSIT");
  check("readRoute (transit): 31 mins, 9.1 km - walk 420 m, bus R3 to City from Ainslie Shops at 8:42 am to City Interchange (8:58 am), 9 stops, walk 450 m",
    R.summary === "31 mins, 9.1 km - walk 420 m (6 min); then bus R3 to City from Ainslie Shops at 8:42 am to City Interchange (8:58 am), 9 stops; then walk 450 m (6 min)", R.summary);
  const D = MP.readRoute({ routes: [{ distanceMeters: 23400, duration: "1500s", description: "Majura Pkwy" }] }, "DRIVE");
  check("readRoute (drive, no localized text): 25 min, 23 km via Majura Pkwy; nothing found -> null", D.summary === "25 min, 23 km via Majura Pkwy" && MP.readRoute({ routes: [] }, "DRIVE") === null, D.summary);
  check("clock: a UTC time in Canberra's zone (8:42 am in summer)", MP.clock("2026-12-16T21:42:00Z") === "8:42 am", MP.clock("2026-12-16T21:42:00Z"));

  // ---- the route + settings (Tim's real settings put back)
  const cfg0 = JSON.parse(JSON.stringify(core.getConfig().maps || null));
  try {
    MP.save({ home: C.home, work: C.work, googleOn: false, googleKey: "" });
    let r = await MP.route({ to: "Canberra Airport", mode: "bus" }, { loc: C.loc });
    check("no key: the Google Maps link only, and a note not to guess numbers", r.via === "link" && r.url.startsWith("https://www.google.com/maps/dir/?api=1&origin=-35.280900") && /do not guess numbers/.test(r.note) && !r.summary, r);
    check("…where to: required; home not saved -> says where to add it", await throws(() => MP.route({ to: "" }, {}), /where to/) && await throws(() => MP.route({ to: "home" }, { home: "" }), /Settings ▸ General ▸ 🗺 Maps/));
    MP.save({ googleOn: true, googleKey: "AIzaTEST1234" });
    const v = MP.view();
    check("view: the key never comes back - only its last 4; the addresses do", v.google.on && v.google.hasKey && v.google.tail === "1234" && !JSON.stringify(v).includes("AIzaTEST") && v.home === C.home);
    check("the key is one of lib/secrets.js's encrypted keys (maps.google.key)", require(path.join(ROOT, "lib", "secrets.js")).isKeyPath ? require(path.join(ROOT, "lib", "secrets.js")).isKeyPath("maps.google.key") : /"maps\.google\.key"/.test(rd("lib", "secrets.js")));
    const seen = []; MP.FETCH.fn = async (url, body, headers) => { seen.push({ url, body, headers }); return TR; };
    r = await MP.route({ from: "here", to: "City Interchange", mode: "bus", when: "2026-12-17T08:30:00+11:00" }, { home: C.home, loc: C.loc });
    const q = seen[0];
    check("with the key: computeRoutes, the key + an Essentials field mask (no traffic-aware routing), TRANSIT, from the phone's position, leave at 8:30",
      q.url === "https://routes.googleapis.com/directions/v2:computeRoutes" && q.headers["X-Goog-Api-Key"] === "AIzaTEST1234" && q.headers["X-Goog-FieldMask"] === MP.FIELDS && /routes\.legs\.steps\.transitDetails/.test(MP.FIELDS)
      && q.body.travelMode === "TRANSIT" && q.body.origin.location.latLng.latitude === -35.2809 && q.body.destination.address === "City Interchange" && q.body.departureTime === "2026-12-16T21:30:00.000Z" && !q.body.routingPreference && q.body.regionCode === "au", q);
    check("…the answer: distance, time, the bus legs, and the link", r.via === "google" && r.duration === "31 mins" && r.legs.some((l) => l.line === "R3" && l.depart === "8:42 am") && /bus R3/.test(r.summary) && /travelmode=transit/.test(r.url));
    seen.length = 0; await MP.route({ from: "home", to: "work", mode: "drive", arrive: "2026-12-17T09:00:00+11:00" }, {});
    check("arrive-by goes only with transit (a drive asked to arrive by 9 is routed for now - never as leaving at 9); home / work from Settings", seen[0].body.origin.address === C.home && seen[0].body.destination.address === C.work && !seen[0].body.arrivalTime && !seen[0].body.departureTime);
    seen.length = 0; await MP.route({ from: "here", to: "Civic", mode: "bus", arrive: "2026-12-17T09:00:00+11:00" }, { loc: C.loc });
    check("…arrive by 9 on the bus -> arrivalTime", seen[0].body.arrivalTime === "2026-12-16T22:00:00.000Z" && !seen[0].body.departureTime);
    MP.FETCH.fn = async () => { throw Object.assign(new Error("Google said: API key not valid"), { status: 502 }); };
    check("Google's own error comes back as it is", await throws(() => MP.route({ to: "Civic" }, { loc: C.loc }), /API key not valid/));

    // ---- Sam's turn: the maps tool in the loop
    MP.FETCH.fn = async () => TR;
    const SAM = "Maps395 Sam";
    Ch.writeProfile(Object.assign(Ch.blank(SAM), { name: SAM, persona: "You are Maps395 Sam.", assistant: true, llm_file: "stand-in.gguf" }));
    try {
      const msgs = []; let step = 0;
      const complete = async (o) => { msgs.push(o.messages); step++; return step === 1 ? { ok: true, text: '<tool>{"name": "maps_route", "from": "here", "to": "City Interchange", "mode": "bus"}</tool>' } : { ok: true, text: "Bus R3 from Ainslie Shops at 8:42 - you're in the city by 8:58. About half an hour door to door." }; };
      const t = await M.talk({ BASE: ROOT }, { name: SAM, text: "how do I get into the city by bus?", loc: C.loc, complete, mailInbox: () => [] });
      const sys = msgs[0][0].content, res = msgs[1][msgs[1].length - 1].content;
      check("her prompt: maps_route among her tools, WHERE TIM IS (his phone's position for this question, home, work)", /"maps_route"/.test(sys) && /WHERE TIM IS: Tim is asking from his phone, which is at -35\.280900,149\.130000/.test(sys) && /Tim's home: 12 Example St/.test(sys), sys.slice(-900));
      check("the tool's answer to her: Google's route + the legs, the link shown under her answer (not pasted)", /TOOL RESULT maps_route \(Google Routes API\)/.test(res) && /bus R3 to City from Ainslie Shops at 8:42 am/.test(res) && /do not paste it/.test(res), res);
      check("her answer + a 🗺 button (label, Google Maps URL, the summary) - no web sources", t.ok && /8:42/.test(t.reply) && t.maps.length === 1 && t.maps[0].label === "City Interchange by bus / light rail" && /travelmode=transit/.test(t.maps[0].url) && /31 mins/.test(t.maps[0].summary) && !t.sources.length, t);
      const hist = fs.readdirSync(path.join(M.mindDir(SAM), "history")).map((f) => fs.readFileSync(path.join(M.mindDir(SAM), "history", f), "utf8")).join("\n");
      check("she remembers the route - never where Tim was (no coordinates in her memory)", /\(routes: City Interchange by bus \/ light rail - 31 mins/.test(hist) && !/-35\.28|149\.13/.test(hist));
    } finally { try { Ch.remove(SAM); } catch (e) { /* gone */ } }
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally {
    MP.FETCH.fn = null;
    GU.setDir(""); fs.rmSync(GTMP, { recursive: true, force: true });
    const c = core.getConfig(); if (cfg0) c.maps = cfg0; else delete c.maps; core.setConfig(c);
  }

  // ---- wiring
  const RQ = rd("routes", "quickChat.js"), RT = rd("routes", "characterTalk.js"), QC = rd("lib", "quickChat.js"), IX = rd("routes", "index.js"), SJ = rd("mobile", "www", "lib", "sam.js"), AM = rd("mobile", "android", "app", "src", "main", "AndroidManifest.xml"), H = rd("static", "index.html");
  check("📍 loc rides along: /api/quick/talk + /api/characters/talk (numbers only) -> quickChat.talkWith -> talk; routes/maps.js mounted from routes/index.js",
    /loc: \(b\.loc && typeof b\.loc === "object" \? \{ lat: \+b\.loc\.lat, lng: \+b\.loc\.lng, acc: \+b\.loc\.acc \|\| 0 \} : null\)/.test(RQ) && /loc: \(b\.loc/.test(RT) && /loc: \(o && o\.loc\) \|\| null/.test(QC) && /require\("\.\/maps"\)\.mount\(app\)/.test(IX));
  check("phone: 📍 button (on unless turned off), the position fetched per question (8 s, 2 min old at most) and sent as loc; 🗺 buttons; Android asks for location",
    /id="samLoc"/.test(rd("mobile", "www", "index.html")) && /lsGet\("loc", "1"\) !== "0"/.test(SJ) && /getCurrentPosition/.test(SJ) && /maximumAge: 120000/.test(SJ) && /json: loc \? \{ name: st\.name, text: t, loc: loc \}/.test(SJ) && /mapsEl\(m\.maps\)/.test(SJ)
    && /ACCESS_FINE_LOCATION/.test(AM) && /ACCESS_COARSE_LOCATION/.test(AM));
  check("Settings ▸ General: the 🗺 Maps box after 🌐 Web search (static/mapsset.js)", H.indexOf('<div id="s_maps"></div>') > H.indexOf('<div id="s_websearch"></div>') && /<script src="\/static\/mapsset\.js"><\/script>/.test(H));
  const PA = require(path.join(ROOT, "ext", "promptdock", "ptassistant.js"));
  const mh = PA.mapsHtml([{ label: "Civic <b>", url: "https://www.google.com/maps/dir/?api=1&destination=Civic&travelmode=transit", summary: "31 mins" }, { label: "x", url: "javascript:alert(1)" }]);
  check("PC: mapsHtml - 🗺 buttons only for Google Maps route URLs (escaped, open in the browser)", /<a href="https:\/\/www\.google\.com\/maps\/dir\/\?api=1&amp;destination=Civic&amp;travelmode=transit" target="_blank" rel="noopener" title="31 mins"[^>]*>🗺 Civic &lt;b&gt;<\/a>/.test(mh) && !/javascript/.test(mh) && PA.mapsHtml([]) === "", mh);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
