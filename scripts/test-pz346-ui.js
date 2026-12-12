#!/usr/bin/env node
/* bitGen Studio 3.346.0 against the RUNNING app (+ a real browser): 🎛 the Puzzle tool's presets (a piece count fitted to the layer, a
 * preset on a puzzle redone at once, 💾 your own), 🌀 Unique, 🧸 round corners, 🔫 bullet holes each one different (🔩 torn metal by
 * default, Kind / Vary). Tim: "can we add these puzzle shapes, bulletholes and presets to our puzzle tool - for bulletholes every hole
 * clicked to be random". Screenshot /tmp/pz346.png */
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
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const settle = async () => { await p.waitForTimeout(250); await p.waitForFunction(() => !(window.H3Busy && H3Busy.activity && H3Busy.activity().length), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(250); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.PCPuzzlePresets, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    const open = (name) => ev((name) => { const E = window.imageEditorInstance.E; E.openDoc(800, 500, name, (g) => { const gr = g.createLinearGradient(0, 0, 800, 500); gr.addColorStop(0, "#2a6db0"); gr.addColorStop(1, "#c05a30"); g.fillStyle = gr; g.fillRect(0, 0, 800, 500); }); E.setTool("puzzle"); E.renderOptions(); }, name);
    await open("pz346-unique.png");
    // 🎛 the menu
    const menu = await ev(() => ({ groups: [...document.querySelectorAll("#kxOpts [data-pzpre] optgroup")].map((g) => g.label), n: document.querySelectorAll("#kxOpts [data-pzpre] option").length, save: !!document.querySelector('#kxOpts [data-pzb="presetsave"]'), first: document.querySelector("#kxOpts").firstElementChild && !!document.querySelector("#kxOpts").firstElementChild.querySelector("[data-pzpre]") }));
    check("🎛 Preset ▾ first on the 🧩 bar: 🧩 Jigsaw, 🧸 Kids, 🎬 FX, 🪟 Glass & 🧱 stone (16+ presets) and 💾", menu.groups.join("|") === "🧩 Jigsaw|🧸 Kids|🎬 FX|🪟 Glass & 🧱 stone" && menu.n >= 17 && menu.save && menu.first, menu);
    // 🌀 Unique XL 70 picked with no puzzle yet: the click on the layer cuts it, fitted to 800 x 500
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzpre]"); s.value = "unique70"; s.dispatchEvent(new Event("change")); }); await settle();
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 400, 250)); await settle();
    const u = await ev(() => { const E = window.imageEditorInstance.E, o = E.puzzle.of(E.layer()), g = E.puzzle.genOf(E.layer()); return { style: o && o.style, rows: o && o.rows, cols: o && o.cols, n: g && g.pieces.length, more: g ? g.pieces.filter((x) => x.edges.length > 4).length : 0, btn: [...document.querySelectorAll("#kxOpts [data-pzs]")].map((x) => x.textContent).join("|"), corners: !!document.querySelector('#kxOpts input[data-pz="corner"]') }; });
    check("🌀 Unique XL - 70 big pieces, then a click on the layer: a unique cut of about 70 pieces, cols x rows fitted to its 8 : 5 shape, pieces meeting several neighbours; 🌀 Unique on the bar, 🧸 Corners",
      u.style === "unique" && Math.abs(u.n - 70) <= 7 && u.cols > u.rows && u.n === u.rows * u.cols && u.more > 10 && /🌀 Unique/.test(u.btn) && u.corners, u);
    // 🧸 the tray preset ON a puzzle: redone at once, its corners round (the layer gone outside them)
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzpre]"); s.value = "tray12"; s.dispatchEvent(new Event("change")); }); await settle();
    const t = await ev((u0) => { const E = window.imageEditorInstance.E, o = E.puzzle.of(E.layer()), F = E.flatten().getContext("2d"), a = (x, y) => F.getImageData(x, y, 1, 1).data[3]; return { style: o.style, corner: o.corner, n: E.puzzle.genOf(E.layer()).pieces.length, c00: a(1, 1), c01: a(798, 498), mid: a(400, 250), edge: a(400, 1), undo: E.S.undo.length - u0 }; }, u0);
    check("🧸 Kids' tray - 12 chunky pieces picked on that puzzle: redone at once (12 classic pieces, one undo step), the frame's corners round - see-through outside them, the layer kept elsewhere",
      t.style === "classic" && t.corner === 40 && t.n === 12 && t.c00 === 0 && t.c01 === 0 && t.mid === 255 && t.edge === 255 && t.undo === 1, t);
    // 🔫 bullet holes, every one different
    await open("pz346-shots.png");
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzpre]"); s.value = "metal"; s.dispatchEvent(new Event("change")); }); await settle();
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 400, 250)); await settle();
    for (const [x, y] of [[150, 120], [400, 250], [640, 140], [180, 380], [560, 360], [300, 200]]) { await ev(([x, y]) => window.imageEditorInstance.E.tools.puzzle.down({}, x, y), [x, y]); await settle(); }
    const s = await ev(() => { const E = window.imageEditorInstance.E, o = E.puzzle.of(E.layer()), F = E.flatten().getContext("2d"), px = (x, y) => Array.from(F.getImageData(Math.round(x), Math.round(y), 1, 1).data);
      const grey = o.holes.map((h) => { let n = 0; for (let a = 0; a < 16; a++) { const c = px(h[0] + Math.cos(a / 16 * 6.283) * h[2] * 1.2, h[1] + Math.sin(a / 16 * 6.283) * h[2] * 1.2); if (Math.abs(c[0] - c[1]) < 22 && Math.abs(c[1] - c[2]) < 22 && c[0] > 60) n++; } return n; });
      return { look: o.look, holes: o.holes, r: new Set(o.holes.map((h) => h[2])).size, seeds: new Set(o.holes.map((h) => h[3])).size, kinds: o.holes.map((h) => h[4]).join(""), mid: px(o.holes[0][0], o.holes[0][1]), grey, kind: (document.querySelector("#kxOpts [data-pzk]") || {}).value, vary: !!document.querySelector('#kxOpts input[data-pz="bulletVary"]') }; });
    check("🔫 Bullet holes in metal, then 6 clicks: 6 holes, each its own size and seed (Vary), all 🔩 torn metal - dark in the middle, grey bare metal round the rim; Kind + Vary on the bar",
      s.look === "bullets" && s.holes.length === 6 && s.r >= 5 && s.seeds === 6 && s.kinds === "111111" && s.mid[0] < 40 && s.grey.filter((g) => g >= 8).length >= 5 && s.kind === "metal" && s.vary, s);
    await ev(() => { const k = document.querySelector("#kxOpts [data-pzk]"); k.value = "wall"; k.dispatchEvent(new Event("change")); }); await settle();
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 700, 420)); await settle();
    const w = await ev(() => { const o = window.imageEditorInstance.E.puzzle.of(window.imageEditorInstance.E.layer()); return o.holes.map((h) => h[4]).join(""); });
    check("…Kind ▸ 🧱 Wall: the next hole is a wall hit, the ones made stay torn metal", w === "1111112", w);
    await p.screenshot({ path: "/tmp/pz346.png" });
    // 💾 your own preset
    await ev(() => window.imageEditorInstance.E.puzzle.savePreset("Wall shots 346")); await settle();
    const mine = await ev(() => ({ opt: [...document.querySelectorAll('#kxOpts [data-pzpre] optgroup[label="★ Yours"] option')].map((o) => o.value), del: !!document.querySelector('#kxOpts [data-pzb="presetdel"]') }));
    check("💾 the settings saved as your own preset: ★ Yours in Preset ▾ (picked, 🗑 beside it)", mine.opt.includes("u:Wall shots 346") && mine.del, mine);
    await ev(() => document.querySelector('#kxOpts [data-pzb="presetdel"]').click()); await settle();
    const gone = await ev(() => ({ yours: !!document.querySelector('#kxOpts [data-pzpre] optgroup[label="★ Yours"]'), kept: JSON.parse(localStorage.getItem("pc.pz.presets") || "[]").length }));
    check("🗑 …and deleted (gone from the menu and the store)", !gone.yours && gone.kept === 0, gone);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
