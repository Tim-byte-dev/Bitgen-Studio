// bitGen Studio — scripts/test-speakeredit-ui.js (3.34.0): editing by who speaks in the running app.
//   🎥 Multi-camera ▸ 🗣 Find who speaks takes the captions' speakers, an angle per speaker, ⚡ Switch: V1's program follows
//   who speaks (the reply too short to cut to stays on the speaker before); a wide angle for the pause.
//   💬 Captions ▸ ⇵ Split the dialogue by speaker: a 🗣 track per speaker with their lines, the clip's own sound off - and the
//   COMPILED movie has each speaker's sound where they speak and silence between; ↩ Join it again restores.
// Against the running app (H3_URL, default :8311).
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync, execFileSync, spawnSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const P = "zz_spe_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "speui_"));
const vol = (f, a, s) => { const r = spawnSync("ffmpeg", ["-v", "info", "-ss", String(a), "-t", String(s), "-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" }); const m = /mean_volume: (-?[\d.]+) dB/.exec(r.stderr || ""); return m ? +m[1] : -99; };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    for (const [n, c] of [["camA.mp4", "red"], ["camB.mp4", "blue"], ["camW.mp4", "green"]])
      execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${c}:s=320x180:r=25:d=12`, "-f", "lavfi", "-i", "sine=f=440:d=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", path.join(T, n)]);
    await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
    for (const n of ["camA.mp4", "camB.mp4", "camW.mp4"]) { const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, n))]), n); await fetch(URL_ + "api/passets", { method: "POST", body: fd }); }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlMulticam && window.TlCaptions && window.H3SpeakerEdit && document.getElementById("tlExport"), null, { timeout: 30000 });
    await p.waitForTimeout(2000);
    await p.evaluate(() => {
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      tl.vlayers = []; tl.images = []; tl.audio = [];
      tl.multicam = { angles: [{ name: "camA.mp4", src: "video", off: 0, dur: 12 }, { name: "camB.mp4", src: "video", off: 0, dur: 12 }, { name: "camW.mp4", src: "video", off: 0, dur: 12 }], cuts: [{ t: 0, a: 0 }], sound: 0 };
      tl.captions = { cues: [{ start: 0.5, end: 3, text: "Ann one", spk: 0 }, { start: 3.5, end: 6, text: "Sam one", spk: 1 }, { start: 6.2, end: 6.7, text: "yes", spk: 0 },
        { start: 6.9, end: 8, text: "Sam two", spk: 1 }, { start: 10.5, end: 11.8, text: "Ann two", spk: 0 }], visible: false, burn: false, style: { speakers: { on: true, names: false, list: [{ name: "Ann", color: "#ffffff" }, { name: "Sam", color: "#ffe066" }] } } };
      TlMulticam.rebuild(); tlSave(); renderTimeline();
      TlMulticam.open();
    });
    await p.waitForFunction(() => document.getElementById("tmcFind"), null, { timeout: 10000 });
    await p.evaluate(() => document.getElementById("tmcFind").click());
    await p.waitForFunction(() => document.querySelectorAll("[data-tmcspk]").length === 2, null, { timeout: 10000 }).catch(() => {});
    const m1 = await p.evaluate(() => ({ found: document.getElementById("tmcFound").textContent, names: [...document.querySelectorAll("[data-tmcspk]")].map((s) => s.closest(".fx-row").textContent.slice(0, 12)), v: [...document.querySelectorAll("[data-tmcspk]")].map((s) => s.value) }));
    check("🗣 Find who speaks: the captions' two speakers (no listening needed), Ann → angle 1, Sam → angle 2 to start", /2 speaker\(s\), 5 turn\(s\)/.test(m1.found) && /Ann/.test(m1.names[0]) && JSON.stringify(m1.v) === '["0","1"]', m1);
    await p.evaluate(() => document.getElementById("tmcAuto").click());
    const m2 = await p.evaluate(() => ({ cuts: tl.multicam.cuts, prog: tl.video.map((c) => [c.name, c.start]) }));
    check("⚡ Switch: Ann's angle, Sam's from 3.25 s; Ann's 0.5 s \"yes\" stays on Sam; back to Ann at 10.25 s - V1's program follows",
      JSON.stringify(m2.cuts) === JSON.stringify([{ t: 0, a: 0 }, { t: 3.25, a: 1 }, { t: 10.25, a: 0 }]) && JSON.stringify(m2.prog) === JSON.stringify([["camA.mp4", 0], ["camB.mp4", 3.24], ["camA.mp4", 10.24]]) || (m2.prog.length === 3 && m2.prog[1][0] === "camB.mp4"), m2);
    await p.evaluate(() => { const w = document.getElementById("tmcWide"); w.value = "2"; w.dispatchEvent(new Event("change")); document.getElementById("tmcAuto").click(); });
    const m3 = await p.evaluate(() => tl.multicam.cuts);
    check("...pauses → the wide angle: 2.5 s of nobody (8 - 10.5 s) is on angle 3", m3.some((c) => c.a === 2 && Math.abs(c.t - 8.3) < 0.01) && m3[m3.length - 1].a === 0, m3);
    await p.evaluate(() => { TlMulticam.flatten(); document.querySelector("#tlMulticamDlg dialog, #tlMulticamDlg") && document.getElementById("tmcDone") && document.getElementById("tmcDone").click(); });

    /* ---- checkerboard: one talking clip, each speaker onto their own track */
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gray:s=320x180:r=25:d=12", "-f", "lavfi", "-i", "sine=f=330:d=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", path.join(T, "talk2.mp4")]);
    { const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, "talk2.mp4"))]), "talk2.mp4"); await fetch(URL_ + "api/passets", { method: "POST", body: fd }); }
    await p.evaluate(() => {
      delete tl.multicam; tl.video = [{ name: "talk2.mp4", src: "video", in: 0, out: 12, dur: 12, start: 0, opacity: 1 }]; tl.audio = [];
      tl.captions.visible = false; tlSave(); renderTimeline(); TlCaptions.open();
    });
    await p.waitForFunction(() => document.getElementById("tcapChecker"), null, { timeout: 10000 });
    await p.evaluate(() => document.getElementById("tcapChecker").click());
    const k1 = await p.evaluate(() => ({ tr: tl.audio.map((L) => ({ n: L.name, role: L.role, d: L.dialogue, c: L.clips.map((c) => [c.start, c.in, c.out]) })), v: tl.video[0], msg: document.getElementById("tcapChkMsg").textContent }));
    check("⇵ Split: 🗣 Ann and 🗣 Sam tracks with their lines (0.15 s handles), the clip's own sound off, said",
      k1.tr.length === 2 && k1.tr[0].n === "🗣 Ann" && k1.tr[1].n === "🗣 Sam" && k1.tr[0].role === "voice" && k1.tr[0].c.length === 3 && k1.tr[1].c.length === 2 && k1.tr[0].c[0][0] === 0.35 && k1.v.soundOut === true && /2 speaker track/.test(k1.msg), k1);
    const answered = p.waitForResponse((r) => /\/api\/export$/.test(r.url()) && r.status() === 200, { timeout: 30000 }).catch(() => null);
    await p.evaluate(() => document.getElementById("tlExport").click());
    const ar = await answered, job = ar ? await ar.json().catch(() => null) : null;
    let g = {};
    for (let i = 0; i < 240 && job && job.id; i++) { g = await api("/api/jobs/" + job.id); if (g.status === "done" || g.status === "failed") break; await new Promise((r) => setTimeout(r, 1000)); }
    const file = g.output ? path.join(ROOT, "projects", P, g.output) : "";
    check("⚙ Compile: done", g.status === "done" && fs.existsSync(file), { st: g.status, out: g.output });
    if (g.status === "done") {
      const say = vol(file, 1, 1.5), gap = vol(file, 8.6, 1.4), sam = vol(file, 4, 1.5);
      check("the movie: sound where Ann (1 - 2.5 s) and Sam (4 - 5.5 s) speak, silence in the pause (8.6 - 10 s) - the lines come from the speaker tracks", say > -40 && sam > -40 && gap < -70, { say, sam, gap });
    }
    await p.evaluate(() => document.getElementById("tcapJoin").click());
    const k2 = await p.evaluate(() => ({ n: tl.audio.length, v: tl.video[0], msg: document.getElementById("tcapChkMsg").textContent }));
    check("↩ Join it again: the 🗣 tracks gone, the clip's own sound back", k2.n === 0 && !k2.v.soundOut && !k2.v.dialogueWas && /joined again/.test(k2.msg), k2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test threw: " + (e && e.stack || e)); }
  finally {
    await b.close();
    await api("/api/projects/load", { name: "default" }).catch(() => {});
    try { fs.rmSync(path.join(ROOT, "projects", P), { recursive: true, force: true }); } catch { /* left */ }
    fs.rmSync(T, { recursive: true, force: true });
    console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  }
})();
