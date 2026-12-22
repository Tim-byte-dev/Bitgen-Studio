#!/usr/bin/env node
/* bitGen Studio 3.496.0 in a REAL browser: the 🎓 trainer finds an ai-toolkit installed ANY way and checks a job before it runs.
 * Tim (21 Dec): "ai toolkit won't install in bitgen or it is giving me the install button even after it is installed. refine the lora
 * creator and checkpoint creator". With the mouse: 🎓 LoRA ▸ 📁 Use my own… (an ai-toolkit set up by its own installer: a .venv in its
 * folder, no bitGen marker file) - the line turns "ai-toolkit ✓ … own .venv"; ＋ New job ▸ the base models (MiniMax H3, FLUX.3 Klein … and
 * "More of ai-toolkit's own models"); a picture; Run ▸ 🩺 Check - the lines from ai-toolkit's own Python. The stand-in ai-toolkit (stub torch +
 * toolkit, scripts/fixtures/aitk-standin.js) lives in a temp folder; the setting is put back. Screenshot /tmp/aitk496.png */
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
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGM8oaHBQApgIkn1qIZRDUNKAwCMLQE4ZidSiAAAAABJRU5ErkJggg==", "base64");
const JOB = "e2e_aitk496";

(async () => {
  const before = await api("/api/loratrain");
  const keepDir = (before.aitk && before.aitk.dir) || "";
  // an ai-toolkit set up by its own installer: run.py + .venv (here: a link to this machine's Python) + the stub modules
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "aitk496-")), AT = path.join(T, "ai-toolkit");
  fs.mkdirSync(AT, { recursive: true });
  fs.writeFileSync(path.join(AT, "run.py"), "print('stand-in')\n");
  require("./fixtures/aitk-standin.js").stub(AT);
  const py = execSync(process.platform === "win32" ? "where python" : "command -v python3", { encoding: "utf8" }).split(/\r?\n/)[0].trim();
  const bin = path.join(AT, ".venv", process.platform === "win32" ? "Scripts" : "bin");
  fs.mkdirSync(bin, { recursive: true });
  fs.symlinkSync(py, path.join(bin, process.platform === "win32" ? "python.exe" : "python"));
  fs.writeFileSync(path.join(AT, ".venv", "pyvenv.cfg"), "home = " + path.dirname(py) + "\n");

  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.click("#ltBtn");
    await p.waitForFunction(() => document.getElementById("ltAitkDir"), null, { timeout: 30000 });
    // 📁 Use my own… - the app's own text box answers with the folder
    await ev((d) => { window.askText = () => Promise.resolve(d); }, AT);
    await p.click("#ltAitkDir");
    await p.waitForFunction(() => /ai-toolkit ✓/.test(document.getElementById("ltAitk").textContent), null, { timeout: 40000 }).catch(() => {});
    const line = await ev(() => document.getElementById("ltAitk").textContent);
    check("📁 Use my own… an ai-toolkit with its OWN .venv and no bitGen marker: checked in the background, then \"ai-toolkit ✓ PyTorch … · the card · ai-toolkit's own .venv\" with ⟳ Reinstall / ⟳ Check again",
      /ai-toolkit ✓ PyTorch 2\.13\.0\+cu130 · Stand-in RTX · ai-toolkit's own \.venv/.test(line) && /Reinstall/.test(line) && /Check again/.test(line), line);
    // a job
    await ev((n) => { window.askText = () => n; }, JOB);
    await require("./fixtures/ltNewJob")(p, JOB, "character", ""); await p.waitForTimeout(1200);
    await p.click('.ltd [data-ltab="job"]'); await p.waitForTimeout(300);
    const pre = await ev(() => ({ opts: [...document.querySelectorAll("#ltPre > option")].map((o) => o.value), more: [...document.querySelectorAll("#ltPre optgroup option")].length,
      group: (document.querySelector("#ltPre optgroup") || {}).label || "", gated: [...document.querySelectorAll("#ltPre option")].filter((o) => /^🔒/.test(o.textContent)).length }));
    check("the base models: Z-Image Turbo first, then FLUX.3 Klein / Krea 2 Turbo / Qwen-Image 2.1 / MiniMax H3 / Ideogram 4.6; 🔒 on gated ones; the rest under \"More of ai-toolkit's own models\"",
      pre.opts[0] === "zimage_turbo" && ["flux3_klein", "krea2_turbo", "qwen_image_2", "minimax_h3", "ideogram46"].every((i) => pre.opts.includes(i)) && pre.more > 20 && /More of ai-toolkit/.test(pre.group) && pre.gated >= 4, pre);
    await p.selectOption("#ltPre", "minimax_h3"); await p.waitForTimeout(900);
    const ph = await ev(() => ({ path: (document.getElementById("ltPath") || {}).placeholder || "", note: (document.querySelector("#ltP_job .lform") || {}).textContent || "" }));
    check("MiniMax H3 picked: its weights as ai-toolkit loads them (Comfy-Org/MiniMax-H3) in the model path; the note says clips with their sound", /Comfy-Org\/MiniMax-H3/.test(ph.path) && /clips/.test(ph.note), ph);
    await p.click("#ltSaveBtn"); await p.waitForTimeout(700);
    const y = await api("/api/loratrain/yaml/" + JOB);
    check("its YAML is ai-toolkit's own job for H3 (arch minimax_h3, the H3 adapter, audio in the dataset)", /arch: "minimax_h3"/.test(y.yaml || "") && /minimax_h3_training_adapter_v3/.test(y.yaml || "") && /do_audio: true/.test(y.yaml || ""), (y.yaml || "").slice(0, 300));
    await fetch(URL_ + "api/loratrain/dataset/" + JOB + "/add?file=a.png", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: PNG });
    await fetch(URL_ + "api/loratrain/dataset/" + JOB + "/add?file=c.mp4", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: Buffer.from("not really a video") });
    const ds = await api("/api/loratrain/dataset/" + JOB);
    check("a clip goes into a video model's dataset beside the picture", ds.map((d) => d.file).join() === "a.png,c.mp4", ds);
    // 🩺 Check
    await p.click('.ltd [data-ltab="run"]'); await p.waitForTimeout(500);
    await p.click("#ltCheck");
    await p.waitForFunction(() => document.querySelectorAll(".lchecks > div").length > 3, null, { timeout: 60000 }).catch(() => {});
    const ck = await ev(() => [...document.querySelectorAll(".lchecks > div")].map((d) => d.className + " " + d.textContent));
    check("Run ▸ 🩺 Check: ai-toolkit's own Python answers - it starts, the card, its config classes read the job, the model type, the dataset (2 files, 1 a clip)",
      ck.some((l) => /^lok ✓ ai-toolkit starts/.test(l)) && ck.some((l) => /^lok ✓ the graphics card: Stand-in RTX · 32/.test(l)) && ck.some((l) => /✓ the config: ai-toolkit's own config classes read it/.test(l))
      && ck.some((l) => /✓ the model type: minimax_h3/.test(l)) && ck.some((l) => /the dataset: 2 file\(s\) \(1 clips\)/.test(l)), ck);
    await p.screenshot({ path: "/tmp/aitk496.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await api("/api/loratrain/job/" + JOB, undefined, "DELETE").catch(() => {}); await api("/api/trainsets/remove", { ref: "ds:" + JOB }).catch(() => {});
  await api("/api/loratrain/aitk", { dir: keepDir && !/[\\/]ai-toolkit$/.test(keepDir) ? keepDir : "" }).catch(() => {});
  await b.close();
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
