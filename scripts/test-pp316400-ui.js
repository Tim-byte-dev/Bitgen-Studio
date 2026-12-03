#!/usr/bin/env node
/* bitGen Studio 3.164.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ✂ THE SECTION SLIDER on the right
 * of the 📏 Sketcher's view (ext/pushpulldock/ppsection.js) - folded to a tab, opened; ⇕ one way on Z: the top handle cuts the
 * hollow solid open (the view's clip planes), its walls' cut faces FILLED (stencil caps - orange pixels, gone with ■ off), a
 * section outline; what is cut away cannot be picked; a handle dragged with the mouse snaps to a level; ↑ / ↓ steps level to
 * level; X and ◪ (square to a picked face); ⬚ box (X, Y and Z at once); the cut stays while the view orbits and after the model
 * changes; folded with the cut on = an orange tab; ↺ = no cut. Screenshots /tmp/pp3164a.png (one way), /tmp/pp3164b.png (box). */
"use strict";
const path = require("path");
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
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(300); };
  /** orange (the cut faces) pixels in the view's canvas */
  const orange = () => ev(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const V = H3PushPull.state.V; V.R.render(V.scene, V.cam());
    const c = V.canvas, x = document.createElement("canvas"); x.width = c.width; x.height = c.height; const g = x.getContext("2d"); g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, x.width, x.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] > 60 && d[i + 1] < 175 && d[i + 2] < 90 && d[i] - d[i + 2] > 110) n++;
    ok(n);
  }))));
  const st = () => ev(() => { const V = H3PushPull.state.V, g = V.scene.getObjectByName("pp-section"), S = window.PPSection.state, tab = document.getElementById("ppSection");
    return { clip: V.clip ? V.clip.length : 0, caps: g ? g.children.filter((o) => o.userData.cap).length : 0, outl: g ? g.children.filter((o) => o.userData.outline).length : 0,
      one: S.one, box: S.box, mode: S.mode, axis: S.axis, open: S.open, tab: tab ? tab.className + "|" + tab.textContent.slice(0, 40) : null, planes: window.PPSection.planes().map((q) => q.axis + q.side + ":" + q.at.toFixed(4)) }; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSection && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      localStorage.setItem("h3.pp.section.open", "0");
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); window.PPSection.state.open = false; document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);

    /* a box 1 × 0.5 × 0.3 m hollowed 20 mm (open top) */
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[0, 0, 0], [1, 0, 0], [1, 0.5, 0], [0, 0.5, 0]]); P.commit("t", b0); P.setSel({ f: [F.id] }); s.V.view("iso"); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "300")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await ev(() => window.PPSolid.run("sx_shell")); await idle(); await ev(() => window.PPSolid.setField("thick", "20")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await ev(() => { H3PushPull.setSel({ f: [] }); H3PushPull.state.V.extents(); }); await p.waitForTimeout(900);

    const s0 = await st();
    check("folded by default: a '✂ Section' tab on the right, no cut", s0.tab && /^fold\|✂ Section$/.test(s0.tab) && s0.clip === 0 && s0.caps === 0, s0);
    await p.click("#ppSection"); await p.waitForTimeout(300);
    const s1 = await st(), handles = await ev(() => document.querySelectorAll("#ppSection .hd").length), w = await ev(() => getComputedStyle(document.getElementById("ppView")).getPropertyValue("--ppSecW").trim());
    check("click the tab: the slider opens - ⇕ one way on Z, two handles, the whole model (no cut yet); the timeline / solid panel make room (--ppSecW 106px)", s1.open && s1.mode === "one" && s1.axis === "z" && handles === 2 && s1.clip === 0 && w === "106px", { s1, handles, w });

    /* the top handle down to 0.15 m (the API, then the mouse below) */
    const o0 = await orange();
    await ev(() => window.PPSection.set({ hi: 0.15 })); await p.waitForTimeout(400);
    const s2 = await st(), o1 = await orange();
    await p.screenshot({ path: "/tmp/pp3164a.png" });
    check("the top cut at 0.15 m: one clip plane, the walls' cut faces FILLED (an orange cap: " + o1 + " orange pixels, " + o0 + " before) and a section outline", s2.clip === 1 && s2.caps === 1 && s2.outl === 1 && s2.planes.join() === "zhi:0.1500" && o1 > o0 + 300, { s2, o0, o1 });
    await ev(() => window.PPSection.set({ caps: false })); await p.waitForTimeout(300);
    const o2 = await orange(), s3 = await st();
    check("■ off: no filled cut faces (the walls seen open), the outline stays", s3.caps === 0 && s3.outl === 1 && o2 < o1 / 3, { o1, o2, s3 });
    await ev(() => window.PPSection.set({ caps: true })); await p.waitForTimeout(300);

    /* what is cut away cannot be picked: a ray through the (cut away) top rim */
    const pk = await ev(() => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen([0.01, 0.25, 0.3]); const h = V.pick({ clientX: r.left + s[0], clientY: r.top + s[1] }); return h && { z: h.point[2], face: h.face != null, edge: h.edge != null }; });
    check("clicking where the cut-away top rim was: nothing above the cut is hit (" + JSON.stringify(pk) + ")", !pk || pk.z <= 0.1500001, pk);

    /* the mouse: drag the top handle up a little, it snaps to a level; ↓ steps down a level */
    const hd = await ev(() => { const r = document.querySelector('#ppSection .hd[data-h="hi"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tr = await ev(() => { const r = document.querySelector("#ppSection .tr").getBoundingClientRect(); return [r.top, r.height]; });
    await p.mouse.move(hd[0], hd[1]); await p.mouse.down();
    for (let k = 1; k <= 6; k++) { await p.mouse.move(hd[0], tr[0] + 2 + (hd[1] - tr[0] - 2) * (1 - k / 6)); await p.waitForTimeout(30); }
    await p.mouse.up(); await p.waitForTimeout(400);
    const s4 = await st();
    check("the top handle dragged to the top of the track: it lands on the model's top (snapped) = no top cut any more", s4.one.hi === null && s4.clip === 0, s4);
    await ev(() => window.PPSection.set({ hi: 0.2 })); await p.waitForTimeout(200);
    await ev(() => document.querySelector('#ppSection .hd[data-h="hi"]').focus()); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(300);
    const s5 = await st();
    check("↓ on the top handle (at 0.2 m): the next level down - the shell's inner floor at 0.02 m", s5.one.hi !== null && Math.abs(s5.one.hi - 0.02) < 1e-6, s5);

    /* X and ◪ square to a picked face */
    await ev(() => window.PPSection.set({ axis: "x", hi: 0.5 })); await p.waitForTimeout(300);
    const s6 = await st(), o6 = await orange();
    check("X: the right half cut away at x 0.5 m - one plane, its cut face (towards the view) filled", s6.axis === "x" && s6.planes.join() === "xhi:0.5000" && s6.caps === 1 && o6 > 300, { s6, o6 });
    const fy = await ev(() => { const s = H3PushPull.state, F = s.M.f.find((F) => { const n = PPGeo.faceNormal(s.M, F); return n[1] < -0.999; }); H3PushPull.setSel({ f: [F.id] }); return F.id; });
    await ev(() => window.PPSection.set({ axis: "face" })); await ev(() => window.PPSection.set({ hi: -0.25 })); await p.waitForTimeout(300);
    const s7 = await st();
    check("◪ square to a picked face (the front, facing -Y): the cut runs along its normal (" + s7.planes.join() + ")", s7.axis === "face" && s7.planes.length === 1 && s7.clip === 1, s7);
    await ev(() => H3PushPull.setSel({ f: [] }));

    /* ⬚ box */
    await ev(() => window.PPSection.set({ mode: "box", box: { x: [0.25, 0.75], y: [null, 0.3], z: [null, null] } })); await p.waitForTimeout(400);
    const s8 = await st(), wb = await ev(() => getComputedStyle(document.getElementById("ppView")).getPropertyValue("--ppSecW").trim()), hb = await ev(() => document.querySelectorAll("#ppSection .rg").length);
    await p.screenshot({ path: "/tmp/pp3164b.png" });
    check("⬚ box: three sliders (X Y Z), cut x 0.25 - 0.75 and y ≤ 0.3 = three planes, each with its filled cut face, the panel wider (134px)", s8.mode === "box" && hb === 3 && s8.planes.join() === "xlo:0.2500,xhi:0.7500,yhi:0.3000" && s8.caps === 3 && wb === "134px", { s8, wb, hb });

    /* orbit: the cut follows; a model change: the cut stays and its caps are made again */
    await ev(() => H3PushPull.state.V.view("front")); await p.waitForTimeout(300); await ev(() => H3PushPull.state.V.view("iso")); await p.waitForTimeout(300);
    const s9 = await st(), o9 = await orange();
    check("the view turned (front, then iso): the same cut, its faces still filled", s9.clip === 3 && o9 > 300, { s9, o9 });
    await ev(() => document.getElementById("ppUndo").click()); await idle(); await p.waitForTimeout(500);
    const s10 = await st();
    check("↶ undo the shell (the model changes): the cut stays (3 planes) and the caps are made again from the solid box", s10.clip === 3 && s10.caps === 3, s10);

    /* fold with the cut on; ↺ */
    await ev(() => window.PPSection.open(false)); await p.waitForTimeout(200);
    const s11 = await st();
    check("» fold with the cut on: an orange tab ('✂ Section ‹'), the model stays cut", /^fold on\|✂ Section ‹$/.test(s11.tab) && s11.clip === 3, s11);
    await ev(() => { window.PPSection.open(true); window.PPSection.reset(); }); await p.waitForTimeout(300);
    const s12 = await st();
    check("↺: the whole model again - no planes, no caps", s12.clip === 0 && s12.caps === 0 && s12.outl === 0, s12);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
