#!/usr/bin/env node
/* bitGen Studio 3.343.0 against the RUNNING app (+ a real browser): 🏛 the council for 🎯 goals. Two made-up characters (through the API,
 * removed after); 🏛 beside 🎯 opens its panel: Planner / Critic / Reviews, the same character twice refused; with it on a goal sends the
 * council; the goal card shows what they said and the reply ends with the critic's verdict. The goal run is stood in for
 * (/api/agent/goal answered here) - lib/goalCouncil.js is covered by test-council343.js. No Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const A = "Pia Councilui", B = "Quin Councilui";
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  let goalBody = null, polls = 0;
  try {
    await p.route("**/api/agent/goal", async (rt) => { goalBody = JSON.parse(rt.request().postData() || "{}"); await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "gtest" }) }); });
    await p.route("**/api/agent/goal/gtest", async (rt) => { polls++; const done = polls > 2;
      await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "gtest", goal: "make a poster", status: done ? "done" : "running", current: done ? -1 : 0, ended: done ? 1 : 0, summary: "", notes: [], dir: "",
        verdict: done ? true : null, plan: [{ do: "new doc 800x600", check: "a doc", status: done ? "done" : "doing", said: done ? "a doc is open" : "", tools: [] }],
        council: [{ who: A, role: "planner", text: "1. make a poster" }, { who: B, role: "critic", text: "- step 1 is too vague" }, { who: A, role: "planner", text: "1. new doc 800x600" }, { who: B, role: "critic", text: "OK - the plan is good to go." }].concat(done ? [{ who: B, role: "critic", text: "MET: a doc is open" }] : []) }) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Council && document.getElementById("ptCouncil") && window.H3Goal, null, { timeout: 60000 });
    await ev(async (ns) => { localStorage.removeItem("h3.goal.council"); localStorage.setItem("h3.chat.talk", ""); for (const n of ns) { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }).catch(() => {}); await fetch("/api/characters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n }) }); } }, [A, B]);
    const b0 = await ev(() => { const g = document.getElementById("ptGoal"), c = document.getElementById("ptCouncil"); return { next: g.nextElementSibling === c, title: c.title, params: H3Council.params() }; });
    check("🏛 sits right beside 🎯 in the Prompt docker; off by default (a goal sends no council)", b0.next && /The council/.test(b0.title) && b0.params === null, b0);
    await ev(() => { const d = document.getElementById("promptdock"); if (d && d.classList.contains("collapsed")) toggleCollapse("promptdock"); });
    await ev(() => H3Council.panel()); await p.waitForSelector("#ptCouncilPanel #pcPlanner");
    const opts = await ev(() => [...document.querySelectorAll("#pcPlanner option")].map((o) => o.value));
    check("…its panel lists your characters for the Planner and the Critic, with Reviews (2)", opts.includes("Pia Councilui") && opts.includes("Quin Councilui") && (await ev(() => document.getElementById("pcRounds").value)) === "2", opts);
    await p.selectOption("#pcPlanner", A); await p.selectOption("#pcCritic", A); await p.check("#pcOn");
    check("…the same character twice: refused (a warning, nothing sent)", /two different characters/.test(await ev(() => document.getElementById("pcNote").textContent)) && (await ev(() => H3Council.params())) === null);
    await p.selectOption("#pcCritic", B);
    const pr = await ev(() => ({ p: H3Council.params(), lit: /solid/.test(document.getElementById("ptCouncil").style.outline), title: document.getElementById("ptCouncil").title }));
    check("…Pia plans, Quin criticises: on (🏛 lit, its tooltip says who)", pr.p && pr.p.planner === A && pr.p.critic === B && pr.p.rounds === 2 && pr.lit && /Pia Councilui plans, Quin Councilui criticises/.test(pr.title), pr);
    await p.keyboard.press("Escape");
    await ev(() => { H3Goal.set(true); });
    await ev(() => { window.__r = chatSend("make a poster"); });
    await p.waitForFunction(() => { const c = document.querySelector("#chatlog .goalcard .gcouncil"); return c && /MET/.test(c.textContent); }, null, { timeout: 15000 });
    await p.waitForTimeout(600);
    const card = await ev(() => { const c = document.querySelector("#chatlog .goalcard"); const L = [...document.querySelectorAll("#chatlog .cm.assistant")]; return { council: c.querySelector(".gcouncil").textContent, shown: c.querySelector(".gcouncil").style.display !== "none", reply: L[L.length - 1].textContent }; });
    check("a goal with the council on sends {planner, critic, rounds} with it", goalBody && goalBody.council && goalBody.council.planner === A && goalBody.council.critic === B && goalBody.council.rounds === 2, goalBody);
    check("…the goal card shows what the council said (the plan, the critic's problem, the revision, OK, MET)", card.shown && /step 1 is too vague/.test(card.council) && /OK - the plan is good to go/.test(card.council) && /MET: a doc is open/.test(card.council), card.council);
    check("…and the reply ends with the critic's verdict", /critic says the goal is met/.test(card.reply), card.reply);
    await ev(() => { H3Goal.set(false); const s = H3Council.load(); s.on = false; H3Council.save(s); });
    await p.screenshot({ path: "/tmp/council343.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  try { await ev(async (ns) => { for (const n of ns) await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }); localStorage.removeItem("h3.goal.council"); localStorage.setItem("h3.chat.goal", "0"); }, [A, B]); } catch (e) { /* fine */ }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
