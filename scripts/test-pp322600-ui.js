#!/usr/bin/env node
/* bitGen Studio 3.226.0 against the RUNNING app: 🧵 L3 THE SPINE (claude/PROPOSAL-SPINE-L3.md). A 20 × 20 box pushed up 30 twice
 * (a 100 mm bar, 4 nodes): 👁 Spine in the 🧊 panel draws it; the middle node dragged = ONE 🧵 step that BENDS there (the volume and the
 * ends kept), Shift-drag = CARRY (the end goes too), ↶, Esc while dragging; a 🔗 welded side boss = a branch with a shared node;
 * right-click it = its menu (Both follow / Only this branch moves); both follow = a spine step (the boss goes with its junction);
 * OFF = the boss's own 🔗 slide. Screenshots /tmp/pp3226-spine.png, -bent.png, -branch.png. (Built from test-pp322200-ui.js.) */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPWeld && window.PPPrim && window.PPSpine && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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

    const info = () => ev(() => {
      const st = H3PushPull.state, so = (st.M.solids || [])[0]; if (!so) return null;
      let v = 0; const bb = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      st.M.f.forEach((F) => { if (F.grp !== so.gid) return; const P = F.loops[0].map((i) => st.M.v[i]), [a, b2, c] = P; v += (a[0] * (b2[1] * c[2] - b2[2] * c[1]) - a[1] * (b2[0] * c[2] - b2[2] * c[0]) + a[2] * (b2[0] * c[1] - b2[1] * c[0])) / 6;
        P.forEach((q) => { for (let k = 0; k < 3; k++) { bb[0][k] = Math.min(bb[0][k], q[k] * 1000); bb[1][k] = Math.max(bb[1][k], q[k] * 1000); } }); });
      const last = so.body.features[so.body.features.length - 1];
      return { mm3: Math.round(v * 1e9), feats: so.body.features.map((x) => x.type), bb: bb.map((a) => a.map((x) => Math.round(x * 100) / 100)), last: last && { type: last.type, node: last.node, d: last.d, carry: last.carry, follow: last.follow, slide: last.slide }, lab: last ? window.PPSolid.labelOf(last) : "", off: so.spineOff || [] };
    });
    const pickSolid = () => ev(() => { const st = H3PushPull.state, so = st.M.solids[0]; H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); window.PPSolid.paint(); });
    const nodeW = (key) => ev((key) => { const st = H3PushPull.state, so = st.M.solids[0], sp = window.PPSpine.spineOf(so.body, so.sk); return sp.nodes[key] ? window.PPSolid.toWorld(so.fr, sp.nodes[key].p) : null; }, key);
    async function dragNode(key, dx, dy, shift) {
      const a = await scr(await nodeW(key)); if (shift) await p.keyboard.down("Shift");
      await p.mouse.move(a[0], a[1]); await p.mouse.down(); for (let k = 1; k <= 8; k++) await p.mouse.move(a[0] + dx * k / 8, a[1] + dy * k / 8);
      const mid = await ev(() => ({ drag: !!window.PPSpine.state.drag, d: window.PPSpine.state.drag && window.PPSpine.state.drag.d }));
      await p.mouse.up(); if (shift) await p.keyboard.up("Shift"); await idle(); return mid;
    }
    // a 20 × 20 × 40 mm ⬚ box (its spine along its height), its top pushed up 30 twice = a 100 mm bar with 4 nodes
    await ev(() => window.PPSolid.create(window.PPPrim.specOf("box", { w: 20, d: 20, h: 40 }, [0, 0, 0]))); await idle();
    await ev(() => window.PPSolid.pushFace(H3PushPull.state.M.solids[0].id, { p: [0, 0, 40], n: [0, 0, 1] }, 30)); await idle();
    await ev(() => window.PPSolid.pushFace(H3PushPull.state.M.solids[0].id, { p: [0, 0, 70], n: [0, 0, 1] }, 30)); await idle();
    const i0 = await info();
    check("a 20 × 20 box pushed up 30 twice = a 100 mm bar: 40 000 mm³", i0 && i0.feats.join() === "extrude,pushface,pushface" && Math.abs(i0.mm3 - 40000) < 40 && i0.bb[1][2] === 100, i0);
    await pickSolid(); await p.waitForTimeout(400);
    const pn0 = await ev(() => { const b = document.querySelector('#ppSolid button[data-act="spine"]'); return { btn: !!b, on: b && b.classList.contains("on") }; });
    check("the 🧊 panel has 👁 Spine (off)", pn0.btn && !pn0.on, pn0);
    await ev(() => document.querySelector('#ppSolid button[data-act="spine"]').click()); await p.waitForTimeout(500);
    const pn1 = await ev(() => { const r = document.querySelector('#ppSolid [data-k="spine"]'), V = H3PushPull.state.V, g = V.scene.children.find((c) => c.name === "pp-spine"); return { t: r && r.textContent, on: r && r.querySelector("button").classList.contains("on"), kids: g ? g.children.length : -1, msg: (document.getElementById("ppMsg") || {}).textContent || "" }; });
    check("👁 Spine on: the row says 4 nodes, the overlay (pp-spine: the path + the dots) is drawn", pn1.on && /4 nodes/.test(pn1.t) && pn1.kids >= 2, pn1);
    await ev(() => { const V = H3PushPull.state.V; V.view("front"); V.extents(); H3PushPull.tool("select"); }); await p.waitForTimeout(700);
    await p.screenshot({ path: "/tmp/pp3226-spine.png" });
    // drag the middle node (z 40) sideways: BEND - the same volume, the ends kept, ONE step
    const u0 = await U();
    const m1 = await dragNode("f0:1".replace("f0", await ev(() => H3PushPull.state.M.solids[0].body.features[0].id)), 60, 0);
    const i1 = await info();
    check("a press on the middle node starts the drag (live: the node follows)", m1.drag && Math.hypot(...m1.d) > 1, m1);
    check("let go = ONE 🧵 Spine step: bent there (not carried), the volume kept (40 000), the ends kept (z 0 .. 100), wider now",
      i1.feats.join() === "extrude,pushface,pushface,spine" && i1.last.carry === false && Math.abs(i1.mm3 - 40000) < 80 && i1.bb[0][2] === 0 && i1.bb[1][2] === 100 && (i1.bb[1][0] - i1.bb[0][0] > 21 || i1.bb[1][1] - i1.bb[0][1] > 21) && (await U()) === u0 + 1, i1);
    check("its label / timeline: '🧵 Spine 1 - a node bent … mm'", /^🧵 Spine 1 - a node bent [\d.]+ mm$/.test(i1.lab) && (await ev(() => [...document.querySelectorAll("#ppTimeline .tli")].map((x) => x.textContent).pop())) === "🧵", i1.lab);
    await p.screenshot({ path: "/tmp/pp3226-bent.png" });
    // Shift-drag the third node (z 70) up: CARRY - the end goes with it
    const k70 = await ev(() => H3PushPull.state.M.solids[0].body.features[1].id + ":1");
    await dragNode(k70, 0, -40, true);
    const i2 = await info();
    check("Shift-drag = CARRY: a second step, carried, the far end moved with it (z max past 100)", i2.feats.length === 5 && i2.last.carry === true && i2.bb[1][2] > 100.5, i2);
    await ev(() => H3PushPull.undo()); await idle(); await ev(() => H3PushPull.undo()); await idle();
    const i3 = await info();
    check("↶ ↶ = the bar again (3 steps, 40 000, z 0..100)", i3.feats.join() === "extrude,pushface,pushface" && Math.abs(i3.mm3 - 40000) < 40 && i3.bb[1][2] === 100, i3);
    // Esc while dragging = nothing
    { const k = await ev(() => H3PushPull.state.M.solids[0].body.features[0].id + ":1"), a = await scr(await nodeW(k));
      await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(a[0] + 20, a[1]); await p.mouse.move(a[0] + 40, a[1]); await p.keyboard.press("Escape"); await p.mouse.up(); await idle();
      const i4 = await info(); check("Esc while dragging a node = nothing changed", i4.feats.length === 3 && !(await ev(() => window.PPSpine.state.drag)), i4); }
    // a 🔗 welded 10 × 10 boss on the bar's right side (x 10, z 50..60), 15 out = a branch with a SHARED node on the axis (0, 0, 55)
    await ev(() => {
      const S = window.PPSolid, so = H3PushPull.state.M.solids[0], sq = (w) => ({ outer: S.loopSegs([[0, 0], [w, 0], [w, w], [0, w]]), holes: [], area: w * w });
      return S.addFeat(so.id, { type: "combine", name: "Side boss", mode: "join", tool: { params: [], features: [{ id: "x1", type: "extrude", name: "E", sketch: "t1", profiles: "all", dist: "15", dir: "one", dist2: "1", z: "0", mode: "new" }], snap: { t1: { shapeProfiles: [sq(10)] } } }, steps: [["r", "y", 90], ["t", [10, -5, 60]]], weld: { face: "right face" } });
    }); await idle();
    const i5 = await info(), bk = await ev(() => { const so = H3PushPull.state.M.solids[0]; return so.body.features[3].id; });
    const sp5 = await ev(() => { const so = H3PushPull.state.M.solids[0], sp = window.PPSpine.spineOf(so.body, so.sk); return { paths: sp.paths.length, row: document.querySelector('#ppSolid [data-k="spine"]').textContent }; });
    check("+ a 🔗 welded side boss: 41 500 mm³, the spine has a branch (2 paths), the row says '1 branch'", Math.abs(i5.mm3 - 41500) < 60 && sp5.paths === 2 && /1 branch/.test(sp5.row), [i5, sp5]);
    // right-click its shared node: the menu
    { const a = await scr(await nodeW(bk + ":r")); await p.mouse.click(a[0], a[1], { button: "right" }); await p.waitForTimeout(400); }
    const mn = await ev(() => { const m = document.querySelector(".ppSpineMenu"); return m ? [...m.querySelectorAll(".ppSpineIt")].map((x) => x.textContent.trim()) : null; });
    check("right-click the ringed (shared) node = its menu: ✓ Both follow / Only this branch moves (not the face menu)", mn && mn.length === 2 && /^✓ Both follow/.test(mn[0]) && /Only this branch moves/.test(mn[1]) && !(await ev(() => !!document.querySelector(".ppFaceMenu, #ppFaceMenu"))), mn);
    // both follow: drag the shared node along the bar = ONE spine step (follow), the boss moved with its junction
    await ev(() => document.querySelector(".ppSpineMenu").remove());
    await ev(() => { window.PPSpine.state.menu = null; });
    const u6 = await U();
    await dragNode(bk + ":r", 12, 0);
    const i6 = await info();
    check("drag the shared node (both follow): a 🧵 step with follow, the boss moved with it, the volume kept", i6.last.type === "spine" && i6.last.follow === true && i6.last.node === bk + ":r" && Math.abs(i6.mm3 - 41500) < 80 && (await U()) === u6 + 1, i6);
    await ev(() => H3PushPull.undo()); await idle();
    // Only this branch moves: the menu item, then the drag = the boss's 🔗 slide (no spine step)
    { const a = await scr(await nodeW(bk + ":r")); await p.mouse.click(a[0], a[1], { button: "right" }); await p.waitForTimeout(400); }
    const u7 = await U();
    await ev(() => [...document.querySelectorAll(".ppSpineMenu .ppSpineIt")][1].click()); await idle();
    const i7 = await info();
    check("'Only this branch moves' = kept on the solid (one undo step)", i7.off.includes(bk + ":r") && (await U()) === u7 + 1, i7.off);
    await dragNode(bk + ":r", 0, -12);
    const i8 = await info();
    check("dragging it now = the boss alone slides on its face (its 🔗 slide changed, no spine step), the volume kept", i8.feats.length === 4 && i8.last.type === "combine" && i8.last.slide && (Math.abs(i8.last.slide.x) > 0.5 || Math.abs(i8.last.slide.y) > 0.5) && Math.abs(i8.mm3 - 41500) < 80, i8);
    await p.screenshot({ path: "/tmp/pp3226-branch.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
