#!/usr/bin/env node
/* bitGen Studio — 3.193.0 in a REAL browser: "show preview" (the voice assistant's show ▸ preview, and anything still pressing
 * the retired Preview button) opens the PREVIEW DIALOG on the newest picture of the Gallery; nothing to show = said in words.
 * Tim (verbatim): "\"show preview\" should open preview dialog instead". Against the running app (H3_URL, default :8311). */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.193 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const P = "e2e_pv3193";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const pd = path.join(ROOT, "projects", P);
  try {
    await post("/api/projects/load", { name: P });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ShowPreview && window.H3Voice && H3Voice.act, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    const empty = await ev(async () => { const any = !!document.querySelector("[data-lb-url]"); if (any) return { skip: true }; try { await H3Voice.act({ do: "show", docker: "preview" }); return { said: "" }; } catch (e) { return { said: e.message }; } });
    check("nothing to show: said in words", empty.skip || /nothing to preview yet/.test(empty.said), empty);
    // a picture in the project's outputs -> the Gallery
    const out = (await (await fetch(URL_ + "api/projects")).json().catch(() => ({}))) || {};
    const od = path.join(pd, "output"); fs.mkdirSync(od, { recursive: true });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=0xd04020:s=320x192:r=24:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(od, "pv_newest.mp4")]);
    await ev(() => { if (typeof refreshGallery === "function") refreshGallery(); });
    await p.waitForFunction(() => !!document.querySelector("[data-lb-url]"), null, { timeout: 15000 }).catch(() => {});
    const r = await ev(async () => { const s = await H3Voice.act({ do: "show", docker: "preview" }); return { s, open: document.getElementById("lb").open, name: document.getElementById("lb_name").textContent }; });
    check("the voice's show ▸ preview opens the preview dialog on the Gallery's newest video", r.open && /shown: the preview/.test(r.s) && /pv_newest\.mp4$/.test(r.name), r);
    await ev(() => document.getElementById("lb").close());
    await ev(() => document.getElementById("tPv").click());
    await p.waitForTimeout(300);
    check("the retired Preview button, pressed by code, opens the dialog too", await ev(() => document.getElementById("lb").open));
    await ev(() => document.getElementById("lb").close());
    check("no page errors", errs.length === 0, errs);
    void out;
  } catch (e) {
    check("the browser run finished", false, String(e && e.stack || e).slice(0, 900));
  } finally {
    await b.close();
    try { fs.rmSync(pd, { recursive: true, force: true }); } catch { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
