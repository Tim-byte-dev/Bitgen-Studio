#!/usr/bin/env node
/* bitGen Studio 3.371.0 against the RUNNING app: 📅 STAFF CALENDAR - A PDF FOR EACH PERSON IN ONE GO (offered 13 Dec with 3.362.0: "to send
 * each their own roster"). A real .xlsx (exceljs: 3 staff down, dates across, 1 - 31 Mar 2027, + a Casuals sheet with 1 casual) through
 * File ▸ 📅 Staff Calendar…, 👤 Per staff member, Staff ▾ "Everyone - a PDF each": ONE .zip downloaded holding a PDF per person (their
 * name in the file name, a real PDF, one page each - their month, no Contents), every person's document closed again (the editor as it
 * was), one busy pill. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, ".."), URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const ExcelJS = require(path.join(ROOT, "node_modules", "exceljs")), wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("March");
  const days = []; for (let t = Date.UTC(2027, 2, 1); t <= Date.UTC(2027, 2, 31); t += 86400000) days.push(new Date(t));
  ws.addRow(["Name"].concat(days)); ws.getRow(1).eachCell((c, i) => { if (i > 1) c.numFmt = "d/mm/yyyy"; });
  ["Anna", "Ben", "Cara"].forEach((n, i) => ws.addRow([n].concat(days.map((d, k) => (d.getUTCDay() === 0 ? "" : (k + i) % 5 === 0 ? "off" : i % 2 ? "9-5" : "AM")))));
  const cs = wb.addWorksheet("Casuals"); cs.addRow(["Name"].concat(days)); cs.getRow(1).eachCell((c, i) => { if (i > 1) c.numFmt = "d/mm/yyyy"; });
  cs.addRow(["Gil"].concat(days.map((d, k) => (k % 2 ? "available" : ""))));
  const xlsx = path.join(os.tmpdir(), "roster371.xlsx"); await wb.xlsx.writeFile(xlsx);
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.mountImageEditor && window.PCRoster, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); mountImageEditor(); });
    await p.waitForFunction(() => window.imageEditorInstance && imageEditorInstance.E && imageEditorInstance.E.roster, null, { timeout: 30000 });
    await ev(() => imageEditorInstance.E.setFull(true)); await p.waitForTimeout(600);
    const docs0 = await ev(() => imageEditorInstance.E.docs.list().length);
    await ev(() => imageEditorInstance.E.roster.dialog()); await p.waitForSelector("#rsFile", { timeout: 10000 });
    await p.setInputFiles("#rsFile", xlsx);
    await p.waitForFunction(() => /✓/.test(document.getElementById("rsInfo").textContent), null, { timeout: 30000 });
    await ev(() => { const s = document.getElementById("rsLayout"); s.value = "person"; s.dispatchEvent(new Event("change")); document.getElementById("rsTitle").value = "Tiger Art roster"; });
    const opts = await ev(() => { const o = document.getElementById("rsOnly"); return { shown: !o.hidden, list: [...o.options].map((x) => x.value + "|" + x.textContent) }; });
    check("👤 Per staff member: Staff ▾ offers Everyone (one PDF), Everyone - a PDF each, and each person", opts.shown && opts.list[0].startsWith("|Everyone - one PDF") && opts.list[1] === "__each|Everyone - a PDF each (one .zip)" && opts.list.some((x) => x.startsWith("Anna|")), opts);
    await ev(() => { document.getElementById("rsOnly").value = "__each"; });
    let pill = false; const pillWatch = setInterval(async () => { try { if (await ev(() => /A PDF each - \d+ \/ \d+/.test(document.body.innerText))) pill = true; } catch (e) { /* page busy */ } }, 300);
    const dl = p.waitForEvent("download", { timeout: 240000 });
    await p.click("#rsGo");
    const file = await dl; clearInterval(pillWatch);
    const zipPath = path.join(os.tmpdir(), "roster371.zip"); await file.saveAs(zipPath);
    check("ONE download: a .zip named for the title, 4 people and the period", /^Tiger Art roster - 4 people 2027-03-01 to 2027-03-31\.zip$/.test(file.suggestedFilename()), file.suggestedFilename());
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "r371-")); execSync(`unzip -q -o "${zipPath}" -d "${out}"`);
    const pdfs = fs.readdirSync(out).sort();
    check("the .zip holds a PDF per person (Anna, Ben, Cara and the casual Gil), each named for them", pdfs.length === 4 && ["Anna", "Ben", "Cara", "Gil"].every((n) => pdfs.some((f) => f.startsWith("Tiger Art roster - " + n + " 2027-03-01 to 2027-03-31") && f.endsWith(".pdf"))), pdfs);
    const { PDFDocument } = require(path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "pdf-lib"));
    const pages = []; for (const f of pdfs) { const bytes = fs.readFileSync(path.join(out, f)); const d = await PDFDocument.load(bytes); pages.push({ f, pdf: bytes.slice(0, 4).toString() === "%PDF", pages: d.getPageCount() }); }
    check("each is a real PDF with ONE page (their March - no Contents page)", pages.every((x) => x.pdf && x.pages === 1), pages);
    await p.waitForTimeout(800);
    const after = await ev(() => ({ docs: imageEditorInstance.E.docs.list().length, msg: (document.querySelector(".kxmsg,#kxMsg") || {}).textContent || "" }));
    check("every person's document closed again (the editor's documents as before)", after.docs === docs0, { docs0, after });
    check("one busy pill counted through the people (A PDF each - n / 4)", pill);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
