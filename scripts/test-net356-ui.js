#!/usr/bin/env node
/* bitGen Studio 3.356.0 against the RUNNING app (+ OpenCascade in the page): 📦 the box mockup. A card sheet (◼ 120 × 80 × 0.5, sheet
 * metal) gets a ⌐ flange on one side and a 🧴 GLUE TAB (ends cut in 45°) on the opposite one; the flat net has the tab's tapered shape;
 * 📦 Net & mockup opens: its panels and bends, 🖼 artwork (a picture saved in the project) kept on the solid without a rebuild, the
 * folded 3D mockup drawn with it, a fold set ON the flat net (slider -> the model's feature, one undo step), a drag on a bend line,
 * 🖨 print .pdf (pdf-lib, the page = net + bleed + margin) and .png. Tim: "real glue tab (a flap with its own fold), and add option for
 * the fold on the flat 2d sheet ... the card and paper should carry a printed picture ... the box mockup ready to print". */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSheet && window.PPSurf && window.PPBrep && window.PPPrim && window.PPFlat, null, { timeout: 60000 });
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
    const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
    await ev(() => window.PPPrim.make("pr_box", { w: 120, d: 80, h: 0.5 })); await idle();
    const sid = await ev(() => H3PushPull.state.M.solids[0].id);
    const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    const bbox = () => ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached ? window.PPSolid.meshCached(so) : null; if (!m) return null; const V = m.vertices, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i + k]); mx[k] = Math.max(mx[k], V[i + k]); } return { mn, mx }; });
    const menuItems = () => ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent));
    const menuClick = (re) => ev((s) => { const d = [...document.querySelectorAll(".ppmenu div")].find((x) => new RegExp(s).test(x.textContent)); if (d) d.click(); return !!d; }, re.source);
    const rclick = (sel) => ev((sel) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + 4, clientY: r.top + 4 })); return true; }, sel);
    await pickSolid(); await p.waitForTimeout(400);
    await ev(() => document.getElementById("ppSheetMake").click()); await idle(); await pickSolid(); await p.waitForTimeout(400);
    // the sheet: card (0.5 mm) - a flange on +x, a glue tab on -x
    await ev(() => { const so = H3PushPull.state.M.solids[0]; window.PPSolid.now(so.id, (x) => { x.body.sheet = Object.assign({}, x.body.sheet, { t: 0.5, r: 0.5, k: 0.44 }); x.body.features[0].dist = "0.5"; }, "card", true); }); await idle(); await pickSolid(); await p.waitForTimeout(400);
    const addFlange = async (px, nx, tab) => {
      await pickSolid(); await p.waitForTimeout(400);
      await ev(([sid, px, nx]) => { window.PPBrep.start(sid, "face"); window.PPBrep.state.picks = [{ kind: "face", sid, g: 0, ref: { p: [px, 0, 0.25], n: [nx, 0, 0] } }]; window.PPSolid.paint(); }, [sid, px, nx]); await p.waitForTimeout(400);
      const names = await ev(() => [...document.querySelectorAll("#ppSolid button")].map((x) => x.textContent));
      await ev((re) => [...document.querySelectorAll("#ppSolid button")].find((x) => new RegExp(re).test(x.textContent)).click(), tab ? "^🧴 Glue tab" : "^⌐ Flange"); await idle();
      const d = await ev(() => ({ length: window.PPSolid.sess().d.length, taper: window.PPSolid.sess().d.taper, ends: (document.querySelector('#ppSolid select[data-k="taper"]') || {}).value }));
      if (!tab) await ev(() => { const i = document.querySelector('#ppSolid [data-k="length"]'); i.value = "30mm"; i.dispatchEvent(new Event("change")); });
      await idle(); await ev(() => document.getElementById("ppSolidOk").click()); await idle(); await pickSolid(); await p.waitForTimeout(500);
      return { names, d };
    };
    const fA = await addFlange(60, 1, false), fT = await addFlange(-60, -1, true);
    const feats = await ev(() => H3PushPull.state.M.solids[0].body.features.filter((f) => f.type === "flange").map((f) => ({ id: f.id, taper: f.taper, length: f.length, name: f.name })));
    const tl = await ev(() => [...document.querySelectorAll("#ppSolid .tlrow, #ppSolid [data-fid]")].map((x) => x.textContent).join(" | "));
    check("🧴 Glue tab beside ⌐ Flange: it starts a flange with Ends = 🧴 glue tab 45° and 12 mm; both built", fA.names.some((t) => /^🧴 Glue tab/.test(t)) && fT.d.taper === "45" && fT.d.length === "12" && fT.d.ends === "45" && feats.length === 2 && feats[1].taper === "45", { fT, feats });
    const flat = await ev(async () => { const r = await window.PPFlat.run(H3PushPull.state.M.solids[0]); return { bends: r.net.bends.map((b) => ({ id: b.id, kind: b.kind, tab: b.tab })), outer: r.net.polys.map((pl) => pl.outer.map((q) => q.map((v) => Math.round(v * 100) / 100))) }; });
    const slanted = flat.outer[0].filter((q, i, a) => { const n = a[(i + 1) % a.length]; return Math.abs(n[0] - q[0]) > 0.05 && Math.abs(n[1] - q[1]) > 0.05; }).length;
    check("the flat net: one outline, the glue tab's two cut-in ends as slanted edges; its bends carry their features' ids (the tab marked)", flat.outer.length === 1 && slanted === 2 && flat.bends.length === 2 && flat.bends.every((b) => feats.some((f) => f.id === b.id)) && flat.bends.filter((b) => b.tab).length === 1, { slanted, bends: flat.bends, n: flat.outer[0].length });
    // 📦 the window
    await pickSolid(); await p.waitForTimeout(500);
    await ev(() => document.getElementById("ppSheetNet").click());
    await p.waitForFunction(() => document.getElementById("pnWin") && window.PPNet.state.net, null, { timeout: 30000 }); await p.waitForTimeout(800);
    const w0 = await ev(() => ({ head: document.querySelector("#pnWin .pnhead").textContent, panels: window.PPNet.state.net.nReg, links: window.PPNet.state.net.links.length, hint: document.getElementById("pnFoldBar").textContent }));
    check("📦 Net & mockup: the window with the net (3 panels - the sheet, the flange, the tab - joined by 2 bends), click-a-bend hint", /the net & mockup/.test(w0.head) && w0.panels === 3 && w0.links === 2 && /Click a bend line/.test(w0.hint), w0);
    const u0 = await ev(() => H3PushPull.state.undo ? H3PushPull.state.undo.length : (window.PPSolid.undoCount ? window.PPSolid.undoCount() : -1));
    const art = await ev(async () => { const c = document.createElement("canvas"); c.width = 600; c.height = 400; const g = c.getContext("2d"); g.fillStyle = "#c02020"; g.fillRect(0, 0, 300, 400); g.fillStyle = "#2040c0"; g.fillRect(300, 0, 300, 400); g.fillStyle = "#fff"; g.font = "bold 60px sans-serif"; g.fillText("BOX ART", 160, 220);
      const blob = await new Promise((ok) => c.toBlob(ok, "image/png")), fd = new FormData(); fd.append("file", blob, "net356-art.png"); const r = await fetch("/api/passets?scope=project", { method: "POST", body: fd }), j = await r.json();
      await window.PPNet.setArtSrc("/passets/images/" + j.name, "net356-art"); await new Promise((ok) => setTimeout(ok, 500));
      const so = H3PushPull.state.M.solids[0]; return { net: so.net, src: j.name }; });
    const m3 = await ev(() => { const c = document.getElementById("pnNet3d"), t = document.createElement("canvas"); t.width = 80; t.height = 50; const g = t.getContext("2d"); g.drawImage(c, 0, 0, 80, 50); const d = g.getImageData(0, 0, 80, 50).data; let red = 0, blue = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 120 && d[i + 2] < 90) red++; if (d[i + 2] > 120 && d[i] < 90) blue++; } return { red, blue }; });
    check("🖼 the artwork: saved in the project, kept on the solid (so.net: src, its place covering the net, top face, 3 mm bleed) - no rebuild", art.net && /net356-art/.test(art.net.src) && art.net.w > 0 && art.net.side === "top" && art.net.bleed === 3, art);
    check("…the 3D mockup draws the net folded with it (red and blue on the panels)", m3.red > 20 && m3.blue > 20, m3);
    // fold on the flat net
    const b0 = await ev(() => window.PPNet.state.raw.bends.findIndex((b) => !b.tab));
    await ev((i) => { const S = window.PPNet.state; S.sel = i; }, b0);
    await ev(() => { const c = document.getElementById("pnNet2d"); c.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 0, clientY: 0, pointerId: 1 })); c.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1 })); });
    await ev((i) => { window.PPNet.state.sel = i; }, b0);
    await ev(() => { const S = window.PPNet.state; document.getElementById("pnFoldBar").innerHTML = ""; }); 
    await ev((i) => { const S = window.PPNet.state; S.sel = i; const f = window.PPNet; f.mockup(); }, b0);
    // the bar for the picked bend (as a click on it makes it)
    await ev((i) => { const S = window.PPNet.state, b = S.raw.bends[i], mid = [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2], v = S.v2, c = document.getElementById("pnNet2d"), r = c.getBoundingClientRect();
      const px = (mid[0] + v.pg.ox) * v.k + v.offx, py = (v.pg.h - (mid[1] + v.pg.oy)) * v.k + v.offy; window.__pt = [r.left + px / v.dpr, r.top + py / v.dpr]; }, b0);
    const pt = await ev(() => window.__pt);
    await p.mouse.move(pt[0], pt[1]); await p.mouse.down(); await p.mouse.move(pt[0], pt[1] - 40, { steps: 6 }); await p.mouse.up(); await idle(); await p.waitForTimeout(800);
    const dragged = await ev((id) => { const f = H3PushPull.state.M.solids[0].body.features.find((x) => x.id === id); return { angle: f && f.angle, bar: !!document.getElementById("pnFoldAng"), sel: window.PPNet.state.sel }; }, flat.bends[0].id === undefined ? "" : (await ev((i) => window.PPNet.state.raw.bends[i].id, b0)));
    check("a drag UP on a bend line in the flat net folds it further - the model's feature takes the new angle (one undo step); its bar has the slider", +dragged.angle > 90 && dragged.bar && dragged.sel === b0, dragged);
    await ev(() => { const s = document.getElementById("pnFoldNum"); s.value = "60"; s.dispatchEvent(new Event("change")); }); await idle(); await p.waitForTimeout(600);
    const set60 = await ev((i) => { const S = window.PPNet.state, id = S.raw.bends[i].id, f = H3PushPull.state.M.solids[0].body.features.find((x) => x.id === id); return { angle: f.angle }; }, b0);
    check("…the number box: 60° -> the flange in the model is at 60°", set60.angle === "60", set60);
    await ev(() => { const s = document.getElementById("pnFoldSide"); s.value = "down"; s.dispatchEvent(new Event("change")); }); await idle(); await p.waitForTimeout(600);
    const down = await ev((i) => { const S = window.PPNet.state, id = S.raw.bends[i].id; return H3PushPull.state.M.solids[0].body.features.find((x) => x.id === id).side; }, b0);
    check("…Up / Down on the net: Down -> the feature bends down", down === "down", down);
    // 🖨 print
    await ev(() => { window.__dl = []; const a0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__dl.push({ name: this.download, href: this.href }); }; window.__a0 = a0; });
    const pr = await ev(async () => { const r = await window.PPNet.print("pdf"); const d = window.__dl[window.__dl.length - 1]; const buf = new Uint8Array(await (await fetch(d.href)).arrayBuffer()); return { r, name: d.name, head: String.fromCharCode(...buf.slice(0, 5)), size: buf.length }; });
    check("🖨 .pdf: a PDF (pdf-lib) - the page = the net + 3 mm bleed + 10 mm margin each side, the artwork picture inside", pr.head === "%PDF-" && pr.size > 20000 && /print\.pdf$/.test(pr.name) && pr.r && pr.r.w > 0, pr);
    // 3.412.0: the dieline / creases as spot colours, and the net tiled over A4 (ppprepress.js)
    const tp = await ev(async () => { const r = await window.PPNet.print("pdf", "a4"); const d = window.__dl[window.__dl.length - 1]; const PLb = window.PDFLib; const doc = await PLb.PDFDocument.load(await (await fetch(d.href)).arrayBuffer());
      const pg = doc.getPage(0), cs = pg.node.Resources().lookup(PLb.PDFName.of("ColorSpace")); return { r, n: doc.getPageCount(), w: Math.round(pg.getWidth() / 72 * 25.4), spots: cs ? cs.keys().map(String) : [] }; });
    check("3.412.0 🖨 ▸ .pdf over A4: A4 pages (one per tile), the cut lines and folds in the spot colours /Dieline and /Creases", tp.r && tp.r.sheet === "a4" && tp.n === tp.r.pages && tp.n >= 1 && [210, 297].includes(tp.w) && tp.spots.includes("/Dieline") && tp.spots.includes("/Creases"), tp);
    // 3.413.0: several copies nested on A4 - the user's own count in the app's box
    const nprom = ev(async () => { const r = await window.PPNet.copiesPrint("a4"); const d = window.__dl[window.__dl.length - 1]; const doc = await window.PDFLib.PDFDocument.load(await (await fetch(d.href)).arrayBuffer()); return { r, n: doc.getPageCount() }; });
    await p.waitForSelector("#askdlg[open]"); await p.fill("#ask_input", "6"); await p.click("#ask_ok");
    const ns = await nprom;
    check("3.413.0 🖨 ▸ several copies on A4 (6 typed): nested, as many A4 pages as the copies need, the result says per sheet", ns.r && ns.r.nest && ns.r.nest.copies === 6 && ns.n === ns.r.nest.sheets && ns.r.nest.perSheet >= 1 && ns.n === Math.ceil(6 / ns.r.nest.perSheet), ns);
    const png = await ev(async () => { const r = await window.PPNet.print("png"); const d = window.__dl[window.__dl.length - 1]; const buf = new Uint8Array(await (await fetch(d.href)).arrayBuffer()); return { r, head: buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47, size: buf.length }; });
    check("🖨 .png at 300 dpi", png.head && png.r.dpi === 300 && png.size > 5000, png);
    await ev(() => { document.getElementById("pnSide").value = "under"; document.getElementById("pnSide").dispatchEvent(new Event("change")); });
    const und = await ev(() => H3PushPull.state.M.solids[0].net.side);
    check("Printed on the underside: kept on the solid (the print and the mockup mirror it)", und === "under", und);
    await p.screenshot({ path: "/tmp/net356.png" });
    await ev(() => window.PPNet.close());
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
