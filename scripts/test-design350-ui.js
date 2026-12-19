#!/usr/bin/env node
/* bitGen Studio 3.350.0 against the RUNNING app (+ a real browser): a designed business card with a BACK - two pages of one document
 * (Front / Back, pcpages.js), each with its own named layers, the front in view; the back's AI background, done while the front is shown,
 * lands in the back's Background layer. Tim: "Only one side is made, so business cards get a front but no back., fix this please".
 * Pictures: /tmp/design350-front.png, /tmp/design350-back.png */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const CARD = { kind: "business card", title: "Tiger Art card 350", background: { gradient: { angle: 135, stops: ["#101820", "#1f3b4d"] } }, layers: [
  { type: "shape", name: "Accent bar", shape: "rect", x: 0, y: 0, w: 0.035, h: 1, gradient: { angle: 180, stops: ["#f5a623", "#e0572a"] } },
  { type: "shape", name: "Logo mark", shape: "ellipse", x: 0.08, y: 0.12, w: 0.13, h: 0.21, gradient: { type: "radial", stops: ["#ffcf6b", "#f5a623"] }, shadow: { opacity: 0.5, distance: 0.01, size: 0.02 } },
  { type: "text", name: "Company", text: "TIGER ART", x: 0.24, y: 0.15, w: 0.6, size: 0.075, font: "Segoe UI", weight: 700, color: "#f5a623", tracking: 200 },
  { type: "text", name: "Name", text: "Tim Paul", x: 0.08, y: 0.45, w: 0.84, size: 0.13, font: "Georgia", weight: 700, color: "#ffffff" },
  { type: "text", name: "Job title", text: "Independent developer · bitGen Studio", x: 0.08, y: 0.62, w: 0.84, size: 0.055, color: "#c9d4dc" },
  { type: "text", name: "Contact", text: "tigerart.com.au  ·  [Phone]  ·  [Email]", x: 0.08, y: 0.8, w: 0.84, size: 0.05, color: "#ffffff" }],
  back: { background: { prompt: "an abstract orange and charcoal tiger-stripe texture, soft studio light, no text", gradient: { angle: 180, stops: ["#f5a623", "#e0572a"] } }, layers: [
    { type: "shape", name: "Logo disc", shape: "ellipse", x: 0.39, y: 0.16, w: 0.22, h: 0.36, fill: "#101820", shadow: { opacity: 0.45, distance: 0.012, size: 0.025 } },
    { type: "text", name: "Logo initials", text: "TA", x: 0.39, y: 0.25, w: 0.22, size: 0.16, font: "Georgia", weight: 700, color: "#f5a623", align: "center" },
    { type: "text", name: "Company", text: "TIGER ART", x: 0.1, y: 0.6, w: 0.8, size: 0.09, font: "Segoe UI", weight: 800, color: "#101820", align: "center", tracking: 250 },
    { type: "text", name: "Website", text: "tigerart.com.au", x: 0.1, y: 0.76, w: 0.8, size: 0.05, color: "#101820", align: "center" }] } };
(async () => {
  const BGI = await require("./bgikeep").snap(process.env.H3_URL || "http://127.0.0.1:8311/");   // 3.458.0: the .bgi files the designs make go again
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.PCDesign && window.mountImageEditor, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    await ev(async () => { window.__gens = []; window.generateFrom = async (gm, t) => { window.__gens.push(t); };
      const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); mountImageEditor();
      for (let i = 0; i < 50 && !(window.PCAgent && window.PCAgent.act); i++) await new Promise((r) => setTimeout(r, 100)); });
    const r = await ev(async (spec) => { const x = await window.PCAgent.act({ do: "editor_design", spec }); await new Promise((r) => setTimeout(r, 500)); return x.ok ? JSON.parse(x.result) : { why: x.why }; }, CARD);
    const a = await ev(() => { const E = window.imageEditorInstance.E, P = E.pages; return { n: P.count(), names: P.list().map((x) => x.name), cur: P.cur(), w: E.S.w, h: E.S.h, front: E.S.layers.map((x) => x.name),
      back: (P.list()[1] && P.list()[1].st ? P.list()[1].st.layers.map((x) => x.name) : []), gens: window.__gens.slice() }; });
    check("a business card with a back = ONE document of two pages, Front and Back (90 × 55 mm at 300 dpi), the front in view - the answer names both",
      a.n === 2 && a.names.join() === "Front,Back" && a.cur === 0 && a.w === 1063 && a.h === 650 && JSON.stringify(r.pages) === '["Front","Back"]', { r: { pages: r.pages, why: r.why }, a });
    check("…each page its own named layers: the front's name / job title / contact, the back's logo and website",
      a.front.join("|") === "Background|Accent bar|Logo mark|Company|Name|Job title|Contact" && a.back.join("|") === "Background|Logo disc|Logo initials|Company|Website", { front: a.front, back: a.back });
    check("…the back's AI background queued (the front had none)", a.gens.length === 1 && /tiger-stripe/.test(a.gens[0]), a.gens);
    const fr = await ev(() => window.imageEditorInstance.E.flatten().toDataURL("image/png"));
    // the back's picture done while the front is in view -> into the BACK's Background layer
    const t = await ev(() => { const E = window.imageEditorInstance.E, c = document.createElement("canvas"); c.width = 200; c.height = 120; const g = c.getContext("2d"); g.fillStyle = "#30c060"; g.fillRect(0, 0, 200, 120);
      const n = E.S.layers.length, took = window.PCDesign.takeGenerated(E, { text: "an abstract orange and charcoal tiger-stripe texture, soft studio light, no text" }, c);
      const bl = E.pages.list()[1].st.layers[0], px = Array.from(bl.canvas.getContext("2d").getImageData(500, 320, 1, 1).data);
      return { took, front: E.S.layers.length === n && E.pages.cur() === 0, px, left: window.PCDesign.pending().length }; });
    check("…its picture, done while the front is shown, lands in the BACK's Background (the front untouched, still in view)", t.took && t.front && t.px[1] > 160 && t.px[0] < 90 && t.left === 0, t);
    await ev(() => window.imageEditorInstance.E.pages.go(1)); await p.waitForTimeout(300);
    const bk = await ev(() => { const E = window.imageEditorInstance.E; return { names: E.S.layers.map((x) => x.name), px: Array.from(E.flatten().getContext("2d").getImageData(30, 30, 1, 1).data), png: E.flatten().toDataURL("image/png") }; });
    check("…the Back page shows it with its own layers on top", bk.names.join("|") === "Background|Logo disc|Logo initials|Company|Website" && bk.px[1] > 160, { names: bk.names, px: bk.px });
    fs.writeFileSync("/tmp/design350-front.png", Buffer.from(fr.split(",")[1], "base64")); fs.writeFileSync("/tmp/design350-back.png", Buffer.from(bk.png.split(",")[1], "base64"));
    // a one-sided poster stays one page
    const po = await ev(async () => { const x = await window.PCAgent.act({ do: "editor_design", spec: { kind: "poster", title: "One side 350", background: { color: "#222222" }, layers: [{ type: "text", text: "HELLO", x: 0.1, y: 0.1, size: 0.08 }] } }); await new Promise((r) => setTimeout(r, 300)); return { ok: x.ok, n: window.imageEditorInstance.E.pages.count(), pages: JSON.parse(x.result).pages }; });
    check("a poster with no back stays a single page", po.ok && po.n === 1 && po.pages.length === 1, po);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  BGI.put();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
