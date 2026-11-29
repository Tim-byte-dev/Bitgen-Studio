// bitGen Studio — scripts/test-dynvoice-ui.js (3.26.0): the 🎚 mixer's ⚡ Dynamics (a preset, the settings on the track, the
// live preview's compressors, the export body) and the clip's 🎧 Sound ▸ 🎙 isolate (the server asked, the message; the add-on
// not installed here -> the Download / Cancel box is asked for). Against the running app (H3_URL, default :8311).
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const P = "zz_dynvoice_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "dynvoiceui_"));
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=gray:s=320x180:r=30:d=3", "-f", "lavfi", "-i", "sine=frequency=300:duration=3",
  "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30", "-deadline", "realtime", "-pix_fmt", "yuv420p", "-c:a", "libopus", "-shortest", path.join(T, "talk.webm")]);

(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await b.newPage({ viewport: { width: 1900, height: 1200 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    await api("/api/projects/new", { name: P });
    await api("/api/projects/load", { name: P });
    const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, "talk.webm"))]), "talk.webm");
    await fetch(URL_ + "api/passets", { method: "POST", body: fd });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlMixer && window.H3TrackDyn && window.TlClipFx, null, { timeout: 30000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => {
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      tl.video = [{ name: "talk.webm", src: "video", in: 0, out: 3, dur: 3, start: 0, opacity: 1 }];
      tl.vlayers = []; tl.images = []; tl.audio = []; delete tl.mix;
      if (tl.v1) delete tl.v1.dyn;
      tlSave(); renderTimeline();
    });

    /* ---- ⚡ the mixer */
    await p.evaluate(() => TlMixer.open());
    await p.waitForSelector("#tlMixerDlg .mx-dyn", { timeout: 10000 });
    await p.evaluate(() => document.querySelector('#tlMixerDlg .mx-s[data-lk="v1"] .mx-dyn').click());
    await p.waitForSelector("#tdyPreset", { timeout: 5000 });
    await p.evaluate(() => { const s = document.getElementById("tdyPreset"); s.value = "podcast"; s.dispatchEvent(new Event("change")); });
    const d1 = await p.evaluate(() => ({ dyn: JSON.parse(JSON.stringify((typeof v1 === "function" ? v1() : tl.v1).dyn || null)), gate: document.getElementById("tdyGOn").checked, ratio: +document.getElementById("tdyCRatio").value,
      lit: document.querySelector('#tlMixerDlg .mx-s[data-lk="v1"] .mx-dyn').classList.contains("on") }));
    check("⚡ on V1's strip ▸ Podcast: the track's dynamics set (gate, de-esser, 4:1, limiter), the dialog shows them, the button lit",
      d1.dyn && d1.dyn.gate.on && d1.dyn.deess.on && d1.dyn.comp.ratio === 4 && d1.dyn.limit.on && d1.gate && d1.ratio === 4 && d1.lit, d1);
    await p.evaluate(() => { const r = document.getElementById("tdyCRatio"); r.value = "6"; r.dispatchEvent(new Event("change")); const l = document.getElementById("tdyLOn"); l.checked = false; l.dispatchEvent(new Event("change")); });
    const d2 = await p.evaluate(() => (typeof v1 === "function" ? v1() : tl.v1).dyn);
    check("…a setting changed by hand: kept on the track (ratio 6, the limiter off)", d2.comp.ratio === 6 && !d2.limit.on, d2);
    const st = await p.evaluate(async () => {
      const v = document.querySelector("#tlCanvas video, video"); if (v) { TlMixer.apply(v, "v1", (typeof v1 === "function" ? v1() : tl.v1), 1); }
      return TlMixer.state();
    });
    check("the live preview: V1's bus has the compressor in it (WebAudio)", st.dyn && st.dyn.v1 === 1, st);
    const body = await p.evaluate(() => TlExportBody(tl));
    check("the export sends V1's dynamics", body.video_dyn && body.video_dyn.comp.ratio === 6, body.video_dyn);
    await p.evaluate(() => { const s = document.getElementById("tdyPreset"); s.value = "off"; s.dispatchEvent(new Event("change")); });
    check("Preset ▸ Off: nothing on the track", !(await p.evaluate(() => (typeof v1 === "function" ? v1() : tl.v1).dyn)));

    /* ---- 🎙 isolate on the clip */
    await p.evaluate(() => { window.__asked = null; window.H3NeedInstall = { ensure: (id, why) => { window.__asked = { id, why }; return Promise.resolve(false); } };
      const c = tl.video[0]; TlCanvas.select(c, TlCanvas.layerOf(c)); TlCanvas.paintProps(); const s = document.getElementById("tfxSound"); if (s) s.open = true; });
    await p.waitForSelector("#tfxIso", { timeout: 10000, state: "attached" });
    await p.evaluate(() => { const r = document.getElementById("tfxIso"); r.value = "80"; r.dispatchEvent(new Event("input")); r.dispatchEvent(new Event("change")); });
    await p.waitForFunction(() => /Voice/.test((document.getElementById("tfxIsoMsg") || {}).textContent || "") || /isolat/.test((document.getElementById("tfxIsoMsg") || {}).textContent || ""), null, { timeout: 15000 });
    const iso = await p.evaluate(() => ({ fx: tl.video[0].fx, msg: document.getElementById("tfxIsoMsg").textContent, v: document.getElementById("tfxIsoV").textContent, asked: window.__asked }));
    const kit = await api("/api/clipfx/isolate", { name: "talk.webm", amount: 0.8 });
    check("🎙 isolate 80 %: kept on the clip (afx.isolate 0.8), the server asked; " + (kit.state === "missing" ? "the add-on is not installed here -> the Download / Cancel box for voicekit" : "it is being made"),
      iso.fx && iso.fx.afx && iso.fx.afx.isolate === 0.8 && iso.v === "80%" && (kit.state === "missing" ? iso.asked && iso.asked.id === "voicekit" && /Voice/.test(iso.msg) : /isolat/.test(iso.msg)), { iso, kit });
    const body2 = await p.evaluate(() => TlExportBody(tl));
    check("the export sends the clip's afx.isolate", body2.video[0].fx && body2.video[0].fx.afx && body2.video[0].fx.afx.isolate === 0.8, body2.video[0].fx);
    check("the route: a clip not in the project -> 404", (await fetch(URL_ + "api/clipfx/isolate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "nope.webm", amount: 1 }) })).status === 404);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  try { fs.rmSync(path.join(__dirname, "..", "projects", P), { recursive: true, force: true }); } catch { /* left */ }
  fs.rmSync(T, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
