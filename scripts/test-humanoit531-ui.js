#!/usr/bin/env node
/* bitGen Studio 3.531.0 against the RUNNING app (+ a real browser): 🧍 HUMANOIT CHARACTERS IN THE SKETCHER - Tim (24 Dec, verbatim): "can we add tgis to
 * sketcher, https://github.com/azakhary/humanoit/tree/main". 1. the button and its window; a wrong file says what to export. 2. 📂 a Game-ready GLB (a figure
 * of boxes, scripts/fixtures) stands in the Sketcher. 3. 🎚 its face moves with a dial, 🕺 its arms with a slider. 4. a reload keeps all of it. 5. ▶ the
 * editor (stand-in answers) - the same character exported again is changed, not doubled. 6. what is only for Daz figures says so. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", FIX = path.join(__dirname, "fixtures", "humanoit-game.glb");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1100))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1900, height: 1050 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300))); const ev = (f, a) => p.evaluate(f, a), shot = process.env.HUM_SHOT || "";
  const ready = async () => { await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3DazTools && window.H3DazScene && window.H3Humanoit && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 }); await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); localStorage.setItem("h3.dockmax.off", "1"); H3PushPullFrame.toggleMaxed(true); }); await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.V, null, { timeout: 40000 }); };
  const info = () => ev(() => { const id = H3DazScene.list()[0], r = H3DazScene.rig(id); if (!r) return null; const at = (n) => { const v = new r.T.Vector3(); r.bones.get(n).getWorldPosition(v); return v.toArray(); }, body = r.meshes.find((m) => m.morphTargetDictionary && m.morphTargetDictionary.jawOpen != null); return { n: H3DazScene.list().length, seen: r.seen, hand: at("lHand"), rhand: at("rHand"), head: at("head"), bones: r.bones.size, jaw: body.morphTargetInfluences[body.morphTargetDictionary.jawOpen], place: r.place, chars: H3DazTools.state.scene.chars.length }; });
  const dial = (sel, v) => ev(([s, x]) => { const i = document.querySelector(s); i.value = x; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, v]);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await ready();
    await p.click("#ppHumanoit"); await p.waitForFunction(() => document.getElementById("ppHumDlg").open && document.getElementById("phmState").textContent, null, { timeout: 8000 });
    const d1 = await ev(() => document.getElementById("ppHumDlg").innerText);
    await p.setInputFiles("#phmIn", { name: "notes.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("this is no model, only some words in a file") }); await p.waitForFunction(() => /⚠/.test(document.getElementById("phmMsg").textContent), null, { timeout: 8000 }); const wrong = await ev(() => document.getElementById("phmMsg").textContent);
    check("🧍 Humanoit on the Sketcher's bar: its window says what to do there and that the editor is not installed; a file that is no model is refused", /Export ▸ Game-ready GLB/.test(d1) && /not installed yet/.test(d1) && /Epic's terms/.test(d1) && /not a \.glb/.test(wrong), [d1, wrong]);
    await p.setInputFiles("#phmIn", { name: "Petite 531-game.glb", mimeType: "model/gltf-binary", buffer: fs.readFileSync(FIX) }); await p.waitForFunction(() => H3DazScene.list().length === 1 && H3DazScene.rig(H3DazScene.list()[0]).seen, null, { timeout: 30000 }); await p.waitForTimeout(600);
    const a = await info(), ex = await ev(() => ({ open: document.getElementById("ppHumDlg").open, tree: document.getElementById("dzTree").innerText, dials: document.getElementById("dzDials").innerText, files: [...document.querySelectorAll("#dzDials .dzdial")].length }));
    check("📂 its Game-ready GLB stands on the Sketcher's floor: 1.76 m tall, 52 bones, its pieces in the explorer, the window closed", a && a.seen.ok && Math.abs(Math.max(...a.seen.size) - 1.8) < 0.15 && a.seen.min[2] > -0.06 && a.seen.min[2] < 0.06 && a.bones === 52 && !ex.open && /Petite 531/.test(ex.tree) && /Foldover sweater/.test(ex.tree) && /Hair cards/.test(ex.tree), [a, ex]);
    check("🎚 its facial shapes are the dials, grouped", /Jaw and tongue/.test(ex.dials) && /Jaw open/.test(ex.dials + (await ev(() => document.getElementById("dzDials").textContent))) && ex.files === 3, ex.dials);
    await dial('#dzDials .dzdial[data-url="face:jawOpen"] input', "0.6"); const f = await info(); await p.click('#dzParTabs [data-tab="pose"]'); await p.selectOption("#dzBone", "lForeArm"); await p.waitForSelector('#dzAxes input[data-ax="y"]'); await dial('#dzAxes input[data-ax="y"]', "-90"); await p.waitForTimeout(300); const g = await info();
    check("the dial opens the jaw at once; 🕺 the left forearm's slider brings the hand forward (the Sketcher's −Y), 🪞 the right one with it", Math.abs(f.jaw - 0.6) < 1e-6 && a.hand[1] - g.hand[1] > 0.15 && Math.abs(g.hand[1] - g.rhand[1]) < 0.03 && Math.abs((g.hand[0] - g.place.x) + (g.rhand[0] - g.place.x)) < 0.03 && g.jaw === f.jaw, [f.jaw, a.hand, g.hand, g.rhand]);
    if (shot) await p.screenshot({ path: shot });
    await p.waitForTimeout(500); await p.reload({ waitUntil: "domcontentloaded" }); await ready(); await p.waitForFunction(() => H3DazScene.list().length === 1, null, { timeout: 30000 }); await p.waitForTimeout(500); const h = await info();
    check("the page opened again: it stands there in its pose, with its face", h && Math.abs(h.hand[1] - g.hand[1]) < 0.001 && Math.abs(h.jaw - 0.6) < 1e-6, [h, g]);
    /* 5. the editor */
    let runs = false, came = []; await p.route(/\/api\/humanoit$/, (r) => r.fulfill({ json: { installed: true, running: runs, url: "http://127.0.0.1:5850/editor", characters: ["Petite_531_humanoit.glb"], items: [] } })); await p.route("**/api/humanoit/start", (r) => { runs = true; r.fulfill({ json: { ok: true, url: "http://127.0.0.1:5850/editor" } }); }); await p.route("**/api/humanoit/in", (r) => { const c = came; came = []; r.fulfill({ json: { ok: true, running: runs, came: c } }); });
    await ev(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; }); await p.click("#ppHumanoit"); await p.waitForFunction(() => /Ready/.test(document.getElementById("phmState").textContent), null, { timeout: 8000 }); await p.click("#phmOpen"); await p.waitForFunction(() => window.__opened.length === 1 && /running/.test(document.getElementById("phmState").textContent), null, { timeout: 8000 });
    came = [{ model: "Petite_531_humanoit.glb", name: "Petite 531", info: { notes: [] } }]; await p.waitForFunction(() => /up to date/.test(document.getElementById("phmMsg").textContent), null, { timeout: 12000 }); const i = await info(), op = await ev(() => window.__opened[0]);
    check("▶ opens the editor; the same character exported again comes in by itself and is changed, not doubled - pose, place and face stay", op === "http://127.0.0.1:5850/editor" && i.n === 1 && i.chars === 1 && Math.abs(i.hand[1] - g.hand[1]) < 0.001 && Math.abs(i.jaw - 0.6) < 1e-6, [op, i]);
    runs = false; await p.waitForFunction(() => !H3Humanoit.state.timer, null, { timeout: 8000 }); await p.click("#phmX");
    const only = await ev(async () => { await H3DazTools.libClick({ kind: "clothing", rel: "x.duf", root: "x", name: "Shirt" }); const m = document.getElementById("dzMsg").textContent; await H3DazTools.measureIt(); return { m, w: H3DazTools.cur().wear.length, m2: document.getElementById("dzMsg").textContent }; });
    check("Daz clothes and body dials say they are for Daz figures, nothing is changed", /change this one in 🧍 Humanoit/.test(only.m) && only.w === 0 && /change this one/.test(only.m2), only);
    await ev(() => { H3DazTools.cur().dials = { "face:jawOpen": 0.6 }; document.querySelector('#dzParTabs [data-tab="shape"]').click(); document.getElementById("dzReset").click(); }); check("↺ all: its face at rest", (await info()).jaw === 0);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close(); try { fs.unlinkSync(path.join(require("../lib/m3d").dir(), "Petite_531_humanoit.glb")); } catch (e) { /* none */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
