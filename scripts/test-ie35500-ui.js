#!/usr/bin/env node
/* bitGen Studio 3.55.0 against the RUNNING app (+ a real browser): ✨ the editor assistant + ✏ visual markup - a loop drawn
 * with the real mouse, what the LLM is sent, a stand-in plan run through the editor (a filter, an adjustment layer, ✨
 * remove at the markup, a command), ↶ Undo all, the plan shown first, the quick bar's ask box, the Command Palette's ✨ Ask
 * row, and the real route answering when no LLM runs. No Playwright = SKIP. */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.assist, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await p.waitForFunction(() => !H3Busy.activity().length, null, { timeout: 30000 }).catch(() => {});
    const px = (x, y) => ev(([x, y]) => Array.from(window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data.slice(0, 3)), [x, y]);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(200, 120, "assist.png", (g) => { g.fillStyle = "#606060"; g.fillRect(0, 0, 200, 120); g.fillStyle = "#ff0000"; g.fillRect(10, 10, 10, 10); }); E.setTool("paint"); });
    check("Edit ▸ ✨ Assistant… and the quick bar's ✨ ask box are there", await ev(() => !!window.imageEditorInstance.E.ui.CMD.get("edit.assistant") && !!document.getElementById("pcQbAsk")));

    /* ---- ✏ visual markup: a loop drawn with the real mouse (the Brush underneath must not paint) */
    await ev(() => window.imageEditorInstance.E.ui.run("edit.assistant")); await p.waitForTimeout(300);
    await p.click("#paMark"); await p.waitForTimeout(150);
    const r = await ev(() => { const b = document.getElementById("ieCanvas").getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }; });
    const at = (x, y) => [r.l + (x + 0.5) * r.w / 200, r.t + (y + 0.5) * r.h / 120];
    const pts = Array.from({ length: 33 }, (_, i) => [140 + 25 * Math.cos(i / 32 * 2 * Math.PI), 60 + 25 * Math.sin(i / 32 * 2 * Math.PI)]);
    const [x0, y0] = at(...pts[0]); await p.mouse.move(x0, y0); await p.mouse.down();
    for (const q of pts.slice(1)) { const [x, y] = at(...q); await p.mouse.move(x, y, { steps: 2 }); }
    await p.mouse.up(); await p.waitForTimeout(200);
    const mk = await ev(() => { const E = window.imageEditorInstance.E, m = E.assist.markMask(0); return { has: E.assist.hasMark(), inside: m && m[60 * 200 + 140], outside: m && m[60 * 200 + 30], pic: Array.from(E.flatten().getContext("2d").getImageData(140, 60, 1, 1).data.slice(0, 3)), undo: E.S.undo.length }; });
    check("🖊 Mark: a loop drawn round a place is filled in as the markup (inside on, outside off); the picture itself is untouched", mk.has && mk.inside === 255 && !mk.outside && mk.pic.join() === "96,96,96" && mk.undo === 0, mk);
    await p.click("#paMark");                                     // marking off

    /* ---- a request: what is sent, a stand-in plan run through the editor */
    let sent = null, calls = 0;
    await p.route("**/api/imageedit/assist", async (rt) => {
      calls++; sent = JSON.parse(rt.request().postData() || "{}");
      await new Promise((ok) => setTimeout(ok, 1200));
      rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, reply: "Brighter, warmer, that thing gone, and flipped.", steps: [
        { filter: "light", params: { exposure: 1 } }, { adjust_layer: "photofilter", params: { density: 60 } }, { ai: "remove", prompt: "", where: "markup" }, { cmd: "image.fliph" }, { cmd: "layer.nosuch" }] }) });
    });
    await ev(() => { const E = window.imageEditorInstance.E; window.__ai = []; window.__aiKeep = E.runAI; E.runAI = async (o) => { window.__ai.push({ mode: o.mode, n: o.mask ? o.mask.length : 0, inside: o.mask ? o.mask[60 * 200 + 140] : null, far: o.mask ? o.mask[60 * 200 + 20] : null, label: o.label }); }; });
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.fill("#paIn", "brighter and warmer, remove this, then flip it");
    await p.press("#paIn", "Enter");
    await p.waitForTimeout(800);
    const thinking = await ev(() => { const el = document.getElementById("h3Activity"); return el && !el.hidden ? el.textContent : ""; });
    await p.waitForFunction(() => { const l = window.imageEditorInstance.E.assist.log(); return l.length && l[l.length - 1].done.length && l[l.length - 1].done.every(Boolean); }, null, { timeout: 20000 });
    await p.waitForTimeout(200);
    const res = await ev(() => { const E = window.imageEditorInstance.E, l = E.assist.log(), e = l[l.length - 1], A = E.S.layers.find((x) => x.type === "adjust"); E.runAI = window.__aiKeep;
      return { done: e.done, reply: e.reply, adj: A ? { kind: A.adj.kind, d: A.adj.params.density } : null, ai: window.__ai, u: E.S.undo.length, logHtml: document.getElementById("paLog").textContent.slice(-300) }; });
    check("what the LLM is sent: what you asked, the picture (size, layers, the markup), the commands, the filters with their settings, the layer kinds",
      sent && sent.ask === "brighter and warmer, remove this, then flip it" && sent.state.w === 200 && sent.state.markup === true && sent.state.layers.length === 1 && sent.commands.some((c) => c.id === "image.fliph") && !sent.commands.some((c) => /^view\./.test(c.id))
      && sent.filters.some((f) => f.id === "light" && f.params.some((q) => q.id === "exposure" && q.min === -5)) && sent.adjust.includes("photofilter"), sent && { ask: sent.ask, state: sent.state, n: sent.commands.length });
    check("the activity pill while it thinks", /assistant is thinking/.test(thinking), thinking);
    check("the steps run in order, each said in the panel: ✓ Light, ✓ a Photo Filter layer (density 60), ✓ ✨ remove at the MARKUP, ✓ flip; ✗ an unknown command",
      res.done.slice(0, 4).every((d) => d === "✓") && /^✗/.test(res.done[4]) && res.adj && res.adj.kind === "photofilter" && res.adj.d === 60 && res.ai.length === 1 && res.ai[0].mode === "remove" && res.ai[0].inside === 255 && !res.ai[0].far && res.ai[0].n === 24000, res);
    const after = { red: await px(185, 15), bright: await px(100, 100) };
    check("…the picture changed: brighter, and flipped (the red square now on the right)", after.red[0] > 200 && after.bright[0] > 110, after);
    await p.click("#paUndo"); await p.waitForTimeout(300);
    const und = await ev(() => ({ u: window.imageEditorInstance.E.S.undo.length, layers: window.imageEditorInstance.E.S.layers.length }));
    const back = await px(15, 15);
    check("↶ Undo all: everything the request did is taken back", und.u === u0 && und.layers === 1 && back[0] > 200, { und, back, u0 });

    /* ---- the plan shown first (Run straight away off), then ▶ Run */
    await ev(() => { const c = document.getElementById("paAuto"); c.checked = false; c.dispatchEvent(new Event("change")); window.imageEditorInstance.E.runAI = async () => {}; });
    await ev(() => window.imageEditorInstance.E.assist.ask("brighter")); await p.waitForTimeout(300);
    const shown = await ev(() => ({ run: !!document.querySelector("#paLog [data-run]"), u: window.imageEditorInstance.E.S.undo.length }));
    check("Run straight away off: the plan is listed with ▶ Run and nothing has changed yet", shown.run && shown.u === u0, shown);
    await p.click("#paLog [data-run]"); await p.waitForTimeout(800);
    check("▶ Run runs it", await ev(() => window.imageEditorInstance.E.S.undo.length) > u0);
    await ev(() => { const c = document.getElementById("paAuto"); c.checked = true; c.dispatchEvent(new Event("change")); window.imageEditorInstance.E.assist.undoAll(); });   // runAI stays a stand-in (a real ✨ run would keep the assistant busy until it renders)

    /* ---- the quick bar's ask box and the Command Palette's ✨ Ask row */
    const c0 = calls;
    await p.fill("#pcQbAsk", "add a vignette"); await p.press("#pcQbAsk", "Enter"); await p.waitForTimeout(1800);
    check("the quick bar's ✨ ask box sends what you typed to the assistant", calls === c0 + 1 && sent.ask === "add a vignette", { calls, ask: sent && sent.ask });
    await p.waitForTimeout(400);
    await ev(() => window.imageEditorInstance.E.ui.palette()); await p.waitForTimeout(200);
    await p.fill("#pdQ", "make the sky more dramatic"); await p.waitForTimeout(150);
    const row = await ev(() => { const r2 = document.getElementById("pdAsk"); return r2 && r2.style.display !== "none" ? r2.textContent : ""; });
    await p.press("#pdQ", "Control+Enter"); await p.waitForTimeout(1800);
    check("Command Palette: '✨ Ask the assistant: …' under the list; Ctrl+Enter sends it (the palette closes)", /Ask the assistant: make the sky more dramatic/.test(row) && sent.ask === "make the sky more dramatic" && !(await ev(() => !!document.getElementById("pdQ"))), { row, ask: sent && sent.ask });
    await p.unroute("**/api/imageedit/assist");
    await ev(() => { window.imageEditorInstance.E.runAI = window.__aiKeep; });

    /* ---- the real route with no LLM running here: it says so */
    await p.waitForTimeout(400);
    const real = await ev(async () => { const e = await window.imageEditorInstance.E.assist.ask("make it brighter"); return e ? { err: e.err, steps: e.steps.length } : null; });
    check("the real route (no LLM running in this sandbox): the panel says the LLM did not answer, nothing changes", real && /LLM|did not answer|running/i.test(real.err) && real.steps === 0, real);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
