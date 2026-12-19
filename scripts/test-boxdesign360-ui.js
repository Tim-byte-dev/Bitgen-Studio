#!/usr/bin/env node
/* bitGen Studio 3.360.0 against the RUNNING app: 🎯 a goal's editor_box step - the box designer's spec -> the Sketcher makes the blank
 * (started if it was not), 📦 sends it to the image editor, every panel filled in its own upright frame (the Top lid turned 180°), the
 * outside and inside colours, the AI pictures queued and landing turned with their panel; the editor's state names the box's panels.
 * The packaging road's step 4 (Tim: "continue please"). */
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
const SPEC = { title: "Fern 360", box: { style: "rte", L: 80, W: 50, H: 120, stock: "card50" }, background: { color: "#c9b38a" }, inside: { color: "#2f5d3a" },
  panels: {
    Front: { background: { gradient: { angle: 180, stops: ["#2f5d3a", "#1d2a20"] } }, layers: [
      { type: "image", name: "Hero", prompt: "a fern leaf on wet stone, soft daylight, no text", x: 0.1, y: 0.35, w: 0.8, h: 0.45, shape: "rect" },
      { type: "text", name: "Brand", text: "FERN & STONE", x: 0, y: 0.05, w: 1, size: 7, font: "Georgia", weight: 700, color: "#f6f1e6", align: "center" },
      { type: "text", name: "Product", text: "Handmade Soap", x: 0, y: 0.86, w: 1, size: 4, font: "Georgia", italic: true, color: "#f6f1e6", align: "center" }] },
    Top: { background: { color: "#1d2a20" }, layers: [
      { type: "shape", name: "Corner", shape: "rect", x: 0, y: 0, w: 0.3, h: 0.25, fill: "#ff0000" },
      { type: "image", name: "Leaf", prompt: "a single fern frond, top view, no text", x: 0.55, y: 0.1, w: 0.4, h: 0.8 },
      { type: "text", name: "Brand", text: "FERN & STONE", x: 0, y: 0.4, w: 0.5, size: 5, font: "Georgia", color: "#f6f1e6", align: "center" }] },
    Left: { layers: [{ type: "text", name: "Brand", text: "FERN & STONE", x: 0, y: 0.45, w: 1, size: 4, color: "#2f5d3a", align: "center" }] },
    Back: { layers: [{ type: "shape", name: "Barcode area", shape: "rect", x: 0.6, y: 0.7, w: 0.4, h: 0.3, fill: "#ffffff" }, { type: "text", name: "Barcode", text: "[Barcode]", x: 0.6, y: 0.82, w: 0.4, size: 2.2, align: "center", color: "#1d2a20" }] },
  } };
