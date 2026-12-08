#!/usr/bin/env node
/* bitGen Studio 3.258.0 in a REAL browser: the image editor starts each of its ~170 parts on its own (Tim's screenshot: the editor
 * came up without its top strips, tool options and Layers - one part threw and stopped the rest). A part made to throw here
 * (pclights.js served with a throw) is named in E.startFails, the 🖥 Console and the status line; everything after it still
 * starts (the view strip, the tool options, Layers). A normal start has no failures. */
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
const look = () => ({
  fails: (window.imageEditorInstance && window.imageEditorInstance.E.startFails) || null,
  opts: (document.getElementById("kxOpts") || { innerHTML: "" }).innerHTML.length,
  views: !!document.querySelector("[data-view], .pcviews, #pcViews") || /WP View/.test((document.getElementById("imageeditdock") || {}).textContent || ""),
  layersUi: !!document.querySelector("#kxLayers"),
  tool: window.imageEditorInstance && window.imageEditorInstance.state.tool,
  log: (document.getElementById("log") || { textContent: "" }).textContent,
  status: (document.querySelector("#imageeditdock .kxstatus, #kxStatus") || { textContent: "" }).textContent,
});
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch();
  try {
    let p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    const a = await p.evaluate(look);
    check("a normal start: no part failed; the tool options, the view strip and Layers are there", Array.isArray(a.fails) && a.fails.length === 0 && a.opts > 100 && a.views && a.layersUi && a.tool === "rect", Object.assign({}, a, { log: undefined }));
    await p.close();
    p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
    await p.route(/\/pclights\.js/, async (r) => { const res = await r.fetch(); const body = (await res.text()).replace("  function install(E) {", "  function install(E) { throw new Error(\"test: the lights broke\");"); r.fulfill({ response: res, body }); });
    const errs = []; p.on("pageerror", (e) => errs.push(String(e.message)));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.imageEditorInstance && window.imageEditorInstance.E, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    const c = await p.evaluate(look);
    check("a part that throws (💡 lights here) is named: E.startFails = PCLights + the error", c.fails && c.fails.length === 1 && c.fails[0].name === "PCLights" && /the lights broke/.test(c.fails[0].error), c.fails);
    check("…the rest still starts: the tool options, the view strip (after it in the order), Layers; the editor's own start-up ran (the tool set)", c.opts > 100 && c.views && c.layersUi && c.tool === "rect", Object.assign({}, c, { log: undefined }));
    check("…the 🖥 Console says which part and why; no uncaught page error", /\[error\] image editor: PCLights did not start: test: the lights broke/.test(c.log) && !errs.some((e) => /lights broke/.test(e)), { log: c.log.split("\n").filter((l) => /image editor/.test(l)), errs });
    await p.close();
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
