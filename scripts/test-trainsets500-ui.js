#!/usr/bin/env node
/* bitGen Studio 3.500.0 in a REAL browser: 🎓 LoRA ▸ Dataset ▸ ✏ rename a dataset (Tim, 22 Dec: "rename dataset"). With the mouse: ＋ New
 * dataset, a picture in it, a job that trains on it; ✏ - the app's own name box - a new name: the list, the open dataset and the job follow,
 * the picture is still there; ✏ is greyed on a character's dataset. Everything made is removed. */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body, method) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined && !method ? {} : { method: method || "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })).json();
const DS = "e2e ds500", DS2 = "e2e ds500 renamed", JOB = "e2e_job500";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64");

(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); localStorage.removeItem("h3.lt.ref"); } catch (e) { /* */ } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const jobDs = () => { try { return JSON.parse(fs.readFileSync(path.join(require(path.join(ROOT, "lib", "loraTrain.js")).jobDir(JOB), "job.json"), "utf8")).dataset; } catch (e) { return null; } };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    await p.click("#ltBtn");
    await p.waitForFunction(() => document.querySelector('.ltd [data-ltab="dataset"]'), null, { timeout: 30000 });
    await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(400);
    await ev((n) => { window.askText = () => n; }, DS);
    await p.click("#ltSetNew"); await p.waitForTimeout(1000);
    await fetch(URL_ + "api/trainsets/add?ref=" + encodeURIComponent("ds:" + DS) + "&file=a.png", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: PNG });
    await ev((n) => { window.askText = () => n; }, JOB);
    await require("./fixtures/ltNewJob")(p, JOB); await p.waitForTimeout(1200);
    check("＋ New dataset, then ＋ New job trains on it", jobDs() === "ds:" + DS, jobDs());
    await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(500);
    await ev((n) => { document.getElementById("ltSet").value = "ds:" + n; document.getElementById("ltSet").dispatchEvent(new Event("change")); }, DS);
    await p.waitForTimeout(800);
    const en = await ev(() => !document.getElementById("ltSetRen").disabled);
    await ev((n) => { window.__asked = null; window.askText = (t, l, v) => { window.__asked = { t, v }; return n; }; }, DS2);
    await p.click("#ltSetRen");
    await p.waitForFunction((n) => /is now/.test(document.querySelector(".ltd").textContent) && document.getElementById("ltSet").value === "ds:" + n, DS2, { timeout: 8000 }).catch(() => {});
    const after = await ev(() => ({ sel: document.getElementById("ltSet").value, opts: [...document.querySelectorAll("#ltSet option")].map((o) => o.value), asked: window.__asked, ref: localStorage.getItem("h3.lt.ref"), said: document.querySelector(".ltd").textContent.match(/✏[^\n]{0,120}/) }));
    const sets = (await api("/api/trainsets")).sets || [];
    const files = await api("/api/trainsets/files?ref=" + encodeURIComponent("ds:" + DS2));
    check("✏ (on for the trainer's own): the app's own box with its name, a new name - the list and the open dataset are the new one, the old is gone",
      en && after.asked && after.asked.t === "✏ Rename the dataset" && after.asked.v === DS && after.sel === "ds:" + DS2 && !after.opts.includes("ds:" + DS) && after.ref === "ds:" + DS2 && sets.some((x) => x.ref === "ds:" + DS2) && !sets.some((x) => x.ref === "ds:" + DS), after);
    check("…its picture is still in it; the job that trained on it now trains on the new name (and the line says so)",
      JSON.stringify(files).includes("a.png") && jobDs() === "ds:" + DS2 && after.said && new RegExp(JOB).test(after.said[0]), { files, job: jobDs(), said: after.said });
    const ch = sets.find((x) => x.kind === "char");
    if (ch) {
      await ev((r) => { document.getElementById("ltSet").value = r; document.getElementById("ltSet").dispatchEvent(new Event("change")); }, ch.ref); await p.waitForTimeout(500);
      check("a character's dataset: ✏ greyed (it is named by the character)", await ev(() => document.getElementById("ltSetRen").disabled));
    }
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await api("/api/loratrain/job/" + JOB, undefined, "DELETE").catch(() => {});
  for (const n of [DS, DS2]) await api("/api/trainsets/remove", { ref: "ds:" + n }).catch(() => {});
  try { const bin = require(path.join(ROOT, "lib", "core.js")).resolvePath("datasets/.removed"); for (const f of fs.readdirSync(bin)) if (f.startsWith(DS + "-") || f.startsWith(DS2 + "-")) fs.rmSync(path.join(bin, f), { recursive: true, force: true }); } catch (e) { /* none */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
