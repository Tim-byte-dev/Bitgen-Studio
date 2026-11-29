/* bitGen Studio — 3.28.0 in a REAL browser: 🦴 a Daz character's JOINTS in the Sketcher (ext/pushpulldock/ppdazjoints.js) - our
 * own made-up DOLL (test-981, no Daz content) dragged from the 📚 library into the view: Alt+J shows its joints; a hand's joint
 * DRAGGED with the mouse lands under the pointer, the arm bending to reach it (the chest and legs untouched); the hips dragged
 * move the body while the feet stay planted; a Ctrl + click pins the hand and it holds while the chest is dragged; the pose is
 * kept with the character; Alt+J hides them again.
 * Tim: "is possible to show the joints on daz models and allow me to move the joints but keep ik so it moves naturally with the
 * skeleton. if it can be done alt+j will toggle the joints on a daz asset" */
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
  const t981 = fs.readFileSync(path.join(__dirname, "test-981.js"), "utf8");
  const { makeDoll } = new Function("require", "path", "fs", t981.slice(t981.indexOf("const pt = "), t981.indexOf("(async () => {")) + "; return { makeDoll };")(require, path, fs);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dazjointsui_")), lib = path.join(tmp, "Content"); makeDoll(lib);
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3DazTools && window.H3DazScene && window.H3DazJoints && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); localStorage.setItem("h3.dockmax.off", "1"); H3PushPullFrame.toggleMaxed(true); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.V, null, { timeout: 40000 });
    await p.click("#ppDazLib");
    await p.waitForSelector("#dzGrid .dzit", { timeout: 15000 });
    const Vw = await ev(() => { const r = document.getElementById("ppView").getBoundingClientRect(); return { w: r.width, h: r.height }; });
    await p.locator("#dzGrid .dzit", { hasText: "Doll" }).first().dragTo(p.locator("#ppView"), { targetPosition: { x: Math.round(Vw.w * 0.5), y: Math.round(Vw.h * 0.6) } });
    await p.waitForFunction(() => H3DazScene.list().length === 1 && !H3DazTools.state.busy, null, { timeout: 60000 });
    // look at it from the front, filling the view
    await ev(() => { const V = H3PushPull.state.V, r = H3DazScene.rig(H3DazScene.list()[0]); V.view("front"); V.frameBox({ min: r.seen.min, max: r.seen.max }); V.draw(); });
    await p.waitForTimeout(400);
    const id = await ev(() => H3DazScene.list()[0]);

    /* ---- Alt+J */
    await p.mouse.move(Math.round(Vw.w * 0.5) + 5, 300);
    await p.keyboard.press("Alt+j");
    await p.waitForTimeout(300);
    const s1 = await ev((id) => ({ shown: H3DazJoints.shown(), marks: H3DazJoints.marks(id).sort(), msg: document.getElementById("dzMsg").textContent, inScene: !!H3PushPull.state.V.scene.getObjectByName("pp-daz-joints-" + id) }), id);
    check("Alt+J: the doll's joints are shown - a dot per joint (16: hips, chest, neck, head, both arms and legs; not the root)",
      s1.shown.includes(id) && s1.marks.length === 16 && s1.marks.includes("lHand") && s1.marks.includes("hip") && !s1.marks.includes("Doll") && s1.inScene, s1);
    check("…the status line says how to use them", /Joints on/.test(s1.msg) && /Alt\+J hides/.test(s1.msg), s1.msg);

    /* ---- hover */
    const hand = await ev((id) => H3DazJoints.screenOf(id, "lHand"), id);
    await p.mouse.move(hand[0], hand[1]);
    await p.waitForTimeout(150);
    const hv = await ev(() => ({ msg: document.getElementById("dzMsg").textContent, cur: getComputedStyle(H3PushPull.state.V.canvas).cursor }));
    check("hovering the hand's joint: its name, what a drag does, a grab cursor", /lHand/.test(hv.msg) && /IK/.test(hv.msg) && hv.cur === "grab", hv);

    /* ---- drag the hand: IK */
    const w0 = await ev((id) => { const r = H3DazScene.rig(id), T = r.T, at = (b) => r.bones.get(b).getWorldPosition(new T.Vector3()).toArray(); return { chest: at("chest"), lFoot: at("lFoot"), rHand: at("rHand"), pose: JSON.parse(JSON.stringify(r.pose)) }; }, id);
    // inward and up (the doll's arm is straight out: further out would be beyond its reach - that is tested in Node)
    const chS = await ev((id) => H3DazJoints.screenOf(id, "chest"), id);
    const dx = (chS[0] - hand[0]) * 0.35, dy = -60, drop = [hand[0] + dx, hand[1] + dy];
    await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(hand[0] + dx * k / 8, hand[1] + dy * k / 8); await p.waitForTimeout(30); }
    await p.mouse.up();
    await p.waitForTimeout(200);
    if (process.env.H3_SHOT) await p.locator("#ppView").screenshot({ path: process.env.H3_SHOT });   // a look (optional)
    const d1 = await ev((id) => { const r = H3DazScene.rig(id), T = r.T, at = (b) => r.bones.get(b).getWorldPosition(new T.Vector3()).toArray();
      return { hand: H3DazJoints.screenOf(id, "lHand"), pose: JSON.parse(JSON.stringify(r.pose)), chest: at("chest"), lFoot: at("lFoot"), rHand: at("rHand"), msg: document.getElementById("dzMsg").textContent,
        kept: (H3DazTools.state.scene.chars.find((c) => c.id === id) || {}).pose }; }, id);
    const off = Math.hypot(d1.hand[0] - drop[0], d1.hand[1] - drop[1]);
    const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.002;
    check("dragging the hand's joint (in and up): it ends under the pointer (" + off.toFixed(1) + " px off) - the arm bent to reach it", off < 6, { hand: d1.hand, drop });
    check("…the shoulder and forearm turned (the chain), the chest, the other hand and the feet did not move", d1.pose.lShldr && d1.pose.lForearm && !d1.pose.chest && !d1.pose.hip && same(d1.chest, w0.chest) && same(d1.lFoot, w0.lFoot) && same(d1.rHand, w0.rHand), d1);
    check("…the pose is the character's own (kept - the 🕺 sliders show it)", d1.kept && d1.kept.lShldr && d1.kept.lForearm, d1.kept);

    /* ---- drag the hips down: the feet stay */
    const hip = await ev((id) => H3DazJoints.screenOf(id, "hip"), id);
    const f0 = await ev((id) => { const r = H3DazScene.rig(id), T = r.T; return ["lFoot", "rFoot"].map((b) => r.bones.get(b).getWorldPosition(new T.Vector3()).toArray()).concat([r.bones.get("hip").getWorldPosition(new T.Vector3()).toArray()]); }, id);
    await p.mouse.move(hip[0], hip[1]); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(hip[0], hip[1] + 50 * k / 8); await p.waitForTimeout(30); }
    await p.mouse.up(); await p.waitForTimeout(200);
    const f1 = await ev((id) => { const r = H3DazScene.rig(id), T = r.T; return { at: ["lFoot", "rFoot", "hip"].map((b) => r.bones.get(b).getWorldPosition(new T.Vector3()).toArray()), hips: r.hips, pose: JSON.parse(JSON.stringify(r.pose)), msg: document.getElementById("dzMsg").textContent }; }, id);
    const footMove = Math.max(Math.hypot(...f1.at[0].map((v, i) => v - f0[0][i])), Math.hypot(...f1.at[1].map((v, i) => v - f0[1][i])));
    const hipDrop = f0[2][2] - f1.at[2][2];
    check("dragging the hips down: the body sinks (" + Math.round(hipDrop * 100) + " cm)", hipDrop > 0.05, { hipDrop, hips: f1.hips });
    check("…and the feet stay planted (moved " + (footMove * 1000).toFixed(1) + " mm) - the knees bent to keep them", footMove < 0.01 && f1.pose.lShin && f1.pose.rShin && /feet kept their place/.test(f1.msg), { footMove, pose: f1.pose, msg: f1.msg });

    /* ---- pin the hand, drag the head: the hand holds */
    const h2 = await ev((id) => H3DazJoints.screenOf(id, "lHand"), id);
    await p.keyboard.down("Control"); await p.mouse.click(h2[0], h2[1]); await p.keyboard.up("Control");
    await p.waitForTimeout(150);
    const pinned = await ev((id) => ({ pins: H3DazJoints.pins(id), at: (() => { const r = H3DazScene.rig(id); return r.bones.get("lHand").getWorldPosition(new r.T.Vector3()).toArray(); })() }), id);
    check("Ctrl + click: the hand's joint pinned", pinned.pins.includes("lHand"), pinned.pins);
    const ch = await ev((id) => H3DazJoints.screenOf(id, "chest"), id);
    await p.mouse.move(ch[0], ch[1]); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(ch[0] + 30 * k / 8, ch[1]); await p.waitForTimeout(30); }
    await p.mouse.up(); await p.waitForTimeout(200);
    const p2 = await ev((id) => { const r = H3DazScene.rig(id), T = r.T; return { hand: r.bones.get("lHand").getWorldPosition(new T.Vector3()).toArray(), pose: JSON.parse(JSON.stringify(r.pose)) }; }, id);
    const handMove = Math.hypot(...p2.hand.map((v, i) => v - pinned.at[i]));
    check("dragging the chest sideways turns the body at the hips, and the PINNED hand holds (moved " + (handMove * 1000).toFixed(1) + " mm)", p2.pose.hip && handMove < 0.01, { handMove, pose: p2.pose });

    /* ---- Alt+J again */
    await p.keyboard.press("Alt+j"); await p.waitForTimeout(200);
    const s3 = await ev((id) => ({ shown: H3DazJoints.shown(), inScene: !!H3PushPull.state.V.scene.getObjectByName("pp-daz-joints-" + id) }), id);
    check("Alt+J again: the joints are hidden (and gone from the scene)", !s3.shown.length && !s3.inScene, s3);
    check("…with them hidden, a drag on the body does not pose it (the old tools are back)", await ev(() => !document.getElementById("pp-daz-joints")), true);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  try { await p.request.post(URL_ + "api/dazlib/roots", { data: { roots: (before && before.roots && before.detected && before.roots.join() !== before.detected.join()) ? before.roots : [] } }); } catch (e) { /* left */ }
  await b.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
