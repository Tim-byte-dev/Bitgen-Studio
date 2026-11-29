// bitGen Studio — scripts/test-look-ui.js (3.37.0): 🎯 AI focus and 🙂 face retouch on a clip in the running app.
//   ✨ Effects ▸ 🎯 focus -> the look made by the REAL scripts/look_fx.py (onnxruntime + OpenCV, a stand-in depth model: a real
//   ONNX file that says brighter = nearer) in a stand-in add-on install (<app>/look: the system Python + that model) ->
//   the canvas plays the look file -> ⌖ Pick the far half + ◆ Rack here -> ⚙ Compile: the movie is the look (the near half
//   sharp, the far half blurred). 🙂 face retouch with no face model -> the Download / Cancel box for that part only.
// Needs python3 with numpy, opencv, onnxruntime and onnx. A real <app>/look install is moved aside for the run and put back.
// Against the running app (H3_URL, default :8311).
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const P = "zz_look_" + process.pid;
const LOOK = path.join(ROOT, "look"), BAK = LOOK + ".bak-" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "lookui_"));
const PY = (code, ...args) => execFileSync("python3", ["-c", code, ...args], { encoding: "utf8" });
// the sharpness of a part of a frame (variance of the Laplacian) at second `at` of a video - x0..x1 as fractions of the width
const sharp = (file, at, x0, x1) => +PY("import sys,cv2\ncap=cv2.VideoCapture(sys.argv[1]);cap.set(cv2.CAP_PROP_POS_MSEC,float(sys.argv[2])*1000);ok,f=cap.read()\n"
  + "h,w=f.shape[:2];a=f[:,int(w*float(sys.argv[3])):int(w*float(sys.argv[4]))]\nprint(cv2.Laplacian(cv2.cvtColor(a,cv2.COLOR_BGR2GRAY),cv2.CV_64F).var())", file, String(at), String(x0), String(x1)).trim();

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    // the stand-in add-on: the system Python (numpy / OpenCV / onnxruntime) and a real ONNX depth model (brighter = nearer)
    if (fs.existsSync(LOOK)) fs.renameSync(LOOK, BAK);
    fs.mkdirSync(path.join(LOOK, ".venv", "bin"), { recursive: true });
    fs.symlinkSync(execSync("command -v python3", { encoding: "utf8", shell: "/bin/bash" }).trim(), path.join(LOOK, ".venv", "bin", "python"));
    fs.writeFileSync(path.join(LOOK, ".packages.ok"), "test");
    fs.mkdirSync(path.join(LOOK, "depth", "onnx"), { recursive: true });
    PY("import sys,onnx\nfrom onnx import helper,TensorProto as T\n"
      + "g=helper.make_graph([helper.make_node('ReduceMean',['pixel_values'],['m'],axes=[1],keepdims=1),helper.make_node('AveragePool',['m'],['p'],kernel_shape=[41,41],pads=[20,20,20,20],count_include_pad=0),helper.make_node('Squeeze',['p','ax'],['predicted_depth'])],'s',"
      + "[helper.make_tensor_value_info('pixel_values',T.FLOAT,[1,3,None,None])],[helper.make_tensor_value_info('predicted_depth',T.FLOAT,[1,None,None])],[helper.make_tensor('ax',T.INT64,[1],[1])])\n"
      + "m=helper.make_model(g,opset_imports=[helper.make_opsetid('',13)]);m.ir_version=8;onnx.save(m,sys.argv[1])", path.join(LOOK, "depth", "onnx", "model.onnx"));
    // a clip: a near (bright) checkerboard on the left, a far (dark) one on the right, 3 s with sound
    PY("import sys,subprocess,numpy as np\nH,W=224,448\nyy,xx=np.indices((H,W));c=(((yy//8)+(xx//8))%2).astype(np.float32)\nb=np.zeros((H,W,3),np.uint8)\n"
      + "b[:,:W//2]=(150+100*c[:,:W//2])[...,None].astype(np.uint8);b[:,W//2:]=(5+80*c[:,W//2:])[...,None].astype(np.uint8)\n"
      + "p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','10','-i','-','-f','lavfi','-i','sine=f=440:d=3','-c:v','libx264','-crf','12','-pix_fmt','yuv420p','-c:a','aac','-shortest',sys.argv[1]],stdin=subprocess.PIPE)\n"
      + "[p.stdin.write(b.tobytes()) for _ in range(30)];p.stdin.close();p.wait()", path.join(T, "halves.mp4"));
    await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
    { const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, "halves.mp4"))]), "halves.mp4"); await fetch(URL_ + "api/passets", { method: "POST", body: fd }); }
    const st0 = await api("/api/clipfx/look/status?part=depth"), sf0 = await api("/api/clipfx/look/status?part=face");
    check("the add-on's parts: depth here (the stand-in), face not", st0.installed === true && sf0.installed === false, [st0, sf0]);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlFocus && window.TlCanvas && TlCanvas.toComp && typeof tl === "object" && document.getElementById("tlExport"), null, { timeout: 40000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => {
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      tl.vlayers = []; tl.images = []; tl.audio = [];
      tl.video = [{ name: "halves.mp4", src: "video", in: 0, out: 3, dur: 3, start: 0, opacity: 1 }]; tlSave(); renderTimeline(); if (window.TlFloat) TlFloat.show(true);
      window.__c = tl.video[0]; TlCanvas.select(__c, TlCanvas.layerOf(__c)); TlCanvas.paintProps(); document.getElementById("tfxEffects").open = true;
    });
    await p.waitForFunction(() => { if (window.TlFloat) TlFloat.show(true); const d = document.getElementById("tfxEffects"); if (d) d.open = true;
      const e = document.getElementById("tlkFocus"); return e && e.getBoundingClientRect().height > 0; }, null, { timeout: 15000, polling: 300 });
    const u0 = await p.evaluate(() => ({ dis: document.getElementById("tlkAmt").disabled && document.getElementById("tlkPick").disabled, face: document.getElementById("tlkSmooth").disabled }));
    check("✨ Effects of a video clip: 🎯 focus and 🙂 face retouch, their settings off until ticked", u0.dis && u0.face, u0);
    await p.evaluate(() => { const s = document.getElementById("tlkFocus"); s.checked = true; s.dispatchEvent(new Event("change")); });
    await p.waitForFunction(() => /made/.test(document.getElementById("tlkState").textContent), null, { timeout: 90000 }).catch(() => {});
    const u1 = await p.evaluate(() => ({ v: tl.video[0].fx && tl.video[0].fx.vfx && tl.video[0].fx.vfx.focus, s: document.getElementById("tlkState").textContent, url: TlFocus.url(tl.video[0]) }));
    check("🎯 focus ticked: kept on the clip (the middle, blur 60, sharp depth 20) - the look made by look_fx.py, the line says so",
      u1.v && u1.v.x === 0.5 && u1.v.amount === 60 && u1.v.zone === 20 && /✓ made/.test(u1.s) && /\/api\/clipfx\/look\/file\//.test(u1.url || ""), u1);
    await p.evaluate(() => { TlCanvas.go(1); TlCanvas.draw(); });
    await p.waitForTimeout(800);
    const u2 = await p.evaluate(() => { const bx = TlCanvas.box(tl.video[0], "v1", 1); const v = bx && bx.src; return v && (v.currentSrc || v.src) || ""; });
    check("...the canvas plays the look file", /\/api\/clipfx\/look\/file\//.test(u2), u2);
    // ⌖ Pick the near (left) half: a click on the picture at a quarter across
    await p.evaluate(() => document.getElementById("tlkPick").click());
    const at = await p.evaluate(() => { const bx = TlCanvas.box(tl.video[0], "v1", TlCanvas.state.t), S = TlCanvas.state, r = TlCanvas.el.getBoundingClientRect();
      const cx = bx.cx - bx.w / 4, cy = bx.cy; return { x: r.left + S.view.ox + cx * S.view.z, y: r.top + S.view.oy + cy * S.view.z }; });
    const under = await p.evaluate((q) => { if (window.TlFloat) TlFloat.show(false); const e = document.elementFromPoint(q.x, q.y); return e && e.id; }, at);
    await p.mouse.click(at.x, at.y);
    await p.waitForFunction(() => tl.video[0].fx.vfx.focus.x < 0.3, null, { timeout: 5000 }).catch(() => {});
    const u3 = await p.evaluate(() => tl.video[0].fx.vfx.focus);
    check("⌖ Pick the point: a click on the picture's left quarter (even through the hint drawn over it) -> the focus point there", Math.abs(u3.x - 0.25) < 0.03 && Math.abs(u3.y - 0.5) < 0.03, { u3, under });
    // ◆ Rack: a key at 0.5 s on the near half, then at 2 s on the far half
    await p.evaluate(() => { TlCanvas.go(0.5); document.getElementById("tlkKey").click(); });
    // at 2 s: ⌖ Pick the far (right) half - with keys there the picked point goes in as a key at the position marker
    await p.evaluate(() => { TlCanvas.go(2); TlCanvas.draw(); document.getElementById("tlkPick").click(); });
    const at2 = await p.evaluate(() => { const bx = TlCanvas.box(tl.video[0], "v1", TlCanvas.state.t), S = TlCanvas.state, r = TlCanvas.el.getBoundingClientRect();
      const cx = bx.cx + bx.w / 4, cy = bx.cy; return { x: r.left + S.view.ox + cx * S.view.z, y: r.top + S.view.oy + cy * S.view.z }; });
    await p.evaluate(() => { if (window.TlFloat) TlFloat.show(false); });
    await p.mouse.click(at2.x, at2.y);
    await p.waitForTimeout(400);
    const u4 = await p.evaluate(() => ({ keys: tl.video[0].fx.vfx.focus.keys, line: document.getElementById("tlkKeys").textContent }));
    check("◆ Rack here at 0.5 s, then ⌖ Pick the far half at 2 s (with keys, a pick is a key): two keys, listed", u4.keys.length === 2 && u4.keys[0].t === 0.5 && u4.keys[0].x === 0.25 && u4.keys[1].t === 2 && u4.keys[1].x === 0.75 && /2 keys: 0\.5s → 2\.0s/.test(u4.line), u4);
    await p.waitForFunction(() => /made/.test(document.getElementById("tlkState").textContent) && TlFocus.url(tl.video[0]), null, { timeout: 90000 }).catch(() => {});
    // ⚙ Compile: the movie is the look - near sharp / far blurred at 0.3 s, the other way round at 2.6 s
    const answered = p.waitForResponse((r) => /\/api\/export$/.test(r.url()) && r.status() === 200, { timeout: 30000 }).catch(() => null);
    await p.evaluate(() => document.getElementById("tlExport").click());
    const ar = await answered, job = ar ? await ar.json().catch(() => null) : null;
    let g = {};
    for (let i = 0; i < 240 && job && job.id; i++) { g = await api("/api/jobs/" + job.id); if (g.status === "done" || g.status === "failed") break; await new Promise((r) => setTimeout(r, 1000)); }
    const file = g.output ? path.join(ROOT, "projects", P, g.output) : "";
    check("⚙ Compile: done", g.status === "done" && fs.existsSync(file), { st: g.status, out: g.output });
    if (g.status === "done") {
      const src = path.join(ROOT, "projects", P, "video", "halves.mp4");
      const n0 = sharp(file, 0.3, 0.1, 0.4) / sharp(src, 0.3, 0.1, 0.4), f0 = sharp(file, 0.3, 0.6, 0.9) / sharp(src, 0.3, 0.6, 0.9);
      const n1 = sharp(file, 2.6, 0.1, 0.4) / sharp(src, 2.6, 0.1, 0.4), f1 = sharp(file, 2.6, 0.6, 0.9) / sharp(src, 2.6, 0.6, 0.9);
      check("the movie: at 0.3 s the near half sharp and the far half blurred; at 2.6 s (racked) the far half sharp and the near half blurred",
        n0 > 0.5 && f0 < 0.3 && f1 > 0.5 && n1 < 0.3, { n0, f0, n1, f1 });
    }
    // 🙂 face retouch: its part (YuNet) is not here -> the Download / Cancel box for THAT part; Cancel = as shot, said
    await p.evaluate(() => { const s = document.getElementById("tlkFace"); s.checked = true; s.dispatchEvent(new Event("change")); });
    await p.waitForSelector("#niDlg[open]", { timeout: 15000 });
    const nb = await p.evaluate(() => ({ which: document.getElementById("niDlg").dataset.which, t: document.getElementById("niTitle").textContent }));
    await p.evaluate(() => { [...document.querySelectorAll("#niDlg button")].find((x) => /Cancel/.test(x.textContent)).click(); });
    await p.waitForFunction(() => /not installed/.test(document.getElementById("tlkState").textContent), null, { timeout: 8000 }).catch(() => {});
    const nf = await p.evaluate(() => ({ s: document.getElementById("tlkState").textContent, r: tl.video[0].fx.vfx.retouch }));
    check("🙂 face retouch without its model: the Download / Cancel box for 🙂 Face retouch - YuNet only; Cancel = the clip plays as shot, said",
      nb.which === "look_face" && /Face retouch - YuNet/.test(nb.t) && /not installed/.test(nf.s) && nf.r && nf.r.smooth === 50, [nb, nf]);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test threw: " + (e && e.stack || e)); }
  finally {
    await b.close();
    await api("/api/projects/load", { name: "default" }).catch(() => {});
    try { fs.rmSync(path.join(ROOT, "projects", P), { recursive: true, force: true }); } catch { /* left */ }
    try { fs.rmSync(LOOK, { recursive: true, force: true }); if (fs.existsSync(BAK)) fs.renameSync(BAK, LOOK); } catch (e) { console.log("⚠ put <app>/look back by hand: " + e.message); }
    fs.rmSync(T, { recursive: true, force: true });
    console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  }
})();
