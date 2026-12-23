#!/usr/bin/env node
/* bitGen Studio 3.523.0 in a REAL browser: the training and the captioning in the status bar. Tim (23 Dec): "when a lora is being created, or
 * dataset is being captioned, please report progress in the status bar". With the mouse: ✨ Caption on 6 pictures (a stand-in vision service),
 * the window closed - the bar goes on; a click opens that dataset. ▶ Start training on a stand-in ai-toolkit that prints ai-toolkit's own bars
 * (download, latents, its steps, sample pictures); the page is loaded again in the middle; at the end "is trained". Screenshots /tmp/tb523-*.png */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), http = require("http");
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
const JOB = "e2e_tb523", DS = "e2e tb523";
const RUN = `
import sys, time
def out(s, t=0.0):
    sys.stdout.buffer.write((s + "\\r").encode("utf-8")); sys.stdout.flush(); time.sleep(t)
for i in range(1, 5): out("model-00001-of-00003.safetensors: reconstructing file:  %d%%|##  | %dGB / 9GB" % (i * 20, i * 2), 1.1)
for i in range(1, 5): out("Caching latents to disk:  %d%%|##  | %d/6 [00:01<00:02,  1.3it/s]" % (i * 16, i), 1.1)
N = 250
def main(i): out("${JOB}:  %d%%|##  | %d/%d [00:%02d<%d:%02d,  1.1s/it, lr: 1.0e-04 loss: 3.2%d0e-01]" % (i * 100 // N, i, N, i % 60, (N - i) // 60, (N - i) % 60, i % 10), 0.06)
for i in range(1, 126): main(i)
for i in range(1, 5): out("Generating Images:  %d%%|##  | %d/4 [00:08<00:26,  8.8s/it]" % (i * 25, i), 2.1)
for i in range(126, N + 1): main(i)
time.sleep(1.2)
main(N)
`;

