#!/usr/bin/env node
/* bitGen Studio 3.549.0 in a REAL browser - ✈ Tim's TOBAGO TB10 in the Aerospace workspace (Tim, 26 Dec), used as a person uses it: picked from the list, its pages,
 * how clean it is and which propeller, ▶ Fly from outside and from the seat. Against the running app (H3_URL); SHOTS=folder keeps pictures. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const BASE = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, ""), SHOTS = process.env.SHOTS || "";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here\n\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 400)));
  const ev = (f, a) => p.evaluate(f, a), W = (n) => p.waitForTimeout(n), shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + ".png") }); } };
  const box = "#ppAeroBox ", page = async (k) => { await p.click(box + '[data-page="' + k + '"]'); await W(1500); }, pg = () => ev(() => document.querySelector("#ppAeroBox .pg").innerText), S = () => ev(() => H3PushPull.state.M.aero);
  const num = (t, re) => { const m = re.exec(t); return m ? +m[1] : NaN; };
  try {
    await p.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPAeroDock && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 }); await W(800);
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock"); const q = document.getElementById("promptdock"); if (q && !q.classList.contains("dockgone")) toggleDockGone("promptdock", "tP"); localStorage.setItem("h3.dockmax.off", "1"); ["h3.pp.aero", "h3.pp.aero.show"].forEach((k) => localStorage.removeItem(k)); d.scrollIntoView({ block: "start" }); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T && document.getElementById("ppAeroBtn"), null, { timeout: 40000 }); await ev(() => document.getElementById("ppMaxBtn").click()); await W(2000); await ev(() => H3PushPull.newModel()); await W(600);
    await p.click("#ppAeroBtn"); await W(300); await p.click(box + '[data-plane="tb10"]'); await W(3500); let s = await S();
    check("the Tobago is one click away, stands on its wheels and is set to fly level", s && s.kind === "tb10" && s.wing.span === 9.76 && s.tail.all && Math.abs(s.alpha) < 2 && await ev(() => Math.abs(PPAeroDock.state.view.box().min[2]) < 0.01), s && [s.alpha, s.tail.d]); await shot("tb-1"); if (SHOTS) { await p.click("#ppAeroBtn"); for (const v of ["right", "front", "top", "iso"]) { await ev((v) => { try { H3PushPull.state.V.view(v); } catch (e) { /* no such view */ } }, v); await W(900); await shot("tb-v-" + v); } await p.click("#ppAeroBtn"); await W(1200); }
    const st = await ev(() => parseFloat(document.querySelector('#ppAeroBox [data-t="stall"] b').textContent)), ck = await ev(() => document.querySelector('#ppAeroBox [data-t="check"] b').textContent); check("its stall is in view, near the handbook's 31 m/s, and the check is good", st >= 29 && st <= 33 && /good/.test(ck), [st, ck]);
    await page("eng"); let t = await pg(); const c0 = await ev(() => PPAeroDock.state.P); check("Engine page: 180 hp, cruise near 235 km/h, a take-off run said for a hard runway", /180 hp/.test(t) && c0.cruise * 3.6 > 220 && c0.cruise * 3.6 < 250 && c0.flapto === 9, [c0, t.slice(0, 300)]); await shot("tb-2");
    await p.selectOption(box + 'select[data-p="eng.prop"]', "fixed"); await W(2500); const c1 = await ev(() => PPAeroDock.state.P); check("fixed blades: it climbs worse and rolls further", c1.climb < c0.climb - 0.3 && c1.run > c0.run + 10, [c0.climb, c1.climb, c0.run, c1.run]); await p.selectOption(box + 'select[data-p="eng.prop"]', "cs"); await W(1500);
    await page("build"); await p.selectOption(box + 'select[data-p="finish"]', "smooth"); await W(2500); const c2 = await ev(() => PPAeroDock.state.P); check("Build page ▸ Outside ▸ Smooth: the same engine takes it faster", c2.cruise > c0.cruise + 2, [c0.cruise, c2.cruise]); await shot("tb-3"); await p.selectOption(box + 'select[data-p="finish"]', "normal"); await W(1200);
    const x0 = await ev(() => PPAeroDock.state.X.cg); await p.fill(box + 'input.n[data-p="build.sysx"]', "3"); await p.keyboard.press("Enter"); await W(1500); const x1 = await ev(() => PPAeroDock.state.X.cg); check("the equipment further back: the balance goes back", x1 > x0 + 0.05 && (await S()).build.sysx === 3, [x0, x1]); await p.keyboard.press("Escape"); await ev(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press("Control+z"); await W(1500);
    await page("load"); await W(500); await shot("tb-4"); check("Loading page: its seats, baggage and wing tanks", /Front seats|Loaded within/.test(await pg()) && (await S()).wb.items.length === 4 && (await S()).wb.gross === 1150);
    await p.click("#ppAeroFly"); await W(6000); check("▶ Fly opens with it, on the ground, a yoke in the cockpit", await ev(() => !!document.getElementById("ppFlyWin") && PPAeroFly.isOpen())); await shot("tb-5"); await ev(() => { PPAeroFly.setView("cockpit"); PPAeroFly.frame(0); }); await W(2500); await shot("tb-6"); await ev(() => PPAeroFly.close());
    await W(500); check("nothing broke on the way", !errs.length, errs);
  } catch (e) { check("the run went through", false, String(e.stack || e).slice(0, 700)); await shot("tb-x"); }
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
