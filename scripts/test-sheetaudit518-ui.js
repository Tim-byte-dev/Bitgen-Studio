#!/usr/bin/env node
/* bitGen Studio 3.518.0 against the RUNNING app (+ a real browser): ▦ THE SPREADSHEET'S AUDIT - the grid, with the mouse and the keys.
 * Tim (23 Dec): "please do an audit of the spread sheet". Each check is a fault that was there before (this test fails on 3.517.0).
 * No Playwright = SKIP. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, x) => p.evaluate(f, x), key = (k) => p.keyboard.press(k), wait = (n) => p.waitForTimeout(n || 150);
  const S = (a) => ev((a) => { const H = window.H3Sheet, q = window.SheetCalc.parseAddr(a); return H.shown(q.c, q.r); }, a);
  const raw = (a, i) => ev(([a, i]) => { const W = window.H3Sheet.W, c = W.sheets[i == null ? W.active : i].cells[a]; return c ? c.v : undefined; }, [a, i]);
  const go = (a) => ev((a) => { const [x, y] = a.split(":"), H = window.H3Sheet, q = window.SheetCalc.parseAddr(x); H.go(q.c, q.r); if (y) { const z = window.SheetCalc.parseAddr(y); H.St.sel = { r1: q.r, c1: q.c, r2: z.r, c2: z.c }; H.paint(); } document.getElementById("shGrid").focus(); }, a);
  const act = () => ev(() => window.SheetCalc.addr(window.H3Sheet.St.act.c, window.H3Sheet.St.act.r));
  const book = (sheets, name) => ev(([sheets, name]) => { const H = window.H3Sheet; if (H.St.edit) { const e = document.getElementById("shEdit"); if (e) e.remove(); H.St.edit = null; }
    H.load({ sheets: sheets.map((s, i) => ({ name: s.name || "Sheet" + (i + 1), cells: Object.fromEntries(Object.entries(s.cells).map(([k, v]) => [k, typeof v === "object" ? v : { v: String(v) }])), cols: {}, rows: {}, merges: s.merges || [], freeze: { r: 0, c: 0 }, filter: s.filter })), active: 0 }, name || "audit"); }, [sheets, name]);
  const at = async (sel) => { const r = await (await p.$(sel)).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const cellXY = (a) => ev((a) => { const q = window.SheetCalc.parseAddr(a), P = document.getElementById("shPane"), h = P.querySelector(`.h[data-col="${q.c}"]`).getBoundingClientRect(), v = P.querySelector(`.h[data-row="${q.r}"]`).getBoundingClientRect(); return [h.x + h.width / 2, v.y + v.height / 2]; }, a);
  const clickCell = async (a, o) => { const [x, y] = await cellXY(a); await p.mouse.click(x, y, o); await wait(80); };
  const asks = () => ev(() => { const d = [...document.querySelectorAll("dialog[open]")].pop(); return d ? d.textContent.replace(/\s+/g, " ").slice(0, 300) : ""; });
  const answer = async (yes) => { await ev((yes) => { const d = [...document.querySelectorAll("dialog[open]")].pop(), B = [...d.querySelectorAll("button")].filter((x) => x.offsetParent); const c = B.find((x) => (yes ? /^(ok|yes|replace|leave|delete)/i : /^(cancel|no|keep)/i).test(x.textContent.trim())) || (yes ? B[B.length - 1] : B[0]); c.click(); }, yes); await wait(400); };
  const kept = new Set(), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "sheet518-"));
  const run = async (name, fn) => { try { await fn(); } catch (e) { check(name + " (it stopped)", false, String(e.message || e).slice(0, 300)); await key("Escape").catch(() => {}); await ev(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); document.querySelectorAll(".shmenu").forEach((m) => m.remove()); }); } };
  try {
    await p.addInitScript(() => { try { if (!sessionStorage.getItem("s518")) { sessionStorage.setItem("s518", "1"); localStorage.removeItem("h3.g.sheetdock"); localStorage.removeItem("h3.sheet.draft"); } } catch (e) { /* fine */ } });
    const open = async () => {
      await p.goto(URL_, { waitUntil: "domcontentloaded" });
      await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && document.getElementById("tX_sheetdock") && window.H3Sheet && window.H3SheetIO, null, { timeout: 60000 }); await wait(900);
      if (await ev(() => document.getElementById("sheetdock").classList.contains("dockgone"))) { await p.$eval("#tX_sheetdock", (e) => e.click()); await wait(500); }
      await ev(() => document.querySelectorAll(".h3fp.dfm-float, #promptdock").forEach((d) => { if (d.style.display !== "none") d.style.display = "none"; }));
      await ev(() => { document.getElementById("sheetdock").style.minHeight = "600px"; }); await wait(300);
    };
    await open();

    await run("moving", async () => {
      await book([{ cells: { A1: 1, B2: "m", D2: 9 }, merges: ["B2:C3"] }]);
      await go("B2"); await key("ArrowRight"); const a = await act(); await go("B2"); await key("ArrowDown"); const d = await act(); await go("B2"); await key("Tab"); const t = await act();
      check("→ / ↓ / Tab leave a merged cell (it was a trap)", a === "D2" && d === "B4" && t === "D2", [a, d, t]);
      await book([{ cells: { A1: "n", A2: 1, A3: 2, A4: 1, A5: 2 }, filter: { r: 0, r2: 4, c1: 0, c2: 0, cols: { 0: ["1"] } } }]);
      await go("A2"); await key("ArrowDown"); check("↓ steps over the rows a filter hides", (await act()) === "A4", await act());
    });
    await run("typing", async () => {
      await book([{ cells: { A1: 1, A2: 2, A3: 3, B1: { v: "0.5", f: "0%" }, C1: { v: "46000", f: "d/mm/yyyy" }, D1: { v: "$5.00", f: "$#,##0.00" }, D2: { v: "$7.00", f: "$#,##0.00" } } }]);
      await go("A4"); await p.keyboard.type("=SUM(A1:A3"); await key("Enter"); check("=SUM(A1:A3 + Enter: the bracket is closed (it was #NAME?)", (await raw("A4")) === "=SUM(A1:A3)" && (await S("A4")) === "6", [await raw("A4"), await S("A4")]);
      await go("B1"); await p.keyboard.type("5"); await key("Enter"); check("5 typed in a percent cell = 5% (it was 500%)", (await S("B1")) === "5%", await S("B1"));
      await go("E1"); await p.keyboard.type("=TODAY()"); await key("Enter"); const t = new Date(); check("=TODAY() shows the date (it was a number like 46379)", (await S("E1")) === `${t.getDate()}/${String(t.getMonth() + 1).padStart(2, "0")}/${t.getFullYear()}`, await S("E1"));
      await go("E2"); await p.keyboard.type("=C1+7"); await key("Enter"); await go("E3"); await p.keyboard.type("=C1-C1"); await key("Enter"); await go("D3"); await p.keyboard.type("=SUM(D1:D2)"); await key("Enter");
      check("=a date + 7 is a date, a date less a date is a number, the sum of $ is $", (await S("E2")) === "16/12/2025" && (await S("E3")) === "0" && (await S("D3")) === "$12.00", [await S("E2"), await S("E3"), await S("D3")]);
      await go("C1"); const bar = await ev(() => document.getElementById("shFormula").value); await key("F2"); await key("Enter"); check("a date read from a file edits as a date, and an edit with nothing changed changes nothing", bar === "9/12/2025" && (await raw("C1")) === "46000", [bar, await raw("C1")]);
      await go("F1"); await p.keyboard.type("one"); await key("Alt+Enter"); await p.keyboard.type("two"); await key("Enter"); await go("F1"); await key("F2"); await key("Enter");
      check("Alt+Enter = a second line in the cell, and opening it again keeps both (they were run together)", (await raw("F1")) === "one\ntwo", await raw("F1"));
    });
    await run("another sheet", async () => {
      await book([{ cells: { A1: 1 } }, { name: "My costs", cells: { B2: 42, B3: 8 } }]);
      await go("A2"); await p.keyboard.type("=SUM("); const tab = await at('#shTabs .tab[data-i="1"]'); await p.mouse.click(tab[0], tab[1]); await wait(200);
      const [x1, y1] = await cellXY("B2"), [x2, y2] = await cellXY("B3"); await p.mouse.move(x1, y1); await p.mouse.down(); await p.mouse.move(x2, y2, { steps: 4 }); await p.mouse.up(); await key("Enter"); await wait(200);
      check("another sheet's cells dragged over while typing a formula: =SUM('My costs'!B2:B3), entered on its own sheet (the formula was cut off)", (await raw("A2", 0)) === "=SUM('My costs'!B2:B3)" && (await ev(() => window.H3Sheet.W.active)) === 0 && (await S("A2")) === "50", [await raw("A2", 0), await S("A2")]);
      await go("A3"); await p.keyboard.type("="); await clickCell("A1"); await clickCell("A2"); await key("Enter"); check("a second click changes the address just clicked", (await raw("A3", 0)) === "=A2", await raw("A3", 0));
    });
    await run("clipboard", async () => {
      const pasteText = (t) => ev((t) => { const d = new DataTransfer(); d.setData("text/plain", t); document.getElementById("shGrid").dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, t);
      const copyNow = (cut) => ev((cut) => { const d = new DataTransfer(); document.getElementById("shGrid").dispatchEvent(new ClipboardEvent(cut ? "cut" : "copy", { clipboardData: d, bubbles: true, cancelable: true })); return d.getData("text/plain"); }, cut);
      await book([{ cells: { A1: 1, A2: 2, A3: 3, B1: "=A1*10" } }]); await go("B1"); let t = await copyNow(); await go("B2:B3"); await pasteText(t);
      check("one copied cell pasted on two picked ones fills both, their formulas moved", (await raw("B2")) === "=A2*10" && (await raw("B3")) === "=A3*10", [await raw("B2"), await raw("B3")]);
      await book([{ cells: { A1: 5, A2: 7, C1: "=A1+A2", C2: "=SUM(A1:A2)", A5: "=A1*2" } }, { cells: { A1: "=Sheet1!A1" } }]); await go("A1:A2"); t = await copyNow(true); await go("E4"); await pasteText(t);
      check("cells cut and pasted: the formulas that read them follow, on other sheets too (they read empty cells)", (await raw("C1")) === "=E4+E5" && (await raw("C2")) === "=SUM(E4:E5)" && (await raw("A5")) === "=E4*2" && (await raw("A1", 1)) === "=Sheet1!E4" && (await S("C1")) === "12", [await raw("C1"), await raw("C2"), await raw("A5"), await raw("A1", 1)]);
      await book([{ cells: { A1: 1 } }]); await go("A1"); await pasteText('name\t"two\nlines"\nBob\t"5"" pipe"\n'); check("a pasted cell with a line break in it stays one cell", (await raw("B1")) === "two\nlines" && (await raw("A2")) === "Bob" && (await raw("B2")) === '5" pipe', [await raw("B1"), await raw("A2"), await raw("B2")]);
      await go("A1"); await copyNow(true); await book([{ cells: { A1: "keep me", C3: "x" } }]); await go("D4"); await pasteText("name"); check("cells cut from the last workbook are not taken out of the one opened since", (await raw("A1")) === "keep me", await raw("A1"));
    });
    await run("a filter's hidden rows", async () => {
      const mk = () => book([{ cells: { A1: "Type", B1: "Qty", A2: "a", B2: 1, A3: "b", B3: 2, A4: "a", B4: 3, A5: "b", B5: 4 }, filter: { r: 0, r2: 4, c1: 0, c2: 1, cols: { 0: ["a"] } } }]);
      await mk(); await go("B2:B4"); await key("Delete"); check("Delete on filtered rows leaves the hidden ones alone (B3 was emptied too)", (await raw("B3")) === "2" && (await raw("B2")) === undefined && (await raw("B4")) === undefined, await raw("B3"));
      await mk(); await go("A2:A4"); const [x, y] = await cellXY("A2"); await p.mouse.click(x, y, { button: "right" }); await wait(); await p.click('.shmenu [data-a="delRows"]'); await wait(200);
      check("Delete rows: only the rows shown go", (await raw("A2")) === "b" && (await raw("B2")) === "2" && (await raw("A3")) === "b" && (await raw("A4")) === undefined, [await raw("A2"), await raw("A3"), await raw("A4")]);
      await mk(); await go("D1"); await p.keyboard.type("=SUBTOTAL(9,B2:B5)"); await key("Enter"); check("=SUBTOTAL(9,…) adds the rows shown", (await S("D1")) === "4", await S("D1"));
    });
    await run("sort", async () => {
      await book([{ cells: { A1: "Name", B1: "City", A2: "Zoe", B2: "Perth", A3: "Bob", B3: "Cairns", A4: "Mia", B4: "Hobart" } }]); await ev(() => { for (const k of ["A1", "B1"]) window.H3Sheet.W.sheets[0].cells[k].s = { b: true }; });
      const h = await at('#shPane .h[data-col="0"]'); await p.mouse.click(h[0], h[1]); await wait(); await p.click("#shSortA"); await wait(200);
      check("a column picked by its header, A→Z: whole rows move together (the names were torn from their cities)", (await raw("A2")) === "Bob" && (await raw("B2")) === "Cairns" && (await raw("B4")) === "Perth", [await raw("A2"), await raw("B2"), await raw("B4")]);
      check("bold headings of an all-words table stay on top (they were sorted in)", (await raw("A1")) === "Name", await raw("A1"));
    });
    await run("undo", async () => {
      await book([{ cells: { A1: 1 } }]); await go("A1"); await p.keyboard.type("2"); await key("Enter"); await go("A1"); await p.click("#shMerge"); await wait(); await p.click("#shUndo"); await wait();
      check("a tool that did nothing leaves no undo step", (await raw("A1")) === "1", await raw("A1"));
      const rs = await at('#shPane .rs[data-rc="0"]'); await p.mouse.move(rs[0], rs[1]); await p.mouse.down(); await p.mouse.move(rs[0] + 60, rs[1], { steps: 4 }); await p.mouse.up(); const w1 = await ev(() => window.H3Sheet.W.sheets[0].cols[0]); await go("A1"); await key("Control+z"); await wait();
      check("↶ puts a column's width back", w1 > 120 && (await ev(() => window.H3Sheet.W.sheets[0].cols[0])) === undefined, w1);
      await go("A1"); await p.keyboard.type("a rather long entry in a narrow column"); await key("Enter"); const r2 = await at('#shPane .rs[data-rc="0"]'); await p.mouse.dblclick(r2[0], r2[1]); await wait(); check("double-click on a column's edge: as wide as its contents", (await ev(() => window.H3Sheet.W.sheets[0].cols[0])) > 180, await ev(() => window.H3Sheet.W.sheets[0].cols[0]));
    });
    await run("a long sheet", async () => {
      const cells = { A1: "Balance", A2: 10 }; for (let i = 3; i <= 6002; i++) cells["A" + i] = "=A" + (i - 1) + "+0.1"; const n0 = errs.length; await book([{ cells }]); await go("A6002"); await wait(300);
      check("6,000 rows of running balance are worked out and drawn (the sheet went blank: out of stack)", (await S("A6002")) === "610" && errs.length === n0 && (await ev(() => document.querySelectorAll("#shPane .c").length)) > 50, [await S("A6002"), errs.slice(n0, n0 + 1)]);
      const c2 = {}; for (let i = 1; i <= 7000; i++) c2["A" + i] = 1; await book([{ cells: c2 }]); await key("Control+a"); await go("A1:A7000"); await wait(200); check("the sum of the picked cells counts all 7,000 (it stopped at 5,001)", /Sum 7000 /.test(await ev(() => document.getElementById("shStat").textContent)), await ev(() => document.getElementById("shStat").textContent));
      await book([{ cells: { A1: 0.1, A2: 0.2, A3: 0.3, A4: { v: "=A1+A2-A3+0.00000000000003", f: "$#,##0.00" } } }]); check("a balance of next to nothing is $0.00 ($NaN.00)", (await S("A4")) === "$0.00", await S("A4"));
    });
    await run("save", async () => {
      const N = "audit518 売上", N2 = "audit518 予算"; kept.add(N); kept.add(N2);
      await book([{ cells: { A1: "first" } }], N); await go("B1"); await p.keyboard.type("typed"); await p.click("#shSave"); await wait(600); if (await asks()) await answer(true); await wait(300);
      const d1 = await ev((n) => fetch("/api/sheets/file?name=" + encodeURIComponent(n)).then((r) => r.json()), N); check("💾 while a cell is being typed in: the entry is saved too", d1.sheets && (d1.sheets[0].cells.B1 || {}).v === "typed", d1.error || (d1.sheets && d1.sheets[0].cells));
      await book([{ cells: { A1: "second" } }], N2); await p.click("#shSave"); await wait(600); if (await asks()) await answer(true);
      const d2 = await ev((n) => fetch("/api/sheets/file?name=" + encodeURIComponent(n)).then((r) => r.json()), N); check("two names in Japanese are two files (the second wrote over the first)", d2.sheets && d2.sheets[0].cells.A1.v === "first", d2.sheets && d2.sheets[0].cells);
      await book([{ cells: { A1: "another one" } }], N); await p.click("#shSave"); await wait(600); const q = await asks(); if (q) await answer(false);
      const d3 = await ev((n) => fetch("/api/sheets/file?name=" + encodeURIComponent(n)).then((r) => r.json()), N); check("saving over a DIFFERENT workbook of that name asks first (it was replaced without a word)", /already a workbook/.test(q) && d3.sheets[0].cells.A1.v === "first", [q, d3.sheets && d3.sheets[0].cells]);
      await p.click("#shSave"); await wait(600); await answer(true); await go("C1"); await p.keyboard.type("more"); await key("Control+s"); await wait(600); const q2 = await asks(), d4 = await ev((n) => fetch("/api/sheets/file?name=" + encodeURIComponent(n)).then((r) => r.json()), N);
      check("Replace saves it; after that 💾 / Ctrl+S (in the middle of a cell too) just save", !q2 && d4.sheets[0].cells.A1.v === "another one" && (d4.sheets[0].cells.C1 || {}).v === "more", [q2, d4.sheets && d4.sheets[0].cells]);
    });
    await run("unsaved work", async () => {
      await book([{ cells: { A1: 1 } }]); await go("A1"); await p.keyboard.type("my work"); await key("Enter"); await wait(900);
      const csv = path.join(TMP, "in.csv"); fs.writeFileSync(csv, Buffer.from("Name,Phone\r\nJos\xe9,0412345678\r\n", "latin1"));
      const pick = async () => { await ev(() => { if (window.FileDialog) window.FileDialog.enabled = false; }); const [fc] = await Promise.all([p.waitForEvent("filechooser", { timeout: 8000 }), p.click("#shImport")]); await fc.setFiles(csv); await wait(700); };
      await pick(); const q = await asks(); if (q) await answer(false); check("⤒ Import over unsaved work asks first", /not saved/i.test(q) && (await raw("A1")) === "my work", [q, await raw("A1")]);
      await open(); check("after a restart it is back AND still counts as not saved", (await raw("A1")) === "my work" && (await ev(() => window.H3Sheet.St.dirty)) === true, [await raw("A1"), await ev(() => window.H3Sheet.St.dirty)]);
      await pick(); if (await asks()) await answer(true); await wait(500); check("a CSV from Excel: é is é, and a phone number keeps its 0", (await S("A2")) === "José" && (await S("B2")) === "0412345678", [await S("A2"), await S("B2")]);
      const big = {}; for (let i = 1; i <= 30000; i++) big["A" + i] = "a longer line of words for row number " + i; await book([{ cells: big }], "big one"); await go("B1"); await p.keyboard.type("last"); await key("Enter"); await wait(5500);
      await open(); await wait(1500); check("a big workbook's draft comes back whole after a restart", (await raw("B1")) === "last" && (await raw("A30000")) === "a longer line of words for row number 30000", [await raw("A1"), await raw("B1")]);
    });
    await run("menus", async () => { await book([{ cells: { A1: 1 } }]); await p.click("#shChart"); await wait(); const m1 = await ev(() => document.querySelectorAll(".shmenu").length); await key("Escape"); check("Esc closes a menu", m1 === 1 && (await ev(() => document.querySelectorAll(".shmenu").length)) === 0); });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(async (L) => { for (const n of L) await fetch("/api/sheets/file?name=" + encodeURIComponent(n), { method: "DELETE" }); window.H3Sheet.load({ sheets: [{ name: "Sheet1", cells: {} }], active: 0 }, "Workbook"); }, [...kept]); await wait(300); } catch (e) { /* gone */ }
  await b.close(); fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
