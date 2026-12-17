#!/usr/bin/env node
/* bitGen Studio 3.436.0 against the RUNNING app (+ a real browser): Basic Settings ▸ Text encoder lists EVERY encoder. Tim (17 Dec,
 * verbatim): "i still can't see any text encoders in the dropdown in basic settings".
 *   A ComfyUI with NO PlatoKeys nodes or keys (the old list was empty there) that starts AFTER the page: Basic Settings opened with the
 *   S key, the Text encoder dropdown has only Style's own and a note; clicked (opened) once ComfyUI answers - every encoder, in its
 *   groups; one picked; Generate: the render carries it (X-Bitgen-Sampler). /api/platokeys is answered by lib/platoKeys.js options()
 *   itself over a stand-in ComfyUI (no ComfyUI here). */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const PK = require(path.join(ROOT, "lib", "platoKeys.js"));
  const OI = { CLIPLoader: { input: { required: { clip_name: [["qwen3vl_8b_int8_convrot.safetensors", "qwen3vl_8b_bf16.safetensors", "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "clip_l.safetensors"]], type: [["wan", "flux", "ideogram4"]] } } },
    CLIPLoaderGGUF: { input: { required: { clip_name: [["umt5-xxl-encoder-Q8_0.gguf"]], type: [["wan", "flux"]] } } } };
  let comfyUp = false, asks = 0;
  const answer = async () => PK.options({ urls: ["http://comfy:1/"], refresh: true, fetch: async (u) => {
    if (!comfyUp) throw new Error("not started");
    const cls = decodeURIComponent(u.split("/object_info/")[1]); return { ok: true, json: async () => (OI[cls] ? { [cls]: OI[cls] } : {}) }; } });
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.route("**/api/comfy/status", (r) => r.abort());
    await p.route(/\/api\/platokeys(\?.*)?$/, async (r) => { asks++; r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(await answer()) }); });
    let sent = null;
    await p.route("**/api/genimage", (r) => { sent = r.request().headers()["x-bitgen-sampler"] || ""; r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "test stop" }) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Samplers && document.getElementById("imgTextEnc"), null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const sel = document.getElementById("genModeSel"); sel.value = "image"; sel.dispatchEvent(new Event("change")); });
    await ev(() => document.activeElement && document.activeElement.blur()); await p.mouse.move(5, 5);
    if (!(await ev(() => !!document.getElementById("imgTextEnc").offsetParent))) await p.keyboard.press("s");
    await p.waitForFunction(() => !!document.getElementById("imgTextEnc").offsetParent, null, { timeout: 8000 });
    const before = await ev(() => [...document.querySelectorAll("#imgTextEnc option")].map((o) => o.textContent));
    check("Basic Settings (the S key) ▸ Text encoder before ComfyUI answers: Style's own + the note to start it", before.length === 2 && /Style/.test(before[0]) && /start it to see its text encoders/.test(before[1]), before);
    comfyUp = true;                                                   // ComfyUI starts after the page
    const n0 = asks;
    await p.click("#imgTextEnc"); await p.keyboard.press("Escape");   // opening the empty list asks again
    await p.waitForFunction(() => document.querySelectorAll("#imgTextEnc optgroup option").length >= 5, null, { timeout: 8000 });
    const after = await ev(() => [...document.querySelectorAll("#imgTextEnc optgroup")].map((g) => ({ g: g.label, o: [...g.querySelectorAll("option")].map((o) => o.value) })));
    check("…opened once ComfyUI answers: asked again, and EVERY encoder is there (4 + the GGUF one) - no PlatoKeys needed", asks > n0 && after.length === 1 && /^Text encoders - for a style that uses the same encoder/.test(after[0].g) && after[0].o.length === 5 && after[0].o.includes("umt5-xxl-encoder-Q8_0.gguf"), after);
    await p.selectOption("#imgTextEnc", "qwen3vl_8b_bf16.safetensors");
    check("one picked", (await p.inputValue("#imgTextEnc")) === "qwen3vl_8b_bf16.safetensors");
    await ev(() => { window.__ecr = ensureComfyReady; window.__cpf = comfyPreflight; ensureComfyReady = async () => true; comfyPreflight = async () => null;
      if (window.H3ModelsFound) { window.__mf = H3ModelsFound.ensure; H3ModelsFound.ensure = async () => true; }
      const ss = document.getElementById("styleSel"); if (!ss.value && ss.options.length) ss.value = ss.options[0].value;
      return startImageJob("a lighthouse at dusk").catch(() => null).finally(() => { ensureComfyReady = window.__ecr; comfyPreflight = window.__cpf; if (window.__mf) H3ModelsFound.ensure = window.__mf; }); });
    await p.waitForTimeout(600);
    let hj = {}; try { hj = JSON.parse(sent || "{}"); } catch (e) { hj = {}; }
    check("Generate: the render carries the pick (X-Bitgen-Sampler text_encoder)", hj.text_encoder === "qwen3vl_8b_bf16.safetensors", sent);
    await p.selectOption("#imgTextEnc", "");                          // back to Style's own (kept per browser)
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
