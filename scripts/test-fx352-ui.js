#!/usr/bin/env node
/* bitGen Studio 3.352.0 in a REAL browser: Tim's own case - a landscape Background, a cats picture set as the 🪟 mosaic, a click on the
 * Background: the stained glass goes on its OWN FX layer, the landscape shows through the panes and completely where a pane is out (not the
 * cats); an effect made on a layer before is moved to an FX layer by a click; a jigsaw's FX layer hides its layer and carries its drop
 * shadow; the 💬 LLM chat's 🎭 list - right-click a character: ✏ edit it, 🧭 Use Prompt Docker LLM, 🧠 beside the box. */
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
  const C = require("../lib/characters"), NAME = "Specialist Fx" + process.pid;
  C.writeProfile(Object.assign(C.blank(NAME), { persona: "A stained glass expert." }));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a), settle = () => p.waitForTimeout(450);
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.H3QpWho && window.H3LLMChat, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(700);
    // ---- Tim's case: the landscape is the Background, the cats are the 🪟 mosaic picture
    await ev(() => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "fx352-window.png", (g) => { g.fillStyle = "#10c040"; g.fillRect(0, 0, 600, 400); });
      E.setActive(0); E.setTool("puzzle"); E.renderOptions();
      [...document.querySelectorAll("#kxOpts [data-pzl]")].find((x) => x.dataset.pzl === "glass").click();
      const cats = document.createElement("canvas"); cats.width = 600; cats.height = 400; const cg = cats.getContext("2d"); cg.fillStyle = "#e02020"; cg.fillRect(0, 0, 300, 400); cg.fillStyle = "#2020e0"; cg.fillRect(300, 0, 300, 400);
      E.puzzle.mosaicFromImage(cats, "cats.png");
    }); await settle();
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 150, 200)); await settle();
    const a = await ev((u0) => { const E = window.imageEditorInstance.E, N = E.layer(), bg = E.S.layers.find((x) => x.name === "Background"), pz = E.puzzle.of(N);
      return { names: E.S.layers.map((x) => x.name), active: N.name, bgShown: bg.visible, bgPz: !!E.puzzle.of(bg), src: pz && pz.src === bg.id, mos: pz && /^Mosaic picture/.test(pz.mosaicName), undo: E.S.undo.length - u0, opt: document.querySelector("#kxOpts [data-pzh]") && document.querySelector("#kxOpts [data-pzh]").selectedOptions[0].textContent }; }, u0);
    check("a click on the landscape: the 🪟 stained glass on its OWN FX layer over it (one undo step) - the Background left as it was and SHOWN under it; Behind says so",
      a.names.join("|") === "Mosaic picture - cats.png|Background|Background - stained glass" && a.active === "Background - stained glass" && a.bgShown && !a.bgPz && a.src && a.mos && a.undo === 1 && /"Background" \(shown under it\)/.test(a.opt), a);
    const r = await ev(() => { const E = window.imageEditorInstance.E, N = E.layer(), g = E.puzzle.genOf(N), big = g.pieces.filter((x) => x.area > 1500);
      const left = big.find((x) => x.cx < 220 && x.cy > 120 && x.cy < 280) || big[0], right = big.find((x) => x.cx > 400 && x.cy > 120 && x.cy < 280) || big[big.length - 1];
      E.puzzle.put(N, { removed: [left.id], glass: 75 });
      const px = (x, y) => Array.from(E.flatten().getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data);
      const hole = px(left.cx, left.cy), pane = px(right.cx, right.cy), bg = E.S.layers.find((x) => x.name === "Background"); bg.visible = false; const paneAlone = px(right.cx, right.cy); bg.visible = true;
      return { hole, pane, paneAlone }; });
    check("a pane taken out shows the LANDSCAPE completely - not the cats", Math.abs(r.hole[0] - 0x10) < 12 && Math.abs(r.hole[1] - 0xc0) < 12 && Math.abs(r.hole[2] - 0x40) < 12, r.hole);
    check("…a pane is the cats' colour (the mosaic - blue on the right) with the landscape showing through it (hide the landscape and the pane changes)", r.pane[2] > r.pane[0] && r.pane[1] - r.paneAlone[1] > 20, r);
    const sw = await ev(() => { const E = window.imageEditorInstance.E, N = E.layer(), bg = E.S.layers.find((x) => x.name === "Background"); E.puzzle.put(N, { hole: "clear" }, false, "below"); const off = bg.visible; E.puzzle.put(N, { hole: "picture" }, false, "pic"); return { off, on: bg.visible }; });
    check("Behind: 🏞 the layers below it hides the Background, 🖼 the picture shows it again (still the same FX layer)", sw.off === false && sw.on === true, sw);
    // ---- an effect made ON a layer before (3.351.0 and earlier): a click moves it to an FX layer
    const old = await ev(() => { const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "fx352-old.png", (g) => { g.fillStyle = "#10c040"; g.fillRect(0, 0, 600, 400); });
      const bg = E.S.layers[0]; E.puzzle.apply(bg, { look: "glass", rows: 3, cols: 4, removed: [] }); E.setActive(0); E.setTool("puzzle"); E.renderOptions();
      return { before: !!E.puzzle.of(bg), n: E.S.layers.length }; });
    const g0 = await ev(() => { const E = window.imageEditorInstance.E, g = E.puzzle.genOf(E.layer()); return [g.pieces[0].cx, g.pieces[0].cy]; });
    await ev((g0) => window.imageEditorInstance.E.tools.puzzle.down({}, g0[0], g0[1]), g0); await settle();
    const mv = await ev(() => { const E = window.imageEditorInstance.E, N = E.layer(), bg = E.S.layers.find((x) => x.name === "Background"), pz = E.puzzle.of(N);
      return { names: E.S.layers.map((x) => x.name), bgPz: !!E.puzzle.of(bg), bgShown: bg.visible, src: pz && pz.src === bg.id, rows: pz && pz.rows, removed: pz && pz.removed.length, msg: (document.querySelector(".pc-status, #ieStatus, .statusmsg") || {}).textContent || "" }; });
    check("a click on a layer that still has the effect ON it: moved to its own FX layer (the same settings), the layer back as it was and shown - no piece taken out by that click",
      old.before && mv.names.join("|") === "Background|Background - stained glass" && !mv.bgPz && mv.bgShown && mv.src && mv.rows === 3 && mv.removed === 0, { old, mv });
    // ---- 🧩 a jigsaw: its layer hidden under it (the holes show what is below), its drop shadow drawn by the FX layer
    const jg = await ev(() => { const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "fx352-jig.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Photo", 600, 400, "pixel"), lg = L.canvas.getContext("2d"); lg.fillStyle = "#2040d0"; lg.fillRect(100, 50, 400, 300);
      L.styles = { shadow: Object.assign({}, E.D.STYLE_DEFAULTS.shadow, { on: true }) }; E.addLayer(L, "photo"); E.setActive(E.S.layers.indexOf(L)); E.setTool("puzzle"); E.renderOptions();
      [...document.querySelectorAll("#kxOpts [data-pzl]")].find((x) => x.dataset.pzl === "pieces").click(); return true; }); await settle();
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 300, 200)); await settle();
    const j = await ev(() => { const E = window.imageEditorInstance.E, N = E.layer(), L = E.S.layers.find((x) => x.name === "Photo");
      return { name: N.name, hidden: L.visible === false, shadow: !!(N.styles.shadow && N.styles.shadow.on), photoShadow: !!(L.styles.shadow && L.styles.shadow.on), photoPz: !!E.puzzle.of(L) }; });
    check("🧩 a jigsaw on its own FX layer: \"Photo\" hidden under it and unchanged (its own drop shadow kept), the FX layer draws a copy of the shadow", jg && j.name === "Photo - puzzle" && j.hidden && j.shadow && j.photoShadow && !j.photoPz, j);
    // ---- 💬 the LLM chat's 🎭 list
    await ev(() => { window.imageEditorInstance.E.setFull(false); if (!window.H3LLMChat.isOpen()) window.H3LLMChat.toggle(true); }); await p.waitForTimeout(600);
    await ev(() => window.H3LLMChat.fillWho(true)); await p.waitForTimeout(500);
    const box = await p.$("#qpWho"); await box.click(); await p.waitForTimeout(500);
    const pop = await ev((n) => { const P = document.getElementById("qpWhoPop"); if (!P) return null; const rows = [...P.querySelectorAll("[data-who]")]; return { rows: rows.map((r) => r.dataset.who), more: !!P.querySelector(`[data-more="${n}"]`), last: rows.slice(-2).map((r) => r.dataset.who) }; }, NAME);
    check("a click on 🎭 opens OUR list: 💬 the assistant, the characters each with a ⋯ beside its name, ＋ new and ⤓ import last", pop && pop.rows[0] === "" && pop.rows.includes(NAME) && pop.more && pop.last.join() === "__new,__import", pop);
    const row = await p.$(`#qpWhoPop [data-who="${NAME}"]`); await row.click({ button: "right" }); await p.waitForTimeout(800);
    const ctx = await ev(() => { const M = document.getElementById("qpWhoCtx"); return M ? { edit: !!M.querySelector('[data-act="edit"]'), llm: [...M.querySelectorAll("[data-llm]")].map((x) => x.dataset.llm), text: M.textContent } : null; });
    check("right-click the name: ✏ Edit <name>… and its LLM list - 🧭 Use Prompt Docker LLM first", ctx && ctx.edit && ctx.llm[0] === "@prompt" && new RegExp("Edit " + NAME).test(ctx.text) && /Use Prompt Docker LLM/.test(ctx.text), ctx);
    await p.click('#qpWhoCtx [data-llm="@prompt"]'); await p.waitForTimeout(600);
    const mind = await ev(async (n) => (await fetch("/api/characters/mind?name=" + encodeURIComponent(n))).json(), NAME);
    check("…🧭 picked: saved with the character (llm_prompt)", mind.llm_prompt === true, mind);
    await box.click(); await p.waitForTimeout(400); await p.click(`#qpWhoPop [data-who="${NAME}"] span`); await p.waitForTimeout(800);
    const pick = await ev(() => ({ who: window.H3LLMChat.state().who, llmShown: !document.getElementById("qpLlm").hidden, llm: document.getElementById("qpLlm").value, first: document.getElementById("qpLlm").options[0] && document.getElementById("qpLlm").options[0].textContent, pop: !!document.getElementById("qpWhoPop") }));
    check("a click on the name: it answers now, the list closes, 🧠 beside the box shows its LLM (🧭 Use Prompt Docker LLM)", pick.who === NAME && pick.llmShown && pick.llm === "@prompt" && /Use Prompt Docker LLM/.test(pick.first) && !pick.pop, pick);
    await box.click({ button: "right" }); await p.waitForTimeout(600);
    const ctx2 = await ev(() => !!document.querySelector('#qpWhoCtx [data-act="edit"]'));
    await ev(() => { const v = document.getElementById("chList"); if (window.bgCharacters && window.bgCharacters.refresh) return window.bgCharacters.refresh(); return v; }); await p.waitForTimeout(1500);
    await p.click('#qpWhoCtx [data-act="edit"]').catch(() => {}); await p.waitForTimeout(1200);
    const dlg = await ev(() => { const d = document.getElementById("chDlg"); return { open: !!(d && d.open), title: (document.getElementById("chDlgTitle") || {}).textContent }; });
    check("right-click the 🎭 box itself (the one answering): ✏ Edit opens the character's dialog for it", ctx2 && dlg.open && dlg.title === "Edit " + NAME, dlg);
    await ev(() => { const d = document.getElementById("chDlg"); if (d && d.open) d.close(); window.H3LLMChat.setWho(""); if (window.H3LLMChat.isOpen()) window.H3LLMChat.toggle(false); });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  try { C.remove(NAME); } catch (e) { /* fine */ }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
