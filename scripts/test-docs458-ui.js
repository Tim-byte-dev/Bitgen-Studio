#!/usr/bin/env node
/* bitGen Studio 3.458.0 against the RUNNING app (+ a real browser). Tim (19 Dec): "remove the view buttons from the document (gallery docker)
 * icons, clicking the icon will open the pdf viewer. add editing tools to the pdf viewer so user can edit pdf on the fly, make the document
 * icon the same as the type of document, add an x to the bottom right corner to remove the document from gallery (stays in assets until
 * deleted from assets). the filename minus extension will be under the picture in the icon box. Also when designer creates something save
 * as .bgi file if working in image editor so i can work on it later."
 *   1 Gallery ▸ Documents: icon boxes (the type's icon, the name without its extension, ✕ in the bottom right corner, no view buttons)
 *   2 ✕ = out of the Gallery, the file stays; Assets ▸ Docs lists it (↩ back into the Gallery); 🗑 there = into the recycle bin
 *   3 the PDF viewer's ✏ Edit: T text typed on the page, 🖍 highlight, ▭ box, ⬜ white-out, ✎ pen, 🖼 picture, ↶ undo - 💾 Save writes them
 *     INTO the PDF (real text - read back by pdf.js), the old version in the recycle bin; ↻ turn / ＋ blank / 🗑 delete a page; text on a
 *     turned page lands where it was put; 💾 Copy… asks a name (the app's own box); ✕ with changes asks first
 *   4 the designer's piece kept as a .bgi (a name of its own the second time), listed in Documents with a BGI icon, opens in the image editor
 * Screenshots /tmp/docs458-*.png */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, ".."), URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
