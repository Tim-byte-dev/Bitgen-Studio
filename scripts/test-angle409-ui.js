#!/usr/bin/env node
/* bitGen Studio — 3.409.0 🎥 NEW ANGLE in a REAL browser: the timeline's right-click menu -> the dialog with the camera
 * map; dragging the camera on the map (real pointer), the sliders following; Move + a preset + ▶ Preview (the ghost
 * camera flies); 🎥 Make asks for the add-on first (Download / Cancel - Cancel = nothing started); the clip's Properties
 * has 🎥 New angle… and ↺ Original; the endpoint's refusals.
 * Tim (verbatim): "great please add it and add a visual aid to show camera movements".
 * Against the running app (H3_URL, default the e2e server on :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.409 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const P = "e2e_angle409";
const SHOT = process.env.SHOT || "";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (u, body) => { const r = await fetch(URL_ + u.replace(/^\//, ""), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json() }; };

(async () => {
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const before = await (await fetch(URL_ + "api/projects")).json().catch(() => ({}));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 2000, height: 1200 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const pd = path.join(ROOT, "projects", P);
  try {
    await post("/api/projects/load", { name: P });
    fs.mkdirSync(path.join(pd, "video"), { recursive: true });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=s=640x360:r=24:d=5", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(pd, "video", "ag_a.mp4")]);
    const booted = p.waitForResponse((r) => /\/api\/dockers(\?|$)/.test(r.url()) && r.request().method() === "GET", { timeout: 60000 }).catch(() => null);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await booted;
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.TlCanvas && window.TlAngle && window.TlCtx && window.TlScene, null, { timeout: 60000 });
    await ev(() => {
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      if (document.getElementById("tlStage").classList.contains("off")) document.getElementById("tlStageTog").click();
      tl.video = []; tl.audio = []; tl.images = [];
      tl.vlayers = [mkLayer("Shot", [{ name: "ag_a.mp4", src: "video", start: 0, dur: 5, in: 0.5, out: 5, opacity: 1, uid: "uag1", tf: { x: 0, y: 0, scale: 1, rot: 0 } }])];
      tlSave(); renderTimeline();
      TlCanvas.select(tl.vlayers[0].clips[0], { lk: "vl:0" }); TlCanvas.paintProps();
    });
    await p.waitForTimeout(800);
    const pr = await ev(() => ({ row: !!document.getElementById("tlpAngle"), btn: !!document.getElementById("tlpAgOpen") }));
    check("a video clip's Properties: 🎥 New angle…", pr.row && pr.btn, pr);

    // the right-click menu (on the picture's middle - a splitter can sit over it in this layout, so the event goes to the canvas)
    await ev(() => { const cv = document.getElementById("tlCanvas"), r = cv.getBoundingClientRect();
      cv.dispatchEvent(new MouseEvent("contextmenu", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); });
    await p.waitForTimeout(300);
    const m = await ev(() => ({ on: !!document.getElementById("tlctxAngle") && !document.getElementById("tlctxAngle").disabled, t: (document.getElementById("tlctxAngle") || {}).textContent }));
    check("the timeline's right-click menu has 🎥 New angle… (on for a video clip)", m.on && /New angle/.test(m.t), m);
    await p.click("#tlctxAngle");
    await p.waitForTimeout(500);
    const d1 = await ev(() => { const d = document.getElementById("tlAngleDlg"); return d && { maps: d.querySelectorAll("canvas").length, info: d.textContent,
      az: +document.getElementById("tlAgAz").value, go: !document.getElementById("tlAgGo").disabled, pre: d.querySelectorAll("[data-pre]").length }; });
    check("the dialog: two camera maps, 8 camera moves, the range in frames (4.5 s -> 107 frames), 🎥 Make on", d1 && d1.maps === 2 && d1.pre === 8 && /107 frames/.test(d1.info) && d1.go && d1.az === -30, d1);

    // drag the camera on the map from above: to the right of the subject = +90
    const tb = await p.locator("#tlAgTop").boundingBox();
    const cx = tb.x + tb.width / 2, cy = tb.y + (tb.height / 2 - 10) * tb.height / 260;
    await p.mouse.move(cx, cy + 78 * tb.height / 260); await p.mouse.down();
    await p.mouse.move(cx + 40, cy + 40, { steps: 4 }); await p.mouse.move(cx + 78 * tb.width / 260, cy + 1, { steps: 4 }); await p.mouse.up();
    await p.waitForTimeout(200);
    const d2 = await ev(() => ({ az: +document.getElementById("tlAgAz").value, dist: +document.getElementById("tlAgDist").value, kept: tl.vlayers[0].clips[0].angleSet && tl.vlayers[0].clips[0].angleSet.pose,
      badge: document.getElementById("tlAgBadge").textContent }));
    check("dragging the camera from above to the subject's right: azimuth ~90, distance ~1, the slider follows, kept on the clip, the badge says trained",
      Math.abs(d2.az - 90) <= 4 && Math.abs(d2.dist - 1) <= 0.06 && d2.kept && Math.abs(d2.kept.az - 90) <= 4 && /trained/.test(d2.badge), d2);
    // the side map: drag up = above
    const sb = await p.locator("#tlAgSide").boundingBox();
    const sx = sb.x + (260 / 2 + 20 - 50) * sb.width / 260, sy = sb.y + (170 / 2 + 3 - 50) * sb.height / 170;
    await p.mouse.move(sx, sy); await p.mouse.down(); await p.mouse.move(sx - 1, sy - 1); await p.mouse.up();
    await p.waitForTimeout(200);
    const el1 = await ev(() => +document.getElementById("tlAgEl").value);
    check("dragging on the side map up-left of the subject: elevation ~45 (above)", Math.abs(el1 - 45) <= 3, el1);
    // past 90 -> invented
    await p.fill("#tlAgAzN", "130"); await p.dispatchEvent("#tlAgAzN", "input");
    const bd = await ev(() => document.getElementById("tlAgBadge").textContent);
    check("past 90 the badge says the hidden side is invented", /invented/.test(bd), bd);

    // Move + a preset + preview
    await p.click('input[name="tlAgMode"][value="move"]');
    await p.waitForTimeout(200);
    await ev(() => { window.__ag = []; const o = window.H3TestEvent; window.H3TestEvent = function (k, v) { window.__ag.push(k); if (o) try { o(k, v); } catch (e) { /* fine */ } }; });
    await p.click('[data-pre="sweep"]');
    await p.waitForTimeout(2900);
    const d3 = await ev(() => ({ f: TlAngle.state().f, ev: window.__ag, edit: !!document.getElementById("tlAgEdit"), play: !!document.getElementById("tlAgPlay") }));
    check("↔ Sweep across: a camera move from -40 to +40, start / end / easing / ▶ Preview shown, the ghost flew (angle_preview)",
      d3.f.move === "move" && d3.f.start.az === -40 && d3.f.end.az === 40 && d3.edit && d3.play && d3.ev.includes("angle_preview"), d3);
    if (SHOT) {
      await p.click("#tlAgPlay");
      await p.waitForTimeout(1100);
      await p.locator("#tlAngleDlg").screenshot({ path: SHOT });
    }
    await p.selectOption("#tlAgEdit", "start");
    await p.click('[data-pre="craneUp"]');
    await p.waitForTimeout(200);
    const d4 = await ev(() => TlAngle.state().f);
    check("a one-pose move while editing a move sets the END (crane up: el 35), the start stays", d4.end.el === 35 && d4.start.az === -40 && d4.edit === "end", d4);

    // 🎥 Make: the add-on is asked for first; Cancel = nothing started
    await p.click("#tlAgGo");
    await p.waitForSelector("#niDlg[open]", { timeout: 8000 });
    const ni = await ev(() => ({ t: document.getElementById("niTitle").textContent, picks: document.querySelectorAll("#niPick input[type=checkbox]").length }));
    check("🎥 Make without the add-on: the Download / Cancel box for 🎥 New angle, its parts to tick", /New angle/.test(ni.t) && ni.picks >= 4, ni);
    await p.click("#niCancel");
    await p.waitForTimeout(400);
    const d5 = await ev(() => ({ msg: document.getElementById("tlAgMsg").textContent, run: !!TlScene.busy(tl.vlayers[0].clips[0], "angle"), name: tl.vlayers[0].clips[0].name }));
    check("Cancel: nothing started, the dialog says what is needed, the clip unchanged", !d5.run && /Add-ons/.test(d5.msg) && d5.name === "ag_a.mp4", d5);

    // 3.410.0: ✨ Sharper + ⧉ a cut-away - picked in the dialog, kept; 🎥 Make with a stand-in render (the add-ons "installed",
    // the job answered) puts the range on a NEW layer above the clip, the clip untouched
    await p.selectOption("#tlAgSharp", "1.5");
    await p.check('input[name="tlAgOut"][value="range"]');
    const k1 = await ev(() => { const s = tl.vlayers[0].clips[0].angleSet; return { sharp: s.sharp, out: s.out }; });
    check("3.410.0: ✨ sharper ×1.5 and ⧉ a cut-away picked - kept on the clip", k1.sharp === 1.5 && k1.out === "range", k1);
    await ev(() => {
      window.__agNeed = []; window.__agBody = null;
      window.__agEnsure = H3NeedInstall.ensure; H3NeedInstall.ensure = (w) => { window.__agNeed.push(w); return Promise.resolve(true); };
      window.__agRun = TlScene.run; TlScene.run = (c, kind, url, body) => { window.__agBody = body; return Promise.resolve({ ok: true, file: "ag_a_angle0000000001_cut.mp4", out: "range", from: body.from, to: body.from + 107 / 24, size: "1440x816", seed: 7, warp: "", notes: ["✨ sharper: pass 2 = latent upscale x1.5"] }); };
    });
    const nL0 = await ev(() => tl.vlayers.length);
    await p.click("#tlAgGo");
    await p.waitForFunction(() => window.__agBody && tl.vlayers.some((L) => (L.clips || []).some((c) => c.name === "ag_a_angle0000000001_cut.mp4")), null, { timeout: 8000 });
    const cw = await ev(() => { const L = tl.vlayers.find((x) => (x.clips || []).some((c) => /_cut\.mp4$/.test(c.name))), c = L.clips[0], o = tl.vlayers.find((x) => x.clips.some((q) => q.uid === "uag1")).clips[0];
      return { need: window.__agNeed, body: { sharp: window.__agBody.sharp, out: window.__agBody.out, from: window.__agBody.from }, n: tl.vlayers.length, start: c.start, dur: c.dur, src: c.src, orig: o.name, msg: document.getElementById("tlAgMsg").textContent }; });
    check("🎥 Make: both add-ons asked for (crossview, then vram16 for ✨), sharp + out sent; the cut-away on a NEW layer at the range's time (0 s + 0.5 - 0.5), 107 frames long; the clip as it was",
      JSON.stringify(cw.need) === '["crossview","vram16"]' && cw.body.sharp === 1.5 && cw.body.out === "range" && cw.n === nL0 + 1 && Math.abs(cw.start - 0) < 0.01 && Math.abs(cw.dur - 107 / 24) < 0.01
      && cw.src === "video" && cw.orig === "ag_a.mp4" && /cut-away on a new layer/.test(cw.msg), cw);
    await ev(() => { H3NeedInstall.ensure = window.__agEnsure; TlScene.run = window.__agRun; tl.vlayers = tl.vlayers.filter((L) => !(L.clips || []).some((c) => /_cut\.mp4$/.test(c.name))); tlSave(); });

    // ↺ Original once a new angle is on the clip
    await ev(() => { const c = tl.vlayers[0].clips[0]; c.angle = { of: "ag_a.mp4", file: "ag_a_angle0123456789.mp4", warp: "" }; c.name = c.angle.file; TlCanvas.paintProps(); TlAngle.open(c, { L: tl.vlayers[0], kind: "vl" }); });
    await p.waitForTimeout(400);
    await p.click("#tlAgOrig");
    await p.waitForTimeout(300);
    const d6 = await ev(() => ({ name: tl.vlayers[0].clips[0].name, angle: !!tl.vlayers[0].clips[0].angle }));
    check("↺ Original: the clip plays its own file again", d6.name === "ag_a.mp4" && !d6.angle, d6);
    await p.keyboard.press("Escape");
    await p.click("#tlAgX").catch(() => null);
    check("✕ closes the dialog", await ev(() => !document.getElementById("tlAngleDlg")));

    // the endpoint
    const r1 = await post("/api/crossview", { name: "ag_a.mp4", src: "video", from: 0, to: 1.5 });
    check("/api/crossview: a 1.5 s range refused (400, says 2.3 s)", r1.status === 400 && /2\.3 s/.test(r1.j.error), r1);
    const r2 = await post("/api/crossview", { name: "nothere.mp4", src: "video", from: 0, to: 4 });
    check("/api/crossview: a clip not in the project refused (404)", r2.status === 404, r2);
    const st = await (await fetch(URL_ + "api/crossview/status")).json();
    check("/api/crossview/status: the parts, the workflow there, the presets", st.items && st.items.length === 5 && st.workflow === true && st.presets.length === 8, st);
    const w = await fetch(URL_ + "api/crossview/warp/..%2Fsecret_warp.mp4");
    check("/api/crossview/warp: only our warp files", w.status === 404);
    check("no page errors", errs.length === 0, errs);
  } catch (e) {
    check("the browser run finished", false, String(e && e.stack || e).slice(0, 900));
  } finally {
    try { await ev(() => { tl.video = []; tl.vlayers = []; tl.images = []; tl.audio = []; tlSave(); renderTimeline(); }); } catch { /* closed */ }
    await b.close();
    if (before.current && before.current !== P) await post("/api/projects/load", { name: before.current }).catch(() => null);
    try { fs.rmSync(pd, { recursive: true, force: true }); } catch { /* fine */ }
    try { if (ds0) fs.writeFileSync(DSF, ds0); } catch { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
