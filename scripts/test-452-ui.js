#!/usr/bin/env node
/* bitGen Studio 3.452.0 against the RUNNING app (+ a real browser): 🗂 VIEW DATASET. Tim (18 Dec): "add a view dataset button in character
 * editor next to the create dataset button, create a dialog with all the images as extra large icons in it. allow user to add
 * images/video/audio, change captions, create refmod." ✏ a character ▸ 🗂 -> the tiles (pictures, a video, a clothing picture), a caption
 * changed (its .txt), a sound added through ＋, one taken out (✕ - the app's own confirm), 🧬 Create RefMod (stand-ins for ComfyUI's job). */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const NAME = "UI452 Riley";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), { spawnSync } = require("child_process"), os = require("os");
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(path.join(dd, "clothing"), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui452-"));
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=orange:s=320x240", "-frames:v", "1", path.join(dd, "made_1.png")]);
  fs.writeFileSync(path.join(dd, "made_1.txt"), "a woman on a beach");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=320x240:d=1", "-pix_fmt", "yuv420p", path.join(dd, "clip.mp4")]);
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=red:s=320x240", "-frames:v", "1", path.join(dd, "clothing", "red_dress.png")]);
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=1", path.join(tmp, "voice.wav")]);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    // 🧬: the RefMod job is ComfyUI's - stand-ins for the job and its landing (the route itself is the editor's 🧬, tested since 2.225.0)
    let refmodAsked = 0;
    await p.route(/\/api\/characters\/[^/]+\/refmod$/, (r) => { refmodAsked++; r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui452rm", mod: "ui452_riley.safetensors", pictures: 2 }) }); });
    await p.route("**/api/jobs/ui452rm", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui452rm", status: "done" }) }));
    await p.route(/\/refmod\/adopt$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, mod: "ui452_riley.safetensors", size: "1.2 MB" }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3DatasetView && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    const near = await ev(() => { const v = document.getElementById("chDatasetView"), m = document.getElementById("chDatasetMake"); return !!v && !!m && v.previousElementSibling === m; });
    check("🗂 View dataset sits right after 📁 Create dataset in the character editor", near);
    await p.locator("#chDatasetView").click();
    await p.waitForFunction(() => document.getElementById("dsvDlg") && document.getElementById("dsvDlg").open && document.querySelectorAll("#dsvGrid .dstile").length === 3, null, { timeout: 8000 });
    const g = await ev(() => ({ title: document.getElementById("dsvTitle").textContent, kinds: [...document.querySelectorAll("#dsvGrid .dstile")].map((t) => t.querySelector("img") ? "img" : t.querySelector("video") ? "video" : "audio"),
      w: Math.round(document.querySelector("#dsvGrid .dstile img").getBoundingClientRect().width), loaded: document.querySelector("#dsvGrid .dstile img").naturalWidth, cap: document.querySelector("#dsvGrid .dscap").value }));

    check("the dialog: every file as a large tile (pictures, the video, the clothing picture) with its caption", /2 pictures, 1 video/.test(g.title) && g.kinds.join() === "video,img,img" && g.w >= 230 && g.cap === "" && await ev(() => [...document.querySelectorAll("#dsvGrid .dscap")].some((c) => c.value === "a woman on a beach")), g);
    await p.waitForFunction(() => [...document.querySelectorAll("#dsvGrid img")].every((i) => i.naturalWidth > 0), null, { timeout: 8000 }).catch(() => {});
    check("…the pictures really load (the file route)", await ev(() => [...document.querySelectorAll("#dsvGrid img")].every((i) => i.naturalWidth === 320)));
    // change a caption
    const capBox = p.locator("#dsvGrid .dstile", { hasText: "made_1.png" }).locator(".dscap");
    await capBox.fill("riley, a woman with auburn hair on a beach at sunset"); await p.keyboard.press("Tab");
    await p.waitForFunction(() => /caption saved/.test(document.getElementById("dsvMsg").textContent), null, { timeout: 6000 });
    check("a caption changed: saved into made_1.txt", fs.readFileSync(path.join(dd, "made_1.txt"), "utf8") === "riley, a woman with auburn hair on a beach at sunset");
    const vcap = p.locator("#dsvGrid .dstile", { hasText: "clip.mp4" }).locator(".dscap");
    await vcap.fill("riley waving"); await p.keyboard.press("Tab");
    await p.waitForFunction(() => /caption saved - clip\.mp4/.test(document.getElementById("dsvMsg").textContent), null, { timeout: 6000 });
    check("…a video's caption too (clip.txt)", fs.readFileSync(path.join(dd, "clip.txt"), "utf8") === "riley waving");
    // add a sound through the ＋ (the file chooser)
    // ＋ opens bitGen's own Open dialog (the app's file picker): go to the folder, pick voice.wav, OK
    await p.locator("#dsvAdd").click();
    await p.waitForSelector(".fdlg .fd-main", { state: "visible", timeout: 15000 });
    await ev(() => document.querySelector(".fdlg .fd-addr").dispatchEvent(new MouseEvent("click")));
    await p.fill(".fdlg .fd-addrin", tmp); await p.press(".fdlg .fd-addrin", "Enter");
    await p.waitForFunction(() => /voice\.wav/.test((document.querySelector(".fdlg .fd-main") || {}).textContent || ""), null, { timeout: 15000 });
    await p.click('.fdlg .fd-main [data-i="0"]'); await p.click(".fdlg .fd-ok");
    await p.waitForFunction(() => document.querySelectorAll("#dsvGrid .dstile").length === 4, null, { timeout: 8000 });
    check("＋ Add: a sound (voice.wav) lands in the dataset - its tile with a player", fs.existsSync(path.join(dd, "voice.wav")) && await ev(() => !!document.querySelector("#dsvGrid audio")) && /1 sound/.test(await ev(() => document.getElementById("dsvTitle").textContent)));
    // remove one (the in-app confirm box)
    await p.locator("#dsvGrid .dstile", { hasText: "clip.mp4" }).locator(".dsrm").click();
    await p.waitForFunction(() => document.getElementById("notedlg") && document.getElementById("notedlg").open, null, { timeout: 5000 });
    await p.locator("#note_ok").click();
    await p.waitForFunction(() => document.querySelectorAll("#dsvGrid .dstile").length === 3, null, { timeout: 8000 });
    const rm = fs.readdirSync(path.join(dd, ".removed"));
    check("✕ (confirmed in the app's own box): moved to dataset/.removed with its caption - not deleted", !fs.existsSync(path.join(dd, "clip.mp4")) && rm.some((f) => /_clip\.mp4$/.test(f)) && rm.some((f) => /_clip\.txt$/.test(f)), rm);
    // 🧬 Create RefMod
    await p.locator("#dsvRefmod").click();
    await p.waitForFunction(() => /ui452_riley\.safetensors made/.test(document.getElementById("dsvMsg").textContent), null, { timeout: 10000 });
    check("🧬 Create RefMod: the job queued, waited for, adopted - the title says the mod", refmodAsked === 1 && /🧬 ui452_riley\.safetensors/.test(await ev(() => document.getElementById("dsvTitle").textContent)));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
