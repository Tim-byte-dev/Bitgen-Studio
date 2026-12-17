#!/usr/bin/env node
/* bitGen Studio 3.437.0 against the RUNNING app (+ a real browser): 🎥 = HER PHOTO FIRST, THEN THE VIDEO fl2va FROM IT. Tim (17 Dec, verbatim):
 * "when doing a selfie video for the character, do a selfie photo first then do fl2va video using the selfie photo, same with taking a video".
 *   Your own picture in the reference images (the tray's ＋, bitGen's Open dialog), the dock in References mode; talking to her in the
 *   prompt chat, 🎥 clicked: two held rows (her photo, then the video); the REAL Generate sends the photo (/api/genimage - with your picture
 *   first, 3.431.0) and, when it is done, the video (/api/generate): mode fl2va, ONE picture - the photo just made - and her name (RefMod).
 *   The chat shows the photo, then the video; your picture and References mode are back in the dock. Her words: a stand-in LLM through the
 *   real lib; no ComfyUI here (its start / preflight / models check stood in; the two jobs answered). */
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
const NAME = "UI4201 Ada Quinn";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), os = require("os");
  const NAME = "UI437 Ivy Marsh", OUT = "ui437_photo_" + process.pid + ".png", outF = path.join(core.pDir("output"), OUT), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui437-"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "29", notes: "short black hair", llm_file: "stand-in.gguf", images: ["ivy.png"], refmod: "ui437_refmod", bitgen: { speaksAs: "Ivy" } }));
  fs.writeFileSync(path.join(Ch.charDir(NAME), "ivy.png"), PNG);
  fs.writeFileSync(outF, PNG); fs.writeFileSync(path.join(tmp, "my_jetty_437.png"), PNG);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const sent = [];
  try {
    await p.route("**/api/characters/selfie", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); await new Promise((ok) => setTimeout(ok, 2000));   // a model takes a moment
      const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: [], complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Hi from the jetty!\nFRAME: a selfie of a 29-year-old woman on a wooden jetty at dusk, phone at arm's length\nPROMPT: a 29-year-old woman films a selfie video on the jetty, she waves and says \"hi Tim\"" }) });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }); });
    await p.route("**/api/comfy/status", (r) => r.abort());
    await p.route(/\/api\/(genimage|generate)$/, async (r) => { const u = r.request().url().replace(/^.*\/api\//, ""), bb = r.request().postDataBuffer();
      sent.push({ u, body: bb ? bb.toString("latin1") : "" }); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: u === "genimage" ? "ui437ph" : "ui437vid" }) }); });
    await p.route("**/api/jobs/ui437ph", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui437ph", status: "done", outputs: [OUT], output: OUT }) }));
    await p.route("**/api/jobs/ui437vid", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui437vid", status: "done", outputs: ["ui437_video.mp4"], output: "ui437_video.mp4" }) }));
    await p.route("**/api/characters/look/kept", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Selfie && window.H3Talk && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { GQ.items.length = 0; paintQueue(); ensureComfyReady = async () => true; comfyPreflight = async () => null; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; });
    // your own picture in the reference images, the dock in References mode
    await ev(() => document.querySelector('.modes button[data-mode="ref2va"]').click());
    await ev(() => { const a = [...document.querySelectorAll("#tray .slot")].find((x) => /＋|\+/.test(x.textContent)) || document.querySelector("#tray .slot.add, #tray [title*='Add']"); a.click(); });
    await p.waitForSelector(".fdlg .fd-main", { state: "visible", timeout: 15000 });
    await ev(() => document.querySelector(".fdlg .fd-addr").dispatchEvent(new MouseEvent("click")));
    await p.fill(".fdlg .fd-addrin", tmp); await p.press(".fdlg .fd-addrin", "Enter");
    await p.waitForFunction(() => /my_jetty_437/.test((document.querySelector(".fdlg .fd-main") || {}).textContent || ""), null, { timeout: 15000 });
    await p.click('.fdlg .fd-main [data-i="0"]'); await p.click(".fdlg .fd-ok");
    await p.waitForFunction(() => refs.some((x) => x.file && x.file.name === "my_jetty_437.png"), null, { timeout: 10000 });
    // talk to her in the prompt chat, 🎥
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await ev((n) => H3Talk.set(n), NAME); await p.waitForTimeout(600);
    await p.locator("#chatVSelfie").click();
    await p.waitForTimeout(300);
    const r0 = await ev(() => GQ.items.map((x) => ({ mode: x.mode, hold: !!x.hold, text: x.text })));
    check("🎥 clicked: two rows at once - her photo first, then the video from it - both held while her words come",
      r0.length === 2 && r0[0].mode === "image" && r0[0].hold && /the photo first/.test(r0[0].text) && r0[1].mode === "video" && r0[1].hold && /the video, from that photo \(fl2va\)/.test(r0[1].text), r0);
    await p.waitForFunction(() => GQ.items.length === 2 && GQ.items.every((x) => !x.hold && x.status === "done"), null, { timeout: 40000 });
    const ph = sent.find((x) => x.u === "genimage"), vid = sent.find((x) => x.u === "generate");
    const phb = ph ? JSON.parse(ph.body || "{}") : {};
    check("1. the photo is made first (/api/genimage): her FRAME - the jetty at dusk, the same person", !!ph && /a selfie of a 29-year-old woman on a wooden jetty at dusk/.test(phb.prompt || "") && /Always the same/.test(phb.prompt || "") && sent.indexOf(ph) < sent.indexOf(vid), phb.prompt);
    const field = (n) => { const m = new RegExp('name="' + n + '"\\r\\n\\r\\n([^\\r]*)').exec(vid ? vid.body : ""); return m ? m[1] : null; };
    const files = vid ? [...vid.body.matchAll(/name="references"; filename="([^"]+)"/g)].map((m) => m[1]) : [];
    check("2. then the video (/api/generate): mode fl2va, ONE picture - the photo just made (not your picture, not hers) - and her name for her RefMod",
      !!vid && field("mode") === "fl2va" && files.length === 1 && files[0] === OUT && field("character") === NAME && /films a selfie video on the jetty/.test(field("prompt") || ""), { mode: field("mode"), files, character: field("character") });
    await p.waitForFunction(() => document.querySelectorAll("#chatlog .selfiemedia").length >= 2, null, { timeout: 15000 });
    const media = await ev(() => [...document.querySelectorAll("#chatlog .selfiemedia")].map((e) => e.tagName + " " + (e.getAttribute("src") || "")));
    check("the chat shows her photo, then the video", media.length === 2 && /^IMG .*ui437_photo_/.test(media[0]) && /^VIDEO .*ui437_video\.mp4/.test(media[1]), media);
    check("your picture is back in the reference images and the dock is in References mode again", await ev(() => refs.length === 1 && refs[0].file.name === "my_jetty_437.png" && mode === "ref2va" && !refs.some((x) => x.fromSelfie)));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => { H3Talk.set(""); const i = refs.findIndex((x) => x.file && x.file.name === "my_jetty_437.png"); if (i >= 0) refs.splice(i, 1); renderTray(); }); } catch (e) { /* fine */ }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  for (const f of [outF]) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
  fs.rmSync(tmp, { recursive: true, force: true });
  const PD = path.join(ROOT, "projects", "default"), MINE = /^my_jetty_437/;
  for (const d of ["images", "Assets", path.join("reference", "images")]) { try { for (const f of fs.readdirSync(path.join(PD, d))) if (MINE.test(f)) fs.rmSync(path.join(PD, d, f), { force: true }); } catch (e) { /* none */ } }
  try { const al = path.join(PD, "asset_links.json"), j = JSON.parse(fs.readFileSync(al, "utf8")); for (const [k, v] of Object.entries(j)) if (MINE.test(k.replace(/^p:/, "")) || MINE.test(String(v))) delete j[k]; fs.writeFileSync(al, JSON.stringify(j, null, 1)); } catch (e) { /* none */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
