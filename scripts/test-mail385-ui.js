#!/usr/bin/env node
/* bitGen Studio 3.385.0 against the RUNNING app (+ a real browser): 🗂 THE ASSISTANT'S ✉ REPLY CARDS. In the ✨ quick prompt the assistant
 * (made here under the test's own name) answers with a reply card (her answer is a stand-in - page.route on /api/quick/talk); a click on
 * ✍ Draft the reply asks the Mail docker's own AI (POST /api/mail/<acc>/ai/reply - a stand-in, there is no mail server here) and puts
 * the reply in a box Tim can edit; 💾 Save to Drafts posts HIS edited text to /api/mail/<acc>/draft (a stand-in) to the bare address with
 * Re: - and nothing ever goes to /send. ✗ Not now on a second card. Then (Tim 15 Dec: no window.prompt in the desktop app) the 📅
 * calendar's ＋ new calendar asks in the app's own box. window.prompt is taken away here as in Electron. Cleaned up at the end. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI385 Sam";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.__prompted = 0; window.prompt = () => { window.__prompted++; return null; }; });   // as Electron: no prompt
  const ev = (f, a) => p.evaluate(f, a);
  const asked = [], drafts = [], sends = [];
  await p.route("**/api/quick/talk", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, reply: "Ann's visa letter is the urgent one; HR's leave request can wait.", llm: "x.gguf", suggestions: [],
    replies: [{ ref: "m1", acc: "work", uid: 11, from: "Doe, Ann <ann@uni.edu.au>", email: "ann@uni.edu.au", subject: "Visa letter for Li Wei", ask: "yes, the letter goes out Thursday" },
              { ref: "m2", acc: "work", uid: 13, from: "HR <hr@college.edu.au>", email: "hr@college.edu.au", subject: "Leave request", ask: "approve it" }] }) }));
  await p.route("**/api/mail/*/ai/reply", (r) => { asked.push({ url: r.request().url(), body: JSON.parse(r.request().postData() || "{}") }); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, body: "Hi Ann,\n\nYes - the letter goes out Thursday.\n\nTim" }) }); });
  await p.route("**/api/mail/*/draft", (r) => { drafts.push({ url: r.request().url(), body: JSON.parse(r.request().postData() || "{}") }); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }); });
  await p.route("**/api/mail/*/send", (r) => { sends.push(r.request().url()); r.fulfill({ status: 500, body: "{}" }); });
  let calId = null;
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Assistant && window.H3Calendar, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(async (n) => { await fetch("/api/assistant/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n }) }); }, NAME);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await ev(async (n) => { await H3QuickPrompt.fillWho(true); }, NAME);
    // pick her the way Tim does: the 🎭 box, then her row (🗂 <name> - your assistant)
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    const row = await ev((n) => { const r = [...document.querySelectorAll("#qpWhoPop [data-who]")].find((x) => x.dataset.who === n); return r ? r.textContent.trim() : null; }, NAME);
    check("the 🎭 list shows her as 🗂 " + NAME + " - your assistant", row && row.includes("🗂 " + NAME + " - your assistant"), row);
    await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await ev(async () => { document.getElementById("qpText").value = "anything in my mail?"; await H3QuickPrompt.send(); });
    await p.waitForFunction(() => document.querySelectorAll("#qpLog .pamail").length === 2, null, { timeout: 8000 });
    const c0 = await ev(() => [...document.querySelectorAll("#qpLog .pamail")].map((c) => ({ t: c.textContent, box: c.querySelector(".pmbox").hidden, send: /Send/.test(c.textContent) })));
    check("her answer shows two ✉ reply cards: sender, subject, what to say; ✍ Draft / 📂 Open in Mail / ✗ Not now; the edit box hidden; no Send",
      /Reply to Doe, Ann <ann@uni.edu.au>/.test(c0[0].t) && /Visa letter for Li Wei/.test(c0[0].t) && /yes, the letter goes out Thursday/.test(c0[0].t) && /✍ Draft the reply/.test(c0[0].t) && /📂 Open in Mail/.test(c0[0].t) && /✗ Not now/.test(c0[0].t)
      && c0[0].box && c0.every((c) => !c.send) && /Leave request/.test(c0[1].t), c0);
    await p.locator("#qpLog .pamail >> nth=0 >> .pmdraft").click();
    await p.waitForFunction(() => /Thursday/.test((document.querySelector("#qpLog .pamail .pmtext") || {}).value || ""), null, { timeout: 8000 });
    const d0 = await ev(() => { const c = document.querySelector("#qpLog .pamail"); return { box: c.querySelector(".pmbox").hidden, text: c.querySelector(".pmtext").value, say: c.querySelector(".pmsay").textContent, btn: c.querySelector(".pmdraft").textContent }; });
    check("✍ Draft the reply: the Mail docker's AI reply for that email and account (uid 11, INBOX, her few words as the ask) - the text in the box, nothing saved yet",
      asked.length === 1 && /\/api\/mail\/work\/ai\/reply$/.test(asked[0].url) && asked[0].body.uid === 11 && asked[0].body.folder === "INBOX" && asked[0].body.ask === "yes, the letter goes out Thursday"
      && !d0.box && /goes out Thursday/.test(d0.text) && /nothing is saved or sent yet/.test(d0.say) && /Draft again/.test(d0.btn) && drafts.length === 0, { asked, d0 });
    await p.locator("#qpLog .pamail >> nth=0 >> .pmtext").fill("Hi Ann,\n\nYes - Thursday, with the CoE attached.\n\nTim");
    await p.locator("#qpLog .pamail >> nth=0 >> .pmsave").click();
    await p.waitForFunction(() => /in your Drafts/.test((document.querySelector("#qpLog .pamail") || {}).textContent || ""), null, { timeout: 6000 });
    const s0 = await ev(() => { const c = document.querySelector("#qpLog .pamail"); return { t: c.textContent, btns: c.querySelectorAll(".pmdraft, .pmsave").length, note: H3QuickPrompt.state().msgs.some((m) => m.role === "assistant" && /"Visa letter for Li Wei"/.test(m.text || "") && /Drafts/.test(m.text || "") && !/^\(Tim/.test(m.text || "")) }; });
    check("💾 Save to Drafts: HIS edited text, to the bare address (the comma in the name is harmless), Re: subject, to that account's Drafts - never /send; the card says so and the talk knows",
      drafts.length === 1 && /\/api\/mail\/work\/draft$/.test(drafts[0].url) && drafts[0].body.to === "ann@uni.edu.au" && drafts[0].body.subject === "Re: Visa letter for Li Wei" && /CoE attached/.test(drafts[0].body.text)
      && sends.length === 0 && /💾 in your Drafts - send it from the ✉ Mail docker/.test(s0.t) && s0.note, { drafts, sends, s0 });
    // 📂 Open in Mail: the ✉ docker switches to that account and selects the email (its calls recorded - no mail server here)
    await ev(() => { const M = window.H3Mail; window.__mailCalls = []; M.__orig = { a: M.accountsChanged, o: M.openFolder, s: M.select, acc: M.S.acc }; M.S.acc = "home";
      M.accountsChanged = async (id) => { window.__mailCalls.push("acc:" + id); M.S.acc = id; }; M.openFolder = async (f) => { window.__mailCalls.push("folder:" + f); }; M.select = async (u) => { window.__mailCalls.push("select:" + u); }; });
    await p.locator("#qpLog .pamail >> nth=1 >> .pmopen").click();
    await p.waitForFunction(() => window.__mailCalls.some((c) => /^select:/.test(c)), null, { timeout: 4000 });
    const oc = await ev(() => { const M = window.H3Mail, c = window.__mailCalls; Object.assign(M, { accountsChanged: M.__orig.a, openFolder: M.__orig.o, select: M.__orig.s }); M.S.acc = M.__orig.acc;
      return { calls: c, shown: !document.getElementById("maildock").classList.contains("dockgone") }; });
    check("📂 Open in Mail: the ✉ docker is shown, switches to that email's account and selects it (uid 13)", oc.calls.join() === "acc:work,select:13" && oc.shown, oc);
    await p.locator("#qpLog .pamail >> nth=1 >> .pmno").click();
    await p.waitForTimeout(300);
    const n1 = await ev(() => { const c = document.querySelectorAll("#qpLog .pamail")[1]; return { t: c.textContent, note: H3QuickPrompt.state().msgs.some((m) => m.role === "assistant" && /"Leave request"/.test(m.text || "") && !/^\(Tim/.test(m.text || "")) }; });
    check("✗ Not now: the card says so, nothing drafted, and the talk knows", /✗ not now/.test(n1.t) && asked.length === 1 && n1.note, n1);

    // the 📅 calendar's ＋ new calendar: the app's own box (Tim 15 Dec - no window.prompt in the desktop app)
    await ev(() => { const d = document.getElementById("calendardock"); if (d.classList.contains("dockgone")) toggleDockGone("calendardock", "tX_calendardock"); if (d.classList.contains("collapsed")) toggleCollapse("calendardock");
      document.querySelectorAll(".h3fp.dfm-float, .secfloat.dfm-float").forEach((x) => { x.style.display = "none"; }); d.style.cssText += ";position:fixed;left:10px;top:40px;width:1560px;height:920px;z-index:50"; });
    await ev(() => window.H3Calendar.refresh());
    await p.locator("#calAddCal").click();
    await p.waitForSelector("#askdlg[open]", { timeout: 4000 });
    const cb = await ev(() => ({ t: document.getElementById("ask_title").textContent, l: document.getElementById("ask_label").textContent }));
    await p.locator("#ask_input").fill("UI385 Family"); await p.locator("#ask_ok").click();
    await p.waitForFunction(() => [...document.querySelectorAll("#calCals .calchip")].some((c) => /UI385 Family/.test(c.textContent)), null, { timeout: 6000 });
    calId = await ev(async () => ((await (await fetch("/api/calendar/cals")).json()).cals || []).find((c) => c.name === "UI385 Family").id);
    check("📅 ＋ new calendar asks in the app's own box (no window.prompt) and makes it", cb.t === "📅 New calendar" && /new calendar's name/.test(cb.l) && !!calId && (await ev(() => window.__prompted)) === 0, { cb, calId });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { await ev(async (a) => { if (a.calId) await fetch(`/api/calendar/cals/${encodeURIComponent(a.calId)}/remove`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    await fetch("/api/characters/" + encodeURIComponent(a.n), { method: "DELETE" }); await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: "char:" + a.n }) });
    localStorage.removeItem("h3.qp.who"); if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); }, { calId, n: NAME }); await p.waitForTimeout(500); } catch (e) { /* the page went */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
