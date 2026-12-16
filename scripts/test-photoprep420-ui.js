#!/usr/bin/env node
/* bitGen Studio 3.420.0 against the RUNNING app (+ a real browser): 🖼 THE DESIGNER PREPARES PHOTOS FOR A WEBSITE. Tim (16 Dec, verbatim):
 * "i would like to ask my graphic designer to prepare photos for a website, the select dialog comes up and the specialist edits the file,
 * removes the background and adds a watermark if user asks for watermark. resize for thumbnails and product page".
 *   ✨ quick prompt: pick him, ask (Enter) - his answer with its PHOTOS line (a stand-in for his LLM: /api/quick/talk) -> the window comes up
 *   with white / "Tiger Art" / 400 / 1200; two photos picked (real PNGs - a red box on grey, a blue disc on beige) -> the page's real work:
 *   the cut-out mask (scripts/subject_matte.py's no-model mode stands in for the AI matte), trimmed, centred on white, the watermark on the
 *   product size, saved through the real /api/photoprep/save -> the files checked pixel by pixel (python PIL); ⬇ the .zip; his line in the chat. */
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
const NAME = "UI420 Kevin Ray";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), P = require(path.join(ROOT, "lib", "photoPrep.js"));
  const os = require("os"), { spawnSync } = require("child_process");
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", designer: true, llm_file: "stand-in.gguf", bitgen: { speaksAs: "Kevin" } }));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui420-")), A = path.join(tmp, "Red Box.png"), Bp = path.join(tmp, "blue disc.png");
  const mk = spawnSync("python3", ["-c", `from PIL import Image, ImageDraw
a = Image.new("RGB", (800, 600), (200, 200, 200)); ImageDraw.Draw(a).rectangle([500, 150, 699, 449], fill=(220, 30, 30)); a.save(${JSON.stringify(A)})
b = Image.new("RGB", (500, 900), (240, 225, 200)); ImageDraw.Draw(b).ellipse([100, 300, 399, 599], fill=(30, 60, 220)); b.save(${JSON.stringify(Bp)})`], { encoding: "utf8" });
  if (mk.status !== 0) { console.log("FAIL: could not make the test photos " + mk.stderr); process.exit(1); }
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let batch = "";
  // his answer (a stand-in for his LLM - the PHOTOS line read by the real lib); the AI matte = scripts/subject_matte.py's no-model mode
  await p.route("**/api/quick/talk", async (r) => {
    const pp = P.parse("On it - pick them and I'll cut them out.\nPHOTOS: background white; watermark \"Tiger Art\"; thumbnail 400x400; product 1200x1200; format png");
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, speaks: "Kevin", reply: pp.text, photos: Object.assign(pp.photos, { who: NAME, speaks: "Kevin" }), suggestions: [], replies: [], sources: [], maps: [] }) });
  });
  await p.route("**/api/photoprep/status", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ installed: true }) }));
  let mattes = 0;
  await p.route("**/api/subject/matte", async (r) => {
    mattes++; const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ui420m-")), inp = path.join(dir, "in.png"), out = path.join(dir, "m.png"), job = path.join(dir, "j.json");
    fs.writeFileSync(inp, r.request().postDataBuffer()); fs.writeFileSync(job, JSON.stringify({ input: inp, output: out, fake: true }));
    const q = spawnSync("python3", [path.join(ROOT, "scripts", "subject_matte.py"), job], { encoding: "utf8" });
    if (q.status !== 0) return r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: q.stderr.slice(-300) }) });
    await r.fulfill({ status: 200, contentType: "image/png", body: fs.readFileSync(out) }); fs.rmSync(dir, { recursive: true, force: true });
  });
  p.on("response", (res) => { const m = /\/api\/photoprep\/save\?batch=([^&]+)/.exec(res.url()); if (m) batch = decodeURIComponent(m[1]); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3PhotoPrep, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpText").fill("Kevin, can you prepare the product photos for the shop? White background, put Tiger Art on them");
    await p.locator("#qpText").press("Enter");
    await p.waitForSelector("#wphDlg[open]", { timeout: 15000 });
    const o = await ev(() => ({ title: document.querySelector("#wphDlg h3").textContent, bg: document.getElementById("wphBg").value, wm: document.getElementById("wphWm").value, tw: document.getElementById("wphTw").value, pw: document.getElementById("wphPw").value, fmt: document.getElementById("wphFmt").value }));
    check("his PHOTOS line -> the window comes up: \"🖼 Kevin prepares photos for the website\", white, watermark \"Tiger Art\", 400 / 1200, png",
      /Kevin prepares photos for the website/.test(o.title) && o.bg === "#ffffff" && o.wm === "Tiger Art" && o.tw === "400" && o.pw === "1200" && o.fmt === "png", o);
    // the select dialog comes up by itself (bitGen's own Open dialog): go to the folder, pick both (Ctrl-click), Open
    await p.waitForSelector(".fdlg .fd-main", { state: "visible", timeout: 15000 });
    check("…and the select dialog comes up by itself (bitGen's Open dialog, several files allowed)", await ev(() => !!document.querySelector(".fdlg .fd-main")));
    await ev(() => document.querySelector(".fdlg .fd-addr").dispatchEvent(new MouseEvent("click")));
    await p.fill(".fdlg .fd-addrin", tmp); await p.press(".fdlg .fd-addrin", "Enter");
    await p.waitForFunction(() => document.querySelectorAll(".fdlg .fd-main [data-i]").length === 2 && /blue disc/.test(document.querySelector(".fdlg .fd-main").textContent), null, { timeout: 15000 });
    await p.click('.fdlg .fd-main [data-i="0"]'); await p.click('.fdlg .fd-main [data-i="1"]', { modifiers: ["Control"] });
    await p.click(".fdlg .fd-ok");
    await p.waitForFunction(() => /photos ready|could be done|⚠|not installed/.test(document.getElementById("wphMsg").textContent), null, { timeout: 60000 }).catch(() => {});
    const msg = await ev(() => document.getElementById("wphMsg").textContent);
    check("two photos picked: \"✓ 2 photos ready - 2 thumbnails (400 × 400) and 2 product photos (1200 × 1200), white background, watermark …\" - each cut out (the matte asked twice)",
      /^✓ 2 photos ready - 2 thumbnails \(400 × 400\) and 2 product photos \(1200 × 1200\), white background, watermark "Tiger Art" on the product photos, \.png/.test(msg) && mattes === 2, [msg, mattes]);
    const L = P.list(batch);
    check("…saved in the project's web-photos/<batch>/ (4 files), shown as thumbnails, ⬇ All as a .zip", L.files.map((f) => f.name).join() === "blue-disc_product.png,blue-disc_thumb.png,red-box_product.png,red-box_thumb.png"
      && (await ev(() => document.querySelectorAll("#wphGrid .wphcell img").length)) === 4 && (await ev(() => document.getElementById("wphZip").style.display !== "none" && /\/api\/photoprep\/zip\//.test(document.getElementById("wphZip").href))), L.files);
    // the pixels (python PIL)
    const px = spawnSync("python3", ["-c", `import json
from PIL import Image
d = ${JSON.stringify(L.folder)}
o = {}
for n in ["red-box_product.png", "red-box_thumb.png", "blue-disc_product.png"]:
    im = Image.open(d + "/" + n).convert("RGB"); w, h = im.size
    red = [(x, y) for x in range(0, w, 4) for y in range(0, h, 4) if im.getpixel((x, y))[0] > 180 and im.getpixel((x, y))[1] < 80]
    blue = [(x, y) for x in range(0, w, 4) for y in range(0, h, 4) if im.getpixel((x, y))[2] > 180 and im.getpixel((x, y))[0] < 80]
    pts = red or blue
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    dark = sum(1 for x in range(int(w * .55), w, 2) for y in range(int(h * .9), h, 2) if max(im.getpixel((x, y))) < 160 and max(im.getpixel((x, y))) - min(im.getpixel((x, y))) < 24)
    o[n] = {"size": [w, h], "corner": im.getpixel((2, 2)), "grey": sum(1 for x in range(0, w, 8) for y in range(0, h, 8) if abs(im.getpixel((x, y))[0] - 200) < 6 and abs(im.getpixel((x, y))[2] - 200) < 6),
            "box": [min(xs), min(ys), max(xs), max(ys)] if pts else None, "wm_dark": dark}
print(json.dumps(o))`], { encoding: "utf8" });
    const R = JSON.parse(px.stdout || "{}"), rp = R["red-box_product.png"] || {}, rt = R["red-box_thumb.png"] || {}, bd = R["blue-disc_product.png"] || {};
    check("red box product: 1200 × 1200, white corners, NO grey background left, the box centred and grown to the margin (the taller side ≈ 1056 px; a few soft-edge pixels at most)",
      rp.size && rp.size.join() === "1200,1200" && rp.corner.join() === "255,255,255" && rp.grey < 30 && rp.box && Math.abs((rp.box[0] + rp.box[2]) / 2 - 600) < 20 && Math.abs((rp.box[1] + rp.box[3]) / 2 - 600) < 20 && rp.box[3] - rp.box[1] > 1000, rp);
    check("…the watermark on the product photo (its dark outline bottom right) but not on the thumbnail (400 × 400, white)", rp.wm_dark > 20 && rt.size.join() === "400,400" && rt.wm_dark === 0 && rt.corner.join() === "255,255,255", [rp.wm_dark, rt]);
    check("blue disc (a tall photo): centred too, its beige gone", bd.box && Math.abs((bd.box[0] + bd.box[2]) / 2 - 600) < 20 && bd.corner.join() === "255,255,255", bd);
    await p.waitForFunction(() => (H3QuickPrompt.state().msgs || []).some((m) => /✓ 2 photos ready/.test(m.text || "")), null, { timeout: 6000 }).catch(() => {});
    check("his line in the chat: how it went", await ev(() => (H3QuickPrompt.state().msgs || []).some((m) => /✓ 2 photos ready/.test(m.text || ""))));
    await p.locator("#wphClose").click();
    check("Close: the window is gone", await ev(() => !document.getElementById("wphDlg")));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { if (batch) fs.rmSync(path.join(P.rootDir(), batch), { recursive: true, force: true }); fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
