#!/usr/bin/env node
/* bitGen Studio 3.419.0 against the RUNNING app (+ a real browser): 🧺 the Inventory under 🎒 Assets and the 📖 Bookshelf in the character
 * editor. Tim (16 Dec, verbatim): "keep inventory of everything they buy or are given … add a bookshelf to the character editor where the
 * character can add links to stories/knowledge or user can add pdf "books"". A link added, a real PDF (made with pdf-lib) added - its
 * words read by pdf.js in the page and kept, the link taken off again. Cleaned up at the end. */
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
const NAME = "UI419 Kevin";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), N = require(path.join(ROOT, "lib", "characterNotes.js")), SH = require(path.join(ROOT, "lib", "characterShelf.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  N.saveNote(NAME, "inventory.info", { lines: [{ text: "apples", detail: "2 · fridge" }] });
  // a real PDF with words (pdf-lib - the app's own copy)
  const PL = require(path.join(ROOT, "static", "vendor", "pdf-lib.min.js"));
  const pd = await PL.PDFDocument.create(), font = await pd.embedFont(PL.StandardFonts.Helvetica), pg = pd.addPage([400, 300]);
  pg.drawText("Sourdough needs a starter. Feed it every day.", { x: 30, y: 200, size: 12, font });
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "ui419-")), pdfPath = path.join(tmp, "Bread at home.pdf"); fs.writeFileSync(pdfPath, Buffer.from(await pd.save()));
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
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabAssets"]').click();
    await p.waitForSelector('#chTabAssets .mindnote[data-file="inventory.info"] .mindrow', { timeout: 6000 });
    const iv = await ev(() => { const r = document.querySelector('#chTabAssets .mindnote[data-file="inventory.info"] .mindrow'); return [r.querySelector(".mindt").value, r.querySelector(".mindd").value, r.querySelector(".mindd").placeholder]; });
    check("🎒 Assets ▸ Inventory: apples | 2 · fridge (how many · where)", iv[0] === "apples" && iv[1] === "2 · fridge" && /how many · where/.test(iv[2]), iv);
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabShelf"]').click();
    await p.waitForSelector("#chTabShelf .mindbadd", { timeout: 6000 });
    await p.locator("#chTabShelf .mindburl").fill("https://example.org/old-lighthouse");
    await p.locator("#chTabShelf .mindbtitle").fill("The Old Lighthouse");
    await p.locator("#chTabShelf .mindbadd").click();
    await p.waitForFunction(() => document.querySelectorAll("#chTabShelf .mindbook").length === 1, null, { timeout: 6000 });
    check("📖 Bookshelf: ＋ Add the link -> 🔗 The Old Lighthouse (not read yet - 📥)", await ev(() => /The Old Lighthouse/.test(document.querySelector("#chTabShelf .mindbook").textContent) && !!document.querySelector("#chTabShelf .mindbread")) && SH.list(dir)[0].url === "https://example.org/old-lighthouse");
    await p.locator("#chTabShelf .mindbpdf").setInputFiles(pdfPath);
    await p.waitForFunction(() => document.querySelectorAll("#chTabShelf .mindbook").length === 2, null, { timeout: 30000 });
    await p.waitForTimeout(300);
    const bk = SH.list(dir).find((x) => x.kind === "pdf");
    check("📕 Add a PDF book…: read with pdf.js in the page (its words kept), the file kept, \"✓ on the shelf\"", bk && bk.title === "Bread at home" && /Sourdough needs a starter/.test(SH.textOf(dir, bk)) && fs.existsSync(SH.filePath(dir, bk.id))
      && /✓ on the shelf/.test(await ev(() => document.querySelector("#chTabShelf .mindsaved").textContent)), [bk, SH.textOf(dir, bk || {})]);
    const rmb = '#chTabShelf .mindbook[data-id="' + SH.list(dir)[0].id + '"] .mindbrm';
    await p.locator(rmb).click(); await p.locator(rmb).click();
    await p.waitForFunction(() => document.querySelectorAll("#chTabShelf .mindbook").length === 1, null, { timeout: 6000 });
    check("✕ then ✕ Sure? takes the link off the shelf", SH.list(dir).length === 1 && SH.list(dir)[0].kind === "pdf");
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
