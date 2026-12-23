#!/usr/bin/env node
/* bitGen Studio 3.516.0 in a REAL browser: the Sketcher's audit - a drag given up goes back (Esc, Ctrl+Z), a solid's operation too; a deleted model stays
 * deleted; no name is written over without asking; a corner cut with the mouse; a big model's last change outlives the window */
"use strict";
const path = require("path"), { execSync } = require("child_process");
let chromium = null; for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const U = process.env.H3_URL || "http://127.0.0.1:8311/"; let pass = 0, fail = 0;
const check = (n, c, g) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n   got " + JSON.stringify(g)); } };
const api = async (u, m) => (await fetch(U + "api/pushpull" + (u ? "/" + encodeURIComponent(u) : ""), { method: m || "GET" })).json(), names = async () => (await api()).models.map((x) => x.name);
const mine = new Set();
(async () => {
  const had = new Set(await names());
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); localStorage.setItem("h3.g.pushpulldock", "0"); } catch (e) { /* */ } });
  const ev = (f, a) => p.evaluate(f, a), snap = () => ev(() => { const g = PPGeo, n = (j) => JSON.stringify(g.toJson(g.fromJson(JSON.parse(j)))); return n(n(H3PushPull.snapshot())); }), wait = (ms) => p.waitForTimeout(ms);
  const boot = async () => {
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull, null, { timeout: 90000 });
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) { const x = document.getElementById("tX_pushpulldock"); if (x) x.click(); else d.classList.remove("dockgone"); } }); await wait(700);
    await ev(() => H3PushPullFrame.toggleMaxed(true)); await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 60000 }); await wait(1500);
    await ev(() => { window.__at = (q) => { const V = H3PushPull.state.V, c = V.canvas.getBoundingClientRect(), k = typeof V.cam === "function" ? V.cam() : V.cam, v = new V.T.Vector3(...q).project(k); return [c.left + (v.x + 1) / 2 * c.width, c.top + (1 - v.y) / 2 * c.height]; }; window.__vol = () => +PPPlanar.volume(H3PushPull.state.M, H3PushPull.state.M.f).toFixed(4); });
  };
  const at = (q) => ev((x) => window.__at(x), q), drag = async (a, c, end) => { const s = await at(a), e = await at(c); await p.mouse.move(...s); await p.mouse.down(); await p.mouse.move((s[0] + e[0]) / 2, (s[1] + e[1]) / 2, { steps: 3 }); await p.mouse.move(...e, { steps: 3 }); if (end) await p.keyboard.press(end); await p.mouse.move(e[0] + 3, e[1] + 2); await p.mouse.up(); await wait(120); };
  const fresh = async () => { await ev(() => H3PushPull.newModel()); await wait(300); const n = await ev(() => H3PushPull.nameNow()); mine.add(n); await ev(() => { const h = H3PushPull, g = PPGeo, s = h.snapshot(), F = g.addFace(h.state.M, [[0, 0, 0], [4, 0, 0], [4, 4, 0], [0, 4, 0]]); g.pushPull(h.state.M, F.id, 2); h.commit("box", s); h.state.V.view("iso"); h.state.V.frameBox({ min: [-1, -1, 0], max: [5, 5, 4] }); }); await wait(200); return n; };
  try {
    await p.goto(U, { waitUntil: "domcontentloaded" }); await boot(); const n1 = await fresh();
    for (const [tool, a, c, what] of [["select", [2, 2, 2], [2, 2, 3], "a face dragged with ➤ Select"], ["eraser", [2, 2, 2], [2.4, 2.2, 2], "⌫ Eraser"], ["pushpull", [2, 2, 2], [2, 2, 3], "⇧ Push/Pull"]]) for (const key of ["Escape", "Control+z"]) {
      await ev((t) => { H3PushPull.setSel({}); H3PushPull.tool(t); }, tool); const s0 = await snap(), u0 = await ev(() => H3PushPull.state.undo.length); await drag(a, c, key); const s1 = await snap(), u1 = await ev(() => H3PushPull.state.undo.length);
      check(what + " + " + key + " before letting go: as it was, the steps before it kept", s1 === s0 && u1 === u0, { same: s1 === s0, u0, u1 });
    }
    await ev(() => { H3PushPull.setSel({}); H3PushPull.tool("rect"); }); await p.mouse.move(...await at([0, 0, 2])); await wait(60); await p.mouse.down(); await p.mouse.up(); await p.mouse.move(...await at([1.5, 1.4, 2])); await p.keyboard.type("2,2"); await p.keyboard.press("Enter"); await wait(300);
    await ev(() => H3PushPull.tool("pushpull")); await p.mouse.move(...await at([1, 1, 2])); await p.mouse.down(); await p.mouse.up(); await p.mouse.move(...await at([1, 1, 1.4])); await p.keyboard.type("1"); await p.keyboard.press("Enter"); await wait(300);
    check("a corner cut with the mouse: ▭ from the corner, ⇧ 1 m in = 28 m³, 9 faces", (await ev(() => window.__vol())) === 28 && (await ev(() => H3PushPull.state.M.f.length)) === 9, await ev(() => [window.__vol(), H3PushPull.state.M.f.length]));
    // names
    await ev(() => H3PushPull.save(true)); const n2 = await fresh(); await ev(() => H3PushPull.save(true));
    await ev(() => { H3PushPullFrame.saveAs(); }); await wait(300); await p.fill(".ppask input", n1); await p.keyboard.press("Enter"); await wait(700);
    const asked = await ev(() => [...document.querySelectorAll("dialog[open]")].map((d) => d.innerText).join("")); await p.keyboard.press("Escape"); await wait(500);
    check("Save as another model's name asks first; Cancel = that model as it was", /already a model called/.test(asked) && (await api(n1)).model.f.length === 9, asked);
    // delete right after a change
    await ev(() => { const h = H3PushPull, s = h.snapshot(); PPGeo.addFace(h.state.M, [[8, 0, 0], [9, 0, 0], [9, 1, 0], [8, 1, 0]]); h.commit("x", s); H3PushPullFrame.del(); }); await wait(300); await p.fill(".ppask input", "DELETE"); await p.keyboard.press("Enter"); await wait(2600);
    check("🗑 right after a change: the model stays deleted", !(await names()).includes(n2), await names());
    // a building part
    await fresh(); await ev(() => { const h = H3PushPull, s = h.snapshot(); PPArch.of(h.state.M); h.commit("x", s); H3PushPull.tool("furniture"); }); const f = await at([-0.5, 3, 0]); await p.mouse.move(...f); await wait(80); await p.mouse.down(); await p.mouse.up(); await wait(500); await ev(() => H3PushPull.tool("select"));
    const items = await ev(() => H3PushPull.state.M.arch.items.length), s2 = await snap(), it = await ev(() => { const a = H3PushPull.state.M.arch, x = PPArch.selBox(a, { ak: "item", id: a.items[0].id }); return [0, 1, 2].map((k) => (x.min[k] + x.max[k]) / 2); });
    await drag(it, [it[0], it[1] - 2, it[2]], "Escape"); const s3 = await snap(); await ev(() => H3PushPull.tool("select")); await drag(it, [it[0], it[1] - 2, it[2]]);
    check("a piece of furniture dragged + Esc goes back; without Esc it moves", items === 1 && s3 === s2 && (await snap()) !== s2, { items, back: s3 === s2 });
    // a solid's operation
    await fresh(); await ev(() => { H3PushPull.state.M.f = []; H3PushPull.state.M.v = []; H3PushPull.commit("clear", H3PushPull.snapshot()); return PPPrim.make("pr_box"); }); await p.waitForFunction(() => (H3PushPull.state.M.solids || []).length === 1 && !PPSolid.busy(), null, { timeout: 120000 }); await wait(500);
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.tool("select"); H3PushPull.setSel({}); }); await wait(900);
    const under = {}; for (const [k, q] of [["edge", [0.6, 0, 1]], ["front", [0.5, 0, 0.5]], ["top", [0.5, 0.5, 1]]]) {
      const w = await ev((t) => { const M = H3PushPull.state.M; return [0, 1, 2].map((i) => { const L = M.v.map((v) => v[i]), a = Math.min(...L); return a + (Math.max(...L) - a) * t[i]; }); }, q), a = await at(w);
      await p.mouse.move(a[0] - 6, a[1]); await p.mouse.move(a[0], a[1], { steps: 3 }); await wait(150); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await wait(400);
      under[k] = await ev(() => { const m = document.querySelector("#ppFaceMenu .h"); return m && m.textContent; }); await ev(() => PPFaceMenu.closeMenu()); await p.keyboard.press("Escape"); await ev(() => { H3PushPull.tool("select"); H3PushPull.setSel({}); }); await wait(250);
    }
    check("right-click a solid: the menu is for what is under the pointer - an edge, the front, the top (it looked 112 px lower)", /^╱ An edge of/.test(under.edge) && /^▢ A face of/.test(under.front) && /^▢ A face of/.test(under.top), under);
    const solid = await ev(() => { H3PushPull.setSel({ f: H3PushPull.state.M.f.map((F) => F.id), e: [] }); return H3PushPull.snapshot(); }); await ev(() => PPSolid.run("sx_fillet")); await wait(600); await p.waitForFunction(() => !PPSolid.busy(), null, { timeout: 120000 }); const on = await ev(() => !!PPSolid.sess());
    const cv = await ev(() => { const c = H3PushPull.state.V.canvas; c.focus(); const r = c.getBoundingClientRect(); return [r.left + 30, r.top + r.height - 40]; }); await p.mouse.move(...cv); await p.keyboard.press("Control+z"); await wait(500);
    check("Ctrl+Z while ◜ Fillet is being set up cancels the fillet - the box stays", on && (await ev(() => !PPSolid.sess() && (H3PushPull.state.M.solids || []).length)) === 1 && (await ev(() => PPGeo.toJson(H3PushPull.state.M).f.length)) === JSON.parse(solid).f.length, on);
    // the window goes with a big model just changed
    const n4 = await fresh(); await ev(() => { const h = H3PushPull, s = h.snapshot(), M = h.state.M; for (let i = 0; i < 1500; i++) { const a = M.v.length; M.v.push([i, 10, 0], [i + 0.9, 10, 0], [i, 11, 0]); M.f.push({ id: M.n++, loops: [[a, a + 1, a + 2]], mat: null, grp: null }); } h.commit("big", s); });
    const nf = await ev(() => H3PushPull.state.M.f.length); await p.reload({ waitUntil: "domcontentloaded" }); await boot();
    check("a big model changed just before the window went: the change is there (a beacon holds 64 KB only)", nf > 1500 && (await api(n4)).model.f.length === nf && (await ev(() => H3PushPull.state.M.f.length)) === nf, [nf, (await api(n4)).model && (await api(n4)).model.f.length]);
    check("no page errors", !errs.length, errs);
  } catch (e) { check("the walk", false, String(e.stack).slice(0, 700)); }
  finally { await b.close(); for (const n of await names()) if (!had.has(n)) await api(n, "DELETE"); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
