#!/usr/bin/env node
/* bitGen Studio 3.454.0 against the RUNNING app (+ a real browser): 🧹 A CHARACTER'S FRESH START + 🎨 THE DESIGNER TICK. Tim (18 Dec):
 * "kevin is still resisting, add a clear chat button to each characters chat, it might be doing a rag and repeating itself". 🎭 Jess's tab
 * has a 🧹 - clicked from another tab it empties hers and stamps her fresh start; ↺ Undo takes it back. ✏ Kev (Specialty "graphic
 * designer") ▸ 🎨 Designer ticked; untick + Save = off. The talk itself is a stand-in (page.route). */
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
const A = "UI454 Jessica Lane", B = "UI454 Kevin Ross";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js"));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const DSF = path.join(ROOT, "docker_status.json"), fs = require("fs"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  try {
    Ch.writeProfile(Object.assign(Ch.blank(A), { name: A, type: "person", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Jess" } }));
    Ch.writeProfile(Object.assign(Ch.blank(B), { name: B, type: "person", llm_file: "stand-in.gguf", specialty: "graphic designer: posters, logos", bitgen: { speaksAs: "Kev" } }));
    await p.route("**/api/characters/talk**", async (r) => { const q = JSON.parse(r.request().postData() || "{}");
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: q.name, speaks: "Jess", reply: `(Jess) you said: ${q.text}` }) }); });
    await p.addInitScript(() => { try { if (!sessionStorage.getItem("ui454")) { localStorage.removeItem("h3.chattabs.v1"); sessionStorage.setItem("ui454", "1"); } localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && document.getElementById("chatTabs") && window.H3Talk, null, { timeout: 90000 });
    await p.waitForTimeout(1500);
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await p.waitForTimeout(400);
    await p.locator('#chatTabs .ctab[data-id="+"]').click();
    await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    await p.locator("#chatTabPop .ctrow", { hasText: "Jess (UI454 Jessica Lane)" }).locator(".ctone").click(); await p.waitForTimeout(500);
    const z = await ev((a) => { const t = document.querySelector(`#chatTabs .ctab[data-id="c:${a}"]`); const m = document.querySelector('#chatTabs .ctab[data-id="main"]'); return { has: !!(t && t.querySelector(".cz")), tip: t && t.querySelector(".cz") ? t.querySelector(".cz").title : "", main: !!(m && m.querySelector(".cz")) }; }, A);
    check("🎭 Jess's tab has a 🧹 (the 💬 Chat tab does not) - its tip says a fresh start, nothing deleted", z.has && !z.main && /fresh start[\s\S]*nothing is deleted/.test(z.tip), z);
    await p.locator("#prompt").fill("hi Jess"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .cm.assistant")].some((e) => /you said: hi Jess/.test(e.textContent)), null, { timeout: 8000 });
    await p.locator('#chatTabs .ctab[data-id="main"]').click(); await p.waitForTimeout(300);   // the 🧹 works from another tab too
    await p.locator(`#chatTabs .ctab[data-id="c:${A}"] .cz`).click();
    await p.waitForFunction(() => /starts fresh: the chat is cleared/.test((document.getElementById("chatnote") || {}).textContent || ""), null, { timeout: 8000 });
    const after = await ev(() => ({ log: document.getElementById("chatlog").textContent.trim(), turns: (window.H3Talk.turns || {}) }));
    const pr = Ch.readProfile(A);
    check("🧹 on her tab: her tab shown and emptied, the note says she starts fresh, her profile has the fresh start", !/you said: hi Jess/.test(after.log) && !!(pr.bitgen && pr.bitgen.freshSince) && ((after.turns[A] || []).length === 0), { log: after.log.slice(0, 200), bitgen: pr.bitgen });
    await p.locator("#chatnote .cfundo").click();
    await p.waitForFunction(() => /recalls older talks again/.test((document.getElementById("chatnote") || {}).textContent || ""), null, { timeout: 6000 });
    check("↺ Undo: older talks recalled again", !(Ch.readProfile(A).bitgen || {}).freshSince);
    // ✏ Kev ▸ the 🎨 Designer tick: on (his Specialty says designer), untick + Save = off
    await ev(() => window.bgCharacters && window.bgCharacters.refresh());
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), B, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), B);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    const ck = await ev(() => { const c = document.getElementById("chDesigner"); return c ? { on: c.checked, label: c.parentElement.textContent.trim() } : null; });
    check("✏ Kev ▸ 🎨 Designer: ticked (his Specialty says graphic designer) - \"Designs in bitGen (image editor, AI pictures, print PDF)\"", ck && ck.on && /Designs in bitGen/.test(ck.label), ck);
    await p.locator("#chDesigner").uncheck(); await p.locator("#chSave").click();
    await p.waitForTimeout(1500);
    check("…unticked + Save: he is not the designer (profile.designer false)", Ch.readProfile(B).designer === false, Ch.readProfile(B).designer);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  for (const n of [A, B]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
