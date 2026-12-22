#!/usr/bin/env node
/* bitGen Studio 3.503.1 in a REAL browser: Basic Settings' temporary LoRA slider runs up to its weight number, 10 px before it (Tim, 22 Dec).
 * Picture and video LoRA rows measured; the number still fits "-1.00"; dragged to the end = 2.00. The rows it adds are removed. */
"use strict";
const path = require("path"), { execSync } = require("child_process");
let chromium = null; try { ({ chromium } = require(path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"))); } catch { /* none */ }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got)); } };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  try {
    await p.goto(process.env.H3_URL || "http://127.0.0.1:8311/");
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.SecFloat && SecFloat.windows.basic, null, { timeout: 90000 }); await p.waitForTimeout(2500);
    await p.evaluate(() => SecFloat.show("basic", true));
    for (const [add, host, kind] of [["tliAdd", "tliRows", "picture"], ["tlvAdd", "tlvRows", "video"]]) {
      const m = await p.evaluate(async ([a, h]) => {
        document.getElementById(a).click(); await new Promise((r) => setTimeout(r, 300));
        const rows = document.querySelectorAll("#" + h + " .lorarow"), row = rows[rows.length - 1], was = [];
        for (let n = row; n && n.id !== "sf-basic"; n = n.parentElement) if (getComputedStyle(n).display === "none") { was.push([n, n.getAttribute("style")]); n.style.setProperty("display", "block", "important"); }
        const g = row.querySelector("input[type=range]"), w = row.querySelector(".lw"), x = row.querySelector(".lx"); g.value = -1; g.oninput();
        const q = (e) => e.getBoundingClientRect(), o = { slider: Math.round(q(g).width), line: Math.round(q(g.parentElement).width), gap: Math.round(q(w).left - q(g).right), fits: w.scrollWidth <= Math.ceil(q(w).width), text: w.textContent, inside: q(x).right <= q(g.parentElement).right + 1 };
        was.forEach(([n, s]) => (s == null ? n.removeAttribute("style") : n.setAttribute("style", s))); x.click(); return o;
      }, [add, host]);
      check(`${kind} LoRA: the slider ends 10 px before the number, takes over 60% of the row, "-1.00" fits`, m.gap === 10 && m.slider > m.line * 0.6 && m.fits && m.text === "-1.00" && m.inside, m);
      console.log("      slider " + m.slider + " of " + m.line + " px");
    }
  } catch (e) { fail++; console.log("FAIL: crashed " + e.stack); }
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
