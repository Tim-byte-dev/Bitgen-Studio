#!/usr/bin/env node
/* bitGen Studio 3.502.0 in a REAL browser: Basic Settings docks BETWEEN dockers. Tim (22 Dec): "allow basic settings docker to dock between
 * vertical or horizontal dockers as well". With the mouse:
 *   VERTICAL: its title bar dragged to the seam between References and Assets - "New column: Basic Settings between …" lights up; dropped =
 *   a column of its own there, 330 px; its inner (right) edge dragged in - narrower, kept; a reload brings it back there at that width.
 *   HORIZONTAL: LLM tokens docked right of a docker in the main column (a row of two); Basic Settings dropped on that docker's right edge -
 *   it goes INTO the row between them (it used to go above the row). docker_status.json is put back. Screenshot /tmp/basiccol502.png */
"use strict";
const fs = require("fs"), path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const DSF = path.join(__dirname, "..", "docker_status.json");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
  const kept = fs.existsSync(DSF) ? fs.readFileSync(DSF) : null;
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const ev = (f, a) => p.evaluate(f, a);
  const ready = async () => {
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3DGDock && window.SecFloat && SecFloat.windows.basic && SecFloat.windows.llmtok, null, { timeout: 90000 });
    await p.waitForTimeout(2200);
  };
  const where = (id) => ev((i) => {
    const w = document.getElementById("sf-" + i), app = document.getElementById("app"), r = w.getBoundingClientRect();
    return { col: w.classList.contains("df-col"), inrow: w.classList.contains("df-inrow"), float: w.classList.contains("df-float"), inApp: w.parentElement === app,
      prev: (w.previousElementSibling || {}).id || (w.previousElementSibling || {}).className || "", next: (w.nextElementSibling || {}).id || (w.nextElementSibling || {}).className || "",
      w: Math.round(r.width), h: Math.round(r.height), row: w.parentElement && w.parentElement.classList.contains("df-row") ? [...w.parentElement.children].map((k) => k.id) : null, st: SecFloat.state(i) };
  }, id);
  const headOf = (id) => ev((i) => { const e = document.querySelector("#sf-" + i + " .sfhead"); e.scrollIntoView({ block: "center" }); const h = e.getBoundingClientRect(); return { x: h.left + 20, y: h.top + h.height / 2 }; }, id);   // (a tall column scrolls)
  /** to = {x, y} or a function run in the page once the drag has started (the panel torn out - a seam it made moves) -> {x, y} */
  const drag = async (from, to) => {
    await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(from.x + 30, from.y + 30, { steps: 4 }); await p.waitForTimeout(100);
    const t = typeof to === "function" ? await ev(to) : to;
    await p.mouse.move(t.x, t.y, { steps: 14 }); await p.waitForTimeout(150);
    const zone = await ev(() => { const z = document.getElementById("dfZone"); return z && getComputedStyle(z).display !== "none" ? (z.querySelector("b") || {}).textContent || "" : ""; });
    await p.mouse.up(); await p.waitForTimeout(600);
    return zone;
  };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await ready();
    await ev(() => { SecFloat.show("basic", true); SecFloat.show("llmtok", false); try { if (window.H3QuickPrompt && H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); } catch (e) { /* */ } }); await p.waitForTimeout(500);   // (the floating LLM chat would cover drop points)
    const pre = await where("basic");
    if (!pre.float) { const fl = await ev(() => { const r = document.querySelector("#app").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 60 }; }); await drag(await headOf("basic"), fl); }   // an earlier state: float it first
    // ---- between two vertical dockers
    const z1 = await drag(await headOf("basic"), () => { const s = H3DGDock.seams().find((q) => q.before === "assetsdock"); const a = document.getElementById("app").getBoundingClientRect(); return { x: s.x + 3, y: Math.round(a.top + a.height * 0.5) }; });
    const c1 = await where("basic");
    check("its title bar onto the seam between References and Assets: \"New column: Basic Settings between …\" - dropped = a column of its own there, 330 px, the full height",
      /^New column: Basic Settings between .*References.* and .*Assets/i.test(z1) && c1.col && c1.inApp && c1.next === "assetsdock" && Math.abs(c1.w - 330) <= 4 && c1.h > 500 && c1.st.mode === "col" && c1.st.before === "assetsdock", { z1, c1 });
    // a point on its right edge that no floating window covers (the LLM chat may float over part of it)
    const er = await ev(() => { const w = document.getElementById("sf-basic"), r = w.getBoundingClientRect(), g = w.querySelector(":scope > .dfg-e");
      for (let y = r.top + 40; y < r.bottom - 10; y += 15) { const at = document.elementFromPoint(r.right - 3, y); if (at === g || at === w) return { x: r.right - 3, y }; } return null; });
    await p.mouse.move(er.x, er.y); await p.mouse.down(); await p.mouse.move(er.x - 60, er.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(600);
    const c2 = await where("basic");
    check("its inner (right) edge dragged 60 px in: narrower, kept (dw)", c2.col && c2.w <= 280 && c2.w >= 260 && Math.abs((c2.st.dw || 0) - c2.w) <= 3, c2);
    await p.reload({ waitUntil: "domcontentloaded" }); await ready();
    const c3 = await where("basic");
    check("a reload: back there - a column before Assets, at that width", c3.col && c3.next === "assetsdock" && Math.abs(c3.w - c2.w) <= 4, c3);
    // ---- between two horizontal dockers (a row)
    await ev(() => SecFloat.show("llmtok", true)); await p.waitForTimeout(400);
    const host = await ev(() => { const d = [...document.querySelectorAll("#maincol .bdock")].filter((x) => !x.classList.contains("dockgone") && !x.classList.contains("collapsed") && x.getBoundingClientRect().width > 150)
        .sort((a, c) => c.getBoundingClientRect().height - a.getBoundingClientRect().height)[0];   // the tallest one (a crowded column squeezes the others)
      if (!d) return null; const r = d.getBoundingClientRect(); return { id: d.id, x: r.right - 10, y: r.top + r.height * 0.6 }; });
    if (!host) throw new Error("no docker in the main column to dock beside");
    const z2 = await drag(await headOf("llmtok"), host);
    const r1 = await where("llmtok");
    check("LLM tokens on that docker's right edge: a row of two (the docker, LLM tokens)", /right of/.test(z2) && r1.inrow && r1.row && r1.row.join() === host.id + ",sf-llmtok", { z2, r1 });
    await p.evaluate((id) => { window.__host = id; }, host.id);
    const z3 = await drag(await headOf("basic"), () => { const r = document.getElementById(window.__host).getBoundingClientRect(); return { x: r.right - 10, y: r.top + r.height * 0.6 }; });
    const r2 = await where("basic"), r3 = await where("llmtok");
    check("Basic Settings on the same docker's right edge: INTO the row between the docker and LLM tokens (not above the row); out of its column",
      /right of/.test(z3) && r2.inrow && !r2.col && r2.row && r2.row.join() === host.id + ",sf-basic,sf-llmtok" && r3.row && r3.row.length === 3, { z3, r2, r3 });
    await p.screenshot({ path: "/tmp/basiccol502.png" });
    const hb = await headOf("basic"), hit = await ev((q) => { const e = document.elementFromPoint(q.x, q.y); return e ? (e.closest("#sf-basic") ? "basic" : e.id || e.className) : null; }, hb);
    const zOut = await drag(await headOf("basic"), () => { const r = document.getElementById("rdock").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });   // the middle of a side docker: no drop zone = it floats
    const r4 = await where("llmtok");
    check("Basic Settings dragged out again: the row keeps the other two (a row of three does not fall apart)", !zOut && (await where("basic")).float && r4.inrow && r4.row && r4.row.join() === host.id + ",sf-llmtok", { zOut, hit, hb, r4 });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await b.close();
  if (kept) fs.writeFileSync(DSF, kept); else { try { fs.unlinkSync(DSF); } catch (e) { /* none */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
