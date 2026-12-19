#!/usr/bin/env node
/* bitGen Studio 3.417.0 against the RUNNING app (+ a real browser): 📷 📹 TIM TAKES THE PHOTO / VIDEO. Tim (16 Dec, verbatim): "also, allow
 * user to take the photo or video, add the buttons to the prompt chat".
 *   ✨ quick prompt: pick her, 📷 clicked -> the REAL selfie lib (in this process, a stand-in LLM) with shot "photo" -> the prompt docker's
 *   Generate watched (window.generateFrom): the photo ask, "Always the same …" in the shot, her picture riding. The prompt docker's chat:
 *   📹 clicked -> a video, filmed by Tim. Cleaned up at the end. */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI417 Ada Quinn";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  const cleanup = [];
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "33", notes: "wavy copper hair to the shoulders", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ada" } }));
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); fs.writeFileSync(path.join(dd, "a01.png"), PNG);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const asks = [];
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}"); asks.push({ kind: q.kind, shot: q.shot });
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: q.turns || [], complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Okay, I'm ready!\nPROMPT: a photo of a 33-year-old woman in a garden" }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Selfie && window.H3Talk && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    // 3.437.0: a 📹's photo "finishes" (a stand-in job with a real picture) so its video can follow from it
    const OUT = "ui417_take_" + process.pid + ".png"; fs.writeFileSync(path.join(core.pDir("output"), OUT), PNG); cleanup.push(path.join(core.pDir("output"), OUT));
    await p.route("**/api/jobs/jui417", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "jui417", status: "done", outputs: [OUT], output: OUT }) }));
    await ev(() => { window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {}; window.__gen.push({ k, t, mode: o.mode || "", only: !!o.only, refs: (o.refs || []).map((x) => ({ name: x.file && x.file.name, size: x.file ? x.file.size : 0, role: x.role })) });
      if (o.frameOf === "video") setTimeout(() => document.dispatchEvent(new CustomEvent("h3:generated", { detail: { status: "done", mode: k, text: t, job: "jui417" } })), 50); }; });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    check("📷 / 📹 hidden until someone is picked", await ev(() => document.getElementById("qpPhoto").hidden && document.getElementById("qpVideo").hidden));
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    check("…shown once she is picked", await ev(() => !document.getElementById("qpPhoto").hidden && !document.getElementById("qpVideo").hidden));
    await p.locator("#qpPhoto").click();
    await p.waitForFunction(() => window.__gen.length >= 1, null, { timeout: 20000 });
    const g1 = await ev(() => window.__gen[0]);
    check("📷 in the ✨ quick prompt: a picture, shot \"photo\" (Tim's camera), the same person in the shot, her dataset picture riding",
      asks[0] && asks[0].kind === "image" && asks[0].shot === "photo" && g1.k === "image" && /Always the same 33-year-old woman every time: wavy copper hair to the shoulders/.test(g1.t) && g1.refs.length >= 1 && g1.refs[0].name === "a01.png" && g1.refs[0].size > 0, [asks, g1]);
    const msgs = await ev(() => H3QuickPrompt.state().msgs || []);
    check("…the chat: your 📷, her line", JSON.stringify(msgs).includes("📷") && JSON.stringify(msgs).includes("Okay, I'm ready!"), JSON.stringify(msgs).slice(-300));
    // the prompt docker's chat
    await ev(() => { if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await ev((n) => H3Talk.set(n), NAME); await p.waitForTimeout(600);
    check("the prompt chat: 📷 and 📹 beside 🤳 🎥 while talking to her", await ev(() => ["chatSelfie", "chatVSelfie", "chatPhoto", "chatVideo"].every((id) => document.getElementById(id) && document.getElementById(id).style.display !== "none")));
    await p.locator("#chatVideo").click();
    await p.waitForFunction(() => window.__gen.length >= 3, null, { timeout: 20000 });
    const g2 = await ev(() => window.__gen[1]), g3 = await ev(() => window.__gen[2]);
    check("📹 in the prompt chat (Tim films her, 3.437.0): first YOUR photo of her (a friend's photo, the same person)", asks[1] && asks[1].kind === "video" && asks[1].shot === "photo" && g2.k === "image" && /a photo of (?:a|the) 33-year-old/.test(g2.t) /* 3.464.3: "the … from picture N" */ && /Always the same/.test(g2.t), [asks, g2]);
    check("…then the video, 3.471.0: ref2va with that photo as the person (MiniMax H3); its prompt without the look lines (3.447.0)", g3.k === "video" && g3.mode === "ref2va" /* 3.471.0: H3 - the photo is the person, ref2va */ && !g3.only && g3.refs.length >= 1 && g3.refs[0].role === "person" && g3.refs[0].name === OUT && g3.refs[0].size > 0 && !/Always the same/.test(g3.t) && /silence to the end\.$/.test(g3.t), g3);   // 3.447.0: the video's prompt is the action + her line - the photo carries the look
    const log = await ev(() => [...document.querySelectorAll("#chatlog .cm")].map((e) => e.textContent).join(" | "));
    check("…the chat shows your 📹 and her line", /📹/.test(log) && /Okay, I'm ready!/.test(log), log.slice(-300));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  for (const f of cleanup) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
