#!/usr/bin/env node
/* bitGen Studio — 3.478.0 in a REAL browser: 🎼 12 STEMS in the Edit Booth (Tim: "https://facebookresearch.github.io/DeFormer/ can you add
 * this to audio-edit booth? is it worth it?"). Against the running app (H3_URL) with a stand-in DeFormer: deformer/.venv/bin/python is
 * scripts/stub-venv.py (the runJson contract for real - no model), its code and checkpoint files made here and removed after. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const DIR = path.join(ROOT, "deformer");
function setup() {
  if (fs.existsSync(DIR)) throw new Error("deformer/ is already here - move it away first (this test makes its own)");
  const py = path.join(DIR, ".venv", "bin", "python"); fs.mkdirSync(path.dirname(py), { recursive: true });
  fs.writeFileSync(py, `#!/bin/sh\nexec python3 "${path.join(ROOT, "scripts", "stub-venv.py")}" "$@"\n`); fs.chmodSync(py, 0o755);
  fs.mkdirSync(path.join(DIR, "DeFormer", "deformer"), { recursive: true }); fs.writeFileSync(path.join(DIR, "DeFormer", "deformer", "inference.py"), "x");
  fs.writeFileSync(path.join(DIR, "packages.ok"), "x"); const ck = path.join(DIR, "deformer_m.pt"); fs.writeFileSync(ck, "pt"); fs.writeFileSync(path.join(DIR, "w_m.ok"), ck);
}
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const tl = () => ev(() => window.H3SynthTL.tl());
  const si = () => ev(() => window.H3SynthSing.info());
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.H3Synth && window.H3SynthTL && window.H3SynthSing && typeof dsReady !== "undefined" && dsReady && document.querySelector("#synthdock .autabs"), null, { timeout: 60000 });
    await ev(async () => { window.H3Audio.tab("synthdock"); window.toggleMax("synthdock", true); window.H3Synth.fold("rack", true); window.H3Synth.fold("keys", true); window.H3Synth.fold("loop", true);
      window.H3SynthTL.setTL({ layers: [{ name: "My song", clips: [] }] }); await window.H3SynthTL.addClip("kit:crash", 0, 0); window.H3SynthTL.select(0, null); await window.H3SynthSing.refresh(); });
    check("🎼 12 stems sits beside ✂ Separate vocals", await ev(() => { const a = document.getElementById("sySingStems"), s = document.getElementById("sySingSep"); return !!a && a.offsetParent !== null && a.previousElementSibling === s; }));
    // not installed (no deformer/ here): the Download / Cancel box first, its two models as ticks
    await p.click("#sySingStems");
    await p.waitForSelector("#niDlg[open]", { timeout: 8000 }).catch(() => {});
    const nb = await ev(() => { const d = document.getElementById("niDlg"); return d ? { which: d.dataset.which, text: d.textContent } : null; });
    if (nb) await p.click("#niCancel");
    await p.waitForFunction(() => !window.H3SynthSing.info().busy, null, { timeout: 8000 }).catch(() => {});
    check("not installed: the Download / Cancel box (12 stems, non-commercial, gated) first; Cancel = nothing split, it says so",
      nb && nb.which === "deformer" && /up to 12 instrument layers/.test(nb.text) && /CC BY-NC/.test(nb.text) && /asks to download DeFormer first/.test((await si()).msg) && (await tl()).layers.length === 1, { nb, msg: (await si()).msg });
    // installed (the stand-in): the layers
    setup();
    await ev(() => window.H3SynthTL.select(0, null));
    await p.click("#sySingStems");
    await p.waitForFunction(() => { const i = window.H3SynthSing.info(); return !i.busy && i.last && i.last.kind === "stems12"; }, null, { timeout: 30000 });
    const t = await tl(), m = (await si()).msg;
    check("🎼 the picked layer -> a layer per stem it heard (drums, bass, vocals, piano, strings), from 0:00; the original kept, muted",
      t.layers.length === 6 && t.layers[0].mute && t.layers.slice(1).map((l) => l.name.replace(/^My song · /, "")).join() === "drums,bass,vocals,piano,strings" && t.layers.slice(1).every((l) => !l.mute && l.clips[0] && l.clips[0].start === 0 && /^my:My song [\d-]+ - (drums|bass|vocals|piano|strings)\.wav$/.test(l.clips[0].src)),
      t.layers.map((l) => [l.name, l.role, l.mute, l.clips[0] && l.clips[0].src]));
    check("…its vocals layer is a vocals layer (▶ sings it), the others stem:<name>; the message names them and the 7 not in the song",
      t.layers[3].role === "vocals" && t.layers[1].role === "stem:drums" && /5 instrument layers: drums, bass, vocals, piano, strings/.test(m) && /not in the song: 7 more/.test(m), { roles: t.layers.map((l) => l.role), m });
    // room for 2 only: the 2 loudest
    await ev(async () => { const L = []; for (let k = 0; k < 14; k++) L.push({ name: "L" + k, clips: [] }); window.H3SynthTL.setTL({ layers: L }); await window.H3SynthTL.addClip("kit:crash", 0, 0); window.H3SynthTL.select(0, null); });
    await p.click("#sySingStems");
    await p.waitForFunction(() => { const i = window.H3SynthSing.info(); return !i.busy && i.last && i.last.kind === "stems12" && i.last.layers.length === 2; }, null, { timeout: 30000 });
    const t2 = await tl(), m2 = (await si()).msg;
    check("14 layers already (16 at most): the 2 loudest stems (drums, vocals) added, the rest named as no room (in My samples)",
      t2.layers.length === 16 && t2.layers.slice(14).map((l) => l.name.replace(/^L0 · /, "")).join() === "drums,vocals" && /no room for bass, piano, strings \(in 📂 My samples\)/.test(m2), { names: t2.layers.slice(13).map((l) => l.name), m2 });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch (e) { /* gone */ }
  try { fs.readdirSync(path.join(ROOT, "synth_samples")).filter((n) => /^(sep (My song|L0) [\d-]+\.wav|(My song|L0) [\d-]+ - (drums|bass|vocals|piano|strings)\.wav)$/.test(n)).forEach((n) => fs.unlinkSync(path.join(ROOT, "synth_samples", n))); } catch (e) { /* none */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
