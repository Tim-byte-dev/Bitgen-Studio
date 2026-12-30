#!/usr/bin/env node
/* bitGen Studio — 3.581.0 in a REAL browser: ☑ OVERRIDE STYLE STAYS ON, AND ITS SETTINGS STAY, WHEN A STYLE IS PICKED.
 * Tim: "as of version (3.580.0) the overide settings (basic settings) don't work. remove the make 3d button from gallery images (keep the
 * save button instead)".
 *   the tick was kept with each video style: a style last used without it switched it off, and its old size / steps / cfg / seed came back.
 *   Clicks, a dragged slider and keys are real; the request ✨ Generate sends is read (nothing renders).
 * Against the running app (H3_URL, default the e2e server on :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1100 } });
  const errs = [], sent = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 200))); p.on("dialog", (d) => d.accept().catch(() => {}));
  for (const u of ["**/api/generate", "**/api/genimage"]) await p.route(u, (r) => { sent.push(r.request().postData() || ""); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "x1", ok: true }) }); });
  const val = (id) => p.evaluate((id) => { const e = document.getElementById(id); return e.type === "checkbox" ? e.checked : e.value; }, id);
  const pick = async (sel, id) => { await p.evaluate(([s, id]) => { const e = document.getElementById(s); e.value = id; e.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, id]); await p.waitForTimeout(400); };
  const tick = async (on) => { if ((await val("ovrStyle")) !== on) { await p.locator("#ovrStyle").scrollIntoViewIfNeeded(); await p.click("#ovrStyle"); } };
  const put = (id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }, [id, v]);
  const boot = async () => { await p.waitForFunction(() => window.H3StyleBasic && H3StyleBasic.ready(), null, { timeout: 90000 }); await p.waitForTimeout(500); };
  const front = () => p.evaluate(() => { let e = document.getElementById("sec-basic"); while (e && getComputedStyle(e).position !== "fixed") e = e.parentElement; if (e) { e.style.left = "600px"; e.style.top = "60px"; e.style.width = "340px"; e.style.zIndex = 99999; } });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await boot(); await front();
    const V = await p.evaluate(() => [...document.getElementById("videoStyleSel").options].filter((o) => o.value && !/pi-H3|LTX|PAN|LongCat|Wan|Long Video|Realita|swap/i.test(o.textContent)).map((o) => o.value));
    const I = await p.evaluate(() => { const L = [...document.getElementById("styleSel").options].map((o) => o.value); return styleList.filter((s) => L.includes(s.id) && +s.steps && !(styleImgSlots[s.id] > 0)).sort((a, c) => a.steps - c.steps).map((s) => ({ id: s.id, steps: String(s.steps) })); });
    if (V.length < 2 || I.length < 2) { console.log("SKIP: needs two video and two image styles"); process.exit(0); }
    /* style A was used without Override, at 9 steps */
    await tick(false); await pick("videoStyleSel", V[1]); await pick("videoStyleSel", V[0]); await tick(false); await put("steps", "9"); await put("cfg", "2"); await put("arSel", "16:9"); await pick("videoStyleSel", V[1]);
    /* Override on: 17 steps, cfg 4.5, 9:16, seed 888 */
    await tick(true); await put("steps", "17"); await put("cfg", "4.5"); await put("arSel", "9:16"); await put("seed", "888");
    await pick("videoStyleSel", V[0]);
    const a = { on: await val("ovrStyle"), steps: await val("steps"), cfg: await val("cfg"), ar: await val("arSel"), seed: await val("seed") };
    check("☑ Override on, a style last used without it is picked: still on", a.on === true, a);
    check("...and 17 steps, cfg 4.5, 9:16, seed 888 stay (not that style's old 9 / 2 / 16:9)", a.steps === "17" && a.cfg === "4.5" && a.ar === "9:16" && a.seed === "888", a);
    await p.evaluate(() => { window.ensureComfyReady = async () => true; window.comfyPreflight = async () => null; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; document.getElementById("prompt").value = "a red car"; });
    await p.evaluate(() => Promise.race([Promise.resolve(submitJob()).catch(() => 0), new Promise((r) => setTimeout(r, 2500))])); await p.waitForTimeout(400);
    const f = sent.pop() || "";
    check("the video request carries them, override: true", /"override":true,"steps":17,"cfg":4\.5,"seed":888/.test(f) && /name="height"\s+960/.test(f), f.slice(0, 600));
    /* pictures: not set by hand = the style's own steps; set by hand = they stay */
    await p.evaluate(() => { const g = document.getElementById("genModeSel"); g.value = "image"; g.dispatchEvent(new Event("change", { bubbles: true })); });
    await tick(false); await tick(true);                                     // (forgets what was set by hand)
    const lo = I[0], hi = I[I.length - 1];
    await pick("styleSel", lo.id); await p.waitForTimeout(200); await put("imgSteps", lo.steps); await pick("styleSel", hi.id); await put("imgSteps", hi.steps); await pick("styleSel", lo.id);
    check("a picture style's own steps while none were set by hand (a Turbo style starts at its few)", (await val("imgSteps")) === lo.steps, [await val("imgSteps"), lo]);
    await front(); await p.locator("#imgSteps").scrollIntoViewIfNeeded(); await p.focus("#imgSteps"); await p.keyboard.press("Home"); for (let i = 0; i < 12; i++) await p.keyboard.press("ArrowRight");
    const mine = await val("imgSteps");
    await pick("styleSel", hi.id);
    check("the picture's Steps set by hand: another picture style keeps them", mine !== hi.steps && (await val("imgSteps")) === mine, { mine, now: await val("imgSteps"), hi });
    await p.evaluate(() => startImageJob("a red car")); await p.waitForTimeout(400);
    const g = JSON.parse(sent.pop() || "{}");
    check("...and the picture's request carries them", g.basic_override === true && g.steps === +mine, g);
    /* the app opened again */
    await p.waitForTimeout(1500); await p.reload({ waitUntil: "domcontentloaded" }); await boot(); await p.waitForTimeout(800);
    const r = { on: await val("ovrStyle"), steps: await val("steps"), cfg: await val("cfg"), ar: await val("arSel"), img: await val("imgSteps") };
    check("the app opened again: Override and its settings as they were", r.on === true && r.steps === "17" && r.cfg === "4.5" && r.ar === "9:16" && r.img === mine, r);
    /* Override off = each style its own again */
    await front(); await tick(false); await pick("videoStyleSel", V[1]); await put("steps", "21"); await pick("videoStyleSel", V[0]); await put("steps", "9"); await pick("videoStyleSel", V[1]);
    check("☐ Override off: each style gets its own settings back (2.615.0)", (await val("steps")) === "21", await val("steps"));
    await tick(true);
    /* the Gallery's pictures */
    const t = await p.evaluate(() => { const d = document.createElement("div"); d.className = "thumb"; d.dataset.lbKind = "image"; d.dataset.lbName = "x581.png"; d.innerHTML = '<button class="gsave">💾</button>'; const a = document.createElement("div"); a.className = "aitem"; a.dataset.lbKind = "image"; a.dataset.lbName = "x581.png"; document.body.append(d, a); return new Promise((ok) => setTimeout(() => { const o = { gal: !!d.querySelector(".gmesh3d"), save: !!d.querySelector(".gsave"), asset: !!a.querySelector(".gmesh3d") }; d.remove(); a.remove(); ok(o); }, 400)); });
    check("a Gallery picture: 💾 and no 🧊; an Assets picture keeps its 🧊", !t.gal && t.save && t.asset, t);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
