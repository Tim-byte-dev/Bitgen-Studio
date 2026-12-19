#!/usr/bin/env node
/* bitGen Studio 3.349.0 against the RUNNING app (+ a real browser): a 🎯 goal's editor_design step with the image editor CLOSED - the page
 * opens it, builds the poster layer by layer (named text / shape layers, a gradient fill, a drop shadow - one undo step), queues the AI
 * background through the prompt docker's Generate with the poster's aspect (put back after), and when that picture is done it lands IN the
 * Background layer; a business card too. Tim: "the user asks for a poster, then python open image-editor if it is not open, generates a
 * background layer, creates a new layer for the name, a new layer for the title ...". Screenshot /tmp/design349.png */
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
const POSTER = { kind: "poster", title: "Jazz Night 349", background: { prompt: "a smoky jazz club stage with warm spotlights, no text", gradient: { angle: 180, stops: ["#0f1424", "#2a1b3d"] } }, layers: [
  { type: "shape", name: "Shade", shape: "rect", x: 0, y: 0.55, w: 1, h: 0.45, gradient: { angle: 180, stops: [[0, "rgba(10,12,20,0)"], [1, "rgba(10,12,20,0.9)"]] } },
  { type: "text", name: "Title", text: "JAZZ NIGHT", x: 0.08, y: 0.62, w: 0.84, size: 0.1, font: "Arial", weight: 800, color: "#e8b04a", align: "center", shadow: { color: "#000000", opacity: 0.6, distance: 0.006, size: 0.012 } },
  { type: "text", name: "Date & place", text: "Friday 14 March · 8 pm · The Blue Room", x: 0.08, y: 0.75, w: 0.84, size: 0.032, font: "Arial", color: "#f4efe6", align: "center" },
  { type: "shape", name: "Price badge", shape: "ellipse", x: 0.72, y: 0.06, w: 0.2, h: 0.14, fill: "#e8b04a" },
  { type: "text", name: "Footer", text: "Tickets at the door", x: 0.08, y: 0.92, w: 0.84, size: 0.022, color: "#f4efe6", align: "center" }] };
