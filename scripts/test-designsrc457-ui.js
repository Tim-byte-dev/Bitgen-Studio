#!/usr/bin/env node
/* bitGen Studio 3.457.0 against the RUNNING app (+ a real browser): a 🎯 design whose spec uses REAL pictures (a site's, gathered by the
 * designer - lib/designSources.js) - the image editor loads each from /api/design/source and puts it in its layer, cover-fitted (the
 * background and a feature picture), no AI picture asked for; an address on the internet in the spec is never loaded; the route never serves
 * a file outside the project's designs folder. Tim: "can we add images and video to the designer and ask him to scrape the web from a site
 * we choose ...". Screenshot /tmp/designsrc457.png */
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
const core = require("../lib/core");
(async () => {
  const BGI = await require("./bgikeep").snap(process.env.H3_URL || "http://127.0.0.1:8311/");   // 3.458.0: the .bgi files the designs make go again
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  // the gathered pictures, where gather puts them (the open project's designs/sources/<host>/)
  let cur = "default"; try { cur = (await (await fetch(URL_ + "api/projects")).json()).current || "default"; } catch (e) { /* default */ }
  const dir = path.join(core.projDir(cur), "designs", "sources", "zzui457.example");
  fs.mkdirSync(dir, { recursive: true });
  execSync(`ffmpeg -y -v error -f lavfi -i color=c=0xd02020:s=320x240 -frames:v 1 "${path.join(dir, "red.png")}"`);
  execSync(`ffmpeg -y -v error -f lavfi -i color=c=0x2040e0:s=200x200 -frames:v 1 "${path.join(dir, "blue.png")}"`);
  const src = (n) => "/api/design/source?f=" + encodeURIComponent("sources/zzui457.example/" + n);
  const SPEC = { kind: "poster", title: "Site pictures 457", background: { src: src("red.png"), gradient: { stops: ["#000000", "#111111"] } }, layers: [
    { type: "image", name: "Feature", src: src("blue.png"), x: 0.25, y: 0.3, w: 0.5, h: 0.3 },
    { type: "image", name: "Outside", src: "https://example.com/x.png", x: 0, y: 0, w: 0.1, h: 0.1 },
    { type: "text", name: "Title", text: "FROM THE SITE", x: 0.08, y: 0.75, w: 0.84, size: 0.06, color: "#ffffff", align: "center" }] };
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const outside = []; p.on("request", (rq) => { if (/example\.com/.test(rq.url())) outside.push(rq.url()); });
  const answers = []; await p.route("**/api/agent/answer", (r) => { try { answers.push(JSON.parse(r.request().postData() || "{}")); } catch (e) { /* fine */ } r.fulfill({ json: { ok: true } }); });
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    const bad = await fetch(URL_ + "api/design/source?f=" + encodeURIComponent("../../config.json"));
    const good = await fetch(URL_ + "api/design/source?f=" + encodeURIComponent("sources/zzui457.example/red.png"));
    check("/api/design/source serves a gathered picture, and nothing outside the project's designs folder", good.status === 200 && /image\/png/.test(good.headers.get("content-type") || "") && bad.status === 404, { good: good.status, bad: bad.status });
    const th = await (await fetch(URL_ + "api/design/themes")).json();
    check("/api/design/themes answers (the designer's remembered pieces and sites)", th.ok === true && Array.isArray(th.themes), th);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3AppTools && window.PCDesign && window.mountImageEditor, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    await ev(() => { window.__gens = []; window.generateFrom = async (gm, t) => { window.__gens.push({ gm, t }); }; });
    await ev((spec) => window.H3AppTools.run({ id: "d457", action: { do: "editor_design", spec } }), SPEC);
    for (let i = 0; i < 40 && !answers.find((x) => x.id === "d457"); i++) await p.waitForTimeout(250);
    const ans = answers.find((x) => x.id === "d457") || {};
    let res = {}; try { res = JSON.parse(ans.result || "{}"); } catch (e) { res = {}; }
    const a = await ev(() => { const E = window.imageEditorInstance && window.imageEditorInstance.E, S = E && E.S; if (!S) return {};
      const L = (n) => S.layers.find((x) => x.name === n), at = (n, x, y) => Array.from(L(n).canvas.getContext("2d").getImageData(x, y, 1, 1).data);
      return { names: S.layers.map((x) => x.name + ":" + x.type), w: S.w, h: S.h, bg: at("Background", 40, 40), bgEdge: at("Background", S.w - 5, S.h - 5), mid: at("Feature", Math.round(S.w / 2), Math.round(S.h * 0.45)), out: at("Feature", 20, 20), gens: window.__gens.slice() }; });
    check("🎯 editor_design with real pictures: the poster is built, the answer says which pictures went in (Background, Feature)", ans.ok === true && a.w === 1754 && (res.placed || []).join("|") === "Background|Feature", { ok: ans.ok, placed: res.placed, why: ans.why });
    check("…the site's picture IS the background, cover-fitted to the whole poster (red to the corner)", a.bg[0] > 180 && a.bg[2] < 70 && a.bgEdge[0] > 180, { bg: a.bg, edge: a.bgEdge });
    check("…the other picture is in the Feature layer's box only (blue inside, clear outside)", a.mid[2] > 180 && a.mid[0] < 80 && a.out[3] === 0, { mid: a.mid, out: a.out });
    check("…no AI picture was asked for, and the address on the internet was never loaded (its layer left out)", a.gens.length === 0 && outside.length === 0 && !a.names.some((n) => /^Outside/.test(n)), { gens: a.gens, outside, names: a.names });
    await p.screenshot({ path: "/tmp/designsrc457.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
  finally {
    await b.close();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* gone */ }
  }
  BGI.put();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
