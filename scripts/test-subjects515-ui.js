#!/usr/bin/env node
/* bitGen Studio 3.515.0 in a REAL browser: ＋ New job for a STYLE - its pictures go to datasets/<name>, its prompts and tips are a style's; an older
 * job's own pictures moved into datasets/ */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), { execSync } = require("child_process");
let chromium = null; for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const U = process.env.H3_URL || "http://127.0.0.1:8311/", J = "e2e_neon515", O = "e2e_old515"; let pass = 0, fail = 0;
const check = (n, c, g) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n   got " + JSON.stringify(g)); } };
const api = async (u, body, method) => (await fetch(U + u, { method: method || (body ? "POST" : "GET"), headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) })).json();
const job = async (n) => (await api("api/loratrain")).jobs.find((x) => x.name === n);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1150 } }), errs = [], T = fs.mkdtempSync(path.join(os.tmpdir(), "su515-")); p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); localStorage.removeItem("h3.lt.ref"); } catch (e) { /* */ } });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  try {
    await p.goto(U, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3TrainNew && document.getElementById("ltBtn"), null, { timeout: 60000 });
    await p.click("#ltBtn"); await p.waitForTimeout(1500);
    await p.click("#ltNew"); await p.waitForSelector("#tnDlg[open]"); await p.fill("#tnName", J);
    const off = await p.evaluate(() => document.getElementById("tnGo").disabled); await p.selectOption("#tnWhat", "style");
    const d = await p.evaluate(() => ({ off: document.getElementById("tnGo").disabled, set: document.getElementById("tnSet").selectedOptions[0].textContent, tip: document.getElementById("tnTip").textContent, light: getComputedStyle(document.querySelector("#tnDlg label")).color.match(/\d+/g).map(Number)[0] }));
    check("＋ New job asks what it learns; a style's pictures go to datasets/<name>, its tip is shown", off && !d.off && d.set === "📁 datasets/" + J + " (new)" && /one look/.test(d.tip) && d.light > 140, d);
    await p.screenshot({ path: "/tmp/su515a.png" }); await p.click("#tnGo"); await p.waitForTimeout(1500);
    let j = await job(J);
    check("the job: a style, its own dataset, a style's sample prompts in the form", j && j.settings.subject === "style" && j.settings.dataset === "ds:" + J && (await p.evaluate(() => document.querySelector("#ltSPs .ltSP").value)) === "[trigger], a woman reading by a window" && await p.evaluate(() => document.getElementById("ltSubj").value) === "style", j && j.settings);
    await p.screenshot({ path: "/tmp/su515.png" });
    await p.selectOption("#ltSubj", "object"); await p.waitForTimeout(900); j = await job(J);
    check("another kind picked: the prompts follow", j.settings.subject === "object" && /white table/.test(j.settings.sample_prompts[0]), j.settings.sample_prompts);
    await p.fill("#ltSPs .ltSP >> nth=0", "my own prompt"); await p.keyboard.press("Tab"); await p.waitForTimeout(600); await p.selectOption("#ltSubj", "place"); await p.waitForTimeout(900); j = await job(J);
    check("your own prompts are never replaced", j.settings.subject === "place" && j.settings.sample_prompts[0] === "my own prompt", j.settings.sample_prompts);
    await p.click('.ltd [data-ltab="dataset"]'); fs.writeFileSync(path.join(T, "one.png"), png); await p.setInputFiles("#ltFile", path.join(T, "one.png")); await p.waitForTimeout(1500);
    const f = await api("api/trainsets/files?ref=" + encodeURIComponent("ds:" + J)); check("a picture added goes into that dataset", f.length === 1 && (await job(J)).images === 1, f);
    await api("api/loratrain/job", { settings: { name: O } }); await fetch(U + "api/trainsets/add?ref=job:" + O + "&file=a.png", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: png });
    await p.reload({ waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3TrainNew && document.getElementById("ltJob"), null, { timeout: 60000 }); await p.waitForTimeout(1500);
    if (!(await p.isVisible("#ltJob"))) { await p.click("#ltBtn"); await p.waitForTimeout(1200); }
    await p.selectOption("#ltJob", O); await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(800); await p.click("#ltSetMove"); await p.waitForTimeout(1200);
    check("📁 Move into datasets/: an older job's own pictures", (await job(O)).settings.dataset === "ds:" + O && (await job(O)).images === 1 && !(await p.isVisible("#ltSetMove")) && /datasets\/e2e_old515/.test(await p.evaluate(() => document.getElementById("ltMsg").textContent)), (await job(O)).settings.dataset);
    check("no page errors", !errs.length, errs);
  } catch (e) { check("the walk", false, String(e.stack).slice(0, 700)); }
  finally { await b.close(); for (const n of [J, O]) { await api("api/loratrain/job/" + n, null, "DELETE"); await api("api/trainsets/remove", { ref: "ds:" + n }); } fs.rmSync(T, { recursive: true, force: true }); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
