#!/usr/bin/env node
/* bitGen Studio 3.441.0 against the RUNNING app (+ a real browser): 🔍 KEVIN LOOKS OVER HIS OWN WORK BEFORE "DONE". Tim (17 Dec, verbatim): "add the
 * library descriptions written by the character and kevin critiquing his own work". Kevin changes a local website (as in 3.440.0); his first
 * look says FIX (the picture he added has no alt text - bitGen's check saw it), the fix becomes step 4 on the card, his second look says GOOD;
 * the card shows his words, the reply "🔍 … looked over it and is happy with it". The goal's POST carries who (his name).
 *   A local website (websites/UI441 Cafe/ in the project) and Kevin, the designer. In the prompt chat: "Kevin, change the heading of the UI441 Cafe
 *   website to Fresh bread daily" + Enter -> his answer with its DESIGN line (the REAL talk() in this process, a stand-in LLM) -> his 🎯 goal
 *   starts by itself -> /api/agent/goal answered by the REAL lib/goalAgent.js here: its plan (a stand-in) and its steps (a stand-in model that
 *   calls the REAL site tools: site_read, site_write, site_check) -> the card shows the steps and "🌐 open the page"; clicked, the page (the
 *   app's /api/localsites preview) has the new heading; the file on disk too, with its old version kept for undo. */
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
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const GA = require(path.join(ROOT, "lib", "goalAgent.js")), LS = require(path.join(ROOT, "lib", "localSites.js")), ST = require(path.join(ROOT, "lib", "siteAgentTools.js")).TOOLS;
  const NAME = "UI441 Kevin Self", SITE = "UI441 Cafe", sd = path.join(LS.base(), SITE);
  try { C.remove(NAME); } catch (e) { /* none */ }
  fs.rmSync(sd, { recursive: true, force: true });
  C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A graphic designer.", designer: true, specialty: "graphic designer", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Kev" } }));
  LS.create(SITE, undefined, { title: "UI441 Cafe" });
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const goals = {}, looks = [];
  try {
    await p.route("**/api/characters/talk", async (r) => { const q = JSON.parse(r.request().postData() || "{}");
      const j = await M.talk(core, { name: q.name, text: q.text, turns: q.turns || [], complete: async () => ({ ok: true, text: "Easy - on it.\nDESIGN: on the UI441 Cafe website change the main heading to Fresh bread daily" }) });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }); });
    await p.route("**/api/characters/initiative/due", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ due: [] }) }));
    // his goal: the REAL goal agent in this process - a stand-in plans it, a stand-in model calls the REAL site tools for each step
    const plan = JSON.stringify({ steps: [{ do: "site_read UI441 Cafe index.html", check: "the heading is there" }, { do: "site_write index.html with the new heading", check: "the file changed" }, { do: "site_check UI441 Cafe", check: "no problems" }] });
    const turn = async (o) => {
      const n = +((/NOW STEP (\d+) of/.exec(o.messages[1].content) || [])[1] || 0), ctx = {};
      if (/Fix what I found/.test(o.messages[1].content)) { const rd = await ST.site_read.run({ site: SITE, file: "index.html" }, ctx); await ST.site_write.run({ site: SITE, file: "index.html", text: rd.text.replace('<img src="style.css">', '<img src="style.css" alt="fresh loaves">') }, ctx); const ck = await ST.site_check.run({ site: SITE }, ctx); return { ok: true, text: "DONE: alt text added - " + (ck.ok ? "no problems" : "problems") + " - preview " + ck.url, steps: [{ tool: "site_write", ok: true }] }; }
      if (n === 1) { const rd = await ST.site_read.run({ site: SITE, file: "index.html" }, ctx); return { ok: true, text: "DONE: read index.html (" + rd.size + " characters, the heading is UI441 Cafe)", steps: [{ tool: "site_read", ok: true }] }; }
      if (n === 2) { const rd = await ST.site_read.run({ site: SITE, file: "index.html" }, ctx); const w = await ST.site_write.run({ site: SITE, file: "index.html", text: rd.text.replace("<h1>UI441 Cafe</h1>", '<h1>Fresh bread daily</h1><img src="style.css">') }, ctx); return { ok: true, text: "DONE: index.html changed (" + w.lines.changed + " lines)", steps: [{ tool: "site_write", ok: true }] }; }
      const ck = await ST.site_check.run({ site: SITE }, ctx); return { ok: true, text: "DONE: checked - " + (ck.ok ? "no problems" : ck.problems.length + " problems") + " - preview " + ck.url, steps: [{ tool: "site_check", ok: true }] };
    };
    await p.route("**/api/agent/goal", async (r) => { const q = JSON.parse(r.request().postData() || "{}");
      const s = GA.start(core, { goal: q.goal, llm_file: q.llm_file, who: q.who, char: q.char, dir: "", turn, ask: async () => ({ ok: true }),
        complete: async (o) => { const sys = o.messages[0].content; if (/The work below is YOURS/.test(sys)) { looks.push(o.messages); return { ok: true, text: looks.length === 1 ? "FIX:\n- the new picture has no alt text - add one" : "GOOD: the heading reads well and the page checks clean" }; } return { ok: true, text: plan }; } }); goals[s.id] = q;
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(s) }); });
    await p.route(/\/api\/agent\/goal\/g[^/]+$/, async (r) => { const id = r.request().url().split("/").pop(); let v; try { v = GA.view(id); } catch (e) { v = { error: e.message }; } await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(v) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && window.H3Talk && window.H3Goal, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    const listed = await ev(async (s) => ((await (await fetch("/api/localsites")).json()).sites || []).some((x) => x.site === s), SITE);
    check("the local website is in the project (GET /api/localsites)", listed);
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); if (H3Talk.who()) H3Talk.set(""); });
    await p.waitForTimeout(400);
    await p.locator('#chatTabs .ctab[data-id="+"]').click();
    await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    await p.locator("#chatTabPop .ctrow", { hasText: NAME }).locator(".ctone").click(); await p.waitForTimeout(500);
    await p.locator("#prompt").fill("change the heading of the UI441 Cafe website to Fresh bread daily"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => /looked over it and is happy with it/.test((document.getElementById("chatlog") || {}).textContent || ""), null, { timeout: 40000 });
    const gid = Object.keys(goals)[0], g = goals[gid], v = GA.view(gid);
    check("Kevin's DESIGN goal was started with his name (who) and his profile (char) - so he looks it over in his own voice", !!g && g.who === "Kev" && g.char === NAME, g);
    check("his first look saw what bitGen checked on the page he changed (the picture without alt text) and said FIX; the fix became step 4; the second look GOOD",
      looks.length === 2 && /without alt text/.test(looks[0][1].content) && v.plan.length === 4 && /^Fix what I found when I looked over my own work: the new picture has no alt text/.test(v.plan[3].do) && v.plan[3].status === "done" && v.selfOk === true, { looks: looks.map((l) => l[1].content.slice(-300)), plan: v.plan.map((s) => [s.do, s.status]) });
    const card = await ev(() => { const c = [...document.querySelectorAll("#chatlog *")].filter((e) => e.querySelector && e.querySelector(".gcouncil")).pop(); return c ? c.textContent : ""; });
    check("the card shows his own words: 'looks over own work' - FIX: …, then GOOD: …; and step 4", /looks over own work[\s\S]*FIX: the new picture has no alt text[\s\S]*GOOD: the heading reads well/.test(card) && /Fix what I found/.test(card), card.slice(0, 900));
    check("the reply under the card: 🔍 … looked over it and is happy with it", new RegExp("🔍 Kev looked over it and is happy with it").test(await ev(() => document.getElementById("chatlog").textContent)));
    const disk = fs.readFileSync(path.join(sd, "index.html"), "utf8");
    check("the page on disk: the new heading and the picture WITH its alt text (his fix)", /<h1>Fresh bread daily<\/h1><img src="style\.css" alt="fresh loaves">/.test(disk), disk.slice(0, 400));
    // as Tim would: the floating Basic Settings put away (S), the chat scrolled to its link
    if (await ev(() => { const f = document.getElementById("sf-basic"); return !!f && f.getBoundingClientRect().height > 0 && getComputedStyle(f).display !== "none"; })) { await ev(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press("s"); await p.waitForTimeout(400); }
    // room for the chat, as Tim would make it: the other tall docks folded (their ▾), the chat's splitter pulled down
    await ev(() => { for (const d of document.getElementById("maincol").children) if (d.id && d.id !== "chatdock" && /dock$/.test(d.id) && d.getBoundingClientRect().height > 120 && !d.classList.contains("collapsed")) toggleCollapse(d.id); setVar("ch2", 360); reflowSoon();
      const pd = document.getElementById("promptdock"); if (pd && getComputedStyle(pd).position === "fixed") { window.__pd440 = [pd.style.left, pd.style.top]; pd.style.left = "1220px"; pd.style.top = "80px"; } });   // a floating prompt box dragged off the chat
    await p.waitForTimeout(600);
    await ev(() => { const a = [...document.querySelectorAll("#chatlog a")].filter((x) => /open the page/.test(x.textContent)).pop(); a.scrollIntoView({ block: "center" }); });
    const [tab] = await Promise.all([p.context().waitForEvent("page"), p.locator("#chatlog a", { hasText: "🌐 open the page" }).last().click()]);
    await tab.waitForLoadState("domcontentloaded");
    check("'🌐 open the page' on the card, clicked: the page opens with his fixed picture", /alt="fresh loaves"/.test(await tab.content()) && /\/api\/localsites\/UI441%20Cafe\/index\.html$/.test(tab.url()), tab.url());
    await tab.close();
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => { H3Talk.set(""); const pd = document.getElementById("promptdock"); if (window.__pd440) { pd.style.left = window.__pd440[0]; pd.style.top = window.__pd440[1]; } }); } catch (e) { /* fine */ }
  await b.close();
  try { C.remove(NAME); } catch (e) { /* fine */ }
  fs.rmSync(sd, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
