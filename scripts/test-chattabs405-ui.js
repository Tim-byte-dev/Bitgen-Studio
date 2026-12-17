#!/usr/bin/env node
/* bitGen Studio 3.405.0 against the RUNNING app (+ a real browser): 🗂 TABS IN THE PROMPT CHAT + 👥 A GROUP CHAT, clicked through.
 * Two characters of the test's own (Jessica Lane "Jess", Kevin Ross "Kev"). Their LLM answers are stand-ins (page.route on
 * /api/characters/talk, /api/rooms/turn and the 💌 initiative's due / compose) - the server side of a room turn is scripts/test-room341.js.
 * ＋ ▸ 💬 Jess = her tab; Enter talks to her; 💬 Chat = the assistant again; Kev writes first (💌) = his tab opens with a count, you stay
 * where you are; ＋ ▸ tick both ▸ 👥 Group chat = both answer in turn; a reply arriving while you look at another tab goes to its own
 * tab; a reload brings the tabs and their messages back; ✕ closes one. Cleaned up after. */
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
const A = "UI405 Jessica Lane", B = "UI405 Kevin Ross";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js"));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const rooms = []; let talkDelay = 0;
  try {
    Ch.writeProfile(Object.assign(Ch.blank(A), { name: A, type: "person", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Jess" } }));
    Ch.writeProfile(Object.assign(Ch.blank(B), { name: B, type: "person", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Kev" } }));
    await p.route("**/api/characters/talk", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); if (talkDelay) await new Promise((res) => setTimeout(res, talkDelay));
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: q.name, speaks: q.name === A ? "Jess" : "Kev", reply: `(${q.name === A ? "Jess" : "Kev"}) you said: ${q.text}` }) }); });
    await p.route("**/api/rooms/turn", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); rooms.push(q);
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: q.speaker, reply: q.speaker === A ? "Pasta, I think." : "Pasta's fine - with garlic bread." }) }); });
    await p.route("**/api/characters/initiative/due", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ due: [B] }) }));
    await p.route("**/api/characters/initiative/compose", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: B, text: "Hey Tim, are we still on for Friday?" }) }));
    await p.addInitScript(() => { try { if (!sessionStorage.getItem("ui405")) { localStorage.removeItem("h3.chattabs.v1"); sessionStorage.setItem("ui405", "1"); } localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && document.getElementById("chatTabs") && window.H3Talk && window.H3Initiative, null, { timeout: 90000 });
    await p.waitForTimeout(1500);
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); if (H3Talk.who()) H3Talk.set(""); });
    await p.waitForTimeout(400);
    const tabs = () => ev(() => [...document.querySelectorAll("#chatTabs .ctab")].map((x) => ({ id: x.dataset.id, t: x.querySelector(".nm") ? x.querySelector(".nm").textContent : x.textContent, on: x.classList.contains("on"), un: x.querySelector(".un") ? x.querySelector(".un").textContent : "" })));
    const t0 = await tabs();
    check("the prompt chat has its tab strip: 💬 Chat (open) and ＋", t0.length === 2 && t0[0].t === "💬 Chat" && t0[0].on && t0[1].id === "+", t0);
    // ＋ ▸ 💬 Jess
    await p.locator('#chatTabs .ctab[data-id="+"]').click();
    await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    const rowA = p.locator("#chatTabPop .ctrow", { hasText: "Jess (UI405 Jessica Lane)" });
    await rowA.locator(".ctone").click(); await p.waitForTimeout(500);
    const t1 = await tabs(), sel1 = await ev(() => ({ who: H3Talk.who(), sel: document.getElementById("chatTalk").value }));
    check("＋ ▸ 💬 on Jess: her tab 🎭 Jess opens and is the one shown; 🗣 is Jess", t1.some((x) => x.t === "🎭 Jess" && x.on) && sel1.who === A && sel1.sel === A, { t1, sel1 });
    await p.locator("#prompt").fill("hi Jess"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .cm.assistant")].some((e) => /you said: hi Jess/.test(e.textContent)), null, { timeout: 8000 });
    const lab = await ev(() => { const e = [...document.querySelectorAll("#chatlog .cm.assistant")].find((x) => /you said: hi Jess/.test(x.textContent)); return e.querySelector(".who").textContent; });
    check("Enter in her tab: Jess answers there, under \"Jess\"", /^(\d{2}:\d{2} : )?Jess$/.test(lab) /* 3.438.0: "12:50 : Jess" */, lab);
    // back to 💬 Chat
    await p.locator('#chatTabs .ctab[data-id="main"]').click(); await p.waitForTimeout(300);
    const m1 = await ev(() => ({ who: H3Talk.who(), has: /hi Jess/.test(document.getElementById("chatlog").textContent) }));
    check("💬 Chat: the assistant's chat again - Jess's talk is not in it; 🗣 the assistant", m1.who === "" && !m1.has, m1);
    // Kev writes first
    await ev(() => H3Initiative.tick(true)); await p.waitForTimeout(500);
    const t2 = await tabs(), m2 = await ev(() => ({ who: H3Talk.who(), has: /are we still on for Friday/.test(document.getElementById("chatlog").textContent), note: document.getElementById("chatnote").textContent }));
    const kev = t2.find((x) => x.t === "🎭 Kev");
    check("💌 Kev writes first: his tab 🎭 Kev opens with a count (1) - you stay in 💬 Chat, his words not in it; the note says so",
      kev && !kev.on && kev.un === "1" && t2.find((x) => x.id === "main").on && m2.who === "" && !m2.has && /Kev wrote to you/.test(m2.note), { t2, m2 });
    await p.locator(`#chatTabs .ctab[data-id="c:${B}"]`).click(); await p.waitForTimeout(300);
    const m3 = await ev(() => { const e = [...document.querySelectorAll("#chatlog .cm.assistant")].find((x) => /Friday/.test(x.textContent)); return { lab: e && e.querySelector(".who").textContent, reply: !!(e && e.querySelector(".initreply")), who: H3Talk.who() }; });
    const t3 = await tabs();
    check("…his tab: his message (💌 Kev, 💬 Reply), the count gone, 🗣 is Kev", m3.lab === "💌 " + B && m3.reply && m3.who === B && !t3.find((x) => x.t === "🎭 Kev").un, { m3, t3 });
    // 👥 group chat
    await p.locator('#chatTabs .ctab[data-id="+"]').click(); await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    check("…👥 Group chat stays off with one ticked", await (async () => { await p.locator("#chatTabPop .ctrow", { hasText: "Jess (UI405 Jessica Lane)" }).locator("input").check(); return ev(() => document.getElementById("chatTabGroup").disabled); })());
    await p.locator("#chatTabPop .ctrow", { hasText: "Kev (UI405 Kevin Ross)" }).locator("input").check();
    await p.locator("#chatTabGroup").click(); await p.waitForTimeout(500);
    const t4 = await tabs(), bar = await ev(() => getComputedStyle(document.getElementById("chatTalkBox")).display);
    check("＋ ▸ tick Jess + Kev ▸ 👥 Group chat (2): the tab 👥 Jess, Kev opens; 🗣 hidden there", t4.some((x) => x.t === "👥 Jess, Kev" && x.on) && bar === "none", { t4, bar });
    await p.locator("#prompt").fill("what shall we cook tonight?"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .cm.assistant")].filter((e) => !e.classList.contains("thinkmsg")).length >= 2, null, { timeout: 10000 });
    const g1 = await ev(() => [...document.querySelectorAll("#chatlog .cm")].map((e) => ({ r: e.classList.contains("assistant") ? "a" : "u", w: e.querySelector(".who").textContent, t: e.querySelector(".ctext") ? e.querySelector(".ctext").textContent : "", acts: !!e.querySelector(".cbacts") })));
    check("Enter in the group: Jess then Kev answer in turn, each under their name; no ↻ Retry / ⧉ Copy under your line",
      g1.length === 3 && g1[0].r === "u" && !g1[0].acts && /^\d{2}:\d{2} : Jess$/.test(g1[1].w) && /Pasta, I think/.test(g1[1].t) && /^\d{2}:\d{2} : Kev$/.test(g1[2].w) && /^\d{2}:\d{2} : you$/.test(g1[0].w) /* 3.438.0: "12:50 : Jess" */ && /garlic bread/.test(g1[2].t), g1);
    check("…each turn on the room (POST /api/rooms/turn): both seated, your line said once (Jess's turn), Kev hearing you and Jess",
      rooms.length === 2 && rooms[0].speaker === A && rooms[0].say[0] === "what shall we cook tonight?" && rooms[0].seats.join() === [A, B].join() && rooms[1].speaker === B && rooms[1].say.length === 0
      && rooms[1].lines.map((l) => l.who).join() === `You,${A}`, rooms);
    // a reply arriving while you look at another tab
    await p.locator(`#chatTabs .ctab[data-id="c:${A}"]`).click(); await p.waitForTimeout(300);
    talkDelay = 1500;
    await p.locator("#prompt").fill("are you awake?"); await p.locator("#prompt").press("Enter");
    await p.waitForTimeout(200);
    await p.locator('#chatTabs .ctab[data-id="main"]').click();
    await p.waitForTimeout(2200); talkDelay = 0;
    const m4 = await ev(() => ({ has: /you said: are you awake/.test(document.getElementById("chatlog").textContent) }));
    const t5 = await tabs();
    check("Jess's slow reply while you looked at 💬 Chat: not in that chat - in her tab, with a count", !m4.has && t5.find((x) => x.id === `c:${A}`).un === "1", { m4, t5 });
    await p.locator(`#chatTabs .ctab[data-id="c:${A}"]`).click(); await p.waitForTimeout(300);
    check("…her tab shows it after your line", await ev(() => { const t = document.getElementById("chatlog").textContent; return t.indexOf("are you awake?") >= 0 && t.indexOf("you said: are you awake?") > t.indexOf("are you awake?"); }));
    // reload: the tabs + their messages come back
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && document.querySelectorAll("#chatTabs .ctab").length >= 4, null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    const t6 = await tabs();
    check("after a reload: 🎭 Jess, 🎭 Kev and 👥 Jess, Kev are back", ["🎭 Jess", "🎭 Kev", "👥 Jess, Kev"].every((n) => t6.some((x) => x.t === n)), t6);
    await p.locator(`#chatTabs .ctab[data-id="g:${A}|${B}"]`).click(); await p.waitForTimeout(300);
    check("…and the group's talk with them", await ev(() => /what shall we cook tonight\?/.test(document.getElementById("chatlog").textContent) && /garlic bread/.test(document.getElementById("chatlog").textContent)));
    await p.locator(`#chatTabs .ctab[data-id="g:${A}|${B}"] .cx`).click(); await p.waitForTimeout(300);
    const t7 = await tabs();
    check("✕ closes the group tab - the one before it shows", !t7.some((x) => x.t === "👥 Jess, Kev") && t7.find((x) => x.on).t === "🎭 Kev", t7);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => { try { localStorage.removeItem("h3.chattabs.v1"); } catch (e) { /* */ } if (window.H3Talk) H3Talk.set(""); }); } catch (e) { /* closed */ }
  await b.close().catch(() => {});
  for (const n of [A, B]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
