#!/usr/bin/env node
/* bitGen Studio 3.442.0 against the RUNNING app (+ a real browser): 📒 RECIPES. Tim (17 Dec, verbatim): "we'll keep kevin to editing local websites
 * in the project , add recipes and the graded jobs".
 *   🎯 on (its button), a goal typed in the prompt chat + Enter -> the goal runs (the REAL lib/goalAgent.js in this process, a stand-in model)
 *   -> its card ends with 📒 Keep as a recipe -> clicked: "📒 kept as the recipe …" and the recipe is one of Tim's skills (the app's
 *   /api/skills lists it) -> a similar goal typed -> its card says "📒 started from the recipe …" and the planner was given its steps. */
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
  const core = require(path.join(ROOT, "lib", "core.js")), GA = require(path.join(ROOT, "lib", "goalAgent.js")), R = require(path.join(ROOT, "lib", "goalRecipes.js")), SK = require(path.join(ROOT, "lib", "skills.js"));
  const T = "Qx" + process.pid, made = [], plans = [];
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const json = (rt, o, st) => rt.fulfill({ status: st || 200, contentType: "application/json", body: JSON.stringify(o) });
  try {
    const complete = async (o) => { if (/You plan work/.test(o.messages[0].content)) { plans.push(o.messages[0].content); return { ok: true, text: JSON.stringify({ steps: [{ do: "editor_design a " + T + " sale poster, red", check: "every layer is there" }, { do: "editor_proof", check: "no problems" }] }) }; } return { ok: true, text: "x" }; };
    const turn = async () => ({ ok: true, text: "DONE: looks right", steps: [] });
    // the goal endpoints answered by the REAL goal agent + recipes in this process (routes/goalRecipes.js does the same on the server)
    await p.route("**/api/agent/goal", async (rt) => { const q = JSON.parse(rt.request().postData() || "{}"); await json(rt, GA.start(core, { goal: q.goal, llm_file: "stand-in.gguf", dir: "", complete, turn, ask: async () => ({ ok: true }) })); });
    await p.route(/\/api\/agent\/goal\/g[^/]+$/, async (rt) => { try { await json(rt, GA.view(rt.request().url().split("/").pop())); } catch (e) { await json(rt, { error: e.message }, 404); } });
    await p.route(/\/api\/agent\/goal\/g[^/]+\/recipe$/, async (rt) => { const id = rt.request().url().split("/").slice(-2)[0]; try { const k = R.keep(GA.view(id), JSON.parse(rt.request().postData() || "{}")); GA.markKept(id, k.name); made.push(k.name); await json(rt, Object.assign({ ok: true }, k)); } catch (e) { await json(rt, { ok: false, error: e.message }, e.status || 500); } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Goal && document.getElementById("ptGoal") && window.H3Talk, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { if (H3Talk.who()) H3Talk.set(""); const d = document.getElementById("chatdock"); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock");
      for (const x of document.getElementById("maincol").children) if (x.id && x.id !== "chatdock" && /dock$/.test(x.id) && x.getBoundingClientRect().height > 120 && !x.classList.contains("collapsed")) toggleCollapse(x.id);
      setVar("ch2", 380); reflowSoon(); const pd = document.getElementById("promptdock"); if (pd && getComputedStyle(pd).position === "fixed") { window.__pd442 = [pd.style.left, pd.style.top]; pd.style.left = "1220px"; pd.style.top = "80px"; } });
    await p.waitForTimeout(1500);
    if (await ev(() => !H3Goal.on())) { await ev(() => H3PtRing.open()); await p.locator("#ptGoal").click(); await ev(() => H3PtRing.close()); }
    check("🎯 on (its button)", await ev(() => H3Goal.on()));
    const okNote = async () => { if (await ev(() => document.getElementById("notedlg").open)) await p.locator("#note_ok").click(); };   // its note (OK), as Tim would
    await okNote();
    const send = async (t) => { await okNote(); await p.locator("#prompt").fill(t); await p.locator("#prompt").press("Enter"); };
    await send(`make a ${T} sale poster in red for the shop window`);
    await p.waitForFunction(() => { const c = [...document.querySelectorAll("#chatlog .goalcard")].pop(); return c && c.querySelector(".gkeep button"); }, null, { timeout: 30000 });
    check("the goal finished well: its card offers 📒 Keep as a recipe (no recipe of this kind yet - none used)", await ev(() => { const c = [...document.querySelectorAll("#chatlog .goalcard")].pop(); return /📒 Keep as a recipe/.test(c.querySelector(".gkeep").textContent) && getComputedStyle(c.querySelector(".grecipe")).display === "none"; }) && !/A RECIPE THAT WORKED/.test(plans[0]));
    await ev(() => [...document.querySelectorAll("#chatlog .goalcard")].pop().querySelector(".gkeep button").scrollIntoView({ block: "center" }));
    await p.locator("#chatlog .goalcard .gkeep button").last().click();
    await p.waitForFunction(() => /📒 kept as the recipe/.test([...document.querySelectorAll("#chatlog .goalcard")].pop().querySelector(".gkeep").textContent), null, { timeout: 10000 });
    const name = made[0] || "";
    check("clicked: '📒 kept as the recipe <name>' on the card - a recipe now", /^recipe-qx\d+-sale-poster-red-shop/.test(name) && await ev((n) => [...document.querySelectorAll("#chatlog .goalcard")].pop().querySelector(".gkeep").textContent.includes(n), name), name);
    check("…it is one of Tim's skills - the app lists it (Settings ▸ Skills)", await ev(async (n) => ((await (await fetch("/api/skills")).json()).skills || []).some((s) => s.name === n && s.source === "yours" && /^Recipe \(a goal that worked\)/.test(s.description)), name));
    await send(`make a ${T} sale poster in blue for the shop door`);
    await p.waitForFunction(() => { const C = [...document.querySelectorAll("#chatlog .goalcard")]; return C.length >= 2 && /📒 started from the recipe/.test(C.pop().querySelector(".grecipe").textContent); }, null, { timeout: 30000 });
    check("a similar goal: its card says '📒 started from the recipe …'; the planner was given the recipe's steps", await ev((n) => [...document.querySelectorAll("#chatlog .goalcard")].pop().querySelector(".grecipe").textContent === "📒 started from the recipe " + n, name)
      && new RegExp("A RECIPE THAT WORKED BEFORE for a similar goal \\(" + name + "\\)[\\s\\S]*1\\. editor_design a " + T + " sale poster, red").test(plans[1] || ""), (plans[1] || "").slice(-400));
    await p.waitForFunction(() => /🎯 Done/.test(document.getElementById("chatlog").textContent.split("📒 started from").pop()), null, { timeout: 30000 });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => { if (H3Goal.on()) H3Goal.set(false); const pd = document.getElementById("promptdock"); if (window.__pd442) { pd.style.left = window.__pd442[0]; pd.style.top = window.__pd442[1]; } }); } catch (e) { /* fine */ }
  await b.close();
  for (const n of made) { try { SK.remove(n); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
