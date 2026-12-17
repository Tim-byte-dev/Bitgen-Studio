#!/usr/bin/env node
/* bitGen Studio 3.449.0 against the RUNNING app (+ a real browser): 🎨 KEVIN'S BUILT-IN LAYOUTS. Tim (17 Dec): "okay do number 1" (better
 * built-in layouts for when his model writes no layout of its own). Each of the five poster layouts and a business card is built from a
 * brief by bitGen (lib/designBrief.js templateSpec) and put in THIS page's REAL image editor (PCAgent.act editor_design, as Kevin's goal
 * does): its named layers are there, the page is not blank, a card has a back, and no page errors. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const BRIEFS = [["bold", 'An A3 poster for print: "BITGEN STUDIO", "Free, open-source AI studio for your own computer", "No cloud · No subscription", www.tigerart.com.au; dark tiger theme'],
  ["split", 'a split poster for "Fresh Bread Daily", "Sourdough, rye and fruit loaves", "Open 6 am", braddonbakery.com.au, orange'],
  ["framed", 'a framed vintage poster "Jazz Night", "Friday 14 March · 8 pm", "The Blue Room", $20, gold'],
  ["band", 'a flyer for the "Summer Sale", 50% off everything, this Saturday, red, $20'],
  ["minimal", 'a minimal poster for "Quiet Hours", "Yoga at dawn", "Every Sunday 6 am", light, teal'],
  ["card", 'business cards for "Tim Paul", "Director", tim@tigerart.com.au, 0412 345 678, www.tigerart.com.au, orange']];
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const DB = require(path.join(ROOT, "lib", "designBrief.js"));
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.PCAgent && window.imageEditorInstance, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    if (await ev(() => document.getElementById("notedlg").open)) await p.locator("#note_ok").click();
    for (const [name, brief] of BRIEFS) {
      const kind = name === "card" ? "card" : "poster", spec = DB.templateSpec(brief, kind, name === "card" ? {} : { layout: name });
      const r = await ev(async (s) => { if (typeof showEditor === "function") { try { await showEditor(); } catch (e) { /* open */ } } try { return await window.PCAgent.act({ do: "editor_design", spec: s }); } catch (e) { return { ok: false, why: String(e.message || e) }; } }, spec);
      await p.waitForTimeout(900);
      const got = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; let c = null; try { c = E.flatten ? E.flatten() : null; } catch (e) { c = null; }
        let colours = 0; if (c && c.getContext) { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, set = new Set(); for (let i = 0; i < d.length; i += 4 * 997) set.add((d[i] >> 4) + "," + (d[i + 1] >> 4) + "," + (d[i + 2] >> 4)); colours = set.size; }
        return { names: S.layers.map((l) => l.name), colours }; });
      const want = spec.layers.map((l) => l.name);
      check(`${name}: built in the editor - its ${want.length} named layers there, the page not blank`, r && r.ok !== false && want.every((n) => got.names.includes(n)) && got.colours >= 3, { r, got, want });
      if (name === "card") check("…the card has its back (title and web address)", spec.back && spec.back.layers.length >= 1 && spec.back.layers.some((l) => /tigerart/i.test(String(l.text || ""))), spec.back);
    }
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
