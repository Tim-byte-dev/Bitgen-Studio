#!/usr/bin/env node
/* bitGen Studio 3.130.0 against the RUNNING app (+ a real browser, OpenCascade in the page): THE 3D LAYER = a group of
 * bodies drawn as one scene. Two shapes extruded into ONE 3D layer (the second goes in by itself, where its shape was);
 * one view for all, the bodies hiding each other properly (the Place fields move one in front of / behind the other);
 * a click on a body picks it; ✥ Move drags it (one undo step); the 🧊 3D Bodies tab's Bodies; a body out to its own 3D layer and
 * Group into a 3D Layer back (each body stays where it was on the canvas); a .glb of the whole layer; layers under show.
 * Screenshot /tmp/ie3130.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(150); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); };
  const okBtn = (label) => ev((l) => { [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === l).click(); }, label);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bodyShape && window.imageEditorInstance.E.body && window.imageEditorInstance.E.body.addBody, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(700, 450, "ie3130.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 450); });
      E.structOp("layers", () => {
        const sky = E.makeLayer("Sky", S.w, S.h); const g = sky.canvas.getContext("2d"); g.fillStyle = "#3060d0"; g.fillRect(0, 0, S.w, S.h); S.layers.push(sky);
        const bx = E.makeLayer("Box", S.w, S.h, "shape"); bx.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 120, y: 160, w: 120, h: 80, fill: "#d02020", fillOn: true, strokeOn: false }); D.rasterize(bx); S.layers.push(bx);
        const dk = E.makeLayer("Disc", S.w, S.h, "shape"); dk.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 380, y: 140, w: 100, h: 100, fill: "#20b040", fillOn: true, strokeOn: false }); D.rasterize(dk); S.layers.push(dk);
      });
      E.setActive(E.S.layers.findIndex((l) => l.name === "Box")); E.ui.run("solid.shapeextrude");
    });
    await p.waitForSelector("#bsIn", { timeout: 10000 });
    const in1 = await ev(() => document.getElementById("bsIn").value);
    await ev(() => { const q = (id) => document.getElementById(id); q("bsD").value = "40"; q("bsEdge").value = "none"; q("bsOp").value = "new"; });
    await okBtn("🧊 Extrude");
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    // the second shape: the dialog offers the 3D layer there is, by itself
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "Disc")); E.ui.run("solid.shapeextrude"); });
    await p.waitForSelector("#bsIn", { timeout: 10000 });
    const in2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); const s = document.getElementById("bsIn"); return { v: s.value, id: String(L.id), opts: [...s.options].map((o) => o.textContent), tgtHidden: document.getElementById("bsTgt").style.display === "none" }; });
    check("the first 🧊 Extrude Shape offers 'in a new 3D layer'; the second offers the 3D layer made (picked by itself), Join's body list hidden while it is a new body",
      in1 === "new" && in2.v === in2.id && in2.opts.includes("in 🧊 Box") && in2.tgtHidden, { in1, in2 });
    await ev(() => { document.getElementById("bsD").value = "40"; document.getElementById("bsEdge").value = "none"; });
    await okBtn("🧊 Extrude");
    await p.waitForFunction(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.smart && l.smart.scene3d); return L && L.smart.scene3d.bodies.length === 2; }, null, { timeout: 120000 }); await idle();
    const r1 = await ev(async () => {
      const E = window.imageEditorInstance.E, S = E.S, Ls = S.layers.filter((l) => l.smart && l.smart.scene3d), L = Ls[0], X = L.smart.scene3d, vol = [];
      for (const bd of X.bodies) vol.push(window.Body3D.meshInfo(await E.body.ensureMesh(L, bd)).volume);
      const o2 = E.body.originOnCanvas(L, X.bodies[1]), o1 = E.body.originOnCanvas(L, X.bodies[0]);
      return { n: Ls.length, names: X.bodies.map((x) => x.name), cols: X.bodies.map((x) => x.look.color), act: X.active === X.bodies[1].id, vol, o1, o2, hidden: ["Box", "Disc"].map((n) => S.layers.find((l) => l.name === n).visible) };
    });
    check("ONE 3D layer holding two bodies (Box, Disc - each coloured like its shape, the new one picked); the shapes hidden",
      r1.n === 1 && r1.names.join() === "Box,Disc" && r1.cols.join() === "#d02020,#20b040" && r1.act && r1.hidden.join() === "false,false", r1);
    check("...each body built from its shape: 120 x 80 x 40 and π 50² x 40 (within 1 %)", Math.abs(r1.vol[0] - 384000) / 384000 < 0.01 && Math.abs(r1.vol[1] - Math.PI * 2500 * 40) / (Math.PI * 2500 * 40) < 0.01, r1.vol);
    check("...each body's origin where its shape's box bottom-left was on the canvas (Box at 120, 240; Disc at 380, 240 - within 1 px)",
      Math.hypot(r1.o1[0] - 120, r1.o1[1] - 240) < 1 && Math.hypot(r1.o2[0] - 380, r1.o2[1] - 240) < 1, r1);
    // the front view: one view for the whole layer; the Place fields put the Disc in front of / behind the Box
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); return E.body.setView(window.PCBody.VIEWS.front, L); }); await idle();
    await ev(() => window.imageEditorInstance.E.ui.showTab("kbody")); await p.waitForTimeout(300);
    const setPlace = (v) => ev((v) => { const h = document.getElementById("kbodyBody"); v.forEach((x, i) => { h.querySelector(`[data-bp="${i}"]`).value = String(x); }); h.querySelector('[data-bp="2"]').dispatchEvent(new Event("change")); }, v);
    const pixAt = () => ev(() => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), X = L.smart.scene3d, o = E.body.originOnCanvas(L, X.bodies[0]);
      E.renderLayers(); const g = L.canvas.getContext("2d"), px = (x, y) => Array.from(g.getImageData(Math.round(x), Math.round(y), 1, 1).data);
      return { over: px(o[0] + 90, o[1] - 40), boxOnly: px(o[0] + 20, o[1] - 40), pos: X.bodies[1].pos };
    });
    // the Place fields change the picked body (the Disc): all three read together
    await setPlace([40, 0, 60]); await idle(); await p.waitForTimeout(300); await idle();
    const front = await pixAt();
    await setPlace([40, 0, -60]); await idle(); await p.waitForTimeout(300); await idle();
    const behind = await pixAt();
    const green = (c) => c[1] > 110 && c[1] > c[0] + 40 && c[3] > 200, red = (c) => c[0] > 110 && c[0] > c[1] + 40 && c[3] > 200;
    check("one scene, proper hiding: the Disc placed in front (z 60) covers the Box where they overlap (green), placed behind (z -60) the Box covers it (red); the Box alone stays red",
      green(front.over) && red(behind.over) && red(front.boxOnly) && red(behind.boxOnly) && behind.pos.join() === "40,0,-60", { front, behind });
    // a click on a body picks it (the move tool)
    const clickAt = async (dx, dy, bi) => {
      const pt = await ev(([dx, dy, bi]) => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.smart && l.smart.scene3d), o = E.body.originOnCanvas(L, L.smart.scene3d.bodies[bi]); const r = E.stage.getBoundingClientRect();
        return [r.left + S.panX + (o[0] + dx) * S.zoom, r.top + S.panY + (o[1] + dy) * S.zoom]; }, [dx, dy, bi]);
      await p.mouse.click(pt[0], pt[1]); await p.waitForTimeout(250);
      return ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); return { act: L.smart.scene3d.bodies.find((x) => x.id === L.smart.scene3d.active).name, layer: E.layer() === L }; });
    };
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.setActive(E.S.layers.findIndex((l) => l.smart && l.smart.scene3d)); E.stage.focus(); });
    const c1 = await clickAt(20, -40, 0), tab1 = await ev(() => document.getElementById("kbodyBody").innerText);
    const c2 = await clickAt(90, -50, 1);          // the Disc sits behind the Box (z -60): its part right of the Box
    check("a click on the Box picks it (the 🧊 3D Bodies tab follows: Bodies, its features); a click on the Disc picks that", c1.act === "Box" && c1.layer && /Bodies/.test(tab1) && /Box/.test(tab1) && /Disc/.test(tab1) && /Extrude1 - 40/.test(tab1) && c2.act === "Disc", { c1, c2, tab: tab1.slice(0, 300) });
    const ov = await ev(() => { const E = window.imageEditorInstance.E; E.drawOverlay(); const cube = document.getElementById("bdCube"); return { cube: cube && cube.style.display !== "none" }; });
    check("the view cube shows for the 3D layer (one view: it turns every body)", ov.cube, ov);
    // ✥ Move: drag the picked body; one undo step
    const mv0 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); E.body.moveMode(true); return { pos: L.smart.scene3d.bodies[1].pos.slice(), u: E.S.undo.length, z: E.S.zoom }; });
    const st = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.smart && l.smart.scene3d), o = E.body.originOnCanvas(L, L.smart.scene3d.bodies[1]); const r = E.stage.getBoundingClientRect(); return [r.left + S.panX + (o[0] + 90) * S.zoom, r.top + S.panY + (o[1] - 50) * S.zoom]; });
    await p.mouse.move(st[0], st[1]); await p.mouse.down(); for (let i = 1; i <= 6; i++) { await p.mouse.move(st[0] + i * 10, st[1] - i * 5); await p.waitForTimeout(40); } await p.mouse.up();
    await p.waitForTimeout(300); await idle();
    const mv1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); return { pos: L.smart.scene3d.bodies[1].pos.slice(), u: E.S.undo.length, x0: L.smart.scene3d.bodies[0].pos.slice() }; });
    const want = [60 / mv0.z, 30 / mv0.z];
    check("✥ Move: dragging the Disc 60 px right / 30 px up moves it that much in the scene (front view: x + 60 / zoom, y + 30 / zoom), the Box stays; ONE undo step",
      Math.abs(mv1.pos[0] - mv0.pos[0] - want[0]) < 1.5 && Math.abs(mv1.pos[1] - mv0.pos[1] - want[1]) < 1.5 && mv1.pos[2] === mv0.pos[2] && mv1.x0.join() === "0,0,0" && mv1.u === mv0.u + 1, { mv0, mv1, want });
    await ev(() => { const E = window.imageEditorInstance.E; E.body.moveMode(false); E.ui.run("edit.undo"); }); await p.waitForTimeout(400);
    const un = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); return L.smart.scene3d.bodies[1].pos.slice(); });
    check("...undo puts it back", un.join() === mv0.pos.join(), { un, was: mv0.pos });
    await p.screenshot({ path: "/tmp/ie3130.png" });
    const bg = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); E.renderLayers(); const g = E.cv.getContext("2d"), own = L.canvas.getContext("2d");
      return { own: Array.from(own.getImageData(650, 30, 1, 1).data), comp: Array.from(g.getImageData(650, 30, 1, 1).data) }; });
    check("the 3D layer's background is see-through: the Sky layer under it shows", bg.own[3] === 0 && bg.comp[2] > 180 && bg.comp[0] < 80, bg);
    // out to its own 3D layer, then grouped back - each body stays where it was on the canvas
    const out = await ev(async () => {
      const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.smart && l.smart.scene3d), X = L.smart.scene3d, before = E.body.originOnCanvas(L, X.bodies[1]);
      const NL = await E.body.bodyOut(L, X.bodies[1].id); await new Promise((r) => setTimeout(r, 300));
      const Ls = S.layers.filter((l) => l.smart && l.smart.scene3d);
      return { before, n: Ls.length, left: L.smart.scene3d.bodies.map((x) => x.name), name: NL && NL.name, after: NL && E.body.originOnCanvas(NL, NL.smart.scene3d.bodies[0]), nv: NL && NL.smart.scene3d.view };
    }); await idle();
    check("⇱ the Disc out to a 3D layer of its own ('🧊 Disc', the same view), where it was (within 1.5 px); the first keeps the Box",
      out.n === 2 && out.left.join() === "Box" && out.name === "🧊 Disc" && Math.hypot(out.after[0] - out.before[0], out.after[1] - out.before[1]) < 1.5 && out.nv.yaw === 0, out);
    const grp = await ev(async () => {
      const E = window.imageEditorInstance.E, S = E.S, Ls = S.layers.filter((l) => l.smart && l.smart.scene3d), dl = Ls[1], before = E.body.originOnCanvas(dl, dl.smart.scene3d.bodies[0]), u0 = S.undo.length;
      E.multi.set(Ls.map((l) => l.id)); const en = E.ui.cmds ? null : null;
      const T = await E.body.groupLayers(); await new Promise((r) => setTimeout(r, 300));
      const after = T && E.body.originOnCanvas(T, T.smart.scene3d.bodies[1]);
      return { before, after, n: S.layers.filter((l) => l.smart && l.smart.scene3d).length, bodies: T && T.smart.scene3d.bodies.map((x) => x.name), u: S.undo.length - u0 };
    }); await idle();
    check("🧊 Group into a 3D Layer (both picked): one 3D layer of Box + Disc again, the Disc where it was (within 1.5 px), one undo step",
      grp.n === 1 && grp.bodies.join() === "Box,Disc" && Math.hypot(grp.after[0] - grp.before[0], grp.after[1] - grp.before[1]) < 1.5 && grp.u === 1, grp);
    const gl = await ev(async () => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), u = await E.body.glbOf(L), dv = new DataView(u.buffer), jl = dv.getUint32(12, true);
      const J = JSON.parse(new TextDecoder().decode(u.slice(20, 20 + jl))); return { nodes: J.nodes.map((n) => n.name), cols: J.materials.map((m) => m.pbrMetallicRoughness.baseColorFactor.slice(0, 3).map((v) => Math.round(v * 255))) }; });
    check("a .glb of the whole 3D layer: a node per body, each its own colour", gl.nodes.join() === "Box,Disc" && gl.cols[0][0] === 208 && gl.cols[1][1] === 176, gl);
    const del = await ev(async () => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); await E.body.removeBody(L, L.smart.scene3d.bodies[0].id); return { names: L.smart.scene3d.bodies.map((x) => x.name), act: L.smart.scene3d.active === L.smart.scene3d.bodies[0].id, last: E.body.removeBody(L, L.smart.scene3d.bodies[0].id) }; });
    check("✕ deleting a body leaves the other (picked); the last body of a 3D layer stays (delete the layer instead)", del.names.join() === "Disc" && del.act && del.last === false, del);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