/** a real PDF: n pages of A4 with a line of text each */
function pdf(n) {
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${Array.from({ length: n }, (_, i) => `${4 + i * 2} 0 R`).join(" ")}] /Count ${n} >>`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  for (let i = 0; i < n; i++) { const s = `BT /F1 36 Tf 72 700 Td (Page ${i + 1} - bitGen) Tj ET`; objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); }
  let out = "%PDF-1.4\n"; const off = [];
  objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  let cur = "default"; try { cur = (await (await fetch(URL_ + "api/projects")).json()).current || "default"; } catch (e) { /* default */ }
  const core = require(path.join(ROOT, "lib", "core.js")), PD = core.projDir(cur), T = "UI458 " + process.pid, made = [];
  const put = (folder, name, buf) => { const d = path.join(PD, folder); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, name); fs.writeFileSync(f, buf); made.push(f); return f; };
  const binHas = (stem) => { try { return fs.readdirSync(path.join(PD, "recycle_bin")).filter((n) => n.startsWith(stem)); } catch (e) { return []; } };
  const docx = put("docs", T + " notes.docx", Buffer.from("PK\u0003\u0004 not a real docx"));
  { const t = Date.now() / 1000 - 60; fs.utimesSync(docx, t, t); }
  const flyer = put("dtp", T + " flyer.pdf", pdf(2));
  const png = path.join("/tmp", "docs458-blue.png"); execSync(`ffmpeg -y -v error -f lavfi -i color=c=0x2040e0:s=120x80 -frames:v 1 "${png}"`);
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => { errs.push("native dialog: " + d.message()); d.dismiss().catch(() => {}); });
  const answers = []; await p.route("**/api/agent/answer", (r) => { try { answers.push(JSON.parse(r.request().postData() || "{}")); } catch (e) { /* fine */ } r.fulfill({ json: { ok: true } }); });
  const ev = (f, a) => p.evaluate(f, a);
  const tile = (name) => p.locator(`#gallery .gdoc[data-name="${name}"]`);
  /** a page's point (its own units) on the screen */
  const scr = async (n, x, y) => { const r = await ev((nn) => { const e = document.querySelector(`#pdfvBody .pg[data-n="${nn}"]`), B = document.getElementById("pdfvBody"); let b = e.getBoundingClientRect(); const v = B.getBoundingClientRect(); if (b.top < v.top || b.bottom > v.bottom) { e.scrollIntoView({ block: "start" }); b = e.getBoundingClientRect(); } return { l: b.left, t: b.top, w: b.width, h: b.height }; }, n); return [r.l + x * r.w / 595, r.t + y * r.h / 842]; };
  const drag = async (n, x1, y1, x2, y2) => { const a = await scr(n, x1, y1), c = await scr(n, x2, y2); await p.mouse.move(a[0], a[1]); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(a[0] + (c[0] - a[0]) * i / 6, a[1] + (c[1] - a[1]) * i / 6); await p.mouse.up(); await p.waitForTimeout(120); };
  const tool = async (t) => { await p.locator(`#pdfvTools [data-tool="${t}"]`).click(); await p.waitForTimeout(80); };
  const noteOk = async (yes) => { await p.waitForFunction(() => document.getElementById("notedlg") && document.getElementById("notedlg").open, null, { timeout: 5000 }); await p.locator(yes ? "#note_ok" : "#note_cancel").click(); await p.waitForTimeout(250); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3GalDocs && window.H3PdfView && window.H3AppTools, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { for (const id of ["rdock", "assetsdock"]) { const d = document.getElementById(id); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone(id, Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === id)); if (d && d.classList.contains("collapsed")) toggleCollapse(id); } });
    // a floating panel another test left open (the 💬 LLM chat …) is not part of this test - out of the way of the dockers
    await ev(() => document.querySelectorAll(".secfloat").forEach((e) => { e.style.display = "none"; }));
    // ---- 1 the icon boxes
    await p.locator('.gtabs button[data-gtab="docs"]').click();
    await p.waitForFunction((t) => document.querySelector(`#gallery .gdoc[data-name="${t} flyer.pdf"]`) && document.querySelector(`#gallery .gdoc[data-name="${t} notes.docx"]`), T, { timeout: 8000 });
    const boxes = await ev((t) => [t + " flyer.pdf", t + " notes.docx"].map((n) => { const e = document.querySelector(`#gallery .gdoc[data-name="${n}"]`), x = e.querySelector(".gx"), r = e.getBoundingClientRect(), xr = x.getBoundingClientRect(), ic = e.querySelector(".gi").getBoundingClientRect(), gn = e.querySelector(".gn").getBoundingClientRect();
      return { label: e.querySelector(".gi text").textContent, band: e.querySelector(".gi rect").getAttribute("fill"), gn: e.querySelector(".gn").textContent, btns: [...e.querySelectorAll("button")].map((b) => b.textContent), xRight: r.right - xr.right, xBottom: r.bottom - xr.bottom, nameUnder: gn.top >= ic.bottom - 1 }; }), T);
    check("1 icon boxes: a PDF icon (red band, 'PDF') and a DOCX icon (blue, 'DOCX') - the type's own", boxes[0].label === "PDF" && boxes[0].band === "#d23b30" && boxes[1].label === "DOCX" && boxes[1].band === "#2f6fd8", boxes);
    check("…the name without its extension UNDER the picture", boxes[0].gn === T + " flyer" && boxes[1].gn === T + " notes" && boxes.every((x) => x.nameUnder), boxes.map((x) => [x.gn, x.nameUnder]));
    check("…no view / slides buttons - only ✕, in the bottom right corner", boxes.every((x) => x.btns.join() === "✕" && x.xRight >= 0 && x.xRight < 8 && x.xBottom >= 0 && x.xBottom < 8), boxes.map((x) => [x.btns, x.xRight, x.xBottom]));
    await p.screenshot({ path: "/tmp/docs458-gallery.png" });
    // ---- 2 ✕ = out of the Gallery, still in Assets ▸ Docs; ↩ back; 🗑 = the recycle bin
    await tile(T + " notes.docx").locator(".gx").click(); await p.waitForTimeout(400);
    const listed = (await (await fetch(URL_ + "api/documents")).json()).files.map((f) => f.name), all = (await (await fetch(URL_ + "api/documents?all=1")).json()).files.find((f) => f.name === T + " notes.docx");
    check("2 ✕ takes it out of the Gallery - the file stays (listed for Assets, marked hidden)", (await tile(T + " notes.docx").count()) === 0 && !listed.includes(T + " notes.docx") && fs.existsSync(docx) && all && all.hidden === true, { listed: listed.length, all });
    await p.locator('#assettabs button[data-atab="docs"]').click();
    await p.waitForFunction((t) => document.querySelector(`#assetDocs .gdoc[data-name="${t} notes.docx"]`), T, { timeout: 8000 });
    const ad = await ev((t) => { const e = document.querySelector(`#assetDocs .gdoc[data-name="${t} notes.docx"]`); return { hid: e.classList.contains("hid"), btns: [...e.querySelectorAll("button")].map((b) => b.textContent), pdf: !!document.querySelector(`#assetDocs .gdoc[data-name="${t} flyer.pdf"]`), shown: document.querySelector('[data-apane="docs"]').classList.contains("active") }; }, T);
    check("…Assets ▸ Docs lists every document - the one out of the Gallery marked, with ↩ and 🗑", ad.shown && ad.hid && ad.btns.join() === "↩,🗑" && ad.pdf, ad);
    await p.locator(`#assetDocs .gdoc[data-name="${T} notes.docx"] .gb`).click();
    await p.waitForFunction((t) => document.querySelector(`#gallery .gdoc[data-name="${t} notes.docx"]`), T, { timeout: 8000 }).catch(() => {});
    check("…↩ puts it back in the Gallery", (await tile(T + " notes.docx").count()) === 1);
    await p.waitForFunction((t) => { const e = document.querySelector(`#assetDocs .gdoc[data-name="${t} notes.docx"]`); return e && !e.classList.contains("hid"); }, T, { timeout: 8000 }).catch(() => {});
    const bin0 = binHas(T + " notes").length;
    await p.locator(`#assetDocs .gdoc[data-name="${T} notes.docx"] .gx`).click();
    if (await ev(() => document.getElementById("notedlg").open)) await p.locator("#note_ok").click();
    await p.waitForTimeout(600);
    check("…🗑 in Assets deletes it - into the project's recycle bin (gone from both lists)", !fs.existsSync(docx) && binHas(T + " notes").length === bin0 + 1 && (await ev((t) => !document.querySelector(`#assetDocs .gdoc[data-name="${t} notes.docx"]`), T)), { exists: fs.existsSync(docx), bin: binHas(T + " notes") });
    // ---- 3 the PDF viewer's editing tools
    await tile(T + " flyer.pdf").click();
    await p.waitForFunction(() => window.H3PdfView.state().pages === 2 && window.H3PdfView.state().drawn >= 1, null, { timeout: 15000 });
    await p.locator("#pdfvEdit").click();
    check("3 a click on the icon opens the viewer; ✏ Edit shows the tools", await ev(() => !document.getElementById("pdfvTools").hidden && window.H3PdfView.state().editing), await ev(() => window.H3PdfView.state()));
    for (let i = 0; i < 4; i++) await p.locator("#pdfvOut").click();   // the whole page on the screen
    await p.waitForTimeout(400);
    await p.locator("#pdfvColor").evaluate((e) => { e.value = "#000000"; e.dispatchEvent(new Event("input", { bubbles: true })); });
    await p.locator("#pdfvSize").fill("24");
    await tool("text"); { const a = await scr(1, 80, 300); await p.mouse.click(a[0], a[1]); }
    await p.waitForSelector("textarea.pdfvType", { timeout: 3000 });
    await p.keyboard.type("Hello bitGen 458"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    await tool("hl"); await drag(1, 70, 400, 300, 430);
    await tool("box"); await drag(1, 320, 400, 500, 480);
    await tool("white"); await drag(1, 60, 100, 520, 160);
    await tool("pen"); await drag(1, 80, 600, 300, 650);
    // the app's own file dialog (static/filedialog.js) stands in for the browser's on a local page - the browser's here, to hand it the file
    await ev(() => { if (window.FileDialog) window.FileDialog.enabled = false; });
    const fc = p.waitForEvent("filechooser", { timeout: 5000 }); await tool("img"); await (await fc).setFiles(png); await p.waitForTimeout(500);
    await ev(() => { if (window.FileDialog) window.FileDialog.enabled = true; });
    await drag(1, 350, 600, 470, 680);
    await tool("pen"); await drag(1, 100, 700, 200, 720);
    let st = await ev(() => window.H3PdfView.state());
    await p.keyboard.press("Control+z"); await p.waitForTimeout(100);
    const st2 = await ev(() => window.H3PdfView.state());
    check("…T text typed on the page, 🖍 highlight, ▭ box, ⬜ white-out, ✎ pen, 🖼 picture - each a mark; ↶ Ctrl+Z takes the last one back", st.marks === 7 && st2.marks === 6 && st2.dirty && /●/.test(await p.locator("#pdfvTitle").textContent()), { st, st2 });
    await p.screenshot({ path: "/tmp/docs458-edit.png" });
    const bin1 = binHas(T + " flyer").length;
    await p.locator("#pdfvWrite").click();
    await p.waitForFunction(() => !window.H3PdfView.state().dirty && window.H3PdfView.state().pages === 2, null, { timeout: 15000 });
    await p.waitForTimeout(900);
    const saved = fs.readFileSync(flyer);
    const read = await ev(async (u) => { const L = window.pdfjsLib, d = await L.getDocument({ data: new Uint8Array(await (await fetch(u)).arrayBuffer()) }).promise, pg = await d.getPage(1), tc = await pg.getTextContent(); return tc.items.map((i) => i.str).join(" "); }, `/api/documents/file?folder=dtp&name=${encodeURIComponent(T + " flyer.pdf")}`);
    check("…💾 Save writes them INTO the PDF: the typed words are real text in it (read back), the old version in the recycle bin", /Hello bitGen 458/.test(read) && saved.length > 900 && binHas(T + " flyer").length === bin1 + 1, { read, size: saved.length, bin: binHas(T + " flyer") });
    const px = await ev(() => { const c = document.querySelector('#pdfvBody .pg[data-n="1"] canvas'), k = c.width / 595, g = c.getContext("2d"), at = (x, y) => Array.from(g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data);
      return { white: at(90, 135), hl: at(150, 415), box: at(320, 440), img: at(410, 630), pen: at(80, 600), plain: at(560, 800) }; });
    check("…and drawn on the page after it reloads: white-out covers the old line, the highlight is yellow, the box's line, the picture",
      px.white[0] > 245 && px.white[1] > 245 && px.white[2] > 245 && px.hl[0] > 200 && px.hl[1] > 190 && px.hl[2] < 200 && px.box[0] < 90 && px.img[2] > 180 && px.img[0] < 90 && px.plain[0] > 245, px);
    // the pages: turn page 2, a blank page after it, delete it again; text on the turned page
    await ev(() => { document.querySelector('#pdfvBody .pg[data-n="2"]').scrollIntoView({ block: "start" }); }); await p.waitForTimeout(300);
    await p.locator("#pdfvRot").click(); await p.waitForFunction(() => window.H3PdfView.state().rot.join() === "0,90", null, { timeout: 10000 }).catch(() => {});
    st = await ev(() => window.H3PdfView.state());
    check("…↻ turns the page in front (page 2 now a quarter turn)", st.rot.join() === "0,90" && st.dirty, st);
    await p.locator("#pdfvAdd").click(); await p.waitForFunction(() => window.H3PdfView.state().pages === 3, null, { timeout: 10000 }).catch(() => {});
    const p3 = (await ev(() => window.H3PdfView.state())).pages;
    await p.locator("#pdfvDel").click(); await noteOk(true);
    await p.waitForFunction(() => window.H3PdfView.state().pages === 2, null, { timeout: 10000 }).catch(() => {});
    check("…＋ adds a blank page after it, 🗑 deletes the page in front (asked first, in the app's own box)", p3 === 3 && (await ev(() => window.H3PdfView.state().pages)) === 2);
    // text on the turned page (it shows 842 wide x 595 high now)
    const rr = await ev(() => { const e = document.querySelector('#pdfvBody .pg[data-n="2"]'); e.scrollIntoView({ block: "start" }); const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }; });
    await tool("text"); await p.mouse.click(rr.l + 100 * rr.w / 842, rr.t + 300 * rr.h / 595);
    await p.waitForSelector("textarea.pdfvType", { timeout: 3000 }); await p.keyboard.type("TURNED"); await p.keyboard.press("Enter");
    await p.locator("#pdfvWrite").click();
    await p.waitForFunction(() => !window.H3PdfView.state().dirty, null, { timeout: 15000 }); await p.waitForTimeout(1200);
    const turned = await ev(() => { document.querySelector('#pdfvBody .pg[data-n="2"]').scrollIntoView({ block: "start" }); return new Promise((ok) => setTimeout(() => { const c = document.querySelector('#pdfvBody .pg[data-n="2"] canvas'), k = c.width / 842, g = c.getContext("2d");
      const dark = (x0, y0, x1, y1) => { const d = g.getImageData(Math.round(x0 * k), Math.round(y0 * k), Math.round((x1 - x0) * k), Math.round((y1 - y0) * k)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 100) n++; return n; };
      ok({ w: c.width, h: c.height, at: dark(100, 300, 230, 330), away: dark(500, 300, 630, 330), rot: window.H3PdfView.state().rot }); }, 900)); });
    check("…text put on a TURNED page lands where it was put, the right way up (dark pixels there, none beside it)", turned.rot.join() === "0,90" && turned.w > turned.h && turned.at > 60 && turned.away < 5, turned);
    // 💾 Copy… asks a name in the app's own box
    await p.locator("#pdfvCopy").click();
    await p.waitForFunction(() => document.getElementById("askdlg").open, null, { timeout: 5000 });
    await p.locator("#ask_input").fill(T + " flyer copy"); await p.locator("#ask_ok").click();
    await p.waitForFunction((t) => window.H3PdfView.state().title === t + " flyer copy.pdf", T, { timeout: 15000 }).catch(() => {});
    const copyF = path.join(PD, "dtp", T + " flyer copy.pdf"); if (fs.existsSync(copyF)) made.push(copyF);
    check("…💾 Copy… asks the name (the app's own box) and saves a copy beside it - the viewer now on the copy", fs.existsSync(copyF) && (await ev(() => window.H3PdfView.state().target.name)) === T + " flyer copy.pdf");
    // ✕ with changes asks first
    await tool("pen"); await drag(1, 100, 760, 200, 780);
    await p.locator("#pdfvClose").click(); await noteOk(false);
    const still = await ev(() => document.getElementById("pdfvDlg").open);
    await p.locator("#pdfvClose").click(); await noteOk(true);
    check("…✕ with unsaved changes asks first (Cancel keeps it open, OK closes)", still && !(await ev(() => document.getElementById("pdfvDlg").open)));
    // ---- 4 the designer's piece kept as a .bgi
    const SPEC = { kind: "poster", title: T + " design", background: { gradient: { stops: ["#101820", "#203040"] } }, layers: [{ type: "text", name: "Title", text: "KEPT", x: 0.1, y: 0.4, w: 0.8, size: 0.1, color: "#f59e2c", align: "center" }] };
    const run = async (id) => { await ev((a) => window.H3AppTools.run({ id: a.id, action: { do: "editor_design", spec: a.spec } }), { id, spec: SPEC }); for (let i = 0; i < 80 && !answers.find((x) => x.id === id); i++) await p.waitForTimeout(250); const a = answers.find((x) => x.id === id) || {}; try { return JSON.parse(a.result || "{}"); } catch (e) { return {}; } };
    const r1 = await run("d458a"), r2 = await run("d458b");
    for (const r of [r1, r2]) if (r.bgi) made.push(path.join(PD, "bgi", r.bgi));
    check("4 the designer's piece is kept as a .bgi in the project (Tim's \"so i can work on it later\"); the next one never over it", r1.bgi === T + " design.bgi" && r2.bgi === T + " design 2.bgi" && fs.existsSync(path.join(PD, "bgi", r1.bgi)) && fs.existsSync(path.join(PD, "bgi", r2.bgi)), { r1: r1.bgi, r2: r2.bgi });
    // its AI picture lands later -> the .bgi is saved again, complete
    await ev(() => { window.generateFrom = async () => {}; });
    const r3 = await ev(async (a) => { const s = JSON.parse(JSON.stringify(a.spec)); s.title = a.t + " late"; s.background.prompt = "a calm teal sea at dawn, no text " + a.t;
      await window.H3AppTools.run({ id: "d458c", action: { do: "editor_design", spec: s } }); return s.background.prompt; }, { spec: SPEC, t: T });
    for (let i = 0; i < 80 && !answers.find((x) => x.id === "d458c"); i++) await p.waitForTimeout(250);
    const lateF = path.join(PD, "bgi", T + " late.bgi"); if (fs.existsSync(lateF)) made.push(lateF);
    const m0 = fs.existsSync(lateF) ? fs.statSync(lateF).mtimeMs : 0, b0 = fs.existsSync(lateF) ? fs.readFileSync(lateF) : Buffer.alloc(0);
    await ev((prompt) => { const E = window.imageEditorInstance.E, c = document.createElement("canvas"); c.width = 300; c.height = 200; const g = c.getContext("2d"); for (let i = 0; i < 300; i += 3) { g.fillStyle = "hsl(" + i + ",70%,50%)"; g.fillRect(i, 0, 3, 200); } window.PCDesign.takeGenerated(E, { text: prompt }, c); }, r3);
    await p.waitForTimeout(3500);
    const m1 = fs.existsSync(lateF) ? fs.statSync(lateF).mtimeMs : 0, b1 = fs.existsSync(lateF) ? fs.readFileSync(lateF) : Buffer.alloc(0);
    check("…a piece whose AI picture comes later is saved again when it is in (the .bgi complete)", m0 > 0 && m1 > m0 && b1.length > 1000 && !b1.equals(b0), { m0, m1, sz0: b0.length, sz1: b1.length });
    await ev(() => { document.getElementById("gallery").dataset.gtab = ""; refreshGallery(); });
    await p.waitForFunction((t) => document.querySelector(`#gallery .gdoc[data-name="${t} design.bgi"]`), T, { timeout: 8000 }).catch(() => {});
    const bg = await ev((t) => { const e = document.querySelector(`#gallery .gdoc[data-name="${t} design.bgi"]`); return e ? { label: e.querySelector(".gi text").textContent, gn: e.querySelector(".gn").textContent } : null; }, T);
    check("…Gallery ▸ Documents lists it with a BGI icon", bg && bg.label === "BGI" && bg.gn === T + " design", bg);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(400, 300, "something else", (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 400, 300); }); });
    await tile(T + " design.bgi").click();
    await p.waitForFunction((t) => { const E = window.imageEditorInstance && window.imageEditorInstance.E; return E && E.S && E.S.bgiName === t + " design.bgi"; }, T, { timeout: 15000 }).catch(() => {});
    const op = await ev(() => { const S = window.imageEditorInstance.E.S; return { name: S.bgiName, w: S.w, h: S.h, layers: S.layers.map((l) => l.name) }; });
    check("…a click opens it in the image editor to work on (its layers back)", op.name === T + " design.bgi" && op.w === 1754 && op.layers.includes("Title"), op);
    check("no page errors, no native dialogs", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  for (const f of made) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
  try { for (const n of fs.readdirSync(path.join(PD, "recycle_bin"))) if (n.startsWith(T)) fs.unlinkSync(path.join(PD, "recycle_bin", n)); } catch (e) { /* none */ }
  try { const hf = path.join(PD, "documents-hidden.json"), m = JSON.parse(fs.readFileSync(hf, "utf8")); for (const k of Object.keys(m)) if (k.includes(T)) delete m[k]; fs.writeFileSync(hf, JSON.stringify(m, null, 1)); } catch (e) { /* none */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
