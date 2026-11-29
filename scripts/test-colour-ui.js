// bitGen Studio — scripts/test-colour-ui.js (3.41.0): 🎨 Colour ▸ 🎛 Colour space in the page - a flat S-Log3 grey card
// (made with ffmpeg) on V1: Input = Sony S-Log3 changes the canvas picture to what the look table says (the table the
// compile bakes), Output sRGB follows, ⇉ Same file reaches the other clip of the file, the export body carries it all, and
// Display puts the picture back. Run against the running app (H3_URL, default :8311). No Playwright = SKIP (exit 0).
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const P = "zz_colourui_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); }
};
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} :
  { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "colourui_"));
// a flat card at code 105 (~ S-Log3's 18% grey, 420/1023), full-range RGB as the browser decodes it
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=0x696969:size=320x180:rate=15:duration=2",
  "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "10", "-deadline", "realtime", "-pix_fmt", "yuv420p", path.join(T, "slog3card.webm")]);

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1200 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    await api("/api/projects/new", { name: P });
    await api("/api/projects/load", { name: P });
    const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, "slog3card.webm"))]), "slog3card.webm");
    await fetch(URL_ + "api/passets", { method: "POST", body: fd });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlColour && window.H3ClipFx && window.H3Colour && window.TlColourSpace, null, { timeout: 30000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => {
      tl.video = [{ name: "slog3card.webm", src: "video", in: 0, out: 2, dur: 2, start: 0, opacity: 1 },
                  { name: "slog3card.webm", src: "video", in: 0, out: 1, dur: 2, start: 2, opacity: 1 }];
      tl.vlayers = []; tl.images = []; delete tl.captions; delete tl.colour;
      tlSave(); renderTimeline();
      window.__c = tl.video[0];
      TlCanvas.select(__c, TlCanvas.layerOf(__c));
      TlColour.open();
      // the centre pixel of the canvas picture at 0.5 s (the canvas's own seek, then its snapshot)
      window.__px = async () => {
        const t = 0.5; TlCanvas.go(t);
        for (let i = 0; i < 60; i++) { TlCanvas.draw(); const v = TlCanvas.box(tl.video[0], "v1", t).src; if (v && v.readyState >= 2 && !v.seeking) break; await new Promise((r) => setTimeout(r, 100)); }
        await new Promise((r) => setTimeout(r, 250)); TlCanvas.draw();
        const im = new Image(); im.src = TlCanvas.snapshot(); await im.decode();
        const cv = document.createElement("canvas"); cv.width = 64; cv.height = 36; const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, 64, 36);
        return Array.from(g.getImageData(32, 18, 1, 1).data).slice(0, 3);
      };
    });
    await p.waitForFunction(() => document.getElementById("tcsIn") && document.getElementById("tcsOut"), null, { timeout: 10000 });
    const ui = await p.evaluate(() => ({ opts: [...document.querySelectorAll("#tcsIn option")].map((o) => o.value), groups: [...document.querySelectorAll("#tcsIn optgroup")].map((g) => g.label),
      sel: document.getElementById("tcsIn").value, out: document.getElementById("tcsOut").value, msg: document.getElementById("tcsMsg").textContent }));
    check("🎛 Colour space: Display selected, every camera input listed in its maker's group, output Rec.709", ui.sel === "display" && ui.out === "rec709" && ui.opts.length === H3Opts() && ui.groups.includes("Sony") && ui.groups.includes("ARRI") && /No transform/.test(ui.msg), ui);
    const before = await p.evaluate(() => window.__px());
    check("the card shows as it is with Display (code ~105)", Math.abs(before[1] - 105) <= 4, before);
    await p.evaluate(() => { const s = document.getElementById("tcsIn"); s.value = "slog3"; s.dispatchEvent(new Event("change")); });
    const managed = await p.evaluate(async (b0) => {
      const X = H3ClipFx, fx = H3Colour.withOut(X.normalize(tl.video[0].fx)), L = X.buildLut(fx), c = b0.map((v) => v / 255);
      const want = X.sampleCube({ size: X.LUT_SIZE, min: [0, 0, 0], max: [1, 1, 1], data: L }, c[0], c[1], c[2]).map((v) => Math.round(v * 255));
      return { fx: tl.video[0].fx, now: await window.__px(), want, msg: document.getElementById("tcsMsg").textContent };
    }, before);
    check("Input = Sony S-Log3: fx.cin stored, the picture = the look table's value for the card (±3)", managed.fx && managed.fx.cin === "slog3" && managed.now.every((v, i) => Math.abs(v - managed.want[i]) <= 3)
      && Math.abs(managed.now[1] - before[1]) > 2 && /ACEScct/.test(managed.msg), managed);
    await p.evaluate(() => { const s = document.getElementById("tcsOut"); s.value = "srgb"; s.dispatchEvent(new Event("change")); });
    const srgb = await p.evaluate(async (b0) => {
      const X = H3ClipFx, fx = H3Colour.withOut(X.normalize(tl.video[0].fx)), L = X.buildLut(fx), c = b0.map((v) => v / 255);
      const want = X.sampleCube({ size: X.LUT_SIZE, min: [0, 0, 0], max: [1, 1, 1], data: L }, c[0], c[1], c[2]).map((v) => Math.round(v * 255));
      return { colour: tl.colour, fxOut: fx.cout, now: await window.__px(), want, msg: document.getElementById("tcsMsg").textContent };
    }, before);
    check("Output = sRGB: tl.colour.out, the canvas follows it (= the table, ±3), the clip's own fx has no cout", srgb.colour && srgb.colour.out === "srgb" && srgb.fxOut === "srgb"
      && srgb.now.every((v, i) => Math.abs(v - srgb.want[i]) <= 3) && Math.abs(srgb.now[1] - managed.now[1]) > 1 && !("cout" in (managed.fx || {})) && /1 clip/.test(srgb.msg), srgb);
    await p.evaluate(() => document.getElementById("tcsAll").click());
    const same = await p.evaluate(() => ({ other: tl.video[1].fx, msg: document.getElementById("tcsMsg").textContent, body: TlExportBody(tl) }));
    check("⇉ Same file: the other clip of the file gets S-Log3", same.other && same.other.cin === "slog3" && /1 other clip/.test(same.msg), same);
    check("the export body carries the output and each clip's input", same.body.colour && same.body.colour.out === "srgb" && same.body.video.every((v) => v.fx && v.fx.cin === "slog3"), { colour: same.body.colour, v: same.body.video.map((v) => v.fx) });
    const stored = await p.evaluate(() => JSON.parse(store.get("tl") || "{}"));
    check("saved with the timeline", stored.colour && stored.colour.out === "srgb" && stored.video[0].fx.cin === "slog3", { colour: stored.colour, fx: stored.video && stored.video[0].fx });
    await p.evaluate(() => { const s = document.getElementById("tcsIn"); s.value = "display"; s.dispatchEvent(new Event("change")); });
    const back = await p.evaluate(async () => ({ fx: tl.video[0].fx, now: await window.__px() }));
    check("Display again: the input gone, the picture as it was", !back.fx && back.now.every((v, i) => Math.abs(v - before[i]) <= 2), { back, before });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  try { fs.rmSync(path.join(__dirname, "..", "projects", P), { recursive: true, force: true }); } catch { /* left */ }
  fs.rmSync(T, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
function H3Opts() { return require(path.join(__dirname, "..", "static", "colourmgmt.js")).INPUTS.length; }
