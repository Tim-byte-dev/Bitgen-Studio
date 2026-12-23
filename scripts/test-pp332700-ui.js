#!/usr/bin/env node
/* bitGen Studio 3.327.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ▭ THE FLAT PATTERN - a ◼ box 100 × 60 × 2 mm
 * made sheet metal + a 30 mm ⌐ flange (as 3.325.0's test), then the ▤ row's ▭ Flat pattern: its menu (.dxf / .pdf / .svg); .svg = the
 * sheet 100 + BA + 30 long at 1:1 with one UP bend line BA / 2 past the side; .dxf with its layers; under the busy pill. Shot /tmp/pp3327.png. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSheet && window.PPFlat && window.PPBrep && window.PPPrim && window.PPInspect !== undefined, null, { timeout: 60000 });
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
    await ev(() => window.PPPrim.make("pr_box", { w: 100, d: 60, h: 2 })); await idle();
    const sid = await ev(() => H3PushPull.state.M.solids[0].id);
    const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    const bbox = () => ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached ? window.PPSolid.meshCached(so) : null; if (!m) return null; const V = m.vertices, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i + k]); mx[k] = Math.max(mx[k], V[i + k]); } return { mn: mn.map((x) => Math.round(x * 100) / 100), mx: mx.map((x) => Math.round(x * 100) / 100) }; });
    await pickSolid(); await p.waitForTimeout(500);
    const row0 = await ev(() => { const r = document.querySelector("#ppSolid .ppsheetrow"); const b = document.getElementById("ppSheetMake"); return r ? { t: r.textContent.slice(0, 60), make: !!b && !b.disabled } : null; });
    check("the solid panel: ▤ Sheet metal ▸ Make it sheet metal (the box starts with a ⬆ Extrude)", row0 && row0.make && /Sheet metal/.test(row0.t), row0);
    await ev(() => document.getElementById("ppSheetMake").click()); await idle(); await pickSolid(); await p.waitForTimeout(400);
    const r1 = await ev(() => { const so = H3PushPull.state.M.solids[0]; return { sheet: so.body.sheet, dist: so.body.features[0].dist, inputs: [...document.querySelectorAll("#ppSolid [data-sheet]")].map((i) => i.dataset.sheet + "=" + i.value).join() }; });
    check("…made: the rules 2 mm (the box was 2 mm thin), radius 2, K 0.44 - the base kept 2 mm; the row shows Thickness / Bend r / K-factor", r1.sheet && r1.sheet.t === 2 && r1.sheet.r === 2 && r1.sheet.k === 0.44 && +r1.dist === 2 && r1.inputs === "t=2,r=2,k=0.44", r1);
    const b0 = await bbox();
    // ◇ the +x thin side
    await ev((sid) => { window.PPBrep.start(sid, "face"); window.PPBrep.state.picks = [{ kind: "face", sid, g: 0, ref: { p: [50, 0, 1], n: [1, 0, 0] } }]; window.PPSolid.paint(); }, sid); await p.waitForTimeout(400);
    const fbtn = await ev(() => { const b = [...document.querySelectorAll("#ppSolid button")].find((x) => /^⌐ Flange/.test(x.textContent)); return b ? { dis: b.disabled } : null; });
    check("◇ a side picked: ⌐ Flange among the face actions, on", fbtn && fbtn.dis === false, fbtn);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => /^⌐ Flange/.test(x.textContent)).click()); await idle();
    const f1 = await ev(() => ({ head: (document.querySelector("#ppSolid .sh") || {}).textContent, keys: [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k).join(), ph: (document.querySelector('#ppSolid [data-k="radius"]') || {}).placeholder }));
    check("…the flange's fields: Length, Angle, Bend radius (blank = the rule's 2 mm), Bend", /Flange/.test(f1.head || "") && f1.keys === "length,lenRef,hem,angle,radius,side,extent,taper" /* 3.355.0: + Length is */ && /rule \(2 mm\)/.test(f1.ph || ""), f1);
    await ev(() => { const i = document.querySelector('#ppSolid [data-k="length"]'); i.value = "30mm"; i.dispatchEvent(new Event("change")); }); await idle();
    await ev(() => document.getElementById("ppSolidOk").click()); await idle(); await pickSolid(); await p.waitForTimeout(500);
    const r2 = await ev(() => { const so = H3PushPull.state.M.solids[0], f = so.body.features.find((x) => x.type === "flange"); return { f: f && { length: f.length, angle: f.angle, side: f.side, refs: f.refs.length }, tl: [...document.querySelectorAll("#ppSolid .sr, #ppSolid div")].map((x) => x.textContent).find((t) => /^⌐ Flange/.test(t)) }; });
    const b1 = await bbox();
    check("✓ OK: the flange in the timeline (⌐ … 30 mm at 90° up)", r2.f && +r2.f.length === 30 && r2.f.angle === "90" && r2.f.side === "up" && /(30 mm|3 cm) at 90° up/.test(r2.tl || ""), r2);
    check("…built: up to 2 + 2 + 30 = 34 mm, out to r + t = 4 mm past the side (x 54)", b1 && Math.abs(b1.mx[2] - 34) < 0.05 && Math.abs(b1.mx[0] - 54) < 0.05 && Math.abs(b0.mx[2] - 2) < 0.05, { b0, b1 });
    await p.screenshot({ path: "/tmp/pp3327.png" });
    await ev(() => { window.__busy = []; const B = window.H3Busy, h0 = B.heavy; B.heavy = (w, fn) => { window.__busy.push(w); return h0(w, fn); }; });
    await pickSolid(); await p.waitForTimeout(300);
    await ev(() => document.getElementById("ppSheetFlat").click()); await p.waitForTimeout(300);
    const rows = await ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent));
    check("▭ Flat pattern in the ▤ row: its menu - 1:1 .dxf / .pdf / .svg (3.356.0: + 📦 Net & mockup)", rows.length === 6 && /Net & mockup/.test(rows[5]) && /Flat pattern - 1:1/.test(rows[0]) && /^\.dxf/.test(rows[1]) && /^\.pdf/.test(rows[2]) && /^\.svg/.test(rows[3]), rows);
    await ev(() => document.querySelectorAll(".ppmenu").forEach((x) => x.remove()));
    const get = (fmt) => ev(async (fmt) => { const so = H3PushPull.state.M.solids[0]; const a0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; try { const d = await window.PPFlat.save(so, fmt); return d instanceof Uint8Array ? Array.from(d) : d; } finally { HTMLAnchorElement.prototype.click = a0; } }, fmt);
    const svg = await get("svg"), last = await ev(() => window.PPFlat.last), BA = Math.PI / 2 * (2 + 0.44 * 2), busy = await ev(() => window.__busy);
    const ln = /<line class="cl" x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/.exec(svg || "");
    check("the .svg: the sheet laid flat at 1:1 - 100 + BA + 30 = " + (130 + BA).toFixed(2) + " × 60 mm, one UP bend line across it BA / 2 past the side; under the busy pill",
      last && Math.abs(last.w - (130 + BA)) < 0.01 && Math.abs(last.h - 60) < 0.01 && last.bends === 1 && ln && Math.abs(+ln[1] - (15 + 100 + BA / 2)) < 0.01 && Math.abs(+ln[1] - +ln[3]) < 1e-6 && Math.abs(Math.abs(+ln[4] - +ln[2]) - 60) < 0.01 && />UP 90° R2</.test(svg) && busy.includes("Unfolding the sheet"), { last, ln: ln && ln.slice(1), busy });
    const dxf = await get("dxf");
    check("the .dxf: the outline on VISIBLE, the bend line on CENTER", /\nVISIBLE\n/.test(dxf || "") && /\n8\nCENTER\n/.test(dxf || "") && /UP 90%%d R2/.test(dxf || ""));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