(async () => {
  const BGI = await require("./bgikeep").snap(process.env.H3_URL || "http://127.0.0.1:8311/");   // 3.458.0: the .bgi files the designs make go again
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const answers = []; await p.route("**/api/agent/answer", (r) => { try { answers.push(JSON.parse(r.request().postData() || "{}")); } catch (e) { /* fine */ } r.fulfill({ json: { ok: true } }); });
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3AppTools && window.PCDesign && window.mountImageEditor, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    // the image editor closed; the prompt docker's Generate stubbed (it records the aspect it was asked with)
    const before = await ev(() => { window.__gens = []; window.generateFrom = async (gm, t) => { window.__gens.push({ gm, t, ar: document.getElementById("imgAr") && document.getElementById("imgAr").value }); };
      const d = document.getElementById("imageeditdock"); if (!d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE");
      const ar = document.getElementById("imgAr"); if (ar) { ar.value = "1:1"; ar.dispatchEvent(new Event("change", { bubbles: true })); }
      return { gone: d.classList.contains("dockgone"), ar: ar && ar.value }; });
    await ev((spec) => window.H3AppTools.run({ id: "d349", action: { do: "editor_design", spec } }), POSTER);
    await p.waitForTimeout(1200);
    const a = await ev(() => { const d = document.getElementById("imageeditdock"), E = window.imageEditorInstance && window.imageEditorInstance.E, S = E && E.S;
      const L = (n) => S.layers.find((x) => x.name === n);
      return { shown: !d.classList.contains("dockgone"), w: S && S.w, h: S && S.h, names: S ? S.layers.map((x) => x.name + ":" + x.type) : [], undo: S ? S.undo.length : -1,
        title: L("Title") && { str: L("Title").text.str, x: L("Title").text.x, align: L("Title").text.align, size: L("Title").text.size, shadow: !!(L("Title").styles && L("Title").styles.shadow && L("Title").styles.shadow.on) },
        shade: L("Shade") && { grad: !!L("Shade").shape.fillGrad, angle: L("Shade").shape.fillGrad && L("Shade").shape.fillGrad.angle, h: L("Shade").shape.h },
        badge: L("Price badge") && L("Price badge").shape.kind, gens: window.__gens.slice(), ar: document.getElementById("imgAr") && document.getElementById("imgAr").value }; });
    const ans = answers.find((x) => x.id === "d349") || {};
    check("🎯 editor_design with the image editor CLOSED: it opens, a new A3 poster (1754 × 2480) - the answer goes back to the goal", before.gone && a.shown && a.w === 1754 && a.h === 2480 && ans.ok === true && /designed Jazz Night 349/.test(ans.result || ""), { before, a: { shown: a.shown, w: a.w, h: a.h }, ans: String(ans.result || ans.why || "").slice(0, 200) });
    check("…a NAMED layer for every part, bottom first (Background, Shade, Title, Date & place, Price badge, Footer), text as text layers and shapes as shapes - ONE undo step",
      a.names.join("|") === "Background:pixel|Shade:shape|Title:text|Date & place:text|Price badge:shape|Footer:text" && a.undo === 1, a.names);
    check("…the title set where the designer said (centred in its box, one line, its drop shadow), the shade's gradient fill, the badge an ellipse",
      a.title.str === "JAZZ NIGHT" && a.title.align === "center" && a.title.x === 877 && a.title.size >= 170 && a.title.shadow && a.shade.grad && a.shade.angle === -90 && a.shade.h === 1116 && a.badge === "ellipse", { title: a.title, shade: a.shade });
    check("…the AI background queued through the prompt docker's Generate with the poster's aspect (3:4), the aspect put back after (1:1)",
      a.gens.length === 1 && a.gens[0].gm === "image" && /jazz club stage/.test(a.gens[0].t) && a.gens[0].ar === "3:4" && a.ar === "1:1", { gens: a.gens, ar: a.ar });
    // the render done -> into the Background layer (mount.js's H3OnGenerated asks pcdesign first)
    const got = await ev(async () => { const E = window.imageEditorInstance.E, c = document.createElement("canvas"); c.width = 300; c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#2050ff"; g.fillRect(0, 0, 300, 200);
      const n = E.S.layers.length, took = window.PCDesign.takeGenerated(E, { text: "a smoky jazz club stage with warm spotlights, no text" }, c), L0 = E.S.layers[0];
      return { took, same: E.S.layers.length === n, px: Array.from(L0.canvas.getContext("2d").getImageData(30, 30, 1, 1).data), edge: Array.from(L0.canvas.getContext("2d").getImageData(1750, 2470, 1, 1).data), left: window.PCDesign.pending().length }; });
    check("…its picture lands IN the Background layer (no new layer), cover-fitted to the whole poster", got.took && got.same && got.px[2] > 200 && got.px[0] < 60 && got.edge[2] > 200 && got.left === 0, got);
    // a business card
    await ev(() => window.PCAgent.act({ do: "editor_design", spec: { kind: "business card", title: "Card 349", background: { color: "#101820" }, layers: [
      { type: "text", name: "Name", text: "Tim Paul", x: 0.08, y: 0.4, w: 0.84, size: 0.13, font: "Georgia", weight: 700, color: "#ffffff" },
      { type: "text", name: "Contact", text: "tigerart.com.au · [Phone] · [Email]", x: 0.08, y: 0.78, w: 0.84, size: 0.05, color: "#c9d4dc" }] } }));
    await p.waitForTimeout(600);
    const c = await ev(() => { const S = window.imageEditorInstance.E.S; return { w: S.w, h: S.h, names: S.layers.map((x) => x.name), gens: window.__gens.length }; });
    check("a business card: 1063 × 650 (90 × 55 mm at 300 dpi), its layers; no prompt = no picture asked for", c.w === 1063 && c.h === 650 && c.names.join("|") === "Background|Name|Contact" && c.gens === 1, c);
    const cmd = await ev(() => !!(window.imageEditorInstance.E.ui.CMD.get("file.designbrief")));
    check("File ▸ 🎨 Design from a Brief… is a command", cmd);
    await p.screenshot({ path: "/tmp/design349.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  BGI.put();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
