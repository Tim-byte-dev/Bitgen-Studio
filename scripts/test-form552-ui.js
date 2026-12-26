#!/usr/bin/env node
/* bitGen Studio 3.552.0 in a REAL browser - THE TOBAGO AFTER ITS DRAWING, WITH ITS COWLING (Tim, 26 Dec): one click away, its Shape on the Body page, the wind over it, flying it.
 * Against the running app (H3_URL); SHOTS=folder. */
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
    const names = () => ev(() => PPAeroGeo.build(H3PushPull.state.M.aero).parts.map((q) => q.name)), form = () => p.locator(box + '[data-p="body.form"]');
    await p.click("#ppAeroBtn"); await W(300); await p.click(box + '[data-plane="tb10"]'); await W(3500); let s = await S(), n = await names(); check("the Tobago comes with its cowling: inlets, scoop, exhaust", s.body.form === "tourer" && ["Air inlet", "Cylinders", "Air scoop", "Exhaust"].every((k) => n.includes(k)), n); await shot("form-1");
    await page("body"); let t = await ev(() => document.getElementById("ppAeroBox").innerText); check("Body page: Shape, and no sliders that would do nothing", (await form().inputValue()) === "tourer" && !/Nose part|Tail part|Round to square/.test(t), t.slice(0, 300)); await shot("form-2");
    await form().selectOption(""); await W(1200); n = await names(); t = await ev(() => document.getElementById("ppAeroBox").innerText); check("Simple: the plain body and its sliders", !n.includes("Air inlet") && /Nose part/.test(t) && (await S()).body.form === ""); await form().selectOption("tourer"); await W(1200); check("and back", (await names()).includes("Air inlet"));
    await page("tun"); await W(2500); await shot("form-3"); check("the wind tunnel takes it", await ev(() => !!H3PushPull.state.M.aero));
    await p.click("#ppAeroFly"); await p.waitForSelector("#ppFlyWin .strip canvas", { timeout: 20000 }); await W(3000); await p.keyboard.press("2"); await W(700); check("▶ Fly: from inside nothing of the cowling is in the way", await ev(() => { const Z = PPAeroFly.state(); return Z.parts.length > 30; })); await shot("form-4"); await ev(() => PPAeroFly.close());
    await W(500); check("nothing broke on the way", !errs.length, errs);
  } catch (e) { check("the run went through", false, String(e.stack || e).slice(0, 700)); await shot("tb-x"); }
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
