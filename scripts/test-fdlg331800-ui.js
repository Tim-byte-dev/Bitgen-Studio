#!/usr/bin/env node
/* bitGen Studio 3.318.0 against the RUNNING app (+ a real browser): THE FILE / FOLDER DIALOG's ⬛ Extra large icons and ⇅ Sort (Tim: "can you
 * change bitgens folder and file select dialogs - add extra large icons, sort order asc, desc, date, name, type"). A folder of six pictures +
 * a subfolder (made here, removed after): FileDialog.open -> ⬛ Extra large = 256 px tiles with the app's 384 px thumbnails (real JPEGs from
 * /api/fdlg/thumb); ⇅ Sort ▸ Size / Descending orders the tiles (the folder first); the folder picker (mode dir) has the same buttons;
 * Cancel. Screenshots /tmp/fdlg3318-xl.png (the extra large view) and /tmp/fdlg3318-sort.png (the ⇅ menu). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  // the folder: the repo's own pictures (different sizes), one subfolder
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "fdlg3318-")), pics = [];
  const walk = (d, depth) => { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, x.name); if (x.isDirectory()) { if (depth < 2) walk(f, depth + 1); } else if (/\.png$/i.test(x.name) && pics.length < 6 && !pics.includes(x.name) && fs.statSync(f).size > 20000 && !pics.some((q) => fs.statSync(path.join(T, q)).size === fs.statSync(f).size)) { fs.copyFileSync(f, path.join(T, x.name)); pics.push(x.name); } } };
  walk(path.join(ROOT, "docs"), 0); walk(path.join(ROOT, "static"), 0);
  fs.mkdirSync(path.join(T, "Renders"));
  const bySize = pics.slice().sort((a, b) => fs.statSync(path.join(T, b)).size - fs.statSync(path.join(T, a)).size);
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    check("the test folder: six pictures of different sizes + a subfolder", pics.length === 6 && new Set(pics.map((f) => fs.statSync(path.join(T, f)).size)).size === 6, pics);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.FileDialog && window.FileDialog.open, null, { timeout: 60000 });
    await p.waitForTimeout(500);
    await ev(() => { try { localStorage.setItem("fdlg.view", "details"); localStorage.setItem("fdlg.sort", "name"); localStorage.setItem("fdlg.desc", "0"); } catch (e) { /* fine */ } });
    await ev((dir) => { window.__fd = window.FileDialog.open({ mode: "file", filters: [{ label: "Images", exts: [".png"] }], start: dir, key: "t3318" }); }, T);
    await p.waitForSelector(".fdlg .fd-row", { timeout: 20000 });
    const bar = await ev(() => [...document.querySelectorAll(".fdlg .fd-cmd button")].map((x) => x.textContent));
    check("the command bar: ☰ Details, ▦ Large icons, ⬛ Extra large, ⇅ Name ▲", ["☰ Details", "▦ Large icons", "⬛ Extra large", "⇅ Name ▲"].every((x) => bar.includes(x)), bar);
    await p.click(".fdlg .fd-vxl");
    await p.waitForFunction(() => { const im = [...document.querySelectorAll(".fdlg .fd-grid.xl img")]; return im.length && im.every((x) => x.complete); }, null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(500);
    await ev(() => { const m = document.querySelector(".fdlg .fd-main"); m.scrollTop = m.scrollHeight; });   // the thumbnails load lazily - the last row too
    await p.waitForFunction(() => [...document.querySelectorAll(".fdlg .fd-grid.xl img")].every((x) => x.complete && x.naturalWidth > 0), null, { timeout: 60000 }).catch(() => {});
    await ev(() => { document.querySelector(".fdlg .fd-main").scrollTop = 0; }); await p.waitForTimeout(300);
    const xl = await ev(() => { const g = document.querySelector(".fdlg .fd-grid.xl"), t = g && g.querySelector(".fd-tile .fd-th"), ims = [...document.querySelectorAll(".fdlg .fd-grid.xl img")]; return { nat: ims.map((x) => x.naturalWidth + "x" + x.naturalHeight), grid: !!g, th: t ? t.getBoundingClientRect().width : 0, n: ims.length, src: ims.map((x) => x.getAttribute("src")), loaded: ims.filter((x) => x.complete && Math.max(x.naturalWidth, x.naturalHeight) === 384).length, big: Math.max(0, ...ims.map((x) => x.getBoundingClientRect().width)) }; });
    check("⬛ Extra large: 256 px tiles, the six pictures as the app's 384 px thumbnails (each 384 px on its long side, drawn up to 256)", xl.grid && Math.round(xl.th) === 256 && xl.n === 6 && xl.src.every((s) => /size=384/.test(s)) && xl.loaded === 6 && xl.big > 200, xl);
    await p.screenshot({ path: "/tmp/fdlg3318-xl.png" });
    await p.click(".fdlg .fd-sort"); await p.waitForTimeout(200);
    const mi = await ev(() => [...document.querySelectorAll(".fdlg .fd-menu button")].map((x) => x.textContent + (x.className === "chk" ? "✓" : "")));
    await p.screenshot({ path: "/tmp/fdlg3318-sort.png" });
    check("⇅ opens Sort by: Name ✓ / Date modified / Type / Size, Ascending ✓ / Descending", mi.join() === "Name✓,Date modified,Type,Size,Ascending✓,Descending", mi);
    await p.click(".fdlg .fd-menu button:nth-of-type(4)"); await p.waitForTimeout(150);
    await p.click(".fdlg .fd-sort"); await p.waitForTimeout(150);
    await p.click(".fdlg .fd-menu button:nth-of-type(6)"); await p.waitForTimeout(300);
    const tiles = await ev(() => [...document.querySelectorAll(".fdlg .fd-tile .fd-tn")].map((x) => x.textContent)), lbl = await ev(() => document.querySelector(".fdlg .fd-sort").textContent);
    check("⇅ ▸ Size, ▸ Descending: the biggest picture first (the folder before them all), the button ⇅ Size ▼", tiles.join() === ["Renders"].concat(bySize).join() && lbl === "⇅ Size ▼", { tiles, bySize, lbl });
    await p.click(".fdlg .fd-cancel"); await p.waitForTimeout(200);
    const res = await ev(() => window.__fd);
    await ev((dir) => { window.__fd2 = window.FileDialog.open({ mode: "dir", start: dir, key: "t3318d" }); }, T);
    await p.waitForSelector(".fdlg .fd-tile, .fdlg .fd-row", { timeout: 20000 });
    const dir = await ev(() => ({ xl: !!document.querySelector(".fdlg .fd-grid.xl"), sort: document.querySelector(".fdlg .fd-sort").textContent, ttl: document.querySelector(".fdlg .fd-ttl").textContent }));
    check("the folder picker: the same buttons, the view and order remembered (⬛ Extra large, ⇅ Size ▼)", dir.xl && dir.sort === "⇅ Size ▼", dir);
    await p.click(".fdlg .fd-cancel"); await p.waitForTimeout(200);
    await ev(() => { try { localStorage.setItem("fdlg.view", "details"); localStorage.setItem("fdlg.sort", "name"); localStorage.setItem("fdlg.desc", "0"); } catch (e) { /* fine */ } });
    check("Cancel = null; no page errors", res === null && errs.length === 0, { res, errs });
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { /* fine */ }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
