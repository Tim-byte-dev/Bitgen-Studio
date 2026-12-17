#!/usr/bin/env node
/* bitGen Studio 3.438.0 against the RUNNING app (+ a real browser): 📔 A CHARACTER'S ALBUM + THE TIME ON A TALK'S MESSAGES. Tim (17 Dec,
 * verbatim): "if i say lets look at you album or photos, bring up a dialog with photos displayed like a photo album, all pictures can be make
 * full screen onclick and return on click. add the time to the conversation if it is today, say yesterday at 12:50 : Sam if yesterday.
 * otherwide use date and time, use date format dd mmm yyyy".
 *   Wren has 2 photos and a video in her album (media/pictures, media/videos - lib/characterAlbum.js add); a line of hers from yesterday is
 *   kept in her chat tab. The prompt chat's ＋ ▸ her tab: that line says "yesterday at HH:MM : Wren"; "lets look at you album or photos" +
 *   Enter (the REAL talk() in this process, a stand-in LLM): your line "HH:MM : you", her answer "HH:MM : Wren", and her album opens - its
 *   pages by day, the prints; a click on a photo = full screen, a click = back; the video plays full screen, a click beside it = back;
 *   Esc closes the album. */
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
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), core = require(path.join(ROOT, "lib", "core.js")), AL = require(path.join(ROOT, "lib", "characterAlbum.js")), W = require(path.join(ROOT, "static", "chatwhen.js"));
  const NAME = "UI438 Wren Album", PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
  const now = new Date(), y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 50), old = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 5, 18, 30);
  const outs = ["ui438_a_" + process.pid + ".png", "ui438_b_" + process.pid + ".png", "ui438_c_" + process.pid + ".mp4"].map((n) => path.join(core.pDir("output"), n));
  try { C.remove(NAME); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A cheerful bookbinder.", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Wren" } }));
  fs.writeFileSync(outs[0], PNG); fs.writeFileSync(outs[1], PNG); fs.writeFileSync(outs[2], Buffer.from("x"));
  AL.add(NAME, path.basename(outs[0]), { shot: "selfie", say: "At the bindery!", at: y });
  AL.add(NAME, path.basename(outs[1]), { shot: "photo", say: "Say cheese!", at: old });
  AL.add(NAME, path.basename(outs[2]), { shot: "video-selfie", say: "Watch this fold", at: y });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let keptLS = null;
  try {
    await p.route("**/api/characters/talk", async (r) => { const q = JSON.parse(r.request().postData() || "{}");
      const j = await M.talk(core, { name: q.name, text: q.text, turns: q.turns || [], complete: async () => ({ ok: true, text: "Oh, these bring back memories!" }) });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }); });
    await p.route("**/api/characters/initiative/due", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ due: [] }) }));
    // her tab, kept in this browser with a line of hers from yesterday (as ext/chatdock/chattabs.js keeps it)
    await p.addInitScript(([n, at]) => { try { if (!sessionStorage.getItem("ui438")) { const prev = localStorage.getItem("h3.chattabs.v1"); sessionStorage.setItem("ui438", prev == null ? "∅" : prev);
      localStorage.setItem("h3.chattabs.v1", JSON.stringify({ tabs: [{ id: "c:" + n, kind: "char", name: n, speaks: { [n]: "Wren" } }], msgs: { ["c:" + n]: [{ r: "user", t: "the gold leaf came", n: "", a: at - 4000 }, { r: "assistant", t: "Lovely - I'll use it on the Dickens.", n, a: at }] } })); } } catch (e) { /* fine */ } }, [NAME, y.getTime()]);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && window.H3Talk && window.H3CharAlbum && window.H3ChatWhen, null, { timeout: 90000 });
    keptLS = await ev(() => sessionStorage.getItem("ui438"));
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await p.waitForTimeout(400);
    await p.locator("#chatTabs .ctab", { hasText: "Wren" }).first().click(); await p.waitForTimeout(500);
    const kept = await ev(() => [...document.querySelectorAll("#chatlog .cm:not(.day) .who")].map((e) => e.textContent));
    check("her tab, kept from before: yesterday's line says 'yesterday at 12:50 : Wren' (and yours '… : you')", kept.includes("yesterday at 12:50 : Wren") && kept.includes("yesterday at 12:49 : you"), kept);
    await p.locator("#prompt").fill("lets look at you album or photos"); await p.locator("#prompt").press("Enter");
    await p.waitForSelector("#albumDlg .alprint", { timeout: 20000 });
    const lab = await ev(() => [...document.querySelectorAll("#chatlog .cm:not(.day) .who")].slice(-2).map((e) => e.textContent));
    const hm = W.when(Date.now());
    check("your line and her answer carry today's time: 'HH:MM : you', 'HH:MM : Wren'", /^\d{2}:\d{2} : you$/.test(lab[0]) && /^\d{2}:\d{2} : Wren$/.test(lab[1]) && lab[1].slice(0, 2) === hm.slice(0, 2), lab);
    const al = await ev(() => ({ head: document.querySelector("#albumDlg .alhead").textContent, days: [...document.querySelectorAll("#albumDlg .alday")].map((e) => e.textContent), prints: [...document.querySelectorAll("#albumDlg .alprint")].map((e) => ({ kind: e.dataset.kind, cap: e.querySelector("figcaption").textContent })) }));
    check("'lets look at you album or photos' (your words): her album opens - 2 photos and a video, newest first, a page per day (dd mmm yyyy), what she said under each",
      /Wren's album/.test(al.head) && /2 photos · 1 video/.test(al.head) && al.prints.length === 3 && al.days.length === 2 && al.days[0] === W.day(y.getTime()) && al.days[1] === W.day(old.getTime())
      && al.prints.some((x) => /12:50 · 🤳 selfie“At the bindery!”/.test(x.cap)) && al.prints.some((x) => x.kind === "video" && /Watch this fold/.test(x.cap)), al);
    const photo = p.locator('#albumDlg .alprint[data-kind="picture"]').first();
    await photo.click();
    await p.waitForSelector("#albumFull img", { timeout: 4000 });
    const fs1 = await ev(() => { const f = document.getElementById("albumFull"), r = f.getBoundingClientRect(); return { w: r.width, h: r.height, src: f.querySelector("img").getAttribute("src") }; });
    check("a click on a photo: full screen (the whole window, black), that photo", fs1.w >= 1590 && fs1.h >= 990 && /\/api\/characters\/album\/.*\/file\/pictures\//.test(fs1.src), fs1);
    const served = await ev(async (u) => (await fetch(u)).status, fs1.src);
    check("…its file served from her media/pictures folder", served === 200, served);
    await p.locator("#albumFull").click();
    await p.waitForTimeout(300);
    check("a click again: back to the album", await ev(() => !document.getElementById("albumFull") && !!document.getElementById("albumDlg")));
    await p.locator('#albumDlg .alprint[data-kind="video"]').first().click();
    await p.waitForSelector("#albumFull video", { timeout: 4000 });
    await p.mouse.click(30, 500);   // beside the video
    await p.waitForTimeout(300);
    check("the video plays full screen; a click beside it: back to the album", await ev(() => !document.getElementById("albumFull") && !!document.getElementById("albumDlg")));
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    check("Esc closes the album", await ev(() => !document.getElementById("albumDlg")));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev((k) => { H3Talk.set(""); if (k === "∅") localStorage.removeItem("h3.chattabs.v1"); else if (k != null) localStorage.setItem("h3.chattabs.v1", k); }, keptLS); } catch (e) { /* fine */ }
  await b.close();
  try { C.remove(NAME); } catch (e) { /* fine */ }
  for (const f of outs) { try { fs.unlinkSync(f); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
