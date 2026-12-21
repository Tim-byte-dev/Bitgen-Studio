#!/usr/bin/env node
/* bitGen Studio 3.490.0 against the RUNNING app (+ a real browser): Tim - "please let all characters see whats in the reference docker … if i
 * want my logo, he can get if from the reference docker". ＋ add reference (a picture through the file chooser, as a person does), its
 * description typed under it -> GET /api/characters/refdocker (what every character's model is told) lists it with those words; ✕ takes it
 * out again -> gone. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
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
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const NAME = "t490logo_" + process.pid + ".png", png = path.join(os.tmpdir(), NAME);
  fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
  const seen = () => ev(async () => (await fetch("/api/characters/refdocker")).json());
  const until = async (fn, ms) => { const t0 = Date.now(); for (;;) { const j = await seen(); if (fn(j)) return j; if (Date.now() - t0 > ms) return j; await p.waitForTimeout(700); } };
  const xOut = async (re) => { for (let k = 0; k < 6; k++) { const i = await ev((s) => refs.findIndex((r) => r.file && new RegExp(s).test(r.file.name)), re); if (i < 0) return; await p.locator("#tray .slot:not(.add) .x").nth(i).click(); await p.waitForTimeout(300); } };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3RefKeep && window.H3RefKeep.state().ready && document.querySelector("#tray .slot.add"), null, { timeout: 60000 });
    await ev(() => { for (const f of document.querySelectorAll(".secfloat, .pf-float")) f.style.display = "none"; if (window.FileDialog) window.FileDialog.enabled = false; document.getElementById("tray").scrollIntoView(); });
    await xOut("^t490logo_");   // a picture an earlier run left
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.locator("#tray .slot.add").click()]);
    await fc.setFiles(png); await p.waitForTimeout(500);
    const tile = p.locator("#tray .slot:not(.add)").last();
    const box = tile.locator("input.refdesc");
    await box.fill("my Tiger Art logo, orange on black"); await box.press("Tab");
    const j = await until((y) => y.pictures.some((x) => x.file === NAME && /Tiger Art logo/.test(x.look)), 15000), me = j.pictures.find((x) => x.file === NAME);
    check("＋ add reference + its words: every character's model is told it (TIM'S REFERENCE DOCKER - <Picture n> the file: the words)", me && new RegExp(`<Picture ${me.n}> ${NAME.replace(/\./g, "\\.")}( \\([a-z ]+\\))?: my Tiger Art logo`).test(j.block), j);
    await xOut("^" + NAME.replace(/\./g, "\\."));
    check("✕ - out of the docker: no longer told", !(await until((y) => !y.pictures.some((x) => x.file === NAME), 15000)).pictures.some((x) => x.file === NAME));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
