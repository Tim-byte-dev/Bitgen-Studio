#!/usr/bin/env node
/* bitGen Studio 3.450.0 against the RUNNING app (+ a real browser): 🎥 A CHARACTER'S VIDEO ON A REFERENCE MODEL. Tim (17 Dec): "the character
 * videos are not being made,i set the character video model to fast omni … i think it is just making another picture".
 *   Riley's own video style is FastH3 Omni (reference pictures, no first frame): 🎥 in her chat -> the REAL lib/characterSelfie.js says
 *   no photo first -> no /api/genimage, the video straight to /api/generate as ref2va with her pictures, her prompt and her name; the
 *   chat shows the video. (A first-frame style keeps 3.437.0's photo first - test-chain437-ui.)
 * 3.482.0 (Tim: "wouldn't it be better if we create a picture of her with her clothes, then add that picture and the location picture and the
 *   assets picture?"): on an H3 reference model the video now makes ONE picture of her dressed first (/api/genimage), then ref2va from it. */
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
  const os = require("os"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui4503-")); fs.writeFileSync(path.join(tmp, "my_sofa_4503.png"), PNG);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const sent = []; let asked = null, askSeen = "";
  try {
    // the REAL lib/characterSelfie.js decides (a stand-in only for her LLM's words)
    await p.route("**/api/characters/selfie", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); asked = q;
      const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: [], video_style: q.video_style, override: q.override, yours: q.yours, complete: async (o) => { askSeen = o.messages[o.messages.length - 1].content; return ({ ok: true, text: "NOW: home\nSAY: Look at the rain!\nFRAME: a selfie of a 31-year-old woman at a rainy window\nPROMPT: a 31-year-old woman films a selfie video at a rainy window, rain streaking the glass" }); } });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }); });
    await p.route("**/api/comfy/status", (r) => r.abort());
    await p.route(/\/api\/(genimage|generate)$/, async (r) => { const u = r.request().url().replace(/^.*\/api\//, ""), bb = r.request().postDataBuffer();
      sent.push({ u, body: bb ? bb.toString("latin1") : "" }); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: u === "genimage" ? "ui450ph" : "ui450vid" }) }); });
    const PHOTO = "ui450_dressed_" + process.pid + ".png"; fs.writeFileSync(path.join(core.pDir("output"), PHOTO), PNG);
    await p.route("**/api/jobs/ui450ph", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui450ph", status: "done", outputs: [PHOTO], output: PHOTO }) }));
    await p.route("**/api/jobs/ui450vid", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui450vid", status: "done", outputs: ["ui450_video.mp4"], output: "ui450_video.mp4" }) }));
    await p.route("**/api/characters/album/add", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Selfie && window.H3Talk && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { GQ.items.length = 0; paintQueue(); ensureComfyReady = async () => true; comfyPreflight = async () => null; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; });
    // YOUR picture in the reference images (the dock in References mode) - Tim: "the reference docker images are being ignored"
    await ev(() => document.querySelector('.modes button[data-mode="ref2va"]').click());
    await ev(() => { const a = [...document.querySelectorAll("#tray .slot")].find((x) => /＋|\+/.test(x.textContent)) || document.querySelector("#tray .slot.add, #tray [title*='Add']"); a.click(); });
    await p.waitForSelector(".fdlg .fd-main", { state: "visible", timeout: 15000 });
    await ev(() => document.querySelector(".fdlg .fd-addr").dispatchEvent(new MouseEvent("click")));
    await p.fill(".fdlg .fd-addrin", tmp); await p.press(".fdlg .fd-addrin", "Enter");
    await p.waitForFunction(() => /my_sofa_4503/.test((document.querySelector(".fdlg .fd-main") || {}).textContent || ""), null, { timeout: 15000 });
    await p.click('.fdlg .fd-main [data-i="0"]'); await p.click(".fdlg .fd-ok");
    await p.waitForFunction(() => refs.some((x) => x.file && x.file.name === "my_sofa_4503.png"), null, { timeout: 10000 });
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await ev((n) => H3Talk.set(n), NAME); await p.waitForTimeout(600);
    await p.locator("#chatVSelfie").click();
    await p.waitForFunction(() => GQ.items.some((x) => x.mode === "video" && x.status === "done"), null, { timeout: 40000 });
    await p.waitForTimeout(500);
    check("🎥 asks with the prompt docker's video style and Basic Settings' Override", asked && "video_style" in asked && "override" in asked, asked);
    const rows = await ev(() => GQ.items.map((x) => ({ mode: x.mode, status: x.status, text: x.text })));
    const vid = sent.find((x) => x.u === "generate");
    check("3.482.0: her video style is FastH3 Omni (an H3 reference model): her picture DRESSED first (/api/genimage), then the video", sent.map((x) => x.u).join() === "genimage,generate" && rows.some((x) => x.mode === "image" && x.status === "done") && /A full-length photo of the woman/.test(sent[0].body), { sent: sent.map((x) => x.u), rows });
    const field = (n) => { const m = new RegExp('name="' + n + '"\\r\\n\\r\\n([^\\r]*)').exec(vid ? vid.body : ""); return m ? m[1] : null; };
    const files = vid ? [...vid.body.matchAll(/name="references"; filename="([^"]+)"/g)].map((m) => m[1]) : [];
    const ph = (/name="prompt"\r\n\r\n([\s\S]*?)\r\n--/.exec(vid ? vid.body : "") || [])[1] || "";
    // 3.468.0 (Tim: "the prompt should read girl in image1 …"): hers first now - she is <Picture 1>, your sofa after her, still its own subject
    check("…as ITS OWN subject - hers \"<subject 1> is in <Picture 1>\", yours \"<subject 2> is in <Picture n>\" after hers (3.468.0 order)", /<subject 1> is in <Picture 1>/.test(ph) && new RegExp("<subject 2> is in <Picture " + files.length + ">").test(ph) && !new RegExp("<subject 1> is in <Picture " + files.length + ">").test(ph), ph.slice(0, 300));
    check("…and her LLM is told about it (\"TIM'S OWN PICTURES … <Picture 1>: my sofa\") so her prompt puts it in the scene", asked && Array.isArray(asked.yours) && asked.yours[0] && asked.yours[0].name === "my_sofa_4503.png" && /TIM'S OWN PICTURES[\s\S]*<Picture 1>: my sofa/.test(askSeen), { yours: asked && asked.yours, ask: askSeen.slice(-300) });
    check("…your picture's subject back as you set it afterwards (1) - her pictures shown beside it (3.468.0)", await ev(() => { const y = refs.filter((r) => !r.charShot); return y.length === 1 && y[0].subject === 1; }));
    check("3.482.0: her dressed picture first (the person), then YOUR picture from the reference images", files[0] === PHOTO && files[files.length - 1] === "my_sofa_4503.png", files);
    check("the video (/api/generate): ref2va from her dressed picture, her prompt, her name (her RefMod rides on it)", !!vid && field("mode") === "ref2va" && files[0] === PHOTO && field("character") === NAME && /rainy window/.test(vid.body), { mode: field("mode"), files, character: field("character"), prompt: field("prompt") });
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .selfiemedia")].some((e) => e.tagName === "VIDEO"), null, { timeout: 15000 });
    console.log("   prompt sent: " + JSON.stringify((/name="prompt"\r\n\r\n([\s\S]*?)\r\n--/.exec(vid ? vid.body : "") || [])[1] || "").slice(0, 300));
    check("the chat shows the video", await ev(() => [...document.querySelectorAll("#chatlog .selfiemedia")].some((e) => e.tagName === "VIDEO" && /ui450_video\.mp4/.test(e.getAttribute("src") || ""))));
    // 3.489.0 (Tim: "don't show the step pictures in the gallery o chat, only show the final image in the gallery"): her dressed picture is a
    // step of the video - not in the chat, not in the Gallery's list (/api/outputs?kind=images, the real server)
    await p.waitForTimeout(800);
    const st = await ev(async (ph) => ({ chatPic: [...document.querySelectorAll("#chatlog .selfiemedia")].some((e) => e.tagName === "IMG" && (e.getAttribute("src") || "").includes(ph)),
      inGallery: (await (await fetch("/api/outputs?kind=images")).json()).some((f) => f.name === ph), all: (await (await fetch("/api/outputs?kind=images&steps=1")).json()).some((f) => f.name === ph) }), PHOTO);
    check("3.489.0: her dressed picture (a step of the video) - not in the chat, not in the Gallery (the file kept - ?steps=1 lists it)", !st.chatPic && !st.inGallery && st.all, st);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => { H3Talk.set(""); const i = refs.findIndex((x) => x.file && x.file.name === "my_sofa_4503.png"); if (i >= 0) refs.splice(i, 1); renderTray(); }); } catch (e) { /* fine */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  try { for (const f of fs.readdirSync(core.pDir("output"))) if (/^ui450_dressed_/.test(f)) fs.unlinkSync(path.join(core.pDir("output"), f)); } catch (e) { /* gone */ }
  try { const sf = path.join(core.pDir("output"), "_steps.json"), j = JSON.parse(fs.readFileSync(sf, "utf8")); j.steps = (j.steps || []).filter((n) => !/^ui450_dressed_/.test(n)); fs.writeFileSync(sf, JSON.stringify(j)); } catch (e) { /* none */ }   // 3.489.0
  { const PD = path.join(ROOT, "projects", "default"), MINE = /^my_sofa_4503/;
    for (const d of ["images", "Assets", path.join("reference", "images")]) { try { for (const f of fs.readdirSync(path.join(PD, d))) if (MINE.test(f)) fs.rmSync(path.join(PD, d, f), { force: true }); } catch (e) { /* none */ } }
    try { const al = path.join(PD, "asset_links.json"), j = JSON.parse(fs.readFileSync(al, "utf8")); for (const [k, v] of Object.entries(j)) if (MINE.test(k.replace(/^p:/, "")) || MINE.test(String(v))) delete j[k]; fs.writeFileSync(al, JSON.stringify(j, null, 1)); } catch (e) { /* none */ } }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
