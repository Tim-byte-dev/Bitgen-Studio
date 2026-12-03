#!/usr/bin/env node
/* bitGen Studio 3.165.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ◇ PICK A SOLID'S FACES, EDGES AND
 * CORNERS in the 📏 Sketcher (ext/pushpulldock/ppbrep.js) - the solid panel's ◇ Pick row; ╱ Edges: the pointer over a top edge
 * lights it, a click picks it, Shift+click a second, ◜ Fillet just those two (the volume drops by exactly two rounded edges);
 * ▢ Faces: the top face picked, ⇧ Push/Pull 100 mm (the volume grows by the face's area × 0.1); • Corners: one picked, ✥ Move;
 * ✂ a section cut = the cut-away edge cannot be picked; Esc ends picking; the timeline's double-click changes a Push/Pull.
 * Screenshot /tmp/pp3165.png */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting, null, { timeout: 180000 }); await p.waitForTimeout(300); };
  const info = () => ev(() => {
    const M = H3PushPull.state.M, so = (M.solids || [])[0]; if (!so) return null;
    let v = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    return { vol: +v.toFixed(6), feats: so.body.features.map((f) => f.type + (f.edges ? ":" + f.edges : "")), labels: so.body.features.map((f) => window.PPSolid.labelOf(f)), warn: window.PPSolid.warnsOf(so.id).map((w) => w.msg), err: window.PPSolid.state.err };
  });
  /** the page point of a world point */
  const at = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
  const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
  const pb = () => ev(() => { const B = window.PPBrep.state; return { on: B.on, kind: B.kind, n: B.picks.length, picks: B.picks.map((x) => x.kind + ":" + JSON.stringify(x.ref.p)), hover: B.hover && B.hover.kind }; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPBrep && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      localStorage.setItem("h3.pp.section.open", "0");
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[0, 0, 0], [1, 0, 0], [1, 0.5, 0], [0, 0.5, 0]]); P.commit("t", b0); P.setSel({ f: [F.id] }); s.V.view("iso"); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "300")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await ev(() => H3PushPull.state.V.extents()); await pickSolid(); await p.waitForTimeout(500);
    const i0 = await info();
    const row = await ev(() => [...document.querySelectorAll("#ppSolid button[data-pick]")].map((x) => x.textContent));
    check("a solid picked: its panel has the ◇ Pick row - ▢ Faces · ╱ Edges · • Corners", row.join("|") === "▢ Faces|╱ Edges|• Corners" && Math.abs(i0.vol - 0.15) < 1e-4, { row, i0 });

    /* • corners: one picked, ✥ Move */
    await p.click('#ppSolid button[data-pick="vertex"]'); await idle();
    const c1 = await at([1, 0, 0]); await p.mouse.move(c1[0], c1[1]); await p.waitForTimeout(300); await p.mouse.click(c1[0], c1[1]); await p.waitForTimeout(300);
    const h5 = await pb();
    check("• Corners: the front-right bottom corner picked (1000, 0, 0 mm)", h5.n === 1 && h5.kind === "vertex" && h5.picks[0] === "vertex:[1000,0,0]", h5);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "✥ Move").click()); await idle();
    await ev(() => { window.PPSolid.setField("dz", "0"); window.PPSolid.setField("dx", "100"); }); await idle();
    const sv = await ev(() => { const s = window.PPSolid.sess(); return s && { type: s.type, moves: s.d.moves }; });
    await ev(() => window.PPSolid.ok()); await idle();
    const i3 = await info();
    check("✥ Move X 100 mm on the plain box: a 'Move corners 1' feature (1 corner, +100 in X in the solid's space), built - the box grew (a wedge added)",
      sv && sv.type === "vmove" && sv.moves.length === 1 && sv.moves[0].d.join() === "100,0,0" && i3.feats[1] === "vmove" && /Move corners 1 - 1 corner/.test(i3.labels[1]) && i3.vol > 0.15 + 1e-4 && !i3.err, { sv, i3 });
    await ev(() => document.getElementById("ppUndo").click()); await idle(); await pickSolid(); await p.waitForTimeout(400);
    const i3b = await info();
    check("↶ undo: the plain box again (one feature)", i3b.feats.length === 1 && Math.abs(i3b.vol - 0.15) < 1e-4, i3b);

    /* ╱ edges: hover + click + Shift+click, ◜ Fillet just those */
    await p.click('#ppSolid button[data-pick="edge"]'); await idle();
    const e1 = await at([0.5, 0, 0.3]); await p.mouse.move(e1[0], e1[1]); await p.waitForTimeout(400);
    const h1 = await pb();
    check("╱ Edges on: the pointer over the top front edge lights it (hover = an edge)", h1.on && h1.kind === "edge" && h1.hover === "edge", h1);
    await p.mouse.click(e1[0], e1[1]); await p.waitForTimeout(300);
    const e2 = await at([0.5, 0.5, 0.3]); await p.keyboard.down("Shift"); await p.mouse.click(e2[0], e2[1]); await p.keyboard.up("Shift"); await p.waitForTimeout(400);
    const h2 = await pb(), sel2 = await ev(() => (H3PushPull.state.sel.f || []).length);
    await p.screenshot({ path: "/tmp/pp3165.png" });
    check("click = the top front edge picked; Shift+click = the top back one added (2 picks - their middles in the solid's own millimetres: 500,0,300 and 500,500,300); the Sketcher's own Select did not take the clicks (the solid still picked)",
      h2.n === 2 && h2.picks[0] === "edge:[500,0,300]" && h2.picks[1] === "edge:[500,500,300]" && sel2 > 0, { h2, sel2 });
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "◜ Fillet picked").click()); await idle();
    await ev(() => window.PPSolid.setField("radius", "50")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const i1 = await info(), want1 = 0.15 - 2 * (0.05 * 0.05 - Math.PI * 0.05 * 0.05 / 4) * 1;
    check("◜ Fillet r 50 mm on the two picked edges: a fillet with edges 'picked' ('2 picked edges'), the volume = 0.15 − 2 rounded edges (" + want1.toFixed(6) + " m³)",
      i1.feats[1] === "fillet:picked" && /2 picked edges/.test(i1.labels[1]) && Math.abs(i1.vol - want1) < want1 * 0.001 && !i1.warn.length, i1);

    /* ▢ faces: the top face, ⇧ Push/Pull 100 mm */
    await pickSolid(); await p.waitForTimeout(300);
    await p.click('#ppSolid button[data-pick="face"]'); await idle();
    const f1 = await at([0.3, 0.25, 0.3]); await p.mouse.move(f1[0], f1[1]); await p.waitForTimeout(300); await p.mouse.click(f1[0], f1[1]); await p.waitForTimeout(300);
    const h3 = await pb();
    check("▢ Faces: the top face picked (its normal up)", h3.n === 1 && h3.kind === "face" && /^face:\[[\d.]+,[\d.]+,300\]$/.test(h3.picks[0]), h3);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "⇧ Push/Pull").click()); await idle();
    await ev(() => window.PPSolid.setField("dist", "100")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const i2 = await info(), top = (0.5 - 2 * 0.05) * 1;
    check("⇧ Push/Pull 100 mm: a 'Push/Pull 1' feature, the volume grows by the flat top's area × 0.1 (" + (top * 0.1).toFixed(4) + " m³)", i2.feats[2] === "pushface" && /Push\/Pull 1/.test(i2.labels[2]) && Math.abs(i2.vol - i1.vol - top * 0.1) < top * 0.1 * 0.02, { i1: i1.vol, i2 });

    /* the timeline's double-click changes it */
    await ev(() => window.PPTimeline.paint());
    await ev(() => { const it = document.querySelectorAll("#ppTimeline .tli")[2]; it.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); }); await idle();
    const s1 = await ev(() => { const s = window.PPSolid.sess(); return s && { mode: s.mode, type: s.type, dist: s.d.dist, field: !!document.querySelector('#ppSolid input[data-k="dist"]') }; });
    check("double-click the ⇧ on the timeline: ✎ Change Push/Pull with its Distance (100)", s1 && s1.mode === "edit" && s1.type === "pushface" && s1.dist === "100" && s1.field, s1);
    await ev(() => window.PPSolid.cancel()); await idle();

    /* ✂ a section cut: what is cut away cannot be picked */
    await pickSolid(); await p.waitForTimeout(300);
    await p.click('#ppSolid button[data-pick="edge"]'); await idle();
    await ev(() => window.PPSection.set({ mode: "one", axis: "z", hi: 0.2, lo: null })); await p.waitForTimeout(400);
    const e3 = await at([0.5, 0, 0.3]); await p.mouse.move(e3[0] + 2, e3[1]); await p.waitForTimeout(400);
    const hv = await ev((pt) => { const h = window.PPBrep.under({ clientX: pt[0], clientY: pt[1] }); return h && { kind: h.kind, p: h.ref.p }; }, e3);
    check("✂ cut at 0.2 m: the (cut away) top edge cannot be picked - nothing above 0.2 m comes back", !hv || hv.p[2] <= 0.2 + 1e-6, hv);
    await ev(() => window.PPSection.reset()); await p.waitForTimeout(300);

    /* Esc ends picking */
    await pickSolid(); await p.waitForTimeout(600); await p.waitForSelector('#ppSolid button[data-pick="face"]', { timeout: 10000 }).catch(async () => console.log("panel: " + JSON.stringify(await ev(() => ({ disp: document.getElementById("ppSolid").style.display, sel: H3PushPull.state.sel.f.length, sess: !!window.PPSolid.sess(), txt: document.getElementById("ppSolid").textContent.slice(0, 200) })))));
    await p.click('#ppSolid button[data-pick="face"]'); await idle();
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    const h6 = await pb();
    check("Esc: picking ends (no picks, no highlight)", !h6.on && h6.n === 0 && await ev(() => !H3PushPull.state.V.scene.getObjectByName("pp-brep")), h6);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
