/* bitGen Studio — 3.24.0 in a REAL browser: a Daz ANIMAL (our own made-up "Pony 3" in Animals/, TriAx weights - like Daz Horse
 * 3) dragged from the 📚 library into the Sketcher is SEEN: it is drawn, the status line gives its size, it poses (the TriAx
 * weights are used), and a character put in the scene while the view looks elsewhere turns the view to it.
 * Tim: "daz horse 3 shows in the library, it adds in the explorer but doesn't show in the viewport of sketcher" */
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync } = require("child_process");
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
  const { makeAnimal } = require("./test-dazhorse-32400.js");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dazhorseui_")), lib = makeAnimal(path.join(tmp, "Content"));
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 2000, height: 1150 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  let before = null;
  try {
    before = (await (await p.request.get(URL_ + "api/dazlib")).json());
    await p.request.post(URL_ + "api/dazlib/roots", { data: { roots: [lib] } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await ev(() => { Object.keys(localStorage).filter((k) => /^h3\.daztools\./.test(k)).forEach((k) => localStorage.removeItem(k)); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3DazTools && window.H3DazScene && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); localStorage.setItem("h3.dockmax.off", "1"); H3PushPullFrame.toggleMaxed(true); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.V, null, { timeout: 40000 });
    await p.click("#ppDazLib");
    await p.waitForSelector("#dzGrid .dzit", { timeout: 15000 });
    const Vw = await ev(() => { const r = document.getElementById("ppView").getBoundingClientRect(); return { w: r.width, h: r.height }; });
    await p.locator("#dzGrid .dzit", { hasText: "Pony 3" }).first().dragTo(p.locator("#ppView"), { targetPosition: { x: Math.round(Vw.w * 0.6), y: Math.round(Vw.h * 0.7) } });
    await p.waitForFunction(() => H3DazScene.list().length === 1 && !H3DazTools.state.busy, null, { timeout: 60000 });
    const r1 = await ev(() => { const id = H3DazScene.list()[0], r = H3DazScene.rig(id); return { seen: r.seen, msg: document.getElementById("dzMsg").textContent, meshes: r.meshes.length }; });
    check("the animal is SEEN in the Sketcher: drawn (120 triangles), 2 m long, the status line gives its size and its TriAx weights",
      r1.seen && r1.seen.ok && r1.seen.tris === 120 && Math.abs(Math.max(...r1.seen.size) - 2) < 0.05 && /📏/.test(r1.msg) && /TriAx/.test(r1.msg), r1);
    // it poses: the chest bone turned moves the front half, not the back half
    const moved = await ev(() => {
      const id = H3DazScene.list()[0], r = H3DazScene.rig(id), T = r.T, m = r.meshes[0], pa = m.geometry.attributes.position;
      const at = (i) => { const v = new T.Vector3(); m.getVertexPosition(i, v); return v.applyMatrix4(m.matrixWorld); };
      let front = -1, back = -1; for (let i = 0; i < pa.count; i++) { if (pa.getZ(i) > 0.9 && front < 0) front = i; if (pa.getZ(i) < -0.9 && back < 0) back = i; }
      const f0 = at(front), b0 = at(back);
      H3DazScene.pose(id, { chest: { x: 40 } });
      const f1 = at(front), b1 = at(back);
      return { front: f0.distanceTo(f1), back: b0.distanceTo(b1) };
    });
    check("it poses with its own TriAx weights: the chest turned moves the front half, the back half stays", moved.front > 0.1 && moved.back < 0.01, moved);
    // put again while the view looks far away -> the view turns to it
    const fr = await ev(async () => {
      const V = H3PushPull.state.V, id = H3DazScene.list()[0], c = H3DazTools.state.scene.chars.find((x) => x.id === id);
      H3DazScene.remove(id); V.frameBox({ min: [80, 80, 0], max: [81, 81, 1] });
      const r = await H3DazScene.put(c), B = r.seen, mid = [(B.min[0] + B.max[0]) / 2, (B.min[1] + B.max[1]) / 2, (B.min[2] + B.max[2]) / 2], s = V.screen(mid), rc = V.canvas.getBoundingClientRect();
      return { framed: B.framed, inView: s[0] > 0 && s[1] > 0 && s[0] < rc.width && s[1] < rc.height };
    });
    check("a character put in the scene while the view looks elsewhere: the view turns to it", fr.framed === true && fr.inView, fr);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  try { await p.request.post(URL_ + "api/dazlib/roots", { data: { roots: (before && before.roots && before.detected && before.roots.join() !== before.detected.join()) ? before.roots : [] } }); } catch (e) { /* fine */ }
  await b.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
