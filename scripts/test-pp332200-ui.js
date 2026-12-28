#!/usr/bin/env node
/* bitGen Studio 3.322.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 🎥 RENDER (no AI) + the ✨ photo's ◈ words -
 * a ◼ box 200 × 100 × 80 in blue-tinted steel with a walnut top: the ✨ photo's words name both; the 🎥 popup (size, background); a
 * 1920 × 1080 render on a white studio under the busy pill - filed in the Image assets and the gallery, white corners, the model drawn,
 * a soft shadow under it; the view's sun / shadow / environment put back; a transparent one (clear corners). Shots /tmp/pp3322*.png. */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(400); };
  const answer = async (text) => { await p.waitForSelector(".ppask input", { timeout: 10000 }); await p.fill(".ppask input", text); await p.click(".ppask .r button:last-child"); await p.waitForTimeout(400); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPMaterials && window.PPRender && window.H3SketcherReal && window.PPBrep && window.PPPrim && window.PPInspect !== undefined, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); window.PPSection.state.open = true; document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", { w: 200, d: 100, h: 80 })); await idle();
    const sid = await ev(() => H3PushPull.state.M.solids[0].id);
    const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    const choose = (v) => ev((v) => { const s = document.querySelector("#ppSolid .ppmatsel"); s.value = v; s.dispatchEvent(new Event("change")); }, v);
    await pickSolid(); await p.waitForTimeout(400); await choose("steel"); await idle(); await pickSolid(); await p.waitForTimeout(300);
    await ev(() => { const c = document.querySelector("#ppSolid .sh input[type=color]"); c.value = "#3366cc"; c.dispatchEvent(new Event("change")); }); await idle();
    await ev((sid) => { window.PPBrep.start(sid, "face"); window.PPBrep.state.picks = [{ kind: "face", sid, g: 0, ref: { p: [20, 10, 80], n: [0, 0, 1] } }]; window.PPSolid.paint(); }, sid); await p.waitForTimeout(400);
    await choose("walnut"); await idle(); await ev(() => window.PPBrep.stop()); await idle();
    const lead = await ev(() => { const R = window.H3SketcherReal; return R.leadFor(R.sceneWords(H3PushPull.state.M.arch, H3PushPull.state.M.f, {})); });
    check("✨ photo: its words name the materials (blue steel, walnut wood)", /Real materials: [^.]*blue steel/.test(lead) && /walnut wood/.test(lead), lead);
    await ev(() => { window.__busy = []; window.__shot = []; const V0 = H3PushPull.state.V, s0 = V0.shot; V0.shot = (w, h, o) => { if (!o || !o.mask) window.__shot.push({ w, h, ms: V0.sun.shadow.mapSize.x, half: V0.sun.shadow.camera.right, env: !!V0.scene.environment, sh: V0.R.shadowMap.enabled || !!(o && o.photo), studio: o && o.clear }); return s0(w, h, o); }; const B = window.H3Busy, h0 = B.heavy; B.heavy = (w, fn) => { window.__busy.push(w); return h0(w, fn); }; H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); H3PushPull.state.V.setSel({ f: [], e: [], k: [] }); });
    await p.waitForTimeout(600);
    await p.click("#ppRender"); await p.waitForTimeout(300);
    const pop = await ev(() => { const x = document.getElementById("ppRenderPop"); return x ? { size: [...x.querySelectorAll("#ppRendSize option")].map((o) => o.value).join(), bg: [...x.querySelectorAll("#ppRendBg option")].map((o) => o.value).join(), frame: [...x.querySelectorAll("#ppRendFrame option")].map((o) => o.value).join() } : null; });
    check("🎥 Render on the bar opens its popup: sizes (view × 2 … 4K) and backgrounds (sky, studio, transparent) and framing (the model / the view)", pop && pop.size === "view2,try,hd,qhd,uhd,sq" && pop.bg === "sky,studio,clear" && pop.frame === "model,view", pop);
    const before = await ev(() => { const V = H3PushPull.state.V; return { ms: V.sun.shadow.mapSize.x, l: V.sun.shadow.camera.left, env: !!V.scene.environment, pos: V.sun.position.toArray().map((x) => +x.toFixed(3)).join(), cam: JSON.stringify(V.state()), nf: [V.cam().near, V.cam().far].join(), ground: V.ground.material.opacity, hemi: V.hemi.intensity }; });
    await p.selectOption("#ppRendSize", "hd"); await p.selectOption("#ppRendBg", "studio"); await p.click("#ppRendGo");
    await p.waitForFunction(() => window.PPRender.last, null, { timeout: 120000 });
    const last = await ev(() => window.PPRender.last), busy = await ev(() => window.__busy);
    check("rendered 1920 × 1080 (drawn 2× and scaled down) under the busy pill, filed in the Image assets and the gallery", last.w === 1920 && last.h === 1080 && last.ss === 2 && busy.includes("Rendering the view") && /render 1920x1080/.test(last.name) && !!last.gallery, { last, busy });
    const px = await ev(async (name) => { const im = new Image(); im.src = "/passets/images/" + encodeURIComponent(name); await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, at = (x, y) => { const i = 4 * (y * c.width + x); return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
      let blue = 0, wood = 0, dark = 0; for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) { const [r, gg, b] = at(x, y); if (b > r + 25 && b > gg) blue++; if (r > b + 25 && r > 70) wood++; if (r + gg + b < 600 && Math.abs(r - b) < 12 && Math.abs(r - gg) < 12 && r > 120) dark++; }
      return { w: c.width, h: c.height, corners: [at(3, 3), at(c.width - 4, 3), at(3, c.height - 4)], blue, wood, grey: dark }; }, last.name);
    check("the picture: white studio corners; the model fills it (framed) - the blue steel sides and the walnut top (its grain in walnut's colour)",
      px.w === 1920 && px.h === 1080 && px.corners.every((q) => q[0] > 245 && q[1] > 245 && q[2] > 245) && px.blue > 8000 && px.wood > 3000, px);
    const sh = await ev(() => window.__shot[0]);
    check("drawn at 3840 × 2160 with a 4096 shadow map fitted round the 200 mm box (not ±30 m), the studio environment on, white behind",
      sh && sh.w === 3840 && sh.h === 2160 && sh.ms === 4096 && sh.half > 0.1 && sh.half < 1 && sh.env && sh.studio === 0xffffff, sh);
    const after = await ev(() => { const V = H3PushPull.state.V; return { ms: V.sun.shadow.mapSize.x, l: V.sun.shadow.camera.left, env: !!V.scene.environment, pos: V.sun.position.toArray().map((x) => +x.toFixed(3)).join(), cam: JSON.stringify(V.state()), nf: [V.cam().near, V.cam().far].join(), ground: V.ground.material.opacity, hemi: V.hemi.intensity }; });
    const rnd = (o) => JSON.stringify(o).replace(/(\d+\.\d{6})\d+/g, "$1");
    check("the view put back as it was: its camera (where it looks, near / far), the sun and its shadow, the lights, the floor, no scene environment", rnd(after) === rnd(before), { before, after });
    await ev((name) => { const w = document.createElement("img"); w.id = "pp3322shot"; w.src = "/passets/images/" + encodeURIComponent(name); w.style.cssText = "position:fixed;left:0;top:0;width:1600px;z-index:99999"; document.body.appendChild(w); }, last.name);
    await p.waitForTimeout(800); await p.screenshot({ path: "/tmp/pp3322.png" }); await ev(() => document.getElementById("pp3322shot").remove());
    await ev(() => { window.PPRender.last = null; }); const r2 = await ev(() => window.PPRender.render({ size: "view2", bg: "clear" }).then((r) => r));
    const a2 = await ev(async (name) => { const im = new Image(); im.src = "/passets/images/" + encodeURIComponent(name); await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; let op = 0; for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 200) op++; return { w: c.width, h: c.height, a0: d[3], op }; }, r2.name);
    check("transparent, the view × 2: clear corners, the model opaque", a2.a0 === 0 && a2.op > 20 && a2.w % 2 === 0 && a2.w >= 1000, a2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