(async () => {
  const BGI = await require("./bgikeep").snap(process.env.H3_URL || "http://127.0.0.1:8311/");   // 3.458.0: the .bgi files the designs make go again
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const answers = []; await p.route("**/api/agent/answer", (r) => { try { answers.push(JSON.parse(r.request().postData() || "{}")); } catch (e) { /* fine */ } r.fulfill({ json: { ok: true } }); });
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3AppTools && window.H3PushPull && window.PPBoxGen && window.PPNet && window.PCBoxDesign && window.mountImageEditor, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    const before = await ev(() => { window.__gens = []; window.generateFrom = async (gm, t) => { window.__gens.push({ gm, t, ar: document.getElementById("imgAr") && document.getElementById("imgAr").value }); };
      localStorage.removeItem("h3.dockmax.off"); return { booted: !!H3PushPull.state.booted, solids: H3PushPull.state.M ? H3PushPull.state.M.solids.length : 0 }; });
    await ev((spec) => window.H3AppTools.run({ id: "b360", action: { do: "editor_box", spec } }), SPEC);
    await p.waitForFunction(() => window.__b360done || false, null, { timeout: 1000 }).catch(() => null);
    for (let i = 0; i < 240 && !answers.some((x) => x.id === "b360"); i++) await p.waitForTimeout(500);
    await p.waitForTimeout(1200);
    const ans = answers.find((x) => x.id === "b360") || {}, res = (() => { try { return JSON.parse(ans.result); } catch (e) { return {}; } })();
    check("🎯 editor_box: the answer goes back to the goal - the box made (rte 80 × 50 × 120, its flat size), 4 panels filled, 2 AI pictures on the way",
      ans.ok === true && /designed the box Fern 360/.test(res.did || "") && res.box && res.box.style === "rte" && res.box.flat_mm[0] > 250 && (res.panels || []).length === 4 && (res.generating || []).length === 2, { before, ans: String(ans.result || ans.why || "").slice(0, 600) });
    const sk = await ev(() => ({ booted: !!H3PushPull.state.booted, solids: H3PushPull.state.M.solids.map((s) => s.name) }));
    check("…the 📏 Sketcher started if it had not, and holds the blank (Reverse tuck end 80×50×120)", sk.booted && sk.solids.some((n) => /^Reverse tuck end 80×50×120/.test(n)), { before, sk });
    const a = await ev(() => { const E = imageEditorInstance.E, S = E.S, L = (n) => S.layers.find((x) => x.name === n);
      return { box: !!S.boxNet, pages: S.pages.list.length, cur: S.pages.cur, names: S.layers.map((x) => x.name), undo: S.undo.map((u) => u.label || u.t),
        topBrand: L("Top · Brand") && { rot: L("Top · Brand").text.rot, size: L("Top · Brand").text.size, str: L("Top · Brand").text.str }, frontBrand: L("Front · Brand") && { rot: L("Front · Brand").text.rot || 0, font: L("Front · Brand").text.font },
        grad: L("Front · Background") && !!L("Front · Background").shape.fillGrad, pane: !!E.boxView.state.pane, cmd: !!E.ui.CMD.get("file.boxbrief") }; });
    check("…the image editor has the box: two pages, the Outside in front; its layers = the artwork, the panels' layers (named Panel · part), then the ▦ guide and ✂ dieline on top",
      a.box && a.pages === 2 && a.cur === 0 && /artwork/.test(a.names[0]) && /Panels/.test(a.names[a.names.length - 2]) && /Dieline/.test(a.names[a.names.length - 1]) && ["Front · Background", "Front · Hero", "Front · Brand", "Top · Corner", "Back · Barcode", "Left · Brand"].every((n) => a.names.includes(n)), a.names);
    check("…the panels in ONE undo step (after the outside colour); the lid's text turned 180°, the Front's upright; the Front's gradient; the 📦 preview open; File ▸ 📦 Design a Box from a Brief…",
      a.undo.length === 2 && /outside colour/.test(a.undo[0]) && /Fern 360: \d+ layers on 4 panels/.test(a.undo[1]) && a.topBrand.rot === 180 && a.frontBrand.rot === 0 && a.grad && a.pane && a.cmd, a);
    // the pixels: the Top's red corner at the lid's far (page bottom-right) corner - its upright top-left; the outside colour on a flap; the inside colour
    const px = await ev(() => {
      const E = imageEditorInstance.E, S = E.S, bx = S.boxNet, Tp = bx.panels.find((q) => q.name === "Top"), f = PCBoxDesign.frameOf(bx, Tp, bx.outside, 3.5), flat = E.flatten(), g = flat.getContext("2d");
      const at = (x, y) => Array.from(g.getImageData(Math.round(x), Math.round(y), 1, 1).data), s = f.safe[0];
      const far = PCBoxDesign.ptOf(f, s + 20, s + 20), near = PCBoxDesign.ptOf(f, f.w - s - 20, f.h - s - 20);
      const glue = bx.panels.find((q) => q.name === "Glue flap"), gc = PCBoxView.toPx(glue.c, bx.outside, bx.pg, bx.kx, bx.ky);
      const ii = S.pages.list.findIndex((q) => q.id === bx.pageIds[bx.outside === "top" ? "under" : "top"]); E.pages.go(ii); const ins = Array.from(S.layers[0].canvas.getContext("2d").getImageData(Math.round(S.w / 2), Math.round(S.h / 2), 1, 1).data); E.pages.go(0);
      return { rot: f.rot, uprightTopLeft: at(far[0], far[1]), farCorner: at(near[0], near[1]), pagePos: { far, near }, glue: at(gc[0], gc[1]), ins };
    });
    check("…on the 180° lid the red corner sits at its upright top-left - the page's bottom-right of the lid - not at the page's top-left", px.rot === 180 && px.uprightTopLeft[0] > 200 && px.uprightTopLeft[1] < 40 && px.farCorner[0] < 60 && px.pagePos.far[1] > px.pagePos.near[1], px);
    check("…the outside colour shows on the flaps (the glue flap #c9b38a); the Inside page's stock is the inside colour (#2f5d3a)", Math.abs(px.glue[0] - 0xc9) < 6 && Math.abs(px.glue[2] - 0x8a) < 6 && Math.abs(px.ins[0] - 0x2f) < 4 && Math.abs(px.ins[1] - 0x5d) < 4, px);
    // the AI pictures: queued through Generate; the lid's lands turned 180° (its upright top - red - at the page's bottom)
    const gens = await ev(() => window.__gens.map((x) => x.t));
    check("…the 2 AI pictures queued through the prompt docker's Generate (the Front's hero, the lid's leaf)", gens.length === 2 && gens.some((t) => /fern leaf on wet stone/.test(t)) && gens.some((t) => /single fern frond/.test(t)), gens);
    const got = await ev(() => {
      const E = imageEditorInstance.E, S = E.S, c = document.createElement("canvas"); c.width = 200; c.height = 400; const g = c.getContext("2d"); g.fillStyle = "#ff0000"; g.fillRect(0, 0, 200, 200); g.fillStyle = "#0000ff"; g.fillRect(0, 200, 200, 200);
      const pend = window.PCDesign.pending().find((x) => /Leaf/.test(x.name)), took = window.PCDesign.takeGenerated(E, { text: "a single fern frond, top view, no text" }, c);
      const L = S.layers.find((x) => x.name === "Top · Leaf"), b = pend.box, lg = L.canvas.getContext("2d"), at = (x, y) => Array.from(lg.getImageData(Math.round(x), Math.round(y), 1, 1).data);
      return { took, rot: pend.rot, top: at(b.x + b.w / 2, b.y + b.h * 0.15), bottom: at(b.x + b.w / 2, b.y + b.h * 0.85), outside: at(b.x - 30, b.y - 30), left: window.PCDesign.pending().length };
    });
    check("…the lid's picture lands IN its layer turned with the lid: its upright top (red) at the page's bottom, blue at the page's top; nothing outside its box",
      got.took && got.rot === 180 && got.bottom[0] > 200 && got.bottom[2] < 60 && got.top[2] > 200 && got.top[0] < 60 && got.outside[3] === 0 && got.left === 1, got);
    const st = await ev(async () => { const r = await window.PCAgent.act({ do: "editor_state" }); return JSON.parse(r.result).box; });
    check("…editor_state names the box: its panels and the page in front (the goal's check step reads it)", st && st.panels.includes("Front") && st.panels.includes("Top") && !st.panels.includes("Glue flap") && /Outside/.test(st.page), st);
    await p.screenshot({ path: "/tmp/boxdesign360.png" });
    // 3.414.0: File ▸ ✔ Check the box (safe zone) and ▥ Barcode into the box… - the menu commands, the barcode typed in the app's box
    const ck = await ev(() => { const E = imageEditorInstance.E; E.ui.run("file.boxcheck"); const d = document.getElementById("notedlg"); const t = d && d.open ? document.getElementById("note_body").textContent : ""; if (d && d.open) document.getElementById("note_ok").click(); return t; });
    check("3.414.0 ✔ Check the box: a report in the app's own box - every layer 3 mm inside its panel, or the ones too near a cut / fold listed", /✔ (every layer sits at least 3 mm|\d+ layer\(s\) too near)/.test(ck), ck.slice(0, 300));
    const n0 = await ev(() => imageEditorInstance.E.S.layers.length);
    await ev(() => imageEditorInstance.E.ui.run("file.boxbarcode"));
    await p.waitForSelector("#askdlg[open]"); await p.fill("#ask_input", "930000000000"); await p.click("#ask_ok");
    await p.waitForFunction((n) => imageEditorInstance.E.S.layers.length > n, n0, { timeout: 10000 });
    const bc = await ev(() => { const E = imageEditorInstance.E, all = []; const walk = (ls) => (ls || []).forEach((L) => { all.push(L); walk(L.kids || L.layers); }); walk(E.S.layers);
      return { ean: all.some((L) => /^EAN-13 9300000000002/.test(L.name || "")), ph: all.filter((L) => /· Barcode$/.test(L.name || "") && L.text && /\[Barcode\]/.test(L.text.str || "")).map((L) => L.visible) }; });
    check("…▥ Barcode into the box (930000000000 typed): an EAN-13 9300000000002 (the check digit added) in the Barcode area, the [Barcode] placeholder hidden", bc.ean && bc.ph.length >= 1 && bc.ph.every((v) => v === false), bc);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  BGI.put();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
