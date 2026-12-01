#!/usr/bin/env node
/* bitGen Studio 3.72.0 against the RUNNING app (+ a real browser): SCRIPTS (pcscripts.js, lib/editorScripts.js) -
 * IMAGE-EDITOR-GAP Round 4 item 14. The routes (save / list / read / delete, a bad name refused); File ▸ 📜 Scripts…
 * opens the panel (the examples listed); a script typed and ▶ Run (Ctrl+Enter): bg.newLayer + bg.fill (a red square -
 * the pixels checked), bg.text, bg.layer(...).opacity / rename, bg.filter (invert), bg.select, bg.pixel, bg.commands,
 * await bg.run (a command), bg.log in the output, the steps counted; ↶ Undo the run takes them all back; an error says
 * its line; 💾 Save keeps it in the project, it lists, loads and 🗑 deletes. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "zz test script " + process.pid;
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    /* the routes */
    const bad = await fetch(URL_ + "api/editor-scripts/one?name=" + encodeURIComponent("../.."), { method: "POST", body: "x" });
    check("a name that is no name is refused (400)", bad.status === 400);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.scripts, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(400, 300, "script.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 400, 300); }); });
    const menu = await ev(() => { const E = window.imageEditorInstance.E, f = E.ui.MENUS.find(([n]) => n === "File"); return { inFile: !!f && f[1].includes("file.scripts"), key: E.ui.CMD.get("file.scripts").key }; });
    check("File ▸ 📜 Scripts… (Alt+Shift+Ctrl+J)", menu.inFile && menu.key === "Alt+Shift+Ctrl+J", menu);
    await ev(() => window.imageEditorInstance.E.ui.run("file.scripts")); await p.waitForTimeout(500);
    const pan = await ev(() => { const d = document.getElementById("pcScripts"); return d ? { ex: [...d.querySelectorAll("#scList option")].filter((o) => o.value.startsWith("e:")).length, ids: ["scCode", "scRun", "scSave", "scDel", "scUndo", "scRef", "scOut"].every((id) => d.querySelector("#" + id)) } : null; });
    check("the panel: the code box, Run / Save / Delete / Undo the run / API, the examples listed", pan && pan.ex >= 4 && pan.ids, pan);
    const SCRIPT = [
      'const d = bg.doc(); bg.log("doc", d.w, d.h);',
      'const L = bg.newLayer("Red"); bg.fill("#ff0000", { x: 50, y: 50, w: 100, h: 80 });',
      'bg.text("Hi", { x: 200, y: 100, size: 40, color: "#0000ff" });',
      'bg.layer("Red").opacity(50); bg.layer("Red").rename("Red square");',
      'bg.select(0, 0, 400, 300); bg.deselect();',
      'bg.log("pixel", bg.pixel(100, 90).join(","));',
      'bg.log("commands", bg.commands("duplicate").length > 0);',
      'bg.layer("Red square").select(); await bg.run("layer.dup");',
      'bg.log("layers", bg.layers().map((l) => l.name).join("|"));',
    ].join("\n");
    await ev((code) => { const t = document.getElementById("scCode"); t.value = code; t.focus(); }, SCRIPT);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.keyboard.press("Control+Enter");
    await p.waitForFunction(() => /done in|✖/.test(document.getElementById("scOut").textContent), null, { timeout: 15000 });
    const o1 = await ev(() => ({ out: document.getElementById("scOut").textContent, layers: window.imageEditorInstance.E.S.layers.map((l) => l.name), undo: window.imageEditorInstance.E.S.undo.length, undoBtn: !document.getElementById("scUndo").disabled,
      red: (() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === "Red square"), d = L.canvas.getContext("2d").getImageData(100, 90, 1, 1).data; return [d[0], d[1], d[2], d[3], Math.round(L.opacity * 100)]; })() }));
    check("Ctrl+Enter runs it: no error, the output logged (doc 400 300, the commands found)", /doc 400 300/.test(o1.out) && /commands true/.test(o1.out) && /✔ done in/.test(o1.out) && !/✖/.test(o1.out), o1.out);
    check("bg.newLayer + bg.fill: a red square on a new layer; bg.layer().opacity / rename", o1.red.join() === "255,0,0,255,50" , o1.red);
    check("bg.text, await bg.run(\"layer.dup\"): a text layer and a copy of the red layer", o1.layers.includes("Hi") && o1.layers.filter((n) => /^Red square/.test(n)).length === 2, o1.layers);
    check("bg.pixel: the picture's colour through the layers (red at 50 % over white)", /pixel 255,12[6-9],12[6-9],255/.test(o1.out), o1.out);
    const steps = o1.undo - u0;
    check("the run counted its undo steps (" + steps + "); ↶ Undo the run is on", /\d+ undo steps/.test(o1.out) && steps >= 6 && o1.undoBtn, { steps, out: o1.out });
    await ev(() => document.getElementById("scUndo").click()); await p.waitForTimeout(200);
    const o2 = await ev(() => ({ layers: window.imageEditorInstance.E.S.layers.map((l) => l.name), undo: window.imageEditorInstance.E.S.undo.length }));
    check("↶ Undo the run: every step back (only the Background left)", o2.undo === u0 && o2.layers.length === 1, o2);
    // an error says its line
    await ev(() => { const t = document.getElementById("scCode"); t.value = 'bg.log("one");\nbg.nothingHere();'; document.getElementById("scRun").click(); });
    await p.waitForFunction(() => /✖/.test(document.getElementById("scOut").textContent), null, { timeout: 10000 });
    const err = await ev(() => document.getElementById("scOut").textContent);
    check("an error: ✖ with its message and line 2", /✖ .*nothingHere.*line 2/.test(err), err);
    // save / list / load / delete
    await ev((n) => { document.getElementById("scName").value = n; document.getElementById("scCode").value = 'bg.log("saved one");'; document.getElementById("scSave").click(); }, NAME);
    await p.waitForFunction((n) => [...document.querySelectorAll("#scList option")].some((o) => o.value === "s:" + n), NAME, { timeout: 8000 });
    const listed = await (await fetch(URL_ + "api/editor-scripts")).json(), one = await (await fetch(URL_ + "api/editor-scripts/one?name=" + encodeURIComponent(NAME))).json();
    check("💾 Save: kept in the project (listed, read back)", listed.scripts.some((s) => s.name === NAME) && one.text === 'bg.log("saved one");', { one });
    await ev(() => { document.getElementById("scCode").value = ""; const s = document.querySelector("select#scList"), o = [...document.querySelectorAll("#scList option")].find((x) => x.value.startsWith("s:zz test")); s.value = o.value; s.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(300);
    check("picking it in the list loads it", await ev(() => document.getElementById("scCode").value === 'bg.log("saved one");'));
    await ev(() => document.getElementById("scDel").click()); await p.waitForTimeout(400);
    const after = await (await fetch(URL_ + "api/editor-scripts")).json();
    check("🗑 deletes it", !after.scripts.some((s) => s.name === NAME));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); try { await fetch(URL_ + "api/editor-scripts/one?name=" + encodeURIComponent(NAME), { method: "DELETE" }); } catch { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
