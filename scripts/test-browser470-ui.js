#!/usr/bin/env node
/* bitGen Studio 3.470.0 against the RUNNING app (+ a real browser). Tim (20 Dec): "can we make the ux more like fusion 360 for sketcher" -
 * the browser tree, a switch between it and the old layout, the right-click marking menu, the S key search box and the CAD keys.
 *   View ▾ ▸ ◫ Layout: Browser - Origin / Sketches / Bodies / Construction; a drawn rectangle under Sketches, pushed up = under Bodies;
 *   ⊕ Origin's 👁 hides the grid; right-click a row = Select / Zoom to / Hide / Rename / Delete (Hide works); right-click the view = the
 *   ring of 8 (+ the face's own menu on a face); S = 🔎 search ("push" + Enter = Push/Pull); E = Push/Pull, O = Offset; ↻ Repeat Move;
 *   ◫ Layout: Classic - the old Outline, E = Eraser again. */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); fs.unlinkSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const secs = () => ev(() => [...document.querySelectorAll("#ppOutline .orow.osec .olab")].map((x) => x.textContent.replace(/\s*\(\d+\)\s*$/, "").trim()));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPBrowser && window.PPMarking && document.getElementById("tX_pushpulldock"), null, { timeout: 90000 });
    await ev(() => { localStorage.setItem("pp.layout", "classic"); localStorage.setItem("pp.outline", "1"); const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); localStorage.setItem("h3.dockmax.off", "1"); H3PushPullFrame.toggleMaxed(true); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.M && H3PushPull.state.V, null, { timeout: 40000 });
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(800);
    // a rectangle on the ground
    await ev(() => { const P = H3PushPull, s = P.state, b0 = P.snapshot(); s.M.f = []; s.M.e = []; s.M.v = []; s.M.g = []; if (Array.isArray(s.M.solids)) s.M.solids = []; PPGeo.addFace(s.M, [[0, 0, 0], [1, 0, 0], [1, 0.6, 0], [0, 0.6, 0]]); P.commit("t", b0); s.V.view("iso"); s.V.extents(); PPOutline.paint(); });
    const opts = await ev(() => [...document.getElementById("ppViewSel").options].map((o) => o.textContent));
    check("View ▾ lists ◫ Layout: Browser and ◫ Layout: Classic ✓ (Classic in use)", opts.includes("◫ Layout: Browser") && opts.includes("◫ Layout: Classic ✓"), opts);
    await p.selectOption("#ppViewSel", "layout:browser"); await p.waitForTimeout(400);
    const s1 = await secs();
    check("◫ Browser: Origin, Sketches, Bodies … Construction (no Room groups / Rooms headings)", s1[0] === "Origin" && s1.includes("Sketches") && s1.includes("Bodies") && s1.includes("Construction") && !s1.includes("Room groups") && !s1.includes("Rooms"), s1);
    const cnt = () => ev(() => { const r = [...document.querySelectorAll("#ppOutline .orow.osec .olab")].map((x) => x.textContent.trim()), n = (h) => +((r.find((x) => x.startsWith(h)) || "").match(/\((\d+)\)/) || [0, 0])[1]; return { sk: n("Sketches"), bd: n("Bodies") }; });
    const c1 = await cnt();
    check("…the drawn rectangle is under Sketches", c1.sk >= 1, c1);
    // pushed up: a body
    await ev(() => { const P = H3PushPull, s = P.state, b0 = P.snapshot(), F = s.M.f.find((x) => x.loops[0].every((i) => s.M.v[i][2] === 0) && Math.abs(s.M.v[x.loops[0][1]][0] - 1) < 1e-9); PPMesh.extrude(s.M, F.id, 0.4); P.commit("t", b0); PPOutline.paint(); });
    const c2 = await cnt();
    check("…pushed up 400 mm: it moves from Sketches to Bodies", c2.sk === c1.sk - 1 && c2.bd === c1.bd + 1, { c1, c2 });
    // ⊕ Origin's 👁
    await ev(() => [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.querySelector(".olab").textContent.trim().startsWith("Origin")).querySelector('[data-act="origin"]').click());
    check("⊕ Origin 👁: the grid and the axes hidden", await ev(() => H3PushPull.state.V.grid.visible === false && H3PushPull.state.V.axesGroup.visible === false));
    await ev(() => [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.querySelector(".olab").textContent.trim().startsWith("Origin")).querySelector('[data-act="origin"]').click());
    // right-click the body's row
    const rowSel = await ev(() => { const r = [...document.querySelectorAll("#ppOutline .orow")], i = r.findIndex((x) => x.querySelector(".olab").textContent.trim().startsWith("Bodies")); r[i + 1].id = "bodyRow470"; return true; });
    await p.click("#bodyRow470 .olab", { button: "right" }); await p.waitForTimeout(300);
    const menu = await ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent));
    check("right-click a body's row: ➤ Select · ⤢ Zoom to · 🚫 Hide · ✎ Rename · 🗑 Delete", ["➤ Select", "⤢ Zoom to", "🚫 Hide", "✎ Rename", "🗑 Delete"].every((x) => menu.includes(x)), menu);
    await ev(() => [...document.querySelectorAll(".ppmenu div")].find((x) => x.textContent === "🚫 Hide").click()); await p.waitForTimeout(300);
    check("…🚫 Hide: every face of it hidden", await ev(() => H3PushPull.state.M.f.every((F) => F.hid)));
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(300);
    // right-click in the view, away from the box: the ring
    const cv = await ev(() => { const r = H3PushPull.state.V.canvas.getBoundingClientRect(); return [r.left + 40, r.top + 40]; });
    await p.mouse.move(cv[0], cv[1]); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(300);
    const ring = await ev(() => [...document.querySelectorAll("#ppMark .mk")].map((x) => x.textContent));
    check("right-click the view: the ring of 8 - Repeat … Undo, Delete, Push/Pull, Search (S), Move, Line, Fit", ring.length === 8 && /Undo/.test(ring[1]) && /Search \(S\)/.test(ring[4]) && /Fit/.test(ring[7]), ring);
    await ev(() => [...document.querySelectorAll("#ppMark .mk")].find((x) => /Move/.test(x.textContent)).click());
    check("…✥ Move from the ring: the Move tool, the ring gone", (await ev(() => H3PushPull.state.T.name())) === "move" && !(await ev(() => !!document.getElementById("ppMark"))));
    await ev(() => H3PushPull.state.T.use("select"));
    // on the box's top: the ring + its own menu
    const top = await ev(() => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen([0.5, 0.3, 0.4]); return [r.left + s[0], r.top + s[1]]; });
    await p.mouse.move(top[0], top[1]); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400);
    const both = await ev(() => ({ ring: document.querySelectorAll("#ppMark .mk").length, rep: (document.querySelector('#ppMark [data-mk="repeat"]') || {}).textContent || "", face: !!document.getElementById("ppFaceMenu") }));
    check("right-click the box's top: the ring (↻ Repeat Move) and the face's own menu under it", both.ring === 8 && /Repeat Move/.test(both.rep) && both.face, both);
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    // the keys (browser layout)
    await p.mouse.move(cv[0] + 200, cv[1] + 200);
    await ev(() => H3PushPull.state.V.canvas.focus());
    await p.keyboard.press("s"); await p.waitForTimeout(300);
    check("S: the 🔎 search box", await ev(() => !!document.querySelector("#ppSearch input") && document.activeElement === document.querySelector("#ppSearch input")));
    await p.keyboard.type("push"); await p.waitForTimeout(200);
    const first = await ev(() => (document.querySelector("#ppSearch .sr.on") || {}).textContent || "");
    await p.keyboard.press("Enter"); await p.waitForTimeout(300);
    check("…\"push\" + Enter: Push/Pull runs, the box closes", /Push/.test(first) && (await ev(() => H3PushPull.state.T.name())) === "pushpull" && !(await ev(() => !!document.getElementById("ppSearch"))), { first, tool: await ev(() => H3PushPull.state.T.name()) });
    await ev(() => { H3PushPull.state.T.use("select"); H3PushPull.state.V.canvas.focus(); });
    await p.keyboard.press("o"); await p.waitForTimeout(150); const tO = await ev(() => H3PushPull.state.T.name());
    await ev(() => H3PushPull.state.T.use("select")); await p.keyboard.press("e"); await p.waitForTimeout(150); const tE = await ev(() => H3PushPull.state.T.name());
    check("O = Offset, E = extrude (Push/Pull)", tO === "offset" && tE === "pushpull", { tO, tE });
    // back to Classic
    await ev(() => H3PushPull.state.T.use("select")); await p.selectOption("#ppViewSel", "layout:classic"); await p.waitForTimeout(400);
    const s2 = await secs(); await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("e"); await p.waitForTimeout(150);
    check("◫ Classic: the old Outline (Room groups, Rooms, Shapes) and E = Eraser again", s2.includes("Room groups") && s2.includes("Shapes") && (await ev(() => H3PushPull.state.T.name())) === "eraser", { s2, t: await ev(() => H3PushPull.state.T.name()) });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
