#!/usr/bin/env node
/* bitGen Studio 3.449.0 against the RUNNING app (+ a real browser): 🏷 STATES of a thing's pictures. Tim (17 Dec): "can we have sub items for
 * assets, like fridge ->open, ->closed, ->inventory + all with pictures that can be used as reference pictures ... each picture will be given
 * an id, so the character can reference it themselves when that is in the scene"
 *   🎒 Assets: the Fridge line's three pictures -> a state box under each -> open / closed / inventory typed -> its 🏷 tag (fridge.open …)
 *   shows and is kept; the character's talk lists them by tag; a box emptied takes the state off. Cleaned up at the end. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const NAME = "UI449 Max";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), N = require(path.join(ROOT, "lib", "characterNotes.js")), P = require(path.join(ROOT, "lib", "characterPictures.js"));
  const { spawnSync } = require("child_process");
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  N.saveNote(NAME, "assets.info", { lines: [{ text: "Fridge", detail: "the big silver one" }] });
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "ui449-"));
  for (const [f, c] of [["open.png", "white"], ["closed.png", "gray"], ["inside.png", "yellow"]]) { spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=" + c + ":s=320x240", "-frames:v", "1", path.join(tmp, f)]); P.add(dir, "assets.info", "Fridge", path.join(tmp, f), f); }
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabAssets"]').click();
    const A = '#chTabAssets .mindnote[data-file="assets.info"]';
    await p.waitForFunction((s) => document.querySelectorAll(s + " .mindpics .mindpic").length === 3, A, { timeout: 10000 });
    check("🎒 the Fridge line: its three pictures, each with a state box", (await ev((s) => document.querySelectorAll(s + " .mindpics .mindpicstate").length, A)) === 3);
    check("…a tag before any state: fridge, fridge-2, fridge-3", (await ev((s) => [...document.querySelectorAll(s + " .mindpictag")].map((x) => x.textContent.replace("🏷", "").trim()).join(), A)) === "fridge,fridge-2,fridge-3");
    const states = ["open", "closed", "inventory"];
    for (let i = 0; i < 3; i++) {
      const box = p.locator(A + " .mindpics .mindpicstate").nth(i);
      await box.click(); await box.fill(states[i]); await p.keyboard.press("Enter"); await p.keyboard.press("Tab");
      await p.waitForFunction(([s, i, t]) => { const x = document.querySelectorAll(s + " .mindpictag")[i]; return x && x.textContent.includes("fridge." + t); }, [A, i, states[i]], { timeout: 6000 });
    }
    const L = P.list(dir);
    check("typed open / closed / inventory: each kept with its picture", L.map((x) => x.state).join() === "open,closed,inventory", L);
    check("…their tags show: fridge.open, fridge.closed, fridge.inventory", (await ev((s) => [...document.querySelectorAll(s + " .mindpictag")].map((x) => x.textContent.replace("🏷", "").trim()).join(), A)) === "fridge.open,fridge.closed,fridge.inventory");
    let sys = ""; try { Ch.writeProfile(Object.assign(Ch.readProfile(NAME), { llm_file: "stand-in.gguf" }));
      await M.talk(require(path.join(ROOT, "lib", "core.js")), { name: NAME, text: "how are you?", turns: [], complete: async (y) => { sys = (y.messages || [])[0].content || ""; return { ok: true, text: "Good!" }; }, agentRun: async () => ({ ok: true, text: "Good!", steps: [] }) }); } catch (e) { sys = "crashed " + e.message; }
    check("its talk lists them by tag", /PICTURES OF YOUR THINGS[\s\S]*fridge\.open - Fridge, open[\s\S]*fridge\.inventory/.test(sys), sys.slice(-600));
    // cleared -> no state
    const b0 = p.locator(A + " .mindpics .mindpicstate").nth(2); await b0.click(); await b0.fill(""); await p.keyboard.press("Tab");
    await p.waitForFunction((s) => { const x = document.querySelectorAll(s + " .mindpictag")[2]; return x && !/\./.test(x.textContent); }, A, { timeout: 6000 });
    check("a state box emptied: no state, the tag is the thing's again", !P.list(dir)[2].state);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
