#!/usr/bin/env node
/* bitGen Studio 3.316.0 against the RUNNING app (+ a real browser, OpenCascade in the page): the drawing's fixes - a ◼ box 200 × 100 × 80
 * with a ⌀ 40 ⊙ hole, NAMED 盒子 一号: 📐 Drawing ▸ .pdf = a download "盒子 一号 drawing.pdf" (the name's letters kept) with a CJK font of this
 * computer embedded (fontkit + GET /api/fonts/cjk: /F3 Type0, ToUnicode 盒 = 76D2), the busy pill while it worked, the message says
 * which font; with the ✂ slider through the hole the .svg's A-A line = a chain + thick ends + arrows + A. Kept: /tmp/pp3316.pdf. */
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
  // a UTF-8 locale: Chromium on Linux turns a download name it cannot write in the locale (盒子 …) into "download"
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], env: Object.assign({}, process.env, { LANG: "C.UTF-8", LC_ALL: "C.UTF-8" }) });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(400); };
  const answer = async (text) => { await p.waitForSelector(".ppask input", { timeout: 10000 }); await p.fill(".ppask input", text); await p.click(".ppask .r button:last-child"); await p.waitForTimeout(400); };
  const box = (i) => ev((i) => { const M = H3PushPull.state.M, so = M.solids[i], vs = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((k) => vs.add(k)); }); const b = window.PPGeo.bbox(M, [...vs]); return { min: b.min.map((x) => +x.toFixed(4)), max: b.max.map((x) => +x.toFixed(4)) }; }, i);
  const row = (key) => ev((key) => { const r = [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === key); return r ? r.textContent : null; }, key);
  const clickIn = (key, act) => ev(([key, act]) => { const r = [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === key); const t = act ? r.querySelector(`[data-act="${act}"]`) : r.querySelector(".olab"); t.click(); }, [key, act]);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPDrawing && window.PPDrawing.sectionOf && window.PPSection && window.PPPrim, null, { timeout: 60000 });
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
    await ev((sid) => window.PPSolid.addFeat(sid, { type: "hole", dia: "40", depth: "0", thru: true, pts: [{ p: [0, 0, 80], n: [0, 0, 1] }] }), sid); await idle();
    await ev(() => { const so = H3PushPull.state.M.solids[0]; so.name = "盒子 一号"; window.__tasks = []; const t0 = window.H3Busy.task; window.H3Busy.task = (w, p) => { window.__tasks.push(w); return t0(w, p); }; });
    const list = await ev(() => fetch("/api/fonts/cjk/list?lang=zh").then((r) => r.json()));
    check("GET /api/fonts/cjk/list: this computer's Chinese / Japanese fonts, best first", Array.isArray(list.files) && list.files.length > 0 && list.files[0].i === 0, list);
    const [dl, ret] = await Promise.all([p.waitForEvent("download", { timeout: 120000 }), ev(() => Promise.resolve(window.PPDrawing.save([H3PushPull.state.M.solids[0]], null, "pdf")).then((d) => (d ? d.length : 0)))]);
    const buf = require("fs").readFileSync(await dl.path()), ps = buf.toString("latin1"); require("fs").writeFileSync("/tmp/pp3316.pdf", buf);
    const msg = await ev(() => document.getElementById("ppMsg").textContent), tasks = await ev(() => window.__tasks);
    check("📐 Drawing ▸ .pdf of 盒子 一号 = \"" + dl.suggestedFilename() + "\" (its letters kept), a CJK font embedded (/F3 Type0, the glyphs' ToUnicode 盒 = 76D2)",
      dl.suggestedFilename() === "盒子 一号 drawing.pdf" && ret === buf.length && /\/F3 7 0 R/.test(ps) && /\/Subtype \/Type0 \/BaseFont \/BGDRAW\+/.test(ps) && /<\w{4}> <76D2>/.test(ps) && /\/Title <FEFF76D25B5000204E0053F7>/.test(ps), { name: dl.suggestedFilename(), ret, len: buf.length });
    check("…the busy pill while it worked, the message names the font", tasks.some((t) => /Embedding a Chinese \/ Japanese font/.test(t)) && /embedded for the Chinese \/ Japanese text/.test(msg), { tasks, msg });
    const mid = await ev(() => { const M = H3PushPull.state.M, so = M.solids[0], vs = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((k) => vs.add(k)); }); return window.PPGeo.bbox(M, [...vs]).center; });
    await ev((y) => window.PPSection.set({ mode: "one", axis: "y", lo: y, hi: null }), mid[1]); await p.waitForTimeout(800);
    const svg = await ev(() => { const so = H3PushPull.state.M.solids[0]; let t = null; const a0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; try { t = window.PPDrawing.save([so], null, "svg"); } finally { HTMLAnchorElement.prototype.click = a0; } return t; });
    check("the ✂ slider through the hole: the A-A line = a thin chain + two thick ends with arrows and A (outside the dimensions)", /<g class="cutline"><line class="cpc"[^>]+\/>(<line class="cpe"[^>]+\/><line class="cpa"[^>]+\/><path class="cah" d="M[^"]+Z"\/><text[^>]*>A<\/text>){2}<\/g>/.test(svg || ""));
    await ev(() => window.PPSection.set({ mode: "one", lo: null, hi: null }));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
