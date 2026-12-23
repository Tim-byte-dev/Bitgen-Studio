#!/usr/bin/env node
/* bitGen Studio 3.528.0 against the RUNNING app (+ a real browser): 🎨 KEVIN'S AUDIT - his whole jobs, with a stand-in for the LLM (the layout) and for
 * the render (the queue's own runner, a picture that takes a few seconds). 1. A business card for print: the proof waits for the AI background, looks at
 * BOTH sides, the page is 90 × 55 mm (it was 180 × 110), the print PDF too; Ctrl+Z takes the proof's changes back. 2. An A5 landscape flyer has that
 * page. 3. The AI picture rides the queue with its own ticket (its box's shape, one picture, no reference pictures), waits behind another render, lands in
 * its layer also when another picture is in front, and a render that fails is tried once more and then said. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const CARD = { kind: "business card", title: "Card 528", background: { prompt: "soft paper texture in warm light 528", gradient: { angle: 135, stops: ["#101820", "#1d2a38"] } }, layers: [
  { type: "text", name: "Name", text: "Tim Paul", x: 0.1, y: 0.25, w: 0.8, size: 0.13, font: "Inter", weight: 700, color: "#ffffff" },
  { type: "text", name: "Contact", text: "0400 000 000", x: 0.1, y: 0.7, w: 0.8, size: 0.03, font: "Inter", color: "#c9d4dc" }],
  back: { background: { color: "#f59e2c" }, layers: [{ type: "text", name: "Website", text: "tigerart.com.au", x: 0.1, y: 0.45, w: 0.8, size: 0.028, font: "Inter", color: "#111114", align: "center" }] } };
(async () => {
  const BGI = await require("./bgikeep").snap(URL_);
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } }), errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const answers = []; await p.route("**/api/agent/answer", (r) => { try { answers.push(JSON.parse(r.request().postData() || "{}")); } catch (e) { /* fine */ } r.fulfill({ json: { ok: true } }); });
  // the render: a job that takes 3 s, then a blue picture; what was asked is kept
  const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFUlEQVR4nGNkSPnPgA0wYRUdtBIAtnMBMRCUkpcAAAAASUVORK5CYII=", "base64");
  const asked = []; let failNext = 0;
  await p.route("**/api/genimage", (r) => { const body = JSON.parse(r.request().postData() || "{}"); asked.push(body); r.fulfill({ json: { ok: true, id: "j528_" + asked.length, state: "queued" } }); });
  const started = {};
  await p.route(/\/api\/jobs\/j528_\d+$/, (r) => { const id = r.request().url().split("/").pop(); started[id] = started[id] || Date.now(); const n = +id.split("_")[1], bad = asked[n - 1] && asked[n - 1].bad528, over = Date.now() - started[id] > 3000;
    r.fulfill({ json: { id, status: over ? (bad ? "failed" : "done") : "running", state: over ? (bad ? "failed" : "done") : "running", mode: "image", output: over && !bad ? "p528.png" : "", outputs: over && !bad ? ["p528.png"] : [], log: [] } }); });
  await p.route("**/outputs/p528.png*", (r) => r.fulfill({ contentType: "image/png", body: PNG }));
  const ev = (fn, a) => p.evaluate(fn, a), res = (a) => { try { return JSON.parse(a.result || "{}"); } catch (e) { return {}; } };
  const ask = async (id, action, ms) => { ev((x) => window.H3AppTools.run(x), { id, action }).catch(() => {}); for (let i = 0; i < (ms || 60000) / 250; i++) { const a = answers.find((x) => x.id === id); if (a) return a; await p.waitForTimeout(250); } return {}; };
  const pdfs = [];
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3AppTools && window.PCDesign && window.mountImageEditor && typeof GQ !== "undefined", null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await ev(() => { ensureComfyReady = async () => true; comfyPreflight = async () => null; refreshJobs = async () => {}; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true;   // eslint-disable-line no-undef
      const s = document.getElementById("styleSel"); if (!s.value) { s.add(new Option("s528", "s528")); s.value = "s528"; }
      refs.push({ file: new File([new Uint8Array([1])], "logo.png", { type: "image/png" }), subject: 1, url: "" });   // eslint-disable-line no-undef
      const ib = document.getElementById("imgBatch"); if (ib) { if (![...ib.options || []].some((o) => o.value === "4") && ib.options) ib.add(new Option("4", "4")); ib.value = "4"; } });
    const t0 = Date.now(), d1 = await ask("k1", { do: "editor_design", spec: CARD }), tDesign = Date.now() - t0;
    const pg = await ev(() => { const E = window.imageEditorInstance.E; return E.pages.list().map((x) => ({ n: x.name, dpi: x.dpi, w: Math.round(x.wmm), h: Math.round(x.hmm) })); });
    check("a business card: Front + Back, both pages 90 × 55 mm at 300 dpi (its record said 180 × 110 mm)", d1.ok === true && pg.length === 2 && pg.every((x) => x.dpi === 300 && x.w === 90 && x.h === 55), pg);
    const pr = await ask("k2", { do: "editor_proof", opts: { words: ["Tim Paul", "0400 000 000", "tigerart.com.au"], safeMm: 5, minPt: 9, bleedMm: 3, fix: true } }), r2 = res(pr);
    check("the proof WAITS for the AI background (it is in when the proof answers), and says every picture is in", pr.ok === true && (r2.checks || []).includes("every AI picture is in") && (await ev(() => window.PCDesign.pending().length)) === 0, [tDesign, r2.checks, r2.issues]);
    const px = await ev(() => Array.from(window.imageEditorInstance.E.S.layers[0].canvas.getContext("2d").getImageData(500, 600, 1, 1).data));
    check("…its picture is in the Front's Background", px[2] > 150, px);
    check("…asked for once, in the card's shape (landscape 1.6 : 1), ONE picture whatever Basic Settings' count is, your reference pictures left out", asked.length === 1 && asked[0].batch === 1 && asked[0].width > asked[0].height && Math.abs(asked[0].width / asked[0].height - 1063 / 650) < 0.1 && !asked[0].images, asked);
    const kinds = (r2.issues || []).filter((x) => x.fixed).map((x) => x.kind + ":" + x.layer);
    check("…BOTH sides read: 4.7 pt type made 9 pt on the Front and on the Back; the website on the back is not called missing", kinds.some((k) => /^size:Contact \(Front\)/.test(k)) && kinds.some((k) => /^size:Website \(Back\)/.test(k)) && !(r2.issues || []).some((x) => x.kind === "words") && r2.page.wmm === 90, r2.issues);
    const un = await ev(() => { const E = window.imageEditorInstance.E, L = () => E.S.layers.find((x) => x.name === "Contact").text.size, a = L(), n = E.S.undo.length; E.ui.run("edit.undo"); const c = L(); E.ui.run("edit.redo"); return { a, c, d: L(), n }; });
    check("…Ctrl+Z takes the proof's changes back (and Redo brings them again)", un.c < un.a && un.d === un.a, un);
    const f1 = res(await ask("k3", { do: "editor_print_pdf", opts: { name: "Card 528 - print", bleedMm: 3 } })); if (f1.file) pdfs.push(f1.file);
    const box = await ev(async (u) => { const t = new TextDecoder("latin1").decode(await (await fetch(u)).arrayBuffer()), m = /\/TrimBox\s*\[\s*([\d.\s]+)\]/.exec(t); return m ? m[1].trim().split(/\s+/).map(Number) : null; }, f1.url || "/");
    check("the print PDF: 90 × 55 mm", f1.page && f1.page.wmm === 90 && f1.page.hmm === 55 && (!box || Math.abs((box[2] - box[0]) - 255.1) < 2), [f1, box]);
    // a flyer, A5 landscape (the server's size on the spec)
    await ask("k4", { do: "editor_design", spec: { kind: "flyer", size: [2480, 1748], page: { wmm: 210, hmm: 148, dpi: 300 }, title: "Flyer 528", background: { prompt: "a sunny market street 528" }, layers: [{ type: "text", name: "Title", text: "MARKET DAY", x: 0.1, y: 0.4, w: 0.8, size: 0.12, font: "Inter", color: "#ffffff" }] } });
    const fl = await ev(() => { const E = window.imageEditorInstance.E, x = E.pages.current(); return { w: E.S.w, h: E.S.h, wmm: x.wmm, hmm: x.hmm, o: x.orient }; });
    check("a flyer, A5 landscape: 210 × 148 mm", fl.w === 2480 && fl.h === 1748 && ((fl.wmm === 148 && fl.hmm === 210 && fl.o === "landscape") || (fl.wmm === 210 && fl.hmm === 148)), fl);
    // another picture opened before the AI background is in: it still lands in the flyer
    const away = await ev(async () => { const E = window.imageEditorInstance.E, flyer = E.docs.live(); E.openDoc(400, 300, "Other 528", (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 400, 300); }); for (let i = 0; i < 60 && window.PCDesign.pending().length; i++) await new Promise((r) => setTimeout(r, 250));
      const other = E.S.layers.length, st = E.docs.stateOf(flyer), px = Array.from(st.layers[0].canvas.getContext("2d").getImageData(20, 20, 1, 1).data); const d = E.docs.list().find((x) => x.id === flyer); return { other, px, dirty: d && d.dirty, left: window.PCDesign.pending().length }; });
    check("…its AI background lands in ITS layer while another picture is in front (which gets nothing), and the flyer is marked changed", away.left === 0 && away.other === 1 && away.px[2] > 150 && away.dirty, away);
    // a render that fails: once more, then said
    await p.unroute("**/api/genimage"); await p.route("**/api/genimage", (r) => { const body = JSON.parse(r.request().postData() || "{}"); body.bad528 = true; asked.push(body); failNext++; r.fulfill({ json: { ok: true, id: "j528_" + asked.length } }); });
    await ask("k5", { do: "editor_design", spec: { kind: "poster", title: "Poster 528", background: { prompt: "a render that will fail 528" }, layers: [{ type: "text", name: "Title", text: "FAIL", x: 0.1, y: 0.4, w: 0.8, size: 0.12, font: "Inter", color: "#ffffff" }] } });
    const r5 = res(await ask("k6", { do: "editor_proof", opts: { words: [], fix: true } }, 90000));
    check("a render that fails is tried once more, then the proof says so instead of 'still on the way' for ever", failNext === 2 && (r5.issues || []).some((x) => x.kind === "pictures" && /"Background" was not made/.test(x.what)), [failNext, r5.issues]);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  for (const f of pdfs) { try { fs.unlinkSync(path.join(__dirname, "..", "projects", "default", "dtp", f)); } catch (e) { /* gone */ } }
  BGI.put();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
