#!/usr/bin/env node
/* bitGen Studio 3.43.0 against the RUNNING app (+ a real browser): CRASH RECOVERY (EDITOR-GAP Round 3 item 4). The
 * browser is closed the way a crash closes it - no beforeunload, so no close-time save - and the app started again:
 *   A. an edit, the autosave, a crash, a start with the browser's storage gone too -> the edit is there (from the disk)
 *   B. an edit, a crash BEFORE its autosave (the save is blocked) -> the next start keeps the browser's newer copy, says
 *      so and saves it to the disk
 *   C. the timeline file cut off halfway through a save -> the last good copy (.bak), not an empty timeline
 * Its own project (zz_crash_<pid>, removed after). No Playwright = SKIP. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); process.exit(0); }
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const P = "zz_crash_" + process.pid;
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const names = (tl) => ((tl && tl.video) || []).map((c) => c.name);
async function boot(page) {
  await page.goto(URL_, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.H3_PROJECT_READY === true && window.H3Autosave, null, { timeout: 60000 });
  await page.waitForTimeout(400);
}
const addClip = (page, name) => page.evaluate((n) => { tl.video = (tl.video || []).concat([{ name: n, src: "video", in: 0, out: 2, dur: 2, start: (tl.video || []).length * 2, opacity: 1 }]); tlSave(); }, name);

(async () => {
  const UD = fs.mkdtempSync(path.join(os.tmpdir(), "crashui_"));
  const errs = [];
  try {
    await api("/api/projects/new", { name: P });
    await api("/api/projects/load", { name: P });
    // ---- A: the autosave reached the disk, then a crash; the browser's storage is gone too
    let b = await chromium.launch(), page = await b.newPage();
    page.on("pageerror", (e) => errs.push("A " + String(e.message).slice(0, 200)));
    await boot(page);
    const proj = await page.evaluate(() => document.getElementById("projname").textContent);
    check("the test's project is the open one", proj === P, proj);
    await addClip(page, "crash_a.mp4");
    await page.waitForFunction(() => H3Autosave.status().ok > 0 && !H3Autosave.pending(), null, { timeout: 10000 });
    const disk = await api("/api/timelines/main");
    check("A: the edit is on the disk a moment later (autosave - no 💾, no clean exit)", names(disk.tl).includes("crash_a.mp4"), disk);
    await b.close();                                          // like a crash: no beforeunload, no close-time save
    b = await chromium.launch(); page = await b.newPage(); page.on("pageerror", (e) => errs.push("A2 " + String(e.message).slice(0, 200)));
    await boot(page);
    const a2 = await page.evaluate(() => (tl.video || []).map((c) => c.name));
    check("A: started again with an empty browser storage - the edit is there (from the disk)", a2.includes("crash_a.mp4"), a2);
    await b.close();

    // ---- B: a crash BEFORE the autosave - the browser's copy is newer than the disk
    let ctx = await chromium.launchPersistentContext(UD); page = ctx.pages()[0] || await ctx.newPage();
    page.on("pageerror", (e) => errs.push("B " + String(e.message).slice(0, 200)));
    await boot(page);
    await page.route("**/api/timelines/**", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));   // the save never arrives
    await page.waitForTimeout(1200);                           // the tl file is older than the edit by more than a second
    await addClip(page, "crash_b.mp4");
    await page.waitForTimeout(2500);
    const before = await api("/api/timelines/main");
    check("B: the save did not reach the disk (the crash came first)", !names(before.tl).includes("crash_b.mp4") && names(before.tl).includes("crash_a.mp4"), names(before.tl));
    await page.unroute("**/api/timelines/**");
    await ctx.close();
    ctx = await chromium.launchPersistentContext(UD); page = ctx.pages()[0] || await ctx.newPage();
    const notes = []; page.on("console", (m) => notes.push(m.text())); page.on("pageerror", (e) => errs.push("B2 " + String(e.message).slice(0, 200)));
    await boot(page);
    const b2 = await page.evaluate(() => ({ v: (tl.video || []).map((c) => c.name), log: (document.getElementById("log") || document.body).textContent.includes("restored the changes made before bitGen closed unexpectedly") }));
    check("B: started again - the browser's newer copy is kept (both edits), and the log says so", b2.v.includes("crash_a.mp4") && b2.v.includes("crash_b.mp4") && b2.log, b2);
    let after = null; for (let i = 0; i < 20; i++) { after = await api("/api/timelines/main"); if (names(after.tl).includes("crash_b.mp4")) break; await sleep(300); }
    check("B: ...and saved to the disk at once", names(after.tl).includes("crash_b.mp4"), names(after.tl));
    // a normal edit after that: the disk is newer again - the next start uses the disk, not an old browser copy
    await addClip(page, "crash_c.mp4");
    await page.waitForFunction(() => H3Autosave.status().ok > 0 && !H3Autosave.pending(), null, { timeout: 10000 });
    await ctx.close();
    const tlFile = path.join(ROOT, "projects", P, "timelines", "main.json");
    const good = JSON.parse(fs.readFileSync(tlFile, "utf8"));
    check("B: the latest edit is on the disk too", names(good).includes("crash_c.mp4"), names(good));

    // ---- C: the timeline file cut off halfway through a save
    fs.copyFileSync(tlFile, tlFile + ".bak");
    fs.writeFileSync(tlFile, JSON.stringify(good).slice(0, 60));
    b = await chromium.launch(); page = await b.newPage(); page.on("pageerror", (e) => errs.push("C " + String(e.message).slice(0, 200)));
    await boot(page);
    const c2 = await page.evaluate(() => (tl.video || []).map((c) => c.name));
    check("C: a cut-off timeline file - the last good copy comes back (not an empty timeline)", c2.includes("crash_a.mp4") && c2.includes("crash_c.mp4"), c2);
    await b.close();
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  try { await api("/api/projects/load", { name: "default" }); } catch { /* fine */ }
  try { fs.rmSync(path.join(ROOT, "projects", P), { recursive: true, force: true }); } catch { /* left */ }
  fs.rmSync(UD, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
