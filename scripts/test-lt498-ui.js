#!/usr/bin/env node
/* bitGen Studio 3.498.0 in a REAL browser: the 🎓 trainer's Job form and Run. Tim (22 Dec): "automatically download model file if not selected.
 * add a model select button to the model input in loras new job. Bitgen crashed on run for lora creator, bad optomizer file. seperate the sample
 * prompts into individual inputs, allow user to add, remove prompts. add option for cpu/ram offloading". With the mouse: the Model row says a
 * blank one is downloaded by itself; 📄 File… ▸ the app's Open dialog ▸ a model file - its path in the box and in the YAML; ✕ back to blank;
 * the sample prompts one box each - ＋ Add a prompt, type, ✕ one - saved; RAM offloading for Z-Image Turbo (in the YAML) and greyed for SDXL;
 * Run ▸ 🧹 Start fresh (the last run's saves and a broken optimizer.pt) ▸ the app's ask box ▸ the saves moved into output/.old. The stand-in
 * ai-toolkit (scripts/fixtures/aitk-standin.js) lives in a temp folder; the setting is put back; the job removed. Screenshot /tmp/lt498.png */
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
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body, method) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined && !method ? {} : { method: method || "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })).json();
const JOB = "e2e_lt498";

(async () => {
  const before = await api("/api/loratrain");
  const keepDir = (before.aitk && before.aitk.dir) || "";
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "lt498-")), AT = path.join(T, "ai-toolkit"), MODELS = path.join(T, "models");
  fs.mkdirSync(AT, { recursive: true }); fs.mkdirSync(MODELS, { recursive: true });
  fs.writeFileSync(path.join(AT, "run.py"), "print('stand-in')\n");
  require("./fixtures/aitk-standin.js").stub(AT);
  const py = execSync(process.platform === "win32" ? "where python" : "command -v python3", { encoding: "utf8" }).split(/\r?\n/)[0].trim();
  const bin = path.join(AT, ".venv", process.platform === "win32" ? "Scripts" : "bin");
  fs.mkdirSync(bin, { recursive: true });
  fs.symlinkSync(py, path.join(bin, process.platform === "win32" ? "python.exe" : "python"));
  fs.writeFileSync(path.join(AT, ".venv", "pyvenv.cfg"), "home = " + path.dirname(py) + "\n");
  fs.writeFileSync(path.join(MODELS, "my_zimage.safetensors"), Buffer.alloc(64));

  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  await p.addInitScript((d) => { try { localStorage.setItem("h3.menudock.items", "[]"); localStorage.setItem("fdlg.dir.lt-model", d); localStorage.setItem("fdlg.view", "details"); } catch (e) { /* */ } }, MODELS);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const yaml = async () => ((await api("/api/loratrain/yaml/" + JOB)).yaml || "");
  const LT = require(path.join(ROOT, "lib", "loraTrain.js"));
  const job = async () => { try { return JSON.parse(fs.readFileSync(path.join(LT.jobDir(JOB), "job.json"), "utf8")); } catch (e) { return {}; } };
  try {
    await api("/api/loratrain/aitk", { dir: AT });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn") && window.FileDialog, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.click("#ltBtn");
    await p.waitForFunction(() => document.getElementById("ltNew"), null, { timeout: 30000 });
    await ev((n) => { window.askText = () => n; }, JOB);
    await require("./fixtures/ltNewJob")(p, JOB, "character", ""); await p.waitForTimeout(1200);
    await p.click('.ltd [data-ltab="job"]'); await p.waitForTimeout(300);
    await p.selectOption("#ltPre", "zimage_turbo"); await p.waitForTimeout(900);
    const row = await ev(() => ({ ph: document.getElementById("ltPath").placeholder, file: !!document.getElementById("ltPathFile"), dir: !!document.getElementById("ltPathDir") }));
    check("Model: blank says it is downloaded by itself on the first run; 📄 File… and 📂 Folder… beside it", /downloaded by itself/.test(row.ph) && row.file && row.dir, row);
    // 📄 File… ▸ the app's Open dialog (it opens in the folder this picker used last) ▸ the model ▸ Open
    await p.click("#ltPathFile");
    await p.waitForSelector(".fdlg .fd-row", { timeout: 20000 });
    await p.locator(".fdlg .fd-row", { hasText: "my_zimage.safetensors" }).first().click();
    await p.click(".fdlg .fd-ok");
    await p.waitForFunction(() => /my_zimage\.safetensors$/.test(document.getElementById("ltPath").value), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(900);
    const want = path.join(MODELS, "my_zimage.safetensors").replace(/\\/g, "/");
    const y1 = await yaml();
    check("📄 File… ▸ Open dialog ▸ my_zimage.safetensors: in the Model box, saved, and the YAML's name_or_path", (await ev(() => document.getElementById("ltPath").value)).replace(/\\/g, "/") === want && y1.includes(want), { box: await ev(() => document.getElementById("ltPath").value), yaml: (y1.match(/name_or_path.*/) || [""])[0] });
    await p.click("#ltPathClr"); await p.waitForTimeout(900);
    check("✕: blank again - the YAML goes back to the repo ai-toolkit downloads", (await ev(() => document.getElementById("ltPath").value)) === "" && !(await yaml()).includes(want) && /name_or_path: "?Tongyi|name_or_path: "?[A-Za-z-]+\//.test(await yaml()), ((await yaml()).match(/name_or_path.*/) || [""])[0]);
    // the sample prompts: one box each
    const n0 = await ev(() => document.querySelectorAll("#ltSPs .ltSP").length);
    await p.click("#ltSPAdd"); await p.waitForTimeout(200);
    await p.locator("#ltSPs .ltSP").last().fill("[trigger] riding a red bicycle, golden hour");
    await p.locator("#ltSPs .ltSP").last().press("Tab"); await p.waitForTimeout(800);
    const sp1 = (await job()).sample_prompts || [];
    check("＋ Add a prompt: a new box; typed - saved as its own prompt", (await ev(() => document.querySelectorAll("#ltSPs .ltSP").length)) === n0 + 1 && sp1.length === n0 + 1 && sp1[sp1.length - 1] === "[trigger] riding a red bicycle, golden hour", { n0, sp1 });
    await p.locator("#ltSPs .lsp [data-sprm]").first().click(); await p.waitForTimeout(800);
    const sp2 = (await job()).sample_prompts || [];
    check("✕ on the first prompt: gone, the rest kept in order (the YAML's samples too)", sp2.length === n0 && sp2[sp2.length - 1] === "[trigger] riding a red bicycle, golden hour" && sp2[0] !== sp1[0] && (await yaml()).includes("riding a red bicycle"), { sp1, sp2 });
    // memory: CPU / RAM offloading
    const off0 = await ev(() => ({ low: !!document.getElementById("ltLow"), dis: document.getElementById("ltOff").disabled }));
    await p.check("#ltOff"); await p.waitForTimeout(300);
    await p.fill("#ltOffTr", "60"); await p.press("#ltOffTr", "Tab"); await p.waitForTimeout(900);
    const y2 = await yaml();
    check("Memory: Low VRAM (CPU offloading) + RAM offloading (layers) for Z-Image Turbo - ticked, 60 % of the transformer: in the YAML (layer_offloading, 0.6)",
      off0.low && !off0.dis && /layer_offloading: true/.test(y2) && /layer_offloading_transformer_percent: 0\.6/.test(y2), { off0, y: (y2.match(/layer_offloading.*/g) || []) });
    await p.selectOption("#ltPre", "sdxl"); await p.waitForTimeout(900);
    const sd = await ev(() => document.getElementById("ltOff").disabled);
    check("…SDXL: ai-toolkit has no layer offloading for it - greyed and not in its YAML", sd && !/layer_offloading: true/.test(await yaml()), sd);
    await p.selectOption("#ltPre", "zimage_turbo"); await p.waitForTimeout(900);
    // 🧹 Start fresh: the last run's saves (a different setup) + an optimizer.pt cut short
    const out = path.join(LT.jobDir(JOB), "output", JOB);
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, JOB + "_000000250.safetensors"), Buffer.alloc(32));
    fs.writeFileSync(path.join(out, "optimizer.pt"), Buffer.from("PK\x03\x04 cut short"));
    await fetch(URL_ + "api/loratrain/dataset/" + JOB + "/add?file=a.png", { method: "POST", headers: { "Content-Type": "application/octet-stream" },
      body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64") });
    for (let i = 0; i < 40 && !((await api("/api/loratrain")).aitk || {}).ready; i++) await new Promise((ok) => setTimeout(ok, 1000));   // its start check
    await p.click('.ltd [data-ltab="run"]'); await p.waitForTimeout(800);
    const fr = await ev(() => !!document.getElementById("ltFresh"));
    check("Run: the last run's checkpoint is listed - 🧹 Start fresh beside ▶ Start", fr);
    await p.click("#ltFresh");
    await p.waitForFunction(() => document.getElementById("notedlg").open, null, { timeout: 5000 });
    const ask = await ev(() => document.getElementById("note_body").textContent);
    await p.click("#note_ok");
    await p.waitForTimeout(2500);
    const oldDir = path.join(path.dirname(out), ".old"), olds = fs.existsSync(oldDir) ? fs.readdirSync(oldDir) : [];
    const movedIn = olds.length ? fs.readdirSync(path.join(oldDir, olds[0])) : [];
    check("🧹 ▸ the app's ask box (\"…moved into output/.old - not deleted\") ▸ OK: the saves moved into output/.old, the run starts at step 0",
      /output\/\.old/.test(ask) && olds.length === 1 && movedIn.includes(JOB + "_000000250.safetensors") && movedIn.includes("optimizer.pt") && !fs.existsSync(path.join(out, JOB + "_000000250.safetensors")), { ask, olds, movedIn });
    await p.screenshot({ path: "/tmp/lt498.png" });
    // 3.504.0: the run's log is on the disk - a page opened after the app went down still shows it
    await p.waitForFunction(() => { const e = document.getElementById("ltLast"); return e && /Last run/.test(e.textContent); }, null, { timeout: 60000 });
    const lr = await ev(() => ({ t: document.getElementById("ltLast").textContent, u: document.getElementById("ltLogGet").getAttribute("href") }));
    const whole = await (await fetch(URL_ + lr.u.slice(1))).text();
    check("Run: the last run's log from the disk, with its end and ⤓ the whole log", /finished|stopped \(exit/.test(lr.t) && /\[memory\]/.test(whole) && /run ended, exit/.test(whole), { lr, whole: whole.slice(-300) });
    await p.locator("#ltLast").screenshot({ path: "/tmp/ltlast.png" });
    // 3.505.0: a run that went on after a crash - "still training" and its ⏹ (the answer of /api/loratrain dressed up as one)
    let stopped = 0;
    await p.route("**/api/loratrain", async (r) => { const x = await r.fetch(), j = await x.json(); if (!stopped) { j.orphan = { pid: 1, name: JOB }; j.jobs.forEach((q) => { if (q.name === JOB && q.run.last) q.run.last.ended = false; }); } await r.fulfill({ response: x, json: j }); });
    await p.route("**/api/loratrain/orphan/stop", (r) => { stopped++; return r.fulfill({ json: { ok: true } }); });
    await ev(() => H3LoraTrain.load && H3LoraTrain.load()); await p.click('.ltd [data-ltab="job"]'); await p.selectOption("#ltJob", JOB); await ev(() => document.getElementById("ltJob").dispatchEvent(new Event("change")));
    await p.click('.ltd [data-ltab="run"]'); await p.waitForTimeout(6000);
    const on = await ev(() => (document.getElementById("ltLast") || {}).textContent || "");
    if (await p.$("#ltOrphStop")) await p.click("#ltOrphStop");
    await p.waitForTimeout(1200);
    check("Run: a run that outlived a crash says still training; ⏹ Stop it stops it", /still training/.test(on) && stopped === 1 && !(await p.$("#ltOrphStop")), { on: on.slice(0, 200), stopped });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  // the stand-in run ends by itself (no real ai-toolkit); then the job goes
  for (let i = 0; i < 20; i++) { const r = await api("/api/loratrain/job/" + JOB, undefined, "DELETE").catch(() => ({})); if (r && !r.error) break; await new Promise((ok) => setTimeout(ok, 1500)); } await api("/api/trainsets/remove", { ref: "ds:" + JOB }).catch(() => {});
  await api("/api/loratrain/aitk", { dir: keepDir && !/[\\/]ai-toolkit$/.test(keepDir) ? keepDir : "" }).catch(() => {});
  await b.close();
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
