#!/usr/bin/env node
/* bitGen Studio 3.395.0 against the RUNNING app (+ a real browser): 🗺 MAPS FOR SAM. Tim (15 Dec, verbatim): "can we give same access to google maps
 * and my location from pc or phone when remote to find distance, best route etc. bus timetables etc". Settings ▸ General ▸ 🗺 Maps typed and
 * clicked (home, work, ☐ Use the Google Routes API, the key - only its last 4 shown -, Test with a stand-in Google); in the ✨ quick prompt
 * her answer (a stand-in for /api/quick/talk with the route) has a 🗺 button that opens Google Maps (answered by the test); the chat docker's
 * talk hands the route on. The route itself: scripts/test-maps395.js; the phone's 📍: test-app389-ui. Tim's settings put back. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI395 Samantha";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.prompt = () => null; });
  const ev = (f, a) => p.evaluate(f, a);
  const URLM = "https://www.google.com/maps/dir/?api=1&origin=-35.280900%2C149.130000&destination=City%20Interchange&travelmode=transit";
  const MAPS = [{ label: "City Interchange by bus / light rail", url: URLM, summary: "31 mins, 9.1 km - bus R3 to City from Ainslie Shops at 8:42 am" }];
  const answer = { ok: true, name: NAME, reply: "Bus R3 from Ainslie Shops at 8:42 - in the city by 8:58.", llm: "x.gguf", suggestions: [], replies: [], sources: [], maps: MAPS, searched: [{ tool: "maps_route", ok: true, detail: "" }] };
  await p.route("**/api/quick/talk", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(answer) }));
  await p.route("**/api/characters/talk", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(answer) }));
  await p.route("**/api/maps/test", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, summary: "Parliament House -> Canberra Centre: 6 mins, 3.2 km" }) }));
  await ctx.route(/www\.google\.com\/maps/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>maps</title>" }));
  let was = null;
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Assistant && window.H3Talk && window.H3MapsSet, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    was = await ev(() => fetch("/api/maps/settings").then((r) => r.json()));
    // ⚙ Settings ▸ General ▸ 🗺 Maps
    await ev(() => { document.getElementById("openSettings").click(); });
    await p.waitForSelector("#s_mapHome", { state: "attached" });
    const box = await ev(() => { const h = document.getElementById("s_maps"), w = document.getElementById("s_websearch"); return { after: !!(w.compareDocumentPosition(h) & 4), text: h.textContent, keyType: document.getElementById("s_mapKey").type, on: document.getElementById("s_mapGoogle").checked }; });
    check("⚙ Settings ▸ General: the 🗺 Maps box under 🌐 Web search - home, work, ☐ Use the Google Routes API (off), a hidden key box, what it costs and where the position goes",
      box.after && box.keyType === "password" && /10,000 route lookups a month free/.test(box.text) && /never saved/.test(box.text) && /Can search the web/.test(box.text), box);
    await p.fill("#s_mapHome", "12 Example St, Ainslie ACT 2602"); await p.press("#s_mapHome", "Tab");
    await p.fill("#s_mapWork", "1 College Rd, Bruce ACT"); await p.press("#s_mapWork", "Tab"); await p.waitForTimeout(600);
    await p.check("#s_mapGoogle"); await p.waitForTimeout(600);
    await p.fill("#s_mapKey", "AIzaUITEST9876"); await p.waitForTimeout(1300);
    const s1 = await ev(() => fetch("/api/maps/settings").then((r) => r.json()));
    const ph = await ev(() => ({ key: document.getElementById("s_mapKey").value, ph: document.getElementById("s_mapKey").placeholder, st: document.getElementById("s_mapStatus").textContent }));
    check("typed + ticked: home / work kept, the Routes API on, the key saved - the box empties and shows only …9876", s1.home === "12 Example St, Ainslie ACT 2602" && s1.work === "1 College Rd, Bruce ACT" && s1.google.on && s1.google.tail === "9876" && ph.key === "" && /…9876/.test(ph.ph) && /Google Routes API/.test(ph.st), { s1, ph });
    await p.click("#s_mapTest"); await p.waitForFunction(() => /✓ Parliament House/.test(document.getElementById("s_mapStatus").textContent), null, { timeout: 6000 });
    check("Test: Google's answer said back (a stand-in here)", true);
    await ev(() => { const c = document.getElementById("settingsModal") || document.querySelector("dialog[open]"); try { if (c && c.close) c.close(); else if (c) c.style.display = "none"; } catch (e) { /* */ } });
    // ✨ quick prompt: her answer + 🗺
    await ev(async (n) => { await fetch("/api/assistant/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, speaksAs: "Sammy" }) }); }, NAME);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await ev((n) => { H3QuickPrompt.state().who = n; }, NAME);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpText").fill("how do I get into the city by bus?"); await p.locator("#qpText").press("Enter");
    await p.waitForSelector("#qpLog .qpm.assistant .pamaps a", { timeout: 8000 });
    const m = await ev(() => { const a = [...document.querySelectorAll("#qpLog .qpm.assistant")].pop().querySelector(".pamaps a"); return { t: a.textContent, href: a.href, title: a.title, target: a.target }; });
    check("her answer has a 🗺 button: \"🗺 City Interchange by bus / light rail\", Google Maps' route, the summary on hover", m.t === "🗺 City Interchange by bus / light rail" && m.href === URLM && /bus R3/.test(m.title) && m.target === "_blank", m);
    const [pop] = await Promise.all([ctx.waitForEvent("page", { timeout: 8000 }), p.click("#qpLog .qpm.assistant .pamaps a")]);
    check("a click opens Google Maps with the route", pop.url() === URLM, pop.url()); await pop.close();
    const t = await ev(async (n) => { H3Talk.talkWith(n); return H3Talk.route("next bus to Civic?"); }, NAME);
    check("the chat docker's talk hands the route on (pttalk)", t && t.maps && t.maps[0].url === URLM, t);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { await ev(async (o) => { const n = o.n, w = o.w || { home: "", work: "", google: { on: false } };
    await fetch("/api/maps/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ home: w.home || "", work: w.work || "", googleOn: !!(w.google && w.google.on), googleKey: w.google && w.google.hasKey ? undefined : "" }) });
    await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }); await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: "char:" + n }) });
    localStorage.removeItem("h3.qp.who"); if (window.H3Talk) H3Talk.talkWith(""); if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); }, { n: NAME, w: was }); await p.waitForTimeout(500); } catch (e) { /* the page went */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
