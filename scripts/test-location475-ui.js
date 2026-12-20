#!/usr/bin/env node
/* bitGen Studio — 3.475.0 in a REAL browser: Tim (20 Dec) "the location should come from environment, but location is not working to
 * generate". A 🌍 library location with a picture; ✨ quick prompt ▸ the character ▸ 📷 after "send me a selfie at the <place>": the place's
 * picture is in the reference docker after hers, and the prompt says it as the place ("The location is … in image 3 - the woman is there …"). */
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync, spawnSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI475 Ava Lane", LOC = "UI475 Ocean Grill";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js"));
  const M = require(path.join(ROOT, "lib", "characterMind.js"));
  const BASE = URL_.replace(/\/$/, "");
  const api = async (u, j) => (await fetch(BASE + u, j ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(j) } : undefined)).json();
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "24", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ava" } }));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui475-"));
  const pic = (f, c) => { spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=" + c + ":s=64x64", "-frames:v", "1", path.join(tmp, f)]); return path.join(tmp, f); };
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); fs.copyFileSync(pic("a01.png", "white"), path.join(dd, "a01.png")); fs.copyFileSync(pic("a02.png", "gray"), path.join(dd, "a02.png"));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  try { fs.unlinkSync(DSF); } catch (e) { /* none */ }
  let locId = "";
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}");
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: [{ role: "user", content: "send me a selfie at the " + LOC }], yours: q.yours, complete: async () => ({ ok: true, text: "NOW: smiling\nSAY: Hi!\nPROMPT: a selfie of a young woman smiling at a table" }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  try {
    // the place, made through 🌍 Environments' routes: a restaurant (its parts), the Entrance's picture
    const made = await api("/api/env/location", { name: LOC, kind: "restaurant", description: "a seafood place on the pier" });
    const loc = made.location; locId = loc.id;
    const ent = loc.subs.find((s) => s.name === "Entrance") || loc.subs[0];
    const fd = new FormData(); fd.append("loc", loc.id); fd.append("sub", ent.id); fd.append("desc", "a glass door under a neon sign");
    fd.append("file", new Blob([fs.readFileSync(pic("ent.png", "teal"))], { type: "image/png" }), "entrance.png");
    const up = await (await fetch(BASE + "/api/env/media", { method: "POST", body: fd })).json();
    check("the fixture: a 🌍 library location with a picture", !!(loc && ent && up && up.media), up);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Refs && window.H3Refs.putShot, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { refs.length = 0; renderTray(); window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {}; window.__gen.push({ k, t, refs: (o.refs || []).map((x) => ({ name: x.file && x.file.name, role: x.role, size: x.file && x.file.size })) }); }; });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpPhoto").click();
    await p.waitForFunction(() => window.__gen.length >= 1, null, { timeout: 20000 });
    const g = await ev(() => window.__gen[0]);
    check("📷 asked \"at the " + LOC + "\": image 1, 2 her; 3 the place's picture (loaded from 🌍 Environments)", g.refs.map((x) => x.role).join() === "person,person,environment" && g.refs[2].size > 0, g.refs);
    check("the prompt says the place as the place: \"The location is " + LOC + " - Entrance (a glass door under a neon sign) in image 3 - the woman is there: the same place, background and light as in image 3.\" - no \"At home\"",
      new RegExp("The location is " + LOC + " - Entrance \\(a glass door under a neon sign\\) in image 3 - the woman is there: the same place, background and light as in image 3\\.").test(g.t) && !/At home|\u27e6/.test(g.t), g.t);
    const dock = await ev(() => refs.map((r) => (r.file && r.file.name) + (r.charShot ? "*" : "")));
    check("the reference docker shows her two pictures and the place", dock.length === 3 && dock.every((x) => x.endsWith("*")), dock);
    await ev(() => { refs.length = 0; renderTray(); });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  if (locId) try { await api("/api/env/do", { do: "remove-location", id: locId }); } catch (e) { /* fine */ }
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* gone */ }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
