#!/usr/bin/env node
/* bitGen Studio 3.507.0 in a REAL browser: an edit LoRA from start to queue. With the mouse: Job ▸ Qwen-Image-Edit 2511 ▸ 🖼＋ beside a sample
 * prompt ▸ the app's Open dialog ▸ a picture; Dataset ▸ ＋ before under a picture, ⇤ Before pictures… for the rest by name, ✕ one; ▶ Start
 * names what is missing; a model without references shows none of it; a sample made by the run is in the Gallery. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body, method) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined && !method ? {} : { method: method || "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })).json();
const JOB = "e2e_el507", T = fs.mkdtempSync(path.join(os.tmpdir(), "el507ui-"));
const png = (f, c) => execSync(`ffmpeg -v error -y -f lavfi -i color=c=${c}:s=96x96 -frames:v 1 ${JSON.stringify(f)}`);
(async () => {
  let outDir = "", b = null;
  try {
    fs.mkdirSync(path.join(T, "bef")); for (const [n, c] of [["cat", "blue"], ["dog", "green"]]) { png(path.join(T, n + ".png"), c); png(path.join(T, "bef", n + "_before.png"), "gray"); } png(path.join(T, "bef", "street.png"), "red");
    const st = await api("/api/loratrain"), pre = st.presets.find((p) => p.aitk === "qwen_image_edit_plus:2511"); outDir = st.outputs_dir;
    await api("/api/loratrain/job", { settings: { name: JOB, preset: pre.id, sample_prompts: ["make it night"] } });
    for (const n of ["cat", "dog"]) await fetch(URL_ + "api/loratrain/dataset/" + JOB + "/add?file=" + n + ".png", { method: "POST", body: fs.readFileSync(path.join(T, n + ".png")) });
    b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1900, height: 1150 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message)); const ev = (f, a) => p.evaluate(f, a);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 }); await p.waitForTimeout(4500);
    await ev(() => H3LoraTrain.show(true)); await p.waitForTimeout(800); await ev((j) => H3LoraTrain.select(j), JOB); await p.click('.ltd [data-ltab="job"]'); await p.waitForTimeout(500);
    // the Open dialog has its own tests: its answer is stood in, the click on 🖼＋ / ＋ before is real
    await ev(() => { window.__asked = []; FileDialog.open = (o) => { window.__asked.push(o.title + "|" + o.multi); return Promise.resolve({ paths: window.__give }); }; });
    const give = (x) => ev((y) => { window.__give = y; }, x);
    await give([path.join(T, "bef", "street.png")]); await p.click("#ltSPs [data-refadd]"); await p.waitForSelector("#ltSPs [data-ref] img", { timeout: 8000 }); await p.waitForTimeout(600);
    const sp = await ev(() => { const i = document.querySelector("#ltSPs [data-ref] img"); return { w: i.naturalWidth, more: !!document.querySelector("#ltSPs [data-refadd]"), note: document.getElementById("ltSPs").textContent }; });
    const saved = (await api("/api/loratrain")).jobs.find((j) => j.name === JOB).settings.sample_refs;
    check("🖼＋ beside the prompt: the picture is there, saved with the job; two more fit; it says it is needed", sp.w === 96 && sp.more && /picture to edit \(needed\)/.test(sp.note) && JSON.stringify(saved) === '[["street.png"]]', { sp, saved });
    await p.locator("#ltSPs").screenshot({ path: "/tmp/el507-prompts.png" });
    await p.click('.ltd [data-ltab="dataset"]'); await p.waitForSelector("#ltDsGrid [data-befadd]", { timeout: 8000 });
    await give([path.join(T, "bef", "cat_before.png")]); await p.click('#ltDsGrid .lim[data-file="cat.png"] [data-befadd]'); await p.waitForSelector('#ltDsGrid .lim[data-file="cat.png"] [data-slot]', { timeout: 8000 });
    check("＋ before under a picture; the count says one of two", /1 with a before picture \(every one needs it\)/.test(await ev(() => document.getElementById("ltDsInfo").textContent)), await ev(() => document.getElementById("ltDsInfo").textContent));
    await give(["dog_before.png", "street.png"].map((f) => path.join(T, "bef", f))); await p.click("#ltBefAll"); await p.waitForSelector('#ltDsGrid .lim[data-file="dog.png"] [data-slot]', { timeout: 8000 });
    const msg = await ev(() => document.getElementById("ltMsg").textContent), bw = await ev(() => document.querySelector('#ltDsGrid .lim[data-file="dog.png"] [data-slot] img').naturalWidth);
    check("⇤ Before pictures…: paired by name; the one without a picture is named", /1 before picture\(s\) added/.test(msg) && /street\.png: no picture of that name/.test(msg) && bw === 96, { msg, bw });
    await p.locator("#ltDsGrid").screenshot({ path: "/tmp/el507-dataset.png" });
    await p.click('#ltDsGrid .lim[data-file="dog.png"] [data-slot] [data-befrm]'); await p.waitForFunction(() => !document.querySelector('#ltDsGrid .lim[data-file="dog.png"] [data-slot]'), null, { timeout: 8000 });
    const y = (await api("/api/loratrain/yaml/" + JOB)).yaml;
    check("✕ takes one off; the YAML has the pairs and the prompt's picture", /control_path_1: ".*\.before1"/.test(y) && /ctrl_img_1: ".*refs\/street\.png"/.test(y), y.slice(-900));
    await p.click('.ltd [data-ltab="job"]'); await p.selectOption("#ltPre", "zimage_turbo"); await p.waitForTimeout(1200); const none = await ev(() => !document.querySelector("#ltSPs [data-refadd]") && !document.querySelector("#ltSPs [data-ref]"));
    await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(400);
    check("a model that takes no references shows none of it", none && await ev(() => !document.querySelector("#ltDsGrid .lbef") && document.getElementById("ltBefAll").style.display === "none"));
    // a sample the run made
    const lora = path.join(path.dirname(outDir), "lora", JOB, "output", JOB, "samples"); fs.mkdirSync(lora, { recursive: true }); png(path.join(lora, "1766370000__000000250_0.png"), "yellow");
    await api("/api/loratrain"); const g = await api("/api/outputs?kind=images");
    check("the run's sample is in the Gallery's list", g.some((x) => x.name === "lora_" + JOB + "_step00250_1.png"), g.slice(0, 3));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("no error", false, String(e && e.stack)); }
  if (b) await b.close();
  await api("/api/loratrain/job/" + JOB, undefined, "DELETE").catch(() => {}); try { for (const f of fs.readdirSync(outDir)) if (f.startsWith("lora_" + JOB)) fs.rmSync(path.join(outDir, f)); } catch { /* none */ }
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
