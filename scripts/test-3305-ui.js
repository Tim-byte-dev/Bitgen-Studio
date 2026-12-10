#!/usr/bin/env node
// bitGen Studio 3.305.0 in a REAL browser (from test-3288-ui) - Tim: "when saving a converted video file, save it to the same folder that
// the save button will save it to". OLD header:: 📘 Facebook MP4 in the preview dialog - a clip in outputs opened in the dialog, the video
// tools show 📘 Facebook MP4, its panel (frame rate / audio / quality), ⇩ Convert -> the busy pill, "converting… N %", ✓ saved as
// <name>_facebook.mp4 next to it (H.264 + AAC), ▶ show opens it in the dialog. Screenshot /tmp/ui3288.png
"use strict";
const path = require("path"), fs = require("fs"), { execSync, spawnSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const core = require("../lib/core"), ODIR = core.pDir("output"), name = "ui3305_" + Date.now() + ".mp4", src = path.join(ODIR, name);
  const mk = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=24:duration=2", "-f", "lavfi", "-i", "sine=frequency=330:duration=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src]);
  if (mk.status !== 0) { console.log("SKIP: ffmpeg could not make the test clip"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  // 3.305.0: the result is copied to 💾 Save's folder - a temporary one here (the real one put back after)
  const SAF = path.join(core.WORKSPACE, "save_as.json"), saKeep = fs.existsSync(SAF) ? fs.readFileSync(SAF) : null, saDir = fs.mkdtempSync(path.join(require("os").tmpdir(), "sv3305-"));
  fs.writeFileSync(SAF, JSON.stringify({ dir: saDir }));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  let made = null;
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LbConvert && window.SaveAs && typeof lbOpen === "function", null, { timeout: 60000 });
    await p.waitForTimeout(500);
    await ev((n) => lbOpen([{ kind: "video", url: "/outputs/" + encodeURIComponent(n), name: n }], 0), name); await p.waitForTimeout(700);
    await ev(() => document.getElementById("lb_tConv").click()); await p.waitForTimeout(600);
    const w = await ev(() => document.getElementById("lbConvWhere").textContent);
    check("the panel says where it goes: 💾 Save's folder (the last Save-as folder)", w.includes(saDir) && /Save's folder/.test(w), w);
    await ev(() => document.getElementById("lbConvGo").click());
    await p.waitForFunction(() => /saved to|converted|✗/.test(document.getElementById("lbConvSay").textContent), null, { timeout: 90000 });
    made = name.replace(/\.mp4$/, "_facebook.mp4");
    const say = await ev(() => document.getElementById("lbConvSay").textContent), inSave = fs.existsSync(path.join(saDir, made));
    check("✓ the converted file is in 💾 Save's folder (as Save would put it) and says so", inSave && say.includes(saDir), { say, inSave, files: fs.readdirSync(saDir) });
    check("…and still made next to the video (the Gallery / ▶ show)", fs.existsSync(path.join(ODIR, made)) && /▶ show/.test(say));
    const lastNow = JSON.parse(fs.readFileSync(SAF, "utf8")).dir;
    check("converting did not change 💾 Save's folder", lastNow === saDir, lastNow);
    // no Save folder yet: it asks once (the Save As dialog) - cancelled = kept next to the video only
    try { fs.unlinkSync(SAF); } catch (e) { /* none */ }
    try { fs.unlinkSync(path.join(ODIR, made)); } catch (e) { /* gone */ }
    await ev(() => document.getElementById("lbConvGo").click());
    const asked = await p.waitForFunction(() => { const d = [...document.querySelectorAll("dialog[open]")].find((x) => /Save As/.test(x.textContent)); return !!d; }, null, { timeout: 90000 }).then(() => true).catch(() => false);
    check("no Save folder yet: the Save As dialog asks where (once)", asked);
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    await ev(() => { const d = [...document.querySelectorAll("dialog[open]")].find((x) => /Save As/.test(x.textContent) && x.id !== "lb"); if (d) { const c = [...d.querySelectorAll("button")].find((x) => /Cancel/i.test(x.textContent)); if (c) c.click(); else d.close(); } });
    await p.waitForFunction(() => /saved|converted|✗/.test(document.getElementById("lbConvSay").textContent) && !/saving to/.test(document.getElementById("lbConvSay").textContent), null, { timeout: 30000 }).catch(() => {});
    const say2 = await ev(() => document.getElementById("lbConvSay").textContent);
    check("cancelled: kept next to the video, said so", /kept next to the video/.test(say2) && fs.existsSync(path.join(ODIR, made)), say2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); for (const f of [src, made && path.join(ODIR, made)]) try { if (f) fs.unlinkSync(f); } catch (e) { /* gone */ }
    try { if (saKeep) fs.writeFileSync(SAF, saKeep); else fs.unlinkSync(SAF); fs.rmSync(saDir, { recursive: true, force: true }); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
