#!/usr/bin/env node
/* bitGen Studio 3.42.0 against the RUNNING app (+ a real browser): ▦ the spreadsheet more like Excel - function names
 * offered while typing (Tab takes one), the argument tip, F4, Ctrl+;, the fill handle's series (Item 1, Jan, a date, a
 * number with and without Ctrl), an array constant and ROW() in cells. No Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, x) => p.evaluate(f, x);
  const S = (a) => ev((a) => { const H = window.H3Sheet, q = window.SheetCalc.parseAddr(a); return H.shown(q.c, q.r); }, a);
  const raw = (a) => ev((a) => { const c = window.H3Sheet.W.sheets[window.H3Sheet.W.active].cells[a]; return c ? c.v : undefined; }, a);
  const go = (a) => ev((a) => { const q = window.SheetCalc.parseAddr(a); window.H3Sheet.go(q.c, q.r); document.getElementById("shGrid").focus(); }, a);
  const edVal = () => ev(() => { const e = document.getElementById("shEdit"); return e && e.isConnected ? e.value : null; });
  const drag = async (fromA, rows, ctrl) => {           // the fill handle from the selected cell down `rows` rows
    await go(fromA); await p.waitForTimeout(150);
    const fh = await p.$("#shFillH"), fb = await fh.boundingBox(), r0 = +fromA.replace(/\D/g, "") - 1;
    const rr = await (await p.$('#shPane .h[data-row="' + (r0 + rows) + '"]')).boundingBox();
    await p.mouse.move(fb.x + 3, fb.y + 3); await p.mouse.down(); await p.mouse.move(fb.x + 3, rr.y + 2, { steps: 4 }); await p.mouse.move(fb.x + 3, rr.y + rr.height / 2, { steps: 4 });
    if (ctrl) await p.keyboard.down("Control");
    await p.mouse.up(); if (ctrl) await p.keyboard.up("Control"); await p.waitForTimeout(300);
  };
  try {
    await p.addInitScript(() => { try { localStorage.removeItem("h3.g.sheetdock"); localStorage.removeItem("h3.sheet.draft"); } catch (e) { /* fine */ } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && document.getElementById("tX_sheetdock") && window.H3Sheet && window.SheetType && window.SheetFill, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    await p.$eval("#tX_sheetdock", (e) => e.click()); await p.waitForTimeout(500);
    await ev(() => document.querySelectorAll(".h3fp.dfm-float, #promptdock").forEach((d) => { if (d.style.display !== "none") d.style.display = "none"; }));

    // names offered while typing
    await go("A1"); await p.keyboard.type("=SU"); await p.waitForTimeout(150);
    const ac = await ev(() => { const L = document.getElementById("shAuto"); return L && L.style.display !== "none" ? [...L.querySelectorAll("[data-fn]")].map((d) => d.dataset.fn) : null; });
    check("typing =SU offers SUM first (then SUMIF …), each with its arguments", ac && ac[0] === "SUM" && ac.includes("SUMIF") && ac.includes("SUBSTITUTE"), ac);
    await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowUp"); await p.keyboard.press("Tab"); await p.waitForTimeout(100);
    const v1 = await edVal(), tip1 = await ev(() => { const t = document.getElementById("shTip"); return t && t.style.display !== "none" ? t.innerHTML : null; });
    check("↓ ↑ then Tab puts SUM( in (still editing); the tip shows SUM's arguments with number1 in bold", v1 === "=SUM(" && tip1 && /<b>number1<\/b>/.test(tip1), { v1, tip1 });
    await p.keyboard.type("1,2"); const tip2 = await ev(() => document.getElementById("shTip").innerHTML);
    check("after a comma the tip moves on to [number2]", /<b>\[number2\]<\/b>/.test(tip2), tip2);
    await p.keyboard.type(")"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    check("Enter: =SUM(1,2) = 3", (await raw("A1")) === "=SUM(1,2)" && (await S("A1")) === "3", [await raw("A1"), await S("A1")]);
    await go("A9"); await p.keyboard.type("=TOD"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    check("Enter with the list open enters the cell as typed (Excel: Tab takes the name)", (await raw("A9")) === "=TOD", await raw("A9"));
    // F4
    await go("A2"); await p.keyboard.type("=A1"); await p.keyboard.press("F4"); const f1 = await edVal(); await p.keyboard.press("F4"); const f2 = await edVal();
    await p.keyboard.press("F4"); const f3 = await edVal(); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    check("F4 cycles the reference: =$A$1, =A$1, =$A1; the cell = A1's 3", f1 === "=$A$1" && f2 === "=A$1" && f3 === "=$A1" && (await raw("A2")) === "=$A1" && (await S("A2")) === "3", { f1, f2, f3 });
    // Ctrl+; and Ctrl+Shift+;
    await go("A3"); await p.keyboard.press("Control+;"); const d1 = await edVal(); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    const today = await ev(() => window.SheetType.todayText());
    check("Ctrl+; on a cell: today's date in the editor; Enter makes it a date", d1 === today && (await S("A3")) === today, { d1, today, shown: await S("A3") });
    await go("A4"); await p.keyboard.type("Due "); await p.keyboard.press("Control+Shift+Semicolon"); const t1 = await edVal(); await p.keyboard.press("Escape");
    check("Ctrl+Shift+; while typing: the time put in at the caret", /^Due \d{1,2}:\d{2}$/.test(t1 || ""), t1);
    // the fill handle
    await go("B1"); await p.keyboard.type("Item 1\n"); await drag("B1", 3);
    await go("C1"); await p.keyboard.type("Jan\n"); await drag("C1", 3);
    await go("D1"); await p.keyboard.type("30/12/2026\n"); await drag("D1", 3);
    await go("E1"); await p.keyboard.type("7\n"); await drag("E1", 2);
    await go("F1"); await p.keyboard.type("7\n"); await drag("F1", 2, true);
    const fills = {}; for (const a of ["B2", "B4", "C2", "C4", "D2", "D4", "E3", "F2", "F3"]) fills[a] = await S(a);
    check("fill: Item 1 -> Item 2 … Item 4; Jan -> Feb … Apr", fills.B2 === "Item 2" && fills.B4 === "Item 4" && fills.C2 === "Feb" && fills.C4 === "Apr", fills);
    check("fill: a date -> the next days (over the new year), shown as dates", fills.D2 === "31/12/2026" && fills.D4 === "2/01/2027", fills);
    check("fill: one number is copied; with Ctrl it counts (7 -> 8, 9)", fills.E3 === "7" && fills.F2 === "8" && fills.F3 === "9", fills);
    // array constants and ROW()
    await go("G1"); await p.keyboard.type("=SUM({1,2,3;4,5,6})\n"); await go("G2"); await p.keyboard.type("=ROW()*10+COLUMN()\n"); await p.waitForTimeout(150);
    check("an array constant and ROW() / COLUMN() in cells: 21, 27", (await S("G1")) === "21" && (await S("G2")) === "27", [await S("G1"), await S("G2")]);
    await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    check("undo still works after these", (await raw("G2")) === undefined, await raw("G2"));
    // the formula bar does the same
    await go("H1"); await p.click("#shFormula"); await p.keyboard.type("=AVER"); await p.waitForTimeout(150);
    const fx1 = await ev(() => { const L = document.getElementById("shAuto"); return L && L.style.display !== "none" ? L.querySelector("[data-fn]").dataset.fn : null; });
    await p.keyboard.press("Tab"); await p.keyboard.type("G1,9"); await p.keyboard.press("F4"); const fx2 = await ev(() => document.getElementById("shFormula").value);
    await p.keyboard.type(")"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    check("the ƒx bar: =AVER offers AVERAGE, Tab takes it; F4 is not on a reference after 9 (nothing); Enter = (21+9)/2", fx1 === "AVERAGE" && fx2 === "=AVERAGE(G1,9" && (await S("H1")) === "15", { fx1, fx2, h1: await S("H1") });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
