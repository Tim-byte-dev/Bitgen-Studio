#!/usr/bin/env node
/* bitGen Studio 3.323.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 📐 TITLE SHEETS + THE SHEET'S BACKGROUND -
 * a ◼ box 200 × 100 × 80: 📐 Drawing's menu ▸ ⚙ Title sheet & background opens the dialog (3 template cards with previews); the
 * architect's column + project details + a gradient, saved -> the .svg (its column, the details, the gradient) and the .pdf (an axial
 * shading - poppler sees white → blue); the details kept for the model; again: the engineering frame + a picture tiled 25 mm -> the
 * .pdf's JPEG drawn 17 × 12 times; 📄 Plans' solid pages get the frame (no background). Shots /tmp/pp3323-dlg.png, /tmp/pp3323.png. */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPTitles && window.PPDrawing && window.PPDrawOut && window.PPPrim && window.PPInspect !== undefined, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); window.PPSection.state.open = true; document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    const { execFileSync } = require("child_process"), fs = require("fs");
    execFileSync("python3", ["-c", "from PIL import Image\nim=Image.new('RGB',(64,64))\npx=im.load()\nfor y in range(64):\n  for x in range(64): px[x,y]=(210,60,40) if (x<32)==(y<32) else (40,60,210)\nim.save('/tmp/pp3323tex.png')"]);
    await ev(() => window.PPPrim.make("pr_box", { w: 200, d: 100, h: 80 })); await idle();
    const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    await pickSolid(); await p.waitForTimeout(500);
    const openMenu = async () => { await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "📐 Drawing").click()); await p.waitForTimeout(300); return ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent)); };
    const rows = await openMenu();
    check("📐 Drawing's menu: .svg / .pdf / .dxf + ⚙ Title sheet & background…", rows.length === 5 && /^⚙ Title sheet & background/.test(rows[4]), rows);
    await ev(() => [...document.querySelectorAll(".ppmenu div")].find((x) => /^⚙ Title sheet/.test(x.textContent)).click()); await p.waitForTimeout(500);
    const dlg = await ev(() => { const d = document.getElementById("ppTitlesDlg"); return d ? { cards: [...d.querySelectorAll(".pptpl")].map((c) => c.dataset.tpl + ":" + (c.querySelector("img") && c.querySelector("img").complete && c.querySelector("img").naturalWidth > 0)), on: (d.querySelector(".pptpl.on") || {}).dataset } : null; });
    check("the dialog: three template cards with their previews drawn, the strip picked (as before)", dlg && dlg.cards.join() === "strip:true,column:true,frame:true" && dlg.on && dlg.on.tpl === "strip", dlg);
    await p.click('.pptpl[data-tpl="column"]'); await p.fill("#ppTtl_project", "Riverside House"); await p.fill("#ppTtl_drawnBy", "TP"); await p.fill("#ppTtl_drawingNo", "SK-101"); await p.fill("#ppTtl_revisions", "A | 2026-12-11 | First issue");
    await p.selectOption("#ppTtlBg", "gradient"); await ev(() => { const a = document.getElementById("ppTtlC1"), b = document.getElementById("ppTtlC2"), g = document.getElementById("ppTtlAng"); a.value = "#ffffff"; a.dispatchEvent(new Event("input")); b.value = "#1f4f9f"; b.dispatchEvent(new Event("input")); g.value = "0"; g.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(400); await p.screenshot({ path: "/tmp/pp3323-dlg.png" });
    await p.click("#ppTtlSave"); await p.waitForTimeout(300);
    const stored = await ev(() => ({ g: JSON.parse(localStorage.getItem("h3.pp.titles") || "{}"), m: JSON.parse(localStorage.getItem("h3.pp.titles.model:" + H3PushPull.nameNow()) || "{}"), open: !!document.getElementById("ppTitlesDlg") }));
    check("saved: the template, drawn by and the gradient for every drawing; project / drawing no. / revisions for this model", !stored.open && stored.g.tpl === "column" && stored.g.fields.drawnBy === "TP" && stored.g.bg.kind === "gradient" && !stored.g.fields.project && stored.m.project === "Riverside House" && stored.m.drawingNo === "SK-101" && /First issue/.test(stored.m.revisions), stored);
    const get = (fmt) => ev((fmt) => { const so = H3PushPull.state.M.solids[0]; const a0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; try { const d = window.PPDrawing.save([so], null, fmt); return d instanceof Uint8Array ? Array.from(d) : d; } finally { HTMLAnchorElement.prototype.click = a0; } }, fmt);
    const svg = await get("svg");
    check("the .svg: the architect's column (NOTES, KEY PLAN, REVISIONS …) with the details, the gradient behind", /NOTES/.test(svg) && /KEY PLAN/.test(svg) && />Riverside House</.test(svg) && />SK-101</.test(svg) && />First issue</.test(svg) && />TP</.test(svg) && /<linearGradient id="bgGrad"/.test(svg) && /<g class="bg">/.test(svg), (svg || "").length);
    const pdf1 = await get("pdf"); fs.writeFileSync("/tmp/pp3323-grad.pdf", Buffer.from(pdf1)); execFileSync("qpdf", ["--check", "/tmp/pp3323-grad.pdf"], { stdio: "pipe" }); execFileSync("pdftoppm", ["-r", "15", "-png", "-singlefile", "/tmp/pp3323-grad.pdf", "/tmp/pp3323-grad"]);
    const px = (png, fx, fy) => JSON.parse(execFileSync("python3", ["-c", "import sys,json;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size;print(json.dumps(im.getpixel((int(float(sys.argv[2])*(w-1)),int(float(sys.argv[3])*(h-1))))))", png, String(fx), String(fy)], { encoding: "utf8" }));
    const gl = px("/tmp/pp3323-grad.png", 0.004, 0.01), gr = px("/tmp/pp3323-grad.png", 0.996, 0.01);
    check("the .pdf: the gradient drawn (white at the left edge, blue at the right), the column's texts in it", gl.every((v) => v > 235) && gr[2] > 140 && gr[0] < 60 && /Riverside House/.test(Buffer.from(pdf1).toString("latin1")), [gl, gr]);
    // again: the engineering frame and a picture tiled 25 mm
    await openMenu(); await ev(() => [...document.querySelectorAll(".ppmenu div")].find((x) => /^⚙ Title sheet/.test(x.textContent)).click()); await p.waitForTimeout(400);
    const kept = await ev(() => ({ project: document.getElementById("ppTtl_project").value, on: document.querySelector(".pptpl.on").dataset.tpl, bg: document.getElementById("ppTtlBg").value }));
    check("opened again: its settings as saved (column, Riverside House, gradient)", kept.project === "Riverside House" && kept.on === "column" && kept.bg === "gradient", kept);
    await p.click('.pptpl[data-tpl="frame"]'); await p.selectOption("#ppTtlBg", "texture"); await p.setInputFiles("#ppTtlFile", "/tmp/pp3323tex.png");
    await p.waitForFunction(() => /pp3323tex/.test((document.getElementById("ppTtlPick").nextElementSibling.nextElementSibling || {}).textContent || ""), null, { timeout: 10000 });
    await p.fill("#ppTtlSize", "25"); await ev(() => document.getElementById("ppTtlSize").dispatchEvent(new Event("change"))); await p.click("#ppTtlSave"); await p.waitForTimeout(300);
    const bg2 = await ev(() => { const b = JSON.parse(localStorage.getItem("h3.pp.titles")).bg; return { kind: b.kind, tile: b.tile, size: b.size, jpeg: /^data:image\/jpeg;base64,/.test(b.src), pw: b.pw }; });
    check("the picture kept as a JPEG (64 px), tiled, 25 mm", bg2.kind === "texture" && bg2.tile && bg2.size === 25 && bg2.jpeg && bg2.pw === 64, bg2);
    const pdf2 = await get("pdf"), s2 = Buffer.from(pdf2).toString("latin1");
    fs.writeFileSync("/tmp/pp3323-tex.pdf", Buffer.from(pdf2)); execFileSync("qpdf", ["--check", "/tmp/pp3323-tex.pdf"], { stdio: "pipe" }); execFileSync("pdftoppm", ["-r", "30", "-png", "-singlefile", "/tmp/pp3323-tex.pdf", "/tmp/pp3323"]);
    const a = px("/tmp/pp3323.png", 6 / 420, 4 / 297), bq = px("/tmp/pp3323.png", 18.5 / 420, 4 / 297);
    check("the .pdf: the engineering frame (TITLE, DRAWING NAME, CHECKED BY) over the picture - one JPEG drawn 17 × 12 times, red / blue every 12.5 mm",
      /\(TITLE\)/.test(s2) && /\(CHECKED BY\)/.test(s2) && (s2.match(/\/Im0 Do/g) || []).length === 204 && /\/DCTDecode/.test(s2) && a[0] > 150 && a[2] < 120 && bq[2] > 150 && bq[0] < 120, [a, bq]);
    const head = (await openMenu())[0]; await ev(() => document.querySelectorAll(".ppmenu").forEach((x) => x.remove()));
    check("the menu says the paper and the template", /A3/.test(head) && /Engineering frame/.test(head), head);
    const plan = await ev(() => { const pg = window.PPDrawing.plansPages({ date: "2026-12-11" }, [420, 297]); const P = pg[0] && pg[0].page.prims; return P ? { texts: P.filter((x) => x.t === "text").map((x) => x.str), white: P.filter((x) => x.t === "poly" && x.fill === "#ffffff").length } : null; });
    check("📄 Plans' solid page: the engineering frame's block and details, no background panels", plan && plan.texts.includes("DRAWING NAME") && plan.texts.includes("Riverside House") && plan.white === 0, plan && plan.texts.slice(0, 12));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
