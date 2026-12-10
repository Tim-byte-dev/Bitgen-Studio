#!/usr/bin/env node
/* bitGen Studio 3.207.0 against the RUNNING app: 📐 A DRAWING OF A SOLID (claude/PROPOSAL-FORMA-IDEAS.md 5). A 120 × 80 × 40 mm block
 * with a ⌀ 30 hole through it, built by script; its panel's 📐 Drawing = a download "<name> drawing.svg": A3, the four views, the
 * sizes 120 / 80 / 40, "⌀ 30", hidden lines, scale 1:1; ⤓ Export ▾ ▸ ".svg drawing" = the whole model the same way. The sheet
 * looked at (rendered): /tmp/pp3207-ui.png */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting, null, { timeout: 180000 }); await p.waitForTimeout(500); };
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
  const vol = () => ev(() => { const st = H3PushPull.state, so = (st.M.solids || [])[0]; return so ? window.PPAiBuild.facts(so).volume_mm3 : null; });
  const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
  const item = (t) => ev((t) => { const x = [...document.querySelectorAll("#ppFaceMenu button")].find((b) => b.textContent === t); if (x) x.click(); return !!x; }, t);
  const rclick = async (w) => { const c = await scr(w); await p.mouse.move(c[0], c[1], { steps: 3 }); await p.mouse.click(c[0], c[1], { button: "right" }); await p.waitForTimeout(400); };
  const lclick = async (w) => { const c = await scr(w); await p.mouse.move(c[0], c[1], { steps: 3 }); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(400); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPDrawing && window.PPBrep && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await ev(() => window.PPAiBuild.run("b = box w=120 d=80 h=40 at=0,0,0\nhole b d=30 at=0,0 through", { fresh: true })); await idle();
    await ev(() => { const st = H3PushPull.state; window.PPSolid.paint(); H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === st.M.solids[0].gid).map((F) => F.id) }); }); await p.waitForTimeout(600);
    const has = await ev(() => !![...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "📐 Drawing"));
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 30000 }), ev(() => { [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "📐 Drawing").click(); const it = [...document.querySelectorAll(".ppmenu div")].find((x) => /^\.svg/.test(x.textContent)); if (it) it.click(); })]);   // 3.315.0: the button opens .svg / .pdf / .dxf
    const file = "/tmp/pp3207-ui.svg"; await dl.saveAs(file);
    const svg = require("fs").readFileSync(file, "utf8");
    check("the solid's panel ▸ 📐 Drawing = a download \"" + dl.suggestedFilename() + "\": A3, FRONT / TOP / RIGHT / ISOMETRIC, 120 / 80 / 40, ⌀ 30, dashed hidden lines, scale 1:1",
      has && /^b 1 drawing\.svg$/.test(dl.suggestedFilename()) && /width="420mm"/.test(svg) && ["FRONT", "TOP", "RIGHT", "ISOMETRIC"].every((t) => svg.includes(">" + t)) && ["120", "80", "40"].every((t) => svg.includes(">" + t + "</text>")) && />⌀ 30</.test(svg) && /class="hid"/.test(svg) && /SCALE 1:1/.test(svg), { has, name: dl.suggestedFilename(), len: svg.length });
    const msg = await ev(() => document.getElementById("ppMsg").textContent);
    check("the status line says what was saved", /📐 b 1 drawing\.svg - front \/ top \/ right \+ iso( \([^)]*\))?, scale 1:1/.test(msg), msg);
    const pg = await b.newPage({ viewport: { width: 1588, height: 1123 } }); await pg.goto("file://" + file); await pg.waitForTimeout(300); await pg.screenshot({ path: "/tmp/pp3207-ui.png" }); await pg.close();
    const btn = await ev(() => { const x = [...document.querySelectorAll("#pushpulldock button")].find((y) => /^⤓ Export/.test(y.textContent.trim())); if (x) { x.click(); return true; } return false; });
    await p.waitForTimeout(800);
    const [dl2] = await Promise.all([p.waitForEvent("download", { timeout: 30000 }), ev(() => { const it = [...document.querySelectorAll(".ppmenu *")].find((x) => /^\.svg drawing/.test(x.textContent.trim()) && x.children.length === 0); it.click(); })]);
    const f2 = "/tmp/pp3207-ui2.svg"; await dl2.saveAs(f2); const svg2 = require("fs").readFileSync(f2, "utf8");
    check("⤓ Export ▾ ▸ .svg drawing = the whole model: a sheet with the same sizes", btn && /drawing\.svg$/.test(dl2.suggestedFilename()) && ["120", "80", "40"].every((t) => svg2.includes(">" + t + "</text>")) && />⌀ 30</.test(svg2), dl2.suggestedFilename());
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
