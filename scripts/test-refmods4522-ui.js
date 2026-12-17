#!/usr/bin/env node
/* bitGen Studio 3.452.2 against the RUNNING app (+ a real browser): 🧬 THE REFMOD DROPDOWN. Tim (18 Dec): "could you put a dropdown with all
 * the character refmods under video model dropdown in models/loras in character editor". ✏ Riley ▸ 🧬 ▸ 🎨 Their model: under Video style,
 * RefMod - none / hers ★ first / the others; a pick saved to her profile; none; 🗂 beside it opens her dataset. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const NAME = "UI4522 Riley";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", refmod: "bitgen_kevin" }));
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    // ComfyUI's models/refmods on Tim's PC: a stand-in list (the real route reads the folder - test-refmods4522); the SET goes to the real route
    await p.route(/\/api\/characters\/refmods\?/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, current: Ch.readProfile(NAME).refmod || "", dir: "E:\\ComfyUI\\models\\refmods",
      mods: [{ name: "bitgen_ui4522_riley", own: true, size: 1258291 }, { name: "bitgen_kevin", own: false, size: 900000 }, { name: "people/jazz_singer", own: false, size: 700000 }] }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    const tab = await ev(() => { const b = [...document.querySelectorAll("#chDlg .chtabbtn")].find((x) => /model|lora/i.test(x.textContent + x.dataset.chtab)); return b ? b.dataset.chtab : ""; });
    await p.locator(`#chDlg .chtabbtn[data-chtab="${tab}"]`).click();
    await p.waitForFunction(() => { const s = document.querySelector(".mmrefmod"); return s && s.options.length > 1; }, null, { timeout: 10000 });
    const seen = await ev(() => { const s = document.querySelector(".mmrefmod"), vid = document.querySelector(".mmvid"), lab = document.querySelector('label[for="mmRefmod"]');
      return { opts: [...s.options].map((o) => o.textContent), val: s.value, under: !!lab && lab.previousElementSibling && lab.previousElementSibling.classList.contains("mmvid") }; });
    check("🧬 " + tab + " ▸ 🎨 Their model: the RefMod dropdown right under Video style - none, hers (★) first, then the others; the one she rides picked", seen.under && seen.opts[0] === "— none —" && /^★ bitgen_ui4522_riley · 1\.2 MB$/.test(seen.opts[1]) && /^bitgen_kevin/.test(seen.opts[2]) && seen.val === "bitgen_kevin", seen);
    await p.locator(".mmrefmod").selectOption("bitgen_ui4522_riley");
    await p.waitForFunction(() => /✓ RefMod: bitgen_ui4522_riley/.test((document.querySelector(".mmsaid") || {}).textContent || ""), null, { timeout: 6000 });
    check("her own picked: saved - her profile's refmod (her H3 videos ride it)", Ch.readProfile(NAME).refmod === "bitgen_ui4522_riley");
    await p.locator(".mmrefmod").selectOption("");
    await p.waitForFunction(() => /✓ no RefMod/.test((document.querySelector(".mmsaid") || {}).textContent || ""), null, { timeout: 6000 });
    check("— none —: no RefMod", !Ch.readProfile(NAME).refmod);
    check("🗂 beside it opens her dataset (🧬 Create RefMod there)", await ev(() => !!document.querySelector(".mmrmds")) && await (async () => { await p.locator(".mmrmds").click(); await p.waitForFunction(() => document.getElementById("dsvDlg") && document.getElementById("dsvDlg").open, null, { timeout: 6000 }).catch(() => {}); return ev(() => !!(document.getElementById("dsvDlg") && document.getElementById("dsvDlg").open)); })());
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
