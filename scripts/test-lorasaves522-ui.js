#!/usr/bin/env node
/* bitGen Studio 3.522.0 in a REAL browser (Tim: "in lora creator keep lora saves (lora_500) etc. and show list to user, show delete button
 * and save button to each saved lora ... if shift+save button let user choose the folder to save in and filename"). Against the running app
 * (H3_URL) with a stand-in ComfyUI folder; the job's run is made here (no training). SHOT=<png> for its look. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const W = require("./fixtures/loraSave"), URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", JOB = "e2e_s522";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const api = async (u, b, m) => (await fetch(URL_ + u.replace(/^\//, ""), b !== undefined || m ? { method: m || "POST", headers: { "Content-Type": "application/json" }, body: b === undefined ? undefined : JSON.stringify(b) } : undefined)).json();
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "s522-")), LR = path.join(tmp, "ComfyUI", "models", "loras"), MINE = path.join(tmp, "Best LoRAs"); fs.mkdirSync(LR, { recursive: true }); fs.mkdirSync(MINE); fs.writeFileSync(path.join(tmp, "ComfyUI", "main.py"), "");
  const c0 = await api("/api/config"), dir0 = ((c0.engine || {}).comfy || {}).dir || "", lt0 = c0.loratrain || {}; let b = null, out = "";
  try {
    await api("/api/config", { engine: { comfy: { dir: path.join(tmp, "ComfyUI") } }, loratrain: Object.assign({}, lt0, { save_dir: "" }) });
    await api("/api/loratrain/job", { settings: { name: JOB, preset: "zimage_turbo", trigger: "r1ley", steps: 3000 } });
    out = (await api("/api/loratrain")).outputs_dir; const run = path.join(path.dirname(out), "lora", JOB, "output", JOB), sm = path.join(run, "samples"), t0 = Math.floor(Date.now() / 1000) - 7200; fs.mkdirSync(sm, { recursive: true });
    b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1900, height: 1150 } })).newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
    // coloured pictures, so a look at the page says which is which
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    const pic = async (hue) => Buffer.from((await p.evaluate((h) => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); x.fillStyle = `hsl(${h} 60% 45%)`; x.fillRect(0, 0, 128, 128); return c.toDataURL("image/png"); }, hue)).split(",")[1], "base64");
    const put = async (st) => { W.write(path.join(run, `${JOB}_${String(st).padStart(9, "0")}.safetensors`), st, 300000, t0 + st); for (const n of [0, 1]) { const f = path.join(sm, `17663${st}__${String(st).padStart(9, "0")}_${n}.png`); fs.writeFileSync(f, await pic(st / 10 + n * 60)); fs.utimesSync(f, t0 + st, t0 + st); } };
    for (const st of [500, 1000, 1500, 2000, 2500]) await put(st);
    W.write(path.join(run, JOB + ".safetensors"), 3000, 300000, t0 + 3000); for (const n of [0, 1]) { const f = path.join(sm, `176633000__000003000_${n}.png`); fs.writeFileSync(f, await pic(300 + n * 30)); fs.utimesSync(f, t0 + 3000, t0 + 3000); }
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && window.H3LoraSaves && document.getElementById("ltBtn"), null, { timeout: 60000 }); await p.waitForTimeout(4500);
    await p.evaluate(() => H3LoraTrain.show(true)); await p.waitForTimeout(800); await p.evaluate((j) => H3LoraTrain.select(j), JOB);
    const k = await p.evaluate(() => ({ all: document.getElementById("ltKeepAll").checked, n: document.getElementById("ltKeep").disabled })); check("Job ▸ keep every save is on", k.all && k.n, k);
    await p.click("#ltKeepAll"); check("…switched off, the number counts again", !(await p.evaluate(() => document.getElementById("ltKeep").disabled))); await p.click("#ltKeepAll");
    await p.click('.ltd [data-ltab="run"]'); await p.waitForSelector("#ltSaves .lsv", { timeout: 10000 });
    const rows = () => p.evaluate(() => [...document.querySelectorAll("#ltSaves .lsv")].map((r) => ({ t: r.querySelector("b").textContent, pics: r.querySelectorAll("img").length, ok: [...r.querySelectorAll("img")].every((i) => i.complete && i.naturalWidth > 0), save: !!r.querySelector('[data-do="save"]'), del: !!r.querySelector('[data-do="del"]'), i: r.querySelector(".lsvi").textContent })));
    await p.locator("#ltSaves").scrollIntoViewIfNeeded(); await p.waitForTimeout(700); let r = await rows();
    check("Run & samples: every save in order, each with its own pictures, 💾 Save and 🗑 Delete", r.map((x) => x.t).join() === "Step 500,Step 1000,Step 1500,Step 2000,Step 2500,The end · 3000" && r.every((x) => x.pics === 2 && x.save && x.del), r);
    if (process.env.SHOT) { await p.evaluate(() => document.getElementById("ltSaves").scrollIntoView({ block: "start" })); await p.waitForTimeout(400); await p.screenshot({ path: process.env.SHOT }); }
    const msg = () => p.evaluate(() => document.getElementById("ltMsg").textContent), row = (t) => p.locator("#ltSaves .lsv", { has: p.locator("b", { hasText: new RegExp("^" + t + "$") }) });
    await row("Step 2000").locator('[data-do="save"]').click(); await p.waitForFunction(() => /saved: /.test(document.getElementById("ltMsg").textContent), null, { timeout: 8000 }).catch(() => {}); await p.waitForSelector("#ltSaves .lsvi i", { timeout: 5000 }).catch(() => {});
    const f1 = path.join(LR, "trained", JOB + "_2000.safetensors");
    check("💾 on step 2000: in ComfyUI's loras/trained at once, no question; the row says so", fs.existsSync(f1) && fs.readFileSync(f1).equals(W.bytes(2000, 300000)) && /✓ saved as e2e_s522_2000\.safetensors/.test((await rows())[3].i) && /pick it in any LoRA list/.test(await msg()), [await msg(), (await rows())[3]]);
    const inList = await p.evaluate(async (n) => { for (let i = 0; i < 40; i++) { const c = ((await loadComfyModels()).categories || {}).loras; if (c && (c.files || []).some((f) => f.name.replace(/\\/g, "/") === "trained/" + n)) return true; await new Promise((x) => setTimeout(x, 150)); } return false; }, JOB + "_2000.safetensors"); check("…and in the page's LoRA lists without a reload", inList);
    await row("Step 1500").locator('[data-do="save"]').click({ modifiers: ["Shift"] }); await p.waitForSelector("dialog[open] input.fd-name", { timeout: 15000 }); await p.waitForTimeout(600);
    const nm = await p.inputValue("dialog[open] input.fd-name"); await p.fill("dialog[open] input.fd-name", path.join(MINE, "riley the good one.safetensors")); await p.click("dialog[open] .fd-ok"); await p.waitForFunction(() => /the good one/.test(document.getElementById("ltMsg").textContent), null, { timeout: 8000 }).catch(() => {});
    check("Shift+💾: the Save dialog with the name ready; the folder and name typed are used", nm === JOB + "_1500.safetensors" && fs.existsSync(path.join(MINE, "riley the good one.safetensors")) && fs.readFileSync(path.join(MINE, "riley the good one.safetensors")).equals(W.bytes(1500, 300000)), [nm, fs.readdirSync(MINE), await msg()]);
    await p.waitForFunction((d) => document.getElementById("ltSaveTo").textContent === d, MINE, { timeout: 5000 }).catch(() => {});
    await row("Step 1000").locator('[data-do="save"]').click(); await p.waitForFunction(() => /_1000/.test(document.getElementById("ltMsg").textContent), null, { timeout: 8000 }).catch(() => {});
    check("the next 💾 goes to that last folder", fs.existsSync(path.join(MINE, JOB + "_1000.safetensors")) && (await p.textContent("#ltSaveTo")) === MINE, [await p.textContent("#ltSaveTo"), await msg()]);
    await row("Step 500").locator('[data-do="save"]').click({ modifiers: ["Shift"] }); await p.waitForSelector("dialog[open] input.fd-name", { timeout: 15000 }); await p.waitForTimeout(400); await p.click("dialog[open] .fd-cancel"); await p.waitForTimeout(400); check("Shift+💾, Cancel: nothing saved", fs.readdirSync(MINE).length === 2, fs.readdirSync(MINE));
    // the pictures big, step after step
    await row("Step 1000").locator("img").first().click(); await p.waitForFunction(() => document.getElementById("lb").open, null, { timeout: 5000 }); const lb = () => p.evaluate(() => document.getElementById("lb").innerText); const l1 = await lb(); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(400); const l2 = await lb();
    check("a click on a picture: big, and → shows the same prompt at the next step", /Step 1000/.test(l1) && /Step 1500/.test(l2), [l1.slice(0, 80), l2.slice(0, 80)]); await p.evaluate(() => document.getElementById("lb").close());
    // delete
    const f500 = path.join(run, JOB + "_000000500.safetensors"), answer = async (yes) => { await p.waitForSelector("dialog[open]", { timeout: 5000 }); await p.waitForTimeout(200); const t = await p.evaluate(() => [...document.querySelectorAll("dialog[open]")].pop().innerText); await p.keyboard.press(yes ? "Enter" : "Escape"); await p.waitForTimeout(700); return t; };
    await row("Step 500").locator('[data-do="del"]').click(); let t = await answer(false); check("🗑 asks - and says no copy was saved; Esc keeps it", /cannot be undone/.test(t) && /not saved a copy/.test(t) && fs.existsSync(f500), t);
    await row("Step 500").locator('[data-do="del"]').click(); await answer(true); await p.waitForFunction(() => document.querySelectorAll("#ltSaves .lsv").length === 5, null, { timeout: 5000 }).catch(() => {}); check("🗑, yes: that one alone is gone", !fs.existsSync(f500) && (await rows()).length === 5 && fs.readdirSync(run).filter((f) => /safetensors$/.test(f)).length === 5, await msg());
    // while it trains
    await p.route("**/api/jobs/e2e522*", (q) => q.fulfill({ json: { id: "e2e522", status: "running", params: { mode: "lora_train" }, log: ["[lora] training"], log_next: 1, chunk: { i: 0, n: 1 } } }));
    await p.route("**/api/loratrain", async (q) => { const x = await q.fetch(), j = await x.json(); j.aitk = Object.assign({}, j.aitk, { ready: true, state: "ready" }); await q.fulfill({ response: x, json: j }); });
    await p.route("**/api/loratrain/start/**", (q) => q.fulfill({ json: { job: { id: "e2e522", status: "running", params: { mode: "lora_train" }, log: [], log_next: 0 }, notes: [], continued: true } }));
    await fetch(URL_ + "api/loratrain/dataset/" + JOB + "/add?file=a.png", { method: "POST", body: await pic(10) }); await p.evaluate(() => H3LoraTrain.load && H3LoraTrain.load()); await p.click('.ltd [data-ltab="run"]'); await p.waitForFunction(() => !document.getElementById("ltStart").disabled, null, { timeout: 8000 });
    await p.click("#ltStart"); await p.waitForSelector("#ltStop", { timeout: 8000 }); const same = await p.evaluate(() => { window.__b = document.getElementById("ltSaves"); return !!window.__b; }); await put(3500);
    await p.waitForFunction(() => [...document.querySelectorAll("#ltSaves .lsv b")].some((x) => x.textContent === "Step 3500"), null, { timeout: 20000 }).catch(() => {});
    check("a save made while it trains comes into the list by itself; the list is not made anew each time", same && (await rows()).some((x) => x.t === "Step 3500") && (await p.evaluate(() => window.__b === document.getElementById("ltSaves") && window.__b.isConnected)), (await rows()).map((x) => x.t));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  if (b) await b.close();
  await api("/api/config", { engine: { comfy: { dir: dir0 } }, loratrain: Object.assign({}, lt0, { save_dir: lt0.save_dir || "" }) }).catch(() => {});
  await api("/api/loratrain/job/" + JOB, undefined, "DELETE").catch(() => {}); try { for (const f of fs.readdirSync(out)) if (f.startsWith("lora_" + JOB)) fs.rmSync(path.join(out, f)); } catch { /* none */ }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
