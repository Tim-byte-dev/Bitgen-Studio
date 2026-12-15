#!/usr/bin/env node
/* bitGen Studio 3.402.0 against the RUNNING app (+ a real browser): 📟 A FINDER PHONE IN THE 📱 PHONE DOCKER. ＋ 📟 Finder phone (its name
 * asked in bitGen's own box - never window.prompt) -> the PC's address + a 6-digit code; the code claimed as the finder app does (POST
 * /api/phone/finder/claim) and a check-in -> its chip "📟 Kitchen phone"; picked: 🔔 Ring -> the PC rings it (its next check-in says so);
 * 🗑 asks once more, then it is unpaired (its key refused). phone/devices.json, phone/finders.json and docker_status.json are put back. */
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
const ROOT = path.join(__dirname, ".."), DEV = path.join(ROOT, "phone", "devices.json"), FIN = path.join(ROOT, "phone", "finders.json"), DSF = path.join(ROOT, "docker_status.json");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (p, body, h) => { const r = await fetch(URL_ + p, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, h || {}), body: JSON.stringify(body || {}) }); return { status: r.status, j: await r.json().catch(() => ({})) }; };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const keep = (f) => (fs.existsSync(f) ? fs.readFileSync(f) : null), kDev = keep(DEV), kFin = keep(FIN), kDS = keep(DSF);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.prompt = () => null; try { localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const ev = (f, a) => p.evaluate(f, a);
  try {
    try { fs.unlinkSync(DEV); } catch (e) { /* none */ } try { fs.unlinkSync(FIN); } catch (e) { /* none */ }
    await post("/api/phone/app/here", { sharing: true, name: "Galaxy Z Fold", lat: -35.2809, lng: 149.13, acc: 12, battery: 54 });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PhoneDock && window.SecFloat && SecFloat.windows.phone && SecFloat.windows.phone.placed && document.getElementById("tPhone"), null, { timeout: 90000 });
    await ev(() => { if (document.getElementById("sf-phone").classList.contains("sf-hidden")) document.getElementById("tPhone").click(); });
    await p.waitForFunction(() => /Galaxy Z Fold/.test((document.getElementById("phStat") || {}).textContent || ""), null, { timeout: 15000 });
    await p.click("#phAddFinder");
    await p.waitForFunction(() => document.getElementById("askdlg") && document.getElementById("askdlg").open, null, { timeout: 5000 });
    await ev(() => { const d = document.getElementById("askdlg"), i = d.querySelector("input"); i.value = "Kitchen phone"; i.dispatchEvent(new Event("input")); });
    await p.keyboard.press("Enter");
    await p.waitForFunction(() => !document.getElementById("phFinderCode").hidden, null, { timeout: 6000 });
    const box = await ev(() => document.getElementById("phFinderCode").textContent);
    const code = (/\b(\d{6})\b/.exec(box) || [])[1];
    check("＋ 📟 Finder phone: asks its name in bitGen's box, then the PC's address and a 6-digit code (10 minutes)", !!code && /bitGen Finder/.test(box) && /:8311/.test(box) && /10 minutes/.test(box), box);
    const c = await post("/api/phone/finder/claim", { code, name: "Kitchen phone", model: "Samsung A12" });
    const KEY = c.j.id + "." + c.j.secret;
    const h1 = await post("/api/phone/" + c.j.id + "/here", { sharing: true, lat: -35.29, lng: 149.14, acc: 9, battery: 80, bg: true }, { "x-bitgen-finder": KEY });
    check("the finder app's claim with that code -> its key; its check-in is answered", c.status === 200 && c.j.id === "finder1" && h1.status === 200 && h1.j.ring === false, { c, h1 });
    await ev(() => H3PhoneDock.refresh && H3PhoneDock.refresh());
    await p.waitForSelector('#phDevs [data-phdev="finder1"]', { timeout: 15000 });
    const chips = await ev(() => [...document.querySelectorAll("#phDevs [data-phdev]")].map((x) => x.textContent));
    await p.click('#phDevs [data-phdev="finder1"]');
    const st = await ev(() => ({ stat: document.getElementById("phStat").textContent, forget: !document.getElementById("phForget").hidden }));
    check("its chip \"📟 Kitchen phone\" beside \"📱 Galaxy Z Fold\"; picked: its line (🔋 80%) and 🗑 for a finder", chips.includes("📟 Kitchen phone") && chips.includes("📱 Galaxy Z Fold") && /Kitchen phone/.test(st.stat) && /80/.test(st.stat) && st.forget, { chips, st });
    await p.click("#phRing");
    await p.waitForFunction(() => /Stop ringing/.test(document.getElementById("phRing").textContent), null, { timeout: 8000 });
    const h2 = await post("/api/phone/finder1/here", { sharing: true, bg: true }, { "x-bitgen-finder": KEY });
    check("🔔 Ring: its next check-in says ring (every 5 s)", h2.j.ring === true && h2.j.every === 5, h2);
    await post("/api/phone/finder1/ring/stop", {}, { "x-bitgen-finder": KEY });
    await p.click("#phForget");
    const sure = await ev(() => document.getElementById("phForget").textContent);
    await p.click("#phForget");
    await p.waitForFunction(() => !document.querySelector('#phDevs [data-phdev="finder1"]'), null, { timeout: 8000 });
    const h3 = await post("/api/phone/finder1/here", { sharing: true }, { "x-bitgen-finder": KEY, "x-forwarded-for": "192.168.1.50" });
    check("🗑 asks \"Sure? unpair Kitchen phone\", then it is gone - and its key is refused", /Sure\? unpair Kitchen phone/.test(sure) && (h3.status === 401 || h3.status === 403), { sure, h3: h3.status });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  finally {
    const put = (f, k) => { if (k) fs.writeFileSync(f, k); else { try { fs.unlinkSync(f); } catch (e) { /* none */ } } };
    put(DEV, kDev); put(FIN, kFin); if (kDS) fs.writeFileSync(DSF, kDS);
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
