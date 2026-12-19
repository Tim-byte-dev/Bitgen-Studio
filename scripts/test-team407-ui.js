#!/usr/bin/env node
/* bitGen Studio 3.407.0 against the RUNNING app (+ a real browser): 🎨 KEVIN SMITH and 🤝 THE TEAM, clicked the way Tim clicks.
 * Tim (16 Dec): "can i get a graphic designer character made(Kevin Smith) to design using bitgen tools? ... let the other characters know
 * what the others specialize in, so if we ask one character they can send us to the specialist and continue next".
 *  1. ✨ quick prompt ▸ 🎭 ▸ "🎨 Add your designer (Kevin Smith)…" asks the name in the app's own box (Kevin Smith filled in), makes him for
 *     real (here under the test's own name), picks him, the list then shows "🎨 <name> - your designer".
 *  2. the character editor's 🎓 Specialty: typed, saved (the profile has it), shown again when the character is opened.
 *  3. quick prompt hand-off: the designer answers with a hand-off to the chef -> "↪ over to Lena" under his words, the 🎭 switches to the
 *     chef, and SHE is asked Tim's own words with from = the designer; her answer shows in her talk.
 *  4. quick prompt design: his DESIGN -> a 🎯 goal on HIS LLM (POST /api/agent/goal), its card in the prompt chat says "🎨 <him> ·", how it
 *     went comes back under his words.
 *  5. prompt chat hand-off: 🗣 the chef, Enter -> "↪ over to Kev" under her answer, the designer's 🗂 tab opens and he is asked the same words
 *     with from = Lena; his answer is there under his name.
 * The LLM answers are stand-ins (page.route on the talk routes / the goal routes); the characters are removed at the end. */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const KEV = "UI407 Kev Designer", LENA = "UI407 Lena Chef";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  // 3.408.3: the windows' layout put back after (a window this test opens would stay open for the next test - and cover its clicks)
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const api = (u, body, method) => ev(async ([u2, b2, m2]) => { const r = await fetch(u2, b2 || m2 ? { method: m2 || "POST", headers: { "Content-Type": "application/json" }, body: b2 ? JSON.stringify(b2) : undefined } : {}); return r.json().catch(() => ({})); }, [u, body, method]);
  await p.addInitScript(() => { window.prompt = () => null; try { localStorage.setItem("h3.menudock.items", "[]"); if (!sessionStorage.getItem("ui407")) { localStorage.removeItem("h3.chattabs.v1"); localStorage.removeItem("h3.chat.talk"); localStorage.removeItem("h3.qp.who"); sessionStorage.setItem("ui407", "1"); } } catch (e) { /* */ } });
  // a designer already on this machine (Tim's own Kevin) is left out of the list the page sees, so the 🎨 Add row is there to click
  await p.route("**/api/characters", async (r) => { if (r.request().method() !== "GET") return r.continue();
    const res = await r.fetch(), j = await res.json(); j.characters = (j.characters || []).filter((c) => !c.designer || c.name === KEV); r.fulfill({ response: res, json: j }); });
  const qtalk = [], ctalk = [], goals = [];
  let qMode = "handoff";
  await p.route("**/api/quick/talk", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); qtalk.push(q);
    const body = q.name === KEV ? (qMode === "handoff" ? { ok: true, name: KEV, speaks: "Kev", reply: "Recipes aren't my thing - Lena's your chef.", handoff: { to: LENA, speaks: "Lena", brief: "Tim is looking to make a pavlova." } }
      : { ok: true, name: KEV, speaks: "Kev", reply: "Love it - bold and simple. I'll set it up.", design: { brief: "A3 poster: Tiger Art open day, Sat 20 Dec 10am", llm: "kev-own.gguf", who: KEV, speaks: "Kev" } })
      : { ok: true, name: LENA, speaks: "Lena", reply: "Pavlova: 4 egg whites, a cup of caster sugar…" };
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) }); });
  await p.route("**/api/characters/talk", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); ctalk.push(q);
    const body = q.name === LENA ? { ok: true, name: LENA, speaks: "Lena", reply: "A logo? That's Kev's job.", handoff: { to: KEV, speaks: "Kev" } }
      : { ok: true, name: KEV, speaks: "Kev", reply: "A logo for Tiger Art - yes please. Tell me the feel you're after." };
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) }); });
  await p.route("**/api/agent/goal", async (r) => { if (r.request().method() !== "POST") return r.continue(); goals.push(JSON.parse(r.request().postData() || "{}"));
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "gui407" }) }); });
  let goalViews = 0;
  await p.route("**/api/agent/goal/gui407", async (r) => { goalViews++; const done = goalViews > 2;
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "gui407", goal: goals.length ? goals[goals.length - 1].goal : "", status: done ? "done" : "running", current: done ? -1 : 0, ended: done ? Date.now() : 0, council: [], verdict: null, summary: "", notes: [], dir: "",
      plan: [{ do: "editor_design the poster", check: "the editor has the layers", status: done ? "done" : "doing", said: done ? "6 layers made" : "", tools: done ? [{ tool: "editor_design", ok: true }] : [] }] }) }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Talk && window.H3Goal && window.H3ChatTabs && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(1000);
    // ---- 1. 🎨 Add your designer
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await ev(() => H3QuickPrompt.fillWho(true)); await p.waitForTimeout(400);
    await p.locator("#qpWho").click();
    await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    const pop = await ev(() => [...document.querySelectorAll("#qpWhoPop [data-who]")].map((r) => r.dataset.who + "=" + r.textContent.trim()));
    check("a click on 🎭 opens the list with 🎨 Add your designer (Kevin Smith)… before ＋ Add new / ⤓ Import", pop.some((x) => x === "__designer=🎨 Add your designer (Kevin Smith)…") && pop.slice(-2).map((x) => x.split("=")[0]).join() === "__new,__import", pop);
    await p.locator('#qpWhoPop [data-who="__designer"]').click();
    await p.waitForSelector("#askdlg[open]", { timeout: 4000 });
    const box = await ev(() => ({ t: document.getElementById("ask_title").textContent, v: document.getElementById("ask_input").value }));
    check("it asks his name in the app's own box, Kevin Smith filled in", box.t === "🎨 Your designer" && box.v === "Kevin Smith", box);
    await p.locator("#ask_input").fill(KEV); await p.locator("#ask_ok").click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, KEV, { timeout: 8000 });
    const made = await api("/api/characters"); const kp = (made.characters || []).find((c) => c.name === KEV);
    const msg = await ev(() => document.getElementById("qpMsg").textContent);
    check("he is made for real - designer, his 22 notes - and picked in the 🎭 box", kp && kp.designer === true && /🎨/.test(msg) && /22 notes/.test(msg), { kp: kp && { designer: kp.designer }, msg });
    await ev(() => H3QuickPrompt.fillWho(true)); await p.waitForTimeout(300);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    const pop2 = await ev(() => [...document.querySelectorAll("#qpWhoPop [data-who]")].map((r) => r.querySelector("span").textContent.trim()));
    check("the list then shows 🎨 <him> - your designer, and no 🎨 Add row", pop2.includes(`🎨 ${KEV} - your designer`) && !pop2.some((x) => /Add your designer/.test(x)), pop2);
    await p.keyboard.press("Escape"); await ev(() => { const e = document.getElementById("qpWhoPop"); if (e) e.remove(); });

    // ---- 2. 🎓 Specialty in the character editor
    await api("/api/characters", { name: LENA, type: "person" });
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), LENA, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), LENA);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabProfile"]').click();
    await p.locator("#chSpecialty").fill("chef - recipes, menus, cooking");
    await p.locator("#chSave").click();
    await p.waitForFunction(() => !document.getElementById("chDlg").open || /saved|✓/i.test(document.getElementById("chDlgMsg").textContent), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(800);
    const lp = ((await api("/api/characters")).characters || []).find((c) => c.name === LENA);
    check("🎓 Specialty typed in the character editor is saved on the character", lp && lp.specialty === "chef - recipes, menus, cooking", lp && lp.specialty);
    await ev(() => { const d = document.getElementById("chDlg"); if (d.open) d.close(); });
    await ev(() => window.bgCharacters.refresh()); await p.waitForTimeout(500);
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), LENA);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabProfile"]').click();
    const again = await ev(() => document.getElementById("chSpecialty").value);
    await ev(() => document.getElementById("chDlg").close());
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), KEV);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    const kph = await ev(() => ({ v: document.getElementById("chSpecialty").value, ph: document.getElementById("chSpecialty").placeholder }));
    await ev(() => document.getElementById("chDlg").close());
    check("opened again it shows; the designer (none typed) shows his built-in one as the hint", again === "chef - recipes, menus, cooking" && kph.v === "" && /built in: graphic designer/.test(kph.ph), { again, kph });

    // ---- 3. quick prompt hand-off: Kev -> Lena, Tim's own words
    await ev((n) => H3QuickPrompt.setWho ? H3QuickPrompt.setWho(n) : null, KEV);
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, KEV, { timeout: 4000 });
    qMode = "handoff"; qtalk.length = 0;
    await p.locator("#qpText").fill("how do I make a pavlova?"); await p.locator("#qpText").press("Enter");
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, LENA, { timeout: 8000 });
    await p.waitForFunction(() => /Pavlova: 4 egg whites/.test(document.getElementById("qpLog").textContent), null, { timeout: 8000 });
    const q2 = qtalk.find((q) => q.name === LENA);
    const lenaLog = await ev(() => document.getElementById("qpLog").textContent);
    // 3.461.0 (Tim: "instead of saying to kevin, tim is looking to design some business cards"): she gets Kev's note about Tim, not Tim's words
    check("quick prompt: the designer passes Tim on - the 🎭 is now Lena and SHE gets Kev's note about Tim (third person), with from = Kev",
      qtalk[0] && qtalk[0].name === KEV && !qtalk[0].from && q2 && q2.text === "Tim is looking to make a pavlova." && q2.from === "Kev", qtalk);
    check("…her talk shows who passed what (↪ Kev → Lena: the note) and her answer", /↪ Kev → Lena: Tim is looking to make a pavlova\./.test(lenaLog) && /Pavlova: 4 egg whites/.test(lenaLog), lenaLog.slice(0, 300));
    await ev((n) => H3QuickPrompt.setWho(n), KEV); await p.waitForTimeout(600);
    // (the stand-in did not save his talk, so his bubble with "↪ over to Lena" lives only on the page - check it from the state kept before the switch)

    // ---- 4. quick prompt design: Kev's DESIGN -> a goal on his LLM, its card in the prompt chat
    qMode = "design"; goals.length = 0;
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await p.locator("#qpText").fill("make me a poster for the Tiger Art open day, Sat 20 Dec 10am"); await p.locator("#qpText").press("Enter");
    await p.waitForFunction(() => /🎨 designing in bitGen/.test(document.getElementById("qpLog").textContent), null, { timeout: 8000 });
    await p.waitForFunction(() => /Done - 1 of 1/.test(document.getElementById("qpLog").textContent), null, { timeout: 15000 });
    const card = await ev(() => { const c = [...document.querySelectorAll(".goalcard")].pop(); return c ? c.querySelector("b").textContent : ""; });
    const qlog = await ev(() => document.getElementById("qpLog").textContent);
    check("quick prompt: his DESIGN starts a 🎯 goal with the brief, on HIS LLM (kev-own.gguf), no council", goals.length === 1 && goals[0].goal === "A3 poster: Tiger Art open day, Sat 20 Dec 10am" && goals[0].llm_file === "kev-own.gguf" && goals[0].council === null, goals);
    check("…the plan card in the prompt chat says 🎨 Kev ·, and how it went comes back under his words", /^🎨 Kev · A3 poster/.test(card) && /Love it - bold and simple/.test(qlog) && /🎨 designing in bitGen: A3 poster/.test(qlog) && /Done - 1 of 1/.test(qlog), { card, qlog: qlog.slice(-400) });

    // ---- 5. prompt chat hand-off: 🗣 Lena, Enter -> Kev's tab, the same words
    await ev(() => H3QuickPrompt.toggle(false));
    await ev((n) => H3Talk.set(n), LENA); await p.waitForTimeout(500);
    ctalk.length = 0;
    await p.locator("#prompt").fill("can you do me a logo for Tiger Art?"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .cm.assistant")].some((e) => /Tell me the feel/.test(e.textContent)), null, { timeout: 10000 });
    const c2 = ctalk.find((q) => q.name === KEV);
    const st = await ev(() => ({ who: H3Talk.who(), tab: (document.querySelector("#chatTabs .ctab.on .nm") || {}).textContent || "",
      kevWho: ([...document.querySelectorAll("#chatlog .cm.assistant")].find((e) => /Tell me the feel/.test(e.textContent)) || { querySelector: () => null }).querySelector(".who").textContent,
      mine: [...document.querySelectorAll("#chatlog .cm.user")].map((e) => e.textContent).join(" | ") }));
    check("prompt chat: Lena passes Tim on - the designer's 🗂 tab opens and HE is asked the same words, with from = Lena",
      ctalk[0] && ctalk[0].name === LENA && !ctalk[0].from && c2 && c2.text === "can you do me a logo for Tiger Art?" && c2.from === "Lena" && st.who === KEV && /Kev/.test(st.tab), { ctalk, st });
    check("…his answer is in his tab under his name, after Tim's question", /^(\d{2}:\d{2} : )?Kev$/.test(st.kevWho) /* 3.438.0 */ && /can you do me a logo for Tiger Art\?/.test(st.mine), st);
    // back in Lena's tab: "↪ over to Kev" under her answer
    await p.locator("#chatTabs .ctab", { hasText: "Lena" }).click(); await p.waitForTimeout(400);
    const lenaTab = await ev(() => document.getElementById("chatlog").textContent);
    check("…and in Lena's tab: her words with ↪ over to Kev under them", /That's Kev's job/.test(lenaTab) && /↪ over to Kev/.test(lenaTab), lenaTab.slice(-300));
    check("no page errors", !errs.length, errs);
  } catch (e) { check("no exception: " + (e && e.message), false); }
  finally {
    try { await ev(() => { try { H3Talk.set(""); } catch (e) { /* */ } }); } catch (e) { /* */ }
    for (const n of [KEV, LENA]) { try { await api("/api/quick/clear", { ctx: "char:" + n }); } catch (e) { /* */ } try { await api("/api/characters/" + encodeURIComponent(n), null, "DELETE"); } catch (e) { /* */ } }
    try { const qd = path.join(ROOT, "projects", "default", "chat", "quick"); for (const f of fs.readdirSync(qd)) if (/^char-ui407/i.test(f)) fs.rmSync(path.join(qd, f), { force: true }); } catch (e) { /* none */ }
    await b.close();
    try { if (ds0 === null) fs.rmSync(DSF, { force: true }); else fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
