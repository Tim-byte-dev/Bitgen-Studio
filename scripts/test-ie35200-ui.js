#!/usr/bin/env node
/* bitGen Studio 3.52.0 against the RUNNING app (+ a real browser): ✨ Relight (lights put and dragged on the canvas with
 * the real mouse, the quick shape, the AI depth through the route - the Download / Cancel box when it is missing, a
 * stand-in depth when it is there - Apply = a Relight layer, one undo) and the ☼ Light adjustment layer's AI half
 * (✨ Auto, ✨ Subject / ✨ Background / ⬜ Everywhere with a stand-in subject, Layer ▸ ✨ Light on the Subject…).
 * No Playwright = SKIP. */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.relight && window.imageEditorInstance.E.lightAI, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const scr = async (x, y) => { const r = await ev(() => { const E = window.imageEditorInstance.E, b = document.getElementById("ieCanvas").getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, W: E.S.w, H: E.S.h }; }); return [r.l + (x + 0.5) * r.w / r.W, r.t + (y + 0.5) * r.h / r.H]; };
    const lpx = (name, x, y) => ev(([n, x, y]) => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === n); return L ? Array.from(L.canvas.getContext("2d").getImageData(x, y, 1, 1).data) : null; }, [name, x, y]);
    // a grey picture with a lighter round thing in the middle
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(240, 160, "relight.png", (g) => { g.fillStyle = "#808080"; g.fillRect(0, 0, 240, 160); const gr = g.createRadialGradient(120, 80, 5, 120, 80, 50); gr.addColorStop(0, "#d0d0d0"); gr.addColorStop(1, "#909090"); g.fillStyle = gr; g.beginPath(); g.arc(120, 80, 50, 0, 7); g.fill(); }); E.setTool("move"); });

    /* ---- ✨ Relight: the command, the dialog, a light, the real mouse */
    const c0 = await ev(() => { const c = window.imageEditorInstance.E.ui.CMD.get("image.relight"); return !!(c && c.enabled()); });
    check("Image ▸ ✨ Relight… is there", c0);
    await ev(() => window.imageEditorInstance.E.ui.run ? window.imageEditorInstance.E.ui.run("image.relight") : window.imageEditorInstance.E.relight.open());
    await p.waitForTimeout(500);
    const o1 = await ev(() => { const E = window.imageEditorInstance.E, s = E.relight.state(); return s ? { dlg: !!document.getElementById("pcRelDlg"), depth: document.getElementById("prDepth").value, n: s.lights.length, pv: !!s.preview, tabs: document.querySelectorAll("#prTabs [data-li]").length } : null; });
    check("the dialog: ⚡ Quick shape to start (nothing downloaded unasked), one light, a live preview", o1 && o1.dlg && o1.depth === "quick" && o1.n === 1 && o1.pv && o1.tabs === 1, o1);
    const [ax, ay] = await scr(200, 40);
    await p.mouse.click(ax, ay); await p.waitForTimeout(250);
    const o2 = await ev(() => { const s = window.imageEditorInstance.E.relight.state(); return { n: s.lights.length, sel: s.sel, x: s.lights[1] && s.lights[1].x, y: s.lights[1] && s.lights[1].y, tool: window.imageEditorInstance.E.S.layers.length }; });
    check("a click on the picture puts a second light there (picked) - the tool underneath does not see the click", o2.n === 2 && o2.sel === 1 && Math.abs(o2.x - 200 / 240) < 0.03 && Math.abs(o2.y - 40 / 160) < 0.04 && o2.tool === 1, o2);
    const [bx, by] = await scr(60, 120);
    await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move(bx, by, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(250);
    const o3 = await ev(() => { const s = window.imageEditorInstance.E.relight.state(); return { n: s.lights.length, x: s.lights[1].x, y: s.lights[1].y }; });
    check("dragging its ring moves it (no new light)", o3.n === 2 && Math.abs(o3.x - 60 / 240) < 0.03 && Math.abs(o3.y - 120 / 160) < 0.04, o3);
    await p.click("#prDel"); await p.waitForTimeout(150);
    check("✕ removes the picked light", await ev(() => window.imageEditorInstance.E.relight.state().lights.length) === 1);

    /* ---- ✨ AI depth: missing = the Download / Cancel box (Cancel keeps ⚡ Quick) */
    const nd = await ev(async () => {
      const keep = window.H3NeedInstall.ensure, asked = []; window.H3NeedInstall.ensure = async (w, why) => { asked.push(w + "|" + why); return false; };
      const sel = document.getElementById("prDepth"); sel.value = "ai"; sel.dispatchEvent(new Event("change"));
      for (let i = 0; i < 40 && !asked.length; i++) await new Promise((ok) => setTimeout(ok, 100));
      await new Promise((ok) => setTimeout(ok, 300)); window.H3NeedInstall.ensure = keep;
      return { asked, depth: window.imageEditorInstance.E.relight.state().opts.depth, sel: sel.value };
    });
    check("✨ AI depth with the model missing: the server says so (409) and the Download / Cancel box asks for look_depth; Cancel = back to ⚡ Quick",
      nd.asked.length === 1 && /^look_depth\|✨ Relight/.test(nd.asked[0]) && nd.depth === "quick" && nd.sel === "quick", nd);
    // the model there: a stand-in depth answer (16 bits over R / G - nearer toward the bottom)
    const pngB64 = await ev(() => { const c = document.createElement("canvas"); c.width = 240; c.height = 160; const g = c.getContext("2d"), id = g.createImageData(240, 160); for (let y = 0; y < 160; y++) for (let x = 0; x < 240; x++) { const v = Math.round(y / 159 * 65535), i = (y * 240 + x) * 4; id.data[i] = v >> 8; id.data[i + 1] = v & 255; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); return c.toDataURL("image/png").split(",")[1]; });
    let depthCalls = 0;
    await p.route("**/api/imageedit/depth", (r) => { depthCalls++; r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from(pngB64, "base64") }); });
    const ai = await ev(async () => { const E = window.imageEditorInstance.E; const ok = await E.relight.setDepth("ai"); const s = E.relight.state(); return { ok, depth: s.opts.depth, w: s.ai && s.ai.w, top: s.ai && s.ai.D[5], bottom: s.ai && s.ai.D[s.ai.D.length - 5], sel: document.getElementById("prDepth").value }; });
    check("✨ AI depth there: the picture goes to /api/imageedit/depth and its 16-bit answer is the shape (nearer at the bottom)", ai.ok && depthCalls === 1 && ai.depth === "ai" && ai.w === 240 && ai.top < 0.02 && ai.bottom > 0.98 && ai.sel === "ai", ai);
    await p.unroute("**/api/imageedit/depth");

    /* ---- Apply: one light from the left -> the left brighter, a Relight layer on top, one undo */
    await ev(() => { const E = window.imageEditorInstance.E; E.relight.setDepth("quick"); E.relight.set({ dim: 60, shine: 0, shadows: false }); E.relight.setLights([{ x: 0.02, y: 0.5, color: "#ffffff", intensity: 150, height: 30, reach: 90 }]); });
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.click("#prOk"); await p.waitForTimeout(400);
    const ap = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; return { names: S.layers.map((l) => l.name), active: S.layers[S.active].name, u: S.undo.length, dlg: !!document.getElementById("pcRelDlg") }; });
    check("Apply: a 'Relight' layer on top, picked; one undo step; the dialog closes", ap.names.join() === "Background,Relight" && ap.active === "Relight" && ap.u === u0 + 1 && !ap.dlg, ap);
    const left = await lpx("Relight", 15, 80), right = await lpx("Relight", 225, 80), orig = await lpx("Background", 225, 80);
    check("the light from the left: the left side bright, the right side dimmed (its own light turned down 60 %)", left[0] > 170 && right[0] < orig[0] - 25 && left[3] === 255, { left, right, orig });
    await ev(() => document.getElementById("ieStage").focus());
    await p.keyboard.press("Control+z"); await p.waitForTimeout(200);
    check("one Ctrl+Z takes the Relight layer away", (await ev(() => window.imageEditorInstance.E.S.layers.map((l) => l.name))).join() === "Background");

    /* ---- the ☼ Light adjustment layer's AI half */
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(200, 120, "dark.png", (g) => { for (let x = 0; x < 200; x++) { const v = 10 + Math.round(x / 199 * 70); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 120); } }); E.newAdjust("light"); E.ui.props && E.ui.props(); });
    await p.waitForTimeout(300);
    const btn = await ev(() => ["ppLAuto", "ppLSub", "ppLBg", "ppLAll"].map((id) => !!document.getElementById(id)));
    check("a ☼ Light layer's Properties: ✨ Auto, ✨ Subject, ✨ Background, ⬜ Everywhere", btn.every(Boolean), btn);
    const med = () => ev(() => { const d = window.imageEditorInstance.E.flatten().getContext("2d").getImageData(0, 0, 200, 120).data, a = []; for (let i = 0; i < d.length; i += 16) a.push(d[i]); a.sort((x, y) => x - y); return a[a.length >> 1]; });
    const m0 = await med();
    await p.click("#ppLAuto"); await p.waitForTimeout(400);
    const au = await ev(() => { const L = window.imageEditorInstance.E.layer(); return Object.assign({}, L.adj.params); });
    const m1 = await med();
    check("✨ Auto: a dark picture gets more exposure and its middle tones come up to a natural brightness", au.exposure > 0.8 && m1 > m0 + 40 && m1 > 90 && m1 < 150, { au, m0, m1 });
    await ev(() => document.getElementById("ieStage").focus());
    await p.keyboard.press("Control+z"); await p.waitForTimeout(200);
    check("one Ctrl+Z puts the sliders back", await ev(() => window.imageEditorInstance.E.layer().adj.params.exposure) === 0);
    // ✨ Subject / Background / Everywhere with a stand-in subject (the left half)
    const sb = await ev(async () => {
      const E = window.imageEditorInstance.E, keep = E.subject.find, m = new Uint8Array(200 * 120); for (let y = 0; y < 120; y++) for (let x = 0; x < 100; x++) m[y * 200 + x] = 255;
      E.subject.find = async () => ({ mask: m, method: "builtin" });
      const at = (L, x) => (L.mask ? L.mask.canvas.getContext("2d").getImageData(x, 60, 1, 1).data[0] : null);
      document.getElementById("ppLSub").click(); await new Promise((ok) => setTimeout(ok, 300));
      const L = E.layer(), sub = [at(L, 20), at(L, 180)];
      document.getElementById("ppLBg").click(); await new Promise((ok) => setTimeout(ok, 300));
      const bg = [at(E.layer(), 20), at(E.layer(), 180)];
      document.getElementById("ppLAll").click(); await new Promise((ok) => setTimeout(ok, 200));
      const all = E.layer().mask;
      E.subject.find = keep;
      return { sub, bg, all };
    });
    check("✨ Subject = the layer's mask is the subject; ✨ Background = everything but it; ⬜ Everywhere = no mask",
      sb.sub[0] === 255 && sb.sub[1] === 0 && sb.bg[0] === 0 && sb.bg[1] === 255 && sb.all === null, sb);
    const los = await ev(async () => {
      const E = window.imageEditorInstance.E, keep = E.subject.find, m = new Uint8Array(200 * 120); for (let y = 30; y < 90; y++) for (let x = 60; x < 140; x++) m[y * 200 + x] = 255;
      E.subject.find = async () => ({ mask: m, method: "builtin" });
      const n0 = E.S.layers.length; await E.lightAI.lightOnSubject(); E.subject.find = keep;
      const L = E.layer(); return { added: E.S.layers.length - n0, kind: L.adj && L.adj.kind, masked: !!L.mask, exp: L.adj && L.adj.params.exposure, cmd: !!E.ui.CMD.get("layer.lightsubject") };
    });
    check("Layer ▸ ✨ Light on the Subject…: a new Light layer, masked to the subject, set by ✨ Auto for it", los.cmd && los.added === 1 && los.kind === "light" && los.masked && los.exp > 0, los);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
