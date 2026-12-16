#!/usr/bin/env node
/* bitGen Studio — 3.408.0 in a REAL browser: 📞 a phone number in Sam's answer on the phone app is TAPPED and the phone's own dialer is asked
 * to open with it. Tim (16 Dec, verbatim): "if sam gives me a phone number to call and i am in the phone app can i click the number to make the
 * call using the normal phone?"
 * The app's own page code (mobile/www/lib/sam.js + app.css) in Chromium with a stand-in for the native PhoneLog plugin (the real one opens
 * Intent.ACTION_DIAL - compiled in test-phonelogs406-java; a phone is needed to see the dialer itself). Needs no server. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 412, height: 900 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body><div id="samLog" class="samlog"></div></body></html>');
    await p.addStyleTag({ path: path.join(ROOT, "mobile", "www", "app.css") });
    await p.evaluate(() => { window.__dialed = []; window.Capacitor = { Plugins: { PhoneLog: { dial: (o) => { window.__dialed.push(o.number); return Promise.resolve(); } } } }; });
    await p.addScriptTag({ path: path.join(ROOT, "mobile", "www", "lib", "sam.js") });
    const reply = "The Hyatt has a room for $480 a night on 20/12 - ring them on (02) 6270 1234, or their bookings line 1300 123 456. Booking number 88412345.";
    await p.evaluate((t) => { const d = document.createElement("div"); d.className = "t pc"; d.appendChild(BGSam.wordsEl(t)); document.getElementById("samLog").appendChild(d); }, reply);
    const links = await p.evaluate(() => [...document.querySelectorAll("#samLog a.tel")].map((a) => ({ text: a.textContent, href: a.getAttribute("href"), color: getComputedStyle(a).textDecorationLine })));
    const words = await p.evaluate(() => document.querySelector("#samLog .words").textContent);
    check("Sam's words show as she wrote them, with the two phone numbers as links (not the price, the date or the booking number)",
      words === reply && links.length === 2 && links[0].text === "(02) 6270 1234" && links[0].href === "tel:0262701234" && links[1].href === "tel:1300123456" && /underline/.test(links[0].color), { links, words });
    await p.locator("#samLog a.tel", { hasText: "(02) 6270 1234" }).tap().catch(() => p.locator("#samLog a.tel", { hasText: "(02) 6270 1234" }).click());
    await p.waitForTimeout(200);
    const after = await p.evaluate(() => ({ dialed: window.__dialed.slice(), url: location.href }));
    check("a tap asks the phone's own dialer to open with that number (PhoneLog.dial) - the app stays where it is", after.dialed.join() === "0262701234" && /^about:blank|^data:/.test(after.url), after);
    await p.locator("#samLog a.tel", { hasText: "1300 123 456" }).click(); await p.waitForTimeout(150);
    check("…the other number too", (await p.evaluate(() => window.__dialed.slice())).join() === "0262701234,1300123456");
    check("no page errors", !errs.length, errs);
  } catch (e) { check("no exception: " + (e && e.message), false); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
