#!/usr/bin/env node
/* bitGen Studio — 3.579.0 in a REAL browser: ✨ Photo keeps what the photo has outside the render's outline. Tim: "fix the daz generation, it seems to be cutting too much away".
 * The AI server is stubbed: step 1 gives the model back changed, with a red "hair" standing out 40 px past the box's outline on every side it can; step 2 fills blue. */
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
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && document.getElementById("tX_pushpulldock") && window.H3SketcherReal, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.V, null, { timeout: 40000 });
    await p.waitForTimeout(1200); await ev(() => H3PushPull.newModel()); await p.waitForFunction(() => !H3PushPull.state.M.f.length, null, { timeout: 10000 });
    await ev(() => { const G = PPGeo, S = H3PushPull.state, before = H3PushPull.snapshot(); const F = G.addFace(S.M, [[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]]); G.pushPull(S.M, F.id, 1.5); H3PushPull.commit("t", before); S.V.view("iso"); S.V.extents(); });
    await p.waitForTimeout(800);

    // the AI server stubbed: window.__answer(rec) -> "same" | "changed" | "blue" | "grey" | "ref" (picture 3 back) | "refuse"
    await ev(() => {
      const J = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json" } });
      window.__sent = []; window.__saved = []; window.__n = 0; window.__hold = false; const real = window.fetch.bind(window);
      const draw = async (rec, how) => { const bm = await createImageBitmap(rec.crop), c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const g = c.getContext("2d");
        if (how === "grey") { g.fillStyle = "#808080"; g.fillRect(0, 0, c.width, c.height); }
        else if (how === "blue") { g.fillStyle = "#1030e0"; g.fillRect(0, 0, c.width, c.height); for (let x = 0; x < c.width; x += 9) { g.fillStyle = x % 18 ? "#1838d8" : "#0828e8"; g.fillRect(x, 0, 4, c.height); } }
        else if (how === "hair") { const M = document.createElement("canvas"); M.width = c.width; M.height = c.height; const q = M.getContext("2d"); q.drawImage(bm, 0, 0); const im = q.getImageData(0, 0, c.width, c.height), D = im.data; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
          for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const o = (y * c.width + x) * 4; if (Math.abs(D[o] - 128) > 12 || Math.abs(D[o + 2] - 128) > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); D[o] = Math.abs(D[o] - 48); D[o + 1] = Math.abs(D[o + 1] - 48); D[o + 2] = Math.abs(D[o + 2] - 48); } }
          window.__box = [x0, y0, x1, y1]; g.fillStyle = "#808080"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#d02020"; const cx = (x0 + x1) / 2; g.fillRect(cx - 50, y0 - 40, 100, 90); q.putImageData(im, 0, 0);
          const cut = q.getImageData(0, 0, c.width, c.height), E = cut.data; for (let o = 0; o < E.length; o += 4) if (E[o] === 128 && E[o + 1] === 128 && E[o + 2] === 128) E[o + 3] = 0; q.putImageData(cut, 0, 0); g.drawImage(M, 0, 0); }
        else if (how === "ref") { const r = await createImageBitmap(rec.ref1); g.drawImage(r, 0, 0, c.width, c.height); }
        else { g.drawImage(bm, 0, 0); if (how === "changed") { g.globalCompositeOperation = "difference"; g.fillStyle = "#303030"; g.fillRect(0, 0, c.width, c.height); } }
        return new Promise((ok) => c.toBlob(ok, "image/png")); };
      window.fetch = async (u, o) => {
        const s = String(u);
        if (s.startsWith("/api/aiedit/engines")) return J({ edit: [{ id: "stub_edit", name: "Stub edit" }] });
        if (s === "/api/aiedit") { const rec = {}; for (const [k, v] of o.body.entries()) rec[k] = v; window.__sent.push(rec); rec.nth = window.__sent.length;
          if (window.__answer(rec) === "refuse") return J({ error: "no edit model can fill here" }, 400);
          const id = "ui579_" + (++window.__n); window["__job_" + id] = rec; return J({ jobs: [{ id }] }); }
        const m = s.match(/^\/api\/jobs\/(ui579_\d+)/); if (m) return J(window.__hold ? { status: "running" } : { status: "done", outputs: [m[1] + ".png"] });
        const mo = s.match(/^\/outputs\/(ui579_\d+)\.png/);
        if (mo) { const rec = window["__job_" + mo[1]]; return new Response(await draw(rec, window.__answer(rec)), { headers: { "Content-Type": "image/png" } }); }
        if (s === "/api/sketcher/photo") { window.__gal = { drop: JSON.parse(o.body.get("drop")), name: o.body.get("name"), size: o.body.get("file").size }; return J({ name: "ui579_done.png", dropped: window.__gal.drop.length }); }
        if (s === "/api/passets" && o && o.method === "POST") { window.__saved.push(o.body.get("file")); return J({ name: "ui579_photo_" + window.__saved.length + ".png" }); }
        return real(u, o);
      };
      refs.length = 0;
      // reference pictures: a striped place (a copied reference has other outlines), a red "environment"
      window.__mkRef = (role, col) => { const c = document.createElement("canvas"); c.width = 96; c.height = 64; const g = c.getContext("2d"); g.fillStyle = col || "#c83c14"; g.fillRect(0, 0, 96, 64);
        if (!col) for (let y = 0; y < 64; y += 8) { g.fillStyle = y % 16 ? "#f0e040" : "#2040a0"; g.fillRect(0, y, 96, 4); }
        return { url: c.toDataURL("image/png"), role }; };
    });
    const px = async (expr, pts) => ev(async (a) => { const bm = await createImageBitmap(new Function("return " + a.expr)()), c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const g = c.getContext("2d"); g.drawImage(bm, 0, 0);
      return { w: bm.width, pts: a.pts.map((q) => Array.from(g.getImageData(Math.round(q[0] * (bm.width - 1)), Math.round(q[1] * (bm.height - 1)), 1, 1).data)) }; }, { expr, pts });
    const near = (a, b2, d) => a.slice(0, 3).every((v, i) => Math.abs(v - b2[i]) <= (d || 14));
    const answer = (src) => ev((s) => { window.__answer = new Function("rec", s); }, src);
    const setRefs = (list) => ev((l) => { refs.length = 0; l.forEach((x) => refs.push(window.__mkRef(x[0], x[1]))); }, list);
    const runIt = (text) => ev(async (t) => { window.__sent = []; window.__saved = []; document.getElementById("prompt").value = t; try { await H3SketcherReal.run(t); } catch (e) { return String(e.message || e); } return null; }, text);
    const sentNow = () => ev(() => window.__sent.map((r) => ({ prompt: r.prompt, fill: r.fill_edit || null, board: !!r.ref1, ref0: r.ref0 ? r.ref0.name : null })));
    const lastNow = () => ev(() => Object.assign({}, H3SketcherReal.last(), { msg: document.getElementById("ppMsg").textContent }));
    const CORNERS = [[0.02, 0.02], [0.98, 0.02], [0.02, 0.98], [0.5, 0.5]];

    // ---- the photo's hair, 40 px above the box
    await setRefs([]); await answer('return rec.fill_edit === "1" ? "blue" : "hair";');
    const err = await runIt("a man by a lake"), sent = await sentNow(), last = await lastNow();
    const got = await ev(async () => { const bm = await createImageBitmap(window.__saved[0]), c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const g = c.getContext("2d"); g.drawImage(bm, 0, 0); const [x0, y0, x1] = window.__box, cx = Math.round((x0 + x1) / 2), at = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data).slice(0, 3);
      return { box: window.__box, top: at(cx, y0 - 20), rim: at(cx, y0 - 38), side: at(cx - 46, y0 - 20), above: at(cx, y0 - 60), corner: at(5, 5), beside: at(cx - 70, y0 - 20) }; });
    check("two steps, no error; the outline was read from the photo", !err && sent.length === 2 && last.outline && last.outline.read && last.outline.grown > 2000, { err, last });
    check("what stands out past the render's outline is in the finished photo, to its rim (the old version painted the place over it)", near(got.top, [208, 32, 32], 6) && near(got.rim, [208, 32, 32], 30) && near(got.side, [208, 32, 32], 30), got);
    check("…the place is right beside it and above it - no grey, no green", near(got.above, [16, 48, 224], 40) && near(got.beside, [16, 48, 224], 40) && near(got.corner, [16, 48, 224], 40), got);
    // ---- put into an environment picture: the same
    await setRefs([["environment", "#c83c14"]]); await answer('return rec.fill_edit === "1" ? "blue" : "hair";'); await ev(() => { refs.length = 0; refs.push(window.__mkRef("environment", "#208040")); });
    const err2 = await runIt("a man by a lake"), l2 = await lastNow(), g2 = await ev(async () => { const bm = await createImageBitmap(window.__saved[0]), c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const g = c.getContext("2d"); g.drawImage(bm, 0, 0); const [x0, y0, x1] = window.__box, cx = Math.round((x0 + x1) / 2); return { top: Array.from(g.getImageData(cx, y0 - 20, 1, 1).data), far: Array.from(g.getImageData(5, 5, 1, 1).data) }; });
    check("into an environment picture: the hair is kept there too, the picture is round it", !err2 && l2.mode === "place" && l2.outline.read && near(g2.top, [208, 32, 32], 6) && near(g2.far, [32, 128, 64], 10), { err2, l2, g2 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("ran without throwing", false, String(e && e.stack || e)); }
  finally { try { await ev(() => { refs.length = 0; }); } catch (e) { /* gone */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exitCode = fail ? 1 : 0;
})();
