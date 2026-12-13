#!/usr/bin/env node
/* bitGen Studio 3.361.0: 📅 A STAFF CALENDAR FROM A SPREADSHEET + ▥ BARCODE / QR easier and smarter. Tim: "can we put a barcode and qr code
 * generator into image editor ... I would like to be able to upload an excel file with staff availability and have bitgen draw up a calendar
 * for a specified period this can be done in image editor on multiple pages and composed into a pdf with the reference logo and background".
 * Pure: lib/rosterSheet.js (the sheet's shape worked out, cells read), ext/imageeditdock/pcroster.js (the pages and their layouts),
 * ext/imageeditdock/pcbarcode.js (what a QR code holds). The real run: scripts/test-roster361-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const R = require(path.join(ROOT, "lib", "rosterSheet.js")), C = require(path.join(ROOT, "ext", "imageeditdock", "pcroster.js")), B = require(path.join(ROOT, "ext", "imageeditdock", "pcbarcode.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const J = (x) => JSON.stringify(x);
(async () => {
  // ---- cells and dates
  check("parseDate: ISO, day first (3/03/2027), month first only when the day cannot be (2/13/2027), \"Mon 3 Mar\", \"March 3, 2027\", \"Tue 4/03/2027\"; nonsense -> null",
    R.parseDate("2027-03-03") === "2027-03-03" && R.parseDate("3/03/2027") === "2027-03-03" && R.parseDate("13/2/2027") === "2027-02-13" && R.parseDate("2/13/2027") === "2027-02-13" && R.parseDate("Mon 3 Mar", { year: 2027 }) === "2027-03-03"
    && R.parseDate("March 3, 2027") === "2027-03-03" && R.parseDate("Tue 4/03/2027") === "2027-03-04" && R.parseDate("31/02/2027") === null && R.parseDate("Anna") === null && R.parseDate("9-5") === null);
  check("statusOf: a time / AM / ✓ / 8 = available (with its words); off, x, -, AL, sick, RDO, leave = off (named); empty = not given",
    J(R.statusOf("9-5")) === J({ on: true, text: "9–5" }) && J(R.statusOf("9am-5pm")) === J({ on: true, text: "9am–5pm" }) && J(R.statusOf("✓")) === J({ on: true, text: "" }) && J(R.statusOf("8")) === J({ on: true, text: "8 h" })
    && J(R.statusOf("x")) === J({ on: false, text: "Off" }) && R.statusOf("AL").text === "Annual leave" && R.statusOf("sick").text === "Sick" && R.statusOf("RDO").text === "RDO" && R.statusOf("Annual leave").on === false && R.statusOf("  ") === null);
  // ---- the five shapes of sheet
  const g = R.parseRoster([["Staff availability"], [], ["Name", "Mon 1/03/2027", "Tue 2/03/2027", "Wed 3/03/2027"], ["Anna", "9-5", "off", "AM"], ["Ben", "✓", "", "Annual leave"], ["Total", "2", "1", "1"]]);
  check("grid (staff down, dates across - a title row above, a Total row skipped): the period the sheet covers, who is on / off each day",
    g.layout === "grid" && g.from === "2027-03-01" && g.to === "2027-03-03" && g.staff.map((s) => s.name).join() === "Anna,Ben" && J(g.days["2027-03-01"].on) === J([{ name: "Anna", text: "9–5" }, { name: "Ben", text: "" }]) && J(g.days["2027-03-03"].off) === J([{ name: "Ben", text: "Annual leave" }]), g);
  const t = R.parseRoster([["Date", "Anna", "Ben"], ["2027-06-01", "9-5", "x"], ["2027-06-02", "", "12-8"]]);
  check("grid-t (dates down, staff across)", t.layout === "grid-t" && t.days["2027-06-01"].on[0].name === "Anna" && t.days["2027-06-01"].off[0].name === "Ben" && t.days["2027-06-02"].on[0].text === "12–8", t);
  const w = R.parseRoster([["Name", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], ["Cara", "9-5", "9-5", "off", "9-5", "9-5", "", ""]], { from: "2027-03-01", to: "2027-03-14" });
  check("weekly (Mon … Sun): the pattern repeated over the period (Wednesdays off, weekends not given)", w.layout === "weekly" && w.days["2027-03-01"].on[0].text === "9–5" && w.days["2027-03-10"].off[0].name === "Cara" && !w.days["2027-03-06"].on.length && Object.keys(w.days).length === 14, w.layout);
  const l = R.parseRoster([["Employee", "Date", "Start", "End"], ["Dan", "2027-04-01", "08:00", "16:00"], ["Eve", "1/04/2027", "12:00", "20:00"], ["Dan", "1/04/2027", "18:00", "20:00"]]);
  check("list (a row per shift: Employee, Date, Start, End): a split shift joined", l.layout === "list" && l.days["2027-04-01"].on[0].text === "08:00–16:00, 18:00–20:00" && l.days["2027-04-01"].on[1].text === "12:00–20:00", l.days);
  const lv = R.parseRoster([["Name", "From", "To", "Type"], ["Fay", "2027-05-03", "2027-05-05", "Annual leave"]]);
  check("list of leave (Name, From, To, Type): every day of it off", lv.layout === "list" && ["2027-05-03", "2027-05-04", "2027-05-05"].every((d) => lv.days[d].off[0].text === "Annual leave"), lv.days);
  const n = R.parseRoster([["Name", "Mon 1", "Tue 2", "Wed 3"], ["Gus", "Day", "Night", "off"]], { from: "2027-03-01", to: "2027-03-03" });
  check("headers with only a weekday and a day number (\"Mon 1\") take the period's month", n.layout === "grid" && n.days["2027-03-02"].on[0].text === "Night" && n.days["2027-03-03"].off[0].name === "Gus", n.days);
  const per = R.parseRoster([["Name", "1/03/2027", "2/03/2027", "3/03/2027"], ["Hal", "AM", "AM", "AM"]], { from: "2027-03-02", to: "2027-03-02" });
  check("a period shorter than the sheet: only its days, a note of what was left out", Object.keys(per.days).join() === "2027-03-02" && /2 day entries are outside the period/.test(per.notes[0]), per);
  let msg = ""; try { R.parseRoster([["just some", "words"], ["and", "more"]]); } catch (e) { msg = e.message; }
  check("a sheet it cannot read says how to lay it out", /staff names down the first column/.test(msg), msg);
  check("csvRows: quotes, doubled quotes, ; or tab as the delimiter", J(R.csvRows('Name;Date\n"Smith; J";"1/03/2027"\n"A ""B""";x')) === J([["Name", "Date"], ["Smith; J", "1/03/2027"], ['A "B"', "x"]]) && R.csvRows("a\tb\n1\t2")[1][1] === "2");
  // ---- an .xlsx: real date cells, a time cell, a formula result
  const ExcelJS = require(path.join(ROOT, "node_modules", "exceljs")), wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Roster");
  ws.addRow(["Name", new Date(Date.UTC(2027, 2, 1)), new Date(Date.UTC(2027, 2, 2))]); ws.getRow(1).getCell(2).numFmt = "d/mm/yyyy";
  ws.addRow(["Ivy", "9-5", { formula: "\"AM\"", result: "AM" }]); ws.addRow(["Jo", new Date(Date.UTC(1899, 11, 30, 9, 30)), "x"]);
  const f = await R.readRows(Buffer.from(await wb.xlsx.writeBuffer()), "r.xlsx"), fr = R.parseRoster(f.rows);
  check("readRows(.xlsx): date cells -> days, a time cell -> 09:30, a formula -> its result; then read as a grid", f.sheet === "Roster" && f.rows[0][1] === "2027-03-01" && f.rows[2][1] === "09:30" && fr.days["2027-03-02"].on[0].text === "AM" && fr.days["2027-03-01"].on[1].text === "09:30", f.rows);
  let xls = ""; try { await R.readRows(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), "old.xls"); } catch (e) { xls = e.message; }
  check("an old .xls: save it as .xlsx first", /save it as \.xlsx/.test(xls), xls);

  // ---- the pages
  check("monthsIn / weeksIn (Monday weeks) / monthWeeks (March 2027: 5 weeks from Mon 1 Mar)", J(C.monthsIn("2027-11-20", "2028-01-03")) === J([{ y: 2027, m: 11 }, { y: 2027, m: 12 }, { y: 2028, m: 1 }]) && C.weeksIn("2027-03-03", "2027-03-15", 1).join() === "2027-03-01,2027-03-08,2027-03-15"
    && C.weeksIn("2027-03-03", "2027-03-03", 0)[0] === "2027-02-28" && C.monthWeeks(2027, 3, 1).length === 5 && C.monthWeeks(2027, 3, 1)[0][0] === "2027-03-01");
  check("periodLabel: 1 – 31 March 2027 / 28 Feb – 6 Mar 2027 / across a year", C.periodLabel("2027-03-01", "2027-03-31") === "1 – 31 March 2027" && C.periodLabel("2027-02-28", "2027-03-06") === "28 Feb – 6 Mar 2027" && C.periodLabel("2026-12-29", "2027-01-04") === "29 Dec 2026 – 4 Jan 2027");
  const big = { staff: "ABCDEFGHIJKL".split("").map((x, i) => ({ name: "Staff " + x, color: R.COLORS[i] })), days: {}, from: "2027-03-03", to: "2027-04-20" };
  C.weeksIn("2027-03-01", "2027-04-30", 1).forEach((w0) => { for (let i = 0; i < 7; i++) { const d = C.addDays(w0, i); big.days[d] = { on: big.staff.slice(0, 9).map((s) => ({ name: s.name, text: "9–5" })), off: [{ name: "Staff L", text: "Annual leave" }] }; } });
  const mp = C.planPages(big, { layout: "month" }), wp = C.planPages(big, { layout: "week" }, 8);
  check("planPages: a page a month (March, April - clipped to the period), or a page a week × staff that fit (1 Mar - 20 Apr = 8 weeks; 12 staff, 8 a page -> 2 pages a week)",
    mp.map((p) => p.name + " " + p.from + ".." + p.to).join("|") === "March 2027 2027-03-03..2027-03-31|April 2027 2027-04-01..2027-04-20" && wp.length === 16 && wp[0].name === "Week of 1 Mar 2027 (1/2)" && wp[0].from === "2027-03-03" && wp[1].staff.length === 4, wp.slice(0, 2).map((p) => p.name));
  check("cellPlan: what fits, else the first ones + \"+k more\"; who is off on its own line (reasons named)", J(C.cellPlan(big.days["2027-03-03"], 5, { showOff: true })) === J({ lines: big.staff.slice(0, 3).map((s) => ({ name: s.name, text: "9–5" })), more: 6, off: "Off: Staff L (Annual leave)", offShort: "Off: Staff L" }) && C.cellPlan(big.days["2027-03-03"], 20, {}).more === 0);
  const ms = (s, z) => String(s).length * z * 0.55, k = 150 / 25.4, W = 1754, H = 1240;   // (also used by the 3.362.0 checks below)
  const mo = C.layoutMonth(mp[0], big, { logo: true, title: "Tiger Art staff", accent: "#c2410c" }, W, H, k, ms).layers, P = (nm) => mo.find((d) => d.name === nm);
  check("layoutMonth: the header (panel, logo, title, period), a weekday band in the accent, 7 weekday names, shading, the grid lines as open paths, a number a day of the month",
    P("Panel") && P("Logo") && P("Title").str === "Tiger Art staff" && P("Period").str === "March 2027  ·  3 – 31 March 2027" && P("Weekday band").fill === "#c2410c" && mo.filter((d) => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(d.name)).length === 7
    && P("Days outside the period").subs.length === 6 && P("Grid lines").subs.every((s0) => !s0.closed) && mo.filter((d) => /^\d+$/.test(d.name)).length === 31, mo.map((d) => d.name).slice(0, 14));
  const c3 = P("Who's on 2027-03-03"), c1 = P("1");
  check("…a busy day: as many as fit at the smallest readable size (1.9 mm), then \"+k more\"; days before the period greyed; every staff's dots one path in their colour; the legend",
    c3 && /\+\d+ more$/.test(c3.str) && c3.size >= Math.round(1.9 * k) && c1.color !== C.INK && P("● Staff A - days").fill === R.COLORS[0] && P("● Staff A - days").subs.length === 29 && mo.filter((d) => d.group === "Legend").length === 24, { c3: c3 && c3.str, size: c3 && c3.size });
  check("…every piece inside the page; the grid below the header and above the legend", mo.every((d) => (d.type !== "text" || (d.x >= 0 && d.x <= W && d.y >= 0 && d.y <= H)) && (!d.subs || d.subs.every((s0) => s0.pts.every((q) => q.x >= -1 && q.x <= W + 1 && q.y >= -1 && q.y <= H + 1)))));
  const we = C.layoutWeek(wp[0], big, {}, W, H, k, ms).layers, Q = (nm) => we.find((d) => d.name === nm);
  check("layoutWeek: staff down (this page's 8) × 7 days, a shift per cell, off cells shaded, days before the period shaded grey, a key",
    we.filter((d) => /^● /.test(d.name)).length === 8 && Q("Staff A 2027-03-03").str === "9am–5pm" && !Q("Staff A 2027-03-01") && Q("Days outside the period").subs.length === 16 && Q("Key") && Q("Header band"), we.map((d) => d.name).slice(0, 12));
  check("fitText1: cut with … to the width", C.fitText1("Anna Karenina-Smith", 50, 10, ms) === "Anna Kar…" && C.fitText1("Anna", 50, 10, ms) === "Anna");
  // ---- the QR's contents
  check("qrPayload: a website (https:// added), a vCard (name split, escaped, the phone's digits), Wi-Fi (escaped, none = nopass), mailto, tel, SMSTO",
    B.qrPayload("url", { url: "tigerart.com.au" }) === "https://tigerart.com.au" && B.qrPayload("vcard", { name: "Tim Paul", org: "Tiger Art", phone: "0412 345 678", address: "1 Art St, Brisbane" }) === "BEGIN:VCARD\nVERSION:3.0\nN:Paul;Tim;;;\nFN:Tim Paul\nORG:Tiger Art\nTEL;TYPE=WORK,VOICE:0412345678\nADR;TYPE=WORK:;;1 Art St\\, Brisbane;;;;\nEND:VCARD"
    && B.qrPayload("wifi", { ssid: "Tiger;Net", pass: "p:w" }) === "WIFI:T:WPA;S:Tiger\\;Net;P:p\\:w;;" && B.qrPayload("wifi", { ssid: "Cafe", sec: "none" }) === "WIFI:T:nopass;S:Cafe;;" && B.qrPayload("email", { to: "a@b.c", subject: "Hi there" }) === "mailto:a@b.c?subject=Hi%20there"
    && B.qrPayload("tel", { phone: "+61 412 345 678" }) === "tel:+61412345678" && B.qrPayload("sms", { phone: "0412", body: "hi" }) === "SMSTO:0412:hi" && B.qrPayload("url", {}) === "" && B.qrBytes("é") === 2);
  // ---- 3.362.0: per staff member + casuals
  const cg = R.parseRoster([["Name", "Type", "1/03/2027", "2/03/2027"], ["Anna", "Full time", "9-5", "off"], ["Ben", "Casual", "available", ""], ["Casuals"], ["Cara", "", "✓", "AM"], ["Permanent staff"], ["Dan (C)", "", "9-5", "9-5"], ["Eve", "", "AM", "AM"]]);
  check("casuals told by a Type column, a \"Casuals\" heading row (until \"Permanent staff\") and a tag on the name (\"Dan (C)\" -> Dan)", cg.staff.map((x) => x.name + (x.casual ? "*" : "")).join() === "Anna,Ben*,Cara*,Dan*,Eve", cg.staff);
  const cw = R.parseRoster([["Name", "Mon", "Tue", "Wed"], ["Fay - casual", "avail", "", ""], ["Gus", "9-5", "9-5", "9-5"]], { from: "2027-03-01", to: "2027-03-03" }), cl = R.parseRoster([["Name", "Employment", "Date", "Start", "End"], ["Hal", "casual", "2027-03-01", "10:00", "14:00"], ["Ivy", "perm", "2027-03-01", "9:00", "17:00"]]), ct = R.parseRoster([["Date", "Kim", "Lou (casual)"], ["2027-03-01", "9-5", "✓"], ["2027-03-02", "", "x"]]);
  check("…in a weekly pattern (\"Fay - casual\"), a list (an Employment column - a list's \"Type\" stays the leave's) and dates-down (\"Lou (casual)\")", cw.staff.map((x) => x.name + (x.casual ? "*" : "")).join() === "Fay*,Gus" && cl.staff.map((x) => x.name + (x.casual ? "*" : "")).join() === "Hal*,Ivy" && ct.staff.map((x) => x.name + (x.casual ? "*" : "")).join() === "Kim,Lou*" && J(R.nameOf("Mo [C]")) === J({ name: "Mo", casual: true }));
  const csh = R.parseRoster([["Name", "1/03/2027", "2/03/2027"], ["Jo", "✓", ""], ["Anna", "AM", ""]], { casual: true }), mg = R.mergeRoster(R.parseRoster([["Name", "1/03/2027", "2/03/2027"], ["Anna", "9-5", "off"]]), csh);
  check("mergeRoster (a Casuals sheet): its people added as casuals, someone in both stays as the main sheet says (Anna rostered, her 9–5 kept)", mg.staff.map((x) => x.name + (x.casual ? "*" : "")).join() === "Anna,Jo*" && mg.days["2027-03-01"].on.map((q) => q.name + ":" + q.text).join() === "Anna:9–5,Jo:" && mg.staff[1].color === R.COLORS[1], mg.staff);
  const cro = R.parseRoster([["Name", "Type", "1/03/2027", "2/03/2027", "3/03/2027"], ["Ben", "Casual", "available", "", "no"], ["Anna", "Full time", "9-5", "off", "AM"], ["Cara", "", "AM", "AM", "sick"]]), fs0 = C.filterStaff(cro, "");
  check("filterStaff: casuals after the rostered staff (in every day too); left out; only casuals", fs0.staff.map((x) => x.name).join() === "Anna,Cara,Ben" && fs0.days["2027-03-01"].on.map((q) => q.name).join() === "Anna,Cara,Ben" && C.filterStaff(cro, "exclude").staff.map((x) => x.name).join() === "Anna,Cara" && C.filterStaff(cro, "only").staff.map((x) => x.name).join() === "Ben" && !C.filterStaff(cro, "only").days["2027-03-01"].on.some((q) => q.name === "Anna"));
  const cm = C.layoutMonth(C.planPages(fs0, { layout: "month" })[0], fs0, {}, W, H, k, ms).layers, CM = (nm) => cm.find((d) => d.name === nm);
  check("month: a casual's ring (white with their colour round it), their line after the rostered staff, kept out of the Off line (Cara's sick day is), a key in the legend",
    CM("● Ben - days").fill === "#ffffff" && CM("● Ben - days").stroke === fs0.staff[2].color && CM("● Ben - days").strokeOn && CM("Who's on 2027-03-01").str.split("\n").join("|") === "Anna · 9am–5pm|Cara · AM|Ben" && CM("Off 2027-03-03").str === "Off: Cara (Sick)" && CM("Key").str === "○ casual = available to call in" && CM("Ben").str === "Ben (casual)");
  const cwk = C.layoutWeek(C.planPages(fs0, { layout: "week" }, 10)[0], fs0, {}, W, H, k, ms).layers, CW = (nm) => cwk.find((d) => d.name === nm);
  check("week roster: casuals below a line, \"(casual)\", a ring; \"Available\" / \"Unavailable\" (grey - not shaded red as leave is)", CW("Ben").str === "Ben (casual)" && CW("Ben 2027-03-01").str === "Available" && CW("Ben 2027-03-03").str === "Unavailable" && CW("Ben 2027-03-03").color === "#6b7280" && !!CW("Casuals line") && CW("● Ben").fill === "#ffffff" && /○ casual = available to call in/.test(CW("Key").str));
  const pp0 = C.planPages(fs0, { layout: "person" }), pp1 = C.planPages(Object.assign({}, fs0, { to: "2027-04-02" }), { layout: "person" });
  check("👤 per staff member: Contents first, then a page per person per month (Anna's months, then Cara's …); one person alone = no Contents",
    pp0.map((x) => x.name).join() === "Contents,Anna - March 2027,Cara - March 2027,Ben - March 2027" && pp1.length === 7 && pp1[2].name === "Anna - April 2027" && C.planPages(fs0, { layout: "person", only: "Cara" }).map((x) => x.name).join() === "Cara - March 2027");
  const pa = C.layoutPerson(pp0[1], fs0, { title: "Tiger Art" }, W, H, k, ms), PA = (nm) => pa.layers.find((d) => d.name === nm), pb = C.layoutPerson(pp0[3], fs0, {}, W, H, k, ms), PB = (nm) => pb.layers.find((d) => d.name === nm);
  check("…a person's month: their name the title, the doc's title + the month the period line, the weekday band in their colour, their shift big in each day, off red, a count",
    PA("Title").str === "Anna" && PA("Period").str === "Tiger Art  ·  March 2027  ·  1 – 3 March 2027" && PA("Weekday band").fill === fs0.staff[0].color && PA("On 2027-03-01").str === "9am–5pm" && PA("On 2027-03-01").size > PA("1").size && PA("Off 2027-03-02").str === "Off" && PA("Off 2027-03-02").color === "#b03a3a"
    && PA("Days on").opacity === 0.14 && PA("Off / leave").subs.length === 1 && J(pa.counts) === J({ on: 2, off: 1, none: 0, minutes: 480 }) && /^Anna: 2 days on {2}· {2}8 h {2}· {2}1 off \/ leave/.test(PA("Summary").str));
  check("…a casual's month: \"(casual)\", Available / Unavailable (not shaded red), \"available 1 day\"", PB("Title").str === "Ben (casual)" && PB("On 2027-03-01").str === "Available" && PB("Off 2027-03-03").str === "Unavailable" && !PB("Off / leave") && /^Ben \(casual\): available 1 day {2}· {2}unavailable 1/.test(PB("Summary").str));
  const ix = C.layoutIndex(pp1[0], fs0, {}, W, H, k, ms, pp1).layers;
  check("…the Contents page: every person with their colour, \"(casual)\" and their page numbers", ix.filter((d) => /^Pages /.test(d.name)).map((d) => d.str).join() === "pages 2–3,pages 4–5,pages 6–7" && ix.find((d) => d.name === "Ben").str === "Ben (casual)" && ix.find((d) => d.name === "● Ben").fill === "#ffffff");
  // ---- the wiring
  const X = JSON.parse(rd("ext/imageeditdock/ext.json")).scripts, IE = rd("ext/imageeditdock/imageedit.js"), RO = rd("ext/imageeditdock/pcroster.js"), BC = rd("ext/imageeditdock/pcbarcode.js"), QB = require(path.join(ROOT, "ext", "imageeditdock", "pcquickbar.js"));
  check("pcroster.js right after pcboxdesign.js, installed; File ▸ 📅 Staff Calendar from a Spreadsheet… (after New Document with Pages); POST /api/roster/read mounted from routes/index.js (never server.js)",
    X.indexOf("pcroster.js") === X.indexOf("pcboxdesign.js") + 1 && /win\.PCRoster\.install\(E\)/.test(IE) && /"file\.roster", "📅 Staff Calendar from a Spreadsheet…"/.test(RO) && /indexOf\("file\.newpages"\)/.test(RO) && /app\.post\("\/api\/roster\/read"/.test(rd("routes/roster.js")) && /require\("\.\/roster"\)\.mount\(app\)/.test(rd("routes/index.js")) && !/roster/.test(rd("misc/server.js")));
  check("the build: new pages (newDocument), the Header as real layers + ONE Calendar layer a page (memory), one undo step a page; 📄 the PDF through ⤓ Export (dtpOut.exportDoc pdf); a busy pill",
    /E\.pages\.newDocument\(spec, pages\.length/.test(RO) && /E\.makeLayer\("Calendar", S\.w, S\.h, "pixel"\)/.test(RO) && /E\.structOp\(label, \(\) => \{ S\.layers\.push\(\.\.\.made\)/.test(RO) && /E\.dtpOut\.exportDoc\("pdf"/.test(RO) && /busyRun\("📅 Drawing the staff calendar"/.test(RO));
  check("the logo / background: the References docker's pictures (H3Refs.images), saved business profiles' logos, a file, or a plain colour",
    /root\.H3Refs \? root\.H3Refs\.images\(\)/.test(RO) && /\/api\/business\/profiles/.test(RO) && /From a file…/.test(RO) && /id="rsBgCol"/.test(RO));
  check("▥ Barcode / QR on the icon bar (+ 📅); the dialog: QR holds (website, vCard, Wi-Fi …), 🏢 My business, the bytes against 213, ⬚ Into the selection, □ White behind; the real text kept (a vCard's line breaks)",
    QB.BUTTONS.some((b) => b[0] === "layer.barcode") && QB.BUTTONS.some((b) => b[0] === "file.roster") && /id="bcQrType"/.test(BC) && /id="bcBiz"/.test(BC) && /\/ 213 bytes/.test(BC) && /id="bcFit"/.test(BC) && /id="bcWhite"/.test(BC) && /payload\.replace\(\/\\n\/g, " ⏎ "\)/.test(BC) && /box: o\.fit \? selBounds\(\) : null/.test(BC));
  // ---- 3.363.0: times for every available day
  const tf = (t) => { const p0 = C.parseTimes(t); return p0 ? C.fmtRange(p0, "12") + "|" + C.fmtRange(p0, "24") : null; };
  check("parseTimes: 9-5, 9am-5pm, 09:00-17:00, 0900-1700, 9:30am - 5:30pm, 1-5 (= 1pm), 9-5pm, 10am-2, a night shift, from 10 / after 2pm / 10+, until 3pm - written 9am–5pm or 09:00–17:00",
    tf("9-5") === "9am–5pm|09:00–17:00" && tf("9am-5pm") === "9am–5pm|09:00–17:00" && tf("09:00-17:00") === "9am–5pm|09:00–17:00" && tf("0900-1700") === "9am–5pm|09:00–17:00" && tf("9:30am - 5:30pm") === "9:30am–5:30pm|09:30–17:30"
    && tf("1-5") === "1pm–5pm|13:00–17:00" && tf("9-5pm") === "9am–5pm|09:00–17:00" && tf("10am-2") === "10am–2pm|10:00–14:00" && tf("Night 10pm-6am") === "10pm–6am|22:00–06:00" && C.parseTimes("Night 10pm-6am").label === "Night"
    && tf("from 10") === "from 10am|from 10:00" && tf("after 2pm") === "from 2pm|from 14:00" && tf("10+") === "from 10am|from 10:00" && tf("until 3pm") === "until 3pm|until 15:00" && C.parseTimes("AM") === null && C.parseTimes("available") === null);
  const to0 = { usual: { from: 540, to: 1020 }, shifts: C.parseShifts("Early = 6am-2pm; Late = 2pm-10pm") };
  check("timeText: the cell's own times; else the person's usual hours (an Hours column); else a shift name's; else the dialog's usual hours marked * (AM = the morning of them); words with no time kept; times off = as the sheet has them",
    C.timeText({ text: "Day 9-5" }, {}, to0).text === "Day 9am–5pm" && C.timeText({ text: "✓" }, { hours: "10am-2pm" }, to0).text === "10am–2pm" && C.timeText({ text: "Early" }, {}, to0).text === "Early 6am–2pm" && J(C.timeText({ text: "" }, {}, to0)) === J({ text: "9am–5pm*", from: 540, to: 1020, assumed: true })
    && C.timeText({ text: "AM" }, {}, to0).text === "AM 9am–12pm*" && C.timeText({ text: "8 h" }, {}, to0).text === "8 h · 9am–5pm*" && C.timeText({ text: "Sick" }, {}, to0).text === "Sick" && C.timeText({ text: "" }, {}, {}).text === "" && C.timeText({ text: "9-5" }, {}, { times: false }).text === "9-5" && C.timeText({ text: "9-5" }, {}, { timeFmt: "24" }).text === "09:00–17:00");
  const hr = R.parseRoster([["Name", "Hours", "1/03/2027", "2/03/2027"], ["Ben", "10am-2pm", "available", "x"], ["Anna", "", "9-5", "AM"]]);
  check("an Hours column -> the person's usual hours (staff.hours); an Off day shows no times", hr.staff[0].hours === "10am-2pm" && !hr.staff[1].hours, hr.staff);
  const hm = C.layoutMonth(C.planPages(hr, { layout: "month" })[0], hr, to0, W, H, k, ms).layers, HM = (nm) => hm.find((d) => d.name === nm);
  check("month: every available day with its times (Ben from his Hours column, Anna's AM as the morning of the usual hours *), the * key; Ben's off day no times",
    HM("Who's on 2027-03-01").str === "Ben · 10am–2pm\nAnna · 9am–5pm" && HM("Who's on 2027-03-02").str === "Anna · AM 9am–12pm*" && /^\* usual hours/.test(HM("Times key").str) && HM("Off 2027-03-02").str === "Off: Ben");
  const nightR = R.parseRoster([["Name", "1/03/2027", "2/03/2027"], ["Zed", "10pm-6am", "10pm-6am"]]), np = C.layoutPerson(C.planPages(nightR, { layout: "person" })[0], nightR, {}, W, H, k, ms);
  check("a person's page totals the hours (two night shifts past midnight = 16 h)", np.counts.minutes === 960 && /2 days on {2}· {2}16 h/.test(np.layers.find((d) => d.name === "Summary").str));
  const gp = C.layoutPerson(C.planPages(hr, { layout: "person", only: "Anna" })[0], hr, to0, W, H, k, ms).layers.find((d) => d.name === "Summary").str;
  check("…and says when its times include the usual hours (*)", /\(\* usual hours - the sheet gave no times\)$/.test(gp) && !/usual hours/.test(np.layers.find((d) => d.name === "Summary").str), gp);
  check("3.363.0 wiring: the dialog's Times (12 / 24 h / as the sheet), Usual hours (on, from, to), Shifts", /id="rsTfmt"/.test(RO) && /id="rsUsualOn"/.test(RO) && /id="rsUsFrom"/.test(RO) && /id="rsShifts"/.test(RO) && /o\.shifts = parseShifts\(o\.shiftsText\)/.test(RO) && /HOURS_H\.test\(c\)/.test(rd("lib/rosterSheet.js")));
  check("3.362.0 wiring: Layout ▸ 👤 Per staff member, Staff ▾ (one person), Casuals ▾ (included / left out / only); the build filters (filterStaff) and goes compact over 12 pages; the route merges a Casuals sheet",
    /<option value="person">👤 Per staff member/.test(RO) && /id="rsOnly"/.test(RO) && /id="rsCas"/.test(RO) && /roster = filterStaff\(roster, o\.casuals\)/.test(RO) && /const compact = pages\.length > 12/.test(RO) && /R\.mergeRoster\(roster, R\.parseRoster\(c\.rows, Object\.assign\(\{ casual: true \}, po\)\)\)/.test(rd("routes/roster.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: the run - " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
