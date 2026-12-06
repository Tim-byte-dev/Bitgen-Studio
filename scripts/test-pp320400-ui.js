#!/usr/bin/env node
/* bitGen Studio 3.204.0 against the RUNNING app: ⤓ Export ▸ .3mf. A 100 × 60 × 20 mm box built by script, the Sketcher's
 * ⤓ Export ▾ menu ▸ ".3mf (millimetres, colours - 3D printing)" = a download pp_<model>.3mf that Python's zipfile reads: the
 * model in millimetres, 100 × 60 × 20, a closed body. */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await ev(() => window.PPAiBuild.run("b = box w=100 d=60 h=20 at=0,0,0", { fresh: true })); await p.waitForTimeout(500);
    const btn = await ev(() => { const b = [...document.querySelectorAll("#pushpulldock button")].find((x) => /^⤓ Export/.test(x.textContent.trim())); if (b) { b.click(); return true; } return false; });
    await p.waitForTimeout(800);
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 15000 }), ev(() => { const it = [...document.querySelectorAll(".ppmenu *")].find((x) => /^\.3mf \(millimetres/.test(x.textContent.trim()) && x.children.length === 0); it.click(); })]);
    const file = "/tmp/pp3204-ui.3mf"; await dl.saveAs(file);
    const py = require("child_process").spawnSync("python3", ["-I", "-c", "import zipfile,sys,json,xml.etree.ElementTree as ET\nz=zipfile.ZipFile(sys.argv[1]);m=ET.fromstring(z.read('3D/3dmodel.model'));ns={'m':'http://schemas.microsoft.com/3dmanufacturing/core/2015/02'}\nvs=[[float(v.get(k)) for k in 'xyz'] for v in m.iterfind('.//m:vertex',ns)]\nts=[(int(t.get('v1')),int(t.get('v2')),int(t.get('v3'))) for t in m.iterfind('.//m:triangle',ns)]\ne={}\nfor a,b,c in ts:\n  for x in ((a,b),(b,c),(c,a)): k=tuple(sorted(x)); e[k]=e.get(k,0)+1\nprint(json.dumps({'bad':z.testzip(),'unit':m.get('unit'),'size':[round(max(v[i] for v in vs)-min(v[i] for v in vs),3) for i in range(3)],'closed':all(n==2 for n in e.values()),'nt':len(ts)}))", file], { encoding: "utf8" });
    let r = null; try { r = JSON.parse(py.stdout); } catch (e) { r = { err: py.stderr }; }
    check("⤓ Export ▾ ▸ .3mf = a download " + dl.suggestedFilename() + ": a good zip, millimetres, 100 × 60 × 20, a closed body", btn && /^pp_.*\.3mf$/.test(dl.suggestedFilename()) && r && r.bad === null && r.unit === "millimeter" && r.size.join() === "100,60,20" && r.closed && r.nt >= 12, { btn, name: dl.suggestedFilename(), r });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
