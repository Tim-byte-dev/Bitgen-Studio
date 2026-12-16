#!/usr/bin/env node
/* bitGen Studio 3.418.0 against the RUNNING app (+ a real browser): 🏠 HOME & PLACES in the character editor. Tim (16 Dec, verbatim): "add a
 * new tab to character editor for accommodation. and places - like corner shop, distance and time to get there walking,
 * bus,train,car,plane. …". A place timed on a drive (the real lib) shows in the table; Accommodation typed and saved; a place added with
 * only its walk typed - the rest worked out; a timed walk typed into the corner shop - the guesses follow. Cleaned up at the end. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const NAME = "UI418 Theo";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), P = require(path.join(ROOT, "lib", "characterPlaces.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  // a place learned on a trip (the real lib): a drive, the corner shop 7 minutes in
  const t0 = Date.now() - 10 * 60000; P.step(dir, "let's go for a drive", t0); P.step(dir, "there's a corner shop here", t0 + 7 * 60000); P.step(dir, "we're home", t0 + 9 * 60000);
  const file = (f) => { try { return fs.readFileSync(path.join(dir, f), "utf8"); } catch (e) { return ""; } };
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabHome"]').click();
    await p.waitForSelector("#chTabHome .mindplace", { timeout: 6000 });
    const notes = await ev(() => [...document.querySelectorAll("#chTabHome .mindnote b")].map((x) => x.textContent));
    check("🏠 Home & places: Accommodation, Rooms (3.422.0) and Places", notes.join("|") === "Accommodation|Rooms|Places", notes);
    const row = await ev(() => { const r = document.querySelector("#chTabHome .mindplace"); return Object.fromEntries([["name", r.querySelector(".mindt").value]].concat([...r.querySelectorAll(".mindpl")].map((i) => [i.dataset.k, i.value]))); });
    check("…the corner shop timed on the drive: car 7 min (timed), 4.7 km, walk / bus / train worked out (~), no plane", row.name === "corner shop" && row.car === "7 min" && row.km === "4.7" && /^~/.test(row.walk) && /^~/.test(row.bus) && row.plane === "-", row);
    // Accommodation
    await p.locator('#chTabHome .mindnote[data-file="accommodation.info"] .mindadd').click();
    await p.locator('#chTabHome .mindnote[data-file="accommodation.info"] .mindt').last().fill("a weatherboard cottage"); await p.keyboard.press("Tab");
    await p.keyboard.type("Hawthorn, two bedrooms"); await p.keyboard.press("Tab");
    await p.waitForFunction(() => /✓ saved/.test(document.querySelector('#chTabHome .mindnote[data-file="accommodation.info"] .mindsaved').textContent), null, { timeout: 5000 });
    await p.waitForTimeout(300);
    check("Accommodation: ＋ Add, typed, saved (\"a weatherboard cottage | Hawthorn, two bedrooms\")", /a weatherboard cottage \| Hawthorn, two bedrooms \| \d{4}-\d{2}-\d{2}/.test(file("accommodation.info")), file("accommodation.info"));
    // a new place: only the walk typed
    const pl = '#chTabHome .mindnote[data-file="places.info"]';
    await p.locator(pl + " .mindadd").click();
    await p.locator(pl + " .mindplace .mindt").last().fill("bakery");
    await p.locator(pl + ' .mindplace').last().locator('.mindpl[data-k="walk"]').fill("8");
    await p.keyboard.press("Tab");
    await p.waitForFunction((s) => /✓ saved/.test(document.querySelector(s + " .mindsaved").textContent), pl, { timeout: 5000 });
    await p.waitForTimeout(400);
    const nr = await ev((s) => { const r = [...document.querySelectorAll(s + " .mindplace")].pop(); return Object.fromEntries([...r.querySelectorAll(".mindpl")].map((i) => [i.dataset.k, i.value])); }, pl);
    check("…＋ Add a place, \"bakery\", walk 8 typed: saved as walk 8 min; the km and the car worked out into the cells; bus / train / plane -",
      /bakery \| 0\.7 km · walk 8 min · bus - · train - · car ~1 min · plane -/.test(file("places.info")) && nr.walk === "8 min" && nr.km === "0.7" && nr.car === "~1 min" && nr.plane === "-", [nr, file("places.info")]);
    // the corner shop's walk typed - the guesses follow it
    await p.locator(pl + " .mindplace").first().locator('.mindpl[data-k="walk"]').fill("40");
    await p.keyboard.press("Tab");
    await p.waitForTimeout(900);
    check("…the corner shop's walk typed (40): walk timed now, the km from it, the car kept (timed)", /corner shop \| 3\.3 km · walk 40 min · bus ~18 min · train ~12 min · car 7 min · plane -/.test(file("places.info")), file("places.info"));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
