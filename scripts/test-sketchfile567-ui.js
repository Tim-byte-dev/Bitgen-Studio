#!/usr/bin/env node
/* 3.567.0 against the RUNNING app - the Sketcher's .bgs files with mouse and keys, like Tim: "when user clicks open in sketcher show an open dialog for
 * .bgs files. add save to file menu, save sketcher work as .bgs". The file itself: test-sketchfile567.js. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { execSync } = require("child_process"); let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "bgsui-")), made = [], b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1700, height: 1000 } }), errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a), W = (t) => p.waitForTimeout(t), msg = () => ev(() => document.getElementById("ppMsg").textContent), name = () => p.inputValue("#ppName"), dlg = () => p.locator(".fdlg").count(), S = () => ev(() => H3PushPull.state.M.f.length);
  const line = async (t) => { await p.click("#ppFile"); await W(200); await p.locator(".ppmenu div", { hasText: t }).first().click(); }, over = async () => { const q = await p.locator("#ppView canvas").first().boundingBox(); await p.mouse.move(q.x + q.width / 2, q.y + q.height / 2); };
  const typed = async (f) => { await p.waitForSelector(".fdlg .fd-name"); await W(500); await p.fill(".fdlg .fd-name", f); await p.click(".fdlg .fd-ok"); await W(900); }, box = async () => { await ev(() => { const h = H3PushPull, s = h.state; PPGeo.addFace(s.M, [[0, 0, 0], [1 + s.M.f.length, 0, 0], [1, 1, 0]]); s.V.setModel(s.M); h.touched(); }); await W(100); };
  try {
    await p.goto(process.env.H3_URL || "http://127.0.0.1:8311/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSketchFile && window.PPBring && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 }); await W(600);
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock"); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 }); await ev(() => document.querySelectorAll("#updCard").forEach((x) => x.remove())); await ev(() => { const s = document.createElement("style"); s.textContent = "#updCard{display:none!important}"; document.head.appendChild(s); H3PushPullFrame.toggleMaxed(true, true); }); await W(1200);
    await line("＋ New"); await W(900); made.push(await name()); await box(); await box(); const n1 = await S();
    await p.click("#ppFile"); await W(200); const items = await ev(() => [...document.querySelectorAll(".ppmenu div")].map((d) => d.textContent)); await p.keyboard.press("Escape");
    check("☰ File: Open…, Save, Save as…, the project's models, a copy in the project", ["📂 Open…", "🗂 The project's models…", "💾 Save   (Ctrl+S)", "💾 Save as…", "⧉ A copy in the project…"].every((t) => items.some((x) => x.startsWith(t))), items);

    const f1 = path.join(T, "Shed one.bgs"); await line("💾 Save   (Ctrl+S)"); await p.waitForSelector(".fdlg"); await W(500);
    const d1 = await ev(() => { const d = document.querySelector(".fdlg"); return { t: d.textContent, n: d.querySelector(".fd-name").value }; }); check("💾 Save the first time: the Save dialog for .bgs, the model's name in it", /Save the model as \.bgs/.test(d1.t) && /Sketcher model \(\*\.bgs\)/.test(d1.t) && d1.n === made[0] + ".bgs", d1);
    await typed(f1); made.push(await name()); check("the file is there; the model has the file's name", fs.existsSync(f1) && (await name()) === "Shed one" && (await msg()).includes("Shed one.bgs"), [await name(), await msg(), fs.readdirSync(T)]);
    const z1 = fs.statSync(f1).size, t1 = fs.readFileSync(f1); await box(); const n2 = await S(); await over(); await p.keyboard.press("Control+s"); await W(1200);
    check("Ctrl+S after a change: the same file, no question", !(await dlg()) && !fs.readFileSync(f1).equals(t1) && n2 === n1 + 1, [z1, fs.statSync(f1).size, await msg()]);

    await line("💾 Save as…"); const f2 = path.join(T, "Shed two"); await typed(f2); made.push(await name());
    check("Save as… with a name without its ending: Shed two.bgs, worked on from now on; Shed one stays in the project", fs.existsSync(f2 + ".bgs") && (await name()) === "Shed two" && (await ev(() => H3PushPull.api("/api/pushpull").then((j) => j.models.map((m) => m.name)))).includes("Shed one"), [await name(), fs.readdirSync(T)]);
    await line("＋ New"); await W(900); made.push(await name()); check("a new model is empty", (await S()) === 0);
    await over(); await p.keyboard.press("Control+o"); await p.waitForSelector(".fdlg"); await W(500); const d2 = await ev(() => document.querySelector(".fdlg").textContent); check("Ctrl+O: the Open dialog for .bgs files; it starts where the last one was and lists them", /Open a Sketcher model/.test(d2) && /Shed one\.bgs/.test(d2) && /Shed two\.bgs/.test(d2), d2.slice(0, 600));
    const it = p.locator(".fdlg .fd-main [data-i]", { hasText: "Shed one.bgs" }).first(); await it.dblclick(); await W(1300); check("a double-click opens it: Shed one, with everything in it", (await name()) === "Shed one" && (await S()) === n2 && !(await dlg()), [await name(), await S(), n2]);
    const t2 = fs.readFileSync(f1); await box(); await p.click("#ppSave"); await W(1200); check("💾 on the bar writes the file it was opened from", !(await dlg()) && !fs.readFileSync(f1).equals(t2), await msg());

    fs.writeFileSync(path.join(T, "Budget.bgs"), '{"v":1,"sheets":[{"name":"S","cells":{}}]}'); await line("📂 Open…"); await typed(path.join(T, "Budget.bgs")); check("a spreadsheet's .bgs: said in words, nothing opened", /Spreadsheet/.test(await msg()) && (await name()) === "Shed one", await msg());
    await line("💾 Save as…"); await p.waitForSelector(".fdlg"); await W(400); await p.click(".fdlg .fd-cancel"); await W(500); check("Cancel: said that the project keeps it", /project keeps/.test(await msg()), await msg());

    await p.click("#ppFile"); await W(200); await p.locator(".ppmenu .sub").click(); await W(200); await p.locator(".ppmenu div", { hasText: "A310 airliner" }).last().click(); await p.waitForFunction(() => (H3PushPull.state.M.solids || []).length > 200, null, { timeout: 90000 }); await W(2500); made.push(await name());
    const f3 = path.join(T, "Airliner.bgs"); await line("💾 Save as…"); await typed(f3); await p.waitForFunction(() => /Airliner\.bgs/.test(document.getElementById("ppMsg").textContent), null, { timeout: 60000 }); made.push(await name()); const m3 = await msg();
    check("the painted airliner: one file with its four pictures", /with 4 pictures/.test(m3) && fs.statSync(f3).size > 1e6, [m3, fs.statSync(f3).size]);
    await line("＋ New"); await W(900); made.push(await name()); await line("📂 Open…"); await typed(f3); await p.waitForFunction(() => (H3PushPull.state.M.solids || []).length > 200, null, { timeout: 90000 }); await W(2500);
    const pj = await ev(() => ({ n: PPProject.state().group.children.length, ok: H3PushPull.state.M.arch.proj.every((x) => /^\/passets\/images\//.test(x.src)) })); check("...opened again: painted, 409 solids", pj.n > 5 && pj.ok && (await ev(() => H3PushPull.state.M.solids.length)) === 409, pj);
    check("no errors in the page", !errs.length, errs);
  } catch (e) { check("the whole run", false, [e.stack || String(e), await msg().catch(() => "")]); }
  try { for (const n of [...new Set(made)]) await ev((n) => fetch("/api/pushpull/" + encodeURIComponent(n), { method: "DELETE" }), n); await ev(() => { H3PushPull.state.dirty = false; localStorage.removeItem("pp.files"); }); } catch (e) { /* fine */ }
  await b.close(); fs.rmSync(T, { recursive: true, force: true }); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
