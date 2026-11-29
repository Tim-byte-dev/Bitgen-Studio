#!/usr/bin/env node
/* bitGen Studio — 3.18.3 in a REAL browser: a docking highlight never stays behind (static/zoneguard.js). Tim: "there is a
 * blue bounding box around the references docker it doesn't go away, it shouldn't be there". A docker is dragged by its head
 * over the References docker (the blue drop box shows), the release is LOST (as when it lands on an embedded page or outside
 * the window) - the next move with no button held clears it; while the button IS held the box stays. */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  await p.addInitScript(() => { window.__H3_PENDING_AUTO = true; });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const shown = () => ev(() => ["dgZone", "dfZone"].map((id) => { const e = document.getElementById(id); return e ? e.style.display : "-"; }).join(" "));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ZoneGuard, null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    const geo = await ev(() => { const r = (id) => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
      // a panel's title bar (Basic Settings / LLM tokens - static/secfloat.js): dragging it docks it (the drop zones)
      const h = [...document.querySelectorAll(".secfloat .sfhead")].find((x) => x.getBoundingClientRect().width > 40), hb = h && h.getBoundingClientRect();
      return { refs: r("refsdock"), head: hb ? { x: hb.left + 30, y: hb.top + hb.height / 2 } : null, which: h ? h.textContent.trim().slice(0, 30) : "" }; });
    check("the References docker and a panel's title bar (to drag) are on screen", geo.refs && geo.refs.w > 50 && geo.head, geo);
    // drag Assets by its head over the References docker - button held
    await p.mouse.move(geo.head.x, geo.head.y); await p.mouse.down();
    const tx = geo.refs.x + geo.refs.w * 0.5, ty = geo.refs.y + 14;
    for (let i = 1; i <= 16; i++) { await p.mouse.move(geo.head.x + (tx - geo.head.x) * i / 16, geo.head.y + (ty - geo.head.y) * i / 16); await p.waitForTimeout(25); }
    const during = await shown(), stuck0 = await ev(() => window.H3ZoneGuard.stuck());
    check("dragging a panel by its title bar to the References docker's edge shows the blue drop box", /block/.test(during) && stuck0.length > 0, { during, stuck0 });
    // the button is still held: a move keeps it (a real drag is never touched)
    await p.mouse.move(tx + 3, ty + 2);
    check("…while the button is held the box stays (the guard leaves a real drag alone)", /block/.test(await shown()));
    // the release is LOST: no pointerup reaches the page (it landed on an embedded page / outside the window) - the page only
    // sees the next move, with no button held
    await ev((pt) => { document.body.dispatchEvent(new PointerEvent("pointermove", { clientX: pt.x, clientY: pt.y, buttons: 0, bubbles: true })); }, { x: geo.refs.x + 20, y: geo.refs.y + 20 });
    const after = await shown(), stuck1 = await ev(() => window.H3ZoneGuard.stuck());
    check("…the release lost, the next move with no button held clears it - no blue box left on the References docker", !/block/.test(after) && stuck1.length === 0, { after, stuck1 });
    await p.mouse.up();
    // a box left over by any other route (the window lost focus mid-drag) also goes
    await ev(() => { const z = document.getElementById("dfZone") || document.getElementById("dgZone"); if (z) z.style.display = "block"; window.dispatchEvent(new Event("blur")); });
    await p.waitForTimeout(50);
    check("…a window switch mid-drag clears it too", !/block/.test(await shown()));
    await ev(() => { document.getElementById("refsdock").classList.add("droptarget"); document.body.dispatchEvent(new PointerEvent("pointermove", { buttons: 0, bubbles: true })); });
    check("…and a dock's file-drop frame left on after a drag of files", await ev(() => !document.getElementById("refsdock").classList.contains("droptarget")));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
