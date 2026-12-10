#!/usr/bin/env node
/* bitGen Studio 3.307.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⤒ STEP IMPORT AS SOLIDS in the 📏
 * Sketcher (ppstep.js, FUSION-GAP 6) - a STEP file written in the page (a 100 × 60 × 40 plate with a ⌀ 20 hole) brought in as a
 * File (kept in the project's models3d through /api/step/file) = ONE 🧊 solid whose first step is ⤒ STEP, its exact volume, one undo
 * step; its top face ◇ picked and ⇧ pushed 10 + the upright edges ◜ filleted after it (the timeline: ⤒ ⇧ ◜); ✎ on the ⤒ step says
 * there is nothing to change; a two-part file asks ▦ a solid each / ⊕ one - each = two solids in ONE undo step, ↶ takes both;
 * ☰ File has 🧊 A STEP solid… and its menu lists the project's files. Screenshot /tmp/pp3307.png */
"use strict";
const path = require("path"), fs = require("fs");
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
  const info = (i) => ev((i) => {
    const M = H3PushPull.state.M, so = M.solids[i || 0]; let v = 0, zmax = -1e9;
    M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((k) => M.v[k]); [a, b, c].forEach((q) => { zmax = Math.max(zmax, q[2]); }); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    return { id: so.id, n: M.solids.length, vol: Math.abs(v), zmax, feats: so.body.features, undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err, msg: (document.getElementById("ppMsg") || {}).textContent || "" };
  }, i);
  const at = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
  const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
  const idle2 = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting, null, { timeout: 180000 }); await p.waitForTimeout(300); };
  const made = [];
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPStep && window.PPBrep && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    // ☰ File ▸ 🧊 A STEP solid…
    await ev(() => document.getElementById("ppFile").click()); await p.waitForTimeout(300);
    const fm = await ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent));
    check("☰ File: 🧊 A STEP solid… and ⤒ From this computer takes .step", fm.some((t) => /^🧊 A STEP solid… \(\.step · \.stp/.test(t)) && fm.some((t) => /From this computer… \(.*\.step\)/.test(t)), fm);
    await ev(() => document.querySelectorAll(".ppmenu").forEach((x) => x.remove()));
    // two STEP files written by the page's own OpenCascade
    const tag = "pp3307_" + Date.now().toString(36);
    await ev(async (tag) => {
      const R = await window.Body3DOCC.load();
      const plate = R.makeBaseBox(100, 60, 40).cut(R.makeCylinder(10, 100, [0, 0, -50])).translate([500, 0, 200]);
      const two = R.makeCompound([R.makeBaseBox(10, 10, 10), R.makeBaseBox(20, 10, 10).translate([40, 0, 0])]);
      window.__pp3307 = { plate: new File([await plate.blobSTEP().text()], tag + "_plate.step"), two: new File([await two.blobSTEP().text()], tag + "_two.STEP") };
    }, tag);
    const u0 = await ev(() => H3PushPull.state.undo.length);
    const ids = await ev(() => window.PPStep.bringFile(window.__pp3307.plate)); await idle();
    made.push(tag + "_plate.step");
    const a1 = await info(0), V0 = (100 * 60 * 40 - Math.PI * 100 * 40) / 1e9;
    check("⤒ the plate brought in: ONE 🧊 solid, its first step ⤒ STEP (the file kept in the project), one undo step",
      Array.isArray(ids) && ids.length === 1 && a1.n === 1 && a1.feats.length === 1 && a1.feats[0].type === "stepbase" && a1.feats[0].file === tag + "_plate.step" && a1.feats[0].part === -1 && a1.undo === u0 + 1, { ids, a1 });
    check("…its exact volume (100 × 60 × 40 mm - the ⌀ 20 hole), sat on the ground (40 mm tall)", Math.abs(a1.vol - V0) < V0 * 2e-3 && Math.abs(a1.zmax - 0.04) < 1e-6, { vol: a1.vol, V0, zmax: a1.zmax });
    check("…the message says what it is (a base with no history) and its size", /⤒ .*_plate\.step - a solid, .*a base with no history/.test(a1.msg), a1.msg);
    const kept = await ev(async (n) => { const j = await (await fetch("/api/step/files")).json(); return j.files.some((x) => x.name === n); }, tag + "_plate.step");
    check("/api/step/files lists it (the project's models3d)", kept);
    // ◇ Pick its top face and ⇧ push it up 10 mm
    await pickSolid(); await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(500);
    await pickSolid(); await p.waitForTimeout(400);
    await p.click('#ppSolid button[data-pick="face"]'); await idle2();
    const o = await ev(() => H3PushPull.state.M.solids[0].fr.o), top = [o[0] + 0.03, o[1] + 0.02, o[2] + 0.04];
    const f1 = await at(top); await p.mouse.move(f1[0], f1[1]); await p.waitForTimeout(300); await p.mouse.click(f1[0], f1[1]); await p.waitForTimeout(300);
    const picks = await ev(() => window.PPBrep.state.picks.map((x) => ({ kind: x.kind, ref: x.ref })));
    check("◇ Pick ▸ Faces: the STEP solid's top face picked (one of OpenCascade's faces, facing up)", picks.length === 1 && picks[0].kind === "face" && picks[0].ref && Math.abs(picks[0].ref.n[2] - 1) < 1e-6, picks);
    const sid = a1.id;
    if (picks.length) { await ev(([sid, ref]) => window.PPSolid.pushFace(sid, ref, 10), [sid, picks[0].ref]); await idle(); }
    const a2 = await info(0);
    check("⇧ pushed up 10 after the ⤒ STEP step: + (6000 - 100π) mm² × 10, 50 mm tall", a2.feats.map((f) => f.type).join() === "stepbase,pushface" && Math.abs(a2.vol - (V0 + (6000 - Math.PI * 100) * 10 / 1e9)) < V0 * 2e-3 && Math.abs(a2.zmax - 0.05) < 1e-6, { types: a2.feats.map((f) => f.type), vol: a2.vol, zmax: a2.zmax, err: a2.err });
    await ev((sid) => window.PPSolid.addFeat(sid, { type: "fillet", radius: "5", edges: "vertical" }), sid); await idle();
    const a3 = await info(0);
    check("◜ the upright edges filleted r 5 after it: the volume less, three steps ⤒ ⇧ ◜", a3.feats.map((f) => f.type).join() === "stepbase,pushface,fillet" && a3.vol < a2.vol - 1e-7 && !a3.err, { types: a3.feats.map((f) => f.type), vol: a3.vol, err: a3.err });
    await pickSolid(); await p.waitForTimeout(500);
    const tl = await ev(() => [...document.querySelectorAll("#ppSolid .sf span")].map((x) => x.textContent));
    check("the solid panel's steps: '⤒ STEP 1 - …_plate.step' first", /^⤒ STEP 1 - pp3307_.*_plate\.step$/.test(tl[0] || ""), tl);
    await ev(([sid, fid]) => window.PPSolid.edit(sid, fid), [sid, a3.feats[0].id]); await p.waitForTimeout(300);
    const em = await ev(() => ({ msg: document.getElementById("ppMsg").textContent, sess: !!window.PPSolid.sess() }));
    check("✎ on the ⤒ STEP step: nothing to change - said so (no panel opened)", !em.sess && /a base with no history: its faces are changed by the steps after it/.test(em.msg), em);
    await p.screenshot({ path: "/tmp/pp3307.png" });
    // a two-part file: the question, ▦ a solid each
    const u3 = await ev(() => H3PushPull.state.undo.length);
    const pr = ev(() => window.PPStep.bringFile(window.__pp3307.two));
    await p.waitForFunction(() => [...document.querySelectorAll(".ppmenu div")].some((x) => /^▦ A solid each/.test(x.textContent)), null, { timeout: 120000 });
    const q = await ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent));
    check("a two-part file asks: ▦ A solid each (2 solids) / ⊕ One solid", /has 2 parts/.test(q[0]) && q.some((t) => /^▦ A solid each \(2 solids/.test(t)) && q.some((t) => /^⊕ One solid/.test(t)), q);
    await ev(() => [...document.querySelectorAll(".ppmenu div")].find((x) => /^▦ A solid each/.test(x.textContent)).click());
    const ids2 = await pr; await idle();
    made.push(tag + "_two.STEP");
    const sv = await ev(() => H3PushPull.state.M.solids.map((s) => ({ name: s.name, part: s.body.features[0].part, type: s.body.features[0].type })));
    const u4 = await ev(() => H3PushPull.state.undo.length);
    const v1 = await info(1), v2 = await info(2);
    check("▦ each: two more solids (parts 1 and 2 - 1 cm³ and 2 cm³), in ONE undo step", Array.isArray(ids2) && ids2.length === 2 && sv.length === 3 && sv[1].part === 0 && sv[2].part === 1 && /_two 2$/.test(sv[2].name) && u4 === u3 + 1 && Math.abs(v1.vol - 1e-6) < 1e-8 && Math.abs(v2.vol - 2e-6) < 1e-8, { ids2, sv, u: [u3, u4], v: [v1.vol, v2.vol] });
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(900);
    const n5 = await ev(() => H3PushPull.state.M.solids.length);
    check("↶ takes both parts away at once (the plate stays)", n5 === 1, n5);
    // the menu lists the project's files
    await ev(() => window.PPStep.menu(document.getElementById("ppFile"))); await p.waitForTimeout(800);
    const lm = await ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent));
    check("🧊 A STEP solid…: 📂 From this computer + the project's STEP files", lm.some((t) => /^📂 From this computer/.test(t)) && lm.some((t) => t.includes("_plate.step")) && lm.some((t) => t.includes("_two.STEP")), lm);
    await ev(() => document.querySelectorAll(".ppmenu").forEach((x) => x.remove()));
    const sav = await ev(() => JSON.parse(JSON.stringify(window.PPGeo.toJson(H3PushPull.state.M))).solids[0].body.features[0]);
    check("saved with the model: the file's name + part (not its text)", sav.type === "stepbase" && sav.file === tag + "_plate.step" && !("text" in sav) && JSON.stringify(sav).length < 400, sav);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  // the fixtures out of the project's models3d
  try { const core = require(path.join(__dirname, "..", "lib", "core")), d = path.join(core.projDir(core.getProject()), "models3d"); made.forEach((n) => { try { fs.unlinkSync(path.join(d, n)); } catch (e) { /* gone */ } }); } catch (e) { /* fine */ }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
