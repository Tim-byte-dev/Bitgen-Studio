#!/usr/bin/env node
/* (3.497.0: ＋ Pictures with no job makes a DATASET now, not a job - this test follows it.)
 * bitGen Studio 3.496.1 in a REAL browser: 🎓 LoRA ▸ Dataset ▸ ＋ Pictures… with NO job yet. Tim (22 Dec): "the add pictures button to dataset is
 * not working" - with no job the button did nothing at all (and a refused file was reported as added). With the mouse: no jobs, Dataset,
 * ＋ Pictures… -> the job's name is asked, then bitGen's Open dialog; pick a .png, a .jpg, a .bmp, a .gif, a .jfif and a .txt -> 5 pictures in
 * the dataset (the bmp / gif turned into PNG, the jfif named .jpg), the .txt refused WITH its reason. The project's jobs are put back. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body, method) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined && !method ? {} : { method: method || "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })).json();
const JOB = "e2e_ltadd496";

(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "ltadd496-"));
  // small real pictures of several types, made by the browser itself below (no Python needed)
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 });
    // the pictures: png / jpeg from a canvas, a bmp written by hand, a gif header from a canvas is not possible - a 1x1 gif by bytes
    const made = await ev(async () => {
      const c = document.createElement("canvas"); c.width = 32; c.height = 32; const g = c.getContext("2d"); g.fillStyle = "#3a6"; g.fillRect(0, 0, 32, 32);
      const b64 = (t) => new Promise((r) => c.toBlob((bl) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(",")[1]); fr.readAsDataURL(bl); }, t));
      return { png: await b64("image/png"), jpg: await b64("image/jpeg") };
    });
    const bmp = Buffer.alloc(58); bmp.write("BM"); bmp.writeUInt32LE(58, 2); bmp.writeUInt32LE(54, 10); bmp.writeUInt32LE(40, 14); bmp.writeInt32LE(1, 18); bmp.writeInt32LE(1, 22);
    bmp.writeUInt16LE(1, 26); bmp.writeUInt16LE(24, 28); bmp.writeUInt32LE(4, 34); bmp[54] = 0; bmp[55] = 0; bmp[56] = 255;
    const gif = Buffer.from("R0lGODlhAQABAIAAAP8AAP///yH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==", "base64");
    const W = (n, buf) => { const f = path.join(T, n); fs.writeFileSync(f, buf); return f; };
    const picked = [W("a.png", Buffer.from(made.png, "base64")), W("b.jpg", Buffer.from(made.jpg, "base64")), W("c.bmp", bmp), W("d.gif", gif), W("e.jfif", Buffer.from(made.jpg, "base64")), W("f.txt", "not a picture")];
    // Tim's case needs a project with no training jobs (the default project here has none - the test says so if it has)
    const st2 = await api("/api/loratrain");
    await p.click("#ltBtn"); await p.waitForTimeout(1500);
    await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(400);
    const none = await ev(() => document.getElementById("ltJob").textContent);
    check("the trainer with no jobs (Tim's case): the Job list says so", st2.jobs.length === 0 && /no jobs yet/.test(none), { n: st2.jobs.length, none });
    // the app's own name box answers (3.497.0: it asks for a DATASET name now - Tim: "no job yet + pictures should create a dataset not job")
    await ev((n) => { window.H3Panels = Object.assign(window.H3Panels || {}, { ask: () => Promise.resolve(n) }); localStorage.removeItem("h3.lt.ref"); }, JOB);
    await p.click("#ltAdd");
    await p.waitForSelector("dialog[open] input.fd-name", { timeout: 15000 }).catch(() => {});
    const opened = await ev(() => !!document.querySelector("dialog[open] input.fd-name"));
    const after1 = await api("/api/loratrain"), sets1 = await api("/api/trainsets");
    check("＋ Pictures… with no job: a DATASET is made (its name asked - no job, since 3.497.0), then bitGen's Open dialog opens", opened && !after1.jobs.some((j) => j.name === JOB) && sets1.sets.some((x) => x.ref === "ds:" + JOB), { opened, jobs: after1.jobs.map((j) => j.name), sets: sets1.sets.map((x) => x.ref) });
    await p.fill("dialog[open] input.fd-name", picked.map((f) => '"' + f + '"').join(" "));
    await p.keyboard.press("Enter");
    await p.waitForFunction(() => /added|nothing added/.test(document.getElementById("ltMsg").textContent), null, { timeout: 30000 }).catch(() => {});
    const msg = await ev(() => document.getElementById("ltMsg").textContent);
    const ds = await api("/api/trainsets/files?ref=" + encodeURIComponent("ds:" + JOB));
    const names = ds.map((d) => d.file).sort();
    check("the png, jpg, bmp, gif and jfif are in the dataset (bmp / gif turned into PNG, jfif named .jpg) - the txt is NOT",
      names.join() === "a.png,b.jpg,c.png,d.png,e.jpg", names);
    check("the line says what happened: 5 added, 2 turned into PNG, and f.txt refused WITH its reason (before: \"added\" for a refused file)", /＋ 5 added \(2 turned into PNG\)/.test(msg) && /✗ f\.txt: not a picture or a clip/.test(msg), msg);
    const tab = await ev(() => document.querySelector('.ltd [data-ltab="dataset"]').textContent);
    check("the Dataset tab counts them", /\(5\)/.test(tab), tab);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await api("/api/loratrain/job/" + JOB, undefined, "DELETE").catch(() => {});
  await api("/api/trainsets/remove", { ref: "ds:" + JOB }).catch(() => {});
  // the dataset folders the test moved into datasets/.removed - its own leftovers go (3.498.0: they were committed)
  try { const bin = require("../lib/core").resolvePath("datasets/.removed"); for (const f of require("fs").readdirSync(bin)) if ([JOB].some((n) => f.startsWith(n + "-"))) require("fs").rmSync(require("path").join(bin, f), { recursive: true, force: true }); } catch (e) { /* none */ }
  await b.close();
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
