#!/usr/bin/env node
/* bitGen Studio 3.514.0 in a REAL browser: ✏ a character, pick new pictures, Save - the new ones are the ones used, and still are when it is opened again */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), { execSync } = require("child_process");
let chromium = null; for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const U = process.env.H3_URL || "http://127.0.0.1:8311/", N = "e2epics514"; let pass = 0, fail = 0;
const check = (n, c, g) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n   got " + JSON.stringify(g)); } };
const prof = async () => (await (await fetch(U + "api/characters")).json()).characters.find((c) => c.name === N);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1150 } }), errs = [], T = fs.mkdtempSync(path.join(os.tmpdir(), "cp514ui-")); p.on("pageerror", (e) => errs.push(e.message));
  try {
    await fetch(U + "api/characters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: N }) });
    await p.goto(U, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharPics, null, { timeout: 60000 });
    const pic = async (c) => Buffer.from(await p.evaluate((col) => { const k = document.createElement("canvas"); k.width = k.height = 64; const g = k.getContext("2d"); g.fillStyle = col; g.fillRect(0, 0, 64, 64); return k.toDataURL("image/png").split(",")[1]; }, c), "base64");
    for (const [n, c] of [["face.png", "#a00"], ["body.png", "#0a0"]]) { const f = new FormData(); f.append("file", new Blob([await pic(c)], { type: "image/png" }), n); await fetch(U + "api/characters/" + N + "/asset", { method: "POST", body: f }); }
    const n1 = path.join(T, "face.png"), n2 = path.join(T, "newbody.png"); fs.writeFileSync(n1, await pic("#00f")); fs.writeFileSync(n2, await pic("#ff0"));
    const open = async () => { await p.evaluate((n) => { const e = document.querySelector('#chList .chcard[data-name="' + n + '"]'); e.click(); }, N); await p.waitForSelector("#chDlg[open]"); await p.waitForTimeout(700); };
    const row = () => p.evaluate(() => [...document.querySelectorAll("#chPicRow .chpic")].map((d) => d.dataset.file + "|" + d.innerText.split("\n")[0] + "|" + d.querySelector("img").naturalWidth).join(" "));
    const reload = async () => { await p.reload({ waitUntil: "domcontentloaded" }); await p.waitForFunction((n) => typeof dsReady !== "undefined" && dsReady && window.H3CharPics && document.querySelector('#chList .chcard[data-name="' + n + '"]'), N, { timeout: 60000, polling: 300 }); };
    await reload(); await open();
    check("the editor shows every picture and what it is for", (await row()) === "face.png|1 · face|64 body.png|2 · body|64", await row());
    await p.setInputFiles("#chSheet", [n1, n2]); await p.click("#chSave"); await p.waitForFunction(() => !document.getElementById("chDlg").open); await p.waitForTimeout(500);
    check("new pictures + Save: they are the first two, in the order picked", (await prof()).images.join() === "face_2.png,newbody.png,face.png,body.png", (await prof()).images);
    await reload(); await open();
    const th = await p.evaluate(() => document.getElementById("chDlgThumb").src);
    check("opened again after a restart of the page: the new ones, not the old", /face_2\.png/.test(th) && /^face_2\.png\|1 · face/.test(await row()), { th, r: await row() });
    await p.screenshot({ path: "/tmp/cp514.png" });
    await p.click('#chPicRow .chpic[data-file="face.png"] button[title^="Take it out"]'); await p.waitForTimeout(500);
    await p.click('#chPicRow .chpic[data-file="newbody.png"] button[title^="Make it the first"]'); await p.waitForTimeout(500);
    check("✕ takes one out, ⇤ makes one the face", (await prof()).images.join() === "newbody.png,face_2.png,body.png", (await prof()).images);
    await p.click("#chCancel"); await open();
    check("closed and opened again: the change is still there", /^newbody\.png\|1 · face/.test(await row()), await row());
    fs.writeFileSync(n1, await pic("#0ff")); await p.setInputFiles("#chSheet", [n1]); await p.selectOption("#chPicWhere", "replace"); await p.click("#chSave"); await p.waitForFunction(() => !document.getElementById("chDlg").open); await p.waitForTimeout(500);
    check("\"replace all the old ones\": only the new one is left", (await prof()).images.length === 1, (await prof()).images);
    check("no page errors", !errs.length, errs);
  } catch (e) { check("the walk", false, String(e.stack).slice(0, 700)); }
  finally { await b.close(); await fetch(U + "api/characters/" + N, { method: "DELETE" }); fs.rmSync(T, { recursive: true, force: true }); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
