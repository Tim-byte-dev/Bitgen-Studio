#!/usr/bin/env node
/* bitGen Studio 3.398.0 against the RUNNING app (+ a real browser): 📱 THE PHONE DOCKER. A phone reports (POST /api/phone/app/here,
 * as the bitGen app does), the docker shows it - its line, the OpenStreetMap map (Leaflet, from static/vendor) with its marker and
 * accuracy circle; 🔔 Ring is CLICKED -> the next check-in is told to ring, the button says ■ Stop ringing; the phone hushes itself ->
 * back to 🔔; 🕘 7 days draws the trail; 🗺 Route from home without a Google key gives the Google Maps link; Sam's "📍 On the map" draws
 * her route's line; Settings ▸ 🗺 Maps has the Map choice and Google's monthly count. phone/devices.json + config.maps are put back. */
"use strict";
const path = require("path"), fs = require("fs"), http = require("http");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, ".."), DEV = path.join(ROOT, "phone", "devices.json"), DSF = path.join(ROOT, "docker_status.json");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = (p, body) => new Promise((ok, no) => {
  const u = new URL(p, URL_), data = JSON.stringify(body || {});
  const rq = http.request({ host: u.hostname, port: u.port, path: u.pathname, method: "POST", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) } }, (res) => { let b = ""; res.on("data", (c) => { b += c; }); res.on("end", () => { try { ok(JSON.parse(b)); } catch (e) { ok(b); } }); });
  rq.on("error", no); rq.end(data);
});
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const kept = fs.existsSync(DEV) ? fs.readFileSync(DEV) : null, keptDS = fs.existsSync(DSF) ? fs.readFileSync(DSF) : null;
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept().catch(() => {}));
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const ev = (f, a) => p.evaluate(f, a);
  let maps0 = null;
  try {
    maps0 = await (await fetch(URL_ + "api/maps/settings")).json();
    await post("/api/maps/settings", { engine: "osm" });
    try { fs.unlinkSync(DEV); } catch (e) { /* none */ }
    const now = Date.now();
    await post("/api/phone/app/here", { sharing: true, name: "Galaxy Z Fold", lat: -35.2809, lng: 149.1300, acc: 12, battery: 54, at: now - 30 * 60e3 });
    await post("/api/phone/app/here", { sharing: true, lat: -35.2902, lng: 149.1352, acc: 15, at: now - 10 * 60e3 });
    await post("/api/phone/app/here", { sharing: true, lat: -35.3082, lng: 149.1244, acc: 12, battery: 52, at: now - 60e3 });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PhoneDock && window.SecFloat && SecFloat.windows.phone && SecFloat.windows.phone.placed && document.getElementById("tPhone"), null, { timeout: 90000 });
    await p.waitForTimeout(1500);
    check("📱 Phone is in the statusbar", (await ev(() => document.getElementById("tPhone").textContent)) === "📱 Phone");
    // 3.398.1: shown (not toggled - a kept layout may already have it open, then a click would close it)
    await ev(() => { if (document.getElementById("sf-phone").classList.contains("sf-hidden")) document.getElementById("tPhone").click(); });
    await p.waitForFunction(() => /Galaxy Z Fold/.test((document.getElementById("phStat") || {}).textContent || "") && document.querySelector("#phMap .leaflet-container, #phMap.leaflet-container"), null, { timeout: 15000 });
    const st = await ev(() => document.getElementById("phStat").textContent);
    check("its line: the name, seen 1 min ago, ±12 m, 🔋 52 %", /Galaxy Z Fold · 📍 1 min ago · ±12 m · 🔋 52 %/.test(st), st);
    const m1 = await ev(() => ({ markers: document.querySelectorAll("#phMap path.leaflet-interactive").length, attr: (document.querySelector("#phMap .leaflet-control-attribution") || {}).textContent || "", leaflet: !!window.L && L.version }));
    check("the OpenStreetMap map (Leaflet from static/vendor, © OpenStreetMap shown) with the phone's marker + accuracy circle", m1.leaflet === "1.9.4" && /OpenStreetMap/.test(m1.attr) && m1.markers >= 2, m1);
    // 3.398.1: the floating docker's edge dragged - the map follows its box (not only the window)
    const w0 = await ev(() => H3PhoneDock.state().map.size()[0]);
    const grip = await ev(() => { const g = document.querySelector("#sf-phone .dfg-e") || document.querySelector("#sf-phone [class*='dfg-e']"); if (!g) return null; const r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (grip) { await p.mouse.move(grip.x, grip.y); await p.mouse.down(); await p.mouse.move(grip.x + 180, grip.y, { steps: 8 }); await p.mouse.up(); }
    else await ev(() => { document.getElementById("sf-phone").style.width = (document.getElementById("sf-phone").offsetWidth + 180) + "px"; });
    await p.waitForTimeout(400);
    const sz = await ev(() => ({ leaflet: H3PhoneDock.state().map.size()[0], box: document.getElementById("phMap").clientWidth }));
    check("the floating docker made 180 px wider (its edge dragged): the map's own size follows its box", sz.box > w0 + 100 && Math.abs(sz.leaflet - sz.box) <= 2, { w0, sz, grip: !!grip });
    // 🔔
    await p.click("#phRing");
    await p.waitForFunction(() => /Stop ringing/.test(document.getElementById("phRing").textContent), null, { timeout: 8000 });
    let r = await post("/api/phone/app/here", { sharing: true });
    check("🔔 Ring clicked: the button says ■ Stop ringing and the phone's next check-in is told to ring (every 5 s)", r.ring === true && r.every === 5, r);
    await post("/api/phone/app/ring/stop", {});
    await ev(() => H3PhoneDock.refresh());
    await p.waitForFunction(() => /🔔 Ring/.test(document.getElementById("phRing").textContent), null, { timeout: 8000 });
    check("…the phone stopped it itself: back to 🔔 Ring", true);
    // the trail
    await p.selectOption("#phTrail", "604800000"); await p.waitForTimeout(800);
    const tl = await ev(() => H3PhoneDock.state().data.devices[0].trail.length);
    check("🕘 7 days: the trail (3 places) is drawn as a line", tl === 3 && (await ev(() => document.querySelectorAll("#phMap path.leaflet-interactive").length)) >= 3, tl);
    // 🗺 route without a key
    const g0 = await (await fetch(URL_ + "api/maps/settings")).json();
    if (!(g0.google.on && g0.google.hasKey)) {
      await p.click("#phRoute");
      await p.waitForFunction(() => /Google Maps/.test(document.getElementById("phRouteTxt").textContent), null, { timeout: 10000 });
      const rt = await ev(() => ({ t: document.getElementById("phRouteTxt").textContent, a: (document.querySelector("#phRouteTxt a") || {}).href || "" }));
      check("🗺 Route from home without a Google key: the Google Maps link to the phone (no numbers guessed)", /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&/.test(rt.a) && /-35\.3082/.test(decodeURIComponent(rt.a)), rt);
    } else check("🗺 Route from home (a Google key is saved here - not called by this test)", true);
    // Sam's route on the map
    await ev(() => H3PhoneDock.showRoute({ label: "Canberra Centre", summary: "12 mins, 3.2 km", url: "https://www.google.com/maps/dir/?api=1&destination=x", poly: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" }));
    await p.waitForTimeout(600);
    const sr = await ev(() => ({ t: document.getElementById("phRouteTxt").textContent, route: H3PhoneDock.state().route }));
    check("Sam's 📍 On the map: her route's line drawn, its text above the map", sr.route && sr.route.length === 3 && /Canberra Centre: 12 mins, 3\.2 km/.test(sr.t), sr);
    // the settings
    await ev(() => { const b2 = document.getElementById("openSettings"); if (b2) b2.click(); });
    await p.waitForTimeout(900);
    const se = await ev(() => ({ sel: !!document.getElementById("s_mapEngine"), v: (document.getElementById("s_mapEngine") || {}).value, use: (document.getElementById("s_mapUse") || {}).textContent || "" }));
    check("Settings ▸ 🗺 Maps: Map in bitGen (OpenStreetMap / Google) + what Google cost this month", se.sel && se.v === "osm" && /^Google this month \(\d{4}-\d{2}\): \d+ route lookups? \([\d,]+ free left\) · \d+ map loads? \([\d,]+ free left\) · US\$\d+\.\d\d/.test(se.use), se);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + e.message); }
  finally {
    await b.close();
    if (keptDS) fs.writeFileSync(DSF, keptDS);
    if (kept) fs.writeFileSync(DEV, kept); else { try { fs.unlinkSync(DEV); fs.rmdirSync(path.dirname(DEV)); } catch (e) { /* none */ } }
    if (maps0) await post("/api/maps/settings", { engine: maps0.engine || "osm" }).catch(() => null);
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
