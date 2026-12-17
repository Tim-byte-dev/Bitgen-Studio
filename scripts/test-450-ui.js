#!/usr/bin/env node
/* bitGen Studio 3.450.0 against the RUNNING app (+ a real browser): 🎥 A CHARACTER'S VIDEO ON A REFERENCE MODEL. Tim (17 Dec): "the character
 * videos are not being made,i set the character video model to fast omni … i think it is just making another picture".
 *   Riley's own video style is FastH3 Omni (reference pictures, no first frame): 🎥 in her chat -> the REAL lib/characterSelfie.js says
 *   no photo first -> no /api/genimage, the video straight to /api/generate as ref2va with her pictures, her prompt and her name; the
 *   chat shows the video. (A first-frame style keeps 3.437.0's photo first - test-chain437-ui.) */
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

let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), CM = require(path.join(ROOT, "lib", "characterModel.js")), ST = require(path.join(ROOT, "lib", "styles.js"));
  const NAME = "UI450 Riley James", omni = (ST.read(core.STYLES_DIR, "video").find((s) => s.name === "FastH3 Omni") || {}).id;
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "31", notes: "long auburn hair", llm_file: "stand-in.gguf", images: ["riley.png"], bitgen: { speaksAs: "Riley" } }));
  fs.writeFileSync(path.join(Ch.charDir(NAME), "riley.png"), PNG);
  CM.save(CM.dirOf(NAME).dir, { video_style: omni });   // her own video style: FastH3 Omni (Tim's setting)
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const sent = []; let asked = null;
  try {
    // the REAL lib/characterSelfie.js decides (a stand-in only for her LLM's words)
    await p.route("**/api/characters/selfie", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); asked = q;
      const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: [], video_style: q.video_style, override: q.override, complete: async () => ({ ok: true, text: "NOW: home\nSAY: Look at the rain!\nFRAME: a selfie of a 31-year-old woman at a rainy window\nPROMPT: a 31-year-old woman films a selfie video at a rainy window, rain streaking the glass" }) });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }); });
    await p.route("**/api/comfy/status", (r) => r.abort());
    await p.route(/\/api\/(genimage|generate)$/, async (r) => { const u = r.request().url().replace(/^.*\/api\//, ""), bb = r.request().postDataBuffer();
      sent.push({ u, body: bb ? bb.toString("latin1") : "" }); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: u === "genimage" ? "ui450ph" : "ui450vid" }) }); });
    await p.route("**/api/jobs/ui450vid", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui450vid", status: "done", outputs: ["ui450_video.mp4"], output: "ui450_video.mp4" }) }));
    await p.route("**/api/characters/album/add", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Selfie && window.H3Talk && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { GQ.items.length = 0; paintQueue(); ensureComfyReady = async () => true; comfyPreflight = async () => null; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; });
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await ev((n) => H3Talk.set(n), NAME); await p.waitForTimeout(600);
    await p.locator("#chatVSelfie").click();
    await p.waitForFunction(() => GQ.items.some((x) => x.mode === "video" && x.status === "done"), null, { timeout: 40000 });
    await p.waitForTimeout(500);
    check("🎥 asks with the prompt docker's video style and Basic Settings' Override", asked && "video_style" in asked && "override" in asked, asked);
    const rows = await ev(() => GQ.items.map((x) => ({ mode: x.mode, status: x.status, text: x.text })));
    const vid = sent.find((x) => x.u === "generate");
    check("her video style is FastH3 Omni: NO photo first - nothing to /api/genimage, the photo row gone (3.450.2: out of the queue, not a red \"failed\")", !sent.some((x) => x.u === "genimage") && !rows.some((x) => x.mode === "image") && rows.length === 1, { sent: sent.map((x) => x.u), rows });
    const field = (n) => { const m = new RegExp('name="' + n + '"\\r\\n\\r\\n([^\\r]*)').exec(vid ? vid.body : ""); return m ? m[1] : null; };
    const files = vid ? [...vid.body.matchAll(/name="references"; filename="([^"]+)"/g)].map((m) => m[1]) : [];
    check("the video straight away (/api/generate): ref2va, HER pictures as the references, her prompt, her name", !!vid && field("mode") === "ref2va" && files.includes("riley.png") && field("character") === NAME && /rainy window/.test(vid.body), { mode: field("mode"), files, character: field("character"), prompt: field("prompt") });
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .selfiemedia")].some((e) => e.tagName === "VIDEO"), null, { timeout: 15000 });
    console.log("   prompt sent: " + JSON.stringify((/name="prompt"\r\n\r\n([\s\S]*?)\r\n--/.exec(vid ? vid.body : "") || [])[1] || "").slice(0, 300));
    check("the chat shows the video", await ev(() => [...document.querySelectorAll("#chatlog .selfiemedia")].some((e) => e.tagName === "VIDEO" && /ui450_video\.mp4/.test(e.getAttribute("src") || ""))));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => H3Talk.set("")); } catch (e) { /* fine */ }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
