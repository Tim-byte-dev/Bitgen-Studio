#!/usr/bin/env node
/* bitGen Studio 3.462.0 against the RUNNING app (+ a real browser): 🌍 THE ENVIRONMENTS DOCKER, clicked the way Tim clicks it. Tim (19 Dec):
 * "add an environment docker, put the button in the menu icon only docker, add assets, people(extras), animals, vehicles, location to the
 * environment docker, each location can have assets, like a fish tank with octopuss in the restaurant ... user will be able to add
 * locations and assets,people and animals and vehicles to the location".
 * 🌍 in the menu docker opens it (lit) · ＋ New location (the app's own box) · notes + 💾 Save · 📷 Add picture (the card shows it) ·
 * ＋ 🐾 a new animal made there (a chip under Here) · ＋ add from the library (an asset made on 🎒 Assets) · ✕ a chip out · 🗑 Delete
 * (the app's own box). Everything it made is deleted at the end. */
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
const TAG = "T462 " + process.pid;
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { if (window.top !== window || sessionStorage.getItem("t462")) return; sessionStorage.setItem("t462", "1"); localStorage.removeItem("h3.menudock.items"); localStorage.removeItem("h3.menudock.seen"); } catch (e) { /* fine */ } });
  const ev = (f, a) => p.evaluate(f, a);
  const ask = async (v) => { await p.waitForSelector("#askdlg[open], #askdlg:not([hidden])", { timeout: 5000 }).catch(() => {}); await p.locator("#ask_input").fill(v); await p.locator("#ask_ok").click(); };
  const png = path.join(os.tmpdir(), "t462.png");
  fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3MenuDock && document.querySelector('#mdCol [data-md="dock:envdock"]') && window.H3Env, null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    await ev(() => { for (const f of document.querySelectorAll(".secfloat, .pf-float")) if (f.id !== "sf-menudock") f.style.display = "none"; if (window.FileDialog) window.FileDialog.enabled = false; });
    const btn = p.locator('#mdCol [data-md="dock:envdock"]');
    check("🌍 is in the menu docker, its name as the tooltip", (await btn.getAttribute("title") || "").includes("Environments"));
    const shown = () => ev(() => { const d = document.getElementById("envdock"); return !!d && !d.classList.contains("dockgone"); });
    if (!(await shown())) await btn.click();
    await p.waitForFunction(() => { const d = document.getElementById("envdock"); return d && !d.classList.contains("dockgone"); }, null, { timeout: 5000 });
    await ev(() => { const d = document.getElementById("envdock"); if (d.classList.contains("collapsed") && typeof toggleCollapse === "function") toggleCollapse("envdock"); d.scrollIntoView(); });
    check("a click opens the Environments docker and lights its button", await shown() && await ev(() => document.querySelector('#mdCol [data-md="dock:envdock"]').classList.contains("mdon")));
    // a location
    await p.locator('#evdTabs [data-kind="location"]').click();
    await p.locator("#evdNew").click(); await ask(TAG + " Grill");
    await p.waitForFunction((n) => document.getElementById("evdName") && document.getElementById("evdName").value === n, TAG + " Grill", { timeout: 5000 });
    check("＋ New asks its name in the app's own box; the location is made, picked and in the list",
      await ev((n) => [...document.querySelectorAll("#evdList .envcard .nm")].some((x) => x.textContent === n), TAG + " Grill"));
    await p.locator("#evdNotes").fill("an old seafood restaurant with a big tank"); await p.locator("#evdSave").click();
    await p.waitForFunction(() => /saved/.test(document.getElementById("evdNote").textContent), null, { timeout: 5000 });
    await p.locator("#evdPicIn").setInputFiles(png);
    await p.waitForFunction(() => document.querySelectorAll("#evdEdit .envpic img").length === 1 && document.querySelector("#evdList .envcard.on img"), null, { timeout: 8000 });
    check("notes 💾 saved; 📷 a picture added - in the editor and on its card", await ev(() => H3Env.state.entries.some((e) => /big tank/.test(e.notes || "") && e.pictures.length === 1)));
    // an animal made there
    await p.locator('#evdEdit .envnewhere[data-kind="animal"]').click(); await ask(TAG + " Octopus");
    await p.waitForFunction((n) => [...document.querySelectorAll("#evdHere .envchip")].some((c) => c.textContent.includes(n)), TAG + " Octopus", { timeout: 5000 });
    check("＋ 🐾 in a location: a new animal, made and put Here at once (a chip)", true);
    // an asset from the library
    await p.locator('#evdTabs [data-kind="asset"]').click();
    await p.locator("#evdNew").click(); await ask(TAG + " Fish tank");
    await p.waitForFunction((n) => document.getElementById("evdName") && document.getElementById("evdName").value === n, TAG + " Fish tank", { timeout: 5000 });
    check("🎒 Assets: a new asset - not in a location yet", await ev(() => /not in a location yet/.test(document.querySelector("#evdList .envcard.on .sub").textContent)));
    await p.locator('#evdTabs [data-kind="location"]').click();
    await p.locator("#evdList .envcard", { hasText: TAG + " Grill" }).click();
    const tankId = await ev((n) => H3Env.state.entries.find((e) => e.name === n).id, TAG + " Fish tank");
    await p.locator("#evdAddHere").selectOption(tankId);
    await p.waitForFunction((n) => [...document.querySelectorAll("#evdHere .envchip")].some((c) => c.textContent.includes(n)), TAG + " Fish tank", { timeout: 5000 });
    check("＋ add from the library: the tank is Here too; the card says 2 things here", await ev(() => /2 things here/.test(document.querySelector("#evdList .envcard.on .sub").textContent)));
    // a chip out
    await p.locator("#evdHere .envchip", { hasText: TAG + " Fish tank" }).locator(".envout").click();
    await p.waitForFunction(() => /1 thing here/.test((document.querySelector("#evdList .envcard.on .sub") || {}).textContent || ""), null, { timeout: 5000 });
    check("✕ on a chip: out of the location, still in the library", await ev((n) => H3Env.state.entries.some((e) => e.name === n), TAG + " Fish tank"));
    // 🗑 delete (the app's own box)
    await p.locator("#evdDel").click();
    await p.waitForSelector("#notedlg #note_ok", { timeout: 5000 }); await p.locator("#note_ok").click();
    await p.waitForFunction((n) => !H3Env.state.entries.some((e) => e.name === n), TAG + " Grill", { timeout: 5000 });
    check("🗑 Delete asks in the app's own box, then it is gone", true);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e).toString().slice(0, 900)); }
  finally {
    try { await ev(async (tag) => { const j = await (await fetch("/api/env")).json(); for (const e of j.entries || []) if (e.name.startsWith(tag)) await fetch("/api/env/do", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ do: "remove", id: e.id }) }); }, TAG); } catch (e) { /* left */ }
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
