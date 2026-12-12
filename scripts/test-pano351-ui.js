#!/usr/bin/env node
/* bitGen Studio 3.351.0 in a REAL browser: the 🌐 360 panorama's 📷 Stitch photos (photos of a known scene, given out of order, lined up and
 * put round the sphere), ↔ Fix the seam on a 2:1 picture open in the editor (the model answered by a stand-in: only the strip over the join
 * changes, the jump across it shrinks), and 🥽 VR / 360 for a VIDEO in the preview dialog (its own <video> on the sphere, ⏯, the time bar).
 * Tim: "flux klein 4b works for panorama, fix seam work, can we add more pictures to panorama to stitch together a real scene, add a vr
 * mode in video preview dialog (i can't test if ltx2.3 3d from text works)" */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync, spawnSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const core = require("../lib/core"), ODIR = core.pDir("output"), vname = "ui351_vr_" + Date.now() + ".mp4", vsrc = path.join(ODIR, vname);
  const mk = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=512x256:rate=24:duration=3", "-c:v", "libx264", "-pix_fmt", "yuv420p", vsrc]);
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const posts = [];
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.route("**/api/pano360", async (r) => {
      if (r.request().method() !== "POST") return r.continue();
      const s = (r.request().postDataBuffer() || Buffer.alloc(0)).toString("latin1"), m = s.match(/name="seam"\r\n\r\n([^\r]*)/);
      posts.push({ seam: m ? m[1] : null });
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ jobs: [{ id: "ui351job" + posts.length, seed: 3 }], prompt: "x", width: 1024, height: 512 }) });
    });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.pano && window.PCPano && window.H3LbPano, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { const E = window.imageEditorInstance.E, c = E.newCanvas(400, 300), g = c.getContext("2d"); g.fillStyle = "#808080"; g.fillRect(0, 0, 400, 300); E.openImage(c, "ui351 start.png"); });
    await p.waitForTimeout(400);
    await ev(() => window.imageEditorInstance.E.ui.run("image.pano360"));
    await p.waitForFunction(() => document.getElementById("pnDlg") && document.getElementById("pnDlg").open && document.getElementById("pnStitch"), null, { timeout: 10000 });
    await p.waitForTimeout(400);
    const ui = await ev(() => ({ stitch: !!document.getElementById("pnStitch"), lens: document.getElementById("pnLens").value, multi: document.getElementById("pnStitchFile").multiple }));
    check("the box has 📷 Stitch photos… (several files at once) and the Photo width (66° to start)", ui.stitch && ui.multi && ui.lens === "66", ui);

    // 📷 six photos of a known scene (70° wide, 50° apart), given OUT OF ORDER - put in file-name order, lined up, round the sphere
    const st = await ev(async () => {
      const P = window.PCPano, EW = 1024, EH = 512, eq = P.img(EW, EH); let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      for (let y = 0; y < EH; y++) for (let x = 0; x < EW; x++) { const v = 90 + 60 * Math.sin(x / 23) * Math.cos(y / 17); eq.data.set([v, v * 0.8, 255 - v, 255], (y * EW + x) * 4); }
      for (let k = 0; k < 260; k++) { const cx = Math.floor(rnd() * EW), cy = 60 + Math.floor(rnd() * (EH - 120)), r = 4 + Math.floor(rnd() * 14), c = [rnd() * 255, rnd() * 255, rnd() * 255, 255]; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) eq.data.set(c, (((cy + y + EH) % EH) * EW + ((cx + x + EW) % EW)) * 4); }
      const yaws = [-125, -75, -25, 25, 75, 125], files = [];
      for (let i = 0; i < yaws.length; i++) {
        const v = P.view({ w: 480, h: 360, data: new Uint8ClampedArray(480 * 360 * 4) }, eq, yaws[i], 0, 70), c = document.createElement("canvas"); c.width = 480; c.height = 360;
        c.getContext("2d").putImageData(new ImageData(v.data, 480, 360), 0, 0);
        const blob = await new Promise((ok) => c.toBlob(ok, "image/png")); files.push(new File([blob], "IMG_" + (i + 1) + ".png", { type: "image/png" }));
      }
      document.getElementById("pnLens").value = "70";
      const E = window.imageEditorInstance.E, r = await E.pano.stitchFiles([files[3], files[0], files[5], files[1], files[4], files[2]]);
      const pics = E.pano.state.pics;
      return { names: pics.map((q) => q.name), yaws: pics.map((q) => q.yaw), blend: pics.every((q) => q.blend), fov: pics.map((q) => q.fov), weak: r && r.weak, closed: r && r.plan.closed, total: r && r.plan.total, msg: document.getElementById("pnMsg").textContent, list: document.querySelectorAll("#pnDlg .pp-list > *").length };
    });
    const steps = st.yaws.slice(1).map((y, i) => y - st.yaws[i]);
    check("📷 the photos put in file-name order (given shuffled), all cross-faded (blend), the photo width 70° used", st.names.join() === "IMG_1,IMG_2,IMG_3,IMG_4,IMG_5,IMG_6" && st.blend && st.fov.every((f) => f === 70), st);
    check("…lined up where they overlap: each turned 46 - 54° from the one before (they were 50° apart), centred ahead, none left unmatched, about 320° covered",
      steps.every((d) => d > 46 && d < 54) && Math.abs(st.yaws[2] + st.yaws[3]) < 6 && st.weak && !st.weak.length && st.total > 300 && st.total < 345 && /6 photos stitched/.test(st.msg), { steps, st });
    const bl = await ev(() => { const E = window.imageEditorInstance.E, o = E.pano.build(1024, 512), at = (x, y) => Array.from(o.data.subarray((y * 1024 + x) * 4, (y * 1024 + x) * 4 + 3)); return { front: at(512, 256), back: at(2, 256), seen: at(400, 200) }; });
    check("…built round the sphere: ahead is photo, the gap behind (not covered) is green for the model to fill", bl.back.join() === "0,255,0" && bl.front.join() !== "0,255,0" && bl.seen.join() !== "0,255,0", bl);
    await ev(() => window.imageEditorInstance.E.pano.close());

    // ↔ fix the seam on a 2:1 picture open in the editor (no panorama made in the box)
    await ev(() => { const E = window.imageEditorInstance.E, c = E.newCanvas(1024, 512), g = c.getContext("2d"); const gr = g.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, "#202020"); gr.addColorStop(1, "#e0e0e0"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512); E.openImage(c, "ui351 seam.png"); });
    await p.waitForTimeout(400);
    await ev(() => window.imageEditorInstance.E.ui.run("image.pano360"));
    await p.waitForFunction(() => document.getElementById("pnDlg").open, null, { timeout: 10000 }); await p.waitForTimeout(400);
    const on = await ev(() => !document.getElementById("pnSeam").disabled);
    check("↔ Fix the seam is on for a 2:1 picture open in the editor (nothing made in the box yet)", on);
    await ev(() => {
      const E = window.imageEditorInstance.E;
      window.H3ModelsFound = Object.assign(window.H3ModelsFound || {}, { ensure: async () => true });
      // the model's stand-in answer: the turned picture re-imagined everywhere a little (+40), and a smooth fill over the join (the middle)
      E.api.awaitResult = async () => { const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"); const gr = g.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.45, "#ffffff"); gr.addColorStop(0.5, "#a0a0a0"); gr.addColorStop(0.55, "#606060"); gr.addColorStop(1, "#606060"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512); return c.toDataURL("image/png"); };
    });
    await p.click("#pnSeam");
    await p.waitForFunction(() => /only the strip over it changed|↔ /.test(document.getElementById("pnMsg").textContent) && !window.imageEditorInstance.E.pano.state.busy && /seam/.test(window.imageEditorInstance.E.S.name || ""), null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(400);
    const sm = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, f = E.flatten().getContext("2d"), at = (x) => f.getImageData(x, 256, 1, 1).data[0]; return { name: S.name, w: S.w, h: S.h, mid: at(512), q1: at(300), q3: at(720), l: at(0), r: at(1023), msg: document.getElementById("pnMsg").textContent, jump: window.PCPano.seamJump({ w: S.w, h: S.h, data: f.getImageData(0, 0, S.w, S.h).data }) }; });
    check("↔ sent to the model with seam=1, opened as \"ui351 seam (seam)\" (2:1)", posts.length === 1 && posts[0].seam === "1" && sm.name === "ui351 seam (seam).png" && sm.w === 1024 && sm.h === 512, { posts, sm });
    check("…the picture away from the join is its own (the model's re-imagined +40 thrown away), the jump across the join shrunk (it was ~190), said",
      Math.abs(sm.mid - 128) < 6 && Math.abs(sm.q1 - 88) < 8 && Math.abs(sm.q3 - 167) < 8 && sm.jump < 60 && /the jump across the join 19\d\.\d → \d+\.\d/.test(sm.msg), sm);
    await ev(() => window.imageEditorInstance.E.pano.close());

    // 🥽 VR / 360 for a video in the preview
    if (mk.status !== 0) { fail++; console.log("FAIL: ffmpeg could not make the test clip"); }
    else {
      await ev((n) => lbOpen([{ kind: "video", url: "/outputs/" + encodeURIComponent(n), name: n }], 0), vname);
      await p.waitForFunction(() => { const v = document.getElementById("lb_wrap").querySelector("video"); return v && v.readyState >= 2; }, null, { timeout: 15000 });
      await p.waitForTimeout(300);
      const btn = await ev(() => { const b = document.getElementById("lb_pano"); return { shown: getComputedStyle(b).display !== "none", text: b.textContent }; });
      check("🥽 VR / 360 is on the preview's bar for a video", btn.shown && btn.text === "🥽 VR / 360", btn);
      await p.click("#lb_pano");
      await p.waitForFunction(() => H3LbPano.state().on && H3LbPano.state().video, null, { timeout: 20000 }); await p.waitForTimeout(800);
      const vs = await ev(() => ({ s: H3LbPano.state(), vid: getComputedStyle(document.getElementById("lb_panovid")).display, depth: getComputedStyle(document.getElementById("lb_panodepth")).display, t: document.getElementById("lb_panotimev").textContent }));
      check("…on: the video round you (2:1 = mono 360°), playing, ⏯ + the time bar shown, ⛰ Depth hidden", vs.s.layout === "mono" && vs.s.size.join() === "512,256" && vs.s.playing && vs.vid !== "none" && vs.depth === "none" && /\d:\d\d \/ 0:03/.test(vs.t), vs);
      const px = await ev(async () => { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const c = H3LbPano.canvas(), t = document.createElement("canvas"); t.width = 64; t.height = 32; const g = t.getContext("2d"); g.drawImage(c, 0, 0, 64, 32); const d = g.getImageData(0, 0, 64, 32).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (64 * 32); });
      check("…the moving picture is drawn on the sphere (not black)", px > 60, px);
      await p.click("#lb_panoplay"); await p.waitForTimeout(200);
      const paused = await ev(() => H3LbPano.state().playing);
      await p.keyboard.press(" "); await p.waitForTimeout(200);
      const again = await ev(() => H3LbPano.state().playing);
      check("…⏯ pauses it, Space plays it again", paused === false && again === true, { paused, again });
      await p.click("#lb_pano"); await p.waitForTimeout(200);
      check("…off again: the plain video", await ev(() => !H3LbPano.state().on));
      await ev(() => { if (typeof lbClose === "function") lbClose(); });
    }
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e && e.stack || e)); }
  await b.close();
  try { fs.unlinkSync(vsrc); } catch { /* fine */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
