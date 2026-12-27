#!/usr/bin/env node
/* bitGen Studio 3.311.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 🧩 THE OPEN ITEMS OF COMPONENTS (ppcomps.js) - a
 * ◼ box = "Car"; a second box picked ▸ the Car row's ＋ = "Wheel" INSIDE the Car (nested rows in the 🗂 Outline); the Car's row click + the
 * ✥ Move tool (click a point, click where it goes) moves both in the view; ⧉ on the Wheel = a 🔗 linked copy built beside it; a ◜ fillet
 * on the original wheel = the copy follows (its step and its smaller volume, the same undo step); ↶ takes both back.
 * Screenshot /tmp/pp3311.png */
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
  const box = (i) => ev((i) => { const M = H3PushPull.state.M, so = M.solids[i], vs = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((k) => vs.add(k)); }); const b = window.PPGeo.bbox(M, [...vs]); return { min: b.min.map((x) => +x.toFixed(4)), max: b.max.map((x) => +x.toFixed(4)) }; }, i);
  const row = (key) => ev((key) => { const r = [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === key); return r ? r.textContent : null; }, key);
  const clickIn = (key, act) => ev(([key, act]) => { const r = [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === key); const t = act ? r.querySelector(`[data-act="${act}"]`) : r.querySelector(".olab"); t.click(); }, [key, act]);
  const vol = (sid) => ev((sid) => { const M = H3PushPull.state.M, so = M.solids.find((s) => s.id === sid); let v = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((k) => M.v[k]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }); return Math.abs(v); }, sid);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPComps && window.PPComps.linkComp && window.PPPrim && window.PPOutline && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); localStorage.setItem("pp.outline", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", { w: 100, d: 100, h: 100 })); await idle();
    await ev(() => window.PPPrim.make("pr_box", { w: 100, d: 100, h: 50 })); await idle();
    const ids = await ev(() => H3PushPull.state.M.solids.map((s) => s.id));
    const pick = (i) => ev((i) => { const s = H3PushPull.state, g = s.M.solids[i].gid; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === g).map((F) => F.id) }); window.PPOutline.paint(); }, i);
    await pick(0); await p.waitForTimeout(300); await clickIn("sec:comps", "newcomp"); await answer("Car"); await ev(() => window.PPOutline.paint());
    await pick(1); await p.waitForTimeout(300); await clickIn("comp:1", "csub"); await answer("Wheel"); await ev(() => window.PPOutline.paint()); await p.waitForTimeout(300);
    const t1 = await ev(() => ({ comps: H3PushPull.state.M.comps, rows: [...document.querySelectorAll("#ppOutline .orow")].map((r) => [r.dataset.key, parseInt(r.style.paddingLeft)]).filter((x) => /^comp:|^cb:/.test(x[0])) }));
    const pad = (k) => (t1.rows.find((x) => x[0] === k) || [0, -1])[1];
    check("＋ on the Car's row with the 2nd box picked = 'Wheel' INSIDE the Car; the Outline shows it one level in", t1.comps.length === 2 && t1.comps[1].name === "Wheel" && t1.comps[1].parent === 1 && pad("comp:2") > pad("comp:1"), t1);
    // the Car's row picks both; ✥ Move moves them in the view (3.559.0: by dragging what is picked, as it has worked since 3.199.0 - this test still clicked twice beside it)
    await clickIn("comp:1"); await p.waitForTimeout(300);
    const n0 = await ev(() => H3PushPull.state.sel.f.length), a0 = await box(0), b0 = await box(1);
    await ev(() => { const V = H3PushPull.state.V; V.view("top"); V.extents(); H3PushPull.state.T.use("move"); }); await p.waitForTimeout(500);
    const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
    const cx = (a0.min[0] + a0.max[0]) / 2, cy = (a0.min[1] + a0.max[1]) / 2, s1 = await scr([cx, cy, a0.max[2]]), s2 = await scr([cx, cy + 0.5, a0.max[2]]);
    await p.mouse.move(s1[0], s1[1]); await p.mouse.down(); await p.mouse.move(s2[0], s2[1], { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
    const a1 = await box(0), b1 = await box(1), dy = [a1.min[1] - a0.min[1], b1.min[1] - b0.min[1]];
    check("the Car's row picks the Car AND the Wheel inside it; ✥ Move in the view moves both the same way", n0 >= 12 && Math.abs(dy[0]) > 0.1 && Math.abs(dy[0] - dy[1]) < 1e-6, { n0, dy });
    await ev(() => H3PushPull.state.T.use("select"));
    // ⧉ a linked copy of the Wheel
    await clickIn("comp:2", "clink"); await p.waitForFunction(() => H3PushPull.state.M.solids.length === 3 && !window.PPSolid.busy(), null, { timeout: 120000 }); await p.waitForTimeout(800);
    const t2 = await ev(() => { const M = H3PushPull.state.M, c = M.solids[2]; return { link: c.link, faces: M.f.filter((F) => F.grp === c.gid).length, comp: M.comps.find((x) => x.solids.includes(c.id)) }; });
    const pads = await ev(() => { window.PPOutline.paint(); return [...document.querySelectorAll("#ppOutline .orow")].filter((r) => /^comp:/.test(r.dataset.key)).map((r) => [r.dataset.key, parseInt(r.style.paddingLeft)]); });
    check("…after a move and the copy, the Wheel and its copy are still shown INSIDE the Car (kept through the history)", pads.length === 3 && pads[1][1] > pads[0][1] && pads[2][1] > pads[0][1], pads);
    check("⧉ on the Wheel: a 🔗 linked copy (its solid built beside it, linked to the wheel), a component in the Car", t2.link === ids[1] && t2.faces >= 12 && t2.comp && t2.comp.link === 2 && t2.comp.parent === 1, t2);
    const cid = await ev(() => H3PushPull.state.M.solids[2].id), v0 = await vol(cid), u0 = await ev(() => H3PushPull.state.undo.length);
    await ev((sid) => window.PPSolid.addFeat(sid, { type: "fillet", radius: "10", edges: "vertical" }), ids[1]); await idle();
    await p.waitForFunction((cid) => { const s = H3PushPull.state.M.solids.find((x) => x.id === cid); return s.body.features.some((f) => f.type === "fillet"); }, cid, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(1500);
    const v1 = await vol(cid), t3 = await ev(() => ({ undo: H3PushPull.state.undo.length, msg: document.getElementById("ppMsg").textContent }));
    check("a ◜ fillet on the ORIGINAL wheel: the linked copy takes the step and is built again (smaller), in the same undo step", v1 < v0 - 1e-7 && t3.undo === u0 + 1 && /linked copy follows/.test(t3.msg), { v0, v1, t3, u0 });
    await p.screenshot({ path: "/tmp/pp3311.png" });
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(900);
    const t4 = await ev((cid) => H3PushPull.state.M.solids.filter((s) => s.body.features.some((f) => f.type === "fillet")).length, cid);
    check("↶ takes the fillet off both", t4 === 0, t4);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
