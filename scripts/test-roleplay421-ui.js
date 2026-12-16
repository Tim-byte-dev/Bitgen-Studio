#!/usr/bin/env node
/* bitGen Studio 3.421.0 against the RUNNING app (+ a real browser): 🎭 IMMERSIVE ROLEPLAY - 🔊 sounds played, not described. Tim (16 Dec,
 * verbatim): "for the roleplay, can we have the sound fx made instead of the character describing, like instead of say the car wheels are
 * screeching, have a sfx of the car wheels screeching, or its raining, have the sfx play" and "make the roleplay immersive".
 *   ✨ quick prompt: pick her - 🎭 is there (on); ask (Enter) - the request says immersive; her answer (a stand-in for her LLM, parsed by the
 *   real lib) has a tyres cue and a rain loop; both sounds are in the project's 🔊 SFX library (made before / Tim's own) -> the REAL
 *   /api/roleplay/sfx finds them; the page plays the tyres once (after its place in the words) and the rain on a loop, softly; her
 *   words go to her voice without the 🔊 marks. 🎭 off -> the rain fades out; the next ask is not immersive and plays nothing. */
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
const NAME = "UI421 Maya Chen";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), R = require(path.join(ROOT, "lib", "roleplay.js")), Sfx = require(path.join(ROOT, "lib", "sfx.js"));
  const { spawnSync } = require("child_process");
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Maya" } }));
  // two sounds in the project's SFX library: one made before (its key), one of Tim's own ("rain")
  const sd = Sfx.dir(); fs.mkdirSync(sd, { recursive: true });
  const mk = (f, s) => spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=" + s, "-ac", "2", "-ar", "48000", path.join(sd, f)]);
  const A = "rolesfx-tyre-screeching-wet-asphalt.wav", RAIN = "heavy rain.wav"; mk(A, 1); mk(RAIN, 2);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  await p.addInitScript(() => { window.__played = []; window.__paused = []; const P = HTMLMediaElement.prototype;
    P.play = function () { window.__played.push({ src: decodeURIComponent(this.src || ""), loop: !!this.loop, at: Date.now() }); return Promise.resolve(); };
    P.pause = function () { window.__paused.push(decodeURIComponent(this.src || "")); }; });
  const asked = [], spoke = [];
  await p.route("**/api/quick/talk", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}"); asked.push(q);
    const raw = /door/.test(q.text) ? "*closes it behind her* [SFX: a door slams] There." : "*grips the wheel* Hold on! [SFX: tyres screeching on wet asphalt] We made it. [SFX: heavy rain (loop)]";
    const rp = q.immersive ? R.parse(raw) : { text: "Hi again.", cues: [] };
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, speaks: "Maya", reply: rp.text, sfx: rp.cues, suggestions: [], replies: [], sources: [], maps: [] }) });
  });
  await p.route("**/api/characters/speak", async (r) => { spoke.push(JSON.parse(r.request().postData() || "{}")); await r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "no voice here" }) }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Roleplay, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { try { localStorage.removeItem("h3.immersive"); localStorage.setItem("h3.charVoice", "1"); } catch (e) { /* */ } });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    check("🎭 hidden until someone is picked", await ev(() => document.getElementById("qpImm") && document.getElementById("qpImm").hidden));
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    check("…🎭 beside 📹 once she is picked, on (immersive by default)", await ev(() => { const b = document.getElementById("qpImm"); return !b.hidden && b.previousElementSibling.id === "qpVideo" && b.getAttribute("aria-pressed") === "true"; }));
    await p.locator("#qpText").fill("watch out for that car!"); await p.locator("#qpText").press("Enter");
    await p.waitForFunction(() => window.__played.some((x) => /rain/.test(x.src)) && window.__played.some((x) => /tyre/.test(x.src)), null, { timeout: 20000 });
    const pl = await ev(() => window.__played), rain = pl.find((x) => /rain/.test(x.src)), tyre = pl.find((x) => /tyre/.test(x.src));
    check("the ask was immersive; the tyres played ONCE and the rain on a LOOP - both from the SFX library (the real /api/roleplay/sfx)",
      asked[0].immersive === true && /\/api\/sfx\/file\/rolesfx-tyre-screeching-wet-asphalt\.wav$/.test(tyre.src) && tyre.loop === false && /\/api\/sfx\/file\/heavy rain\.wav$/.test(rain.src) && rain.loop === true && pl.filter((x) => /tyre/.test(x.src)).length === 1, pl);
    const shown = await ev(() => (H3QuickPrompt.state().msgs || []).map((m) => m.text || "").join(" | "));
    check("…her words show the sounds as 🔊 marks; her voice is asked the words without them", /\*🔊 tyres screeching on wet asphalt\*/.test(shown) && spoke.length && spoke[0].text === "*grips the wheel* Hold on! We made it.", [shown, spoke]);
    check("…the rain is the place's sound now", (await ev(() => H3Roleplay.looping())) === "heavy-rain-loop");
    // a sound not in the library: the models checked (here: all found), it is made (a stand-in job), polled, then played
    let polls = 0, checks = 0;
    await p.route("**/api/models/check", async (r) => { checks++; await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ checked: true, missing: [] }) }); });
    await p.route("**/api/roleplay/sfx", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, sounds: q.cues.map((c) => ({ key: "door-slam", text: c.text, loop: false, job: "jdoor" })) }) }); });
    await p.route("**/api/roleplay/sfx/door-slam", async (r) => { polls++; await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(polls < 2 ? { job: "jdoor", state: "running" } : { ready: true, url: "/api/sfx/file/" + encodeURIComponent(A) }) }); });
    const m0 = await ev(() => window.__played.length);
    await p.locator("#qpText").fill("close the door"); await p.locator("#qpText").press("Enter");
    await p.waitForFunction((n) => window.__played.length > n, m0, { timeout: 20000 });
    const door = await ev((n) => window.__played.slice(n), m0);
    check("a sound not made before: the models checked first, made (a job), polled until ready, then played once", checks >= 1 && polls >= 2 && door.length === 1 && /rolesfx-tyre/.test(door[0].src) && door[0].loop === false, { checks, polls, door });
    check("…the rain kept playing under it (a one-shot does not stop the place's sound)", (await ev(() => H3Roleplay.looping())) === "heavy-rain-loop");
    await p.locator("#qpImm").click(); await p.waitForTimeout(1600);
    check("🎭 off: the rain fades out", (await ev(() => window.__paused.some((s) => /rain/.test(s)) && !H3Roleplay.looping() && document.getElementById("qpImm").getAttribute("aria-pressed") === "false")));
    const n0 = await ev(() => window.__played.length);
    await p.locator("#qpText").fill("hello again"); await p.locator("#qpText").press("Enter"); await p.waitForTimeout(2500);
    check("…the next ask is not immersive and nothing plays", asked[2] && asked[2].immersive === false && (await ev(() => window.__played.length)) === n0, asked[2]);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  for (const f of [A, RAIN]) { try { fs.unlinkSync(path.join(sd, f)); } catch (e) { /* gone */ } }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
