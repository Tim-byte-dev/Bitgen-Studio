// bitGen Studio — scripts/test-galdel-ui.js (3.27.2): the gallery's ✕ and 🗑 Clear in the running app - a ✕ moves the file
// to the recycle bin and says so; a file Windows holds (played: the app answers 409 with the reason) is REFUSED IN WORDS (a
// note + the status line, the tile stays); 🗑 Clear moves the rest and lists what could not be moved; then a real Clear
// empties the gallery. Tim: "the gallery clear button and delete(on the thumbnail) button stopped working".
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const P = "zz_galdel_" + process.pid, PDIR = path.join(__dirname, "..", "projects", P);
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1100 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  try {
    await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
    const out = path.join(PDIR, "output"); fs.mkdirSync(out, { recursive: true });
    ["screenshot_1.png", "screenshot_2.png", "screenshot_3.png"].forEach((n, i) => execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x" + ["aa3333", "33aa33", "3333aa"][i] + ":s=96x64", "-frames:v", "1", path.join(out, n)]));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof galleryDelete === "function" && document.getElementById("gClear"), null, { timeout: 30000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { cfg.ui = Object.assign({}, cfg.ui, { confirm_delete: false }); const t = [...document.querySelectorAll(".gtabs button")].find((x) => /image/i.test(x.textContent)); t && t.click(); });
    await p.waitForFunction(() => document.querySelectorAll("#gallery .thumb").length === 3, null, { timeout: 10000 }).catch(() => {});
    const names = () => p.evaluate(() => [...document.querySelectorAll("#gallery .thumb")].map((t) => t.dataset.name).sort());
    check("the Images tab lists the three screenshots", JSON.stringify(await names()) === JSON.stringify(["screenshot_1.png", "screenshot_2.png", "screenshot_3.png"]), await names());

    /* ✕ works: the tile goes, the status says where it went */
    await p.click('#gallery .thumb[data-name="screenshot_1.png"] .gdel');
    await p.waitForFunction(() => !document.querySelector('#gallery .thumb[data-name="screenshot_1.png"]'), null, { timeout: 8000 }).catch(() => {});
    const s1 = await p.evaluate(() => (document.getElementById("sblog") || {}).textContent || "");
    check("✕: the tile goes, the file is in the project's recycle bin, the status line says so",
      !(await names()).includes("screenshot_1.png") && fs.existsSync(path.join(PDIR, "recycle_bin", "screenshot_1.png")) && /screenshot_1\.png moved to the recycle bin/.test(s1), s1);

    /* ✕ on a file Windows holds: the app's 409 (played) -> a note with the reason, the status line, the tile stays */
    await p.route("**/api/outputs/screenshot_2.png", (r) => r.request().method() === "DELETE"
      ? r.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "screenshot_2.png is in use by another program (an antivirus scan, Windows Search, a viewer or a video player has it open) - close it or wait a moment, then try again", code: "EPERM" }) })
      : r.continue());
    await p.click('#gallery .thumb[data-name="screenshot_2.png"] .gdel');
    await p.waitForSelector("#notedlg[open]", { timeout: 5000 }).catch(() => {});
    const n2 = await p.evaluate(() => ({ open: document.getElementById("notedlg").open, body: (document.getElementById("note_body") || {}).textContent, status: (document.getElementById("sblog") || {}).textContent }));
    check("✕ on a locked file: a note says why (\"in use by another program … try again\"), the status line too",
      n2.open && /Could not delete screenshot_2\.png/.test(n2.body) && /in use by another program/.test(n2.body) && /✗ .*in use/.test(n2.status || ""), n2);
    await p.click("#note_ok"); await p.unroute("**/api/outputs/screenshot_2.png");
    await p.waitForTimeout(800);
    check("…the tile stays (nothing was deleted)", (await names()).includes("screenshot_2.png"), await names());

    /* 🗑 Clear with one file that could not be moved (played) -> the busy animation, then a note listing it */
    await p.route("**/api/outputs/clear", async (r) => { await new Promise((z) => setTimeout(z, 700));
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, cleared: 1, failed: [{ name: "screenshot_2.png", error: "screenshot_2.png is in use by another program - close it or wait a moment, then try again" }], to: "x" }) }); });
    await p.click("#gClear");
    await p.waitForFunction(() => /Clearing the gallery/.test((document.getElementById("h3Activity") || {}).textContent || ""), null, { timeout: 3000 }).catch(() => {});
    const pill = await p.evaluate(() => (document.getElementById("h3Activity") || {}).textContent || "");
    await p.waitForSelector("#notedlg[open]", { timeout: 5000 }).catch(() => {});
    const n3 = await p.evaluate(() => ({ body: (document.getElementById("note_body") || {}).textContent, status: (document.getElementById("sblog") || {}).textContent }));
    check("🗑 Clear: \"Clearing the gallery…\" spins while it works", /Clearing the gallery/.test(pill), pill);
    check("…what could not be moved is listed in a note (and the status line counts it)", /1 file\(s\) moved to the recycle bin\. 1 could not be moved/.test(n3.body) && /screenshot_2\.png is in use/.test(n3.body) && /1 could not be moved/.test(n3.status), n3);
    await p.click("#note_ok"); await p.unroute("**/api/outputs/clear");

    /* a real Clear: everything moved, the gallery empty */
    await p.click("#gClear");
    await p.waitForFunction(() => !document.querySelectorAll("#gallery .thumb").length, null, { timeout: 8000 }).catch(() => {});
    const left = fs.readdirSync(out).filter((f) => /\.png$/.test(f));
    const s4 = await p.evaluate(() => (document.getElementById("sblog") || {}).textContent || "");
    check("a real 🗑 Clear: the gallery is empty, the files are in the recycle bin, no note", !(await names()).length && !left.length && /gallery cleared — 2 file\(s\)/.test(s4)
      && !(await p.evaluate(() => document.getElementById("notedlg").open)), { left, s4 });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: the test threw: " + (e && e.stack || e)); }
  await b.close();
  await api("/api/projects/load", { name: "default" }).catch(() => {});
  try { fs.rmSync(PDIR, { recursive: true, force: true }); } catch { /* left */ }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
