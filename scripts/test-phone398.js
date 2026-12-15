#!/usr/bin/env node
/* bitGen Studio 3.398.0 units: 📱 FIND MY PHONE + 🗺 THE MAP + GOOGLE'S COST (lib/phoneFind.js, lib/googleUsage.js, lib/maps.js poly /
 * engine, lib/costs.js "google", lib/relayLink.js + lib/remoteGuard.js findOnly, routes/phone.js, static/bgmap.js, static/phonedock.js,
 * mobile/www/lib/find.js). Tim (15 Dec, verbatim): "can we use this api to build a gps/find my phone inside bitgen as well?" (where's my
 * phone, ring it, the trail, a map docker for routes; in the background too; OSM or Google - "give the user the option") and "also keep
 * track of all the api calls and costing". Tim's config.maps and the Google stand-in are put back; the stores live in a tmp folder. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const F = require(path.join(ROOT, "lib", "phoneFind.js")), GU = require(path.join(ROOT, "lib", "googleUsage.js")), MP = require(path.join(ROOT, "lib", "maps.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const BM = require(path.join(ROOT, "static", "bgmap.js")), PD = require(path.join(ROOT, "static", "phonedock.js")), FD = require(path.join(ROOT, "mobile", "www", "lib", "find.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "phone398-"));
F.setDir(path.join(tmp, "phone")); GU.setDir(path.join(tmp, "usage"));
const cfg0 = JSON.parse(JSON.stringify(core.getConfig().maps || null));
const T0 = new Date(2026, 11, 15, 9, 0).getTime();

(async () => {
  try {
    // ---- pure
    check("cleanFix: a position rounded to 6 places, ±m, 🔋 0-100, a time in the future = now; none = null; nonsense refused",
      (() => { const f = F.cleanFix({ lat: -35.2809123456, lng: 149.1300987, acc: 12.4, battery: 54.4, charging: 1, at: T0 + 3600e3 }, T0); return f.lat === -35.280912 && f.lng === 149.130099 && f.acc === 12 && f.battery === 54 && f.charging === true && f.at === T0; })()
      && F.cleanFix({}, T0) === null && throws(() => F.cleanFix({ lat: 95, lng: 1 }, T0), /on the earth/));
    check("distM: Parliament House -> Canberra Centre ≈ 3.2 km", Math.abs(F.distM({ lat: -35.3082, lng: 149.1244 }, { lat: -35.2795, lng: 149.1336 }) - 3300) < 300);
    let tr = F.thin([], { lat: -35.28, lng: 149.13, at: T0 }, T0);
    tr = F.thin(tr, { lat: -35.2801, lng: 149.1301, at: T0 + 60e3 }, T0 + 60e3);
    check("the trail: a point 14 m and a minute away only moves the last one's time on (t2)", tr.length === 1 && tr[0].t2 === T0 + 60e3, tr);
    tr = F.thin(tr, { lat: -35.29, lng: 149.13, at: T0 + 120e3 }, T0 + 120e3);
    check("…1.1 km away = a new point", tr.length === 2);
    check("…points older than 30 days go", F.thin([{ lat: 1, lng: 1, at: T0 - 31 * 864e5 }], { lat: 2, lng: 2, at: T0 }, T0).length === 1);
    check("findOnly: ONLY a phone's POST here / ring/stop may pass the 6 hours away", F.findOnly("POST", "/api/phone/app/here") && F.findOnly("post", "/api/phone/app/ring/stop") && !F.findOnly("GET", "/api/phone/app/here")
      && !F.findOnly("POST", "/api/phone/app/ring") && !F.findOnly("POST", "/api/quick/talk") && !F.findOnly("POST", "/api/phone/../x/here"));
    check("the phone app checks the same calls (find.js findPath = lib/phoneFind findOnly)", ["/api/phone/app/here", "/api/phone/app/ring/stop", "/api/phone/app/ring", "/api/settings"].every((p) => FD.findPath(p, "POST") === F.findOnly("POST", p)));
    check("ageText / nextEvery: 4 min ago; 5 s while ringing or asked, else 60", F.ageText(4 * 60e3) === "4 min ago" && F.ageText(20e3) === "just now" && F.nextEvery({ ring: { on: true } }, T0) === 5 && F.nextEvery({ ask: T0 - 60e3 }, T0) === 5 && F.nextEvery({}, T0) === 60);
    check("find.js fixOf: navigator.geolocation's position -> the report; nextMs 5 s .. 10 min", (() => { const f = FD.fixOf({ coords: { latitude: -35.1, longitude: 149.2, accuracy: 7.6 }, timestamp: T0 }, { bg: true }); return f.lat === -35.1 && f.acc === 8 && f.at === T0 && f.bg === true; })()
      && FD.fixOf({ coords: {} }) === null && FD.nextMs({ every: 5 }) === 5000 && FD.nextMs({}) === 60000 && FD.nextMs({ every: 99999 }) === 600000);

    // ---- the store
    let r = F.here("app", { lat: -35.28, lng: 149.13, acc: 10, battery: 80, sharing: true, name: "Galaxy Z Fold" }, T0);
    check("a check-in: kept, answer {ring false, every 60}", r.ring === false && r.every === 60 && F.view(864e5, T0).devices[0].last.lat === -35.28 && F.view(864e5, T0).devices[0].name === "Galaxy Z Fold");
    F.ring("app", true, "the PC", T0 + 1000);
    r = F.here("app", {}, T0 + 2000);
    check("🔔 ring from the PC: the next check-in (even without a position) answers ring, every 5 s", r.ring === true && r.every === 5);
    F.ring("app", false, "the phone", T0 + 3000);
    check("…stopped on the phone: ring off", F.here("app", {}, T0 + 4000).ring === false);
    F.ask("app", T0 + 5000);
    check("📍 Where now?: every 5 s until a position comes", F.here("app", {}, T0 + 6000).every === 5 && F.here("app", { lat: -35.281, lng: 149.131 }, T0 + 7000).every === 60);
    check("the view: the trail since the range asked, its points, 'asked' gone", (() => { const v = F.view(864e5, T0 + 8000).devices[0]; return v.trail.length >= 1 && v.points >= 1 && !v.asked && v.age === "just now"; })());
    check("only the bitGen app reports as 'app'; an unknown phone can't be rung", throws(() => F.ring("other", true, "x"), /no phone other/) && throws(() => F.here("../x", {}), /which phone/));
    F.here("app", { sharing: false }, T0 + 9000);
    check("📍 turned off on the phone: its position and trail are forgotten on the PC", (() => { const v = F.view(864e5, T0 + 9000).devices[0]; return !v.sharing && v.last === null && v.points === 0; })());
    F.here("app", { sharing: true, lat: -35.28, lng: 149.13 }, Date.now());
    check("wantsRelay: a sharing phone heard of lately keeps the relay listening after the 6 hours", F.wantsRelay(Date.now()) && !F.wantsRelay(Date.now() + 15 * 864e5));
    check("the store is <install>/phone/devices.json - gitignored, never in a package", /^\/phone\/$/m.test(rd(".gitignore")) && rd(".gitignore") === rd("misc", "_gitignore") && /! -path "\.\/phone\/\*"/.test(rd("scripts", "make_zips.sh")));

    // ---- Google: counted and priced
    const L = []; for (let i = 0; i < 10003; i++) L.push({ t: T0 + i, sku: "routes", ok: true }); L.push({ t: T0, sku: "routes", ok: false }, { t: T0, sku: "dynmap", ok: true });
    const p = GU.priced(L);
    check("priced: 10,003 route lookups = 3 past the 10,000 free = US$0.015; a refused call not billed; 1 map load free", p.routes.calls === 10003 && p.routes.failed === 1 && p.routes.billable === 3 && Math.abs(p.routes.usd - 0.015) < 1e-9 && p.routes.freeLeft === 0 && p.dynmap.usd === 0 && p.dynmap.freeLeft === 9999, p);
    const nov = new Date(2026, 10, 30, 12).getTime(), dec = new Date(2026, 11, 1, 12).getTime();
    const two = []; for (let i = 0; i < 10001; i++) two.push({ t: nov + i, sku: "routes", ok: true }); two.push({ t: dec, sku: "routes", ok: true });
    const c = GU.inRangeCost(two, "2026-12-01", "2026-12-31");
    check("inRangeCost: each month's allowance from the 1st - December's first call is free though November went over", c.usd === 0 && c.calls.routes === 1 && GU.inRangeCost(two, "2026-11-01", "2026-11-30").usd === 0.005);
    check("the prices are Google's (checked 15 Dec 2026): Compute Routes Essentials 10,000 free + US$5 / 1,000; Dynamic Maps 10,000 + US$7", GU.PRICES.routes.free === 10000 && GU.PRICES.routes.usd === 5 && GU.PRICES.dynmap.usd === 7 && GU.CHECKED === "2026-12-15");

    // ---- a route with its line, counted
    const c0 = core.getConfig(); c0.maps = { home: "12 Example St, Ainslie ACT", engine: "google", google: { on: true, key: "AIzaTESTKEY0000" } }; core.setConfig(c0);
    let seen = null;
    MP.FETCH.fn = async (url, body, headers) => { seen = { body, headers }; return { routes: [{ distanceMeters: 8100, duration: "720s", polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" } }] }; };
    const rt = await F.routeTo("app", { from: "home" });
    check("🗺 Route from home to the phone: from home, to its position, the line asked for (routes.polyline - still Essentials) and given back", seen.body.origin.address === "12 Example St, Ainslie ACT" && seen.body.destination.location.latLng.latitude === -35.28
      && /routes\.polyline\.encodedPolyline/.test(seen.headers["X-Goog-FieldMask"]) && !/TRAFFIC_AWARE/.test(JSON.stringify(seen.body)) && rt.poly === "_p~iF~ps|U_ulLnnqC_mqNvxq`@", { body: seen.body, rt });
    check("…its line decodes the same on the PC and on the page (Google's own example)", JSON.stringify(MP.decodePoly(rt.poly)) === JSON.stringify(BM.decodePoly(rt.poly)) && JSON.stringify(BM.decodePoly(rt.poly)) === "[[38.5,-120.2],[40.7,-120.95],[43.252,-126.453]]");
    MP.FETCH.fn = async () => { throw Object.assign(new Error("Google said: API key not valid"), { status: 502 }); };
    await MP.route({ from: "home", to: "Canberra Centre", mode: "drive" }).catch(() => null);
    const mo = GU.month();
    check("every Routes call is counted (one OK, one refused - not billed), with what it was", mo.skus.find((x) => x.sku === "routes").calls === 1 && mo.skus.find((x) => x.sku === "routes").failed === 1 && /home -> /.test(mo.last[1].what) && mo.usd === 0, mo);
    GU.note("dynmap", "📱 Phone docker map", true);
    const costs = await require(path.join(ROOT, "lib", "costs.js")).summary("month");
    const g = costs.rows.find((x) => x.id === "google");
    check("💲 Costs has a 🗺 Google Maps Platform row: the lookups and map loads, within the free allowance, US$0", !!g && g.usd === 0 && /1 route lookup/.test(g.sub) && /1 Google map load/.test(g.sub) && /within the free allowance/.test(g.sub), g);
    check("maps settings: the map engine (osm default, google), a bad one refused", MP.view().engine === "google" && throws(() => MP.save({ engine: "bing" }), /osm or google/) && (MP.save({ engine: "osm" }), MP.view().engine === "osm"));

    // ---- the page / phone code
    check("bgmap boundsOf; phonedock's lines", JSON.stringify(BM.boundsOf([[1, 2], [3, -4]])) === JSON.stringify({ s: 1, n: 3, w: -4, e: 2 }) && BM.boundsOf([]) === null
      && /No phone reports yet/.test(PD.statusText(null)) && /does not share/.test(PD.statusText({ name: "F", sharing: false })) && /📍 4 min ago · ±12 m · 🔋 54 %/.test(PD.statusText({ name: "F", sharing: true, last: { acc: 12, battery: 54 }, age: "4 min ago", ring: { on: false } }))
      && /2 route lookups \(9,998 free left\) · 0 Google map loads · US\$0\.00/.test(PD.usageText({ usd: 0, skus: [{ sku: "routes", calls: 2, freeLeft: 9998 }, { sku: "dynmap", calls: 0 }] })));
    const rl = rd("lib", "relayLink.js"), rg = rd("lib", "remoteGuard.js"), app = rd("mobile", "www", "app.js");
    check("away > 6 hours: the relay refuses everything but findOnly; it keeps polling (60 s) while a phone shares; the tunnel guard the same; the app's canRelay too",
      /findOnly\(head\.m, head\.p\)/.test(rl) && /if \(findAway\) return 60 \* 1000/.test(rl) && /findOnly\(req\.method, req\.originalUrl \|\| req\.url\)/.test(rg) && /BGFind\.findPath\(path, opts && opts\.method\)/.test(app));
    check("Google's key reaches the page only on this PC (jskey / used = isLoopback)", /app\.get\("\/api\/maps\/jskey", wrap\(\(req\) => \{ local\(req\)/.test(rd("routes", "maps.js")) && /app\.post\("\/api\/maps\/used", J, wrap\(\(req\) => \{ local\(req\)/.test(rd("routes", "maps.js")));
    const mf = rd("mobile", "android", "app", "src", "main", "AndroidManifest.xml"), mp = JSON.parse(rd("mobile", "package.json")), cc = JSON.parse(rd("mobile", "capacitor.config.json"));
    check("the APK: the background-geolocation plugin 1.3 (Capacitor 8), its permissions, useLegacyBridge, in the generated gradle files",
      /^\^1\.3\./.test(mp.dependencies["@capacitor-community/background-geolocation"]) && /ACCESS_BACKGROUND_LOCATION/.test(mf) && /FOREGROUND_SERVICE_LOCATION/.test(mf) && /POST_NOTIFICATIONS/.test(mf) && cc.android.useLegacyBridge === true
      && /capacitor-community-background-geolocation/.test(rd("mobile", "android", "capacitor.settings.gradle")) && /capacitor-community-background-geolocation/.test(rd("mobile", "android", "app", "capacitor.build.gradle")));
    check("the 📱 Phone docker is kept (docker_status floats.phone) and known to the ☰ menu", require(path.join(ROOT, "lib", "dockerStatus.js")).FLOATS.includes("phone") && /"win:phone": \["📱", "Phone"\]/.test(rd("static", "menudock.js")));
    check("Leaflet is vendored (no CDN) with its licence; routes mounted from routes/index.js; misc/server.js untouched",
      fs.existsSync(path.join(ROOT, "static", "vendor", "leaflet", "leaflet.js")) && fs.existsSync(path.join(ROOT, "static", "vendor", "LICENSE-leaflet.txt")) && /require\("\.\/phone"\)\.mount\(app\)/.test(rd("routes", "index.js")) && !/phoneFind|googleUsage/.test(rd("misc", "server.js")));
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  finally {
    MP.FETCH.fn = null;
    const c = core.getConfig(); if (cfg0) c.maps = cfg0; else delete c.maps; core.setConfig(c);
    F.setDir(""); GU.setDir("");
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
