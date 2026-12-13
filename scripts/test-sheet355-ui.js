#!/usr/bin/env node
/* bitGen Studio 3.355.0 against the RUNNING app (+ a real browser, OpenCascade in the page): Tim's sheet metal answers - a GAUGE table,
 * a flange's Length = the wall only or the outside height, and seam lines (✂ slit / 🧴 glue / ┄ score, each its own colour) - each as a
 * dropdown in the panel AND on a right-click there. A ◼ box 100 × 60 × 2 made sheet metal -> Sheet steel 18 gauge (1.214 mm); a 20 mm
 * ⌐ flange on its +x side, then Flange length = the outside height (the wall shrinks by r + t at 90°); a ╱ line drawn across it ->
 * Use ✂ / 🧴 / ┄ Seam: score (orange on the model), then slit (cut through - the flat pattern gets a slit hole) - the flat pattern's
 * coloured seam lines. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSheet && window.PPSurf && window.PPBrep && window.PPPrim && window.PPFlat, null, { timeout: 60000 });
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
    const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
    await ev(() => window.PPPrim.make("pr_box", { w: 100, d: 60, h: 2 })); await idle();
    const sid = await ev(() => H3PushPull.state.M.solids[0].id);
    const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    const bbox = () => ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached ? window.PPSolid.meshCached(so) : null; if (!m) return null; const V = m.vertices, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i + k]); mx[k] = Math.max(mx[k], V[i + k]); } return { mn, mx }; });
    const menuItems = () => ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent));
    const menuClick = (re) => ev((s) => { const d = [...document.querySelectorAll(".ppmenu div")].find((x) => new RegExp(s).test(x.textContent)); if (d) d.click(); return !!d; }, re.source);
    const rclick = (sel) => ev((sel) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + 4, clientY: r.top + 4 })); return true; }, sel);
    await pickSolid(); await p.waitForTimeout(400);
    await ev(() => document.getElementById("ppSheetMake").click()); await idle(); await pickSolid(); await p.waitForTimeout(400);
    // ---- the gauge
    const g0 = await ev(() => ({ sys: [...document.querySelectorAll("#ppSheetGaugeSys option")].map((o) => o.textContent), len: [...document.querySelectorAll("#ppSheetLen option")].map((o) => o.value).join() }));
    check("the ▤ row: Thickness by mm / Sheet steel / Galvanised / Stainless / Aluminium gauge, and Flange length = the wall only / the outside height", g0.sys.join("|") === "mm|Sheet steel gauge|Galvanised steel gauge|Stainless steel gauge|Aluminium gauge" && g0.len === "wall,outside", g0);
    await ev(() => { const s = document.getElementById("ppSheetGaugeSys"); s.value = "steel"; s.dispatchEvent(new Event("change")); }); await idle(); await pickSolid(); await p.waitForTimeout(300);
    await ev(() => { const s = document.getElementById("ppSheetGauge"); s.value = "steel:18"; s.dispatchEvent(new Event("change")); }); await idle(); await pickSolid(); await p.waitForTimeout(400);
    const g1 = await ev(() => { const so = H3PushPull.state.M.solids[0]; return { sheet: so.body.sheet, dist: so.body.features[0].dist, shown: document.getElementById("ppSheetGauge").value, t: document.querySelector('#ppSolid [data-sheet="t"]').value }; });
    const b0 = await bbox();
    check("Sheet steel ▸ 18 ga: the sheet 1.214 mm (bend radius follows), the base 1.214 mm, the row shows it", g1.sheet.t === 1.214 && g1.sheet.r === 1.214 && g1.sheet.gauge === "steel:18" && +g1.dist === 1.214 && g1.shown === "steel:18" && g1.t === "1.214" && b0 && Math.abs(b0.mx[2] - b0.mn[2] - 1.214) < 0.01, { g1, b0 });
    await rclick("#ppSolid .ppsheetrow"); await p.waitForTimeout(300);
    const m1 = await menuItems();
    check("right-click the ▤ row: Thickness by (✓ Sheet steel gauge…, the others, Millimetres) and A flange's Length measures (✓ the wall only / the outside height)",
      m1.includes("Thickness by") && m1.some((t) => /^✓ Sheet steel gauge…/.test(t)) && m1.some((t) => /^Aluminium gauge…/.test(t)) && m1.some((t) => /^Millimetres/.test(t)) && m1.some((t) => /^✓ The wall only/.test(t)) && m1.some((t) => /^The outside height/.test(t)), m1);
    await p.keyboard.press("Escape"); await ev(() => document.querySelectorAll(".ppmenu").forEach((x) => x.remove()));
    // ---- a flange: the wall only, then the outside height
    await pickSolid(); await p.waitForTimeout(500);
    await ev((sid) => { window.PPBrep.start(sid, "face"); window.PPBrep.state.picks = [{ kind: "face", sid, g: 0, ref: { p: [50, 0, 0.6], n: [1, 0, 0] } }]; window.PPSolid.paint(); }, sid); await p.waitForTimeout(400);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => /^⌐ Flange/.test(x.textContent)).click()); await idle();
    const f1 = await ev(() => ({ keys: [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k).join(), opts: [...document.querySelectorAll('#ppSolid select[data-k="lenRef"] option')].map((o) => o.textContent) }));
    check("⌐ Flange's fields: Length, Length is (the sheet's rule (the wall only) / the wall only / the outside height), Angle, Bend radius, Bend", f1.keys === "length,lenRef,hem,angle,radius,side,extent,taper" && f1.opts.join("|") === "the sheet's rule (the wall only)|the wall only|the outside height", f1);
    await rclick('#ppSolid select[data-k="lenRef"]'); await p.waitForTimeout(300);
    const m2 = await menuItems(); await ev(() => document.querySelectorAll(".ppmenu").forEach((x) => x.remove()));
    check("…right-click Length is: the same three choices (✓ the sheet's rule)", m2.includes("This flange's Length measures") && m2.some((t) => /^✓ The sheet's rule/.test(t)) && m2.some((t) => /^The outside height/.test(t)), m2);
    await ev(() => { const i = document.querySelector('#ppSolid [data-k="length"]'); i.value = "20mm"; i.dispatchEvent(new Event("change")); }); await idle();
    await ev(() => document.getElementById("ppSolidOk").click()); await idle(); await pickSolid(); await p.waitForTimeout(500);
    const bw = await bbox();
    await ev(() => { const s = document.getElementById("ppSheetLen"); s.value = "outside"; s.dispatchEvent(new Event("change")); }); await idle(); await pickSolid(); await p.waitForTimeout(500);
    const bo = await bbox(), drop = bw && bo ? bw.mx[2] - bo.mx[2] : null;
    check("Flange length = the outside height: the same 20 mm now reaches 20 mm to the outer sharp - the wall r + t (2.428 mm) shorter at 90°", drop != null && Math.abs(drop - 2.428) < 0.03, { bw, bo, drop });
    // ---- a seam: ✂ / 🧴 / ┄
    await ev(() => { const s = document.getElementById("ppSheetLen"); s.value = "wall"; s.dispatchEvent(new Event("change")); }); await idle();
    await pickSolid(); await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(600);
    const W2 = (x, y, z) => ev(([x, y, z]) => window.PPSolid.toWorld(H3PushPull.state.M.solids[0].fr, [x, y, z]), [x, y, z]);
    await ev(() => document.querySelector("#ppSolid button[data-surf]").click()); await idle();
    const c0 = await scr(await W2(0, 0, 1.214)); await p.mouse.move(c0[0], c0[1]); await p.waitForTimeout(300); await p.mouse.click(c0[0], c0[1]); await idle(); await p.waitForTimeout(800);
    await ev(() => H3PushPull.tool("line"));
    const q1 = await scr(await W2(0, -45, 1.214)), q2 = await scr(await W2(0, 45, 1.214));
    await p.mouse.move(q1[0], q1[1]); await p.waitForTimeout(200); await p.mouse.click(q1[0], q1[1]); await p.waitForTimeout(300);
    await p.mouse.move(q2[0], q2[1], { steps: 8 }); await p.waitForTimeout(200); await p.mouse.click(q2[0], q2[1]); await p.waitForTimeout(300);
    await p.keyboard.press("Escape"); await p.waitForTimeout(700);
    await ev(() => window.PPSurf.finish()); await idle(); await idle();
    const u0 = await ev(() => ({ use: window.PPSolid.sess() && window.PPSolid.sess().d.use, uses: [...document.querySelectorAll('#ppSolid select[data-k="use"] option')].map((o) => o.value).join() }));
    check("✓ Finish: Use offers ⌐ Fold and ✂ / 🧴 / ┄ Seam along its line on sheet metal", u0.use === "fold" && /fold,seam/.test(u0.uses), u0);
    await ev(() => { const s = document.querySelector('#ppSolid select[data-k="use"]'); s.value = "seam"; s.dispatchEvent(new Event("change")); }); await idle();
    const s0 = await ev(() => ({ kinds: [...document.querySelectorAll('#ppSolid select[data-k="seam"] option')].map((o) => o.value).join(), val: (document.querySelector('#ppSolid select[data-k="seam"]') || {}).value, chip: (document.querySelector("#ppSolid [data-seamcol]") || {}).style && getComputedStyle(document.querySelector("#ppSolid [data-seamcol]")).backgroundColor, kerf: !!document.querySelector('#ppSolid [data-k="kerf"]') }));
    check("Seam: slit / glue / score, starting at ┄ score with its orange chip (no slit width)", s0.kinds === "slit,glue,score" && s0.val === "score" && s0.chip === "rgb(224, 122, 16)" && !s0.kerf, s0);
    await rclick('#ppSolid select[data-k="seam"]'); await p.waitForTimeout(300);
    const m3 = await menuItems();
    check("…right-click it: ✂ Slit / 🧴 Glue / ✓ ┄ Score, or ⌐ Fold along it instead", m3.some((t) => /^✂ Slit/.test(t)) && m3.some((t) => /^🧴 Glue/.test(t)) && m3.some((t) => /^✓ ┄ Score/.test(t)) && m3.some((t) => /Fold along it instead/.test(t)), m3);
    await menuClick(/^🧴 Glue/); await idle();
    const s1 = await ev(() => ({ val: window.PPSolid.sess().d.seam, chip: getComputedStyle(document.querySelector("#ppSolid [data-seamcol]")).backgroundColor }));
    check("…🧴 Glue picked from the menu: the seam is glue, its chip green", s1.val === "glue" && s1.chip === "rgb(46, 158, 68)", s1);
    await ev(() => document.getElementById("ppSolidOk").click()); await idle(); await pickSolid(); await p.waitForTimeout(600);
    const green = await ev(() => { let n = 0; H3PushPull.state.V.scene.traverse((o) => { if (o.isLineSegments && o.material && o.material.color && o.material.color.getHex() === 0x2e9e44) n++; }); return n; });
    const bg = await bbox();
    check("✓ OK: the glue line drawn GREEN on the model, the sheet unchanged (no cut, no fold)", green > 0 && bg && Math.abs(bg.mx[2] - bw.mx[2]) < 0.01, { green });
    const get = (fmt) => ev(async (fmt) => { const so = H3PushPull.state.M.solids[0]; const a0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; try { const d = await window.PPFlat.save(so, fmt); return d instanceof Uint8Array ? Array.from(d) : d; } finally { HTMLAnchorElement.prototype.click = a0; } }, fmt);
    const svgG = await get("svg"), lastG = await ev(() => window.PPFlat.last);
    check("▭ flat pattern: the glue seam as a GREEN line across the sheet, the legend names the seams", /class="sglue"/.test(svgG || "") && /stroke:#2e9e44/.test(svgG) && /slit = purple · glue \/ join = green · score = orange dashed/.test(svgG) && lastG.seams >= 1, { seams: lastG && lastG.seams });
    const dxf = await get("dxf");
    check("…the .dxf: a GLUE layer (and SLIT / SCORE)", /\nGLUE\n/.test(dxf || "") && /\nSLIT\n/.test(dxf) && /\nSCORE\n/.test(dxf));
    // ✂ the slit: cut through
    const pol0 = (svgG.match(/<polygon class="vis"/g) || []).length;
    const sfid = await ev(() => H3PushPull.state.M.solids[0].body.features.find((f) => f.use === "seam").id);
    await ev((fid) => window.PPSolid.edit(H3PushPull.state.M.solids[0].id, fid), sfid); await idle();
    await ev(() => { const s = document.querySelector('#ppSolid select[data-k="seam"]'); s.value = "slit"; s.dispatchEvent(new Event("change")); }); await idle();
    const k1 = await ev(() => ({ kerf: (document.querySelector('#ppSolid [data-k="kerf"]') || {}).value, chip: getComputedStyle(document.querySelector("#ppSolid [data-seamcol]")).backgroundColor }));
    check("✂ Slit: a Slit width (0.3 mm), its chip purple", k1.kerf != null && /0\.3/.test(k1.kerf) && k1.chip === "rgb(155, 48, 217)", k1);
    await ev(() => document.getElementById("ppSolidOk").click()); await idle(); await pickSolid(); await p.waitForTimeout(600);
    const svgS = await get("svg"), pol1 = (svgS.match(/<polygon class="vis"/g) || []).length;
    check("…✓ OK: cut right through - the flat sheet has the slit as a cut (one more outline), its purple line on it", pol1 > pol0 && /class="sslit"/.test(svgS), { pol0, pol1 });
    await p.screenshot({ path: "/tmp/sheet355.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
