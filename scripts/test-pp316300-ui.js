#!/usr/bin/env node
/* bitGen Studio 3.163.0 against the RUNNING app (+ a real browser, OpenCascade in the page): THE TIMELINE along the bottom of
 * the 📏 Sketcher's view (ext/pushpulldock/pptimeline.js) - a solid's features in order with the rollback marker; the marker
 * dragged back (the solid as it was, later features greyed), a feature added AT the marker, ⏭ to the end; a feature dragged
 * to a new place (and refused as the first); double-click = ✎ change (rolled forward while open); right-click: suppress,
 * rename, delete; an impossible fillet says why in words (not "[object WebAssembly.Exception]") with ✓ OK off; the roll kept
 * through save / open and undo. Volumes from the model's own triangles. Screenshots /tmp/pp3163a.png, /tmp/pp3163b.png */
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
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(250); };
  const face = (pts) => ev((pts) => { const P = window.H3PushPull, st = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(st.M, pts); P.commit("test face", b0); P.setSel({ f: [F.id] }); return F.id; }, pts);
  const info = () => ev(() => {
    const st = window.H3PushPull.state, M = st.M, so = (M.solids || [])[0]; if (!so) return null;
    let v = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    const bar = document.getElementById("ppTimeline"), items = bar ? [...bar.querySelectorAll(".tli")] : [];
    return { vol: +v.toFixed(6), feats: so.body.features.map((f) => f.type + (f.off ? "(off)" : "")), names: so.body.features.map((f) => f.name), roll: so.body.roll == null ? null : so.body.roll, undo: st.undo.length,
      bar: !!bar && bar.style.display !== "none", items: items.map((x) => x.textContent + (x.classList.contains("past") ? "~" : "") + (x.classList.contains("err") ? "!" : "") + (x.classList.contains("off") ? "-" : "")),
      markAt: bar ? [...bar.querySelector(".tls").children].findIndex((x) => x.classList.contains("tlm")) : -1, text: bar ? bar.querySelector(".tlx").textContent : "" };
  });
  /** the page point of a strip item (i) or of the gap before item g (a drop point) */
  const itemAt = (i) => ev((i) => { const r = document.querySelectorAll("#ppTimeline .tli")[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, i);
  const gapPt = (g) => ev((g) => { const L = [...document.querySelectorAll("#ppTimeline .tli")].map((x) => x.getBoundingClientRect()); const y = L[0].top + L[0].height / 2; return g < L.length ? [L[g].left - 2, y] : [L[L.length - 1].right + 6, y]; }, g);
  const markPt = () => ev(() => { const r = document.querySelector("#ppTimeline .tlm").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  const drag = async (A, C) => { await p.mouse.move(A[0], A[1]); await p.mouse.down(); for (let k = 1; k <= 8; k++) { await p.mouse.move(A[0] + ((C[0] - A[0]) * k) / 8, A[1] + ((C[1] - A[1]) * k) / 8); await p.waitForTimeout(25); } await p.mouse.up(); await idle(); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPTimeline && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(700);
    const i0 = await info();
    check("no solid: no timeline", i0 === null && await ev(() => { const b = document.getElementById("ppTimeline"); return !b || b.style.display === "none"; }));

    /* a box 1 × 0.5 × 0.3 m, its vertical edges rounded r 20 mm, hollowed 10 mm open at the top */
    await face([[0, 0, 0], [1, 0, 0], [1, 0.5, 0], [0, 0.5, 0]]);
    await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "300")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await ev(() => window.PPSolid.run("sx_fillet")); await idle(); await ev(() => { window.PPSolid.setField("radius", "20"); window.PPSolid.setField("edges", "vertical"); }); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await ev(() => window.PPSolid.run("sx_shell")); await idle(); await ev(() => window.PPSolid.setField("thick", "10")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const i1 = await info();
    await p.screenshot({ path: "/tmp/pp3163a.png" });
    check("a solid made: the timeline shows along the bottom - ⬆ ◜ ▢ in order, the marker after the last, '3 features'",
      i1.bar && i1.items.join() === "⬆,◜,▢" && i1.markAt === 3 && i1.roll === null && /3 features/.test(i1.text) && i1.vol > 0.008 && i1.vol < 0.03, i1);

    /* the marker dragged back after the extrude: the box as it was (1 × 0.5 × 0.3 = 0.15 m³), the fillet and shell greyed */
    const u1 = i1.undo;
    await drag(await markPt(), await gapPt(1));
    const i2 = await info();
    check("the marker dragged to just after ⬆: roll 1 - the plain box again (0.15 m³), ◜ ▢ greyed (not built), '⏸ 1 of 3 built', one undo step",
      i2.roll === 1 && Math.abs(i2.vol - 0.15) < 1e-4 && i2.items.join() === "⬆,◜~,▢~" && i2.markAt === 1 && /1 of 3 built/.test(i2.text) && i2.undo === u1 + 1, i2);

    /* ▶ one on: the fillet built too */
    await ev(() => [...document.querySelectorAll("#ppTimeline .tlb")].find((x) => x.textContent === "▶").click()); await idle();
    const i3 = await info(), filleted = 0.15 - 4 * (0.02 * 0.02 - Math.PI * 0.02 * 0.02 / 4) * 0.3;
    check("▶ one feature on: roll 2 - the rounded box (" + filleted.toFixed(6) + " m³), only ▢ greyed", i3.roll === 2 && Math.abs(i3.vol - filleted) < filleted * 0.002 && i3.items.join() === "⬆,◜,▢~", i3);

    /* a feature added at the marker: a chamfer of the top edges goes in BEFORE the shell; the marker moves on past it */
    await ev(() => { window.PPTimeline.paint(); const st = H3PushPull.state, so = st.M.solids[0]; H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); window.PPSolid.run("sx_chamfer"); }); await idle();
    await ev(() => { window.PPSolid.setField("dist", "10"); window.PPSolid.setField("edges", "top"); }); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const i4 = await info();
    check("◺ Chamfer while rolled back: it goes in AT the marker (extrude, fillet, chamfer, shell) and the marker moves past it (roll 3); the shell still after it, greyed; less than the rounded box",
      i4.feats.join() === "extrude,fillet,chamfer,shell" && i4.roll === 3 && i4.items.join() === "⬆,◜,◺,▢~" && i4.vol < i3.vol && i4.vol > i3.vol - 0.002, i4);

    /* ⏭ to the end: all four built */
    await ev(() => [...document.querySelectorAll("#ppTimeline .tlb")].find((x) => x.textContent === "⏭").click()); await idle();
    const i5 = await info();
    check("⏭ to the end (roll gone): the shell cannot hollow a box whose open top is chamfered - ▢ shows RED (said in words on hover), the rest built (the chamfered box), '⚠ 1 can't be built'",
      i5.roll === null && i5.items.join() === "⬆,◜,◺,▢!" && Math.abs(i5.vol - i4.vol) < 1e-6 && /1 can't be built/.test(i5.text)
      && await ev(() => /wall is too thick/.test(document.querySelectorAll("#ppTimeline .tli")[3].title)), i5);

    /* drag the chamfer to the very start: refused (the first must make the body), nothing changed */
    const u5 = i5.undo;
    await drag(await itemAt(2), await gapPt(0));
    const i6 = await info();
    check("◺ dragged before ⬆: refused in words ('the first feature must make the body'), nothing changed, no undo step", i6.feats.join() === i5.feats.join() && i6.undo === u5 && /first feature must make the body/.test(i6.text), i6);

    /* drag the shell before the chamfer: the order changes, rebuilt, one undo step */
    await drag(await itemAt(3), await gapPt(2));
    const i7 = await info();
    check("▢ dragged between ◜ and ◺: the order is now extrude, fillet, shell, chamfer - the shell builds there (hollow: " + i7.vol + " m³) and now the 10 mm chamfer on the 10 mm walls is the red one; one undo step",
      i7.feats.join() === "extrude,fillet,shell,chamfer" && i7.undo === u5 + 1 && i7.vol > 0.008 && i7.vol < 0.03 && i7.items.join() === "⬆,◜,▢,◺!", i7);
    await ev(() => document.getElementById("ppUndo").click()); await idle();
    const i7b = await info();
    check("↶ puts the order back (extrude, fillet, chamfer, shell) and the same volume", i7b.feats.join() === "extrude,fillet,chamfer,shell" && Math.abs(i7b.vol - i5.vol) < 1e-6, i7b);

    /* double-click a feature past the marker: its panel opens, the preview rolled forward to it; ✕ Cancel leaves the marker */
    await ev(() => window.PPTimeline.setRoll(window.H3PushPull.state.M.solids[0], 2)); await idle();
    await p.mouse.dblclick(...(await itemAt(2))); await idle();
    const e1 = await ev(() => { const s = window.PPSolid.sess(); return s && { mode: s.mode, type: s.type, rolled: !!s.rolled, cur: !!document.querySelector("#ppTimeline .tli.cur") }; }), i8 = await info();
    check("double-click ◺ (past the marker): ✎ Change Chamfer opens, the preview built rolled forward (the chamfer shown: less than the rounded box), the item outlined",
      e1 && e1.mode === "edit" && e1.type === "chamfer" && e1.rolled && e1.cur && i8.vol < i3.vol, { e1, i8 });
    await ev(() => window.PPSolid.cancel()); await idle();
    const i9 = await info();
    check("✕ Cancel: the marker where it was (roll 2), the rounded box again", i9.roll === 2 && Math.abs(i9.vol - i3.vol) < 1e-6, i9);
    await ev(() => window.PPTimeline.setRoll(window.H3PushPull.state.M.solids[0], null)); await idle();

    /* right-click: suppress, rename, delete */
    await p.mouse.click(...(await itemAt(1)), { button: "right" }); await p.waitForTimeout(200);
    const menu = await ev(() => { const m = document.getElementById("ppTlMenu"); return m ? [...m.querySelectorAll("button")].map((x) => x.textContent) : null; });
    await ev(() => [...document.querySelectorAll("#ppTlMenu button")].find((x) => /Suppress/.test(x.textContent)).click()); await idle();
    const i10 = await info();
    check("right-click ◜: a menu (✎ Change… · 👁 Suppress · ⏸ Roll to here · ✕ Delete + a name box); 👁 Suppress = the fillet left out (struck through), the solid rebuilt without it",
      menu && menu.join("|") === "✎ Change…|👁 Suppress|⏸ Roll to here|✕ Delete" && i10.feats[1] === "fillet(off)" && /^◜-/.test(i10.items[1]) && Math.abs(i10.vol - i5.vol) > 1e-6, { menu, i10 });
    await p.mouse.click(...(await itemAt(2)), { button: "right" }); await p.waitForTimeout(200);
    await p.fill("#ppTlMenu input", "Top bevel"); await p.press("#ppTlMenu input", "Enter"); await idle();
    await p.mouse.click(...(await itemAt(3)), { button: "right" }); await p.waitForTimeout(200);
    await ev(() => [...document.querySelectorAll("#ppTlMenu button")].find((x) => /Delete/.test(x.textContent)).click()); await idle();
    const i11 = await info();
    check("✎ the chamfer renamed 'Top bevel' (Enter); ✕ Delete the shell - three features left, solid again", i11.names[2] === "Top bevel" && i11.feats.join() === "extrude,fillet(off),chamfer" && i11.vol > 0.14, i11);

    /* an impossible fillet: said in words, ✓ OK off */
    await ev(() => { const st = H3PushPull.state, so = st.M.solids[0]; H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); window.PPSolid.run("sx_fillet"); }); await idle();
    await ev(() => window.PPSolid.setField("radius", "400")); await idle();
    const e2 = await ev(() => ({ err: window.PPSolid.state.err, ok: document.getElementById("ppSolidOk").disabled, shown: (document.querySelector("#ppSolid .se") || {}).textContent || "" }));
    await p.screenshot({ path: "/tmp/pp3163b.png" });
    check("◜ Fillet r 400 mm on a 0.5 m wide box: 'the radius is too big for these edges…' in words (not [object WebAssembly.Exception]) and ✓ OK off", /radius is too big/.test(e2.err) && !/object/.test(e2.shown) && e2.ok === true, e2);
    await ev(() => window.PPSolid.cancel()); await idle();

    /* the roll kept through save + open */
    await ev(() => window.PPTimeline.setRoll(window.H3PushPull.state.M.solids[0], 1)); await idle();
    await ev(async () => { await window.H3PushPull.save(true); const n = window.H3PushPull.nameNow(); await window.H3PushPull.newModel(); await window.H3PushPull.open(n); }); await p.waitForTimeout(1500); await idle();
    const i12 = await info();
    check("saved rolled back and opened again: roll 1 kept, the timeline shows ⬆ then the others greyed", i12 && i12.roll === 1 && /^⬆,◜~-,◺~!?$/.test(i12.items.join()), i12);

    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
