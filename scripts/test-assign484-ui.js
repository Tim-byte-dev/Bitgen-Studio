#!/usr/bin/env node
/* (head copied from test-env463-ui.js) bitGen Studio 3.463.0 against the RUNNING app (+ a real browser): 🌍 ENVIRONMENTS, clicked the way Tim clicks it. Tim (19 Dec): "kevins
 * house will have sub locations, lounge, bedroom, office, kitchen, backyard ... add those as fields to add pictures easily - then add a
 * create dataset button from the images, each field can add more pictures with description" + "it would be good if bitgen could compose
 * them from the reference images".
 * 🌍 from the menu docker · ＋ New location (the app's own box) - a house with its parts as fields · 📷 a picture into the Kitchen field +
 * its description · 🎒 Assets ▸ ＋ New asset + its picture · the asset put in the Kitchen · ✨ Build on the Bedroom says what is missing;
 * on the Kitchen it hands Generate the prompt + the empty kitchen and the fridge as the ONLY references (Generate caught - no render here)
 * · 🗂 Create dataset · 🗑 Delete. Everything it made is deleted at the end. */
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
const TAG = "T484 " + process.pid, WHO = "Rly" + process.pid, WHO2 = "Kv" + process.pid;
/* 3.484.0 in a REAL browser, clicked as Tim clicks: a character (WHO) and a location named for her ("WHO's house") - the 🌍 dock says she
 * owns it (assigned on save, by its name); 👤 Assign gives another location to another character by picking him. Everything made is deleted. */
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { if (window.top !== window || sessionStorage.getItem("t484")) return; sessionStorage.setItem("t484", "1"); localStorage.removeItem("h3.menudock.items"); } catch (e) { /* fine */ } });
  const ev = (f, a) => p.evaluate(f, a);
  const ask = async (v) => { await p.waitForFunction(() => document.getElementById("askdlg") && document.getElementById("askdlg").open, null, { timeout: 5000 }); await p.locator("#ask_input").fill(v); await p.locator("#ask_ok").click(); };
  const noteIs = (re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById("evdNote").textContent), re, { timeout: 8000 });
  const homeOf = (n) => ev(async (x) => { const j = await (await fetch("/api/env")).json(); const h = (j.homes || []).find((y) => y.name === x); const l = h && (j.locations || []).find((z) => z.id === h.home_location); return l ? l.name : ""; }, n);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3MenuDock && document.querySelector('#mdCol [data-md="dock:envdock"]') && window.H3Env, null, { timeout: 30000 });
    await ev(async (n) => { for (const x of n) await fetch("/api/characters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: x, type: "person" }) }); }, [WHO, WHO2]);
    await p.waitForTimeout(1200);
    await ev(() => { for (const f of document.querySelectorAll(".secfloat, .pf-float")) if (f.id !== "sf-menudock") f.style.display = "none"; if (window.FileDialog) window.FileDialog.enabled = false; });
    const shown = () => ev(() => { const d = document.getElementById("envdock"); return !!d && !d.classList.contains("dockgone"); });
    if (!(await shown())) await p.locator('#mdCol [data-md="dock:envdock"]').click();
    await p.waitForFunction(() => { const d = document.getElementById("envdock"); return d && !d.classList.contains("dockgone"); }, null, { timeout: 5000 });
    await ev(() => { const d = document.getElementById("envdock"); if (d.classList.contains("collapsed") && typeof toggleCollapse === "function") toggleCollapse("envdock"); });
    // Tim's case: a location called "<her>'s house"
    await p.locator("#evdNew").click(); await ask(`${TAG} ${WHO}'s house`);
    await noteIs("home now");
    const n1 = await ev(() => document.getElementById("evdNote").textContent), row1 = await ev(() => document.querySelector("#evdEdit .evdrow").textContent);
    check(`＋ New location "${WHO}'s house": hers at once - the note says so, 🏠 Home of shows her, her profile's home is it`,
      new RegExp(`${WHO}'s home now \\(by its name`).test(n1) && row1.includes(WHO) && (await homeOf(WHO)) === `${TAG} ${WHO}'s house`, { n1, row1 });
    // 👤 Assign: another location to the other character
    await p.locator("#evdNew").click(); await ask(`${TAG} Beach shack`);
    await p.waitForFunction((t) => document.getElementById("evdName") && document.getElementById("evdName").value === t, `${TAG} Beach shack`, { timeout: 8000 });
    const b0 = await ev(() => document.querySelector("#evdEdit .evdrow").textContent);
    await p.locator("#evdAssign").click(); await ask(WHO2);
    await noteIs("home now");
    const row2 = await ev(() => document.querySelector("#evdEdit .evdrow").textContent);
    check(`👤 Assign beside 💾 Save: "Beach shack" (nobody's) picked for ${WHO2} - 🏠 Home of shows him, his home is it`,
      /nobody/.test(b0) && row2.includes(WHO2) && (await homeOf(WHO2)) === `${TAG} Beach shack`, { b0, row2 });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally {
    try { await ev(async (o) => { const post = (x) => fetch("/api/env/do", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(x) });
      const j = await (await fetch("/api/env")).json(); for (const l of j.locations || []) if (l.name.startsWith(o.tag)) await post({ do: "remove-location", id: l.id });
      for (const n of o.who) await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }); }, { tag: TAG, who: [WHO, WHO2] }); } catch (e) { /* left */ }
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
