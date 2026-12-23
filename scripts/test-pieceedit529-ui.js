#!/usr/bin/env node
/* bitGen Studio 3.529.0 against the RUNNING app (+ a real browser): ✏ KEVIN CHANGES HIS LAST JOB - Tim (24 Dec, verbatim): "can we make him edit his last job?"
 * His real 🎯 goal (H3Goal.run, as his talk starts it) with no LLM (bitGen reads the plain changes itself) and a stand-in render. 1. he makes a flyer for
 * print. 2. "change the title … and make the price $10": the same piece, only that is different, one undo step, its PDF made again. 3. the tab closed and
 * a change made by hand before: opened from the project, the hand change stays. 4. another picture for the background. 5. "put it back". 6. the BACK of a
 * business card. 7. what he could not read is said, nothing is touched. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1100))); } };
(async () => {
  const BGI = await require("./bgikeep").snap(URL_), DTH = require("../lib/designTheme").snapshot(require("../lib/core"));
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } }), errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFUlEQVR4nGNkSPnPgA0wYRUdtBIAtnMBMRCUkpcAAAAASUVORK5CYII=", "base64"), asked = [], started = {}, pdfs = [];
  await p.route("**/api/genimage", (r) => { asked.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ json: { ok: true, id: "j529_" + asked.length } }); });
  await p.route(/\/api\/jobs\/j529_\d+$/, (r) => { const id = r.request().url().split("/").pop(); started[id] = started[id] || Date.now(); const over = Date.now() - started[id] > 2000; r.fulfill({ json: { id, status: over ? "done" : "running", mode: "image", output: over ? "p529.png" : "", outputs: over ? ["p529.png"] : [], log: [] } }); });
  await p.route("**/outputs/p529.png*", (r) => r.fulfill({ contentType: "image/png", body: PNG }));
  const ev = (fn, a) => p.evaluate(fn, a);
  const run = (goal, edit) => ev(async ([g, e]) => { const out = await Promise.race([window.H3Goal.run(g, { who: "Kevin", char: "nobody529", edit: e || null }), new Promise((r) => setTimeout(() => r("TIMEOUT"), 90000))]); const C = [...document.querySelectorAll(".goalcard")].pop(); return { out, steps: [...C.querySelectorAll(".gstep")].map((x) => x.innerText) }; }, [goal, edit]);
  const texts = () => ev(() => { const E = window.imageEditorInstance.E; return { name: E.S.name, bgi: E.S.bgiName, n: E.S.layers.length, undo: E.S.undo.length, T: Object.fromEntries(E.S.layers.filter((l) => l.type === "text").map((l) => [l.name, { s: l.text.str, z: l.text.size, c: l.text.color, y: l.text.y }])), shapes: E.S.layers.filter((l) => l.type === "shape").map((l) => l.name) }; });
  const last = async () => { const j = await ev(async () => (await (await fetch("/api/design/pieces")).json()).pieces); return j[0]; };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Goal && window.PCDesign && window.PCPieceEdit && window.mountImageEditor, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    await ev(() => { ensureComfyReady = async () => true; comfyPreflight = async () => null; refreshJobs = async () => {}; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; const s = document.getElementById("styleSel"); if (!s.value) { s.add(new Option("s529", "s529")); s.value = "s529"; } });   // eslint-disable-line no-undef
    const r1 = await run('A5 flyer for print, bold, title "MARKET DAY 529", "Sat 20 Dec 9am - 2pm", $5, tigerart.com.au'), t1 = await texts(), P1 = await last();
    check("he makes a flyer for print, and it is on record: its file, for print, its size, its words", /Done/.test(r1.out) && P1 && /MARKET DAY 529 flyer.*\.bgi/.test(P1.bgi) && P1.print && P1.size === "148 × 210 mm" && P1.texts.some((t) => t.text === "MARKET DAY 529"), [r1.out, P1]);
    const pdf = (r) => (/print PDF: (.+?\.pdf)/.exec(r.steps.join("\n")) || [])[1]; if (pdf(r1)) pdfs.push(pdf(r1));
    const E1 = { id: P1.id, bgi: P1.bgi, title: P1.title, print: true, changes: 'change the title to "NIGHT MARKET" and make the price $10' };
    const r2 = await run("Change it", E1), t2 = await texts();
    check("'change the title to NIGHT MARKET and make the price $10': the SAME piece, those two and nothing else", /Done/.test(r2.out) && t2.bgi === t1.bgi && t2.n === t1.n && t2.T.Title.s === "NIGHT MARKET" && t2.T.Price.s === "$10" && t2.T.Subtitle.s === t1.T.Subtitle.s && t2.T.Subtitle.y === t1.T.Subtitle.y && t2.T.Footer.s === t1.T.Footer.s && t2.T.Title.c === t1.T.Title.c, [r2, t1, t2]);
    check("…the card says what changed, and its print PDF is made again (3 steps)", r2.steps.length === 3 && /“MARKET DAY 529” → “NIGHT MARKET”/.test(r2.steps[0]) && /“\$5” → “\$10”/.test(r2.steps[0]) && !!pdf(r2), r2.steps); if (pdf(r2)) pdfs.push(pdf(r2));
    check("…it is his last job again, with the new words on record", (await last()).texts.some((t) => t.text === "NIGHT MARKET"));
    // a change by hand, the tab closed after a save, then "make the title bigger"
    await ev(async () => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Footer"); E.structOp("by hand", () => { L.text = Object.assign({}, L.text, { str: "see you there" }); E.D ? E.D.rasterize(L) : window.PCDoc.rasterize(L); }); await E.bgi.save(); E.docs.closeNow(E.docs.live()); });
    const r3 = await run("Change it", Object.assign({}, E1, { changes: "make the title bigger, remove the price", print: false })), t3 = await texts();
    check("the tab closed: opened from the project; the title bigger (or as big as there is room for), the price and its badge out, your own change by hand still there", /Done/.test(r3.out) && t3.bgi === t1.bgi && (t3.T.Title.z > t2.T.Title.z || /as big as the page has room/.test(r3.steps[0])) && !t3.T.Price && !t3.shapes.includes("Price badge") && t3.T.Footer.s === "see you there" && r3.steps.length === 1, [r3.steps, t3]);
    const before = asked.length, op = await ev(async () => { const E = window.imageEditorInstance.E, v = await window.PCPieceEdit.view(E), r = await window.PCPieceEdit.apply(E, [{ layer: 1, picture: "a night market with paper lanterns 529" }, { add: { type: "text", name: "Phone", text: "0400 000 000", x: 0.1, y: 0.82, w: 0.8, size: 0.03, font: "Arial", color: "#ffffff", align: "center" } }]); const w = await window.PCDesign.settled(E, { ms: 30000 }); return { back: v.layers[0], r, left: w.left.length, lost: w.lost.length, px: Array.from(E.S.layers[0].canvas.getContext("2d").getImageData(900, 30, 1, 1).data), has: E.S.layers.some((x) => x.name === "Phone"), undo: E.S.undo.length }; });
    check("another picture for the background: asked for once, into the Background; a new line added", op.back.back && asked.length === before + 1 && /paper lanterns/.test(asked[asked.length - 1].prompt || "") && !op.left && !op.lost && op.px[2] > 150 && op.has, op);
    await p.waitForTimeout(2500);
    const r4 = await run("Change it", Object.assign({}, E1, { changes: "make the footer red", print: false })), t4 = await texts(), r5 = await run("Change it", Object.assign({}, E1, { changes: "put it back", print: false })), t5 = await texts();
    check("'put it back': the piece as it was before the last change", t4.T.Footer.c === "#d7263d" && t5.T.Footer.c !== "#d7263d" && t5.T.Title.s === "NIGHT MARKET" && t5.bgi === t1.bgi && /Done/.test(r5.out), [r4.steps, r5.steps, t4.T.Footer, t5.T.Footer]);
    // a card's back
    await run('business card for print for "Tim 529", artist, tigerart.shop, classic'); const P6 = await last();
    const r6 = await run("Change it", { id: P6.id, bgi: P6.bgi, title: P6.title, print: true, changes: "change tigerart.shop to tigerart.com.au" }), c6 = await ev(async () => { const E = window.imageEditorInstance.E, v = await window.PCPieceEdit.view(E); return { pages: v.pages, web: v.layers.filter((l) => /tigerart/.test(l.text || "")).map((l) => [l.page, l.text]), mm: [v.wmm, v.hmm] }; }); if (pdf(r6)) pdfs.push(pdf(r6));
    check("a business card: the words changed on the Front and on the BACK, still 90 × 55 mm", c6.pages.join() === "Front,Back" && c6.web.length === 2 && c6.web.every((w) => /tigerart\.com\.au/.test(w[1])) && c6.web.some((w) => w[0] === "Back") && c6.mm.join() === "90,55" && /90 × 55 mm/.test(r6.steps.join()), [c6, r6.steps]);
    const t7 = await texts(), r7 = await run("Change it", { id: P6.id, bgi: P6.bgi, title: P6.title, changes: "make it feel more like a summer evening" }), t8 = await texts();
    check("what cannot be read without a model is said, and the piece is not touched", /Not finished/.test(r7.out) && /could not work out what to change/.test(r7.steps.join()) && JSON.stringify(t7.T) === JSON.stringify(t8.T), [r7, t8]);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  for (const f of new Set(pdfs)) { try { fs.unlinkSync(path.join(__dirname, "..", "projects", "default", "dtp", f)); } catch (e) { /* gone */ } }
  BGI.put(); DTH.put();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
