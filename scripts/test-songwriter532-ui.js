#!/usr/bin/env node
/* bitGen Studio 3.532.0 against the RUNNING app (+ a real browser): 🎵 LESLIE HAINES, THE SONGWRITER - Tim (24 Dec, verbatim): "create a song writer character leslie
 * haines". 1. 🎭 ▸ 🎵 Add your songwriter. 2. her song: the card, into the Music docker by itself. 3. words of Tim's own there are left alone; 🎵 puts hers in, ↶ brings
 * his back. 4. ▶ Make it: the docker's own Generate. 5. the prompt chat. 6. the character editor's tick. And his flyer: texts printed on top of each other are found
 * by 🔍 proof and taken apart (the button goes with its words); a text added on another lands where there is room. Her words are stand-ins; nothing is rendered. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", LN = "Zed Leslie532ui", core = require("../lib/core"), Ch = require("../lib/characters");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1300))); } };
const V = (c) => `[verse]\nA pocket full of paper boats\nand ${c}\n\n[chorus]\nLet them go down\nthe gutter to the sea`;
(async () => {
  const BGI = await require("./bgikeep").snap(URL_);
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  try { Ch.remove(LN); } catch (e) { /* none */ }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } }), errs = [], music = [], answers = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a), json = (r, o) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(o) }); let reply = null;
  await p.route("**/api/quick/talk", (r) => json(r, reply)); await p.route("**/api/characters/talk", (r) => json(r, reply));
  await p.route("**/api/genmusic", (r) => { music.push(JSON.parse(r.request().postData() || "{}")); json(r, { id: "m532", params: { seed: 7 } }); });
  await p.route("**/api/jobs/m532", (r) => json(r, { id: "m532", status: "running", mode: "music", log: [], outputs: [] }));
  await p.route("**/api/agent/answer", (r) => { try { answers.push(JSON.parse(r.request().postData() || "{}")); } catch (e) { /* fine */ } r.fulfill({ json: { ok: true } }); });
  const base = { ok: true, name: LN, speaks: "Leslie", llm: "x.gguf", suggestions: [] }, song = (v, o) => Object.assign({ name: "Paper Boats", title: "Paper Boats", style: "indie folk, female alto, 92 BPM", length: 170, lyrics: v, by: "Leslie", fresh: true, make: false, was: "" }, o || {});
  const ask = async (t) => { await p.locator("#qpText").fill(t); await p.locator("#qpText").press("Enter"); }, mu = () => ev(() => ({ t: document.getElementById("muTitle").value, c: document.getElementById("muCaption").value, l: document.getElementById("muLyrics").value, d: document.getElementById("muDur").value, shown: !document.getElementById("musicdock").classList.contains("dockgone") }));
  const tool = async (id, action) => { await ev((x) => window.H3AppTools.run(x), { id, action }); for (let i = 0; i < 160; i++) { const a = answers.find((x) => x.id === id); if (a) { try { return Object.assign({ okk: a.ok }, JSON.parse(a.result || "{}")); } catch (e) { return a; } } await p.waitForTimeout(250); } return {}; };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3SongCard && window.H3QuickPrompt && window.PCDesign && window.H3AppTools && window.mountImageEditor && window.bgCharacters, null, { timeout: 90000 }); await p.waitForTimeout(1500);
    /* 1. added */
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500); await ev(() => H3QuickPrompt.fillWho(true));
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator('#qpWhoPop [data-who="__songwriter"]').click(); await p.waitForSelector("#askdlg[open]", { timeout: 4000 });
    const box = await ev(() => document.getElementById("ask_input").value); await p.locator("#ask_input").fill(LN); await p.locator("#ask_ok").click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, LN, { timeout: 10000 }); await p.waitForTimeout(400); const prof = Ch.readProfile(LN);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); const rows = await ev(() => [...document.querySelectorAll("#qpWhoPop [data-who] span")].map((x) => x.textContent)); await ev(() => document.getElementById("qpWhoPop").remove());
    check("🎭 ▸ 🎵 Add your songwriter: asks the name (Leslie Haines filled in), she is made and answers here; the list says who she is", box === "Leslie Haines" && prof && prof.songwriter === true && rows.includes(`🎵 ${LN} - your songwriter`) && !rows.some((x) => /Add your songwriter/.test(x)), [box, rows]);
    /* 2. a song */
    await ev(() => { ["muTitle", "muCaption", "muLyrics", "muDur"].forEach((i) => { document.getElementById(i).value = ""; }); try { localStorage.removeItem("h3_song_put"); } catch (e) { /* fine */ } });
    reply = Object.assign({}, base, { reply: "There's a true thing in that.", song: song(V("none of them are mine")) }); await ask("write me a song about paper boats"); await p.waitForSelector("#qpLog .songcard", { timeout: 8000 }); await p.waitForTimeout(500);
    const c2 = await ev(() => document.querySelector("#qpLog .songcard").innerText), m2 = await mu();
    check("her song: a card with the title, 2:50, the style and the words - and it is in the Music docker, shown, on its Song tab", /Paper Boats/.test(c2) && /2:50/.test(c2) && /indie folk/.test(c2) && /none of them are mine/.test(c2) && m2.t === "Paper Boats" && /female alto/.test(m2.c) && /none of them/.test(m2.l) && m2.d === "170" && m2.shown, [c2, m2]);
    reply = Object.assign({}, base, { reply: "Better?", song: song(V("every one is mine"), { name: "Paper Boats v2", was: V("none of them are mine") }) }); await ask("change the second line"); await p.waitForFunction(() => document.querySelectorAll("#qpLog .songcard").length === 2, null, { timeout: 8000 }); await p.waitForTimeout(400);
    check("a changed line: the next version takes the last one's place there", /every one is mine/.test((await mu()).l) && /Paper Boats v2/.test(await ev(() => [...document.querySelectorAll("#qpLog .songcard")].pop().innerText)));
    /* 3. Tim's own words */
    await p.evaluate(() => { document.getElementById("muLyrics").value = "[verse]\nTim's own words"; });
    reply = Object.assign({}, base, { reply: "Another go.", song: song(V("the third one leaks"), { name: "Paper Boats v3" }) }); await ask("make it funnier"); await p.waitForFunction(() => document.querySelectorAll("#qpLog .songcard").length === 3, null, { timeout: 8000 }); await p.waitForTimeout(400);
    const m3 = await mu(); await p.locator("#qpLog .songcard").last().locator('[data-song="put"]').click(); await p.waitForTimeout(300); const m4 = await mu(); await p.locator("#qpLog .songcard").last().locator('[data-song="back"]').click(); await p.waitForTimeout(200); const m5 = await mu();
    check("words of his own in the docker are left alone; 🎵 puts hers in, ↶ brings his back", /Tim's own words/.test(m3.l) && /third one leaks/.test(m4.l) && /Tim's own words/.test(m5.l), [m3, m4, m5]);
    /* 4. made */
    const say = () => ev(() => [...document.querySelectorAll("#qpLog .songcard")].pop().querySelector(".songsay").textContent);
    await ev(() => { ensureComfyReady = async () => true; comfyPreflight = async () => null; refreshJobs = async () => {}; selectJob = () => {}; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; document.getElementById("musicSel").innerHTML = '<option value="">pick</option><option value="s1">One</option><option value="s2">Two</option>'; });   // eslint-disable-line no-undef
    await p.locator("#qpLog .songcard").last().locator('[data-song="make"]').click(); await p.waitForTimeout(500); const w1 = await say();
    await ev(() => { document.getElementById("musicSel").value = "s2"; }); await p.locator("#qpLog .songcard").last().locator('[data-song="make"]').click(); await p.waitForFunction(() => /being made/.test([...document.querySelectorAll("#qpLog .songcard")].pop().textContent), null, { timeout: 15000 }).catch(() => {});
    check("▶ Make it: no music style picked = it says so and starts nothing; picked = the docker's Generate with her words, style line, title and length", /pick a music style/.test(w1) && music.length === 1 && music[0].style_id === "s2" && /third one leaks/.test(music[0].prompt) && music[0].title === "Paper Boats" && /indie folk/.test(music[0].caption) && music[0].max_duration === 170, [w1, await say(), music]);
    reply = Object.assign({}, base, { reply: "Ooh yes.", song: song(V("the third one leaks"), { name: "Paper Boats v3", fresh: false, make: true }) }); await ask("let's hear it"); await p.waitForTimeout(2500);
    check("…and asked in words (\"let's hear it\") it is started for him", music.length === 2 && /being made/.test(await ev(() => document.getElementById("qpMsg").textContent)), [music.length, await ev(() => document.getElementById("qpMsg").textContent)]);
    /* 5. the prompt chat */
    await ev(() => H3QuickPrompt.toggle(false)); await ev(async (n) => { await H3Talk.fillChars(); H3Talk.set(n); }, LN);
    reply = Object.assign({}, base, { reply: "One for the prompt chat.", song: song(V("this one floats"), { name: "Paper Boats v4", was: V("the third one leaks") }) }); await ev(() => { chatSend("one more"); });   // eslint-disable-line no-undef
    await p.waitForSelector("#chatlog .songcard", { timeout: 10000, state: "attached" }); await p.waitForTimeout(500); const cc = await ev(() => document.querySelector("#chatlog .songcard").textContent);
    check("the prompt chat: the same card, and the Music docker has it", /this one floats/.test(cc) && /this one floats/.test((await mu()).l), cc);
    /* 6. the editor's tick */
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); return window.bgCharacters.refresh(); });   // eslint-disable-line no-undef
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), LN, { timeout: 8000 }); await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), LN); await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabProfile"]').click(); const tick = await ev(() => ({ on: document.getElementById("chSongwriter").checked, di: document.getElementById("chDirector").checked, ph: document.getElementById("chSpecialty").placeholder }));
    await p.locator("#chSongwriter").uncheck(); await p.locator("#chSave").click(); await p.waitForTimeout(1500); const off = Ch.readProfile(LN).songwriter;
    check("the character editor: ☑ 🎵 Songwriter is hers; unticked and saved she is not any more", tick.on && !tick.di && /songwriter/.test(tick.ph) && off === false, [tick, off]);
    /* 7. Kevin's flyer: text on text */
    await tool("o1", { do: "editor_design", spec: { kind: "poster", title: "Overlap 532", background: { color: "#f6efe0" }, layers: [
      { type: "text", name: "Title", text: "BITGEN STUDIO", x: 0.1, y: 0.08, w: 0.8, size: 0.07, font: "Inter", weight: 800, color: "#17305c", align: "center" },
      { type: "text", name: "Line", text: "Logos, flyers, posters & more", x: 0.1, y: 0.42, w: 0.8, size: 0.035, font: "Inter", weight: 700, color: "#17305c", align: "center" },
      { type: "text", name: "Features", text: "Make films from a story\nTalk with your characters\nEdit pictures and sound", x: 0.1, y: 0.40, w: 0.8, size: 0.024, font: "Inter", color: "#333333", align: "center" },
      { type: "text", name: "Footer", text: "Free and open source, by Tim", x: 0.1, y: 0.9, w: 0.8, size: 0.022, font: "Inter", color: "#333333", align: "center" },
      { type: "shape", name: "Button", shape: "rect", x: 0.25, y: 0.885, w: 0.5, h: 0.05, fill: "#f58a1f" },
      { type: "text", name: "CTA", text: "Try it free", x: 0.25, y: 0.895, w: 0.5, size: 0.028, font: "Inter", weight: 700, color: "#17305c", align: "center" }] } });
    await p.waitForFunction(() => window.PCProof && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.S.w === 1754, null, { timeout: 15000 });
    const boxes = () => ev(() => { const o = {}; window.imageEditorInstance.E.S.layers.slice(1).forEach((L) => { o[L.name] = window.PCProof.alphaBox(L.canvas, 2); }); return o; }), hit = (a, c) => a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y;
    const b0 = await boxes(), shot0 = await ev(() => { const S = imageEditorInstance.E.S, c = document.createElement("canvas"); c.width = S.w / 3; c.height = S.h / 3; const g = c.getContext("2d"); S.layers.forEach((L) => g.drawImage(L.canvas, 0, 0, c.width, c.height)); return c.toDataURL("image/jpeg", 0.8); });   // eslint-disable-line no-undef
    const pr = await tool("o2", { do: "editor_proof", opts: { safeMm: 5, minPt: 9, fix: true } }), b1 = await boxes(), over = (pr.issues || []).filter((x) => x.kind === "overlap"), T = ["Title", "Line", "Features", "Footer", "CTA"];
    const shot1 = await ev(() => { const S = imageEditorInstance.E.S, c = document.createElement("canvas"); c.width = S.w / 3; c.height = S.h / 3; const g = c.getContext("2d"); S.layers.forEach((L) => g.drawImage(L.canvas, 0, 0, c.width, c.height)); return c.toDataURL("image/jpeg", 0.8); });   // eslint-disable-line no-undef
    if (process.env.SHOTS) { fs.writeFileSync(process.env.SHOTS + "-0.jpg", Buffer.from(shot0.split(",")[1], "base64")); fs.writeFileSync(process.env.SHOTS + "-1.jpg", Buffer.from(shot1.split(",")[1], "base64")); }
    check("🔍 proof finds the texts printed on each other and takes them apart; nothing sits on anything now, all inside the page", b0.Line && hit(b0.Line, b0.Features) && hit(b0.Footer, b0.CTA) && over.length >= 2 && over.every((x) => x.fixed) && T.every((a, i) => T.slice(i + 1).every((c) => !hit(b1[a], b1[c]))) && T.every((a) => b1[a].y >= 20 && b1[a].y + b1[a].h <= 2465), [over, b0, b1]);
    check("…the button kept its words, and no other text is on it", b1.CTA.y >= b1.Button.y - 3 && b1.CTA.y + b1.CTA.h <= b1.Button.y + b1.Button.h + 3 && !hit(b1.Button, b1.Footer) && !hit(b1.Button, b1.Line), b1);
    const pr2 = await tool("o3", { do: "editor_proof", opts: { safeMm: 5, minPt: 9, fix: true } }); check("proofed again: nothing left to move", !(pr2.issues || []).some((x) => x.kind === "overlap"), pr2.issues);
    const add = await ev(async () => { const E = window.imageEditorInstance.E, v = await PCPieceEdit.view(E), ln = v.layers.find((l) => l.name === "Line"), r = await PCPieceEdit.apply(E, [{ add: { type: "text", name: "New line", text: "Now with songs", x: ln.x, y: ln.y, w: ln.w, size: 0.024, font: "Inter", color: "#333333", align: "center" } }]); return r; });   // eslint-disable-line no-undef
    const b2 = await boxes(); check("a text added right on another lands where there is room, and it is said", b2["New line"] && T.every((t) => !hit(b2["New line"], b2[t])) && add.notes.some((n) => /landed on "Line"/.test(n)) && ["Line", "Title"].every((t) => b2[t].y === b1[t].y), [add, b2]);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(LN); } catch (e) { /* gone */ }
  try { fs.unlinkSync(path.join(core.pDir("chat"), "quick", require("../lib/quickChat").keyOf("char:" + LN) + ".json")); } catch (e) { /* none */ }
  BGI.put();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
