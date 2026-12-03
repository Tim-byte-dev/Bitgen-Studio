#!/usr/bin/env node
/* bitGen Studio 3.145.0 against the RUNNING app (+ a real browser, OpenCascade in the page): the image editor's 3D bar -
 * MANY picks (Shift+click), an edge LOOP (Alt+click) and RING (Ctrl+Alt+click), G = MOVE the body's own corners (a Move
 * feature), E on many picks = extrude them all and move them together, ⧈ OFFSET a face (I), the Lines toggle, the AI's
 * clean picture of a 3D layer (no outlines) and an AI result cut out (a transparent background).
 * Tim: "when editing a 3d layer with prompt, it shows the black outlines and doesn't look realistic. it would be useful to
 * have extrude and move and move body's vertices, allow user to select multiple vertices or edges and do a ring or loop
 * selection. add an offset tool to offset a face" + "also make the generated layer background transparent". */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); await p.waitForTimeout(400); };
  const setIn = (id, v) => ev(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("change")); }, [id, v]);
  const setSel = (id, v) => ev(([id, v]) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event("change")); }, [id, v]);
  const scr = (c) => ev((c) => { const E = window.imageEditorInstance.E, r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, c);
  const at3 = async (q) => scr(await ev((q) => { const E = window.imageEditorInstance.E, L = E.layer(), b = E.body.active(L); return E.body.pointOnCanvas(L, window.PCBody.itemXf(b)(q[0], q[1], q[2])); }, q));
  const vol = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), m = E.body.meshOf(L, E.body.active(L)); return m ? Math.round(m.volume) : null; });
  const feats = () => ev(() => { const E = window.imageEditorInstance.E, ac = E.body.active(E.layer()); return ac.features.map((f) => ({ name: f.name, type: f.type, moves: f.moves, dir: f.dir, vec: f.vec, inset: f.inset, depth: f.depth })); });
  const picks = () => ev(() => { const st = window.imageEditorInstance.E.bar3d.state; return [st.pick].concat(st.sel || []).filter(Boolean).map((k) => ({ kind: k.kind, p: k.ref.p, a: k.ref.a, b: k.ref.b })); });
  const click = async (q, mods) => { const s = await at3(q); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.click(s[0], s[1]); for (const m of (mods || []).slice().reverse()) await p.keyboard.up(m); await p.waitForTimeout(300); return s; };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.cut3dFor, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3145.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    const v0 = await vol();

    /* ---- two corners picked (Shift), G + Z: the front top edge raised */
    await setSel("pc3dPickMode", "vertex");
    await click([100, 0, 40]); const s2 = await click([0, 0, 40], ["Shift"]);
    const pk2 = await picks(), bar2 = await ev(() => document.getElementById("pc3dBar").innerText);
    await p.mouse.move(s2[0] + 30, s2[1]); await ev(() => window.imageEditorInstance.E.stage.focus());
    await p.keyboard.press("g"); await p.waitForTimeout(150); await p.keyboard.press("z");
    await p.mouse.move(s2[0] + 30, s2[1] - 40, { steps: 6 }); await p.waitForTimeout(500);
    await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 60000 });
    const liveV = await ev(() => window.imageEditorInstance.E.body.live(window.imageEditorInstance.E.layer()));
    await p.mouse.click(s2[0] + 30, s2[1] - 40); await idle();
    const f1 = await feats(), mv = f1[f1.length - 1], dz = mv.moves && mv.moves[0].d[2], v1 = await vol(), want = 240000 + 0.5 * dz * 60 * 100;
    check("Pick Vertex: a corner, Shift+click another = 2 picked ('2 vertices picked'); G, Z, moved up, click: a Move feature - both corners moved " + dz + " along Z only (live while moving); the volume = a wedge on top (" + Math.round(want) + " within 0.5 %)",
      pk2.length === 2 && /2 vertices picked/.test(bar2) && liveV === true && mv.type === "vmove" && mv.moves.length === 2 && mv.moves.every((m) => m.d[0] === 0 && m.d[1] === 0 && m.d[2] === dz) && Math.abs(dz) > 3 && Math.abs(dz) < 40 && Math.abs(v1 - want) / want < 0.005, { pk2, bar2, liveV, mv, v1, want });
    await ev(() => window.imageEditorInstance.E.undo ? window.imageEditorInstance.E.undo() : null); await idle();
    const vU = await vol();

    /* ---- edges: Alt = loop, Ctrl+Alt = ring */
    await setSel("pc3dPickMode", "edge");
    await click([50, 0, 40], ["Alt"]); const loop = await picks();
    await click([50, 0, 40], ["Control", "Alt"]); const ring = await picks();
    const along = (e) => Math.abs(e.a[1] - e.b[1]) < 1e-3 && Math.abs(e.a[2] - e.b[2]) < 1e-3 && Math.abs(e.a[0] - e.b[0]) > 50;
    check("Ctrl+Z took the Move back (" + v0 + "); Pick Edge: Alt+click the top front edge = a loop of 4 edges round a face (it among them); Ctrl+Alt+click = its RING - the 4 edges along X (top front, top back, bottom back, bottom front)",
      vU === v0 && loop.length === 4 && loop.some((e) => e.p[0] === 50 && e.p[1] === 0 && e.p[2] === 40) && ring.length === 4 && ring.every(along) && new Set(ring.map((e) => e.p.join())).size === 4, { vU, loop, ring });

    /* ---- E on the ring: 4 new faces, moved together */
    const s4 = await at3([50, 0, 40]); await p.mouse.move(s4[0], s4[1]); await ev(() => window.imageEditorInstance.E.stage.focus());
    await p.keyboard.press("e"); await idle();
    const gm = await ev(() => window.imageEditorInstance.E.bar3d.grabState());
    await p.mouse.move(s4[0] + 50, s4[1] + 10, { steps: 6 }); await p.waitForTimeout(500); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 60000 });
    await p.mouse.click(s4[0] + 50, s4[1] + 10); await idle();
    const f2 = (await feats()).filter((f) => f.type === "edgeface");
    check("E with the ring picked: 4 EdgeExtrudes made and grabbed together (Blender's E); moved and clicked: all 4 'free' with the SAME move", gm && gm.modal === true && f2.length === 4 && f2.every((f) => f.dir === "free" && JSON.stringify(f.vec) === JSON.stringify(f2[0].vec)), { gm, f2 });
    await ev(() => window.imageEditorInstance.E.undo()); await idle(); await ev(() => window.imageEditorInstance.E.undo()); await idle();

    /* ---- ⧈ Offset the top face (I), then a Depth */
    await setSel("pc3dPickMode", "face");
    const sf = await click([50, 30, 40]); await p.mouse.move(sf[0] + 1, sf[1]); await ev(() => window.imageEditorInstance.E.stage.focus());
    await p.keyboard.press("i"); await idle();
    const f3 = await feats(), off = f3[f3.length - 1], vO = await vol(), nf = await ev(() => { const E = window.imageEditorInstance.E, m = E.body.meshOf(E.layer(), E.body.active(E.layer())); return m.faceGroups.length; });
    await setIn("pc3d_depth", "-5"); await idle();
    const vP = await vol(), ins = +off.inset, wantP = v0 - (100 - 2 * ins) * (60 - 2 * ins) * 5;
    check("Pick Face (the top) + I = Offset1 (inset " + ins + ", depth 0): the top split - 7 faces, the volume the same; Depth −5 in the bar = a pocket (" + Math.round(wantP) + " within 0.5 %)",
      off.type === "offsetface" && ins > 0 && nf === 7 && vO === v0 && Math.abs(vP - wantP) / wantP < 0.005, { off, nf, vO, vP, wantP });
    const A = await ev(() => { const A = window.imageEditorInstance.E.bar3d.arrow(); return A && { k: A.k, d: A.d, word: A.word }; });
    check("…its Depth has an arrow on the face (k depth, −5)", A && A.k === "depth" && A.d === -5 && A.word === "Depth", A);

    /* ---- Lines off; the AI's clean picture; an AI result cut out */
    const ai = await ev(() => {
      const E = window.imageEditorInstance.E, L = E.layer(), c = E.aiSrcFor(L); if (!c) return { has: false };
      const a = L.canvas.getContext("2d").getImageData(0, 0, L.canvas.width, L.canvas.height).data, b = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let lines = 0, blackS = 0, blackC = 0;
      for (let i = 0; i < a.length; i += 4) { if (a[i + 3] < 200) continue; if (a[i] + a[i + 1] + a[i + 2] < (b[i] + b[i + 1] + b[i + 2]) - 90) lines++; if (a[i] < 64) blackS++; if (b[i + 3] > 200 && b[i] < 64) blackC++; }
      return { has: true, lines, blackS, blackC };
    });
    await ev(() => { const c = document.getElementById("pc3dLines"); c.checked = false; c.dispatchEvent(new Event("change")); }); await idle();
    const lines = await ev(() => window.imageEditorInstance.E.body.active(window.imageEditorInstance.E.layer()).look.edges);
    check("the AI sees a 3D layer without its outlines (E.aiSrcFor: " + ai.lines + " outline pixels on screen that the AI's picture has not; near-black " + ai.blackS + " on screen, " + ai.blackC + " for the AI); the bar's Lines off = the body drawn without edges", ai.has && ai.lines > 40 && ai.blackC <= ai.blackS / 2 && lines === false, { ai, lines });
    const cut = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, L = E.layer(), c = document.createElement("canvas"); c.width = S.w; c.height = S.h; const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, S.w, S.h); g.drawImage(E.aiSrcFor(L) || L.canvas, 0, 0);          // what an edit model would answer: the object on white
      const cut3d = E.cut3dFor(true, "edit"), out = E.resultLayer(c, { box: { x: 0, y: 0, w: S.w, h: S.h }, whole: true, feather: 0, cut3d }), d = out.getContext("2d").getImageData(0, 0, S.w, S.h).data;
      const la = L.canvas.getContext("2d").getImageData(0, 0, S.w, S.h).data; let inObj = 0, inOn = 0, bg = 0, bgOff = 0;
      for (let i = 0; i < S.w * S.h; i++) { if (la[i * 4 + 3] > 250) { inObj++; if (d[i * 4 + 3] > 200) inOn++; } else if (la[i * 4 + 3] === 0) { bg++; if (d[i * 4 + 3] < 30) bgOff++; } }
      return { cut3d: !!cut3d, inside: inOn / inObj, outside: bgOff / bg, generate: E.cut3dFor(true, "generate") };
    });
    check("an AI edit of the whole picture with a 3D layer picked comes back CUT OUT: the object kept (" + Math.round(cut.inside * 100) + " % opaque), the white around it transparent (" + Math.round(cut.outside * 100) + " %); a Generate is left alone",
      cut.cut3d && cut.inside > 0.95 && cut.outside > 0.95 && cut.generate === null, cut);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
