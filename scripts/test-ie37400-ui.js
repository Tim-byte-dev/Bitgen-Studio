#!/usr/bin/env node
/* bitGen Studio 3.74.0 against the RUNNING app (+ a real browser): Variables and Data Sets (pcdatasets.js).
 * IMAGE-EDITOR-GAP Round 4 item 15 (Tim: "lets start round 4"). A name card: a picture layer "Portrait" (a grey square =
 * its box), a text "Hello {Name}!" (filled by its token), a text "Title" (a Text variable), a red "Badge" (a Visibility
 * variable); three data sets from a CSV, two pictures picked (one missing). Ticking Picture in the panel makes the
 * variable with the layer's bounds as its box; showing a data set fills the layers (one undo step, the view kept, the
 * picture fitted in the box); "as designed" puts the design back; undo / redo; a text edited while a data set shows
 * becomes the design; the export to the project (named {Name}_{#}; the missing picture reported; the document left as it
 * was) and to one PDF; the .bgi keeps the data sets and the variables. */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 }, acceptDownloads: true });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.dataSets, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(async () => {
      const E = window.imageEditorInstance.E; E.openDoc(400, 300, "card.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 400, 300); });
      const S = E.S, D = E.D;
      const P = E.makeLayer("Portrait", S.w, S.h); const pg = P.canvas.getContext("2d"); pg.fillStyle = "#808080"; pg.fillRect(20, 20, 160, 160); E.addLayer(P, "pixel", false);
      const mk = (name, str, y) => { const L = E.makeLayer(name, S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str, font: "DejaVu Sans", x: 200, y, size: 22, color: "#000000", align: "left" }); D.rasterize(L); E.addLayer(L, "text", false); return L; };
      mk("Greeting", "Hello {Name}!", 200); mk("Title", "Title", 240);
      const B = E.makeLayer("Badge", S.w, S.h); const bg = B.canvas.getContext("2d"); bg.fillStyle = "#ff0000"; bg.fillRect(300, 20, 60, 60); E.addLayer(B, "pixel", false);
      E.dataSets.importText("Name,Job Title,Photo,Show Badge\nAnn,Chef,C:\\team\\red.PNG,yes\nBob,Cook,blue.png,no\nCara,Boss,missing.png,1\n", "team.csv");
      const pic = (w, h, col, name) => new Promise((ok) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = col; g.fillRect(0, 0, w, h); c.toBlob((bl) => ok(new File([bl], name, { type: "image/png" })), "image/png"); });
      E.dataSets.addPictures([await pic(100, 50, "#ff0000", "red.png"), await pic(50, 100, "#0000ff", "blue.png")]);
      S.active = S.layers.indexOf(P); E.renderLayersPanel(); E.ui.props();
    });
    await ev(() => window.imageEditorInstance.E.ui.run("image.vardefine")); await p.waitForTimeout(200);
    const menus = await ev(() => { const E = window.imageEditorInstance.E, im = E.ui.MENUS.find(([n]) => n === "Image")[1], fm = E.ui.MENUS.find(([n]) => n === "File")[1]; const sub = im.find((x) => x && x.label === "Variables"); return { sub: sub && sub.items, file: fm.includes("file.exportdatasets"), ctx: E.ui.layerCtxItems.includes("layer.variables"), panel: !!document.getElementById("pcDataSets"), rows: document.querySelectorAll("#dsTable input[data-r]").length }; });
    check("Image ▸ Variables ▸ 📊 Define… / Data Sets…, File ▸ Data Sets as Files…, right-click ▸ 📊 Variables…; the panel shows the 3 × 4 table", menus.sub && menus.sub.join() === "image.vardefine,image.datasets" && menus.file && menus.ctx && menus.panel && menus.rows === 12, menus);
    await ev(() => { const q = (id) => document.getElementById(id); q("dsPic").value = "Photo"; q("dsPicOn").checked = true; q("dsPicOn").dispatchEvent(new Event("change")); });
    await p.waitForTimeout(150);
    const pv = await ev(() => { const E = window.imageEditorInstance.E, P = E.S.layers.find((l) => l.name === "Portrait"); return { vars: P.vars, props: !!document.getElementById("ppVars"), probs: document.getElementById("dsProblems").textContent }; });
    check("ticking Picture (column Photo): the variable made, its box = the layer's pixels (20, 20, 160, 160), Properties shows 📊; the missing picture flagged", pv.vars && pv.vars.picture === "Photo" && pv.vars.box.join() === "20,20,160,160" && pv.vars.fit === "fit" && pv.props && /1 picture not among.*missing\.png/.test(pv.probs), pv);
    await ev(() => { const E = window.imageEditorInstance.E, L = (n) => E.S.layers.find((l) => l.name === n); E.dataSets.setVars(L("Title"), { text: "job title" }); E.dataSets.setVars(L("Badge"), { visible: "Show Badge" }); });
    const at = (n, x, y) => ev(([n, x, y]) => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === n); return Array.from(L.canvas.getContext("2d").getImageData(x, y, 1, 1).data); }, [n, x, y]);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = (n) => S.layers.find((l) => l.name === n); return { g: L("Greeting").text.str, t: L("Title").text.str, badge: L("Badge").visible !== false, cur: S.dataSets.cur, undo: S.undo.length, zoom: S.zoom, panX: S.panX, sel: document.getElementById("dsCur").value }; });
    await ev(() => { const E = window.imageEditorInstance.E; E.S.zoom = 0.77; E.S.panX = 33; E.applyView(); });
    const s0 = await st();
    const r1 = await ev(() => window.imageEditorInstance.E.dataSets.show(0));
    const s1 = await st();
    check("data set 1: \"Hello Ann!\" (the token), Title = Chef (the variable), the badge shown - one undo step, the view kept", s1.g === "Hello Ann!" && s1.t === "Chef" && s1.badge && s1.cur === 0 && s1.undo === s0.undo + 1 && s1.zoom === 0.77 && s1.panX === 33 && s1.sel === "0" && r1.errors.length === 0, { s0, s1, r1 });
    const c1 = await at("Portrait", 100, 100), c1o = await at("Portrait", 100, 40);
    check("its picture (red.png from the path C:\\team\\red.PNG, 100 × 50) fitted in the 160 box: red in the middle, cleared above it", c1[0] === 255 && c1[2] === 0 && c1[3] === 255 && c1o[3] === 0, { c1, c1o });
    await p.click("#dsNext"); await p.waitForTimeout(300);
    const s2 = await st(), c2 = await at("Portrait", 100, 100), c2s = await at("Portrait", 50, 100);
    check("▶ data set 2: Bob / Cook, the badge hidden (\"no\"), blue.png (50 × 100) fitted - blue in the middle, cleared at the side", s2.g === "Hello Bob!" && s2.t === "Cook" && !s2.badge && s2.cur === 1 && c2[2] === 255 && c2[0] === 0 && c2s[3] === 0, { s2, c2, c2s });
    await ev(() => { const s = document.getElementById("dsCur"); s.value = "-1"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const s3 = await st(), c3 = await at("Portrait", 100, 100);
    check("— as designed —: the texts, the badge and the grey picture back", s3.g === "Hello {Name}!" && s3.t === "Title" && s3.badge && s3.cur === -1 && c3[0] === 128 && c3[3] === 255, { s3, c3 });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    const s4 = await st(), c4 = await at("Portrait", 100, 100);
    await ev(() => window.imageEditorInstance.E.redo()); await p.waitForTimeout(150);
    const s5 = await st();
    check("undo: back to data set 2 (Bob, badge hidden, blue, the list on 2); redo: as designed again", s4.g === "Hello Bob!" && !s4.badge && s4.cur === 1 && c4[2] === 255 && s5.g === "Hello {Name}!" && s5.cur === -1, { s4, c4, s5 });
    await ev(async () => { const E = window.imageEditorInstance.E, G = E.S.layers.find((l) => l.name === "Greeting"); await E.dataSets.show(0); G.text.str = "Hi {Name} :)"; E.D.rasterize(G); await E.dataSets.show(1); });
    const s6 = await st(); await ev(() => window.imageEditorInstance.E.dataSets.show(-1)); const s7 = await st();
    check("a text edited while a data set shows becomes the design: \"Hi Bob :)\" for data set 2, \"Hi {Name} :)\" as designed", s6.g === "Hi Bob :)" && s7.g === "Hi {Name} :)", { s6: s6.g, s7: s7.g });
    const before = await st(), cb = await at("Portrait", 100, 100);
    const rep = await ev(() => window.imageEditorInstance.E.dataSets.exportAll({ dest: "project", folder: "dstest", pattern: "{Name}_{#}", format: "png" }).then((r) => JSON.parse(JSON.stringify(r))));
    check("export to the project: 3 files named {Name}_{#} in batch/dstest, the missing picture reported", rep.done === 3 && rep.saved.join() === "Ann_1.png,Bob_2.png,Cara_3.png" && rep.errors.length === 1 && /missing\.png/.test(rep.errors[0]) && rep.folder === "dstest", rep);
    const after = await st(), ca = await at("Portrait", 100, 100);
    check("after the export the document is as it was (texts, badge, the grey picture, the undo history)", after.g === before.g && after.t === before.t && after.badge === before.badge && after.cur === before.cur && after.undo === before.undo && ca.join() === cb.join(), { before, after, cb, ca });
    const px = await ev(async () => {
      const list = await (await fetch("/api/batch/list?run=dstest")).json();
      const get = async (n) => { const bm = await createImageBitmap(await (await fetch("/api/batch/file/dstest/" + n)).blob()); const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const g = c.getContext("2d"); g.drawImage(bm, 0, 0); return { size: [bm.width, bm.height], badge: Array.from(g.getImageData(330, 50, 1, 1).data), pic: Array.from(g.getImageData(100, 100, 1, 1).data) }; };
      return { files: list.files.map((f) => f.name).sort(), ann: await get("Ann_1.png"), bob: await get("Bob_2.png"), cara: await get("Cara_3.png") };
    });
    check("the saved files: Ann - the badge red, the picture red; Bob - no badge (white), blue; Cara - the badge, her picture missing = the box left grey", px.files.join() === "Ann_1.png,Bob_2.png,Cara_3.png" && px.ann.size.join() === "400,300" && px.ann.badge[0] === 255 && px.ann.badge[1] === 0 && px.ann.pic[0] === 255 && px.ann.pic[2] === 0 && px.bob.badge.join() === "255,255,255,255" && px.bob.pic[2] === 255 && px.cara.badge[1] === 0 && px.cara.pic[0] === 128, px);
    const dl = p.waitForEvent("download", { timeout: 20000 });
    const rp = await ev(() => window.imageEditorInstance.E.dataSets.exportAll({ format: "pdf", pattern: "{doc} cards", from: 1, to: 2 }).then((r) => JSON.parse(JSON.stringify(r))));
    const d = await dl;
    check("one PDF of data sets 1-2: 2 pages, saved in the project and downloaded", rp.pages === 2 && rp.done === 2 && rp.saved.some((n) => /card cards.*\.pdf$/.test(n)) && /card cards\.pdf$/.test(d.suggestedFilename()), { rp, file: d.suggestedFilename() });
    const bgi = await ev(async () => {
      const E = window.imageEditorInstance.E, bytes = (await E.bgi.toBytes()).bytes; await E.dataSets.show(-1);
      E.S.dataSets = null; await E.bgi.openBytes(bytes, "card.bgi");
      const S = E.S, L = (n) => S.layers.find((l) => l.name === n);
      return { rows: S.dataSets && S.dataSets.rows.length, fields: S.dataSets && S.dataSets.fields.join(), pic: L("Portrait").vars && L("Portrait").vars.picture, title: L("Title").vars && L("Title").vars.text };
    });
    check("the .bgi keeps the data sets and the layers' variables", bgi.rows === 3 && bgi.fields === "Name,Job Title,Photo,Show Badge" && bgi.pic === "Photo" && bgi.title === "job title", bgi);
    await ev(() => { if (!document.getElementById("pcDataSets")) window.imageEditorInstance.E.dataSets.open(); document.getElementById("dsPaste").click(); }); await p.waitForTimeout(150);
    const pst = await ev(() => { const box = document.getElementById("dsPasteBox"); box.value = "Name\tJob Title\nZed\tPilot\nYan\tNurse"; box.closest(".kxdlg").querySelector(".ok").click();
      const P = document.getElementById("pcDataSets"); return { panel: !!P && P.isConnected, inKx: !!(P && P.closest(".kx")), bg: P ? getComputedStyle(P).backgroundColor : "", rows: window.imageEditorInstance.E.S.dataSets.rows.length, fields: window.imageEditorInstance.E.S.dataSets.fields.join() }; });
    check("📋 Paste (tab-separated rows): the table replaced - and the panel stays open, inside the editor's theme (an opaque background)", pst.panel && pst.inKx && pst.rows === 2 && pst.fields === "Name,Job Title" && !/rgba\(0, 0, 0, 0\)|transparent/.test(pst.bg), pst);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
