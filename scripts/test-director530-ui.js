#!/usr/bin/env node
/* bitGen Studio 3.530.0 against the RUNNING app (+ a real browser): 💡 JASON LEE, THE CREATIVE DIRECTOR - Tim (24 Dec, verbatim): "can you create a creative
 * director, lets call him Jason Lee". 1. 🎭 ▸ 💡 Add your creative director. 2. his direction as a card in the quick prompt, ✕ takes it off, ↶ puts it back.
 * 3. his list of pieces: the REAL 🎯 goals one after another (no LLM - bitGen's own layout, a stand-in render) in the direction's colours; the first goes back
 * once with his notes. 4. the prompt chat: his notes on a piece. 5. ⏹ stops the rest. 6. the character editor's tick. His words and his reviews are stand-ins. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", JN = "Zed Jason530ui", core = require("../lib/core"), CD = require("../lib/creativeDirection"), Ch = require("../lib/characters");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1300))); } };
(async () => {
  const BGI = await require("./bgikeep").snap(URL_), DTH = require("../lib/designTheme").snapshot(core), df = CD.file(core), had = fs.existsSync(df) ? fs.readFileSync(df) : null;
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  try { Ch.remove(JN); } catch (e) { /* none */ }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } }), errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a), json = (r, o) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(o) }), PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFUlEQVR4nGNkSPnPgA0wYRUdtBIAtnMBMRCUkpcAAAAASUVORK5CYII=", "base64"), asked = [], started = {}, reviews = []; let reply = null, verdicts = [], chars = true;
  await p.route("**/api/genimage", (r) => { asked.push(JSON.parse(r.request().postData() || "{}")); json(r, { ok: true, id: "j530_" + asked.length }); });
  await p.route(/\/api\/jobs\/j530_\d+$/, (r) => { const id = r.request().url().split("/").pop(); started[id] = started[id] || Date.now(); const over = Date.now() - started[id] > 1200; json(r, { id, status: over ? "done" : "running", mode: "image", output: over ? "p530.png" : "", outputs: over ? ["p530.png"] : [], log: [] }); });
  await p.route("**/outputs/p530.png*", (r) => r.fulfill({ contentType: "image/png", body: PNG }));
  await p.route("**/api/quick/talk", (r) => json(r, reply)); await p.route("**/api/characters/talk", (r) => json(r, reply));
  await p.route("**/api/director/review", async (r) => { const q = JSON.parse(r.request().postData()); reviews.push(q); json(r, Object.assign({ ok: true, name: JN, speaks: "Jason", saw: true, changes: [], piece: { id: q.id } }, verdicts.shift() || { verdict: "good", said: "That's it." })); });
  const base = { ok: true, name: JN, speaks: "Jason", llm: "x.gguf", suggestions: [] }, log = () => ev(() => document.getElementById("qpLog").innerText), pieces = () => ev(async () => (await (await fetch("/api/design/pieces")).json()).pieces);
  const ask = async (t) => { await p.locator("#qpText").fill(t); await p.locator("#qpText").press("Enter"); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Goal && window.H3Director && window.H3QuickPrompt && window.PCDesign && window.mountImageEditor && window.bgCharacters, null, { timeout: 90000 }); await p.waitForTimeout(1500);
    await ev(() => { ensureComfyReady = async () => true; comfyPreflight = async () => null; refreshJobs = async () => {}; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; const s = document.getElementById("styleSel"); if (!s.value) { s.add(new Option("s530", "s530")); s.value = "s530"; } });   // eslint-disable-line no-undef
    /* 1. added */
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500); await ev(() => H3QuickPrompt.fillWho(true));
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); chars = await ev(() => !!document.querySelector('#qpWhoPop [data-who="__director"]'));
    if (chars) { await p.locator('#qpWhoPop [data-who="__director"]').click(); await p.waitForSelector("#askdlg[open]", { timeout: 4000 }); }
    const box = await ev(() => document.getElementById("ask_input").value); await p.locator("#ask_input").fill(JN); await p.locator("#ask_ok").click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, JN, { timeout: 10000 }); await p.waitForTimeout(400);
    const said = await ev(() => document.getElementById("qpMsg").textContent), prof = Ch.readProfile(JN);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); const rows = await ev(() => [...document.querySelectorAll("#qpWhoPop [data-who] span")].map((x) => x.textContent)); await ev(() => document.getElementById("qpWhoPop").remove());
    check("🎭 ▸ 💡 Add your creative director: asks his name (Jason Lee filled in), he is made and answers here; the list says who he is", chars && box === "Jason Lee" && prof && prof.director === true && /💡/.test(said) && rows.includes(`💡 ${JN} - your creative director`) && !rows.some((x) => /Add your creative director/.test(x)), [box, said, rows]);
    /* 2. the direction */
    const dir = await ev(async () => (await (await fetch("/api/director/direction", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ direction: { name: "Bring a chair", idea: "The gallery where you sit down", colours: "orange, navy, cream", fonts: "Georgia", look: "low evening sun" } }) })).json()));
    reply = Object.assign({}, base, { reply: "Good. That's our direction.", direction: { now: dir.direction, was: null, lines: dir.lines } }); await ask("yes, set that"); await p.waitForSelector("#qpLog .cdcard", { timeout: 8000 });
    const card = await ev(() => document.querySelector("#qpLog .cdcard").innerText); await p.locator('#qpLog .cdcard [data-cd="off"]').click(); await p.waitForSelector('#qpLog .cdcard [data-cd="back"]', { timeout: 5000 }); const gone = CD.read(core);
    await p.locator('#qpLog .cdcard [data-cd="back"]').click(); await p.waitForSelector('#qpLog .cdcard [data-cd="off"]', { timeout: 5000 }); const back = CD.read(core);
    check("his direction is a card under his words; ✕ takes it off the project, ↶ puts it back as it was", /Bring a chair/.test(card) && /The gallery where you sit down/.test(card) && gone === null && back && back.idea === "The gallery where you sit down" && back.colours.length === 3, [card, gone, back]);
    /* 3. two pieces, the first sent back once */
    const n0 = (await pieces()).length; verdicts = [{ verdict: "change", said: "The title is shy.", changes: ["make the title bigger"] }, { verdict: "good", said: "Now it sings." }, { verdict: "good", said: "Nice and calm." }];
    reply = Object.assign({}, base, { reply: "On it - I'll look at each one.", jobs: { list: ['A5 flyer, title "OPEN DAY 530", "Sat 20 Dec 10am", tigerart.com.au', 'A6 invitation, title "COME IN 530", "Sat 20 Dec 10am"'], llm: "", who: JN, speaks: "Kevin", by: JN, bySpeaks: "Jason" } });
    await ask("make a flyer and an invitation"); await p.waitForFunction(() => /That's all 2 done/.test(document.getElementById("qpLog").innerText), null, { timeout: 150000 }).catch(() => {});
    const L = await log(), P = await pieces(), T = JSON.parse(fs.readFileSync(path.join(path.dirname(df), "themes.json"), "utf8")), goals = await ev(() => [...document.querySelectorAll(".goalcard")].map((x) => x.innerText));
    check("his list: both pieces made one after another, each looked at when it was done; the first went back once with his notes and he looked again", P.length === n0 + 2 && reviews.length === 3 && reviews[0].id === reviews[1].id && reviews[2].id !== reviews[0].id && /The title is shy\.[\s\S]*make the title bigger|The title is shy/.test(L) && /Now it sings/.test(L) && /Nice and calm/.test(L) && (L.match(/✓ A\d/g) || []).length === 2, [reviews.map((r) => r.id), P.length - n0, L.slice(-900), goals.map((g) => g.slice(0, 500))]);
    const fl = T.find((t) => /OPEN DAY 530/.test(t.title)), iv = T.find((t) => /COME IN 530/.test(t.title));
    check("…made from the direction: its colours, its fonts, its light in the pictures", [fl, iv].every((t) => t && t.palette.includes("#17305c") && t.fonts.includes("Georgia")) && goals.some((g) => /from the creative direction "Bring a chair"/.test(g)) && asked.some((a) => /low evening sun/.test(a.prompt || "")), [fl, iv, asked.map((a) => (a.prompt || "").slice(0, 80))]);
    await ev((n) => { H3QuickPrompt.setWho(""); return n; }, 0); await p.waitForTimeout(500); await ev((n) => H3QuickPrompt.setWho(n), JN); await p.waitForTimeout(1200); const L2 = await log();
    check("…what he said about each is there when you come back to the talk", /The title is shy/.test(L2) && /Now it sings/.test(L2) && /That's all 2 done/.test(L2), L2.slice(-700));
    /* 4. the prompt chat: his notes on the flyer */
    const F = P.find((x) => /OPEN DAY 530/.test(x.title)); verdicts = [{ verdict: "good", said: "Much better in the prompt chat." }];
    await ev(() => H3QuickPrompt.toggle(false)); await ev(async (n) => { await H3Talk.fillChars(); H3Talk.set(n); }, JN);
    reply = Object.assign({}, base, { reply: "Sending my notes.", design: { brief: `Change "${F.title}": change the title to "DOORS OPEN 530"`, edit: { id: F.id, bgi: F.bgi, title: F.title, changes: 'change the title to "DOORS OPEN 530"', print: false }, llm: "", who: JN, speaks: "Kevin", by: JN, bySpeaks: "Jason" } });
    await p.evaluate(() => { chatSend("send it back to him"); });   // eslint-disable-line no-undef
    await p.waitForFunction(() => /Much better in the prompt chat/.test(document.getElementById("chatlog").textContent), null, { timeout: 60000 }).catch(() => {});
    const P4 = (await pieces()).find((x) => x.id === F.id), t4 = await ev(() => [...document.querySelectorAll("#chatlog .cm")].some((c) => /^.*Jason/.test(c.querySelector(".who").textContent) && /Much better in the prompt chat/.test(c.textContent)) && !!document.querySelector("#chatlog .cdunder"));
    const tl = await ev(() => { return [...document.querySelectorAll("#chatlog .cm")].slice(-5).map((x) => x.textContent.slice(0, 300)); });
    check("the prompt chat: his notes change the piece that is there, he looks at it and says so", P4 && P4.texts.some((t) => t.text === "DOORS OPEN 530") && t4, [P4 && P4.texts, t4, tl, reviews.length]);
    /* 5. ⏹ */
    const n5 = (await pieces()).length, r5 = await ev(async (n) => { const said = [], J = { list: ['A5 flyer, title "ONE 530"', 'A5 flyer, title "TWO 530"'], llm: "", who: n, speaks: "Kevin", by: n }; setTimeout(() => { const c = [...document.querySelectorAll(".goalcard .gstop")].pop(); c.click(); }, 1200); await H3Director.run({ name: n, speaks: "Jason", jobs: J }, { say: (t) => said.push(t) }); return { said, st: J.list.map((x) => x.st) }; }, JN);
    check("⏹ on the plan card stops that piece and the rest of the list", r5.st[1] === "stopped" && /^Stopped/.test(r5.said[r5.said.length - 1]) && (await pieces()).length <= n5 + 1, r5);
    /* 6. the editor's tick */
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); return window.bgCharacters.refresh(); });   // eslint-disable-line no-undef
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), JN, { timeout: 8000 }); await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), JN); await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabProfile"]').click(); const tick = await ev(() => ({ on: document.getElementById("chDirector").checked, de: document.getElementById("chDesigner").checked, ph: document.getElementById("chSpecialty").placeholder }));
    await p.locator("#chDirector").uncheck(); await p.locator("#chSave").click(); await p.waitForTimeout(1500); const off = Ch.readProfile(JN).director;
    check("the character editor: ☑ 💡 Creative director is his; unticked and saved he is not any more", tick.on && !tick.de && /creative director/.test(tick.ph) && off === false, [tick, off]);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(JN); } catch (e) { /* gone */ }
  try { fs.unlinkSync(path.join(core.pDir("chat"), "quick", require("../lib/quickChat").keyOf("char:" + JN) + ".json")); } catch (e) { /* none */ }
  try { fs.unlinkSync(df); } catch (e) { /* none */ } if (had) fs.writeFileSync(df, had);
  BGI.put(); DTH.put();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
