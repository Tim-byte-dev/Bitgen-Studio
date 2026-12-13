#!/usr/bin/env node
/* bitGen Studio 3.357.0 against the RUNNING app (+ OpenCascade): 📦 a box designed in the image editor. The 3.356 card box (a flange and a
 * glue tab) -> 📦 Net & mockup -> 🎨 Design in the image editor: a two-page document (Outside / Inside) at the net's exact size + bleed and
 * its dpi, a locked ✂ dieline control layer on each, the split-view 📦 box preview beside the canvas (open ↔ closed, orbit), a click on a
 * face of the box selects that panel on its page, a change on a page reaches the preview, 📤 Put on the box -> both faces on the solid and
 * a two-sided print. Tim: "allow user the send flat box to image editor with the exact dimensions ... split the view in image-editor ...
 * when user clicks a face on the box , select that face in the image editor flat image - both sides of the box can be edited." */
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

    // 🎨 to the image editor
    await ev(() => { localStorage.removeItem("h3.dockmax.off"); document.getElementById("pnDesign").click(); });
    await p.waitForFunction(() => { const E = window.imageEditorInstance && window.imageEditorInstance.E; return E && E.S.boxNet && E.boxView.state.pane && E.boxView.state.three; }, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const d0 = await ev(() => { const E = imageEditorInstance.E, S = E.S, bx = S.boxNet, pp = S.pages; const px = PCPages.pagePx(PCPages.cleanPage({ preset: "Custom", wmm: bx.pg.w, hmm: bx.pg.h, dpi: bx.dpi }));
      return { w: S.w, h: S.h, px, dpi: bx.dpi, pgw: bx.pg.w, pgh: bx.pg.h, pages: pp.list.map((x) => x.name), cur: pp.cur, outside: bx.outside, layers: S.layers.map((L) => ({ n: L.name, c: !!L.control, lock: !!(L.locks && L.locks.all) })), pane: !!document.querySelector("#pcBoxPane canvas") }; });
    const box356 = await ev(() => { const r = window.PPNet.state.raw.polys; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; r.forEach((pl) => pl.outer.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); })); return [x1 - x0, y1 - y0]; });
    check("🎨 Design in the image editor: a document at the net's exact size + 3 mm bleed a side, at its dpi (300), its px = the page's", Math.abs(d0.pgw - box356[0] - 6) < 1e-6 && Math.abs(d0.pgh - box356[1] - 6) < 1e-6 && d0.dpi === 300 && d0.w === d0.px.w && d0.h === d0.px.h, { d0, box356 });
    check("…two pages, Outside first then Inside (the folded-up card: the underside is outside), each with a locked ✂ Dieline CONTROL layer over its artwork", d0.pages.length === 2 && /^Outside - the underside/.test(d0.pages[0]) && /^Inside - the top face/.test(d0.pages[1]) && d0.outside === "under" && d0.layers.length === 3 && d0.layers[2].c && d0.layers[2].lock && /Dieline/.test(d0.layers[2].n) && d0.layers[1].c && /Panels/.test(d0.layers[1].n), d0);
    check("…the 📦 box preview opened beside the canvas (split view) - 3.358.0: or floating over it when the editor is narrow", d0.pane && await ev(() => { const a = document.getElementById("pcBoxPane").getBoundingClientRect(), s = imageEditorInstance.E.stage.getBoundingClientRect(), fl = imageEditorInstance.E.boxView.state.float; return fl ? a.width >= 200 && a.height >= 180 : a.width > 110 && a.left >= s.right - 2; }));
    const flatDie = await ev(() => { const E = imageEditorInstance.E, f = E.flatten(), g = f.getContext("2d"), bx = E.S.boxNet, q = PCBoxView.toPx(bx.bends[0].a, "under", bx.pg, bx.kx, bx.ky); const d = g.getImageData(Math.round(q[0]), Math.round(q[1]), 1, 1).data; return [...d]; });
    check("…the dieline does not print: the flattened page has the stock colour on a fold line", flatDie[2] < 240 && Math.abs(flatDie[0] - 0xf4) < 6, flatDie);
    // a click on each face of the box
    const find = (face) => ev((face) => { const E = imageEditorInstance.E, c = document.querySelector("#pcBoxPane canvas"), r = c.getBoundingClientRect();
      for (let y = 0.15; y < 0.9; y += 0.05) for (let x = 0.15; x < 0.9; x += 0.05) { const cx = r.left + r.width * x, cy = r.top + r.height * y, h = E.boxView.hitAt(cx, cy);
        // well inside a panel: the hits 6 px around agree (not an edge two panels share)
        if (h && h.face === face && [[6, 0], [-6, 0], [0, 6], [0, -6]].every(([a, b]) => { const k = E.boxView.hitAt(cx + a, cy + b); return k && k.face === face && k.region === h.region; })) return { cx, cy, h }; } return null; }, face);
    const turnTo = (rx, rz) => ev(([rx, rz]) => { const t = imageEditorInstance.E.boxView.state.three; t.rx = rx; t.rz = rz; }, [rx, rz]);
    const findAny = async (face) => { for (const v of [[-0.95, 0.55], [-1.9, 2.2], [-0.5, 3.6], [-2.6, 0.9], [-1.4, 4.4]]) { await turnTo(v[0], v[1]); const h = await find(face); if (h) return h; } return null; };
    const ht = await findAny("top");
    check("the preview can be hit on the inside of the box", !!ht, ht);
    await p.mouse.click(ht.cx, ht.cy); await p.waitForTimeout(600);
    const s1 = await ev(() => { const E = imageEditorInstance.E, S = E.S; return { cur: S.pages.cur, sel: S.selCount, pick: E.boxView.state.lastPick, face: E.boxView.faceOfPage(), undo: S.undo.length, lastUndo: (S.undo[S.undo.length - 1] || {}).label }; });
    check("a click on an INSIDE face: the Inside page comes to the front with that panel selected (one undo step)", s1.cur === 1 && s1.face === "top" && s1.sel > 1000 && s1.pick && s1.pick.face === "top" && s1.pick.region === ht.h.region, s1);
    const hu = await findAny("under");
    check("…and on the outside", !!hu, hu);
    await p.mouse.click(hu.cx, hu.cy); await p.waitForTimeout(600);
    const s2 = await ev(() => { const E = imageEditorInstance.E, S = E.S; return { cur: S.pages.cur, sel: S.selCount, pick: E.boxView.state.lastPick, face: E.boxView.faceOfPage() }; });
    check("…an OUTSIDE face: back to the Outside page, that panel selected", s2.cur === 0 && s2.face === "under" && s2.sel > 1000 && s2.pick.face === "under" && s2.pick.region === hu.h.region, s2);
    const orbit = await ev(() => { const t = imageEditorInstance.E.boxView.state.three; return [t.rx, t.rz]; });
    const c3 = await ev(() => { const r = document.querySelector("#pcBoxPane canvas").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await p.mouse.move(c3[0], c3[1]); await p.mouse.down(); await p.mouse.move(c3[0] + 80, c3[1] + 30, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
    const orbit2 = await ev(() => { const E = imageEditorInstance.E, t = E.boxView.state.three; return { rx: t.rx, rz: t.rz, cur: E.S.pages.cur, pick: E.boxView.state.lastPick }; });
    check("a drag on the preview orbits it (and selects nothing new)", Math.abs(orbit2.rz - orbit[1]) > 0.5 && orbit2.pick.region === hu.h.region, { orbit, orbit2 });
    // paint the selected outside panel red -> the preview's outside texture follows
    await ev(() => { const E = imageEditorInstance.E, S = E.S; E.structOp("paint the panel red", () => { const g = S.layers[0].canvas.getContext("2d"), id = g.getImageData(0, 0, S.w, S.h); for (let i = 0; i < S.sel.length; i++) if (S.sel[i]) { id.data[i * 4] = 220; id.data[i * 4 + 1] = 20; id.data[i * 4 + 2] = 20; id.data[i * 4 + 3] = 255; } g.putImageData(id, 0, 0); }); });
    await p.waitForTimeout(1500);
    const tex = await ev(() => { const E = imageEditorInstance.E, c = E.boxView.state.cache.under, g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data; let red = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 60) red++; return { red, w: c.width }; });
    check("a change on the Outside page reaches the preview a moment later (its texture: the painted panel)", tex.red > 500, tex);
    await ev(() => { const r = imageEditorInstance.E.boxView.state.pane.querySelector(".pcbxfrac"); r.value = "0"; r.dispatchEvent(new Event("input")); }); await p.waitForTimeout(300);
    const flatZ = await ev(() => { const t = imageEditorInstance.E.boxView.state.three, g = t.grp.children[0].geometry; g.computeBoundingBox(); return [g.boundingBox.min.z, g.boundingBox.max.z]; });
    await ev(() => { const r = imageEditorInstance.E.boxView.state.pane.querySelector(".pcbxfrac"); r.value = "100"; r.dispatchEvent(new Event("input")); }); await p.waitForTimeout(300);
    const shutZ = await ev(() => { const t = imageEditorInstance.E.boxView.state.three, g = t.grp.children[0].geometry; g.computeBoundingBox(); return [g.boundingBox.min.z, g.boundingBox.max.z]; });
    check("Open ↔ Closed: open = the flat net (z 0), closed = folded up", Math.abs(flatZ[0]) < 1e-3 && Math.abs(flatZ[1]) < 1e-3 && shutZ[1] - shutZ[0] > 10, { flatZ, shutZ });
    await p.screenshot({ path: "/tmp/boxview357.png" });
    // 📤 back onto the solid
    await ev(() => imageEditorInstance.E.boxView.state.pane.querySelector(".pcbxsend").click());
    await p.waitForFunction(() => { const n = H3PushPull.state.M.solids[0].net; return n && n.faces && n.faces.top && n.faces.under; }, null, { timeout: 30000 }); await p.waitForTimeout(1200);
    const gone = await ev(() => !document.getElementById("pnWin"));
    await ev(() => window.PPNet.open(H3PushPull.state.M.solids[0])); await p.waitForFunction(() => document.getElementById("pnWin") && window.PPNet.state.net, null, { timeout: 30000 }); await p.waitForTimeout(1200);
    const back = await ev(() => ({ net: H3PushPull.state.M.solids[0].net, faces: !!(window.PPNet.state.faces && window.PPNet.state.faces.under) }));
    check("🎨 closed the 📦 window (it sits over the page) and un-maximized the Sketcher, so the image editor is seen", gone && await ev(() => !document.getElementById("pushpulldock").classList.contains("maxed")));
    check("📤 Put on the box: both pages (no dieline) saved in the project and kept on the solid (so.net.faces), the 📦 window shows them", /^\/passets\/images\/.*outside/.test(back.net.faces.under) && /^\/passets\/images\/.*inside/.test(back.net.faces.top) && back.faces && back.net.bleed === 3, back.net);
    const m3b = await ev(() => { window.PPNet.mockup(); const c = window.PPNet.state.three.tex.under.image, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let red = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 60 && d[i + 2] < 60) red++; const t = window.PPNet.state.three.tex.top.image.getContext("2d").getImageData(0, 0, 50, 50).data; return { red, topRed: t[0] > 180 && t[1] < 60 }; });
    check("…the 📦 mockup's underside (the outside) carries the outside page - the painted red panel; the top face (inside) does not", m3b.red > 500 && !m3b.topRed, m3b);
    await ev(() => { window.__dl = []; HTMLAnchorElement.prototype.click = function () { window.__dl.push({ name: this.download, href: this.href }); }; });
    const pr = await ev(async () => { const r = await window.PPNet.print("pdf"); const d = window.__dl[window.__dl.length - 1]; const buf = new Uint8Array(await (await fetch(d.href)).arrayBuffer()); const doc = await PDFLib.PDFDocument.load(buf); return { r, pages: doc.getPageCount(), name: d.name }; });
    check("🖨 the print sheet has two sides now: the outside page, then the inside", pr.pages === 2 && pr.r.pages === 2, pr);
    const png2 = await ev(async () => { window.__dl = []; await window.PPNet.print("png"); return window.__dl.map((d) => d.name); });
    check("….png: one picture per side (outside, inside)", png2.length === 2 && /outside\.png$/.test(png2[0]) && /inside\.png$/.test(png2[1]), png2);
    await ev(() => window.PPNet.close());
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
