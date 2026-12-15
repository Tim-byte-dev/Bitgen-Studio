#!/usr/bin/env node
/* bitGen Studio 3.400.0 in a REAL browser: the 📱 bitGen app's 🗺 MAP TAB following a route with the phone's GPS (the app's page as
 * http://localhost, its requests "from the network", paired with the link - like test-app389-ui). Tim (15 Dec, verbatim): "can we add the
 * map to the app and give it gps? to follow the route". The GPS is Playwright's (context.setGeolocation - each move is a new fix for
 * watchPosition); the map tiles are a blank picture (no internet here); POST /api/maps/nav is a stand-in made by lib/mapsNav.js's own
 * joinSteps from a Google-shaped answer (the server side is test-nav400). Clicked through:
 *   🗺 Map: the map + the blue dot -> "Marcus Clarke St" 🚗 Go: ONE call with the phone's position -> the line, 🚩 "Head south …" said,
 *   1.6 km · 4 min · arrive …; moving along: ⬅ "Turn left onto Barry Dr" in 170 m and "In 150 metres, turn left …" said once; 3 fixes
 *   300 m away -> ↻ Re-route (by hand - a second call only when tapped); at the end 🏁 "You've arrived."; ✕ ends it; no key -> 🗺 Open in
 *   Google Maps; 🗂 Sam's route -> 📍 Follow opens the Map tab and asks for that place by that mode. SHOT=/tmp writes nav400.png.
 * Remote access is switched on for the test and back off at the end; the assistant made here is removed. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, "");
const ROOT = path.join(__dirname, "..");
const WWW = path.join(ROOT, "mobile", "www");
const XFF = { "x-forwarded-for": "192.168.1.50" };
const NAME = "UI400 Sam";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = (p, b) => fetch(URL_ + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=", "base64");
function enc(pts) {
  let o = "", pl = 0, pg = 0;
  const e = (v) => { v = v < 0 ? ~(v << 1) : v << 1; let s = ""; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
  for (const [a, b] of pts) { const la = Math.round(a * 1e5), lo = Math.round(b * 1e5); o += e(la - pl) + e(lo - pg); pl = la; pg = lo; }
  return o;
}
const P0 = [-35.27, 149.13], P1 = [-35.275, 149.13], P2 = [-35.275, 149.135], P3 = [-35.28, 149.135];
const RAW = [{ text: "Head south on Northbourne Ave", maneuver: "DEPART", m: 556, s: 80, poly: enc([P0, [-35.2725, 149.13], P1]) },
  { text: "Turn left onto Barry Dr", maneuver: "TURN_LEFT", m: 455, s: 70, poly: enc([P1, [-35.275, 149.1325], P2]) },
  { text: "Turn right onto Marcus Clarke St", maneuver: "TURN_RIGHT", m: 556, s: 90, poly: enc([P2, [-35.2775, 149.135], P3]) }];
const J = require(path.join(ROOT, "lib", "mapsNav.js")).joinSteps(RAW, "");
const PLAN = { ok: true, to: "Marcus Clarke St", mode: "driving", url: "https://www.google.com/maps/dir/?api=1&destination=Marcus%20Clarke%20St&travelmode=driving", distance: "1.6 km", duration: "4 mins", seconds: 240, meters: 1567, summary: "4 mins, 1.6 km", warnings: [], path: J.path, steps: J.steps };
(async () => {
  try { const r = await fetch(URL_ + "/"); if (!r.ok) throw 0; } catch { console.log("FAIL: no studio at " + URL_); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const was = await (await fetch(URL_ + "/api/remote/status")).json();
  await post("/api/remote/enable", { on: true });
  await post("/api/remote/e2e-bound", { host: "0.0.0.0" });
  const made = [];
  const b = await chromium.launch({ args: ["--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests"] });
  try {
    await post("/api/assistant/ensure", { name: NAME, speaksAs: "Sam" });
    const L = await (await post("/api/remote/link", {})).json();
    if (!L.url) { console.log("FAIL: this machine has no network address for a pairing link: " + JSON.stringify(L).slice(0, 200)); fail++; return; }
    const host = new URL(L.url).host;
    const ctx = await b.newContext({ viewport: { width: 412, height: 880 }, extraHTTPHeaders: XFF, geolocation: { latitude: P0[0], longitude: P0[1], accuracy: 8 }, permissions: ["geolocation"] });
    const p = await ctx.newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.route("http://localhost/**", (rt) => {
      const u = new URL(rt.request().url()), f = path.join(WWW, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname));
      if (!f.startsWith(WWW) || !fs.existsSync(f)) return rt.fulfill({ status: 404, body: "" });
      rt.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
    });
    await p.route("https://tile.openstreetmap.org/**", (rt) => rt.fulfill({ status: 200, contentType: "image/png", body: PNG }));
    await p.route((u) => u.host === host, (rt) => rt.continue({ url: rt.request().url().replace("//" + host, "//" + new URL(URL_).host) }));
    const calls = []; let answer = PLAN;
    await p.route((u) => u.pathname === "/api/maps/nav", (rt) => { calls.push(JSON.parse(rt.request().postData() || "{}")); rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(answer) }); });
    await p.route((u) => u.pathname === "/api/quick/talk", (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, reply: "The R3 gets you there in 31 minutes.", llm: "x.gguf", suggestions: [], replies: [], maps: [{ label: "City Interchange by bus", url: "https://www.google.com/maps/dir/?api=1&destination=City%20Interchange&travelmode=transit", summary: "31 mins" }] }) }));
    await p.route((u) => u.pathname === "/api/characters/speak", (rt) => rt.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "no voice" }) }));
    await p.addInitScript(() => { window.__said = [];
      try { if (window.speechSynthesis) { window.speechSynthesis.speak = (u) => { window.__said.push(u.text); setTimeout(() => { try { u.onend && u.onend(); } catch (e) { /* */ } }, 5); }; window.speechSynthesis.cancel = () => {}; } } catch (e) { /* */ } });
    await p.goto("http://localhost/index.html");
    await p.waitForFunction(() => window.BG && !document.getElementById("v-connect").hidden, null, { timeout: 10000 });
    await p.fill("#devName", "Test phone"); await p.fill("#linkIn", L.url); await p.click("#pairBtn");
    await p.waitForFunction(() => !document.getElementById("v-create").hidden && /●/.test(document.getElementById("conn").textContent), null, { timeout: 20000 });
    // 🗺 the tab
    await p.click('#tabs button[data-v="map"]');
    await p.waitForFunction(() => !document.getElementById("v-map").hidden && BGNav.state().dot, null, { timeout: 10000 });
    const m0 = await p.evaluate(() => { const r = document.getElementById("navMap").getBoundingClientRect(), s = BGNav.state(); return { w: r.width, h: r.height, leaflet: !!document.querySelector("#navMap.leaflet-container"), dot: s.dot.getLatLng(), credit: document.querySelector("#navMap .leaflet-control-attribution").textContent, tabs: [...document.querySelectorAll("#tabs button")].map((x) => x.dataset.v).join() }; });
    check("🗺 Map is a tab (after 🗂 Sam): Leaflet's map fills the screen between the bars, the blue dot where the phone is, the OpenStreetMap credit",
      m0.tabs === "create,queue,gallery,talk,sam,map,settings" && m0.leaflet && m0.w > 360 && m0.h > 400 && Math.abs(m0.dot.lat - P0[0]) < 1e-6 && /OpenStreetMap contributors/.test(m0.credit), m0);
    // Go
    await p.fill("#navTo", "Marcus Clarke St"); await p.click('#navModes button[data-m="drive"]'); await p.click("#navGo");
    await p.waitForFunction(() => !document.getElementById("navNext").hidden && !document.getElementById("navBar").hidden, null, { timeout: 8000 });
    await p.waitForFunction(() => /Head south/.test(document.getElementById("navNextText").textContent) && window.__said.length > 0, null, { timeout: 6000 });
    const g = await p.evaluate(() => ({ arrow: document.getElementById("navArrow").textContent, text: document.getElementById("navNextText").textContent, left: document.getElementById("navLeft").textContent, said: window.__said.slice(), lines: document.querySelectorAll("#navMap .leaflet-overlay-pane path").length, msg: document.getElementById("navMsg").textContent }));
    check("Go: ONE call to the PC with the place, 🚗 and the phone's position", calls.length === 1 && calls[0].to === "Marcus Clarke St" && calls[0].mode === "drive" && Math.abs(calls[0].loc.lat - P0[0]) < 1e-6 && calls[0].loc.acc === 8, calls);
    check("…the route on the map (the line, the end, the dot), 🚩 \"Head south on Northbourne Ave\" shown and said, 1.6 km · 4 min · arrive <time>",
      g.lines >= 4 && g.arrow === "🚩" && g.text === "Head south on Northbourne Ave" && /^1\.6 km · 4 min · arrive \d{1,2}:\d{2} [ap]m$/.test(g.left) && g.said[0] === "Head south on Northbourne Ave" && /4 mins, 1\.6 km/.test(g.msg), g);
    // moving along
    await ctx.setGeolocation({ latitude: -35.2722, longitude: 149.13, accuracy: 8 }); await p.waitForTimeout(400);
    await ctx.setGeolocation({ latitude: -35.2735, longitude: 149.13, accuracy: 8 });
    await p.waitForFunction(() => /Barry Dr/.test(document.getElementById("navNextText").textContent), null, { timeout: 6000 });
    await p.waitForTimeout(300);
    const s1 = await p.evaluate(() => ({ arrow: document.getElementById("navArrow").textContent, text: document.getElementById("navNextText").textContent, far: document.getElementById("navNextIn").textContent, left: document.getElementById("navLeft").textContent, said: window.__said.slice(), re: document.getElementById("navReroute").hidden }));
    check("moving down the first street: ⬅ \"Turn left onto Barry Dr\" in 170 m; ~1.2 km · 3 min left; \"In 150 metres, turn left onto Barry Dr\" said once",
      s1.arrow === "⬅" && s1.text === "Turn left onto Barry Dr" && s1.far === "170 m" && /^1\.2 km · 3 min/.test(s1.left) && s1.said.filter((t) => t === "In 150 metres, turn left onto Barry Dr").length === 1 && s1.re === true, s1);
    // off the route
    for (const lng of [149.1335, 149.1336, 149.1337]) { await ctx.setGeolocation({ latitude: -35.2735, longitude: lng, accuracy: 10 }); await p.waitForTimeout(350); }
    await p.waitForFunction(() => !document.getElementById("navReroute").hidden, null, { timeout: 5000 });
    const off = await p.evaluate(() => ({ said: window.__said.slice() }));
    check("3 fixes ~300 m off the route: ↻ Re-route shows, \"You're off the route.\" said - and NO call by itself", calls.length === 1 && off.said.includes("You're off the route."), { calls: calls.length, said: off.said });
    await p.click("#navReroute");
    await p.waitForFunction((n) => window.__n !== n, calls.length, { timeout: 300 }).catch(() => {});
    await p.waitForTimeout(800);
    check("↻ Re-route (tapped): a second call, from where the phone is now", calls.length === 2 && Math.abs(calls[1].loc.lng - 149.1337) < 1e-6 && calls[1].to === "Marcus Clarke St", calls);
    // the end
    await ctx.setGeolocation({ latitude: P3[0] + 0.00005, longitude: P3[1], accuracy: 8 });
    await p.waitForFunction(() => /You're there/.test(document.getElementById("navNextText").textContent), null, { timeout: 6000 });
    const e1 = await p.evaluate(() => ({ arrow: document.getElementById("navArrow").textContent, said: window.__said.slice(), left: document.getElementById("navLeft").textContent, msg: document.getElementById("navMsg").textContent }));
    check("at the end: 🏁 You're there - Marcus Clarke St, \"You've arrived.\" said, 🏁 Arrived <time>; no position error shown while fixes come", e1.arrow === "🏁" && e1.said.includes("You've arrived.") && /^🏁 Arrived \d{1,2}:\d{2} [ap]m$/.test(e1.left) && !/No position/.test(e1.msg), e1);
    if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, "nav400.png") });
    await p.click("#navEnd");
    const e2 = await p.evaluate(() => ({ next: document.getElementById("navNext").hidden, bar: document.getElementById("navBar").hidden, nav: !!BGNav.state().nav, lines: document.querySelectorAll("#navMap .leaflet-overlay-pane path").length }));
    check("✕ ends it: the banner and the bar go, the line too (the dot stays)", e2.next && e2.bar && !e2.nav && e2.lines === 2, e2);
    // no key
    answer = { ok: false, url: "https://www.google.com/maps/dir/?api=1&destination=Civic&travelmode=driving", note: "Only the Google Maps link - the distance, time and bus legs need the Google Routes API key (Settings ▸ General ▸ 🗺 Maps)." };
    await p.fill("#navTo", "Civic"); await p.click("#navGo");
    await p.waitForFunction(() => !document.getElementById("navOpen").hidden, null, { timeout: 6000 });
    const nk = await p.evaluate(() => { let u = ""; const w = window.open; window.open = (x) => { u = x; return null; }; document.getElementById("navOpen").click(); window.open = w; return { msg: document.getElementById("navMsg").textContent, u, nav: !!BGNav.state().nav }; });
    check("no Google key on the PC: why, and 🗺 Open in Google Maps (it navigates itself)", /Google Routes API key/.test(nk.msg) && nk.u === answer.url && !nk.nav, nk);
    // 🗂 Sam's route -> 📍 Follow
    answer = PLAN;
    await p.click('#tabs button[data-v="sam"]');
    await p.waitForFunction(() => !document.getElementById("v-sam").hidden && /🗂 Sam$/.test(document.getElementById("samWho").textContent), null, { timeout: 10000 });
    await p.click('#samSeg button[data-p="chat"]').catch(() => {});
    await p.fill("#samText", "how do I get to the interchange?"); await p.click("#samSend");
    await p.waitForSelector("#samLog .sammaps .btn", { timeout: 8000 });
    const fb = await p.evaluate(() => [...document.querySelectorAll("#samLog .sammaps .btn")].map((x) => x.textContent));
    await p.locator("#samLog .sammaps .btn", { hasText: "📍 Follow" }).last().click();
    await p.waitForFunction(() => !document.getElementById("v-map").hidden, null, { timeout: 5000 });
    await p.waitForTimeout(800);
    check("🗂 Sam's route: 🗺 the link + 📍 Follow -> the Map tab, asking for City Interchange by 🚌 from where the phone is",
      fb.includes("📍 Follow") && calls.length === 4 && calls[3].to === "City Interchange" && calls[3].mode === "transit" && (await p.evaluate(() => document.querySelector('#navModes button.on').dataset.m)) === "transit", { fb, last: calls[calls.length - 1], n: calls.length });
    // 3.402.0: 📟 Devices - a finder phone (paired here as the finder app would) listed under the map: 🔔 Ring, 📍 on the map
    const nf = await (await post("/api/phone/finder/new", { name: "Kitchen phone" })).json();
    const cl = await (await post("/api/phone/finder/claim", { code: nf.code, name: "Kitchen phone", model: "A12" })).json();
    await fetch(URL_ + "/api/phone/" + cl.id + "/here", { method: "POST", headers: { "Content-Type": "application/json", "X-Bitgen-Finder": cl.id + "." + cl.secret }, body: JSON.stringify({ sharing: true, lat: -35.29, lng: 149.14, acc: 9, battery: 80 }) });
    made.push(cl.id);
    await p.click('#tabs button[data-v="map"]');
    await p.click("#navDevs summary");
    await p.waitForSelector("#navDevList .navdev", { timeout: 8000 });
    const dv = await p.evaluate(() => document.querySelector("#navDevList .navdev").textContent);
    await p.click("#navDevList .navdev .devRing");
    await p.waitForFunction(() => /■ Stop/.test(document.querySelector("#navDevList .navdev .devRing").textContent), null, { timeout: 8000 });
    const ringOn = ((await (await fetch(URL_ + "/api/phone?since=1")).json()).devices || []).find((d) => d.id === cl.id).ring.on;
    await p.click("#navDevList .navdev .devSee");
    const cen = await p.evaluate(() => { const c = BGNav.state().map.getCenter(); return [c.lat, c.lng]; });
    check("📟 Devices under the map: the finder phone (age, ±9 m, 🔋 80%); 🔔 Ring rings it on the PC (■ Stop now); 📍 centres the map on it",
      /Kitchen phone/.test(dv) && /±9 m/.test(dv) && /🔋80%/.test(dv) && ringOn === true && Math.abs(cen[0] + 35.29) < 1e-4 && Math.abs(cen[1] - 149.14) < 1e-4, { dv, ringOn, cen });
    check("no page errors", errs.length === 0, errs);
    await ctx.close();
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  finally {
    for (const id of made) await fetch(URL_ + "/api/phone/" + id, { method: "DELETE" }).catch(() => {});   // 3.402.0: the finder unpaired
    await fetch(URL_ + "/api/characters/" + encodeURIComponent(NAME), { method: "DELETE" }).catch(() => {});
    await post("/api/quick/clear", { ctx: "char:" + NAME }).catch(() => {});
    await post("/api/remote/revoke", {});
    await post("/api/remote/enable", { on: !!was.enabled });
    await post("/api/remote/e2e-bound", { host: was.bound || "127.0.0.1" });
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
