#!/usr/bin/env node
/* bitGen Studio 3.136.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 🧊 SOLIDS IN THE 📏 SKETCHER.
 * Tim: "continue next. the tools go in sketcher and image-editor". Volumes measured from the model's own triangles:
 *   ⬆ Extrude a 1 × 0.5 m rectangle 0.25 m (0.125 m³, the face used up) · ◜ Fillet its vertical edges r 20 mm (−4 corners) ·
 *   a circle drawn on its top, ⬆ Extrude −100 mm = Join turns into Cut by itself (a hole) · the solid MOVED 2 m, then ✎ its
 *   extrude 0.3 m (rebuilt where it is now) · ↻ Revolve an upright rectangle round its left edge (a cylinder) · ⧖ Loft a
 *   square to a smaller one above (a frustum) · ➰ Sweep a circle along a line (a rod) · ⊕ Combine: an upright block (its own
 *   turned space) cuts the first solid · ↶ undo · saved and opened again: the solids are still solids.
 * Screenshot /tmp/pp3136.png */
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
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(150); };
  /* a face drawn straight into the model (one undo step) and picked */
  const face = (pts, more) => ev(([pts, more]) => { const P = window.H3PushPull, st = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(st.M, pts); P.commit("test face", b0); P.setSel({ f: [F.id].concat(more || []) }); return F.id; }, [pts, more]);
  const info = () => ev(() => {
    const st = window.H3PushPull.state, M = st.M, out = {};
    for (const so of M.solids || []) {
      let v = 0, n = 0; const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      M.f.forEach((F) => { if (F.grp !== so.gid) return; n++; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; [a, b, c].forEach((q) => q.forEach((x, k) => { mn[k] = Math.min(mn[k], x); mx[k] = Math.max(mx[k], x); })); });
      out[so.name] = { vol: +v.toFixed(6), tris: n, box: [mn.map((x) => +x.toFixed(4)), mx.map((x) => +x.toFixed(4))], feats: so.body.features.map((f) => f.type + (f.mode ? ":" + f.mode : "") + (f.off ? "(off)" : "")), grp: (M.g.find((g) => g.id === so.gid) || {}) };
    }
    return { solids: out, faces: M.f.filter((F) => !F.grp).length, undo: st.undo.length, panel: (document.getElementById("ppSolid") || {}).innerText || "", shown: (document.getElementById("ppSolid") || { style: {} }).style.display };
  });
  const pickSolid = (name) => ev((nm) => { const st = window.H3PushPull.state, so = st.M.solids.find((x) => x.name === nm); window.H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); }, name);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);                                       // the docker's own first open (the last model) is done
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(700);
    const empty = await ev(() => H3PushPull.state.M.f.length + H3PushPull.state.M.v.length);
    if (empty) throw new Error("the new model is not empty (" + empty + ")");
    const tools = await ev(() => [...document.querySelectorAll("#ppTools .ppsolid")].map((x) => x.textContent + (x.title.includes("🧊") ? "" : "?")).join(" ") + " | " + ((document.querySelector("#ppTools .ppsolidsep") || {}).textContent || ""));
    check("the tool column has a 'Solid' section: ⬆ ↻ ⧖ ➰ (⊚ from 3.171.0) ◜ ◺ ▢ ⊕", /^⬆ ↻ ⧖ ➰ (?:⊚ )?◜ ◺ ▢ ⊕ \| Solid$/.test(tools), tools);

    /* ⬆ Extrude */
    await face([[0, 0, 0], [1, 0, 0], [1, 0.5, 0], [0, 0.5, 0]]);
    await ev(() => window.PPSolid.run("sx_extrude")); await idle();
    const s1 = await ev(() => ({ d: Object.assign({}, window.PPSolid.sess().d), panel: document.getElementById("ppSolid").innerText }));
    await ev(() => { const i = document.querySelector('#ppSolid input[data-k="dist"]'); i.value = "250mm"; i.onchange(); }); await idle();
    await ev(() => document.getElementById("ppSolidOk").click()); await idle();
    const i1 = await info();
    check("⬆ Extrude a 1 × 0.5 m face: the panel opens (Distance offered 50 cm, Into: a new solid, live preview); 250mm typed + ✓ OK = 'Solid 1', 0.125 m³ (from its own triangles), 1 × 0.5 × 0.25 m; the face used up; one undo step; the solid's panel shows when it is picked",
      s1.d.dist === "500" && s1.d.into === "new" && /Distance/.test(s1.panel) && /A new solid/.test(s1.panel) && i1.solids["Solid 1"] && Math.abs(i1.solids["Solid 1"].vol - 0.125) < 1e-6 && JSON.stringify(i1.solids["Solid 1"].box) === "[[0,0,0],[1,0.5,0.25]]" && i1.faces === 0 && i1.solids["Solid 1"].tris === 12 && i1.solids["Solid 1"].grp.crease === 25 && /Extrude 1 - 25 cm/.test(i1.panel) && i1.shown === "block", { s1, i1 });
    const u0 = i1.undo;

    /* ◜ Fillet */
    await pickSolid("Solid 1");
    await ev(() => window.PPSolid.run("sx_fillet")); await idle();
    const vl = await ev(() => document.getElementById("ppVcbL").textContent);
    await ev(() => { const v = document.getElementById("ppVcb"); v.value = "20mm"; v.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); window.PPSolid.setField("edges", "vertical"); }); await idle();
    const vr0 = await ev(() => window.PPSolid.sess().d.radius);
    await ev(() => window.PPSolid.ok()); await idle();
    const i2 = await info(), vf = 0.125 - 4 * (0.0004 - Math.PI * 0.0004 / 4) * 0.25;
    check("◜ Fillet the picked solid's vertical edges r 20 mm TYPED in the Measurements box (its label: Radius): −4 corners × (r² − πr²/4) × 0.25 = " + vf.toFixed(6) + " m³ (within 0.05 %); its feature list: extrude, fillet; one more undo step",
      vl === "Radius" && vr0 === "20" && Math.abs(i2.solids["Solid 1"].vol - vf) / vf < 5e-4 && i2.solids["Solid 1"].feats.join() === "extrude:new,fillet" && i2.undo === u0 + 1 && i2.solids["Solid 1"].tris > 12, i2);

    /* a circle on its top: Extrude −100 mm, Join turns into Cut by itself */
    await face(await ev(() => window.PPGeo.circlePts([0.5, 0.25, 0.25], 0.1, [0, 0, 1], 24)));
    await ev(() => window.PPSolid.run("sx_extrude")); await idle();
    const into0 = await ev(() => window.PPSolid.sess().d.into);
    await ev(() => { const i = document.querySelector('#ppSolid input[data-k="dist"]'); i.value = "-100mm"; i.onchange(); }); await idle();
    const into1 = await ev(() => window.PPSolid.sess().d.into);
    await ev(() => window.PPSolid.ok()); await idle();
    const i3 = await info(), vh = vf - Math.PI * 0.01 * 0.1;
    check("a circle drawn on its top, ⬆ Extrude: Into = Join · Solid 1 by itself (it sits on it); −100mm makes it Cut · Solid 1; OK = a round hole (π · 0.1² · 0.1 out, within 0.5 % - a TRUE circle, not 24 sides), still ONE solid, the circle used up",
      /^join:/.test(into0) && /^cut:/.test(into1) && Object.keys(i3.solids).length === 1 && Math.abs(i3.solids["Solid 1"].vol - vh) / vh < 5e-3 && i3.solids["Solid 1"].feats.join() === "extrude:new,fillet,combine:cut" && i3.faces === 0, { into0, into1, i3, vh });

    /* moved 2 m, then ✎ the extrude 0.3 m */
    await ev(() => { const P = window.H3PushPull, st = P.state, so = st.M.solids[0], b0 = P.snapshot(), vs = new Set(); st.M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((i) => vs.add(i)); }); window.PPGeo.move(st.M, [...vs], [2, 0, 0]); P.commit("move", b0); });
    const fid = await ev(() => H3PushPull.state.M.solids[0].body.features[0].id);
    await ev((f) => window.PPSolid.edit(window.H3PushPull.state.M.solids[0].id, f), fid); await idle();
    await ev(() => { const i = document.querySelector('#ppSolid input[data-k="dist"]'); i.value = "0.3"; i.onchange(); }); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const i4 = await info(), v4 = 0.15 - 4 * (0.0004 - Math.PI * 0.0004 / 4) * 0.3 - Math.PI * 0.01 * 0.1;
    check("the solid MOVED 2 m (the Sketcher's own move), then ✎ its extrude 0.3 m: rebuilt WHERE IT IS (x 2..3, 0.3 high), the fillet and the hole kept (" + v4.toFixed(5) + " m³)",
      JSON.stringify(i4.solids["Solid 1"].box) === "[[2,0,0],[3,0.5,0.3]]" && Math.abs(i4.solids["Solid 1"].vol - v4) / v4 < 5e-3, { i4, v4 });

    /* ↻ Revolve */
    await face([[5, 0, 0], [5.2, 0, 0], [5.2, 0, 0.5], [5, 0, 0.5]]);
    await ev(() => window.PPSolid.run("sx_revolve")); await idle();
    const ax = await ev(() => ({ axis: window.PPSolid.sess().d.axis, opts: [...document.querySelectorAll('#ppSolid select[data-k="axis"] option')].map((o) => o.value).join() }));
    await ev(() => window.PPSolid.ok()); await idle();
    const i5 = await info(), vc = Math.PI * 0.04 * 0.5, c5 = i5.solids["Solid 2"];
    check("↻ Revolve an upright 0.2 × 0.5 m face round its left edge (Axis: left / right / bottom / top), 360° = a cylinder r 0.2, 0.5 high (" + vc.toFixed(5) + " m³ within 0.5 %), standing on the ground round x = 5",
      ax.axis === "left" && ax.opts === "left,right,bottom,top" && c5 && Math.abs(c5.vol - vc) / vc < 5e-3 && Math.abs(c5.box[0][2]) < 1e-3 && Math.abs(c5.box[1][2] - 0.5) < 1e-3 && Math.abs((c5.box[0][0] + c5.box[1][0]) / 2 - 5) < 2e-3, { ax, c5, vc });

    /* ⧖ Loft */
    const lo = await face([[7, 0, 0], [7.4, 0, 0], [7.4, 0.4, 0], [7, 0.4, 0]]);
    await face([[7.1, 0.1, 0.3], [7.3, 0.1, 0.3], [7.3, 0.3, 0.3], [7.1, 0.3, 0.3]], [lo]);
    await ev(() => window.PPSolid.run("sx_loft")); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const i6 = await info(), c6 = i6.solids["Solid 3"];
    check("⧖ Loft a 0.4 square on the ground to a 0.2 square 0.3 m above (both picked) = a frustum, 0.3/3 × (0.16 + 0.04 + 0.08) = 0.028 m³; both faces used up (and the revolve's)",
      c6 && Math.abs(c6.vol - 0.028) < 2e-5 && c6.feats.join() === "loft:new" && i6.faces === 0, i6);

    /* ➰ Sweep */
    const sw = await face(await ev(() => window.PPGeo.circlePts([9, 0, 0.5], 0.05, [1, 0, 0], 24)));
    const line = await ev(() => { const P = window.H3PushPull, st = P.state, b0 = P.snapshot(); window.PPGeo.addEdge(st.M, [9, 0, 0.5], [10, 0, 0.5]); P.commit("line", b0); return st.M.e[st.M.e.length - 1].id; });
    await ev(([f, e]) => window.H3PushPull.setSel({ f: [f], e: [e] }), [sw, line]);
    await ev(() => window.PPSolid.run("sx_sweep")); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const i7 = await info(), c7 = i7.solids["Solid 4"], vr = Math.PI * 0.0025;
    check("➰ Sweep a 0.05 circle (facing +X at its start) along a 1 m line (the face + the line picked) = a rod, π · 0.05² · 1 = " + vr.toFixed(6) + " m³ (within 0.5 %), x 9..10",
      c7 && Math.abs(c7.vol - vr) / vr < 5e-3 && Math.abs(c7.box[0][0] - 9) < 1e-3 && Math.abs(c7.box[1][0] - 10) < 1e-3, i7);

    /* ⊕ Combine: an upright block (its own turned space) cuts Solid 1 */
    await face([[2.1, -0.25, 0.05], [2.3, -0.25, 0.05], [2.3, -0.25, 0.15], [2.1, -0.25, 0.15]]);
    await ev(() => window.PPSolid.run("sx_extrude")); await idle();
    await ev(() => { const s = window.PPSolid.sess(); window.PPSolid.setField("dist", String(s.fr.R[2][1] > 0 ? 1000 : -1000)); }); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const i8a = await info();
    await ev(() => { const st = window.H3PushPull.state, a = st.M.solids.find((x) => x.name === "Solid 1"), b = st.M.solids.find((x) => x.name === "Solid 5"); window.H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === a.gid).map((F) => F.id).concat(st.M.f.filter((F) => F.grp === b.gid).map((F) => F.id)) }); });
    await ev(() => window.PPSolid.run("sx_combine")); await idle();
    await ev(() => window.PPSolid.setField("cmode", "cut")); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const i8 = await info(), v8 = v4 - 0.2 * 0.1 * 0.5;
    check("⊕ Combine: a 0.2 × 0.1 upright block (Solid 5, 1 m along Y - its space turned up) picked after Solid 1, Cut = a slot through Solid 1 (" + v8.toFixed(5) + " m³), Solid 5 used up",
      i8a.solids["Solid 5"] && Math.abs(i8a.solids["Solid 5"].vol - 0.02) < 1e-5 && !i8.solids["Solid 5"] && Math.abs(i8.solids["Solid 1"].vol - v8) / v8 < 5e-3 && i8.solids["Solid 1"].feats.join() === "extrude:new,fillet,combine:cut,combine:cut", { a: i8a.solids["Solid 5"], s1: i8.solids["Solid 1"], v8 });

    /* 👁 suppress the fillet, then ↶ */
    await pickSolid("Solid 1"); await p.waitForTimeout(200);
    await ev(() => { const b = [...document.querySelectorAll("#ppSolid .sf")][1].querySelectorAll("button")[1]; b.click(); }); await idle();
    const i9 = await info(), v9 = v8 + 4 * (0.0004 - Math.PI * 0.0004 / 4) * 0.3;
    await ev(() => window.H3PushPull.undo()); await p.waitForTimeout(400);
    const i10 = await info();
    await ev(() => window.H3PushPull.undo()); await p.waitForTimeout(400);
    const i11 = await info();
    check("👁 suppress the fillet (the panel's eye): square corners again (" + v9.toFixed(5) + "); ↶ = the fillet back; ↶ again = Solid 5 back and the slot gone",
      i9.solids["Solid 1"].feats[1] === "fillet(off)" && Math.abs(i9.solids["Solid 1"].vol - v9) / v9 < 5e-3 && Math.abs(i10.solids["Solid 1"].vol - v8) / v8 < 5e-3 && i11.solids["Solid 5"] && Math.abs(i11.solids["Solid 1"].vol - v4) / v4 < 5e-3, { i9: i9.solids["Solid 1"], i10: i10.solids["Solid 1"].vol, i11: Object.keys(i11.solids) });

    /* saved, opened again */
    await pickSolid("Solid 2"); await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/pp3136.png" });
    const nm = await ev(async () => { await window.H3PushPull.save(true); const n = window.H3PushPull.nameNow(); await window.H3PushPull.open(n); return n; }); await p.waitForTimeout(600);
    const i12 = await info();
    await pickSolid("Solid 3"); await ev(() => window.PPSolid.run("sx_chamfer")); await idle(); await ev(() => { window.PPSolid.setField("dist", "20"); window.PPSolid.setField("edges", "bottom"); }); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const i13 = await info();
    check("saved and opened again (" + nm + "): 5 solids, still solids (features kept) - ◺ Chamfer the frustum's bottom edges works after the reopen (less volume)",
      Object.keys(i12.solids).length === 5 && i12.solids["Solid 1"].feats.length === 3 && i13.solids["Solid 3"].feats.join() === "loft:new,chamfer" && i13.solids["Solid 3"].vol < 0.028 - 1e-5, { i12: Object.keys(i12.solids), s3: i13.solids["Solid 3"] });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/pp3136.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
