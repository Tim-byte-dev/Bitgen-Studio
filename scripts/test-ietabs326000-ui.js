#!/usr/bin/env node
/* bitGen Studio 3.260.0 in a REAL browser (Tim's Console: "[error] image editor: PCUI did not start: Cannot access 'propsFor' before
 * initialization ... at props (pcui.js:828) | at showTab (pcui.js:578)" - the editor would not make a new document): every panel
 * tab remembered as the open one (kx.tab.color / props / layers - kept in settings\kept since 3.247.0) starts cleanly, comes back
 * open, and File ▸ New makes a document. Before, the Properties tab remembered as open stopped the editor's start-up. */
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
async function start(b, g, t) {
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(([g, t]) => { try { if (g) localStorage.setItem("kx.tab." + g, JSON.stringify(t)); } catch (e) { /* fine */ } }, [g, t]);
  const p = await ctx.newPage();
  await p.goto(URL_, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => window.imageEditorInstance && window.imageEditorInstance.E && typeof dsReady !== "undefined" && dsReady, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  return { ctx, p };
}
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch();
  try {
    let { ctx, p } = await start(b, null, null);
    const groups = await p.evaluate(() => { const kx = window.imageEditorInstance.E.kx; const o = {}; kx.querySelectorAll(".pcgrp").forEach((gr) => { o[gr.dataset.g] = [...gr.querySelectorAll(".pctabs button")].filter((x) => x.offsetParent || true).map((x) => x.dataset.tab).filter(Boolean); }); return o; });
    await ctx.close();
    const bad = [];
    let n = 0;
    for (const g of ["color", "props", "layers"]) for (const t of groups[g] || []) {
      ({ ctx, p } = await start(b, g, t)); n++;
      const r = await p.evaluate((t) => { const E = window.imageEditorInstance.E, btn = E.kx.querySelector(`.pctabs [data-tab="${t}"]`); return { fails: E.startFails.map((f) => f.name + ": " + f.error), on: !!(btn && btn.classList.contains("on")), hidden: !!(btn && btn.offsetParent === null) }; }, t);
      if (r.fails.length || (!r.on && !r.hidden)) bad.push({ g, t, r });
      await ctx.close();
    }
    check(`every remembered panel tab (${n} in Color / Properties / Layers) starts the editor cleanly and comes back open`, n >= 8 && bad.length === 0, { groups, bad });
    ({ ctx, p } = await start(b, "props", "pcProps"));
    await p.evaluate(() => window.imageEditorInstance.E.ui.run("file.new")); await p.waitForTimeout(600);
    await p.evaluate(() => { const bs = [...document.querySelectorAll("button")].filter((x) => x.offsetParent && /^OK$/i.test(x.textContent.trim())); bs[bs.length - 1].click(); }); await p.waitForTimeout(1200);
    const nd = await p.evaluate(() => ({ w: window.imageEditorInstance.state.w, h: window.imageEditorInstance.state.h, fails: window.imageEditorInstance.E.startFails.length, props: (document.getElementById("pcProps") || { textContent: "" }).textContent.slice(0, 60) }));
    check("Tim's case - Properties remembered as open: no part fails, File ▸ New ▸ OK makes the document, Properties shows it", nd.fails === 0 && nd.w > 0 && nd.h > 0 && !/open a picture/.test(nd.props), nd);
    await ctx.close();
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
