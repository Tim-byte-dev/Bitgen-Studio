#!/usr/bin/env node
/* bitGen Studio 3.397.0 against the RUNNING app (+ a real browser): ☰ THE MENU DOCKER AS A COLUMN, AND ITS DOCKERS' STATUSBAR BUTTONS
 * AWAY. Tim (15 Dec, verbatim): "the icon only menu docker should be able to dock between any vertical dockers or at the start(first
 * vertical docker or end(last vertical docker).if a button for a docker is in the menu docker then remove that button from the statusbar.
 * i think this will make everything neater". Its ☰ title bar is DRAGGED with the mouse onto the seams (the window's left edge, between
 * the main column and the Queue, the right edge): a column of its own each time, as wide as its buttons, the full height; kept after a
 * reload; ✕ closes it (its track goes, the buttons come back); dragged out it floats again. docker_status.json is put back afterwards.
 *   SHOT=/tmp  writes menu397-left.png + menu397-right.png */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const SHOT = process.env.SHOT || "";
const DSF = path.join(__dirname, "..", "docker_status.json");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const kept = fs.existsSync(DSF) ? fs.readFileSync(DSF) : null;
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1700, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { if (!sessionStorage.getItem("t397")) { localStorage.removeItem("h3.menudock.seen"); localStorage.removeItem("h3.menudock.items"); sessionStorage.setItem("t397", "1"); } } catch (e) { /* */ } });
  const ev = (f, a) => p.evaluate(f, a);
  const ready = async () => {
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3MenuDock && window.H3DGDock && window.SecFloat && SecFloat.windows.menudock && SecFloat.windows.menudock.placed, null, { timeout: 90000 });
    await p.waitForTimeout(2600);
  };
  const info = () => ev(() => {
    const w = document.getElementById("sf-menudock"), app = document.getElementById("app"), kids = [...app.children], r = w.getBoundingClientRect(), ar = app.getBoundingClientRect();
    const vis = (id) => { const e = document.getElementById(id); return !!e && e.offsetParent !== null && getComputedStyle(e).display !== "none"; };
    return { col: w.classList.contains("df-col"), float: w.classList.contains("df-float"), hidden: w.classList.contains("sf-hidden"), inApp: w.parentElement === app, idx: kids.indexOf(w), n: kids.length,
      prev: w.previousElementSibling ? w.previousElementSibling.id || w.previousElementSibling.className : "", next: w.nextElementSibling ? w.nextElementSibling.id || w.nextElementSibling.className : "",
      w: Math.round(r.width), h: Math.round(r.height), appH: Math.round(ar.height), left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth,
      grid: app.style.gridTemplateColumns, away: [...document.querySelectorAll("#statusbar .mdaway")].map((x) => x.id),
      tVoice: vis("tVoice"), tMenu: vis("tMenu"), main: Math.round(document.getElementById("maincol").getBoundingClientRect().width) };
  });
  /** drag ☰'s title bar with the mouse to the seam whose `before` is `before` ("" = the right edge) */
  const dragTo = async (before) => {
    const hb = await ev(() => { const h = document.querySelector("#sf-menudock .sfhead").getBoundingClientRect(); return { x: h.left + Math.min(14, h.width / 3), y: h.top + h.height / 2 }; });
    const s = await ev((bf) => { const x = H3DGDock.seams().find((q) => q.before === bf); return x ? { x: x.x } : null; }, before);
    if (!s) return { err: "no seam " + before };
    const y = Math.round(await ev(() => { const a = document.getElementById("app").getBoundingClientRect(); return a.top + a.height * 0.45; }));
    await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.mouse.move(hb.x + 30, hb.y + 30, { steps: 4 });
    const sx = Math.max(1, Math.min(await ev(() => innerWidth - 2), s.x + (before === "" ? -3 : 3)));
    await p.mouse.move(sx, y, { steps: 12 }); await p.waitForTimeout(120);
    const zone = await ev(() => { const z = document.getElementById("dfZone"); return z && getComputedStyle(z).display !== "none" ? (z.querySelector("b") || {}).textContent || "" : ""; });
    await p.mouse.up(); await p.waitForTimeout(500);
    return { zone };
  };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await ready();
    let i = await info();
    check("the first time (3.513.0): a column of its own at the start - not over anything", i.col && i.idx === 0 && i.left === 0, i);
    await ev(() => SecFloat.windows.menudock.panel.float(500, 120)); await p.waitForTimeout(500); i = await info();
    check("the menu floats: the statusbar buttons of its dockers are away - 🎙 Voice is gone from the statusbar, ☰ stays", !i.hidden && i.float && i.away.includes("tVoice") && !i.tVoice && i.tMenu, i);
    const awayN = i.away.length;
    await p.click("#sf-menudock .sfx"); await p.waitForTimeout(400);
    i = await info();
    check("✕ closes the menu -> every button is back in the statusbar (nothing out of reach)", i.hidden && i.away.length === 0 && i.tVoice, i);
    await p.click("#tMenu"); await p.waitForTimeout(400);
    i = await info();
    check("☰ shows it again -> they go away again", !i.hidden && i.away.length === awayN && !i.tVoice, i);
    await ev(() => H3MenuDock.setList(H3MenuDock.list().filter((k) => k !== "btn:tVoice"))); await p.waitForTimeout(300);
    check("🎙 Voice taken out of the menu -> its statusbar button is back", (await info()).tVoice);
    await ev(() => H3MenuDock.setList(H3MenuDock.list().concat(["btn:tVoice"]))); await p.waitForTimeout(300);

    // ---- a column at the start
    let r = await dragTo("ldock");
    i = await info();
    check("dragged onto the window's left edge: the strip says where (\"New column … before …\")", /New column: the ☰ menu at the left, before/.test(r.zone || ""), r);
    check("…let go = a column of its own, FIRST in #app (before the left docker), the full height", i.col && i.inApp && i.idx === 0 && i.next === "ldock" && Math.abs(i.h - i.appH) <= 2 && i.left <= 1, i);
    check("…as wide as its buttons (≈ 50 px), its own track in the grid", i.w >= 44 && i.w <= 64 && /^\d+px /.test(i.grid) && i.grid.startsWith(i.w + "px"), i);
    if (SHOT) await p.screenshot({ path: path.join(SHOT, "menu397-left.png") });
    // ---- between the main column and the queue
    r = await dragTo("qdock");
    i = await info();
    check("dragged from there onto the seam between the main column and the Queue: a column there (the Queue's splitter after it)", i.col && i.prev === "maincol" && /vsplit/.test(i.next), { r, i });
    // ---- the end
    r = await dragTo("");
    i = await info();
    check("dragged onto the right edge: the LAST column", i.col && i.idx === i.n - 1 && i.right >= i.vw - 1, { r, i });
    if (SHOT) await p.screenshot({ path: path.join(SHOT, "menu397-right.png") });
    // ---- kept
    await p.waitForTimeout(1200);
    await p.reload({ waitUntil: "domcontentloaded" }); await ready(); await p.waitForTimeout(800);
    i = await info();
    check("after a reload it is still the last column (docker_status.json floats.menudock {mode col})", i.col && i.idx === i.n - 1 && !i.hidden, i);
    check("…and its dockers' statusbar buttons are still away", i.away.includes("tVoice") && !i.tVoice, i);
    // ---- closed as a column
    const g0 = i.grid, m0 = i.main;
    await p.click("#sf-menudock .sfx"); await p.waitForTimeout(500);
    i = await info();
    check("✕ on the column: its track goes (the main column takes the room), the buttons come back", i.hidden && i.grid !== g0 && i.main > m0 && i.tVoice, { g0, i });
    await p.click("#tMenu"); await p.waitForTimeout(500);
    i = await info();
    check("☰ again: back as the last column", i.col && !i.hidden && i.idx === i.n - 1, i);
    // ---- out again
    const hb = await ev(() => { const h = document.querySelector("#sf-menudock .sfhead").getBoundingClientRect(); return { x: h.left + 10, y: h.top + h.height / 2 }; });   // ☰ (not ✕)
    await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.mouse.move(hb.x - 300, hb.y + 200, { steps: 6 }); await p.mouse.move(800, 400, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
    i = await info();
    check("its title bar dragged into the middle: it floats again, out of #app, the grid as before", i.float && !i.col && !i.inApp && !/^\d+px.*\d+px$/.test(i.grid || "x"), i);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + e.message); }
  finally {
    await b.close();
    if (kept) fs.writeFileSync(DSF, kept); else { try { fs.unlinkSync(DSF); } catch (e) { /* none */ } }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
