#!/usr/bin/env node
/* bitGen Studio 3.463.0 against the RUNNING app (+ a real browser): 🌍 ENVIRONMENTS, clicked the way Tim clicks it. Tim (19 Dec): "kevins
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
const TAG = "T463 " + process.pid;
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { if (window.top !== window || sessionStorage.getItem("t463")) return; sessionStorage.setItem("t463", "1"); localStorage.removeItem("h3.menudock.items"); } catch (e) { /* fine */ } });
  const ev = (f, a) => p.evaluate(f, a);
  const ask = async (v) => { await p.waitForFunction(() => document.getElementById("askdlg") && document.getElementById("askdlg").open, null, { timeout: 5000 }); await p.locator("#ask_input").fill(v); await p.locator("#ask_ok").click(); };
  const noteIs = (re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById("evdNote").textContent), re, { timeout: 8000 });
  const png = path.join(os.tmpdir(), "t463.png");
  fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3MenuDock && document.querySelector('#mdCol [data-md="dock:envdock"]') && window.H3Env, null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    await ev(() => { for (const f of document.querySelectorAll(".secfloat, .pf-float")) if (f.id !== "sf-menudock") f.style.display = "none"; if (window.FileDialog) window.FileDialog.enabled = false; });
    const shown = () => ev(() => { const d = document.getElementById("envdock"); return !!d && !d.classList.contains("dockgone"); });
    if (!(await shown())) await p.locator('#mdCol [data-md="dock:envdock"]').click();
    await p.waitForFunction(() => { const d = document.getElementById("envdock"); return d && !d.classList.contains("dockgone"); }, null, { timeout: 5000 });
    await ev(() => { const d = document.getElementById("envdock"); if (d.classList.contains("collapsed") && typeof toggleCollapse === "function") toggleCollapse("envdock"); });
    // the location
    await p.locator("#evdNew").click(); await ask(TAG + " Kevins house");
    await p.waitForFunction(() => document.querySelectorAll("#evdEdit .evdsub").length >= 9, null, { timeout: 8000 });
    const parts = await ev(() => [...document.querySelectorAll("#evdEdit .evdsubname")].map((x) => x.value));
    check("＋ New location (the app's own box): a house with its parts as fields - kitchen, backyard, front of house …", ["Front of house", "Kitchen", "Backyard", "Rear of house"].every((n) => parts.includes(n)), parts);
    // 3.464.1 (Tim: "add a css scrollbar to the environments docker, it doesn't scroll automatically"): the docker fits the window and its
    // editor scrolls - it used to grow to all of a house's parts (2,355 px) with nothing to scroll
    const sc = await ev(() => { const d = document.getElementById("envdock"), e = document.getElementById("evdEdit"); const before = e.scrollTop; e.scrollTop = 300; const r = { dock: d.getBoundingClientRect().height, win: innerHeight, scrolls: e.scrollHeight > e.clientHeight, moved: e.scrollTop > before, wide: e.scrollWidth - e.clientWidth }; e.scrollTop = 0; return r; });
    check("the docker fits the window and its editor scrolls (no sideways overflow)", sc.dock <= sc.win && sc.scrolls && sc.moved && sc.wide <= 1, sc);
    await p.locator("#evdNotes").fill("a weatherboard house in the hills"); await p.locator("#evdSave").click(); await noteIs("saved");
    const kitchen = p.locator("#evdEdit .evdsub", { has: p.locator('.evdsubname[value="Kitchen"]') });
    await kitchen.locator(".evdin").setInputFiles(png);
    await p.waitForFunction(() => { const s = [...document.querySelectorAll("#evdEdit .evdsub")].find((x) => x.querySelector(".evdsubname").value === "Kitchen"); return s && s.querySelectorAll(".evdm img").length === 1; }, null, { timeout: 8000 });
    await kitchen.locator(".evddesc").fill("empty kitchen, white tiles"); await kitchen.locator(".evddesc").press("Tab"); await noteIs("description saved");
    check("📷 a picture into the Kitchen field, its description saved", await ev((t) => H3Env.state.S.locations.find((l) => l.name === t).subs.find((s) => s.name === "Kitchen").media[0].desc === "empty kitchen, white tiles", TAG + " Kevins house"));
    // the asset
    await p.locator('#evdTabs [data-tab="asset"]').click();
    await p.locator("#evdNew").click(); await ask(TAG + " Fridge");
    await p.waitForFunction((n) => document.getElementById("evdName") && document.getElementById("evdName").value === n, TAG + " Fridge", { timeout: 5000 });
    await p.locator("#evdCls2").selectOption("kitchen"); await p.locator("#evdSave").click(); await noteIs("saved");
    await p.locator("#evdEdit .evdin").setInputFiles(png);
    await p.waitForFunction(() => document.querySelectorAll("#evdEdit .evdm img").length === 1, null, { timeout: 8000 });
    check("🎒 Assets ▸ ＋ New asset in the kitchen class, with its picture; the class filter lists it", await ev((n) => { const sel = document.getElementById("evdCls"); return getComputedStyle(sel).display !== "none" && H3Env.state.S.assets.some((a) => a.name === n && a.cls === "kitchen" && a.media.length === 1); }, TAG + " Fridge"));
    // into the kitchen
    await p.locator('#evdTabs [data-tab="location"]').click();
    await p.locator("#evdList .envcard", { hasText: TAG + " Kevins house" }).click();
    const fid = await ev((n) => H3Env.state.S.assets.find((a) => a.name === n).id, TAG + " Fridge");
    await kitchen.locator(".evdaddasset").selectOption(fid);
    await p.waitForFunction((n) => { const s = [...document.querySelectorAll("#evdEdit .evdsub")].find((x) => x.querySelector(".evdsubname").value === "Kitchen"); return s && [...s.querySelectorAll(".envchip")].some((c) => c.textContent.includes(n)); }, TAG + " Fridge", { timeout: 5000 });
    check("＋ asset: the fridge is in the Kitchen field (a chip)", true);
    // ✨ build
    await ev(() => { window.__gen = []; window.generateFrom = async (gm, prompt) => { window.__gen.push({ gm, prompt, once: window.H3GenOnce ? { n: window.H3GenOnce.refs.length, only: window.H3GenOnce.only, roles: window.H3GenOnce.refs.map((r) => r.role + ":" + r.why) } : null }); }; });
    await p.locator("#evdEdit .evdsub", { has: p.locator('.evdsubname[value="Bedroom"]') }).locator(".evdbuild").click();
    await noteIs("add a picture of the bedroom first");
    check("✨ Build on the Bedroom (no picture yet): it says what to add first, nothing sent", await ev(() => window.__gen.length === 0));
    await kitchen.locator(".evdbuild").click(); await noteIs("queued");
    const g = await ev(() => window.__gen[0]);
    check("✨ Build on the Kitchen: a picture render with the empty kitchen + the fridge as its ONLY references, the prompt keeps the room",
      g && g.gm === "image" && g.once && g.once.only === true && g.once.n === 2 && /^environment:/.test(g.once.roles[0]) && /Fridge/.test(g.once.roles[1]) && /exactly as in picture 1/.test(g.prompt), g);
    // 🗂 dataset
    await p.locator("#evdDataset").click(); await noteIs("files with captions");
    check("🗂 Create dataset: a folder with the pictures + captions, its path said", await ev(() => /🗂 1 files with captions in .*dataset/.test(document.getElementById("evdNote").textContent)));
    // 🗑
    await p.locator("#evdDel").click(); await p.waitForSelector("#notedlg #note_ok", { timeout: 5000 }); await p.locator("#note_ok").click();
    await p.waitForFunction((n) => !H3Env.state.S.locations.some((l) => l.name === n), TAG + " Kevins house", { timeout: 5000 });
    check("🗑 Delete asks in the app's own box, then the location (and its folder) is gone", true);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e).toString().slice(0, 900)); }
  finally {
    try { await ev(async (tag) => { const j = await (await fetch("/api/env")).json(); const post = (b) => fetch("/api/env/do", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
      for (const l of j.locations || []) if (l.name.startsWith(tag)) await post({ do: "remove-location", id: l.id });
      for (const a of j.assets || []) if (a.name.startsWith(tag)) await post({ do: "remove-asset", id: a.id }); }, TAG); } catch (e) { /* left */ }
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
