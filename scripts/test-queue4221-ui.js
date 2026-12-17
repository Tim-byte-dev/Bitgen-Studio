#!/usr/bin/env node
/* bitGen Studio 3.422.1 against the RUNNING app (+ a real browser): A CHARACTER'S SHOT TAKES ITS PLACE IN THE QUEUE AT THE CLICK. Tim (16 Dec,
 * verbatim): "when i click the selfie , video selfie, photo or video button, get the prompt and add it to the queue".
 *   ✨ quick prompt: 🤳 then 📹 clicked at once (her LLM slow - a stand-in that answers after 2.5 s): two held rows in the queue straight away,
 *   in click order ("🤳 Ada - writing the prompt…", "📹 Ada - …"); when the words come each row becomes its render IN ITS PLACE and the
 *   queue runs it (no ComfyUI here: its "[generate] …" line, then it stops as any render would). ✕ on a held row: nothing is made for it.
 *   The real generateFrom / runGenerate / queue. */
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
const NAME = "UI4221 Ada Quinn";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "33", notes: "wavy copper hair", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ada" } }));
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); fs.writeFileSync(path.join(dd, "a01.png"), PNG);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let n = 0;
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}"), k = ++n;
    await new Promise((ok) => setTimeout(ok, 2500));
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: [], complete: async () => ({ ok: true, text: `NOW: nothing\nSAY: Ready ${k}!\nPROMPT: shot number ${k} of a 33-year-old woman in a garden` }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  const closeNote = () => ev(() => { const d = document.getElementById("notedlg"); if (d && d.open) d.close(); });
  const rows = () => ev(() => GQ.items.map((x) => ({ text: x.text, mode: x.mode, hold: !!x.hold, status: x.status })));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3QueueHold && typeof GQ !== "undefined", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { GQ.items.length = 0; paintQueue(); });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((nm) => H3QuickPrompt.state().who === nm, NAME, { timeout: 6000 });
    await p.locator("#qpSelfie").click(); await p.locator("#qpVideo").click();
    await p.waitForTimeout(400);
    const r0 = await rows();
    check("🤳 then 📹 clicked: their rows in the queue AT ONCE, held, in click order, saying what they wait for (3.437.0: 📹 = its photo, then its video)",
      r0.length === 3 && r0.every((x) => x.hold && x.status === "waiting") && /^🤳 Ada - writing the prompt…$/.test(r0[0].text) && r0[0].mode === "image"
      && /^📹 Ada - the photo first \(the video's first frame\)/.test(r0[1].text) && r0[1].mode === "image" && /^📹 Ada - the video, from that photo \(fl2va\)/.test(r0[2].text) && r0[2].mode === "video", r0);
    check("…shown in the prompt docker's queue", await ev(() => /🤳 Ada - writing the prompt/.test((document.getElementById("genq") || {}).textContent || "")));
    check("…a held row is never saved (a reload would leave it waiting for words that never come)", await ev(() => GENQUEUE.serialize(GQ).length === 0));
    await p.waitForFunction(() => GQ.items.length >= 3 && GQ.items.every((x) => !x.hold), null, { timeout: 30000 });
    await p.waitForTimeout(800); await closeNote();
    const r1 = await rows(), err2 = await ev(() => GQ.items[2] && GQ.items[2].error);
    check("…the words came: 🤳's row became its picture, 📹's photo row its photo (Tim's photo of her) - and, the photo failing here (no ComfyUI), the video row says so instead of waiting",
      r1.length === 3 && /shot number 1 of a 33-year-old woman/.test(r1[0].text) && r1[0].mode === "image" && /a photo of a 33-year-old/.test(r1[1].text) && r1[1].mode === "image"
      && r1[2].mode === "video" && r1[2].status === "failed" && /the photo .* - no video/.test(err2 || "") && r1.every((x) => x.status !== "waiting"), [r1, err2]);
    check("…the queue's own line for it (no ComfyUI here - it stops as any render would)", await ev(() => /\[generate\] Image · shot number 1/.test(document.getElementById("log").textContent)));
    // ✕ a held row before its words come: nothing is made for it
    await ev(() => { GQ.items.length = 0; paintQueue(); });
    await p.locator("#qpPhoto").click(); await p.waitForTimeout(300);
    await p.locator("#genq .gq .gqbtn", { hasText: "✕" }).first().click();
    await p.waitForTimeout(3500); await closeNote();
    check("✕ on a held row: gone, and nothing is queued when its words come", (await rows()).length === 0, await rows());
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
