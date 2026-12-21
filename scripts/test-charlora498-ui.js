#!/usr/bin/env node
/* bitGen Studio 3.498.0 in a REAL browser: ✏ a character ▸ 🧬 Model & LoRAs ▸ 🎨 Their model ▸ 👤 Character LoRA. Tim (22 Dec): "add a character lora
 * input to character editor-models/loras, if a lora is chosen then there will be no need to use reference pictures for the character face or
 * body". With the mouse: the LoRA typed (ComfyUI is not here, so no list), its weight and trigger - saved; then a 📷 shot (lib/characterSelfie.js, its LLM's answer
 * stood in) for her: her face + body pictures go WITHOUT the LoRA, none WITH it (and the prompt does not point at pictures); the
 * tick off = her pictures again. The test character is removed. */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const NAME = "UI498 Riley";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64");
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
  const Ch = require(path.join(ROOT, "lib", "characters.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", age: 27, gender: "female", notes: "long red hair", llm_file: "stand-in.gguf" }));
  // two pictures of her (her dataset) - her face and her body in a shot
  const dsd = Ch.datasetDir(NAME); fs.mkdirSync(dsd, { recursive: true }); fs.writeFileSync(path.join(dsd, "a_face.png"), PNG); fs.writeFileSync(path.join(dsd, "b_body.png"), PNG);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  // the shot itself in-process with a stand-in answer from its LLM (no LLM here) - the same code the 📷 button's route runs
  const core = require(path.join(ROOT, "lib", "core")), CS = require(path.join(ROOT, "lib", "characterSelfie.js"));
  const complete = async () => ({ ok: true, text: "SAY: look at this!\nPROMPT: a 27-year-old woman with long red hair on a beach at sunset (her face, body, hair and head exactly as in the reference pictures), photo" });
  const shot = async () => CS.prompt(core, { name: NAME, kind: "image", shot: "photo", turns: [], complete, noDress: true });
  try {
    const s0 = await shot();
    check("a 📷 of her with no LoRA: her face + body pictures are sent (images 1 and 2)", s0.ok && (s0.refs || []).filter((r) => r.role === "person").length === 2 && !s0.loraFace, { ok: s0.ok, err: s0.error, refs: (s0.refs || []).map((r) => r.role + ":" + (r.part || "")) });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    const tab = await ev(() => { const b = [...document.querySelectorAll("#chDlg .chtabbtn")].find((x) => /model|lora/i.test(x.textContent + x.dataset.chtab)); return b ? b.dataset.chtab : ""; });
    await p.locator(`#chDlg .chtabbtn[data-chtab="${tab}"]`).click();
    await p.waitForSelector(".mmlora", { timeout: 10000 });
    const row = await ev(() => ({ lab: (document.querySelector('label[for="mmLora"]') || {}).textContent || "", tick: !!document.querySelector(".mmlnoref") && document.querySelector(".mmlnoref").checked }));
    check("🧬 ▸ 🎨 Their model: a 👤 Character LoRA row (file, weight, trigger) and \"no face / body reference pictures while it rides\" ticked", /Character LoRA/.test(row.lab) && row.tick, row);
    await p.fill(".mmlora", "people/ui498_riley.safetensors"); await p.press(".mmlora", "Tab");
    await p.waitForFunction(() => /✓ saved/.test((document.querySelector(".mmsaid") || {}).textContent || ""), null, { timeout: 6000 }).catch(() => {});
    await p.fill(".mmlw", "1.1"); await p.press(".mmlw", "Tab"); await p.waitForTimeout(500);
    await p.fill(".mmltrig", "r1ly"); await p.press(".mmltrig", "Tab"); await p.waitForTimeout(700);
    const m = (await api("/api/characters/model?name=" + encodeURIComponent(NAME))).model;
    check("typed and saved: her model.json has the LoRA, weight 1.1, trigger r1ly", m.char_lora === "people/ui498_riley.safetensors" && m.char_lora_weight === 1.1 && m.char_lora_trigger === "r1ly" && m.char_lora_no_refs === true, m);
    const s1 = await shot();
    check("a 📷 of her WITH the LoRA: no face / body pictures (the LoRA is who she is), the page is told (loraFace), the prompt does not point at reference pictures",
      s1.ok && (s1.refs || []).filter((r) => r.role === "person").length === 0 && s1.loraFace && s1.loraFace.image === true && !/exactly as in the reference pictures/.test(s1.prompt || ""), { refs: (s1.refs || []).map((r) => r.role), lf: s1.loraFace, prompt: (s1.prompt || "").slice(0, 300) });
    const ride = await api("/api/characters/loras/shot?name=" + encodeURIComponent(NAME) + "&kind=image&prompt=" + encodeURIComponent("on the beach"));
    check("…and the LoRA rides the shot first, its trigger word with it", (ride.loras || [])[0] && ride.loras[0].path === "people/ui498_riley.safetensors" && ride.loras[0].weight === 1.1 && (ride.triggers || []).includes("r1ly"), ride);
    await p.locator(".mmlnoref").uncheck(); await p.waitForTimeout(800);
    const s2 = await shot();
    check("the tick off: her pictures go again (the LoRA still rides)", s2.ok && (s2.refs || []).filter((r) => r.role === "person").length === 2 && !s2.loraFace, (s2.refs || []).map((r) => r.role));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
