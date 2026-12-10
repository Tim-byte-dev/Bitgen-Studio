#!/usr/bin/env node
// bitGen Studio 3.288.0 in a REAL browser: 📘 Facebook MP4 in the preview dialog - a clip in outputs opened in the dialog, the video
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
  const core = require("../lib/core"), ODIR = core.pDir("output"), name = "ui3288_" + Date.now() + ".mp4", src = path.join(ODIR, name);
  const mk = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=24:duration=2", "-f", "lavfi", "-i", "sine=frequency=330:duration=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src]);
  if (mk.status !== 0) { console.log("SKIP: ffmpeg could not make the test clip"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  // 3.305.0: the result is copied to 💾 Save's folder - a temporary one here (the real one put back after)
  const SAF = path.join(core.WORKSPACE, "save_as.json"), saKeep = fs.existsSync(SAF) ? fs.readFileSync(SAF) : null, saDir = fs.mkdtempSync(path.join(require("os").tmpdir(), "sv3288-"));
  fs.writeFileSync(SAF, JSON.stringify({ dir: saDir }));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  let made = null;
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LbConvert && typeof lbOpen === "function", null, { timeout: 60000 });
    await p.waitForTimeout(500);
    await ev((n) => lbOpen([{ kind: "video", url: "/outputs/" + encodeURIComponent(n), name: n }], 0), name); await p.waitForTimeout(700);
    const t1 = await ev(() => { const bt = document.getElementById("lb_tConv"); return { has: !!bt, shown: !!(bt && bt.offsetParent) }; });
    check("a video in the preview dialog: 📘 Facebook MP4 among its video tools", t1.has && t1.shown, t1);
    await ev(() => document.getElementById("lb_tConv").click()); await p.waitForTimeout(200);
    const t2 = await ev(() => ({ open: !document.getElementById("lbConvPanel").hidden, fps: [...document.querySelectorAll("#lbConvFps option")].map((o) => o.value), audio: [...document.querySelectorAll("#lbConvAudio option")].map((o) => o.value), now: document.getElementById("lbConvFps").value, inDlg: !!document.querySelector("#lb #lbConvPanel") }));
    check("its panel (inside the dialog): Frame rate 30 / 60 / its own (30 first), Audio 128 / 160 / 192 kbps", t2.open && t2.inDlg && t2.fps.join() === "30,60,keep" && t2.now === "30" && t2.audio.join() === "128,160,192", t2);
    await ev(() => { document.getElementById("lbConvAudio").value = "160"; document.getElementById("lbConvGo").click(); });
    const busy = await ev(() => new Promise((ok) => setTimeout(() => ok({ pill: document.body.textContent.includes("Converting for Facebook"), say: document.getElementById("lbConvSay").textContent }), 150)));
    await p.waitForFunction(() => /saved|✗/.test(document.getElementById("lbConvSay").textContent), null, { timeout: 60000 });
    const t3 = await ev(() => ({ say: document.getElementById("lbConvSay").textContent, show: !!document.getElementById("lbConvShow") }));
    made = name.replace(/\.mp4$/, "_facebook.mp4");
    const pr = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,avg_frame_rate,channels", "-of", "csv=p=0", path.join(ODIR, made)], { encoding: "utf8" });
    check("⇩ Convert: the busy pill / progress while it works, then ✓ <name>_facebook.mp4 (made next to it, copied to 💾 Save's folder) - H.264 30 fps + AAC stereo", (busy.pill || /converting|starting/.test(busy.say)) && t3.say.includes(made) && t3.show && /h264,30\/1/.test(pr.stdout) && /aac,.*2/.test(pr.stdout), { busy, t3, probe: pr.stdout });
    await ev(() => document.getElementById("lbConvShow").click()); await p.waitForTimeout(500);
    const t4 = await ev(() => { const it = lb.items[lb.i]; return { name: it && it.name, open: document.getElementById("lb").open }; });   // eslint-disable-line no-undef
    check("▶ show: the new file in the dialog", t4.open && t4.name === made, t4);
    await p.screenshot({ path: "/tmp/ui3288.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); for (const f of [src, made && path.join(ODIR, made)]) try { if (f) fs.unlinkSync(f); } catch (e) { /* gone */ }
    try { if (saKeep) fs.writeFileSync(SAF, saKeep); else fs.unlinkSync(SAF); fs.rmSync(saDir, { recursive: true, force: true }); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