(async () => {
  let asked = 0;
  const srv = http.createServer((q, s) => { q.resume(); q.on("end", () => { const n = ++asked; setTimeout(() => { s.setHeader("Content-Type", "application/json"); s.end(JSON.stringify({ choices: [{ message: { content: "a test caption " + n } }] })); }, 2500); }); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const keepUse = (await api("/api/trainsets")).use || "", before = await api("/api/loratrain"), keepDir = (before.aitk && before.aitk.dir) || "";
  const apiId = ((await api("/api/apis", { name: "E2E captions 523", service: "openrouter", key: "sk-or-v1-e2etest523e2etest523e2etest523", base: "http://127.0.0.1:" + srv.address().port + "/v1" })).api || {}).id;
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "tb523ui-")), AT = path.join(T, "ai-toolkit"), bin = path.join(AT, ".venv", "bin");
  fs.mkdirSync(bin, { recursive: true }); fs.writeFileSync(path.join(AT, "run.py"), RUN);
  require("./fixtures/aitk-standin.js").stub(AT);
  const py = execSync("command -v python3", { encoding: "utf8" }).trim(); fs.symlinkSync(py, path.join(bin, "python")); fs.writeFileSync(path.join(AT, ".venv", "pyvenv.cfg"), "home = " + path.dirname(py) + "\n");
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1000 } });
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const bar = (id) => ev((i) => { const e = document.getElementById(i), r = e && e.getBoundingClientRect(); const end = document.getElementById("tR").getBoundingClientRect(); return e && !e.hidden && r.width ? { t: e.firstChild.textContent, w: parseFloat(e.lastChild.style.width), title: e.title, cut: e.scrollWidth > e.clientWidth + 1, inBar: end.right <= innerWidth && r.right <= innerWidth && r.bottom <= innerHeight + 1 } : null; }, id);
  const until = async (id, rx, ms) => { const end = Date.now() + (ms || 30000); let x = null; const seen = []; while (Date.now() < end) { x = await bar(id); if (x && seen[seen.length - 1] !== x.t) seen.push(x.t); if (x && rx.test(x.t)) return Object.assign(x, { seen }); await p.waitForTimeout(150); } return { t: "", seen }; };
  const open = async () => { await p.goto(URL_, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  const shown = () => ev(() => { const x = document.getElementById("ltBody"), r = x && x.getBoundingClientRect(); return !!(r && r.width); });
  const close = async () => { await p.click("#ltBtn"); await p.waitForTimeout(400); if (await shown()) await p.click("#ltBtn"); await p.waitForTimeout(400); };
  try {
    await api("/api/loratrain/aitk", { dir: AT });
    await api("/api/trainsets", { name: DS });
    const px = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64");
    await open();
    check("nothing trains, nothing is captioned: nothing of it in the status bar", !(await bar("sbTrain")) && !(await bar("sbCap")));
    await p.click("#ltBtn"); await p.waitForTimeout(1200);
    await ev((n) => { window.askText = () => n; }, JOB);
    await require("./fixtures/ltNewJob")(p, JOB, "character", ""); await p.waitForTimeout(1000);
    const ref = await ev(() => H3LoraTrain.state().ref);
    for (let i = 0; i < 6; i++) await fetch(URL_ + "api/trainsets/add?ref=" + encodeURIComponent(ref) + "&file=p" + i + ".png", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: px }).catch(() => null);
    let n = (await api("/api/trainsets/files?ref=" + encodeURIComponent(ref))).length;
    if (n !== 6) { for (let i = 0; i < 6; i++) await fetch(URL_ + "api/loratrain/dataset/" + JOB + "/add?file=p" + i + ".png", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: px }); n = (await api("/api/trainsets/files?ref=" + encodeURIComponent(ref))).length; }
    await p.click('.ltd [data-ltab="dataset"]'); await ev(() => H3LoraTrain.load()); await p.waitForTimeout(900);
    await p.selectOption("#ltUse", "api:" + apiId); await p.waitForTimeout(300);
    // ✨, then the window closed: the bar goes on
    await p.click("#ltCap"); await p.waitForTimeout(400); await close();
    const c1 = await until("sbCap", /[2-4]\/6 captioned/);
    await p.screenshot({ path: "/tmp/tb523-cap.png", clip: { x: 0, y: 900, width: 1900, height: 100 } });
    check("✨ Caption with the window closed: \"✨ name 2/6 captioned · time left\", its bar moves, whole on the line", n === 6 && !(await shown()) && /^✨ .*[2-4]\/6 captioned · (under a minute|\d+ min) left$/.test(c1.t) && c1.w >= 33 && !c1.cut && c1.inBar, { n, c1 });
    await p.click("#sbCap"); await p.waitForTimeout(1200);
    check("a click on it: the trainer opens on that dataset", await shown() && await ev((r) => H3LoraTrain.state().tab === "dataset" && H3LoraTrain.state().ref === r && getComputedStyle(document.getElementById("ltP_dataset")).display !== "none", ref));
    const c2 = await until("sbCap", /^✔/, 40000);
    await p.click("#sbCap"); await p.waitForTimeout(3600);
    check("the end: \"✔ … 6/6 captioned\"; clicked, it is gone and stays gone", /6\/6 captioned$/.test(c2.t) && !(await bar("sbCap")), c2);
    // ▶ Start
    for (let i = 0; i < 40 && !((await api("/api/loratrain")).aitk || {}).ready; i++) await new Promise((ok) => setTimeout(ok, 1000));
    await ev(() => H3LoraTrain.load()); await p.click('.ltd [data-ltab="run"]'); await p.waitForTimeout(900);
    await p.click("#ltStart"); await p.waitForTimeout(700); await close();
    const t1 = await until("sbTrain", /downloading the model \d+%/, 60000);
    check("▶ Start: it says the model is downloading, in percent", /^🎓 e2e_tb523 .*downloading the model \d+%…$/.test(t1.t), t1);
    const t2 = await until("sbTrain", /getting the pictures ready \d\/6/, 30000);
    const g2 = await ev(() => ({ prog: document.getElementById("progdetail").textContent, jobs: document.getElementById("sbjobs").textContent, log: document.getElementById("sblog").textContent }));
    check("the pictures being cached: said so - and not \"step 3/6\" in the progress bar above", /6…$/.test(t2.t) && !/step/.test(g2.prog) && g2.log === "" && !/running/.test(g2.jobs), { t2, g2 });
    const t3 = await until("sbTrain", /\b\d+\/250 · \d+% · /, 30000);
    await p.screenshot({ path: "/tmp/tb523-train.png", clip: { x: 0, y: 900, width: 1900, height: 100 } });
    check("it trains: step of 250, percent, the time left (ai-toolkit's own)", /^🎓 e2e_tb523 \d+\/250 · \d+% · .*left$/.test(t3.t) && /loss 0\.3/.test(t3.title) && t3.inBar && !t3.cut, t3);
    const t4 = await until("sbTrain", /making sample pictures \d\/4/, 40000);
    const g4 = await ev(() => document.getElementById("progdetail").textContent);
    check("its samples: \"125/250 · 50% · making sample pictures n/4…\" - the step stays, above too", /12\d\/250 · \d+% · making sample pictures \d\/4…/.test(t4.t) && /12\d\/250/.test(g4), { t4, g4 });
    // the page is opened again in the middle
    await open(); const t5 = await until("sbTrain", /\/250/, 20000);
    await p.click("#ltBtn"); await p.waitForTimeout(1200); await ev((x) => { const s = document.getElementById("ltJob"); if (s.value !== x) { s.value = x; s.dispatchEvent(new Event("change")); } }, JOB);
    await close(); await p.click("#sbTrain"); await p.waitForTimeout(2600);
    const run = await ev(() => ({ tab: H3LoraTrain.state().tab, stop: !!document.getElementById("ltStop"), t: document.getElementById("ltP_run").textContent.slice(0, 900), start: document.getElementById("ltStart").disabled }));
    check("the page opened again while it trains: still in the bar; a click opens Run & samples with the run, its steps and ⏹ Stop", /\/250/.test(t5.t) && run.tab === "run" && run.stop && run.start && /\d+ ?(\/|of) ?250/.test(run.t), { t5, run });
    const t6 = await until("sbTrain", /^(✔|✗)/, 60000);
    await p.screenshot({ path: "/tmp/tb523-end.png", clip: { x: 0, y: 900, width: 1900, height: 100 } });
    check("the end is told: how it went (the stand-in made no LoRA: stopped, with the step)", /^✗ e2e_tb523 stopped at step 250 - see why|^✔ e2e_tb523 is trained/.test(t6.t), t6);
    await p.click("#sbTrain"); await p.waitForTimeout(3600);
    check("clicked: gone; the bar is as before", !(await bar("sbTrain")) && /idle|queued/.test(await ev(() => document.getElementById("sbjobs").textContent)), await bar("sbTrain"));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await api("/api/trainsets/autocaption/stop", {}).catch(() => {});
  for (let i = 0; i < 20; i++) { const r = await api("/api/loratrain/job/" + JOB, undefined, "DELETE").catch(() => ({})); if (r && !r.error) break; await new Promise((ok) => setTimeout(ok, 1500)); }
  for (const n of [DS, JOB]) await api("/api/trainsets/remove", { ref: "ds:" + n }).catch(() => {});
  if (apiId) await api("/api/apis/" + apiId, undefined, "DELETE").catch(() => {});
  try { const trash = require("../lib/core").resolvePath("datasets/.removed"); for (const f of fs.readdirSync(trash)) if ([DS, JOB].some((n) => f.startsWith(n + "-"))) fs.rmSync(path.join(trash, f), { recursive: true, force: true }); } catch (e) { /* none */ }
  await api("/api/trainsets/use", { use: keepUse }).catch(() => {});
  await api("/api/loratrain/aitk", { dir: keepDir && !/[\\/]ai-toolkit$/.test(keepDir) ? keepDir : "" }).catch(() => {});
  await b.close(); srv.close(); fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
