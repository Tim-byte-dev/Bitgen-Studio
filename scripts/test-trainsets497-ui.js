#!/usr/bin/env node
/* bitGen Studio 3.497.0 in a REAL browser: the 🎓 trainer's Dataset tab - datasets of their own, the picture preview, the captioner dropdown
 * and ⏹ Stop. Tim (22 Dec): "when user clicks the picture show it in the picture preview dialog. add a dropdown to dataset to choose the
 * llm/vllm to use to autocaption. allow user to stop autocaptioning in progress. no job yet + pictures should create a dataset not job. allow
 * user to open and edit saved datasets". With the mouse, no jobs: ＋ Pictures… -> a DATASET (no job made) -> bitGen's Open dialog, 4 pictures;
 * click one -> the Gallery's preview; "by" = a Settings ▸ API service (a stand-in chat server here, slow) -> ✨ -> ⏹ Stop; ＋ New dataset,
 * then the first one opened again from the list and a caption edited; ＋ New job trains on the dataset open. Everything made is removed. */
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
const DS = "e2e ds497", DS2 = "e2e ds497b", JOB = "e2e_job497";

(async () => {
  // a stand-in vision chat service: answers slowly so ⏹ Stop lands mid-way
  let asked = 0;
  const srv = http.createServer((q, s) => {
    let b = ""; q.on("data", (c) => { b += c; }); q.on("end", () => {
      asked++;
      const n = asked, hasPic = /data:image\/png;base64,/.test(b);
      setTimeout(() => { s.setHeader("Content-Type", "application/json"); s.end(JSON.stringify({ choices: [{ message: { content: hasPic ? "a test caption " + n : "no picture came" } }] })); }, 900);
    });
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const before = await api("/api/trainsets");
  const keepUse = before.use || "";
  const ap = await api("/api/apis", { name: "E2E captions 497", service: "openrouter", key: "sk-or-v1-e2etest497e2etest497e2etest497", base: "http://127.0.0.1:" + srv.address().port + "/v1" });
  const apiId = ap.api && ap.api.id;
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "ts497ui-"));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); localStorage.removeItem("h3.lt.ref"); } catch (e) { /* */ } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 });
    const pics = await ev(async () => {
      const out = [];
      for (const col of ["#c33", "#3c3", "#33c", "#cc3"]) {
        const c = document.createElement("canvas"); c.width = 48; c.height = 48; const g = c.getContext("2d"); g.fillStyle = col; g.fillRect(0, 0, 48, 48);
        out.push(await new Promise((r) => c.toBlob((bl) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(",")[1]); fr.readAsDataURL(bl); }, "image/png")));
      }
      return out;
    });
    const files = pics.map((b64, i) => { const f = path.join(T, "pic" + i + ".png"); fs.writeFileSync(f, Buffer.from(b64, "base64")); return f; });
    const jobs0 = (await api("/api/loratrain")).jobs.length;
    await p.click("#ltBtn"); await p.waitForTimeout(1500);
    await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(500);
    const empty = await ev(() => ({ sel: document.getElementById("ltSet").textContent, grid: document.getElementById("ltDsGrid").textContent }));
    check("the Dataset tab with no job and no dataset: \"no dataset open\", it says ＋ Pictures… makes a new dataset", /no dataset open/.test(empty.sel) && /makes a new dataset/.test(empty.grid), empty);
    // ＋ Pictures… -> a dataset (not a job)
    await ev((n) => { window.H3Panels = Object.assign(window.H3Panels || {}, { ask: (t) => Promise.resolve(/dataset/i.test(t) ? n : null) }); }, DS);
    await p.click("#ltAdd");
    await p.waitForSelector("dialog[open] input.fd-name", { timeout: 15000 }).catch(() => {});
    const st1 = await api("/api/loratrain"), sets1 = await api("/api/trainsets");
    check("＋ Pictures… with nothing open: a DATASET is made (\"New dataset\" asked) - NOT a job; then bitGen's Open dialog",
      st1.jobs.length === jobs0 && sets1.sets.some((x) => x.ref === "ds:" + DS) && await ev(() => !!document.querySelector("dialog[open] input.fd-name")), { jobs: st1.jobs.length, sets: sets1.sets.map((x) => x.ref) });
    await p.fill("dialog[open] input.fd-name", files.map((f) => '"' + f + '"').join(" "));
    await p.keyboard.press("Enter");
    await p.waitForFunction(() => /＋ 4 added/.test(document.getElementById("ltMsg").textContent), null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(700);
    const tiles = await ev(() => document.querySelectorAll("#ltDsGrid .lim img[data-view]").length);
    check("the 4 pictures are in the dataset (the tab and the list count them)", tiles === 4 && /\(4\)/.test(await ev(() => document.querySelector('.ltd [data-ltab="dataset"]').textContent)), tiles);
    // click -> the preview
    await p.click("#ltDsGrid .lim:nth-child(2) img[data-view]");
    await p.waitForTimeout(800);
    const lb = await ev(() => { const d = document.getElementById("lb"); const im = document.querySelector("#lb_wrap img"); return { open: !!(d && d.open), src: im ? im.getAttribute("src") : "", pos: (document.getElementById("lb_pos") || {}).textContent || "", name: (document.getElementById("lb_name") || {}).textContent || "" }; });
    check("click a picture: the Gallery's picture preview opens on THAT picture (2 of 4 - ‹ › go through the dataset)", lb.open && /trainsets\/file\?ref=ds%3Ae2e%20ds497&file=pic1\.png/.test(lb.src) && /2/.test(lb.pos) && /4/.test(lb.pos), lb);
    await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    // the captioner dropdown
    const opts = await ev(() => [...document.querySelectorAll("#ltUse option")].map((o) => [o.value, o.textContent]));
    check("\"by\": the captioner dropdown - Auto first, the Settings ▸ API service listed (🌐 E2E captions 497)", opts[0][0] === "" && /^Auto/.test(opts[0][1]) && opts.some((o) => o[0] === "api:" + apiId && /E2E captions 497/.test(o[1])), opts);
    await p.selectOption("#ltUse", "api:" + apiId); await p.waitForTimeout(400);
    check("the pick is kept for next time", (await api("/api/trainsets")).use === "api:" + apiId);
    // ✨ then ⏹ Stop
    await p.click("#ltCap");
    await p.waitForFunction(() => { const b = document.getElementById("ltCapStop"); return b && b.style.display !== "none"; }, null, { timeout: 15000 }).catch(() => {});
    const during = await ev(() => ({ msg: document.getElementById("ltMsg").textContent, stop: document.getElementById("ltCapStop").style.display !== "none", capOff: document.getElementById("ltCap").disabled }));
    check("✨ Caption: \"captioning n / 4 with E2E captions 497\", ⏹ Stop shown, ✨ greyed while it runs", /captioning \d \/ 4 with E2E captions 497/.test(during.msg) && during.stop && during.capOff, during);
    await p.waitForTimeout(1000);
    await p.click("#ltCapStop");
    await p.waitForFunction(() => /stopped/.test(document.getElementById("ltMsg").textContent), null, { timeout: 20000 }).catch(() => {});
    const after = await ev(() => ({ msg: document.getElementById("ltMsg").textContent, stop: document.getElementById("ltCapStop").style.display }));
    const fl = await api("/api/trainsets/files?ref=" + encodeURIComponent("ds:" + DS));
    const done = fl.filter((x) => /^a test caption \d+$/.test(x.caption)).length;
    check("⏹ Stop: it ends after the picture being described - \"⏹ stopped - n of 4 captioned\", n < 4, the captions came from the picked service (it got the pictures)",
      /⏹ stopped - \d of 4 captioned/.test(after.msg) && after.stop === "none" && done >= 1 && done < 4, { after, caps: fl.map((x) => x.caption) });
    // ＋ New dataset, then open the first one again and edit it
    await ev((n) => { window.H3Panels.ask = (t) => Promise.resolve(/dataset/i.test(t) ? n : null); }, DS2);
    await p.click("#ltSetNew"); await p.waitForTimeout(1200);
    const second = await ev(() => ({ v: document.getElementById("ltSet").value, n: document.querySelectorAll("#ltDsGrid .lim").length }));
    await p.selectOption("#ltSet", "ds:" + DS); await p.waitForTimeout(1000);
    const reopened = await ev(() => document.querySelectorAll("#ltDsGrid .lim").length);
    check("＋ New dataset opens an empty one; the list opens the saved one again with its pictures", second.v === "ds:" + DS2 && second.n === 0 && reopened === 4, { second, reopened });
    const ta = p.locator("#ltDsGrid .lim:nth-child(4) textarea");
    await ta.fill("a yellow square, edited by hand"); await ta.press("Tab"); await p.waitForTimeout(700);
    const fl2 = await api("/api/trainsets/files?ref=" + encodeURIComponent("ds:" + DS));
    await p.screenshot({ path: "/tmp/ts497.png" });
    check("a caption edited in the reopened dataset is saved beside its picture", fl2.find((x) => x.file === "pic3.png").caption === "a yellow square, edited by hand", fl2.map((x) => x.caption));
    // ＋ New job trains on the dataset open
    await ev((n) => { window.H3Panels.ask = (t) => Promise.resolve(/job/i.test(t) ? n : null); }, JOB);
    await require("./fixtures/ltNewJob")(p, JOB); await p.waitForTimeout(1500);
    const job = (await api("/api/loratrain")).jobs.find((j) => j.name === JOB);
    check("＋ New job: it trains on the dataset open (settings.dataset = ds:…) and counts its 4 pictures", job && job.settings.dataset === "ds:" + DS && job.images === 4, job && { d: job.settings.dataset, n: job.images });
    await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(600);
    const note = await ev(() => document.getElementById("ltSetNote").textContent);
    check("the Dataset tab says the job trains on it", new RegExp("🎓 " + JOB + " trains on this dataset").test(note), note);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await api("/api/trainsets/autocaption/stop", {}).catch(() => {});
  await api("/api/loratrain/job/" + JOB, undefined, "DELETE").catch(() => {});
  for (const n of [DS, DS2]) await api("/api/trainsets/remove", { ref: "ds:" + n }).catch(() => {});
  if (apiId) await api("/api/apis/" + apiId, undefined, "DELETE").catch(() => {});
  // the dataset folders the test moved into datasets/.removed - its own leftovers go (3.498.0: they were committed)
  try { const bin = require("../lib/core").resolvePath("datasets/.removed"); for (const f of require("fs").readdirSync(bin)) if ([DS, DS2].some((n) => f.startsWith(n + "-"))) require("fs").rmSync(require("path").join(bin, f), { recursive: true, force: true }); } catch (e) { /* none */ }
  await api("/api/trainsets/use", { use: keepUse }).catch(() => {});
  await b.close(); srv.close();
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
