#!/usr/bin/env node
/* bitGen Studio 3.416.0 against the RUNNING app (+ a real browser): 👗💧 A SPECIALIST'S LOOK BETWEEN SELFIES. Tim (16 Dec, verbatim): "can the
 * character use it's dataset to create photos that look the same as the specialist, wearing the clothes they have in their wardrobe , change
 * clothes after shower, use the last selfie as reference for the next selfie, like if the specialist went to the beach and their hair was wet
 * …".
 *   In the ✨ quick prompt: pick her, 🤳 - her words from a stand-in LLM through the REAL lib (characterSelfie.prompt in this process: the
 *   beach, a swim in the sea), the prompt docker's Generate watched (window.generateFrom - nothing rendered): her dataset pictures and the
 *   clothing picture of what she has on ride as references (H3GenOnce.refs, loaded from the real routes); the finished photo (a stand-in job)
 *   is kept as her last selfie (the real /api/characters/look/kept); 🤳 again: the last selfie leads. Right-click her name ▸ 👗 Their look…:
 *   the look, 🪮 brush clicked - the selfie button's tip says it. Cleaned up at the end. */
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
const NAME = "UI416 Lena Park";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "26", notes: "short black bob", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Lena" } }));
  const tmp = path.join(require("os").tmpdir(), "ui416_" + process.pid); fs.mkdirSync(tmp, { recursive: true });
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true });
  for (const f of ["d01.png", "d02.png"]) fs.writeFileSync(path.join(dd, f), PNG);
  fs.writeFileSync(path.join(tmp, "swim.png"), PNG);
  Ch.clothingAdd(NAME, path.join(tmp, "swim.png"), { type: "swimsuit", color: "blue", notes: "", original: "swim.png" });
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "wardrobe.info"), "denim jacket and jeans\ngreen summer dress\n");
  const OUT = "ui416_selfie_" + process.pid + ".png", outPath = path.join(core.pDir("output"), OUT);
  fs.mkdirSync(path.dirname(outPath), { recursive: true }); fs.writeFileSync(outPath, PNG);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let asked = 0;
  // her words: a stand-in LLM through the REAL selfie lib (this process shares the app's files)
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}"); asked++;
    const text = asked === 1 ? "NOW: went to the beach and had a swim in the sea\nSAY: Salty hair day!\nPROMPT: a selfie of a 26-year-old woman on a beach" : "NOW: nothing, walked to a café\nSAY: Coffee!\nPROMPT: a selfie of a woman at a café";
    const j = await S.prompt(core, { name: NAME, kind: q.kind, turns: q.turns || [], complete: async () => ({ ok: true, text }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Selfie && window.H3QpLook && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    // the prompt docker's Generate watched: the references riding with it; then the render "finished" (a stand-in job)
    await ev((out) => { window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {};
      window.__gen.push({ k, t, mode: o.mode || "", only: !!o.only, refs: (o.refs || []).map((x) => ({ name: x.file && x.file.name, role: x.role, size: x.file ? x.file.size : 0, subject: x.subject })) });
      setTimeout(() => document.dispatchEvent(new CustomEvent("h3:generated", { detail: { status: "done", mode: k, text: t, job: "jui416" } })), 50); }; }, OUT);
    await p.route("**/api/jobs/jui416", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "jui416", status: "done", outputs: [OUT], output: OUT }) }));
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpSelfie").click();
    await p.waitForFunction(() => window.__gen.length >= 1, null, { timeout: 20000 });
    const g1 = await ev(() => window.__gen[0]);
    check("🤳 at the beach: the shot says her look (blue swimsuit from her clothing pictures, soaking wet from the sea)", g1.k === "image" && /Right now: wearing (?:the )?blue swimsuit; hair soaking wet from the sea \(just now\)/.test(g1.t) /* 3.464.3: "the" */, g1.t);
    // 3.420.1: a picture rides with ONE reference (an edit style blends every one - Tim: "mixes 2 photos"); a 🎥 video gets them all
    // 3.468.0 (Tim: "put the first 2 pics of the character in the reference docker. Then find her clothes in the wardrobe by id"): her first two
    // pictures (image 1, 2) + the clothing picture of what she has on (image 3)
    check("3.468.0 …the pictures riding with it, loaded: her first two (image 1, 2 - subject 1), then the swimsuit's (image 3)",
      g1.refs.length === 3 && g1.refs[0].name === "d01.png" && g1.refs[1].name === "d02.png" && g1.refs.slice(0, 2).every((x) => x.role === "person" && x.subject === 1 && x.size > 0) && g1.refs[2].role === "clothing" && /in image 1 \(image 2 is the same woman\) wearing the blue swimsuit in image 3/.test(g1.t), [g1.refs, g1.t]);
    await p.waitForFunction(() => { const e = document.getElementById("qpSelfie"); return e && /Right now: wearing (?:the )?blue swimsuit/.test(e.title); }, null, { timeout: 8000 }).catch(() => {});
    check("the 🤳 tip says her look now", /👗 Right now: wearing (?:the )?blue swimsuit; hair soaking wet from the sea/.test(await ev(() => document.getElementById("qpSelfie").title)), await ev(() => document.getElementById("qpSelfie").title));
    // the photo kept as her last selfie
    await p.waitForFunction((d) => true, dir); await p.waitForTimeout(1200);
    check("the finished photo was kept as her last selfie (POST /api/characters/look/kept)", fs.existsSync(path.join(dir, "last_selfie.png")) && JSON.parse(fs.readFileSync(path.join(dir, "look.json"), "utf8")).selfie.outfit === "blue swimsuit");
    // 🤳 again, at a café: the last selfie leads
    await p.locator("#qpSelfie").click();
    await p.waitForFunction(() => window.__gen.length >= 2, null, { timeout: 20000 });
    const g2 = await ev(() => window.__gen[1]);
    check("3.468.0 🤳 again at a café (nothing changed): still her two pictures + the swimsuit - never the last selfie; still wet",
      g2.refs.length === 3 && g2.refs.every((x) => x.name !== "last_selfie.png") && g2.refs[2].role === "clothing" && /wearing (?:the )?blue swimsuit; hair (soaking|still) wet from the sea/.test(g2.t), g2);
    // 🎥 a video selfie (3.437.0): the PHOTO first - with her pictures (the last selfie leads, her dataset picture as the face, the swimsuit's) -
    // then the video, fl2va from THAT photo alone
    await p.locator("#qpVSelfie").click();
    await p.waitForFunction(() => window.__gen.length >= 4, null, { timeout: 20000 });
    const g3 = await ev(() => window.__gen[2]), g4 = await ev(() => window.__gen[3]);
    check("3.468.0 🎥 a video selfie: first its PHOTO, made as a 🤳 is - her two pictures + the swimsuit",
      g3.k === "image" && g3.refs.length === 3 && g3.refs[0].name === "d01.png" && g3.refs[2].role === "clothing" && /swimsuit/.test(g3.t), g3);
    // 3.471.0 (Tim: "… put the new image into the reference docker, use <subject1> is the person <picture1> … for minimax h3 video"): on
    // MiniMax H3 (the dock's own) the video after the photo is ref2va - the photo just taken is the person (subject 1), not a first frame
    check("3.471.0 …then the video from that photo: ref2va, the photo just taken as the person (subject 1, picture 1)",
      g4.k === "video" && g4.refs.length >= 1 && g4.refs[0].role === "person" && g4.refs[0].name === OUT && g4.refs[0].size > 0 && g4.mode === "ref2va" && g4.only === false, g4);
    // right-click her name ▸ 👗 Their look… ▸ 🪮
    await p.locator("#qpWho").click({ button: "right" });
    await p.waitForSelector('#qpWhoCtx [data-act="look"]', { timeout: 4000 });
    await p.locator('#qpWhoCtx [data-act="look"]').click();
    await p.waitForSelector('#qpLookPop [data-look="brush"]', { timeout: 6000 });
    const menu = await ev(() => ({ head: document.querySelector("#qpLookPop .qpwhd").textContent, wear: [...document.querySelectorAll("#qpLookPop [data-wear]")].map((x) => x.textContent.trim()) }));
    check("right-click ▸ 👗 Their look…: her look and her wardrobe to change into (✓ the swimsuit)", /wearing blue swimsuit/.test(menu.head) && menu.wear.join("|") === "denim jacket and jeans|green summer dress|✓ blue swimsuit", menu);
    await p.locator('#qpLookPop [data-wear="green summer dress"]').click();
    await p.waitForFunction(() => !document.getElementById("qpLookPop") && /green summer dress/.test(document.getElementById("qpSelfie").title), null, { timeout: 6000 }).catch(() => {});
    check("…👗 Change into the green summer dress: the menu closes, the tip says it", /wearing green summer dress/.test(await ev(() => document.getElementById("qpSelfie").title)) && !(await ev(() => !!document.getElementById("qpLookPop"))));
    await p.locator("#qpWho").click({ button: "right" }); await p.locator('#qpWhoCtx [data-act="look"]').click();
    await p.waitForSelector('#qpLookPop [data-look="brush"]', { timeout: 6000 }); await p.locator('#qpLookPop [data-look="brush"]').click();
    await p.waitForTimeout(800);
    check("…🪮 Brush their hair: brushed (the server's look)", JSON.parse(fs.readFileSync(path.join(dir, "look.json"), "utf8")).hair.messy < 0.1);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.unlinkSync(outPath); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
