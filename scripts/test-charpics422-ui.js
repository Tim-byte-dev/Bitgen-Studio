#!/usr/bin/env node
/* bitGen Studio 3.422.0 against the RUNNING app (+ a real browser): 📷 PICTURES OF A CHARACTER'S THINGS in the character editor. Tim (16 Dec,
 * verbatim): "allow me to add pictures of the characters assets, dwelling, rooms, cars, pets etc."
 *   🎒 Assets: the "Ute" line's 📷 -> bitGen's Open dialog -> two photos picked -> under the line; 👁 (the vision model - a stand-in here)
 *   -> how it looks under the picture; the line renamed -> its pictures go with it; ✕ then ✕ Sure? takes one off. 🏠 Home & places: 🛋
 *   Rooms - ＋ Add "Kitchen", 📷 a picture of it. Cleaned up at the end. */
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
const NAME = "UI422 Jo";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), N = require(path.join(ROOT, "lib", "characterNotes.js")), P = require(path.join(ROOT, "lib", "characterPictures.js"));
  const { spawnSync } = require("child_process");
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  N.saveNote(NAME, "assets.info", { lines: [{ text: "Ute", detail: "2019" }] });
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "ui422-"));
  for (const [f, c] of [["ute front.png", "white"], ["ute side.png", "gray"], ["kitchen.png", "yellow"]]) spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=" + c + ":s=320x240", "-frames:v", "1", path.join(tmp, f)]);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  // 👁: the vision model stands in (the real route for everything else)
  await p.route("**/api/characters/pictures/do", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}");
    if (q.do !== "look") return r.continue();
    P.setLooks(dir, q.id, "a white 2019 dual-cab ute with a black roof rack");
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, pictures: P.list(dir) }) });
  });
  const openDlg = async (files) => {
    await p.waitForSelector(".fdlg .fd-main", { state: "visible", timeout: 15000 });
    await ev(() => document.querySelector(".fdlg .fd-addr").dispatchEvent(new MouseEvent("click")));
    await p.fill(".fdlg .fd-addrin", tmp); await p.press(".fdlg .fd-addrin", "Enter");
    await p.waitForFunction(() => document.querySelectorAll(".fdlg .fd-main [data-i]").length === 3, null, { timeout: 15000 });
    const names = await ev(() => [...document.querySelectorAll(".fdlg .fd-main [data-i]")].map((x) => x.textContent));
    let first = true;
    for (const f of files) { const i = names.findIndex((t) => t.includes(f)); await p.click(`.fdlg .fd-main [data-i="${i}"]`, first ? {} : { modifiers: ["Control"] }); first = false; }
    await p.click(".fdlg .fd-ok");
  };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabAssets"]').click();
    const A = '#chTabAssets .mindnote[data-file="assets.info"]';
    await p.waitForSelector(A + " .mindrow .mindpicadd", { timeout: 8000 });
    check("🎒 Assets: a 📷 on the Ute line", await ev((s) => document.querySelector(s + " .mindrow .mindpicadd").textContent === "📷", A));
    await p.click(A + " .mindrow .mindpicadd");
    await openDlg(["ute front", "ute side"]);
    await p.waitForFunction((s) => document.querySelectorAll(s + " .mindpics img").length === 2, A, { timeout: 15000 });
    check("…bitGen's Open dialog, two photos picked: both under the line, kept with \"Ute\"", P.list(dir).filter((x) => x.note === "assets.info" && x.item === "Ute").length === 2);
    await p.click(A + " .mindpic .mindpiclook");
    await p.waitForFunction((s) => /roof rack/.test(document.querySelector(s + " .mindpics").textContent), A, { timeout: 8000 });
    check("👁 how it looks - under the picture, kept", /white 2019 dual-cab ute/.test(P.list(dir)[0].looks || ""));
    await p.locator(A + " .mindrow .mindt").first().fill("White ute"); await p.keyboard.press("Tab");
    await p.waitForTimeout(900);
    check("the line renamed (White ute): its pictures go with it, still shown", P.list(dir).filter((x) => x.item === "White ute").length === 2 && (await ev((s) => document.querySelectorAll(s + " .mindpics img").length, A)) === 2);
    const rm = A + " .mindpic:last-child .mindpicrm";
    await p.click(rm); await p.click(rm);
    await p.waitForFunction((s) => document.querySelectorAll(s + " .mindpics img").length === 1, A, { timeout: 6000 });
    check("✕ then ✕ Sure? takes one off", P.list(dir).length === 1);
    // 🛋 Rooms
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabHome"]').click();
    const R = '#chTabHome .mindnote[data-file="rooms.info"]';
    await p.waitForSelector(R + " .mindadd", { timeout: 8000 });
    await p.click(R + " .mindadd"); await p.locator(R + " .mindrow .mindt").last().fill("Kitchen"); await p.keyboard.press("Tab");
    await p.waitForTimeout(500);
    await p.click(R + " .mindrow .mindpicadd");
    await openDlg(["kitchen"]);
    await p.waitForFunction((s) => document.querySelectorAll(s + " .mindpics img").length === 1, R, { timeout: 15000 });
    check("🏠 ▸ 🛋 Rooms: ＋ Add \"Kitchen\", 📷 its picture", P.list(dir).some((x) => x.note === "rooms.info" && x.item === "Kitchen") && /Kitchen/.test(fs.readFileSync(path.join(dir, "rooms.info"), "utf8")));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
