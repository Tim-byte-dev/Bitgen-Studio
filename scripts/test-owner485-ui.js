#!/usr/bin/env node
/* (head copied from test-env463-ui.js; 3.485.0 below) bitGen Studio 3.463.0 against the RUNNING app (+ a real browser): 🌍 ENVIRONMENTS, clicked the way Tim clicks it. Tim (19 Dec): "kevins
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
const TAG = "T485 " + process.pid, WHO = "Rly" + process.pid, NPC = "Sarah " + process.pid;
/* 3.485.0 in a REAL browser, clicked as Tim clicks (Tim: "a dropdown of characters to the top of the location being added or edited, with list
 * of names belongs to, add "public" … "unknown" … NPC's"): 👤 Belongs to at the top of a location - a house named for a character is hers;
 * a pet shop ❓ Unknown, then ＋ a new NPC… owns it (👥 NPCs lists her); a park 🌐 Public. Everything made is deleted. */
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { if (window.top !== window || sessionStorage.getItem("t485")) return; sessionStorage.setItem("t485", "1"); localStorage.removeItem("h3.menudock.items"); } catch (e) { /* fine */ } });
  const ev = (f, a) => p.evaluate(f, a);
  const ask = async (v) => { await p.waitForFunction(() => document.getElementById("askdlg") && document.getElementById("askdlg").open, null, { timeout: 5000 }); await p.locator("#ask_input").fill(v); await p.locator("#ask_ok").click(); };
  const noteIs = (re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById("evdNote").textContent), re, { timeout: 8000 });
  const env = () => ev(async () => (await fetch("/api/env")).json());
  const newLoc = async (name) => { await p.locator("#evdNew").click(); await ask(name); await p.waitForFunction((t) => document.getElementById("evdName") && document.getElementById("evdName").value === t, name, { timeout: 8000 }); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3MenuDock && document.querySelector('#mdCol [data-md="dock:envdock"]') && window.H3Env, null, { timeout: 30000 });
    await ev(async (n) => { await fetch("/api/characters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, type: "person" }) }); }, WHO);
    await p.waitForTimeout(1200);
    await ev(() => { for (const f of document.querySelectorAll(".secfloat, .pf-float")) if (f.id !== "sf-menudock") f.style.display = "none"; if (window.FileDialog) window.FileDialog.enabled = false; });
    const shown = () => ev(() => { const d = document.getElementById("envdock"); return !!d && !d.classList.contains("dockgone"); });
    if (!(await shown())) await p.locator('#mdCol [data-md="dock:envdock"]').click();
    await p.waitForFunction(() => { const d = document.getElementById("envdock"); return d && !d.classList.contains("dockgone"); }, null, { timeout: 5000 });
    await ev(() => { const d = document.getElementById("envdock"); if (d.classList.contains("collapsed") && typeof toggleCollapse === "function") toggleCollapse("envdock"); });
    // a house named for her
    await newLoc(`${TAG} ${WHO}'s house`);
    const top = await ev(() => { const e = document.getElementById("evdEdit"), o = document.getElementById("evdOwner"); return { first: e.firstElementChild && e.firstElementChild.classList.contains("evdowner"), value: o && o.value, opts: o ? [...o.options].map((x) => x.textContent) : [], row: e.querySelector(".evdowner").textContent }; });
    const j1 = await env(), h1 = j1.homes.find((h) => h.name === WHO), l1 = j1.locations.find((l) => l.name === `${TAG} ${WHO}'s house`);
    check(`👤 Belongs to at the TOP of the location: — not said, 🌐 Public, ❓ Unknown, the characters, ＋ a new NPC; "${WHO}'s house" = ${WHO}'s (picked by its name) and her 🏠 home`,
      top.first && top.value === "char:" + WHO && top.opts.includes("🌐 Public - everyone's") && top.opts.includes("❓ Unknown - someone not met yet") && top.opts.includes(WHO) && top.opts.includes("＋ a new NPC…") && /🏠/.test(top.row) && h1.home_location === l1.id, top);
    // a pet shop: ❓ Unknown, then ＋ a new NPC… owns it
    await newLoc(`${TAG} Pet shop`);
    await p.selectOption("#evdOwner", "unknown"); await noteIs("owner unknown");
    check("❓ Unknown picked: the pet shop's owner is someone not met yet", (await env()).locations.find((l) => l.name === `${TAG} Pet shop`).owner === "unknown");
    await p.selectOption("#evdOwner", "__newnpc"); await ask(NPC);
    await p.waitForFunction(() => { const d = document.getElementById("askdlg"); return d && d.open && /Who they are/.test(document.getElementById("ask_label").textContent); }, null, { timeout: 5000 });
    await ask("a cheerful woman, green apron");
    await noteIs("owns");
    const j2 = await env(), sh = j2.locations.find((l) => l.name === `${TAG} Pet shop`), np = (j2.npcs || []).find((n) => n.name === NPC);
    check(`＋ a new NPC…: ${NPC} made (who she is kept) and the pet shop is hers - the dropdown shows her`, np && sh.owner === "npc:" + np.id && /green apron/.test(np.description) && (await ev(() => document.getElementById("evdOwner").value)) === "npc:" + np.id, { np, owner: sh.owner });
    await p.locator('#evdTabs [data-tab="npc"]').click(); await p.waitForTimeout(300);
    const card = await ev((n) => { const c = [...document.querySelectorAll("#evdList .envcard")].find((x) => x.querySelector(".nm").textContent === n); return c ? c.textContent : ""; }, NPC);
    check("👥 NPCs tab: she is listed - owns the pet shop", new RegExp(`owns ${TAG} Pet shop`).test(card), card);
    // 3.486.0: 📷 her picture, then ↗ Full character
    await p.locator("#evdList .envcard", { hasText: NPC }).click(); await p.waitForTimeout(300);
    const png = path.join(os.tmpdir(), "t486.png"); fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
    await p.locator("#evdEdit [data-npc] .evdin").setInputFiles(png);
    await p.waitForFunction(() => document.querySelectorAll("#evdEdit [data-npc] .evdm img").length === 1, null, { timeout: 8000 });
    check("3.486.0 📷 a picture of the NPC (shown in her strip, and on her card)", (await ev(() => !!document.querySelector("#evdList .envcard.on img"))));
    await p.locator("#evdPromote").click(); await p.waitForFunction(() => document.getElementById("notedlg") && document.getElementById("notedlg").open, null, { timeout: 5000 }); await p.locator("#note_ok").click();
    await noteIs("is a character now");
    const j3 = await env(), ch = await ev(async (n) => { const r = await fetch("/api/characters"); const j = await r.json(); const L = Array.isArray(j) ? j : j.characters || []; return L.find((c) => c.name === n) || null; }, NPC);
    check("↗ Full character: she is a character now (her picture hers), gone from 👥 NPCs, the pet shop belongs to her as a character",
      ch && (ch.images || []).length === 1 && !(j3.npcs || []).some((n) => n.name === NPC) && j3.locations.find((l) => l.name === `${TAG} Pet shop`).owner === "char:" + NPC, { ch: ch && { name: ch.name, images: ch.images } });
    // a park: 🌐 Public
    await p.locator('#evdTabs [data-tab="location"]').click(); await p.waitForTimeout(300);
    await newLoc(`${TAG} Park`);
    await p.selectOption("#evdOwner", "public"); await noteIs("public");
    check("🌐 Public picked for the park", (await env()).locations.find((l) => l.name === `${TAG} Park`).owner === "public");
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally {
    try { await ev(async (o) => { const post = (x) => fetch("/api/env/do", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(x) });
      const j = await (await fetch("/api/env")).json(); for (const l of j.locations || []) if (l.name.startsWith(o.tag)) await post({ do: "remove-location", id: l.id });
      for (const n of j.npcs || []) if (n.name === o.npc) await post({ do: "remove-npc", id: n.id });
      await fetch("/api/characters/" + encodeURIComponent(o.who), { method: "DELETE" }); await fetch("/api/characters/" + encodeURIComponent(o.npc), { method: "DELETE" }); }, { tag: TAG, who: WHO, npc: NPC }); } catch (e) { /* left */ }
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
