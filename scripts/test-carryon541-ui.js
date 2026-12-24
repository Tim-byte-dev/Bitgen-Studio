#!/usr/bin/env node
/* bitGen Studio 3.541.0 in a REAL browser - CARRY ON on the StoryBoard's cards and in Settings (Tim: "yes but build our own custom nodes under
 * bitgen studio"). Against the running app (H3_URL); SHOTS=folder keeps pictures. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const BASE = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, ""), P = "zz-carry541", PD = path.join(__dirname, "..", "projects", P), SHOTS = process.env.SHOTS || "";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const api = async (u, b) => (await fetch(BASE + u, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : undefined)).json();
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  fs.rmSync(PD, { recursive: true, force: true }); await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
  for (const t of ["Mara walks in.", "Mara crosses the room.", "Mara leaves."]) await api("/api/scenes/add", { text: t, raw: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1200 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem("sb.view", "list"); } catch (e) { /* fine */ } });
  const wait = (f, a) => p.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false), types = async () => ((await api("/api/scenes")).list || []).map((r) => r.anchor || "reference");
  const shot = async (n, sel) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await (sel ? p.locator(sel).first() : p).screenshot({ path: path.join(SHOTS, n + ".png") }); } };
  try {
    await p.goto(BASE + "/", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.bgScenes, null, { timeout: 60000 });
    await p.evaluate(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await wait(() => document.querySelectorAll("#scList .sccard[data-sc]").length === 3); await p.waitForTimeout(1500);
    await p.click("#scene_2_type_carry"); await p.waitForTimeout(500);
    check("Carry on is picked on scene 2's card: kept by the board, said", (await types()).join() === "reference,carry,reference" && await wait(() => /scene 2 is Carry on/.test(document.getElementById("scNotes").textContent)), await types());
    check("the card still offers its First and Last frame", await p.evaluate(() => document.querySelectorAll('[data-scbelow="2"] [data-scfl="2"]').length) === 2);
    const box = await p.evaluate(() => { const c = document.querySelector('#scList .sccard[data-sc="2"]').getBoundingClientRect(), g = document.querySelector('[data-scanchorgroup="2"]').getBoundingClientRect(); return { in: g.right <= c.right + 1 && g.left >= c.left - 1, lab: [...document.querySelectorAll('[data-scanchorgroup="2"] label')].map((l) => [l.textContent, Math.round(l.getBoundingClientRect().height)]) }; });
    check("its five choices fit on the card, each on one line", box.in && box.lab.length === 5 && box.lab.every((x) => x[1] < 24), box);
    await shot("card", '#scList .sccard[data-sc="2"]');
    await p.click('[data-scallanchor="carry"]'); await p.waitForTimeout(700);
    check("All ▸ Carry on: every scene but the first", (await types()).join() === "reference,carry,carry", await types());
    await p.click("#scene_3_type_reference"); await p.waitForTimeout(500); check("one back to Ref", (await types())[2] === "reference");
    /* the switch */
    const on = () => api("/api/config").then((c) => ((c.engine || {}).comfy || {}).carry_on);
    const open = async () => { await p.evaluate(() => document.getElementById("openSettings").onclick()); await p.click('#settings .stabs [data-stab="comfy"]'); await p.waitForTimeout(400); };
    await open(); check("Settings ▸ ComfyUI: carrying the movement over at the joins is on", await p.isChecked("#s_ccarry"));
    await p.locator("#s_ccarry").scrollIntoViewIfNeeded(); await shot("settings", "#settings");
    await p.uncheck("#s_ccarry"); await p.click("#s_save"); await p.waitForTimeout(900); const off = await on();
    await open(); const still = await p.isChecked("#s_ccarry"); await p.check("#s_ccarry"); await p.click("#s_save"); await p.waitForTimeout(900);
    check("taken off and saved: it stays off; ticked again: on", off === false && still === false && (await on()) === true, [off, still, await on()]);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  finally {
    check("no page errors", errs.length === 0, errs); await b.close();
    await api("/api/projects/load", { name: "default" }).catch(() => 0); fs.rmSync(PD, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
