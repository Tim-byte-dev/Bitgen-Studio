#!/usr/bin/env node
/* bitGen Studio 3.326.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⌐ FOLD ALONG A DRAWN SEAM - a ◼ box 100 × 60 ×
 * 2 mm made sheet metal; ✏ Draw on it on its top, a ╱ line across it (x 20 mm), ✓ Finish: the chooser opens at ⌐ Fold along its line
 * (sheet metal) with Angle (a number + a slider), Bend radius, Fold up / down, The other side moves; the slider to 120° folds it live; 90°
 * -> ✓ OK: the long side stands up 4 + (70 − BA/2) mm (BA = 90° × (r + K t)); "The other side moves" -> the short side up instead;
 * the ▤ row's Material… ▸ Corrugated cardboard 3 mm. Screenshot /tmp/pp3326.png. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSheet && window.PPSurf && window.PPBrep && window.PPPrim && window.PPInspect !== undefined, null, { timeout: 60000 });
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
    const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    const bbox = () => ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached ? window.PPSolid.meshCached(so) : null; if (!m) return null; const V = m.vertices, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i + k]); mx[k] = Math.max(mx[k], V[i + k]); } return { mn: mn.map((x) => Math.round(x * 100) / 100), mx: mx.map((x) => Math.round(x * 100) / 100) }; });
    await pickSolid(); await p.waitForTimeout(400);
    await ev(() => document.getElementById("ppSheetMake").click()); await idle();
    await pickSolid(); await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(600);
    const fr = await ev(() => { const so = H3PushPull.state.M.solids[0]; return so.fr; });
    const W2 = (x, y, z) => ev(([x, y, z]) => window.PPSolid.toWorld(H3PushPull.state.M.solids[0].fr, [x, y, z]), [x, y, z]);
    // ✏ Draw on it, click its top, a line across it at x 20 mm
    await pickSolid(); await p.waitForTimeout(300);
    await ev(() => document.querySelector("#ppSolid button[data-surf]").click()); await idle();
    const c0 = await scr(await W2(0, 0, 2)); await p.mouse.move(c0[0], c0[1]); await p.waitForTimeout(300); await p.mouse.click(c0[0], c0[1]); await idle(); await p.waitForTimeout(800);
    await ev(() => H3PushPull.tool("line"));
    const q1 = await scr(await W2(20, -45, 2)), q2 = await scr(await W2(20, 45, 2));
    await p.mouse.move(q1[0], q1[1]); await p.waitForTimeout(200); await p.mouse.click(q1[0], q1[1]); await p.waitForTimeout(300);
    await p.mouse.move(q2[0], q2[1], { steps: 8 }); await p.waitForTimeout(200); await p.mouse.click(q2[0], q2[1]); await p.waitForTimeout(300);
    await p.keyboard.press("Escape"); await p.waitForTimeout(700);
    const cur = await ev(() => { const c = window.PPSurf.current(); return { paths: c.paths.length, n: c.profiles.length }; });
    check("✏ Draw on it on the sheet: a ╱ line drawn across it", cur.paths === 1 && cur.n === 0, cur);
    await ev(() => window.PPSurf.finish()); await idle(); await idle();
    const ch = await ev(() => { const s = window.PPSolid.sess(); return s && { use: s.d.use, uses: [...document.querySelectorAll('#ppSolid select[data-k="use"] option')].map((o) => o.value).join(), ks: [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k), slider: !!document.querySelector('#ppSolid input[type=range][data-ka="angle"]'), err: window.PPSolid.state.err }; });
    check("✓ Finish (a line on sheet metal): the chooser opens at ⌐ Fold along its line - Angle (+ a slider), Bend radius, Fold, The other side moves", ch && ch.use === "fold" && /fold/.test(ch.uses) && ch.ks.includes("angle") && ch.ks.includes("radius") && ch.ks.includes("side") && ch.ks.includes("flip") && ch.slider && !ch.err, ch);
    await ev(() => { const r = document.querySelector('#ppSolid input[type=range][data-ka="angle"]'); r.value = "120"; r.dispatchEvent(new Event("input")); }); await p.waitForTimeout(500); await idle();
    const live = await ev(() => ({ a: window.PPSolid.sess().d.angle, num: document.querySelector('#ppSolid input[type=number][data-k="angle"]').value }));
    check("…the slider folds it live (120°: the number follows, the preview rebuilt)", live.a === "120" && live.num === "120", live);
    await ev(() => { const i = document.querySelector('#ppSolid input[type=number][data-k="angle"]'); i.value = "90"; i.dispatchEvent(new Event("change")); }); await idle();
    await ev(() => document.getElementById("ppSolidOk").click()); await idle(); await pickSolid(); await p.waitForTimeout(500);
    const b1 = await bbox(), BA = Math.PI / 2 * (2 + 0.44 * 2);
    check("✓ OK at 90°: the long side stands up 4 + (70 − BA/2) mm, the bend just past the line", b1 && Math.abs(b1.mx[2] - (4 + 70 - BA / 2)) < 0.05 && Math.abs(b1.mn[0] - (20 + BA / 2 - 4)) < 0.05 && Math.abs(b1.mx[0] - 50) < 0.05, { b1, want: [4 + 70 - BA / 2, 20 + BA / 2 - 4] });
    const tl = await ev(() => [...document.querySelectorAll("#ppSolid div, #ppSolid span")].map((x) => x.textContent).find((t) => /^⌐ Fold 1/.test(t)));
    check("…the timeline: ⌐ Fold 1 - 90° up (valley)", /^⌐ Fold 1 - 90° up \(valley\)/.test(tl || ""), tl);
    await p.screenshot({ path: "/tmp/pp3326.png" });
    // ✎ it: the other side moves
    const fid = await ev(() => H3PushPull.state.M.solids[0].body.features.find((f) => f.use === "fold").id);
    await ev((fid) => window.PPSolid.edit(H3PushPull.state.M.solids[0].id, fid), fid); await idle();
    await ev(() => { const c = document.querySelector('#ppSolid input[data-k="flip"]'); c.checked = true; c.dispatchEvent(new Event("change")); }); await idle();
    await ev(() => document.getElementById("ppSolidOk").click()); await idle(); await pickSolid(); await p.waitForTimeout(400);
    const b2 = await bbox();
    check("…The other side moves: the short side stands up (4 + 30 − BA/2), the long one lies flat", b2 && Math.abs(b2.mx[2] - (4 + 30 - BA / 2)) < 0.05 && Math.abs(b2.mn[0] + 50) < 0.05 && Math.abs(b2.mx[0] - (20 - BA / 2 + 4)) < 0.05, b2);
    // ✏ a circle on the flat part: on sheet metal the chooser opens at ⌧ Cut through - a hole in the sheet
    const vol0 = await ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached(so); return window.Body3D.meshInfo(m).volume; });
    await pickSolid(); await p.waitForTimeout(300); await ev(() => document.querySelector("#ppSolid button[data-surf]").click()); await idle();
    const c1 = await scr(await W2(-20, 0, 2)); await p.mouse.move(c1[0], c1[1]); await p.waitForTimeout(300); await p.mouse.click(c1[0], c1[1]); await idle(); await p.waitForTimeout(800);
    await ev(() => H3PushPull.tool("circle"));
    const k1 = await scr(await W2(-20, 0, 2)), k2 = await scr(await W2(-12, 0, 2));
    await p.mouse.move(k1[0], k1[1]); await p.waitForTimeout(200); await p.mouse.click(k1[0], k1[1]); await p.waitForTimeout(300);
    await p.mouse.move(k2[0], k2[1], { steps: 6 }); await p.waitForTimeout(200); await p.mouse.click(k2[0], k2[1]); await p.waitForTimeout(300);
    await p.keyboard.press("Escape"); await p.waitForTimeout(600);
    await ev(() => window.PPSurf.finish()); await idle(); await idle();
    const cu = await ev(() => { const s = window.PPSolid.sess(); return s && { use: s.d.use, err: window.PPSolid.state.err }; });
    await ev(() => document.getElementById("ppSolidOk").click()); await idle(); await pickSolid(); await p.waitForTimeout(400);
    const vol1 = await ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached(so); return window.Body3D.meshInfo(m).volume; });
    check("✏ a circle on the sheet: the chooser opens at ⌧ Cut through (sheet metal) - a ⌀ 16 hole through 2 mm taken out", cu && cu.use === "cut" && !cu.err && Math.abs((vol0 - vol1) - Math.PI * 64 * 2) < Math.PI * 64 * 2 * 0.06, { cu, vol0, vol1, want: Math.PI * 64 * 2 });
    await ev(() => { const s = document.getElementById("ppSheetPreset"); s.value = "cardboard"; s.dispatchEvent(new Event("change")); }); await idle(); await pickSolid(); await p.waitForTimeout(300);
    const cb = await ev(() => { const so = H3PushPull.state.M.solids[0]; return { sheet: so.body.sheet, dist: so.body.features[0].dist, err: window.PPSolid.state.err }; });
    check("▤ Material… ▸ Corrugated cardboard: 3 mm, r 1, K 0.5 - the base 3 mm (the fold rebuilt with it)", cb.sheet.t === 3 && cb.sheet.r === 1 && cb.sheet.k === 0.5 && +cb.dist === 3, cb);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
