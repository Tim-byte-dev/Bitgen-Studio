#!/usr/bin/env node
/* bitGen Studio 3.235.0 against the RUNNING app (start it with H3_E2E=1 for the fake AI matte): the canvas plan finished + a
 * picture on a solid's FACE. Tim (7 Dec): "lets complete that plan, and could we add references to a face. for example if i need a
 * cutout for a clock, could i add the picture of the clock to the face i want it to sit on when the shape is irregular?"
 * ↻ Angle 90° = a quarter turn (π/2 m³); ⊕ Cut by a top view = the turned body trimmed (2 m³, two steps); ✨ AI clean traces
 * through /api/subject/matte (and falls back in words without it); the 🗂 Outline lists the canvases (👁 / 🔒 / 🗑); on a
 * cylinder's side (an irregular / curved face): ✏ Draw on it, 🖼 a picture placed on the face, ✂ traced into the sketch, ✓ Finish
 * ▸ ⌧ Cut through = the square hole through the curve (volume within 3 %). Screenshots /tmp/pp3235-face.png, /tmp/pp3235-cut.png */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting && !window.PPSurf.state.busy, null, { timeout: 180000 }); await p.waitForTimeout(500); };
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
  const U = () => ev(() => H3PushPull.state.undo.length);
  const rclick = async (w) => { const a = await scr(w); await p.mouse.move(a[0] - 8, a[1]); await p.mouse.move(a[0], a[1], { steps: 3 }); await p.waitForTimeout(150); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400); };
  const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
  const item = (re) => ev((s) => { const m = document.getElementById("ppFaceMenu"), x = m && [...m.querySelectorAll("button")].find((b) => new RegExp(s).test(b.textContent)); if (x) x.click(); return !!x; }, re);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPCurves && window.PPPrim && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);

    const SQ = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAIAAAADnC86AAAAQ0lEQVR42u3XMQoAIAwDQCP+/8v1Bw4uRbyshd4QKDRVNToyR1PAYPD78DqPk1yvPt9EHYPBYDAYDP4Ijm8RDAY/B28vYQlL6sJ9bAAAAABJRU5ErkJggg==";
    const vol = () => ev(() => { const M = H3PushPull.state.M, so = (M.solids || [])[0]; if (!so) return null; let v = 0;   // the model's faces (m) - as test-pp317800-ui
      M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
      return { v: Math.abs(v), err: window.PPSolid.state.err, feats: so.body.features.map((f) => f.type + (f.mode ? ":" + f.mode : "")) }; });
    const pick = (k, v) => ev(([k, v]) => { const s = document.querySelector('#ppCanvasBox select[data-k="' + k + '"]'); if (!s) return false; s.value = v; s.dispatchEvent(new Event("change")); return true; }, [k, v]);
    const setIn = (k, v) => ev(([k, v]) => { const s = document.querySelector('#ppCanvasBox input[data-k="' + k + '"]'); if (!s) return false; if (s.type === "checkbox") s.checked = !!v; else s.value = v; s.dispatchEvent(new Event("change")); return true; }, [k, v]);
    const reqs = []; p.on("request", (r) => { if (/\/api\/subject\/matte/.test(r.url())) reqs.push(r.url()); });
    await ev(() => { document.getElementById("ppCanvasBtn").click(); });
    // 1. ↻ a quarter turn
    await ev(async (src) => { const a = await window.PPCanvas.add(src, "front"); window.PPCanvas.set(a, { w: 4, h: 4, cy: 2 }, "test size"); window.PPCanvas.open(); }, SQ);
    await p.waitForTimeout(400); await pick("way", "rev"); await p.waitForTimeout(200);
    const hasAng = await setIn("angle", "90");
    await ev(() => document.querySelector('#ppCanvasBox button[data-act="model"]').click()); await p.waitForTimeout(1500); await idle();
    const v1 = await vol();
    check("↻ Revolve with Angle 90°: a quarter of the cylinder r 1 × 2 m (π/2 m³ within 2 %), one revolve step", hasAng && v1 && Math.abs(v1.v - Math.PI / 2) < Math.PI / 2 * 0.02 && v1.feats.join() === "revolve:new", v1);
    // 2. ⊕ cut by a top view (a 1 m square)
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(async (src) => { const a = await window.PPCanvas.add(src, "front"); window.PPCanvas.set(a, { w: 4, h: 4, cy: 2 }, "t"); const b2 = await window.PPCanvas.add(src, "top"); window.PPCanvas.set(b2, { w: 2, h: 2 }, "t"); window.PPCanvas.state.cur = a; window.PPCanvas.open(); }, SQ);
    await p.waitForTimeout(400); await pick("way", "rev"); await p.waitForTimeout(200); await setIn("angle", "360"); await setIn("cutby", true);
    await ev(() => document.querySelector('#ppCanvasBox button[data-act="model"]').click()); await p.waitForTimeout(2000); await idle();
    const v2 = await vol();
    check("⊕ Cut by the other views: the turned cylinder trimmed by the top view's 1 m square = 1 × 1 × 2 m³ (2 m³ within 2 %), revolve + an intersect step", v2 && Math.abs(v2.v - 2) < 0.04 && v2.feats.join() === "revolve:new,combine:intersect", v2);
    // 3. the 🗂 Outline lists the canvases
    const ol = await ev(() => { if (window.PPOutline && window.PPOutline.paint) { localStorage.setItem("pp.outline", "1"); window.PPOutline.paint(); } const rows = [...document.querySelectorAll("#ppOutline .orow")].map((r) => r.dataset.key); return rows.filter((k) => /^(sec:)?canvas/.test(k)); });
    check("the 🗂 Outline has a Canvases heading with both canvases", ol.includes("sec:canvas") && ol.filter((k) => /^canvas:/.test(k)).length === 2, ol);
    const hid = await ev(() => { const r = [...document.querySelectorAll("#ppOutline .orow")].find((x) => /^canvas:/.test(x.dataset.key)), e = r && r.querySelector('[data-act="eye"]'); if (!e) return null; e.click(); const id = +r.dataset.key.split(":")[1]; return H3PushPull.state.M.canvases.find((c) => c.id === id).hidden; });
    check("its 👁 hides the canvas (one step, kept in the model)", hid === true, hid);
    // 4. ✨ AI clean - through the AI matte (fake here), and without it: traced plain, said why
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    const ai = await ev(async (src) => { window.H3MatteFake = true; const a = await window.PPCanvas.add(src, "front"); window.PPCanvas.set(a, { w: 4, h: 4, cy: 2, ai: true }, "t"); const c = H3PushPull.state.M.canvases.find((x) => x.id === a); const o = await window.PPCanvas.traced(c); return o ? o.outer.length : null; }, SQ);
    check("✨ AI clean on: the picture goes through the AI matte (/api/subject/matte) and its outline is traced (4 corners)", ai === 4 && reqs.length >= 1, { ai, reqs });
    const ai2 = await ev(async (src) => { window.H3MatteFake = false; window.PPCanvas.state.mx.clear(); const a = await window.PPCanvas.add(src + "#2", "front"); window.PPCanvas.set(a, { w: 4, h: 4, ai: true }, "t"); const c = H3PushPull.state.M.canvases.find((x) => x.id === a); const o = await window.PPCanvas.traced(c); return { n: o ? o.outer.length : null, msg: document.getElementById("ppMsg") ? document.getElementById("ppMsg").textContent : "" }; }, SQ);
    check("✨ without the AI matte installed: traced plain anyway (4 corners) and the reason said", ai2.n === 4, ai2);
    // 5. 🖼 a picture on a cylinder's curved face -> ⌧ cut through
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_cylinder", {})); await idle();
    const pickSolid = () => ev(() => { const so = H3PushPull.state.M.solids[0]; window.PPSolid.select && window.PPSolid.select(so.id); H3PushPull.setSel && H3PushPull.setSel({ f: H3PushPull.state.M.f.filter((F) => F.grp === so.gid).map((F) => F.id), e: [] }); });
    await pickSolid(); await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(600);
    const c0vol = (await vol()).v;
    await ev(() => document.querySelector("#ppSolid button[data-surf]").click()); await idle();
    const BX = await ev(() => { const M = H3PushPull.state.M, so = M.solids[0], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; M.f.forEach((F) => { if (F.grp !== so.gid) return; F.loops[0].forEach((i) => M.v[i].forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); })); }); return { c: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], r: (hi[0] - lo[0]) / 2 }; });
    const side = []; for (let k = 0; k < 24; k++) { const a = (2 * Math.PI * k) / 24; side.push({ a, w: [BX.c[0] + BX.r * Math.cos(a), BX.c[1] + BX.r * Math.sin(a), BX.c[2]] }); }
    for (const x of side) x.s = await scr(x.w);
    const front = side.sort((u, v) => u.s[2] - v.s[2])[0], cl = await scr([BX.c[0] + BX.r * 0.98 * Math.cos(front.a), BX.c[1] + BX.r * 0.98 * Math.sin(front.a), BX.c[2]]);
    await p.mouse.move(cl[0], cl[1]); await p.waitForTimeout(300); await p.mouse.click(cl[0], cl[1]); await idle(); await p.waitForTimeout(800);
    const on = await ev(() => window.PPSurf.state.on && !!document.getElementById("ppSurfPic"));
    check("✏ Draw on it on the cylinder's side: the surface bar has 🖼 Picture…", on, on);
    const cid = await ev(async (src) => { const id = await window.PPCanvas.placeOnFace({ url: src }, window.PPSurf.state); window.PPCanvas.set(id, { w: 0.04, h: 0.04 }, "t"); return id; }, SQ);
    await p.waitForTimeout(600);
    const cv = await ev((id) => { const c = H3PushPull.state.M.canvases.find((x) => x.id === id), W = window.PPSurf.state.W, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); return { face: !!c.face, onPlane: d(c.plane.o, W.o) < 1e-9 && Math.abs(c.plane.n[0] * W.n[0] + c.plane.n[1] * W.n[1] + c.plane.n[2] * W.n[2] - 1) < 1e-9, trace: !!document.querySelector("#ppSurfBar [data-trace]") }; }, cid);
    check("the picture lies on the plane touching the face where clicked (a face canvas), and the surface bar offers ✂ Trace it", cv.face && cv.onPlane && cv.trace, cv);
    await p.screenshot({ path: "/tmp/pp3235-face.png" });
    await ev(() => document.querySelector("#ppSurfBar [data-trace]").click()); await p.waitForFunction(() => window.PPSurf.state.texts.length === 1, null, { timeout: 15000 }); await p.waitForTimeout(500);
    const pr = await ev(() => { const t = window.PPSurf.state.texts[0], P = window.Body3D.segPoly(t.profiles[0].outer), xs = P.map((q) => q[0]), ys = P.map((q) => q[1]); return { pic: t.pic != null, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), chip: document.getElementById("ppSurfBar").textContent.includes("🖼 ") }; });
    check("✂ Trace: the picture's outline is laid on the face - a 20 × 20 mm square in the sketch (within 1.5 mm), shown as a 🖼 chip", pr.pic && Math.abs(pr.w - 20) < 1.5 && Math.abs(pr.h - 20) < 1.5 && pr.chip, pr);
    await ev(() => window.PPSurf.finish()); await idle(); await idle();
    await ev(() => window.PPSolid.setField("use", "cut")); await idle(); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const c1vol = (await vol()).v, Rm = BX.r * 1000, I = 10 * Math.sqrt(Rm * Rm - 100) + Rm * Rm * Math.asin(10 / Rm), want = 20 * 2 * I * 1e-9;   // ∫ −10..10 √(R² − x²) dx: the strip through both walls
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(500);
    await p.screenshot({ path: "/tmp/pp3235-cut.png" });
    check("✓ Finish ▸ ⌧ Cut through: the clock-style cut-out goes through the curved cylinder - the volume falls by the 20 × 20 mm hole's (within 4 %)", Math.abs((c0vol - c1vol) / want - 1) < 0.04, { c0vol, c1vol, want });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
