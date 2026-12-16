#!/usr/bin/env node
/* bitGen Studio 3.431.0 against the RUNNING app (+ a real browser): YOUR REFERENCE PICTURES FIRST. Tim (17 Dec, verbatim): "if there are
 * pictures in the reference images use them first for selfie, selfie video, video,photo".
 *   A picture of yours put in the reference images the way you do it (the tray's ＋ -> bitGen's Open dialog -> your picture), then a
 *   character's 🤳 in the ✨ quick prompt (her LLM answer stood in, as in test-selfie403-ui): while that render is sent, the reference
 *   images are YOURS first, hers after; afterwards yours are still there and hers are gone. Cleaned up after. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI403 Jessica Lane", PROMPT = "a selfie of a 29-year-old woman with long red hair in a cafe at dusk, phone at arm's length";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), os = require("os");
  const NAME = "UI431 Jess", tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui431-"));
  fs.writeFileSync(path.join(tmp, "my_beach.png"), PNG);
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    try { Ch.remove(NAME); } catch (e) { /* none */ }
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", age: 29, llm_file: "stand-in.gguf", images: ["jess.png"], bitgen: { speaksAs: "Jess" } }));
    fs.writeFileSync(path.join(Ch.charDir(NAME), "jess.png"), PNG);
    await p.route("**/api/characters/selfie", async (r) => { const q = JSON.parse(r.request().postData() || "{}");
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: q.name, kind: q.kind, say: "Here I am!", prompt: "a selfie of a 29-year-old woman at the cafe",
        photo: "/api/characters/" + encodeURIComponent(NAME) + "/file/jess.png", photoName: "jess.png", refs: [{ url: "/api/characters/" + encodeURIComponent(NAME) + "/file/jess.png", name: "jess.png", role: "person" }] }) }); });
    await p.route("**/api/comfy/status", (r) => r.abort());
    const atSend = [];
    await p.route(/\/api\/(generate|genimage|ltx)$/, async (r) => { atSend.push(await p.evaluate(() => refs.map((x) => (x.file && x.file.name) || x.name || ""))); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "ui431job" }) }); });
    await p.route(/\/api\/jobs\/ui431job$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui431job", status: "done", outputs: ["ui431.png"] }) }));
    await p.route(/\/api\/passets$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: "ref.png" }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Selfie, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    // your picture into the reference images: the tray's ＋, bitGen's Open dialog
    await ev(() => { const a = [...document.querySelectorAll("#tray .slot")].find((x) => /＋|\+/.test(x.textContent)) || document.querySelector("#tray .slot.add, #tray [title*='Add']"); a.click(); });
    await p.waitForSelector(".fdlg .fd-main", { state: "visible", timeout: 15000 });
    await ev(() => document.querySelector(".fdlg .fd-addr").dispatchEvent(new MouseEvent("click")));
    await p.fill(".fdlg .fd-addrin", tmp); await p.press(".fdlg .fd-addrin", "Enter");
    await p.waitForFunction(() => /my_beach/.test((document.querySelector(".fdlg .fd-main") || {}).textContent || ""), null, { timeout: 15000 });
    await p.click('.fdlg .fd-main [data-i="0"]'); await p.click(".fdlg .fd-ok");
    await p.waitForFunction(() => refs.some((x) => x.file && x.file.name === "my_beach.png"), null, { timeout: 10000 });
    check("your picture is in the reference images (the tray's ＋ and bitGen's Open dialog)", true);
    // her 🤳
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(400);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((nm) => H3QuickPrompt.state().who === nm, NAME, { timeout: 6000 });
    await p.locator("#qpSelfie").click();
    for (let i = 0; i < 80 && !atSend.length; i++) await p.waitForTimeout(250);
    check("🤳 sent with the reference images YOURS FIRST, hers after (my_beach.png, then her picture)", atSend[0] && atSend[0][0] === "my_beach.png" && atSend[0].length === 2 && /jess/.test(atSend[0][1]), atSend);
    await p.waitForTimeout(600);
    const after = await ev(() => refs.map((x) => (x.file && x.file.name) || ""));
    check("…afterwards your picture is still there and hers is gone", after.length === 1 && after[0] === "my_beach.png", after);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* fine */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
