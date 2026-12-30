#!/usr/bin/env node
/* 3.580.0 against the RUNNING app: a model with many 🎚 sliders (the BG-1 Monarch has 17) - its box grew past the top of the view and the first ones
 * (landing gear, wings) could not be reached. The box now stays inside the view and scrolls. */
"use strict";
const path = require("path"), { execSync } = require("child_process"); let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1700, height: 1000 } }), errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  const ev = (fn, a) => p.evaluate(fn, a), W = (t) => p.waitForTimeout(t);
  try {
    await p.goto(process.env.H3_URL || "http://127.0.0.1:8311/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSlide && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 }); await W(600);
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock"); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 }); await p.click("#ppFile"); await p.locator(".ppmenu div", { hasText: "Maximize" }).last().click(); await W(900);
    await p.click("#ppFile"); await p.locator(".ppmenu .sub").first().click(); await p.locator(".ppmenu div", { hasText: "The A310 airliner" }).last().click();
    await p.waitForFunction(() => /^A310/.test(document.getElementById("ppName").value) && (H3PushPull.state.M.slides || []).length === 1, null, { timeout: 90000 }); await p.waitForSelector("#ppSlideBox", { timeout: 30000 }); await W(800);
    const fits = () => ev(() => { const v = document.getElementById("ppView").getBoundingClientRect(), q = document.getElementById("ppSlideBox"), r = q.getBoundingClientRect(); return { top: Math.round(r.top - v.top), bottom: Math.round(v.bottom - r.bottom), scrolls: q.scrollHeight > q.clientHeight + 2 }; });
    const one = await fits(); check("one slider: the box is as small as it was, nothing to scroll", one.top >= 0 && one.bottom >= 0 && !one.scrolls, one);
    await ev(() => { const st = H3PushPull.state, before = H3PushPull.snapshot(), s = st.M.slides[0]; for (let i = 2; i <= 17; i++) st.M.slides.push({ id: i, name: "Slider " + i, lo: "In", hi: "Out", v: 0, joints: [JSON.parse(JSON.stringify(s.joints[0]))] }); H3PushPull.commit("sliders", before); PPSlide.open(); }); await W(900);
    const many = await fits(); check("17 sliders: the box stays inside the view and scrolls", many.top >= 0 && many.bottom >= 0 && many.scrolls, many);
    const first = p.locator("#ppSlideBox .ppslide").first(), r = first.locator("input[type=range]"); await r.scrollIntoViewIfNeeded(); await W(200); const q = await r.boundingBox();
    check("the first slider can be reached with the mouse", await ev(([x, y]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest("#ppSlideBox")); }, [q.x + q.width / 2, q.y + q.height / 2]), q);
    await p.mouse.move(q.x + 8, q.y + q.height / 2); await p.mouse.down(); await p.mouse.move(q.x + q.width * 0.5, q.y + q.height / 2, { steps: 6 }); await p.mouse.move(q.x + q.width - 7, q.y + q.height / 2, { steps: 6 }); await p.mouse.up();
    const moved = await p.waitForFunction(() => H3PushPull.state.M.slides[0].v > 0.9, null, { timeout: 30000 }).then(() => true, () => false); check("and it moves the wheels", moved, await ev(() => H3PushPull.state.M.slides[0]));
    await p.locator("#ppSlideBox .x").scrollIntoViewIfNeeded(); await p.locator("#ppSlideBox .x").click(); check("✕ still closes it", (await p.locator("#ppSlideBox").count()) === 0);
  } catch (e) { check("the run", false, String(e.stack || e).slice(0, 500)); }
  check("no page errors", !errs.length, errs.slice(0, 3)); await ev(() => { H3PushPull.state.dirty = false; }).catch(() => {}); await b.close(); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
