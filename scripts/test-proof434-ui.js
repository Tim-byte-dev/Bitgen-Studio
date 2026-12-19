#!/usr/bin/env node
/* bitGen Studio 3.434.0 against the RUNNING app (+ a real browser): 🎨 KEVIN'S FIRST JOB - a poster for print, end to end, through the same
 * bridge the 🎯 goal uses (H3AppTools.run -> the image editor's agent). Tim (17 Dec, verbatim): "lets do search by meaning first, then kevins
 * first job". 1. editor_design builds an A3 poster with things a designer would catch: a footer far too small, a title hanging off the left
 * edge, dark grey text on a dark background, and the price Tim gave left out. 2. editor_proof (with Tim's words) fixes the size, the edge and
 * the contrast itself and reports the missing "$20". 3. the missing price added (editor_layer text), proofed again: ready. 4. editor_print_pdf
 * -> a real PDF in the project's dtp folder (A3, 3 mm bleed, crop marks, CMYK), opened from its link. Nothing printed. */
"use strict";
const fs = require("fs");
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
const POSTER = { kind: "poster", title: "Jazz Night 434", background: { gradient: { angle: 180, stops: ["#0f1424", "#1b1f33"] } }, layers: [
  { type: "text", name: "Title", text: "JAZZ NIGHT", x: -0.04, y: 0.2, w: 0.7, size: 0.09, font: "Inter", weight: 800, color: "#e8b04a", align: "left" },
  { type: "text", name: "Date & place", text: "Friday 14 March · 8 pm · The Blue Room", x: 0.1, y: 0.55, w: 0.8, size: 0.03, font: "Inter", color: "#2a2d3a", align: "center" },
  { type: "text", name: "Footer", text: "Tickets at the door", x: 0.1, y: 0.88, w: 0.8, size: 0.006, font: "Inter", color: "#f4efe6", align: "center" }] };
const WORDS = ["Jazz Night", "14 March", "The Blue Room", "$20"];
(async () => {
  const BGI = await require("./bgikeep").snap(process.env.H3_URL || "http://127.0.0.1:8311/");   // 3.458.0: the .bgi files the designs make go again
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const answers = []; await p.route("**/api/agent/answer", (r) => { try { answers.push(JSON.parse(r.request().postData() || "{}")); } catch (e) { /* fine */ } r.fulfill({ json: { ok: true } }); });
  const ev = (fn, a) => p.evaluate(fn, a);
  const ask = async (id, action) => { await ev((x) => window.H3AppTools.run(x), { id, action }); for (let i = 0; i < 120; i++) { const a = answers.find((x) => x.id === id); if (a) return a; await p.waitForTimeout(250); } return {}; };
  const res = (a) => { try { return JSON.parse(a.result || "{}"); } catch (e) { return {}; } };
  let pdfName = "";
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3AppTools && window.PCDesign && window.mountImageEditor, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    const d1 = await ask("p434a", { do: "editor_design", spec: POSTER });
    await p.waitForFunction(() => window.PCProof && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.S.w === 1754, null, { timeout: 15000 });
    check("1. editor_design: an A3 poster (1754 × 2480 at 150 dpi) with its three text layers", d1.ok === true && (await ev(() => window.imageEditorInstance.E.S.layers.filter((L) => L.type === "text").length)) === 3, d1);
    const pr = await ask("p434b", { do: "editor_proof", opts: { words: WORDS, safeMm: 5, minPt: 9, bleedMm: 3, fix: true } }), r1 = res(pr);
    const kinds = (r1.issues || []).map((x) => x.kind + (x.fixed ? "+" : "-")).sort();
    check("2. editor_proof: the tiny footer made bigger, the title moved inside the safe zone, the dark text given an outline + shadow - all FIXED", ["contrast+", "safe+", "size+"].every((k) => kinds.includes(k)), r1.issues);
    check("…and the missing price reported, not invented (\"$20\" - still to fix)", (r1.issues || []).some((x) => x.kind === "words" && !x.fixed && /"\$20"/.test(x.what)) && r1.ok === false, r1.issues);
    const st = await ev(() => { const S = window.imageEditorInstance.E.S, L = (n) => S.layers.find((x) => x.name === n); return { footer: L("Footer").text.size, titleBox: window.PCProof.alphaBox(L("Title").canvas, 2), stroke: (L("Date & place").styles && L("Date & place").styles.stroke && L("Date & place").styles.stroke.on) ? L("Date & place").styles.stroke.color : "" }; });
    check("…in the document: the footer 19 px+ (9 pt at 150 dpi), the title starts at 29 px+ (5 mm) from the left, the dark grey line has a LIGHT outline", st.footer >= 19 && st.titleBox.x >= 28 && st.stroke === "#ffffff", st);
    const add = await ask("p434c", { do: "editor_layer", action: "text", text: "$20", x: 1400, y: 300, size: 90, font: "Inter", color: "#e8b04a" });
    const pr2 = await ask("p434d", { do: "editor_proof", opts: { words: WORDS, fix: true } }), r2 = res(pr2);
    check("3. the price added (editor_layer text), proofed again: nothing left to fix - the outline counts, so the contrast is not fixed a second time", add.ok === true && r2.ok === true && !(r2.issues || []).length, [add.ok, r2]);
    const pf = await ask("p434e", { do: "editor_print_pdf", opts: { name: "Jazz Night 434 - print", bleedMm: 3 } }), r3 = res(pf);
    pdfName = r3.file || "";
    check("4. editor_print_pdf: saved in the dtp folder - A3 (297 × 420 mm), 3 mm bleed", pf.ok === true && /Jazz Night 434 - print.*\.pdf$/.test(r3.file || "") && r3.page && r3.page.wmm === 297 && r3.page.hmm === 420 && r3.bleedMm === 3, r3);
    const head = await ev(async (u) => { const r = await fetch(u); const t = new Uint8Array(await r.arrayBuffer()); return { ok: r.ok, magic: String.fromCharCode(...t.slice(0, 5)), size: t.length }; }, r3.url);
    check("…its link opens a real PDF; the export made it print-ready (bleed + trim boxes, crop marks) in CMYK with 3 mm (8.5 pt) bleed", head.ok && head.magic === "%PDF-" && head.size > 1000 && r3.printReady === true && r3.cmyk === true && Math.abs(r3.bleedPt - 8.5) < 0.2, [head, r3]);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  if (pdfName) {
    const f = path.join(__dirname, "..", "projects", "default", "dtp", pdfName);
    // the fonts as a print shop's RIP sees them: an .otf (CFF) font embedded whole, not a broken subset (poppler, when it is installed)
    const cp = require("child_process"), has = (c) => { try { cp.execFileSync("which", [c], { stdio: "ignore" }); return true; } catch (e) { return false; } };
    if (fs.existsSync(f) && has("pdffonts") && has("pdftotext")) {
      const fonts = cp.execFileSync("pdffonts", [f]).toString(), r = cp.spawnSync("pdftotext", [f, "-"]), err = String(r.stderr || "");
      check("…its fonts are embedded and valid (no 'may be invalid' / 'couldn't create a font'), its words readable", /Inter/.test(fonts) && !/\bno\s+no\s+no\b/.test(fonts) && !/invalid|Couldn't create a font/i.test(err) && /JAZZ NIGHT/.test(String(r.stdout)) && /\$20/.test(String(r.stdout)), [fonts, err.slice(0, 400)]);
    } else console.log("NOTE: poppler not installed here - the font check skipped");
    try { fs.unlinkSync(f); } catch (e) { /* left in the dtp folder */ }
  }
  BGI.put();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
