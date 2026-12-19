#!/usr/bin/env node
/* bitGen Studio 3.423.0 against the RUNNING app (+ a real browser): 🧬 LoRAs FOR A CHARACTER AND ITS THINGS in the character editor. Tim (16
 * Dec, verbatim): "allow me to add loras for the character, location , assets, pets, interests".
 *   ✏ her ▸ 🧬 LoRAs: ＋ Add a LoRA (them), its file, weight, trigger -> saved; ＋ another for the Ute line (assets), pictures only; the
 *   real GET /api/characters/loras/shot says what a shot "by her ute" takes; ✕ ✕ Sure? removes one. (No ComfyUI folder here: the file
 *   name is typed, as in ComfyUI's loras folder.) Cleaned up at the end. */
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
const NAME = "UI423 Sam";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), N = require(path.join(ROOT, "lib", "characterNotes.js")), L = require(path.join(ROOT, "lib", "characterLoras.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  N.saveNote(NAME, "assets.info", { lines: [{ text: "Ute", detail: "white" }] });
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
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabLoras"]').click();
    await p.waitForSelector("#chTabLoras .mladd", { timeout: 8000 });
    check("🧬 LoRAs: empty to start", await ev(() => !!document.querySelector("#chTabLoras .mlnone")));
    const T = "#chTabLoras";
    await p.click(T + " .mladd");
    const r1 = T + " .mindlora:nth-child(1)";
    await p.fill(r1 + " .mltrig", "sampricewoman"); await p.fill(r1 + " .mlw", "0.9");
    await p.fill(r1 + " .mlpath", "chars/sam_v2.safetensors"); await p.press(r1 + " .mlpath", "Tab");
    await p.waitForFunction(() => /✓ saved/.test(document.querySelector("#chTabLoras .mindsaved").textContent), null, { timeout: 6000 });
    await p.waitForTimeout(300);
    const l1 = L.list(dir);
    check("＋ Add a LoRA (them): file, weight, trigger -> saved (bitgen/loras.json)", l1.length === 1 && l1[0].for === "self" && l1[0].path === "chars/sam_v2.safetensors" && l1[0].weight === 0.9 && l1[0].trigger === "sampricewoman", l1);
    await p.click(T + " .mladd");
    const r2 = T + " .mindlora:nth-child(2)";
    const opts = await ev((s) => [...document.querySelectorAll(s + " .mlfor option")].map((o) => o.textContent), r2);
    check("…the second's \"what it is for\" lists them and the Ute line", opts.join("|") === "🧑 Them (always)|🎬 A situation (keywords)|Asset / pet: Ute", opts);   // 3.464.0: + 🎬
    await p.selectOption(r2 + " .mlfor", "assets.info|Ute"); await p.selectOption(r2 + " .mlkind", "image");
    await p.fill(r2 + " .mltrig", "whitehiluxute"); await p.fill(r2 + " .mlpath", "things/hilux.safetensors"); await p.press(r2 + " .mlpath", "Tab");
    await p.waitForFunction(() => document.querySelectorAll("#chTabLoras .mindlora[data-id]").length === 2 && /✓ saved/.test(document.querySelector("#chTabLoras .mindsaved").textContent), null, { timeout: 6000 });
    await p.waitForTimeout(500);
    const l2 = L.list(dir).find((x) => x.for === "assets.info");
    check("…for the Ute, pictures only: saved", l2 && l2.item === "Ute" && l2.kind === "image" && l2.trigger === "whitehiluxute" && L.list(dir).length === 2, L.list(dir));
    const shot = await ev(async (n) => (await fetch("/api/characters/loras/shot?name=" + encodeURIComponent(n) + "&kind=image&prompt=" + encodeURIComponent("a photo of her by her ute"))).json(), NAME);
    const vshot = await ev(async (n) => (await fetch("/api/characters/loras/shot?name=" + encodeURIComponent(n) + "&kind=video&prompt=" + encodeURIComponent("a video of her by her ute"))).json(), NAME);
    check("a picture \"by her ute\" takes hers + the Ute's (and both triggers); a video takes hers only (the Ute's is pictures-only)",
      shot.loras.map((x) => x.path).join() === "chars/sam_v2.safetensors,things/hilux.safetensors" && shot.triggers.join() === "sampricewoman,whitehiluxute" && vshot.loras.length === 1, [shot, vshot]);
    // 3.464.0 (Tim: "different locations, clothing, actions etc and keywords for each one"): a 🎬 situation row - category, name, keywords
    await p.click(T + " .mladd");
    const r3 = T + " .mindlora:nth-child(3)";
    await p.selectOption(r3 + " .mlfor", "situation|");
    await p.waitForFunction((s) => getComputedStyle(document.querySelector(s + " .mlname")).display !== "none" && getComputedStyle(document.querySelector(s + " .mlcat")).display !== "none", r3, { timeout: 4000 }).catch(() => {});
    await p.selectOption(r3 + " .mlcat", "action"); await p.fill(r3 + " .mlname", "running"); await p.fill(r3 + " .mlkeys", "running, jogging");
    await p.fill(r3 + " .mlpath", "act/run.safetensors"); await p.press(r3 + " .mlpath", "Tab");
    await p.waitForFunction(() => document.querySelectorAll("#chTabLoras .mindlora[data-id]").length === 3, null, { timeout: 6000 });
    await p.waitForTimeout(400);
    const l3 = L.list(dir).find((x) => x.for === "situation");
    check("🎬 a situation row: category, name, keywords - saved; a shot that says \"jogging\" takes it", l3 && l3.item === "running" && l3.cat === "action" && l3.keywords.join() === "running,jogging"
      && (await ev(async (n) => (await fetch("/api/characters/loras/shot?name=" + encodeURIComponent(n) + "&kind=image&prompt=" + encodeURIComponent("she is jogging"))).json(), NAME)).loras.some((x) => x.path === "act/run.safetensors"), L.list(dir));
    await p.click(r3 + " .mlrm"); await p.click(r3 + " .mlrm");
    await p.waitForFunction(() => document.querySelectorAll("#chTabLoras .mindlora").length === 2, null, { timeout: 6000 });
    await p.click(r2 + " .mlrm"); await p.click(r2 + " .mlrm");
    await p.waitForFunction(() => document.querySelectorAll("#chTabLoras .mindlora").length === 1, null, { timeout: 6000 });
    check("✕ then ✕ Sure? removes it", L.list(dir).length === 1);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
