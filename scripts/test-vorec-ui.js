// bitGen Studio — scripts/test-vorec-ui.js (3.27.0): 🎙 Voice-over on the timeline - the toolbar button and dialog, the
// microphone (Chromium's fake device: a steady beep) and its meter, a take recorded while the timeline plays and placed at
// the position marker on a new VO track, a second take over it stacked on VO 2, a punch-in between in / out marks that
// stops by itself, 🗑 Discard, Space stopping, the Mixer strip's 🎙, the selection / loop / mute put back.
// Against the running app (H3_URL, default :8311).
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
const P = "zz_vorec_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "vorecui_"));
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=gray:s=320x180:r=30:d=8", "-f", "lavfi", "-i", "sine=frequency=300:duration=8",
  "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30", "-deadline", "realtime", "-pix_fmt", "yuv420p", "-c:a", "libopus", "-shortest", path.join(T, "scene.webm")]);
const probe = (f) => { try { return JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=channels,sample_rate,codec_name:format=duration", "-of", "json", f], { encoding: "utf8" })); } catch { return null; } };

(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
  const ctx = await b.newContext({ viewport: { width: 1900, height: 1200 }, permissions: ["microphone"] });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    await api("/api/projects/new", { name: P });
    await api("/api/projects/load", { name: P });
    const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, "scene.webm"))]), "scene.webm");
    await fetch(URL_ + "api/passets", { method: "POST", body: fd });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlMixer && window.TlVoRec && document.getElementById("tlVoBtn"), null, { timeout: 30000 });
    await p.waitForTimeout(2000);
    await p.evaluate(() => {
      try { localStorage.removeItem("h3.vorec"); } catch (e) { /* fine */ }
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      tl.video = [{ name: "scene.webm", src: "video", in: 0, out: 8, dur: 8, start: 0, opacity: 1 }];
      tl.vlayers = []; tl.images = []; tl.audio = [{ name: "Music", clips: [], opacity: 1, volume: 1, visible: true, solo: false, muted: false }];
      tl.sel = null; TlCanvas.state.loop = false;
      tlSave(); renderTimeline(); tlSeek(1.5);
    });

    /* ---- the dialog + the microphone */
    const btn = await p.evaluate(() => { const b = document.getElementById("tlVoBtn"); return { icon: b.textContent, inBar: !!b.closest("#tlbar") || !!b.parentNode, title: b.title }; });
    check("🎙 on the timeline's toolbar", btn.icon === "🎙" && /Voice-over/.test(btn.title), btn);
    await p.click("#tlVoBtn");
    await p.waitForSelector("#tlVoDlg[open] #tvoRec", { timeout: 5000 });
    await p.waitForFunction(() => +((document.getElementById("tvoMeter") || {}).dataset || {}).peak > -60, null, { timeout: 10000 }).catch(() => {});
    const d0 = await p.evaluate(() => ({ devs: document.querySelectorAll("#tvoDev option").length, peak: +document.getElementById("tvoMeter").dataset.peak,
      track: document.getElementById("tvoTrack").value, tracks: [...document.querySelectorAll("#tvoTrack option")].map((o) => o.textContent),
      where: document.getElementById("tvoWhere").textContent, punchOff: document.getElementById("tvoPunch").disabled, msg: document.getElementById("tvoMsg").textContent }));
    check("the dialog: the inputs listed, the meter moving with the (fake) microphone, Track = the VO track / new / Music",
      d0.devs >= 1 && d0.peak > -60 && d0.track === "auto" && d0.tracks.length === 3 && /Music/.test(d0.tracks[2]), d0);
    check("…says where it records (1.50 s, the timeline from 0 with the 2 s pre-roll); Punch is off without in / out marks",
      /Records at 1\.50 s/.test(d0.where) && /plays from 0\.00 s/.test(d0.where) && d0.punchOff, d0);

    /* ---- take 1: plays the timeline, stopped by ■ */
    await p.evaluate(() => { const l = document.getElementById("tvoLat"); l.value = "0"; l.dispatchEvent(new Event("change")); });
    await p.click("#tvoRec");
    await p.waitForFunction(() => TlVoRec.recording() && TlCanvas.state.playing, null, { timeout: 8000 }).catch(() => {});
    const r1 = await p.evaluate(() => ({ rec: TlVoRec.recording(), playing: TlCanvas.state.playing, stop: !document.getElementById("tvoStop").hidden, recHidden: document.getElementById("tvoRec").hidden }));
    check("⏺ Record: recording, the timeline playing, ■ Stop shown", r1.rec && r1.playing && r1.stop && r1.recHidden, r1);
    await p.waitForTimeout(3600);
    await p.click("#tvoStop");
    await p.waitForFunction(() => !TlVoRec.recording(), null, { timeout: 20000 }).catch(() => {});
    const t1 = await p.evaluate(() => ({ last: TlVoRec.last(), audio: tl.audio.map((L) => ({ name: L.name, muted: !!L.muted, clips: L.clips.map((c) => ({ name: c.name, start: c.start, dur: c.dur, vo: c.vo })) })),
      ph: typeof playhead === "number" ? playhead : null, playing: TlCanvas.state.playing, msg: document.getElementById("tvoMsg").textContent }));
    const c1 = t1.audio[1] && t1.audio[1].clips[0];
    check("take 1: on a new VO track at the record point (1.5 s), take no. 1, about 2 s long (3.6 s - 1.5 s pre-roll)",
      t1.audio.length === 2 && t1.audio[1].name === "VO" && c1 && Math.abs(c1.start - 1.5) < 0.01 && c1.vo === 1 && c1.dur > 1.4 && c1.dur < 3.2, t1);
    check("…the marker back at the record point, playback stopped, the message says take 1 on VO", Math.abs(t1.ph - 1.5) < 0.05 && !t1.playing && /Take 1 on VO/.test(t1.msg), t1);
    const pr = await p.evaluate(async (n) => { const r = await fetch("/api/passets?scope=project"); return (await r.json()); }, c1 && c1.name);
    const hasIt = JSON.stringify(pr).includes(c1 && c1.name);
    check("…the take is a project asset (" + (c1 && c1.name) + ")", hasIt && /^Voice-over_\d{8}-\d{6}.*\.wav$/.test(c1 && c1.name), pr && Object.keys(pr));
    const wav = await p.evaluate(async (n) => { const r = await fetch("/passets/sound/" + encodeURIComponent(n)); return { ok: r.ok, type: r.headers.get("content-type"), bytes: (await r.arrayBuffer()).byteLength }; }, c1 && c1.name);
    check("…served as a WAV (mono 48 kHz 16-bit ≈ 96 KB a second)", wav.ok && wav.bytes > 96000 * 1.2 && wav.bytes < 96000 * 3.5, wav);

    /* ---- take 2 over it: stacks on VO 2; the VO track muted while recording, put back */
    await p.evaluate(() => tlSeek(1.5));
    await p.click("#tvoRec");
    await p.waitForFunction(() => TlVoRec.recording() && TlCanvas.state.playing, null, { timeout: 8000 }).catch(() => {});
    const m2 = await p.evaluate(() => tl.audio[1].muted);
    await p.waitForTimeout(2600);
    await p.keyboard.press("Space");
    await p.waitForFunction(() => !TlVoRec.recording(), null, { timeout: 20000 }).catch(() => {});
    const t2 = await p.evaluate(() => ({ audio: tl.audio.map((L) => ({ name: L.name, muted: !!L.muted, n: L.clips.length, vo: L.clips.map((c) => c.vo), start: L.clips.map((c) => c.start) })), msg: document.getElementById("tvoMsg").textContent }));
    check("take 2 at the same point: the VO track muted while recording, Space stopped it, it went on VO 2 (take 2), VO un-muted",
      m2 === true && t2.audio.length === 3 && t2.audio[2].name === "VO 2" && t2.audio[2].vo[0] === 2 && Math.abs(t2.audio[2].start[0] - 1.5) < 0.01 && !t2.audio[1].muted && /went on VO 2/.test(t2.msg), t2);

    /* ---- punch in / out: in 5, out 6 - starts at 5, stops by itself, 1 s long; the marks + loop put back */
    await p.evaluate(() => { tl.sel = { a: 5, b: 6 }; TlCanvas.state.loop = true; tlSave(); renderTimeline(); tlSeek(0.2);
      const pu = document.getElementById("tvoTrack"); pu.value = "auto"; pu.dispatchEvent(new Event("change"));
      TlVoRec.open(); const c = document.getElementById("tvoPunch"); c.checked = true; c.dispatchEvent(new Event("change")); });
    const w3 = await p.evaluate(() => document.getElementById("tvoWhere").textContent);
    check("Punch in / out ticked: records at 5.00 s, stops at 6.00 s, plays from 3.00 s", /Records at 5\.00 s/.test(w3) && /stops at 6\.00 s/.test(w3) && /plays from 3\.00 s/.test(w3), w3);
    await p.click("#tvoRec");
    await p.waitForFunction(() => TlVoRec.recording(), null, { timeout: 8000 }).catch(() => {});
    const s3 = await p.evaluate(() => ({ sel: tl.sel, loop: TlCanvas.state.loop, t: TlCanvas.state.t }));
    await p.waitForFunction(() => !TlVoRec.recording(), null, { timeout: 20000 }).catch(() => {});
    const t3 = await p.evaluate(() => ({ sel: tl.sel, loop: TlCanvas.state.loop, vo: tl.audio.map((L) => ({ name: L.name, c: L.clips.filter((c) => c.vo === 3).map((c) => ({ start: c.start, dur: c.dur })) })) }));
    const c3 = t3.vo.map((x) => x.c[0] && Object.assign({ track: x.name }, x.c[0])).find(Boolean);
    check("…while recording the marks + loop are lifted (playback from the pre-roll, before the in mark)", s3.sel === null && s3.loop === false && s3.t < 5, s3);
    check("…stopped by itself at the out mark: take 3 on the VO track (room at 5 s), starts at 5, ≈ 1 s long; the marks + loop back",
      c3 && c3.track === "VO" && Math.abs(c3.start - 5) < 0.01 && Math.abs(c3.dur - 1) < 0.08 && t3.sel && t3.sel.a === 5 && t3.sel.b === 6 && t3.loop === true, { c3, t3 });

    /* ---- 🗑 Discard: nothing added */
    await p.evaluate(() => { const c = document.getElementById("tvoPunch"); c.checked = false; c.dispatchEvent(new Event("change")); tl.sel = null; TlCanvas.state.loop = false; tlSeek(7); });
    const n0 = await p.evaluate(() => tl.audio.reduce((n, L) => n + L.clips.length, 0));
    await p.click("#tvoRec");
    await p.waitForFunction(() => TlVoRec.recording(), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(2500);
    await p.click("#tvoDiscard");
    await p.waitForFunction(() => !TlVoRec.recording(), null, { timeout: 15000 }).catch(() => {});
    const t4 = await p.evaluate(() => ({ n: tl.audio.reduce((n, L) => n + L.clips.length, 0), msg: document.getElementById("tvoMsg").textContent }));
    check("🗑 Discard: nothing added, it says so", t4.n === n0 && /Discarded/.test(t4.msg), { n0, t4 });

    /* ---- the Mixer strip's 🎙 picks that track */
    await p.evaluate(() => { TlVoRec.open().close(); TlMixer.open(); });
    await p.waitForSelector('#tlMixerDlg .mx-s[data-lk="a:0"] .mx-vo', { timeout: 8000 }).catch(() => {});
    const mx = await p.evaluate(() => ({ n: document.querySelectorAll("#tlMixerDlg .mx-vo").length, video: document.querySelectorAll('#tlMixerDlg .mx-s[data-lk="v1"] .mx-vo').length }));
    check("🎚 Mixer: 🎙 on each sound strip (3), none on V1", mx.n === 3 && mx.video === 0, mx);
    await p.evaluate(() => document.querySelector('#tlMixerDlg .mx-s[data-lk="a:0"] .mx-vo').click());
    const mt = await p.evaluate(() => ({ open: document.getElementById("tlVoDlg").open, track: document.getElementById("tvoTrack").value }));
    check("…🎙 on Music's strip opens Voice-over with Music picked", mt.open && mt.track === "0", mt);
    await p.evaluate(() => { document.getElementById("tvoClose").click(); TlMixer.open(); });

    /* ---- the export carries the takes like any sound clip */
    const ex = await p.evaluate(() => { try { return JSON.stringify(TlExportBody(tl).audio.map((L) => L.clips.map((c) => c.name))); } catch (e) { return "ERR " + e.message; } });
    check("the export body has the takes as sound clips", /Voice-over_/.test(ex), ex);
    check("no page errors", errs.length === 0, errs);
  } catch (e) {
    fail++; console.log("FAIL: the test threw: " + (e && e.stack || e));
  } finally {
    await b.close().catch(() => {});
    await api("/api/projects/load", { name: "default" }).catch(() => {});
    try { fs.rmSync(path.join(__dirname, "..", "projects", P), { recursive: true, force: true }); } catch { /* left */ }
    fs.rmSync(T, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
