#!/usr/bin/env node
/* bitGen Studio 3.403.0 against the RUNNING app (+ a real browser): 🤳 / 🎥 A SELFIE FROM A SPECIALIST, clicked through - in the ✨ quick prompt
 * and in the prompt docker's chat. A character of the test's own (Jessica Lane, goes by "Jess", a photo, a RefMod name). Her LLM answer is a
 * stand-in (page.route on /api/characters/selfie - the server side is scripts/test-selfie403.js); the render's request is caught at
 * /api/generate: it carries `character` (so her RefMod rides) and her photo as the first reference; the finished render (h3:generated + a
 * stand-in /api/jobs/<id>) comes back under her words. Her name in the chat is "Jess", never "assistant". Cleaned up after. */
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
const NAME = "UI403 Jessica Lane", PROMPT = "a selfie of a 29-year-old woman with long red hair in a cafe at dusk, phone at arm's length";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js"));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const forms = [];
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", age: 29, llm_file: "stand-in.gguf", images: ["jess.png"], refmod: "ui403_refmod", bitgen: { speaksAs: "Jess" } }));
    fs.writeFileSync(path.join(Ch.charDir(NAME), "jess.png"), PNG);
    let n = 0;
    await p.route("**/api/characters/selfie", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); n++;
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: q.name, kind: q.kind, say: q.kind === "video" ? "Waving from the cafe!" : "Here I am at the cafe!", prompt: PROMPT + (q.kind === "video" ? " (video)" : ""), photo: "/api/characters/" + encodeURIComponent(NAME) + "/file/jess.png", photoName: "jess.png", refmod: "ui403_refmod" }) }); });
    await p.route("**/api/comfy/status", (r) => r.abort());   // "ready" (an unreachable check is not a refusal) - nothing renders for real
    const sent = [];   // every render request: /api/generate (H3 video, multipart), /api/genimage (a picture), /api/ltx
    await p.route(/\/api\/(generate|genimage|ltx)$/, async (r) => { const bb = r.request().postDataBuffer(); const rec = { url: r.request().url().replace(/^.*\/api\//, ""), body: bb ? bb.toString("latin1") : "" };
      sent.push(rec); if (rec.url === "generate") forms.push(rec.body); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "ui403job" + sent.length }) }); });
    await p.route(/\/api\/jobs\/ui403job\d+$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui403job", status: "done", outputs: ["ui403_selfie.png"] }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Selfie && window.H3Talk, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    // ---------- ✨ quick prompt ----------
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(400);
    check("✨ quick prompt: 🤳 / 🎥 hidden while you talk with no one", await ev(() => { const a = document.getElementById("qpSelfie"), v = document.getElementById("qpVSelfie"); return !!a && !!v && a.hidden && v.hidden; }));
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((nm) => H3QuickPrompt.state().who === nm, NAME, { timeout: 6000 });
    check("…shown once she is picked - icons only", await ev(() => { const a = document.getElementById("qpSelfie"), v = document.getElementById("qpVSelfie"); return !a.hidden && !v.hidden && a.textContent === "🤳" && v.textContent === "🎥"; }));
    const refs0 = await ev(() => refs.filter((x) => !x.charShot).length);
    const style = await ev(() => { const s = document.getElementById("styleSel"); return s ? s.value : ""; });
    await p.locator("#qpSelfie").click();
    await p.waitForFunction(() => [...document.querySelectorAll("#qpLog .qpm.assistant")].some((e) => /Here I am at the cafe!/.test(e.textContent)), null, { timeout: 8000 });
    for (let i = 0; i < 60 && !sent.length; i++) await p.waitForTimeout(250);
    const s1 = sent[0] || {};
    check("🤳 clicked: her line in the talk at once, and a PICTURE render sent with the prompt her LLM wrote (the prompt docker's picture style)",
      n === 1 && s1.url === "genimage" && s1.body.includes(PROMPT.replace(/'/g, "'")) && (!style || JSON.parse(s1.body).style_id === style), { n, sent: sent.map((x) => x.url), body: (s1.body || "").slice(0, 300), style });
    // 3.451.3: the request is seen before generateOne's finally puts the dock back - wait for it (it failed about one run in two)
    await p.waitForFunction((r0) => refs.length === r0 && !window.H3GenOnce && !window.H3GenNow && !refs.some((x) => x.fromSelfie), refs0, { timeout: 5000 }).catch(() => {});
    // 3.468.0 (Tim: "put the first 2 pics of the character in the reference docker"): her pictures stay SHOWN in the dock (charShot copies) -
    // the sent set (fromSelfie) is gone again, nothing doubled
    check("…the sent set left the reference dock again (3.468.0: her pictures stay shown - charShot copies, not doubled); nothing left riding (H3GenOnce / H3GenNow)", await ev((r0) => refs.filter((x) => !x.charShot).length === r0 && !window.H3GenOnce && !window.H3GenNow && !refs.some((x) => x.fromSelfie), refs0));
    await ev((t) => document.dispatchEvent(new CustomEvent("h3:generated", { detail: { mode: "image", text: t, job: "ui403job1", status: "done" } })), PROMPT);
    await p.waitForFunction(() => !!document.querySelector('#qpLog .qpm.assistant img.selfiemedia[src="/outputs/ui403_selfie.png"]'), null, { timeout: 6000 }).catch(() => {});
    check("…the finished selfie comes back under her words", await ev(() => { const im = document.querySelector('#qpLog .qpm.assistant img.selfiemedia[src="/outputs/ui403_selfie.png"]'); return !!im && /Here I am at the cafe!/.test(im.closest(".qpm").textContent) && !/🤳…/.test(im.closest(".qpm").textContent); }));
    // ---------- the prompt docker's chat ----------
    await ev((nm) => H3Talk.talkWith(nm), NAME);
    await p.waitForFunction((nm) => H3Talk.who() === nm && !document.getElementById("chatdock").classList.contains("dockgone"), NAME, { timeout: 8000 });
    await p.waitForTimeout(400);
    const shown = await p.locator("#chatVSelfie").isVisible() && await p.locator("#chatSelfie").isVisible();
    check("prompt docker chat: 🤳 / 🎥 shown while you talk with her", shown);
    // the video goes to H3 (/api/generate) - pick an H3 video style when there is one, so `character` can be checked
    const vstyle = await ev(() => { const s = document.getElementById("videoStyleSel"); if (!s) return ""; const o = [...s.options].find((x) => /h3|minimax/i.test(x.textContent + " " + x.value) && !/ltx|long|pan|cat/i.test(x.textContent)); if (o) { s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true })); } return s.value; });
    const before = sent.length;
    await p.locator("#chatVSelfie").click();
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .cm.assistant")].some((e) => /Waving from the cafe!/.test(e.textContent)), null, { timeout: 8000 }).catch(() => {});
    const lab = await ev(() => { const e = [...document.querySelectorAll("#chatlog .cm.assistant")].find((x) => /Waving from the cafe!/.test(x.textContent)); return e ? e.querySelector(".who").textContent : null; });
    // 3.451.3: since 3.438.0 the chat puts the time first ("12:41 : Jess") - the name is what is checked
    check("🎥 clicked there: her line in the chat as \"Jess\" - the name she goes by, never \"assistant\"", /^(?:[^:]*\d+:\d+\s*:\s*)?Jess$/.test(String(lab || "").trim()) && !/assistant/i.test(lab), lab);
    for (let i = 0; i < 60 && sent.length <= before; i++) await p.waitForTimeout(250);
    const s2 = sent[before] || {};
    if (s2.url === "generate") check("…a video render (H3) with her as `character` and her photo first among the references",
      /name="character"\r\n\r\nUI403 Jessica Lane\r\n/.test(s2.body) && s2.body.includes(PROMPT + " (video)") && s2.body.indexOf('filename="jess.png"') > 0
      && (s2.body.match(/name="references"; filename="([^"]+)"/) || [])[1] === "jess.png", { vstyle, body: s2.body.slice(0, 900) });
    else check("…a video render sent (style " + vstyle + ": " + s2.url + ")", !!s2.url && s2.body.includes("(video)"), { vstyle, s2 });
    await p.waitForFunction((r0) => refs.length === r0 && !refs.some((x) => x.fromSelfie) && !window.H3GenNow, refs0, { timeout: 5000 }).catch(() => {});   // 3.451.3: the same race
    check("…the sent set out of the reference dock again (her pictures shown - 3.468.0)", await ev((r0) => refs.filter((x) => !x.charShot).length === r0 && !refs.some((x) => x.fromSelfie) && !window.H3GenNow, refs0));
    const think = await ev(() => { const el = chatAdd("assistant", "…thinking"); const t = el.querySelector(".who").textContent; el.remove(); return t; });
    check("chatAdd while you talk with her: \"Jess\" (its …thinking too)", think === "Jess", think);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => { H3Talk.set(""); }); } catch (e) { /* closed */ }
  await b.close().catch(() => {});
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
