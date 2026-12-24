#!/usr/bin/env node
/* bitGen Studio 3.542.0 in a REAL browser - 📏 CALIBRATE a reference picture in the Sketcher (Tim, 24 Dec: "can you check if the reference images
 * calibrate in sketcher?"), as a person does it: the button, two clicks, the distance typed on the keyboard, Enter - then a line drawn between the same two
 * marks of the picture is as long as was typed. Against the running app (H3_URL); SHOTS=folder keeps pictures. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const BASE = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, ""), SHOTS = process.env.SHOTS || "";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here\n\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a), W = (n) => p.waitForTimeout(n), shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + ".png") }); } };
  try {
    await p.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPCanvas && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 }); await W(800);
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const q = document.getElementById("promptdock"); if (q && !q.classList.contains("dockgone")) toggleDockGone("promptdock", "tP"); localStorage.setItem("h3.dockmax.off", "1"); localStorage.removeItem("h3.pp.calunit"); d.scrollIntoView({ block: "start" }); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 }); await ev(() => document.getElementById("ppMaxBtn").click()); await W(2500);
    /* a mark of the picture (its own share of the width / height) -> the world, the screen */
    const mark = (s, t) => ev(([s, t]) => { const c = H3PushPull.state.M.canvases.find((q) => q.id === PPCanvas.state.cur), q = PPCanvas.quad(c).P, V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect();
      const w = [0, 1, 2].map((k) => q[0][k] + (q[1][k] - q[0][k]) * s + (q[3][k] - q[0][k]) * t), z = V.screen(w); return { w, x: r.left + z[0], y: r.top + z[1] }; }, [s, t]);
    const st = () => ev(() => { const S = H3PushPull.state, c = (S.M.canvases || []).find((q) => q.id === PPCanvas.state.cur); return { w: c && c.w, h: c && c.h, undo: S.undo.length, focus: (document.activeElement.dataset || {}).k || document.activeElement.id, n: PPCanvas.state.cal ? PPCanvas.state.cal.p.length : -1, msg: document.getElementById("ppMsg").textContent, marks: S.V.scene.getObjectByName("pp-cal") ? S.V.scene.getObjectByName("pp-cal").children.map((o) => o.type + (o.geometry.attributes.position.count)).join() : "" }; });
    const click = async (m) => { await p.mouse.move(m.x - 15, m.y - 4); await p.mouse.move(m.x, m.y, { steps: 3 }); await p.mouse.down(); await W(40); await p.mouse.up(); await W(200); };
    const dist = async () => { const a = await mark(...A), c = await mark(...B); return Math.hypot(...a.w.map((v, k) => v - c.w[k])); };
    const fresh = async (kind, view, extra) => { await ev(() => H3PushPull.newModel()); await W(500); await ev(() => { if (!PPCanvas.isOpen()) document.getElementById("ppCanvasBtn").click(); }); await ev((k) => PPCanvas.add("/static/icon.png", k), kind); await W(400);
      if (extra) await ev((x) => PPCanvas.set(PPCanvas.state.cur, x, "t"), extra); await ev((v) => H3PushPull.state.V.view(v), view); await W(700); };
    const A = [0.4, 0.3], B = [0.7, 0.7];
    let s;
    for (const [kind, view, extra, typed, want] of [["front", "front", null, "50cm", 0.5], ["top", "top", { rot: 30 }, "1,5 m", 1.5], ["right", "iso", { off: 0.4, flipH: true }, "5'6\"", 1.6764]]) {
      await fresh(kind, view, extra); await p.click('#ppCanvasBox button[data-act="cal"]'); await click(await mark(...A)); await p.mouse.move((await mark(...B)).x - 60, (await mark(...B)).y); await W(200); const one = await st();
      if (kind === "front") await shot("cal-1");
      await click(await mark(...B)); const two = await st(); await p.keyboard.type(typed, { delay: 30 }); if (kind === "front") await shot("cal-2"); await p.keyboard.press("Enter"); await W(500); s = await st(); const d = await dist();
      check(`${kind} plane, ${view} view${extra ? ", " + JSON.stringify(extra) : ""}: two clicks, ${typed} typed, Enter = the two marks are ${want} m apart, one ↶ step`, Math.abs(d - want) < want * 0.01 && s.undo === two.undo + 1 && s.n === -1 && Math.abs(s.w / s.h - 1) < 1e-6, { d, s, two });
      if (kind === "front") check("the first point and a line to the pointer show, then both points; the typing goes to the box beside the picture", one.marks === "Line2,Points1,Points1" && two.marks === "Line2,Points2,Points2" && two.focus === "calreal" && s.marks === "", { one, two, s });
    }
    /* a plain number: the unit beside it, what it makes of the picture, the small picture in view */
    await fresh("front", "front"); await p.click('#ppCanvasBox button[data-act="cal"]'); await click(await mark(...A)); await click(await mark(...B));
    await p.keyboard.type("30"); const big = await ev(() => document.querySelector('#ppCanvasBox [data-k="calform"]').textContent); await p.selectOption('#ppCanvasBox select[data-k="calunit"]', "mm"); await W(150); const small = await ev(() => document.querySelector('#ppCanvasBox [data-k="calform"]').textContent);
    await p.keyboard.press("Enter"); await W(700); s = await st(); const q0 = await mark(0, 0), q1 = await mark(1, 1);
    check("30 in mm: it says how wide the picture will be before Enter (in metres: 60 m)", /becomes 60 m wide/.test(big) && /becomes 6 cm wide/.test(small) && Math.abs((await dist()) - 0.03) < 0.0003, { big, small, d: await dist() });
    const at = await ev(() => { const c = H3PushPull.state.M.canvases[0]; return { cx: c.cx, low: c.cy - c.h / 2, depth: document.querySelector('#ppCanvasBox input[data-k="depth"]').value }; });
    check("not moved since it was placed: it still stands on the ground at the origin (it hung 1.5 m up), and the model's Depth follows its size (it stayed 1 m)", at.cx === 0 && Math.abs(at.low) < 1e-6 && at.depth === "1.2 cm", at);
    check("the picture, a speck now, is brought into view", q1.x - q0.x > 250 && q0.x > 300 && q1.y > 60 && q0.y < 960, { q0, q1 }); await shot("cal-3");
    await ev(() => H3PushPull.state.V.view("iso")); await ev(() => document.getElementById("ppExt").click()); await W(400); const z0 = await mark(0, 0), z1 = await mark(1, 1);
    check("⤢ Zoom extents reaches a picture with nothing else in the model", Math.hypot(z1.x - z0.x, z1.y - z0.y) > 250, { z0, z1 });
    await fresh("front", "front", { cx: 0.3 }); await p.click('#ppCanvasBox button[data-act="cal"]'); const f0 = (await mark(...A)).w; await click(await mark(...A)); await click(await mark(...B)); await p.keyboard.type("1 ft"); await p.keyboard.press("Enter"); await W(500);
    const f1 = (await mark(...A)).w; check("a picture that was moved into place: the first point stays where it is", Math.hypot(...f0.map((v, k) => v - f1[k])) < 0.02 && Math.abs((await dist()) - 0.3048) < 0.004, { f0, f1 });
    /* what must not go wrong quietly */
    await fresh("front", "front"); await p.click('#ppCanvasBox button[data-act="cal"]'); const out = await mark(1.2, 0.5); await click(out); s = await st(); check("a click beside the picture is not taken, and it is said", s.n === 0 && /on the picture itself/.test(s.msg), s);
    await click(await mark(...A)); await click(await mark(...A)); s = await st(); check("nor the same spot twice", s.n === 1 && /another spot/.test(s.msg), s);
    await click(await mark(...B)); await click(await mark(0.5, 0.5)); s = await st(); check("a third click changes nothing, the box says what to do", s.n === 2 && s.focus === "calreal", s);
    await p.keyboard.type("abc"); await p.keyboard.press("Enter"); await W(200); let t = await st(); check("words that are no length: nothing changes", t.n === 2 && t.w === s.w && /type a length/.test(t.msg), t);
    await p.click('#ppCanvasBox button[data-act="calagain"]'); await W(200); t = await st(); check("↶ Points again", t.n === 0 && t.marks === "", t);
    await p.keyboard.press("Escape"); await W(200); t = await st(); check("Esc: cancelled, the box is back", t.n === -1 && t.w === s.w && await ev(() => !!document.querySelector('#ppCanvasBox input[data-k="w"]')), t);
    await p.click('#ppCanvasBox button[data-act="cal"]'); await click(await mark(...A)); await click(await mark(...B)); await p.fill("#ppVcb", "2"); await p.press("#ppVcb", "Enter"); await W(400);
    check("the Measurements box works as before (a plain number = metres)", Math.abs((await dist()) - 2) < 0.02, await dist());
    const u = await st(); await ev(() => document.getElementById("ppUndo").click()); await W(400); t = await st(); check("↶ puts its size back", Math.abs(t.w - 5.12) < 1e-6 && t.undo === u.undo - 1, t);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  finally { check("no page errors", errs.length === 0, errs); try { await ev(() => { localStorage.removeItem("h3.pp.calunit"); if (H3PushPull.state.max) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
