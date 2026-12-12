#!/usr/bin/env node
/* bitGen Studio 3.312.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⚙ JOINTS AND MOTION (ppjoints.js) - two ◼ boxes
 * = components "Box" and "Lid"; the Lid picked ▸ 🗂 Outline ▸ ⚙ Joints ▸ ＋ ▸ ⟳ Revolute ▸ joined to 🧩 Box = a joint at the Lid's middle
 * round blue; ＋ on its row = 15° (the Lid turned round its middle, one undo step); ✎ 90; ↔ limits 0, 45 clamp it to 45; ▶ animates and
 * comes back; ✥ on the Box's row carries the Lid; ⚠ = no interference; 🗑 deletes the joint, the Lid stays. Screenshot /tmp/pp3312.png */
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
  const menuClick = async (re) => { await p.waitForFunction((s) => [...document.querySelectorAll(".ppmenu div")].some((x) => new RegExp(s).test(x.textContent)), re.source, { timeout: 10000 }); await ev((s) => [...document.querySelectorAll(".ppmenu div")].find((x) => new RegExp(s).test(x.textContent)).click(), re.source); await p.waitForTimeout(300); };
  const ang = () => ev(() => { const M = H3PushPull.state.M, so = M.solids[1], vs = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((k) => vs.add(k)); }); const P = [...vs].map((i) => M.v[i]); const c = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]); const far = P.reduce((b, q) => (Math.hypot(q[0] - c[0], q[1] - c[1]) > Math.hypot(b[0] - c[0], b[1] - c[1]) && q[0] > c[0] && q[1] > c[1] ? q : b), P[0]); return { c, a: Math.round(Math.atan2(far[1] - c[1], far[0] - c[0]) * 180 / Math.PI) }; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPComps && window.PPJoints && window.PPPrim && window.PPOutline && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await ev(() => window.PPPrim.make("pr_box", { w: 200, d: 200, h: 100 })); await idle();
    await ev(() => window.PPPrim.make("pr_box", { w: 200, d: 100, h: 20 })); await idle();
    const pick = (i) => ev((i) => { const s = H3PushPull.state, g = s.M.solids[i].gid; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === g).map((F) => F.id) }); window.PPOutline.paint(); }, i);
    await pick(0); await p.waitForTimeout(300); await clickIn("sec:comps", "newcomp"); await answer("Box"); await ev(() => window.PPOutline.paint());
    await pick(1); await p.waitForTimeout(300); await clickIn("sec:comps", "newcomp"); await answer("Lid"); await ev(() => window.PPOutline.paint()); await p.waitForTimeout(300);
    const sec = await row("sec:joints");
    check("🗂 Outline: a ⚙ Joints heading once there are components", sec != null && /Joints/.test(sec), sec);
    await pick(1); await p.waitForTimeout(300);
    await clickIn("sec:joints", "jnew"); await menuClick(/^⟳ Revolute/); await menuClick(/^🧩 Box/);
    const j = await ev(() => ({ joints: H3PushPull.state.M.joints, row: (window.PPOutline.paint(), [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === "joint:1") || {}).textContent }));
    check("＋ ▸ ⟳ Revolute ▸ 🧩 Box: a joint - the Lid moves, joined to the Box, round blue; its row says so", j.joints && j.joints.length === 1 && j.joints[0].kind === "revolute" && j.joints[0].b === 1 && j.joints[0].a === 2 && Math.abs(j.joints[0].axis[2] - 1) < 1e-9 && /Lid ⟷ Box/.test(j.row || ""), j);
    const a0 = await ang(), u0 = await ev(() => H3PushPull.state.undo.length);
    await clickIn("joint:1", "jup"); await p.waitForTimeout(400);
    const a1 = await ang(), u1 = await ev(() => H3PushPull.state.undo.length);
    check("＋ on its row: the Lid turned 15° round its middle (the middle stays), one undo step", Math.abs(((a1.a - a0.a + 540) % 360) - 180 - 15) <= 1 && Math.hypot(a1.c[0] - a0.c[0], a1.c[1] - a0.c[1]) < 1e-6 && u1 === u0 + 1, { a0, a1 });
    await clickIn("joint:1", "jset"); await answer("90");
    const v90 = await ev(() => H3PushPull.state.M.joints[0].value);
    await clickIn("joint:1", "jlim"); await answer("0, 45");
    const lim = await ev(() => ({ v: H3PushPull.state.M.joints[0].value, min: H3PushPull.state.M.joints[0].min, max: H3PushPull.state.M.joints[0].max }));
    check("✎ 90 = 90°; ↔ limits 0, 45 = clamped to 45°", v90 === 90 && lim.v === 45 && lim.min === 0 && lim.max === 45, { v90, lim });
    // 3.353.0: the Lid's corners themselves (rounded), not ang() - its two farthest corners are the same distance away, so after the round
    // trip float noise could pick the other one (72° vs 18° for the same lid); and the end of the 2.4 s animation waited for, not a fixed 2.6 s
    const pts = () => ev(() => { const M = H3PushPull.state.M, so = M.solids[1], vs = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((k) => vs.add(k)); }); return [...vs].map((i) => M.v[i].map((x) => Math.round(x * 1000) / 1000).join(",")).sort().join(" "); });
    const before = await ang(), p0 = await pts();
    await clickIn("joint:1", "janim"); await p.waitForTimeout(800);
    const mid = await ang(), pm = await pts();
    let p1 = await pts(); for (let n = 0; n < 60 && p1 !== p0; n++) { await p.waitForTimeout(250); p1 = await pts(); }
    const after = await ang();
    check("▶ animates (the Lid moves while it plays) and comes back to 45°", pm !== p0 && p1 === p0 && Math.abs(after.c[0] - before.c[0]) < 1e-6, { before, mid, after, back: p1 === p0 });
    const l0 = await box(1);
    await clickIn("comp:1", "cmove"); await answer("0, 300mm, 0");
    const l1 = await box(1);
    check("✥ on the Box's row carries the Lid joined to it", Math.abs(l1.min[1] - l0.min[1] - 0.3) < 1e-6, { l0, l1 });
    await clickIn("sec:joints", "jcheck"); await p.waitForTimeout(400);
    const m1 = await ev(() => document.getElementById("ppMsg").textContent);
    check("⚠ the interference check: none (they stand apart)", /no interference/.test(m1), m1);
    await p.screenshot({ path: "/tmp/pp3312.png" });
    const saved = await ev(() => JSON.parse(JSON.stringify(window.PPGeo.toJson(H3PushPull.state.M))).joints);
    check("saved with the model", Array.isArray(saved) && saved[0].kind === "revolute" && saved[0].max === 45, saved);
    await clickIn("joint:1", "jdel"); await p.waitForTimeout(300);
    const gone = await ev(() => ({ j: (H3PushPull.state.M.joints || []).length, solids: H3PushPull.state.M.solids.length }));
    check("🗑 deletes the joint - the Lid stays", gone.j === 0 && gone.solids === 2, gone);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
