#!/usr/bin/env node
/* bitGen Studio 3.454.1 against the RUNNING app (+ a real browser): 🗑 DELETE A CHARACTER FROM ITS RIGHT-CLICK MENU. Tim (18 Dec): "add a
 * delete character to the right context menu over the character name, i will delete the other kevin so there is no confusion". Right-click
 * his prompt chat tab (or his name in the ✨ quick prompt) ▸ 🗑 Delete … ▸ bitGen's own box (Cancel keeps him; OK deletes him, closes his
 * tab, the note says so); the other Kevin stays. static/qpwho.js del(), ext/chatdock/chattabs.js contextmenu. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const A = "UI4541 Kevin Paul", B = "UI4541 Kevin Smith";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), fs = require("fs");
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => { errs.push("a native dialog: " + d.message()); d.dismiss().catch(() => {}); });
  const ev = (f, a) => p.evaluate(f, a);
  try {
    Ch.writeProfile(Object.assign(Ch.blank(A), { name: A, type: "person", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Kevin" } }));
    Ch.writeProfile(Object.assign(Ch.blank(B), { name: B, type: "person", llm_file: "stand-in.gguf", designer: true }));
    await p.addInitScript(() => { try { if (!sessionStorage.getItem("ui4541")) { localStorage.removeItem("h3.chattabs.v1"); sessionStorage.setItem("ui4541", "1"); } localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && document.getElementById("chatTabs") && window.H3Talk && window.H3QpWho && window.H3QuickPrompt, null, { timeout: 90000 });
    await p.waitForTimeout(1500);
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await p.waitForTimeout(400);
    // ＋ ▸ 💬 the other Kevin: his tab
    await p.locator('#chatTabs .ctab[data-id="+"]').click();
    await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    await p.locator("#chatTabPop .ctrow", { hasText: A }).locator(".ctone").click(); await p.waitForTimeout(500);
    const tab = p.locator(`#chatTabs .ctab[data-id="c:${A}"]`);
    check("his tab's tip says right-click has 🗑 delete", /right-click:[^"]*🗑 delete/.test(await tab.getAttribute("title")));
    // right-click his tab: the character menu with 🗑 Delete
    await tab.click({ button: "right" });
    await p.waitForSelector('#qpWhoCtx [data-act="delete"]', { timeout: 4000 });
    const items = await ev(() => [...document.querySelectorAll("#qpWhoCtx [data-act]")].map((x) => x.textContent.trim()));
    check("right-click on his tab: his menu - ✏ Edit, 🔊, 👗 … and 🗑 Delete UI4541 Kevin Paul…", items.includes(`🗑 Delete ${"UI4541 Kevin Paul"}…`) && items.some((t) => /^✏ Edit/.test(t)), items);
    // Cancel: nothing deleted
    await p.locator('#qpWhoCtx [data-act="delete"]').click();
    await p.waitForFunction(() => document.getElementById("notedlg") && document.getElementById("notedlg").open, null, { timeout: 4000 });
    const ask = await ev(() => ({ title: document.getElementById("note_title").textContent, body: document.getElementById("note_body").textContent }));
    check("bitGen's own box asks first (no native confirm): what goes - the folder, history, RefMods - and that it cannot be undone", /Delete UI4541 Kevin Paul/.test(ask.title + ask.body) && /cannot be undone/.test(ask.body) && /RefMods/.test(ask.body), ask);
    await p.locator("#note_cancel").click(); await p.waitForTimeout(600);
    check("Cancel: he is still there", !!Ch.readProfile(A));
    // again - OK
    await tab.click({ button: "right" }); await p.waitForSelector('#qpWhoCtx [data-act="delete"]', { timeout: 4000 });
    await p.locator('#qpWhoCtx [data-act="delete"]').click();
    await p.waitForFunction(() => document.getElementById("notedlg").open, null, { timeout: 4000 });
    await p.locator("#note_ok").click();
    await p.waitForFunction((a) => !document.querySelector(`#chatTabs .ctab[data-id="c:${a}"]`), A, { timeout: 8000 });
    await p.waitForTimeout(500);
    const note = await ev(() => (document.getElementById("chatnote") || {}).textContent || "");
    check("OK: he is deleted, his tab closed, the note says so; the other Kevin stays", !Ch.readProfile(A) && !!Ch.readProfile(B) && /🗑 UI4541 Kevin Paul deleted/.test(note), { note, gone: !Ch.readProfile(A) });
    // the ✨ quick prompt: right-click on the name of who answers - 🗑 there too
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    const listed = await ev(() => [...document.querySelectorAll("#qpWhoPop [data-who]")].map((x) => x.dataset.who));
    check("the ✨ quick prompt's list no longer has him", !listed.includes(A) && listed.includes(B), listed);
    await p.locator(`#qpWhoPop [data-who="${B}"]`).click({ button: "right" });
    await p.waitForSelector('#qpWhoCtx [data-act="delete"]', { timeout: 4000 });
    check("…right-click a name there: 🗑 Delete UI4541 Kevin Smith… in its menu too", /Delete UI4541 Kevin Smith/.test(await p.locator('#qpWhoCtx [data-act="delete"]').textContent()));
    await p.keyboard.press("Escape");
    check("no page errors, no native dialogs", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  for (const n of [A, B]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
