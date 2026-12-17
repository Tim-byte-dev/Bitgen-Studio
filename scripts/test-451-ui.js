#!/usr/bin/env node
/* bitGen Studio 3.451.0 against the RUNNING app (+ a real browser): 📓 A CHARACTER'S DAY in the character editor. Tim (17 Dec): "can you add a
 * daily log for the character, so they know what they are wearing currently, where they are and went, so they don't change the scene or
 * their clothes or assets and the scene doesn't drift". ✏ Riley ▸ 🏠 Home & places: 📓 Today - where now, wearing, around, the last scene,
 * the day's log; Tim types where she is / what she wears (the wardrobe item put on); ⟲ New scene. Cleaned up at the end. */
"use strict";
if (!process.env.TZ) process.env.TZ = "Australia/Sydney";   // the same day as the running app (started with TZ=Australia/Sydney) - the 📓 day is the LOCAL day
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
const NAME = "UI451 Riley";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), N = require(path.join(ROOT, "lib", "characterNotes.js")), D = require(path.join(ROOT, "lib", "characterDay.js")), L = require(path.join(ROOT, "lib", "characterLook.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  N.saveNote(NAME, "wardrobe.info", { lines: [{ text: "Black dress", detail: "silk" }, { text: "Red dress", detail: "long" }] });
  N.saveNote(NAME, "rooms.info", { lines: [{ text: "Kitchen", detail: "" }] });
  D.note(dir, null, { place: "kitchen", why: "making coffee", things: [{ item: "Fridge", state: "open" }], scene: "a woman in her white kitchen, the fridge open" }, new Date());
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
    const B = "#chTabHome .mindday";
    await p.waitForSelector(B + " .daywhere", { timeout: 8000 });
    const seen = await ev((s) => { const x = document.querySelector(s); return { where: x.querySelector(".daywhere").value, around: x.querySelector(".dayaround").textContent, scene: x.querySelector(".dayscene").textContent, log: x.querySelector(".daylog").textContent }; }, B);
    check("🏠 Home & places: 📓 Today on top - in the kitchen, the fridge (open) around, the last scene, the day's log", seen.where === "kitchen" && /Fridge \(open\)/.test(seen.around) && /white kitchen/.test(seen.scene) && /in the kitchen \(making coffee\)/.test(seen.log), seen);
    await p.locator(B + " .daywhere").fill("living room"); await p.keyboard.press("Tab");
    await p.waitForFunction((s) => /kitchen -> living room \(Tim says\)/.test(document.querySelector(s + " .daylog").textContent), B, { timeout: 8000 });
    check("Where now typed (living room): kept - the log says Tim moved her; what was around stays in the kitchen", D.today(dir, new Date()).now.where.place === "living room" && !D.today(dir, new Date()).now.things.length);
    await p.locator(B + " .daywear").fill("red dress"); await p.keyboard.press("Tab");
    await p.waitForFunction((s) => /^Red dress/.test(document.querySelector(s + " .daywear").value), B, { timeout: 8000 });
    check("Wearing typed (red dress): the wardrobe's Red dress put on - her look too (its picture goes with her shots)", /^Red dress/.test((L.load(dir, Date.now()).outfit || {}).text || ""));
    await p.locator(B + " .dayclear").click();
    await p.waitForFunction((s) => document.querySelector(s + " .dayscene").textContent === "-", B, { timeout: 8000 });
    check("⟲ New scene: the last scene forgotten, she is still in the living room", !D.today(dir, new Date()).now.scene && D.today(dir, new Date()).now.where.place === "living room");
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
