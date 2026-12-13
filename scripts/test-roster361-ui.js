#!/usr/bin/env node
/* bitGen Studio 3.361.0 against the RUNNING app: 📅 a staff calendar from a real .xlsx (made here with exceljs: staff down, real date cells
 * across) through File ▸ 📅 Staff Calendar from a Spreadsheet… - the period, a logo and a background picture -> a page a month, editable
 * layers in groups, the PDF downloaded with a page a month; the 📋 week roster; ▥ Barcode / QR: a contact-card QR fitted into the selection
 * with a white box behind. Tim: "can we put a barcode and qr code generator into image editor ... upload an excel file with staff
 * availability and have bitgen draw up a calendar for a specified period ... composed into a pdf with the reference logo and background". */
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
  // the spreadsheet: a title row, staff down, real date cells across (1 Mar - 30 Apr 2027)
  const ExcelJS = require(path.join(ROOT, "node_modules", "exceljs")), wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("March-April");
  ws.addRow(["Tiger Art - staff availability"]);
  const days = []; for (let t = Date.UTC(2027, 2, 1); t <= Date.UTC(2027, 3, 30); t += 86400000) days.push(new Date(t));
  ws.addRow(["Name"].concat(days)); ws.getRow(2).eachCell((c, i) => { if (i > 1) c.numFmt = "d/mm/yyyy"; });
  const staff = ["Anna", "Ben", "Cara", "Dan", "Eve", "Fay"];
  staff.forEach((n, i) => ws.addRow([n].concat(days.map((d, k) => (d.getUTCDay() === 0 ? "" : (k + i) % 5 === 0 ? "off" : (k + i) % 7 === 0 ? "Annual leave" : i % 2 ? "9-5" : "AM")))));
  // 3.362.0: casuals on a sheet of their own - merged in as casuals
  const cs = wb.addWorksheet("Casuals"); cs.addRow(["Name"].concat(days)); cs.getRow(1).eachCell((c, i) => { if (i > 1) c.numFmt = "d/mm/yyyy"; });
  ["Gil", "Hana"].forEach((n, i) => cs.addRow([n].concat(days.map((d, k2) => ((k2 + i) % 2 ? "available" : "")))));
  const xlsx = path.join(os.tmpdir(), "roster361.xlsx"); await wb.xlsx.writeFile(xlsx);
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
    const ui = await ev(() => { const E = imageEditorInstance.E; return { file: E.ui.MENUS.find(([x]) => x === "File")[1].includes("file.roster"), bar: [...document.querySelectorAll("[data-qcmd]")].map((x) => x.dataset.qcmd).filter((x) => /barcode|roster/.test(x)) }; });
    check("File ▸ 📅 Staff Calendar from a Spreadsheet…; ▥ Barcode / QR and 📅 on the icon bar", ui.file && ui.bar.join() === "layer.barcode,file.roster", ui);
    await ev(() => imageEditorInstance.E.roster.dialog()); await p.waitForSelector("#rsFile", { timeout: 10000 });
    await p.setInputFiles("#rsFile", xlsx);
    await p.waitForFunction(() => /✓/.test(document.getElementById("rsInfo").textContent), null, { timeout: 30000 });
    const info = await ev(() => ({ t: document.getElementById("rsInfo").textContent, from: document.getElementById("rsFrom").value, to: document.getElementById("rsTo").value }));
    check("the .xlsx read: staff down, dates across (real date cells), 6 staff + the Casuals sheet's 2 (8), the period the sheet covers (1 Mar - 30 Apr 2027)", /staff down, dates across - 8 staff \(Anna, Ben.*\), 2 casual \(the "Casuals" sheet added\)/.test(info.t) && info.from === "2027-03-01" && info.to === "2027-04-30", info);
    // the period: 1 Mar - 15 Apr; a logo (red square) and a background picture (blue) as if from the References docker
    await ev(() => {
      const mk = (col, w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = col; g.fillRect(0, 0, w, h); return c.toDataURL("image/png"); };
      const add = (id, url, label) => { const s = document.getElementById(id), o = document.createElement("option"); o.value = url; o.textContent = label; s.insertBefore(o, s.lastElementChild); s.value = url; };
      add("rsLogo", mk("#ff0000", 300, 120), "🖼 logo"); add("rsBg", mk("#2050ff", 400, 300), "🖼 background");
      document.getElementById("rsTo").value = "2027-04-15"; document.getElementById("rsTo").dispatchEvent(new Event("change")); document.getElementById("rsTitle").value = "Tiger Art staff";
    });
    await p.waitForFunction(() => /15 Apr 2027/.test(document.getElementById("rsInfo").textContent), null, { timeout: 30000 });
    const dl = p.waitForEvent("download", { timeout: 120000 });
    await p.click("#rsGo");
    const file = await dl, pdfPath = path.join(os.tmpdir(), "roster361.pdf"); await file.saveAs(pdfPath);
    await p.waitForTimeout(800);
    const doc = await ev(() => { const E = imageEditorInstance.E, S = E.S, L = (n) => S.layers.find((x) => x.name === n), k = 150 / 25.4, r = E.roster.last().roster;
      const plan = PCRoster.layoutMonth(PCRoster.planPages(r, { layout: "month" })[0], r, { logo: true, title: "Tiger Art staff" }, S.w, S.h, k, (t, z, w) => { const g = document.createElement("canvas").getContext("2d"); g.font = `${w || 400} ${z}px 'Segoe UI', system-ui, sans-serif`; return g.measureText(t).width; }).layers;
      const P = (n) => plan.find((d) => d.name === n), dot = P("● Ben - days"), c0 = dot && dot.subs[0].pts, cx = c0 && Math.round((c0[1].x + c0[3].x) / 2), cy = c0 && Math.round((c0[0].y + c0[2].y) / 2);
      const px = (Lr, x, y) => Lr && Array.from(Lr.canvas.getContext("2d").getImageData(x, y, 1, 1).data), m = Math.round(10 * k);
      return { pages: S.pages.list.map((x) => x.name), w: S.w, h: S.h, names: S.layers.map((x) => x.name + ":" + x.type), on: (P("Who's on 2027-03-02") || {}).str, off: (P("Off 2027-03-02") || {}).str, title: L("Title") && L("Title").text.str,
        benDot: px(L("Calendar"), cx, cy), benColor: r.staff.find((s) => s.name === "Ben").color, band: px(L("Calendar"), Math.round(S.w / 2), Math.round((P("Weekday band").subs[0].pts[0].y) + 3)),
        logo: px(L("Logo"), m + 30, m + 30), bg: Array.from(S.layers[0].canvas.getContext("2d").getImageData(3, 3, 1, 1).data), undo: S.undo.length }; });
    check("a page a month (March 2027, April 2027 - the period to 15 Apr), A4 landscape at 150 dpi (1754 × 1240)", doc.pages.join() === "March 2027,April 2027" && doc.w === 1754 && doc.h === 1240, doc);
    check("…a page = 6 layers: Background, Panel (vector), Calendar (the grid, days, who is on, legend - one layer), Logo, Title and Period (type); ONE undo step", doc.names.join() === "Background:pixel,Panel:shape,Calendar:pixel,Logo:pixel,Title:text,Period:text" && doc.undo === 1, doc.names);
    const hex = (a) => "#" + a.slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("");
    check("…2 March: who is on with their shift (\"Ben · 9am–5pm\"), who is off on its own grey line; Ben's colour dot drawn in his line, the weekday band in the accent; the title", /Ben · 9am–5pm/.test(doc.on) && /^Off: /.test(doc.off || "Off: ") && hex(doc.benDot) === doc.benColor && hex(doc.band) === "#2b7bd9" && doc.title === "Tiger Art staff", doc);
    const st = await ev(() => imageEditorInstance.E.store.get("roster", {}));
    check("…the dialog's times went into the build: 9am–5pm style, usual hours 9am-5pm on (for days with no times, marked *), no shift names", st.timeFmt === "12" && st.times === true && st.usualOn === true && st.usual && st.usual.from === 540 && st.usual.to === 1020 && st.shiftsText === "", st);
    check("…the logo drawn in the header (red), the background picture behind the page (blue)", doc.logo && doc.logo[0] > 200 && doc.logo[2] < 50 && doc.bg[2] > 200 && doc.bg[0] < 60, { logo: doc.logo, bg: doc.bg });
    const PL = require(path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "pdf-lib")), pdf = await PL.PDFDocument.load(fs.readFileSync(pdfPath)), raw = fs.readFileSync(pdfPath, "latin1");
    check("📄 the PDF made at once: 2 pages (A4 landscape 842 × 595 pt), downloaded as " + file.suggestedFilename(), pdf.getPageCount() === 2 && Math.round(pdf.getPage(0).getWidth()) === 842 && Math.round(pdf.getPage(0).getHeight()) === 595 && /Tiger Art staff/.test(file.suggestedFilename()) && raw.length > 20000, { n: pdf.getPageCount(), name: file.suggestedFilename() });
    // 📋 the week roster
    const wk = await ev(async () => { const E = imageEditorInstance.E, r = E.roster.last().roster; await E.roster.build(r, { layout: "week", title: "Roster", pdf: false, bgColor: "#ffffff", accent: "#ff8800" }); const S = E.S, k = 150 / 25.4;
      const pg = PCRoster.planPages(r, { layout: "week" }, PCRoster.weekCapacity(S.w, S.h, k, {}))[0], plan = PCRoster.layoutWeek(pg, r, { accent: "#ff8800" }, S.w, S.h, k, (t, z) => t.length * z * 0.55).layers, P = (n) => plan.find((d) => d.name === n);
      const band = P("Header band").subs[0].pts[0], cal = S.layers.find((x) => x.name === "Calendar"), px = Array.from(cal.canvas.getContext("2d").getImageData(Math.round(band.x + 4), Math.round(band.y + 3), 1, 1).data);
      return { pages: S.pages.list.map((x) => x.name), cell: (P("Ben 2027-03-02") || {}).str, offCell: plan.filter((d) => d.type === "text" && / 2027-03-0\d$/.test(d.name) && /off|leave/i.test(d.str)).length, band: px, rows: plan.filter((d) => /^● /.test(d.name)).length, layers: S.layers.length }; });
    check("📋 week roster: a page a week (1 Mar - 15 Apr = 7 weeks), staff down × 7 days (the 2 casuals included), a shift per cell (Ben 2 Mar: 9am–5pm), off / leave shown, the accent band drawn, 6 layers a page", wk.pages.length === 7 && wk.pages[0] === "Week of 1 Mar 2027" && wk.cell === "9am–5pm" && wk.offCell > 0 && wk.band[0] === 255 && wk.band[1] === 0x88 && wk.rows === 8 && wk.layers === 5, wk);
    // 👤 per staff member (3.362.0): Contents + a page per person per month - compact (4 layers a page) over 12 pages; casuals marked
    const pp = await ev(async () => { const E = imageEditorInstance.E, r = E.roster.last().roster; await E.roster.build(r, { layout: "person", title: "Tiger Art staff", pdf: false }); const S = E.S;
      const names = S.pages.list.map((x) => x.name); E.pages.go(1); const p1 = { layers: S.layers.map((x) => x.name), title: S.layers.find((x) => x.name === "Title").text.str };
      E.pages.go(names.indexOf("Gil - March 2027")); const g1 = S.layers.find((x) => x.name === "Title").text.str; E.pages.go(0);
      await E.roster.build(r, { layout: "month", casuals: "only", pdf: false }); const only = S.layers.find((x) => x.name === "Calendar") && E.S.pages.list.length;
      let none = ""; try { await E.roster.build(Object.assign({}, r, { staff: r.staff.filter((x) => !x.casual) }), { layout: "month", casuals: "only", pdf: false }); } catch (e) { none = e.message; }
      return { names, p1, g1, only, none }; });
    check("👤 per staff member: Contents, then each person's months (17 pages: 8 people × 2 months + Contents), 4 layers a page (compact), the person's name as the title; a casual's \"Gil (casual)\"",
      pp.names.length === 17 && pp.names[0] === "Contents" && pp.names[1] === "Anna - March 2027" && pp.names[2] === "Anna - April 2027" && pp.names[16] === "Hana - April 2027" && pp.p1.layers.join() === "Background,Calendar,Title,Period" && pp.p1.title === "Anna" && pp.g1 === "Gil (casual)", pp);
    check("Casuals ▸ only casuals: a calendar of who can be called in; with no casuals it says so", pp.only === 2 && /no casuals/.test(pp.none), pp);
    // ▥ a contact-card QR into a selection, white behind
    const qr = await ev(async () => { const E = imageEditorInstance.E, S = E.S; E.pages.go(0); E.openDoc(1000, 700, "qr361.png", (g) => { g.fillStyle = "#103020"; g.fillRect(0, 0, 1000, 700); });
      const m = new Uint8Array(1000 * 700); for (let y = 400; y < 650; y++) for (let x = 700; x < 950; x++) m[y * 1000 + x] = 255; E.changeSel(m, "sel");
      E.barcode.dialog(); const $ = (i) => document.getElementById(i); $("bcKind").value = "qr"; $("bcKind").dispatchEvent(new Event("change")); $("bcQrType").value = "vcard"; $("bcQrType").dispatchEvent(new Event("change"));
      const set = (k, v) => { const x = document.querySelector(`#bcQrFields [data-qf="${k}"]`); x.value = v; x.dispatchEvent(new Event("input")); };
      set("name", "Tim Paul"); set("org", "Tiger Art"); set("url", "tigerart.com.au"); set("phone", "0412 345 678");
      const shown = $("bcText").value, bytes = $("bcBytes").textContent; $("bcFit").checked = true; $("bcWhite").checked = true; $("bcGo").click();
      await new Promise((r) => setTimeout(r, 100)); const text = (imageEditorInstance.E.store.get("barcode", {}) || {}).text;
      for (let i = 0; i < 40 && !S.layers.some((l) => l.name === "QR code"); i++) await new Promise((r) => setTimeout(r, 200));
      const G = S.layers.find((l) => l.name === "QR code"), kids = S.layers.filter((l) => G && l.parent === G.id), bars = kids.find((l) => / - bars$/.test(l.name)), wh = kids.find((l) => / - white behind$/.test(l.name));
      return { text, shown, bytes, G: !!G, bars: bars && { x: Math.round(bars.shape.x), y: Math.round(bars.shape.y), w: Math.round(bars.shape.w), h: Math.round(bars.shape.h) }, white: wh && { x: wh.shape.x, y: wh.shape.y, w: wh.shape.w, h: wh.shape.h, fill: wh.shape.fill }, order: kids.map((l) => l.name.replace("QR code - ", "")) }; });
    check("▥ QR holds a contact card: the vCard written from the fields (https:// added, the phone's digits), its bytes against 213 shown", /^BEGIN:VCARD\nVERSION:3\.0\nN:Paul;Tim;;;\nFN:Tim Paul\nORG:Tiger Art\nTEL;TYPE=WORK,VOICE:0412345678\nURL:https:\/\/tigerart\.com\.au\nEND:VCARD$/.test(qr.text) && /^\d+ \/ 213 bytes$/.test(qr.bytes) && / ⏎ VERSION:3\.0 ⏎ /.test(qr.shown), qr);
    check("…fitted INTO the selection (250 × 250 at 700, 400), a white box behind it (under the bars, in the group)", qr.G && qr.bars && qr.bars.x >= 700 && qr.bars.y >= 400 && qr.bars.x + qr.bars.w <= 952 && qr.bars.y + qr.bars.h <= 652 && qr.bars.w > 200 && qr.white && qr.white.fill === "#ffffff" && Math.abs(qr.white.w - 250) <= 2 && qr.order[0] === "white behind", qr);
    await p.screenshot({ path: "/tmp/roster361.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
