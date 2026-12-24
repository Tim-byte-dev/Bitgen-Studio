#!/usr/bin/env node
/* bitGen Studio 3.543.0 in a REAL browser - SenseNova-Realita (Tim: "ok, lets go with your suggestion"): the add-on's card, its two video styles
 * in the prompt docker, what is asked for when something is missing, and what is really sent off. Against the running app (H3_URL). */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const BASE = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, ""), P = "zz-realita543", PD = path.join(__dirname, "..", "projects", P), SHOTS = process.env.SHOTS || "";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, b) => (await fetch(BASE + u, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : undefined)).json();
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const was = ((await api("/api/config")).engine || {}).backend;
  await api("/api/config", { engine: { backend: "comfy" } });
  fs.rmSync(PD, { recursive: true, force: true }); await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
  const styles = (await api("/api/styles?kind=video")).styles || [], talk = styles.find((s) => s.name === "H3 Realita (speaks your words)"), rec = styles.find((s) => s.name === "H3 Realita (follows a recording)");
  check("the two video styles are there", !!talk && !!rec, styles.map((s) => s.name));
  const snd = path.join(PD, "sound"); fs.mkdirSync(snd, { recursive: true });
  execSync(`ffmpeg -y -loglevel error -f lavfi -i sine=f=200:d=20 "${path.join(snd, "speech.wav")}"`); execSync(`ffmpeg -y -loglevel error -f lavfi -i testsrc2=s=256x192 -frames:v 1 "${path.join(PD, "who.png")}"`);
  const pic = fs.readFileSync(path.join(PD, "who.png"));
  /* what the server makes of a render */
  const jobs = [], gen = async (o) => { const f = new FormData(); for (const [k, v] of Object.entries(Object.assign({ prompt: 'A woman in a kitchen. She says: "Good morning, the coffee is ready."', mode: "ref2va", width: "960", height: "544", frames: "720" }, o.f))) f.append(k, v);
    for (let i = 0; i < (o.pics || 0); i++) f.append("references", new Blob([pic], { type: "image/png" }), `p${i}.png`);
    const r = await fetch(BASE + "/api/generate", { method: "POST", body: f }), j = await r.json(); if (j.id) { jobs.push(j.id); await fetch(BASE + "/api/jobs/" + j.id + "/cancel", { method: "POST" }).catch(() => 0); } return { status: r.status, j }; };
  const a = await gen({ pics: 1, f: { video_style_id: talk.id } }), ap = a.j.params || a.j;
  check("30 s with it is ONE run (H3's own styles need three)", a.status === 200 && ap.plan && ap.plan.chunks.length === 1 && ap.frames === 720, a);
  const b1 = await gen({ pics: 1, f: { video_style_id: rec.id, ref_audios: JSON.stringify(["speech.wav"]), frames: "120" } }), bp = b1.j.params || b1.j;
  check("following a recording: as long as it (20 s = 480 frames), whatever length is set - and it says so", b1.status === 200 && bp.frames === 480 && /20\.0 s - as long as speech\.wav/.test(b1.j.note || ""), b1);
  const c = await gen({ pics: 1, f: { video_style_id: rec.id } }), d = await gen({ pics: 0, f: { video_style_id: talk.id, mode: "t2va" } });
  check("no recording / no picture: refused with what to put where", c.status === 400 && /References docker/.test(c.j.error) && d.status === 400 && /picture of the person/.test(d.j.error), [c, d]);

  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1050 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const shot = async (n, sel) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await (sel ? p.locator(sel).first() : p).screenshot({ path: path.join(SHOTS, n + ".png") }); } };
  try {
    await p.goto(BASE + "/", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.H3Addons && document.getElementById("videoStyleSel") && document.getElementById("videoStyleSel").options.length > 3, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    const cl = await p.evaluate((ids) => { const s = document.getElementById("videoStyleSel"), o = [...s.options].map((x) => x.textContent.trim()), was0 = s.value, n = (id) => { s.value = id; return ceilingNow(); }; const r = { o, talk: n(ids[0]), rec: n(ids[1]), none: n("") }; s.value = was0; return r; }, [talk.id, rec.id]);
    check("the prompt docker's video styles offer both; the page counts one run up to 957 frames with them, 362 without", cl.o.some((x) => /H3 Realita \(speaks your words\)/.test(x)) && cl.o.some((x) => /H3 Realita \(follows a recording\)/.test(x)) && cl.talk === 957 && cl.rec === 957 && cl.none <= 362, cl);
    await p.evaluate(() => window.H3Addons.open()); await p.waitForSelector('#stab-addons [data-addon="realita"]', { timeout: 45000 });
    await p.locator('#stab-addons [data-addon="realita"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
    const card = await p.evaluate(() => { const c0 = document.querySelector('#stab-addons [data-addon="realita"]'), boxes = [...c0.querySelectorAll("[data-aoi]")]; return { title: c0.querySelector("h4").textContent, on: boxes.filter((x) => x.checked).map((x) => x.value).join(), text: c0.textContent, wide: c0.scrollWidth <= c0.clientWidth + 1 }; });
    check("Settings ▸ Add-ons ▸ SenseNova-Realita: what it is, what it needs, its size, nothing cut off", /a character that talks/.test(card.title) && card.on === "model,te,vae" && /21 GB/.test(card.text) && /64 GB at 1344x768/.test(card.text) && card.wide, card);
    await shot("realita-addon", '#stab-addons [data-addon="realita"]');
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  finally {
    check("no page errors", errs.length === 0, errs); await b.close();
    for (const id of jobs) await fetch(BASE + "/api/jobs/" + id, { method: "DELETE" }).catch(() => 0);
    await api("/api/config", { engine: { backend: was || "comfy" } }); await api("/api/projects/load", { name: "default" }).catch(() => 0); fs.rmSync(PD, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
