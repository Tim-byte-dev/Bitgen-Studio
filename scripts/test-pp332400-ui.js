#!/usr/bin/env node
/* bitGen Studio 3.324.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 📐 THE NORTH SYMBOL in ⚙ Title sheet &
 * background - the architect's column shows it ticked by default; its style (half-filled), True north 30° (number + slider) and the
 * live preview; saved -> the .svg's north turned 30° with its filled half, the .pdf draws the fill; kept for this model; unticked (a
 * part) -> no north; the engineering frame: off until ticked. Screenshot /tmp/pp3324-dlg.png. */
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
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(400); };
  const answer = async (text) => { await p.waitForSelector(".ppask input", { timeout: 10000 }); await p.fill(".ppask input", text); await p.click(".ppask .r button:last-child"); await p.waitForTimeout(400); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPTitles && window.PPDrawing && window.PPDrawOut && window.PPPrim && window.PPInspect !== undefined, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); window.PPSection.state.open = true; document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    const { execFileSync } = require("child_process"), fs = require("fs");
    execFileSync("python3", ["-c", "from PIL import Image\nim=Image.new('RGB',(64,64))\npx=im.load()\nfor y in range(64):\n  for x in range(64): px[x,y]=(210,60,40) if (x<32)==(y<32) else (40,60,210)\nim.save('/tmp/pp3323tex.png')"]);
    await ev(() => window.PPPrim.make("pr_box", { w: 200, d: 100, h: 80 })); await idle();
    const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    await pickSolid(); await p.waitForTimeout(500);
    const openDlg = async () => { await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "📐 Drawing").click()); await p.waitForTimeout(300); await ev(() => [...document.querySelectorAll(".ppmenu div")].find((x) => /^⚙ Title sheet/.test(x.textContent)).click()); await p.waitForTimeout(400); };
    const get = (fmt) => ev((fmt) => { const so = H3PushPull.state.M.solids[0]; const a0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; try { const d = window.PPDrawing.save([so], null, fmt); return d instanceof Uint8Array ? Array.from(d) : d; } finally { HTMLAnchorElement.prototype.click = a0; } }, fmt);
    const nState = () => ev(() => ({ show: document.getElementById("ppTtlNorth").checked, style: document.getElementById("ppTtlNStyle").value, ang: document.getElementById("ppTtlNAng").value, dis: document.getElementById("ppTtlNStyle").disabled, prev: document.querySelector("#ppTitlesDlg img[alt=north]").src.length }));
    await openDlg();
    const s0 = await nState();
    check("the dialog has the north symbol: off on the strip (the default template - a part)", s0.show === false && s0.dis === true, s0);
    await p.click('.pptpl[data-tpl="column"]'); await p.waitForTimeout(200);
    const s1 = await nState();
    check("…the architect's column: ticked by default (a site plan), style / angle on", s1.show === true && s1.dis === false && s1.style === "arrow", s1);
    await p.selectOption("#ppTtlNStyle", "half"); await p.fill("#ppTtlNAng", "30"); await ev(() => document.getElementById("ppTtlNAng").dispatchEvent(new Event("change")));
    const s2 = await nState(), range = await ev(() => document.getElementById("ppTtlNRange").value);
    check("…its style (half-filled) and True north 30°: the slider follows, the preview redrawn", s2.style === "half" && s2.ang === "30" && range === "30" && s2.prev !== s1.prev, { s2, range });
    await p.waitForTimeout(300); await p.screenshot({ path: "/tmp/pp3324-dlg.png" });
    await p.click("#ppTtlSave"); await p.waitForTimeout(300);
    const mk = await ev(() => JSON.parse(localStorage.getItem("h3.pp.titles.model:" + H3PushPull.nameNow()) || "{}").north);
    check("kept for this model: {show, angle 30, style half}", mk && mk.show === true && mk.angle === 30 && mk.style === "half", mk);
    const svg = await get("svg"), ng = (svg.match(/<g class="north">[\s\S]*?<\/g>/) || [""])[0];
    const tipM = /<path class="tbt" d="M([\d.-]+),([\d.-]+)/.exec(ng), cM = /<circle class="tbt" cx="([\d.-]+)" cy="([\d.-]+)"/.exec(ng);
    const dirDeg = tipM && cM ? Math.round(Math.atan2(+tipM[1] - +cM[1], -(+tipM[2] - +cM[2])) * 180 / Math.PI) : null;
    check("the .svg: the north in the key plan, turned 30° clockwise (its tip), the half filled, N upright", !!ng && /class="nfill"/.test(ng) && dirDeg === 30 && />N</.test(ng) && !/rotate/.test(ng), { dirDeg, len: ng.length });
    const pdf = Buffer.from(await get("pdf")).toString("latin1");
    check("the .pdf draws the filled half (a fill) and the N", / f\n/.test(pdf) && /\(N\) Tj/.test(pdf));
    await openDlg(); const s3 = await nState();
    check("opened again: ticked, half-filled, 30°", s3.show && s3.style === "half" && s3.ang === "30", s3);
    await p.click("#ppTtlNorth"); await p.click("#ppTtlSave"); await p.waitForTimeout(300);
    const svg2 = await get("svg");
    check("unticked (a part): the drawing has no north symbol, the key plan box still there", !/<g class="north">/.test(svg2) && /KEY PLAN/.test(svg2));
    await openDlg(); await p.click('.pptpl[data-tpl="frame"]'); await p.click("#ppTtlNorth"); await ev(() => { const r = document.getElementById("ppTtlNRange"); r.value = "-90"; r.dispatchEvent(new Event("input")); r.dispatchEvent(new Event("change")); }); await p.click("#ppTtlSave"); await p.waitForTimeout(300);
    const svg3 = await get("svg"), ng3 = (svg3.match(/<g class="north">[\s\S]*?<\/g>/) || [""])[0], t3 = /<path class="tbt" d="M([\d.-]+),([\d.-]+)/.exec(ng3), c3 = /<circle class="tbt" cx="([\d.-]+)" cy="([\d.-]+)"/.exec(ng3);
    check("the engineering frame, ticked, the slider at -90°: the north left of the block, pointing left", !!ng3 && t3 && c3 && +t3[1] < +c3[1] - 2 && Math.abs(+t3[2] - +c3[2]) < 0.01, { ng3: ng3.slice(0, 200) });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
