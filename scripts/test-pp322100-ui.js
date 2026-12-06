#!/usr/bin/env node
/* bitGen Studio 3.221.0 against the RUNNING app: ▣ COVER + SLOT (Tim, 7 Dec: "if i draw another solid and put it over an existing
 * solid, can we have a tool that cuts the existing solid to where the 2 solids intersect so i can create a cap or cover and slot,
 * like a battery cover in a keyboard"; claude/PROPOSAL-COVER.md). A 100 × 60 × 20 mm box + a 40 × 30 mm box over its top 5 mm: pick
 * the cutter, ▣ Cover + slot = the form (Cut from: the box under it first, Gap 0.2 mm), ✓ = ONE step: "Box 1 cover" = 6000 mm³
 * (the box's piece inside the cutter), the box = 120 000 − 6385 mm³ (the slot 0.2 mm bigger all round), the cutter gone; ↶ = all
 * back; Gap 0 = 114 000 (an exact split). Screenshot /tmp/pp3221.png. (Built from test-pp322000-ui.js.) */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting && !window.PPSurf.state.busy, null, { timeout: 180000 }); await p.waitForTimeout(500); };
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
  const U = () => ev(() => H3PushPull.state.undo.length);
  const rclick = async (w) => { const a = await scr(w); await p.mouse.move(a[0] - 8, a[1]); await p.mouse.move(a[0], a[1], { steps: 3 }); await p.waitForTimeout(150); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400); };
  const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
  const item = (re) => ev((s) => { const m = document.getElementById("ppFaceMenu"), x = m && [...m.querySelectorAll("button")].find((b) => new RegExp(s).test(b.textContent)); if (x) x.click(); return !!x; }, re);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPCurves && window.PPPrim && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);

    const mk = (spec) => ev(async (sp) => { const s = window.PPPrim.specOf("box", sp.p, sp.at); return window.PPSolid.create(s); }, spec);
    const info = () => ev(() => { const st = H3PushPull.state; return (st.M.solids || []).map((so) => { let v = 0; st.M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => st.M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }); return { name: so.name, mm3: Math.round(v * 1e9), feats: so.body.features.map((f) => f.type + (f.mode ? ":" + f.mode : "") + (f.grow ? "+" + f.grow : "")) }; }); });
    const pickSolid = (i) => ev((i) => { const st = H3PushPull.state, so = st.M.solids[i]; H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); window.PPSolid.paint(); }, i);
    const setup = async () => { await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900); await mk({ p: { w: 100, d: 60, h: 20 }, at: [0, 0, 0] }); await idle(); await mk({ p: { w: 40, d: 30, h: 20 }, at: [-0.02, 0, 0.015] }); await idle(); };
    await setup();
    const i0 = await info();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await pickSolid(1); await p.waitForTimeout(400);
    const hasBtn = await ev(() => !!document.querySelector('#ppSolid button[data-act="cover"]'));
    await ev(() => document.querySelector('#ppSolid button[data-act="cover"]').click()); await p.waitForTimeout(300);
    const form = await ev(() => { const s = document.querySelector('#ppSolid select[data-k="coverof"]'), g = document.querySelector('#ppSolid input[data-k="covergap"]'); return s && g ? { opts: [...s.options].map((o) => o.textContent), sel: s.options[s.selectedIndex].textContent, gap: g.value } : null; });
    check("two boxes (the cutter over the body's top): the cutter's panel has ▣ Cover + slot - its form: Cut from = the box under it, Gap 0.2 mm", i0.length === 2 && hasBtn && form && form.sel === i0[0].name && form.gap === "0.2 mm", { i0, hasBtn, form });
    const u0 = await U();
    await ev(() => document.querySelector('#ppSolid button[data-act="covermake"]').click());
    await p.waitForTimeout(1200); await idle();
    const i1 = await info(), u1 = await U(), tl = await ev(() => (document.getElementById("ppSolid") || {}).textContent || "");
    await p.screenshot({ path: "/tmp/pp3221.png" });
    const body1 = i1.find((x) => x.name === i0[0].name), cov = i1.find((x) => / cover$/.test(x.name));
    check("✓ = ONE step: a cover solid = 6000 mm³ (the body's piece inside the cutter: 40 × 30 × 5 mm) - its body + a combine Intersect", u1 === u0 + 1 && cov && Math.abs(cov.mm3 - 6000) < 30 && cov.feats.join() === "extrude:new,combine:intersect", { i1, u0, u1 });
    check("… the body has the slot 0.2 mm bigger all round: 120 000 − 6385 mm³ (a combine Cut grown 0.2), and the cutter is used up; listed '▣ Slot for Box 1 cover (gap 0.2 mm)'", body1 && Math.abs(body1.mm3 - (120000 - 6385)) < 40 && body1.feats.join() === "extrude:new,combine:cut+0.2" && i1.length === 2 && /▣ Slot for Box 1 cover \(gap 0\.2 mm\)/.test(tl), { body1, tl: tl.slice(0, 200) });
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(600); await idle();
    const i2 = await info();
    check("↶ = the two boxes as they were", i2.length === 2 && i2.every((x) => x.feats.join() === "extrude:new") && Math.abs(i2[0].mm3 - 120000) < 30, i2);
    await setup(); await pickSolid(1); await p.waitForTimeout(300);
    await ev(() => { document.querySelector('#ppSolid button[data-act="cover"]').click(); });
    await p.waitForTimeout(300);
    await ev(() => { const g = document.querySelector('#ppSolid input[data-k="covergap"]'); g.value = "0"; g.dispatchEvent(new Event("change")); document.querySelector('#ppSolid button[data-act="covermake"]').click(); });
    await p.waitForTimeout(1200); await idle();
    const i3 = await info(), b3 = i3.find((x) => x.name === i0[0].name), c3 = i3.find((x) => / cover$/.test(x.name));
    check("Gap 0 = an exact split: the body 114 000 mm³ + the cover 6000 mm³ (= the box's 120 000)", b3 && c3 && Math.abs(b3.mm3 - 114000) < 30 && Math.abs(c3.mm3 - 6000) < 30, i3);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run (" + (e.message || e).slice(0, 300) + ")", false); }
  finally { try { await ev(() => { if (window.H3PushPull && H3PushPull.state.max && document.getElementById("ppMaxBtn")) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
