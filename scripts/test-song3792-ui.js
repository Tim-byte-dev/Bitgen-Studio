#!/usr/bin/env node
/* bitGen Studio 3.379.2 against the RUNNING app (+ a real browser): "WRITE A SONG" IN THE PROMPT CHAT FILLS THE MUSIC DOCKER - never the
 * 💻 Code docker. Tim: "when i ask the llm to write a song, fill in the audio music inputs, right now it sends it to the code docker".
 * /api/chat is answered here (page.route) the way the server answers a song ask - the reply with the lyrics FENCED (what models do),
 * song {title, style, lyrics, length}, song_ask - with 💻 Code on and the Music docker hidden. Then a song ask whose reply did not parse
 * (song_ask only), and a plain code ask (still goes to the Code docker). */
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
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const BGC = require("./fixtures/bgcClean.js"), bgc0 = await BGC.before(URL_);   // 3.499.0: the Code docker keeps answers as .bgc - ours go after
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  let answer = null, sent = null;
  await p.route("**/api/chat", async (route) => { sent = route.request().postData() || ""; await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(answer) }); });
  const LYR = "[verse]\nDrops on the roof\n[chorus]\nRain on tin";
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && typeof chatSend === "function" && window.H3CodeDock && document.getElementById("muLyrics"), null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await ev(() => {
      if (window.H3CodeMode) H3CodeMode.set(true);                     // 💻 on - the case Tim had
      const md = document.getElementById("musicdock"); if (!md.classList.contains("dockgone")) toggleDockGone("musicdock", "tMu");
      if (typeof muTabSel === "function") muTabSel("sheet");
      ["muTitle", "muCaption", "muLyrics", "muDur"].forEach((id) => { document.getElementById(id).value = ""; });
    });
    const code0 = await ev(() => H3CodeDock.state().answers);
    answer = { session: "s1", reply: "TITLE: Rain on Tin\nSTYLE: folk, acoustic guitar, 92 BPM\nLENGTH: 150\nLYRICS:\n```\n" + LYR + "\n```", context: 0, song: { title: "Rain on Tin", style: "folk, acoustic guitar, 92 BPM", lyrics: LYR, length: 150 }, song_ask: true };
    await ev(() => chatSend("write a song about rain on a tin roof")); await p.waitForTimeout(800);
    const a = await ev(() => ({ t: muTitle.value, c: muCaption.value, l: muLyrics.value, d: muDur.value, gone: document.getElementById("musicdock").classList.contains("dockgone"),
      collapsed: document.getElementById("musicdock").classList.contains("collapsed"), song: !document.getElementById("muPaneSong").classList.contains("hidden"), code: H3CodeDock.state().answers,
      said: [...document.querySelectorAll("#chatlog .cm")].map((x) => x.textContent).filter((x) => /Music docker/.test(x)).length }));
    check("the ask went out with 💻 on (context.code)", /"code":true/.test(sent || ""), (sent || "").slice(0, 200));
    check("a song reply (its lyrics fenced) fills the Music docker: Title, Style caption, Lyrics, Length 150", a.t === "Rain on Tin" && /folk/.test(a.c) && a.l === LYR && a.d === "150", a);
    check("…the Music docker is shown (it was hidden) on its Song tab", !a.gone && !a.collapsed && a.song, a);
    check("…and NOT in the 💻 Code docker (no new answer there)", a.code === code0, { code0, now: a.code });
    check("…the chat says what went in", a.said >= 1, a.said);
    answer = { session: "s1", reply: "Here you go:\n```text lyrics.txt\nsome words\n```", context: 1, song_ask: true };
    await ev(() => chatSend("write a song about nothing")); await p.waitForTimeout(800);
    check("a song ask whose reply did not parse: still kept out of the Code docker", (await ev(() => H3CodeDock.state().answers)) === code0);
    answer = { session: "s1", reply: "```html index.html\n<h1>hi</h1>\n```", context: 2 };
    await ev(() => chatSend("make a hello page")); await p.waitForTimeout(800);
    check("a plain code ask still goes to the Code docker", (await ev(() => H3CodeDock.state().answers)) === code0 + 1);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close(); await BGC.after(URL_, bgc0);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
