#!/usr/bin/env node
/* bitGen Studio 3.519.0 in a REAL browser: 🎓 ▸ Dataset ▸ 📂 Folder… and ＋ New job ▸ Pictures ▸ 📂 Choose a folder… Tim (23 Dec): "please add
 * folder select to dataset choice in lora creator so i can use a dataset from previously installed ai-toolkit". A made-up ai-toolkit in a temp
 * folder, picked in bitGen's own Open dialog. Everything made is removed. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"); const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/"; let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body, method) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined && !method ? {} : { method: method || "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })).json();
const JOB = "e2e_job519";
(async () => {
  const W = fs.mkdtempSync(path.join(os.tmpdir(), "sf519-")), kit = path.join(W, "ai-toolkit"), PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  for (const [d, n] of [["cats519", 3], ["dogs519", 2]]) { fs.mkdirSync(path.join(kit, "datasets", d), { recursive: true }); for (let i = 0; i < n; i++) { fs.writeFileSync(path.join(kit, "datasets", d, `p${i}.png`), PNG); fs.writeFileSync(path.join(kit, "datasets", d, `p${i}.txt`), `${d} ${i}`); } }
  fs.writeFileSync(path.join(kit, "run.py"), "");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1150 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); localStorage.removeItem("h3.lt.ref"); } catch (e) { /* */ } });
  const ev = (f, a) => p.evaluate(f, a), msg = () => ev(() => document.getElementById("ltMsg").textContent);
  const pick = async (dir) => { await p.waitForSelector("dialog[open] input.fd-name", { timeout: 15000 }); await p.waitForTimeout(500); await p.fill("dialog[open] input.fd-name", dir); await p.keyboard.press("Enter"); await p.waitForTimeout(500); if (await ev(() => !!document.querySelector("dialog[open] input.fd-name"))) { await ev(() => { const d = document.querySelector("dialog[open] input.fd-name").closest("dialog"), B = [...d.querySelectorAll("button")].find((x) => /^(select|open|choose|use)/i.test(x.textContent.trim())); if (B) B.click(); }); await p.waitForTimeout(700); } };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 });
    await p.click("#ltBtn"); await p.waitForTimeout(1500); await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(400);
    await p.click("#ltSetDir"); await pick(kit);
    await p.waitForFunction(() => document.querySelectorAll("#ltDsGrid .lim img[data-view]").length === 3, null, { timeout: 10000 }).catch(() => {});
    const a = await ev(() => ({ sel: document.getElementById("ltSet").selectedOptions[0].textContent, all: [...document.getElementById("ltSet").options].map((o) => o.textContent), n: document.querySelectorAll("#ltDsGrid .lim img[data-view]").length, cap: (document.querySelector("#ltDsGrid [data-cap]") || {}).value, where: document.getElementById("ltSetWhere").textContent }));
    check("📂 Folder… ▸ an ai-toolkit's folder: both its datasets are in the list, the first is open with its pictures and captions", a.sel === "📂 cats519 (3)" && a.all.includes("📂 dogs519 (2)") && a.n === 3 && a.cap === "cats519 0" && /2 datasets there/.test(await msg()), [a, await msg()]);
    check("where the folder is, and that nothing is copied", a.where.includes(path.join(kit, "datasets", "cats519")) && /nothing is copied/.test(a.where), a.where);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    // ＋ New job ▸ Pictures ▸ 📂 Choose a folder…
    await ev(() => { document.getElementById("ltSet").value = ""; });
    await p.click("#ltNew"); await p.waitForSelector("#tnDlg[open]"); await p.selectOption("#tnWhat", "object"); await p.fill("#tnName", JOB);
    await p.selectOption("#tnSet", "__folder"); await pick(path.join(kit, "datasets", "dogs519")); await p.waitForTimeout(500);
    const c = await ev(() => ({ open: !!document.querySelector("#tnDlg[open]"), sel: document.getElementById("tnSet").selectedOptions[0].textContent, said: document.getElementById("tnSaid").textContent }));
    check("＋ New job ▸ Pictures ▸ 📂 Choose a folder on this PC…: that folder is picked, the dialog stays open", c.open && c.sel === "📂 dogs519 (2)", c);
    await p.click("#tnGo"); await p.waitForSelector("#tnDlg", { state: "detached" }); await p.waitForTimeout(800);
    const j = (await api("/api/loratrain")).jobs.find((x) => x.name === JOB);
    check("the job trains on it (2 pictures)", j && /^dir:dogs519-/.test(j.settings.dataset) && j.images === 2 && /trains on 📂 dogs519 \(2\)/.test(await msg()), [j && j.settings.dataset, j && j.images, await msg()]);
    // 🗑 = off the list only
    await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(300); await p.selectOption("#ltSet", { label: "📂 cats519 (3)" }); await p.waitForTimeout(400); await p.click("#ltSetDel"); await p.waitForTimeout(700);
    const l = (await api("/api/trainsets")).sets.map((x) => x.label); check("🗑 takes a folder off the list and leaves its files alone", !l.includes("📂 cats519") && fs.existsSync(path.join(kit, "datasets", "cats519", "p0.png")) && /its folder is as it was/.test(await msg()), [l, await msg()]);
    await p.click("#ltSetDir"); fs.mkdirSync(path.join(W, "nothing")); await pick(path.join(W, "nothing")); check("a folder with no pictures: said, nothing added", /no pictures or clips/.test(await msg()), await msg());
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { await api("/api/loratrain/job/" + JOB, undefined, "DELETE"); for (const s of (await api("/api/trainsets")).sets) if (s.kind === "dir" && /519$/.test(s.name)) await api("/api/trainsets/remove", { ref: s.ref }); } catch (e) { /* gone */ }
  fs.rmSync(W, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
