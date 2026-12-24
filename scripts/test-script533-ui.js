#!/usr/bin/env node
/* bitGen Studio 3.533.0 against the RUNNING app (+ a real browser): 🎬 JESSE PAUL, THE MUSIC VIDEO SCRIPTWRITER - Tim (24 Dec, verbatim): "add a movie script write for
 * music videos called Jesse Paul". 1. 🎭 ▸ 🎬 Add your scriptwriter. 2. his script as a card. 3. 🖼 Put it on the StoryBoard: no song = asked; onto a board with written
 * scenes = asked, Cancel leaves them; the script's actors, the board's own writer (its LLM stood in at /api/screenplay - the server side: test-script533-live.js), the scenes on
 * the board. 4. asked in words. 5. the prompt chat. 6. the character editor's tick. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", BASE = URL_.replace(/\/$/, ""), JN = "Zed Jesse533ui", AN = "Zed Ana533ui", BN = "Zed Bob533ui", P = "zz-script533", core = require("../lib/core"), Ch = require("../lib/characters"), F = require("../lib/filmPlan"), S = require("../lib/scenes");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1300))); } };
const api = async (u, b, m) => (await fetch(BASE + u, b || m ? { method: m || "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) } : undefined)).json();
const SC = [{ place: "an old street", beat: "she lifts a red door onto her back", time: "grey morning", shot: "wide" }, { place: "a bus stop", beat: "she waits beside the door", time: "morning", shot: "full" }, { place: "the pier", beat: "she walks through it", time: "sunset", shot: "far" }];
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  for (const n of [JN, AN, BN]) { try { Ch.remove(n); } catch (e) { /* none */ } }
  const before = (await api("/api/scenes")).project || "default", PD = core.projDir(P); await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
  for (const n of [AN, BN]) await api("/api/characters", { name: n, notes: "tall" });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } }), errs = [], wrote = [], casts = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a), json = (r, o) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(o) }); let reply = null;
  await p.route("**/api/quick/talk", (r) => json(r, reply)); await p.route("**/api/characters/talk", (r) => json(r, reply));
  p.on("request", (r) => { if (/\/api\/characters\/cast$/.test(r.url()) && r.method() === "PUT") casts.push(JSON.parse(r.postData())); });
  // the board's writer, its LLM stood in: the plan of the script, a shot a scene
  await p.route("**/api/screenplay", (r) => { const q = JSON.parse(r.request().postData()); wrote.push(q); const cast = Ch.cast(P), t = (cast[0] || {}).tag; json(r, { ok: true, plan: { prompt_prefix: ["subject_definitions:", "", `@${t} is the lead.`], shots: q.script.scenes.map((s, i) => ({ id: `clip_0${i + 1}`, prompt: [`[Shot ${i + 1}] @${t} - ${s.beat}, ${s.place}.`] })) }, warnings: [], errors: [], rendering: {} }); });
  await p.route("**/api/screenplay/apply", async (r) => { const pl = JSON.parse(r.request().postData()).plan; S.save(S.fromPlan(pl, S.load(P)), P); json(r, { ok: true, scenes: pl.shots.length }); });   // a clone has no converted graph to write into
  const base = { ok: true, name: JN, speaks: "Jesse", llm: "jesse.gguf", suggestions: [] }, script = (o) => Object.assign({ name: "The Red Door", title: "The Red Door", idea: "She carries a door.", cast: [AN], look: { [AN]: "a yellow raincoat" }, scenes: SC, song: "Paper Boats", by: "Jesse", llm: "jesse.gguf", fresh: true, board: false }, o || {});
  const ask = async (t) => { await p.locator("#qpText").fill(t); await p.locator("#qpText").press("Enter"); }, last = () => p.locator("#qpLog .scriptcard").last(), said = () => ev(() => [...document.querySelectorAll("#qpLog .scriptcard")].pop().querySelector(".scriptsay").textContent);
  const dlg = async (yes) => { await p.waitForSelector("#notedlg[open]", { timeout: 8000 }); const t = await ev(() => document.getElementById("note_body").textContent); await p.locator(yes ? "#note_ok" : "#note_cancel").click(); await p.waitForTimeout(250); return t; }, until = (re) => p.waitForFunction((x) => new RegExp(x).test([...document.querySelectorAll("#qpLog .scriptcard")].pop().querySelector(".scriptsay").textContent), re, { timeout: 15000 }).catch(() => {});
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ScriptCard && window.H3QuickPrompt && window.bgScenes && window.bgScenes.writeScript && window.bgCharacters, null, { timeout: 90000 }); await p.waitForTimeout(1500);
    /* 1. added */
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500); await ev(() => H3QuickPrompt.fillWho(true));
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator('#qpWhoPop [data-who="__scriptwriter"]').click(); await p.waitForSelector("#askdlg[open]", { timeout: 4000 });
    const box = await ev(() => document.getElementById("ask_input").value); await p.locator("#ask_input").fill(JN); await p.locator("#ask_ok").click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, JN, { timeout: 10000 }); await p.waitForTimeout(400); const prof = Ch.readProfile(JN);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); const rows = await ev(() => [...document.querySelectorAll("#qpWhoPop [data-who] span")].map((x) => x.textContent)); await ev(() => document.getElementById("qpWhoPop").remove());
    check("🎭 ▸ 🎬 Add your scriptwriter: asks the name (Jesse Paul filled in), he is made and answers here; the list says who he is", box === "Jesse Paul" && prof && prof.scriptwriter === true && rows.includes(`🎬 ${JN} - your scriptwriter`) && !rows.some((x) => /Add your scriptwriter/.test(x)), [box, rows]);
    /* 2. the card */
    reply = Object.assign({}, base, { reply: "Don't film the boats.", script: script() }); await ask("write me a script for Paper Boats"); await p.waitForSelector("#qpLog .scriptcard", { timeout: 8000 }); await p.waitForTimeout(400);
    const c2 = await last().innerText(); check("his script: a card with the title, three scenes, the song, the idea, the actor and the clothes - nothing put on the board by itself", /The Red Door/.test(c2) && /3 scenes/.test(c2) && /Paper Boats/.test(c2) && /She carries a door/.test(c2) && /a yellow raincoat/.test(c2) && /a bus stop - she waits beside the door/.test(c2) && !wrote.length, c2);
    /* 3. the StoryBoard */
    await last().locator('[data-script="put"]').click(); const q1 = await dlg(false); await until("load the song"); const s1 = await said();
    check("no song on the StoryBoard: asked first; Cancel = nothing is written, and he says to load it", /no song yet/.test(q1) && /load the song on the StoryBoard first/.test(s1) && !wrote.length, [q1, s1]);
    await last().locator('[data-script="put"]').click(); await dlg(true); await until("on the board"); const s2 = await said(), L = (await api("/api/scenes")), idA = Ch.list(P).find((c) => c.name === AN).id;
    check("OK: the script goes to the board's writer on his LLM, the scenes' actors are the script's, the scenes are on the board", wrote.length === 1 && wrote[0].script.scenes.length === 3 && wrote[0].script.look[AN] && wrote[0].llm_file === "jesse.gguf" && casts.length === 1 && casts[0].active.join() === idA && L.style === "MMH3_NativeAudio_MV" && L.list.length === 3 && /red door/.test(L.list[0].prompt.join()) && /3 scene\(s\) on the board/.test(s2) && s2.includes(AN), [wrote.length, casts, L.list && L.list.length, L.style, s2]);
    await last().locator('[data-script="put"]').click(); const q3 = await dlg(false); await until("left as it is"); check("scenes written there already: asked before they are written over; Cancel leaves them", /has 3 written scenes/.test(q3) && /＋ Chapter/.test(q3) && wrote.length === 1 && /left as it is/.test(await said()), [q3, await said()]);
    /* 4. in words */
    reply = Object.assign({}, base, { reply: "Roll it.", script: script({ fresh: false, board: true }) }); await ask("let's shoot it"); await dlg(true); await dlg(true); await p.waitForFunction(() => /on the board/.test(document.getElementById("qpMsg").textContent), null, { timeout: 15000 }).catch(() => {});
    check("\"let's shoot it\" does the same, asked the same; the actors are right already and stay", wrote.length === 2 && casts.length === 1 && /3 scene\(s\) on the board/.test(await ev(() => document.getElementById("qpMsg").textContent)), [wrote.length, casts.length, await ev(() => document.getElementById("qpMsg").textContent)]);
    /* 5. the prompt chat */
    await ev(() => H3QuickPrompt.toggle(false)); await ev(async (n) => { await H3Talk.fillChars(); H3Talk.set(n); }, JN);
    reply = Object.assign({}, base, { reply: "One for the prompt chat.", script: script({ title: "Door Two", name: "Door Two" }) }); await ev(() => { chatSend("one more"); });   // eslint-disable-line no-undef
    await p.waitForSelector("#chatlog .scriptcard", { timeout: 10000, state: "attached" }); check("the prompt chat: the same card", /Door Two/.test(await ev(() => document.querySelector("#chatlog .scriptcard").textContent)));
    /* 6. the editor's tick */
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); return window.bgCharacters.refresh(); });   // eslint-disable-line no-undef
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), JN, { timeout: 8000 }); await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), JN); await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabProfile"]').click(); const tick = await ev(() => ({ on: document.getElementById("chScriptwriter").checked, so: document.getElementById("chSongwriter").checked, ph: document.getElementById("chSpecialty").placeholder }));
    await p.locator("#chScriptwriter").uncheck(); await p.locator("#chSave").click(); await p.waitForTimeout(1500); const off = Ch.readProfile(JN).scriptwriter;
    check("the character editor: ☑ 🎬 Scriptwriter is his; unticked and saved he is not any more", tick.on && !tick.so && /scriptwriter/.test(tick.ph) && off === false, [tick, off]);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close(); for (const n of [JN, AN, BN]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  await api("/api/projects/load", { name: before === P ? "default" : before }); if (/zz-script533$/.test(PD)) fs.rmSync(PD, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
