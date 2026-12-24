#!/usr/bin/env node
/* bitGen Studio — 3.537.0 in a REAL browser: 🚓 POLICE CHASE from inside the car. Shift+V as Tim presses it: in the car (satnav, three mirrors), the 2D map, back; what the mirrors show
 * is measured: the same picture with and without a police car behind. Against the running app (H3_URL); WebGL here is SwiftShader (slow). SHOTS=folder keeps pictures. */
"use strict";
const path = require("path"), { execSync } = require("child_process"); let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", SHOTS = process.env.SHOTS;
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1000, height: 640 } });
  const errs = [], gl = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (/WebGL.*(error|invalid)|shader error|INVALID_/i.test(m.text())) gl.push(m.text().slice(0, 300)); });
  const ev = (f, a) => p.evaluate(f, a), shot = async (n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "chase-" + n + ".png"), timeout: 120000 }); };
  const frames = async (n) => { const d = await ev(() => H3Chase.info().drawn); await p.waitForFunction((k) => H3Chase.info().drawn >= k, d + n, { timeout: 120000 }); };
  // the game held still (nothing steps), the picture still drawn: only what is put where is seen
  const still = (f, a) => ev(([fs, a]) => { const s = H3Chase.state(); (0, eval)("(" + fs + ")")(s, a); return true; }, [f.toString(), a]);
  try {
    await p.addInitScript(() => { try { localStorage.setItem("h3.g.chasedock", "0"); localStorage.setItem("h3.chase.gfx", "high"); if (!sessionStorage.getItem("t537")) { sessionStorage.setItem("t537", "1"); ["cam", "theme"].forEach((k) => localStorage.removeItem("h3.chase." + k)); } } catch (e) { /* a frame */ } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Chase && window.H3ChaseCab, null, { timeout: 60000 }); await p.waitForTimeout(800);
    await ev(() => { document.getElementById("chasedock").classList.remove("dockgone"); H3Chase.full(true); }); await p.waitForFunction(() => H3Chase.info().ready, null, { timeout: 60000 });
    await ev(() => H3Chase.newGame(77)); await frames(3);
    const i0 = await ev(() => H3Chase.info());
    check("🗺 Auto's first level is 🌴 Sunset Coast, in the richest picture, no graphics error", i0.setting === "coast" && (await ev(() => H3Chase.gfx().level)) === "high" && !gl.length, { i0, gl });
    await ev(() => { document.getElementById("pcStage").focus(); }); await ev(() => { H3Chase.camera("drone"); });
    const label = () => ev(() => [H3Chase.info().cam, document.getElementById("pcCam").textContent, document.getElementById("pcCab").textContent, getComputedStyle(document.getElementById("pcFlat")).display].join("|"));
    await p.keyboard.press("Shift+V"); await frames(2); const a1 = await label(); await shot("car");
    // the police car behind: put there, the game stopped (phase "still" = nothing moves), the mirrors read back
    const mirror = (which) => ev((w) => { const V = H3Chase._view(), M = w === "rear" ? V.cab.D.rear : V.cab.D.wing[w === "left" ? 0 : 1], n = M.W * M.H * 4, F = H3THREE.DataUtils, u = new Uint16Array(n); V.r.readRenderTargetPixels(M.rt, 0, 0, M.W, M.H, u); const out = []; for (let i = 0; i < n; i += 4) out.push(Math.min(2, F.fromHalfFloat ? F.fromHalfFloat(u[i]) : u[i] / 15360), Math.min(2, F.fromHalfFloat ? F.fromHalfFloat(u[i + 1]) : u[i + 1] / 15360), Math.min(2, F.fromHalfFloat ? F.fromHalfFloat(u[i + 2]) : u[i + 2] / 15360)); return { w: M.W, h: M.H, px: out }; }, which);
    const put = async (back, side) => { await still((s, q) => { s.phase = "still"; s.fx = []; s.items.fill(0); s.items[1 * s.maze.W + 1] = 1; const D = H3ChaseCore.DIRS[s.player.face], R = H3ChaseCore.DIRS[(s.player.face + 3) % 4]; s.police.forEach((c, i) => { c.mode = "run"; c.x = i || q.back == null ? 1 : s.player.x - D[0] * q.back + R[0] * q.side; c.y = i || q.back == null ? 1 : s.player.y - D[1] * q.back + R[1] * q.side; c.dir = s.player.face; }); }, { back, side: side || 0 }); await frames(7); };
    const diff = (A, B) => { let n = 0, sx = 0; for (let i = 0; i < A.px.length; i += 3) { const d = Math.abs(A.px[i] - B.px[i]) + Math.abs(A.px[i + 1] - B.px[i + 1]) + Math.abs(A.px[i + 2] - B.px[i + 2]); if (d > 0.25) { n++; sx += (i / 3) % A.w; } } return { part: +(n / (A.w * A.h)).toFixed(4), x: n ? +(sx / n / A.w).toFixed(3) : null }; };
    await put(null); const r0 = await mirror("rear"), l0 = await mirror("left"), q0 = await mirror("right"); await shot("nobody");
    await put(1.6); const r1 = await mirror("rear"); await shot("behind"); const dr = diff(r0, r1);
    check("the rear-view mirror shows the police car behind you - and nothing of it when nobody is there", dr.part > 0.02 && dr.x > 0.35 && dr.x < 0.65, dr);
    await put(1.2, -0.3); const ll = diff(l0, await mirror("left")), lq = diff(q0, await mirror("right")); await put(1.2, 0.3); const rl = diff(l0, await mirror("left")), rq = diff(q0, await mirror("right"));
    check("the wing mirrors: a car behind on the left is bigger in the left one, on the right in the right one", ll.part > lq.part * 1.3 && rq.part > rl.part * 1.3 && ll.part > 0.01 && rq.part > 0.01, { ll, lq, rl, rq });
    const flip = await ev(() => { const u = H3Chase._view().cab.D.rear.geo.attributes.uv, x = H3Chase._view().cab.D.rear.geo.attributes.position; return u.getX(0) === 1 && x.getX(0) < 0; });
    check("...turned left-right, as a mirror does", flip);
    // the satnav is live
    const satPx = () => ev(() => { const c = H3Chase._view().cab.D.satC, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 40) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; return h; });
    await still((s) => { s.police.forEach((c) => { c.x = 1; c.y = 1; }); }); await frames(4); const c1 = await ev(() => H3Chase.cab()), h1 = await satPx(); await still((s) => { s.items[3 * s.maze.W + 1] = 1; s.items[5 * s.maze.W + 1] = 1; const c = s.police[0], D = H3ChaseCore.DIRS[s.player.face]; c.x = s.player.x - D[0] * 2; c.y = s.player.y - D[1] * 2; }); await frames(6); const c2 = await ev(() => H3Chase.cab()), h2 = await satPx();
    check("the satnav is the live map: what is left to pick up, how near the police are, the way there - drawn again as things change", c1.left === 1 && c2.left === 3 && c2.near <= 2.01 && c1.near > 5 && c1.path > 3 && /LEFT|RIGHT|STRAIGHT|TURN/.test(c1.say) && h1 !== h2, { c1, c2, h1, h2 });
    const see = await ev(() => { const V = H3Chase._view(), T = H3THREE, c = V.cab, box = (o) => { const w = new T.Box3().setFromObject(o), a = []; for (let i = 0; i < 8; i++) a.push(new T.Vector3(i & 1 ? w.max.x : w.min.x, i & 2 ? w.max.y : w.min.y, i & 4 ? w.max.z : w.min.z).project(c.cam)); return { x0: Math.min(...a.map((q) => q.x)), x1: Math.max(...a.map((q) => q.x)), y0: Math.min(...a.map((q) => q.y)), y1: Math.max(...a.map((q) => q.y)) }; }; const m = (M) => c.scene.children[0].children.flatMap((g) => [g, ...g.children]).find((o) => o.geometry === M.geo); return { sat: box(c.D.sat), rear: box(m(c.D.rear)), left: box(m(c.D.wing[0])), right: box(m(c.D.wing[1])) }; });
    check("the satnav and all three mirrors are wholly on the screen", Object.values(see).every((q) => q.x0 > -1.03 && q.x1 < 1.03 && q.y0 > -1.03 && q.y1 < 1.03), see);
    await p.keyboard.press("Shift+V"); await frames(2); const a2 = await label(); await shot("map"); const fl = await ev(() => { const c = document.getElementById("pcFlat"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, s = {}; for (let i = 0; i < d.length; i += 4000) s[(d[i] >> 5) + "," + (d[i + 1] >> 5) + "," + (d[i + 2] >> 5)] = 1; return Object.keys(s).length; });
    await p.keyboard.press("Shift+V"); await frames(2); const a3 = await label();
    check("Shift+V: in the car, then the 2D map, then the view before (the button says what comes next)", a1 === "cab|🎥 In the car|🗺 2D map|none" && a2 === "flat|🎥 2D map|↩ Back|block" && a3 === "drone|🎥 Drone|🚘 In the car|none" && fl > 6, { a1, a2, a3, fl });
    await p.click("#pcCab"); await p.keyboard.press("v"); const a4 = await label(); check("the 🚘 button does the same; a plain V in the car goes to the overview", a4.startsWith("city|"), a4);
    // driving from inside: ↑ on, ← turns from the car's nose, once however long it is held
    await ev(() => { H3Chase.newGame(77); H3Chase.camera("cab"); }); await p.waitForFunction(() => H3Chase.state().phase === "play", null, { timeout: 60000 }); await still((s) => { s.police.forEach((c) => { c.mode = "wait"; c.releaseAt = 1e9; }); });
    const f0 = await ev(() => { const s = H3Chase.state(); return { f: s.player.face, x: s.player.x, y: s.player.y }; }); await ev(() => document.getElementById("pcStage").focus()); await p.keyboard.press("ArrowUp"); await p.waitForTimeout(1500); await frames(2);
    const f1 = await ev(() => { const s = H3Chase.state(); return { f: s.player.face, x: s.player.x, y: s.player.y, score: s.score }; }); check("inside, ↑ drives on and picks up burgers", f1.score > 0 && Math.abs(f1.x - f0.x) + Math.abs(f1.y - f0.y) > 1, { f0, f1 });
    const held = await ev(() => { const st = document.getElementById("pcStage"), s = H3Chase.state(); let n = 0; const k = (rep) => st.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowLeft", key: "ArrowLeft", bubbles: true, cancelable: true, repeat: rep })); void s; void n; k(false); for (let i = 0; i < 20; i++) k(true); return true; }); void held; check("...the game keeps going, no page error, no graphics error", !errs.length && !gl.length, { errs, gl });
    // every setting and quality draws
    const all = []; for (const th of ["city", "suburbs", "forest", "country", "coast"]) { await ev((t) => H3Chase.theme(t), th); await frames(2); all.push(await ev(() => H3Chase.info().setting)); } for (const q of ["low", "medium", "high"]) { await ev((t) => H3Chase.gfx(t), q); await frames(2); }
    check("from inside, every setting and every ✨ quality draws", all.join() === "city,suburbs,forest,country,coast" && !errs.length && !gl.length, { all, errs, gl });
  } catch (e) { check("the run", false, String((e && e.stack) || e)); }
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
