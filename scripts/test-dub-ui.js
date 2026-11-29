// bitGen Studio — scripts/test-dub-ui.js (3.31.0): 🌐 Dub in the running app. A clip's 🎧 Sound ▸ 🌐 Dub… opens the
// dialog (languages, the speaker's own voice, what is behind it, fit); the REAL /api/dub/info and a real start that is
// refused in words (this sandbox has no speech to text); then the job itself answered by a stand-in (Playwright routes for
// /api/dub/start and /api/dub/<id> - the models are not here): the progress shows, the dub lands on a new DUB es track at the
// clip's start and the clip's own sound goes off; the lines come back editable; 🔁 Dub again sends the edited words;
// ↩ Original sound undoes it. Against the running app (H3_URL, default :8311).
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
const ROOT = path.join(__dirname, "..");
const P = "zz_dub_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "dubui_"));

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gray:s=320x180:r=10:d=6", "-f", "lavfi", "-i", "sine=f=300:d=6", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", path.join(T, "dubtalk.mp4")]);
    await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
    const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, "dubtalk.mp4"))]), "dubtalk.mp4");
    await fetch(URL_ + "api/passets", { method: "POST", body: fd });
    const info = await api("/api/dub/info");
    check("GET /api/dub/info: the languages, the saved voices (no dub_ clones), what is installed, the beds",
      info.ok && info.langs.some((l) => l[0] === "es") && Array.isArray(info.voices) && typeof info.ready.asr === "boolean" && JSON.stringify(info.beds) === '["music","duck","mute"]', info);
    const real = await (await fetch(URL_ + "api/dub/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "dubtalk.mp4", in: 0, out: 6, to: "es" }) })).json();
    let rj = real; for (let i = 0; i < 60 && real.id; i++) { rj = await api("/api/dub/" + real.id); if (rj.state !== "running") break; await new Promise((r) => setTimeout(r, 250)); }
    check("a real start without speech to text here: refused in words (Settings ▸ Audio installs it)", real.ok && rj.state === "error" && /speech-to-text \(faster-whisper\) is not installed|Settings/.test(rj.error), rj);
    check("a clip that is not in the project: 404 in words", /not in this project: gone\.mp4/.test((await api("/api/dub/start", { name: "gone.mp4", in: 0, out: 3, to: "es" })).error));

    /* the stand-in job */
    const sent = [];
    let polls = 0;
    const lines = [{ start: 0.5, end: 2, text: "Hello there.", tr: "Hola.", tempo: 1, over: false }, { start: 3, end: 5.5, text: "How are you today?", tr: "¿Cómo estás hoy?", tempo: 1.12, over: false }];
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=700:d=6", "-ac", "2", path.join(ROOT, "projects", P, "sound", "dub_dubtalk_es.wav")]);
    await p.route("**/api/dub/start", async (route) => { sent.push(JSON.parse(route.request().postData() || "{}")); polls = 0; await route.fulfill({ json: { ok: true, id: "stand" + sent.length } }); });
    await p.route(/\/api\/dub\/stand\d+$/, async (route) => {
      polls++;
      if (polls < 3) return route.fulfill({ json: { state: "running", step: "🗣 speaking line " + polls + " / 2…", done: polls - 1, total: 2, log: [] } });
      const n = sent.length;
      await route.fulfill({ json: { state: "done", step: "✓", done: 2, total: 2, result: { name: n > 1 ? "dub_dubtalk_es_2.wav" : "dub_dubtalk_es.wav", dur: 6, to: "es", lang: "Spanish", voice: "dub_dubtalk_abc123", bed: "music",
        lines: n > 1 ? lines.map((l, i) => Object.assign({}, l, i === 1 ? { tr: sent[1].lines[1].tr } : {})) : lines, notes: ["1 line(s) sped up to fit their gap (at most 1.3x)"] } } });
    });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlClipFx && window.TlDub && document.getElementById("tlExport"), null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => {
      localStorage.removeItem("bitgen.dub");
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      tl.video = [{ name: "dubtalk.mp4", src: "video", in: 0, out: 6, dur: 6, start: 2, opacity: 1 }];
      tl.vlayers = []; tl.images = []; tl.audio = [mkLayer("A1")];
      tlSave(); renderTimeline();
      window.__c = tl.video[0];
      TlCanvas.select(__c, TlCanvas.layerOf(__c));
    });
    await p.waitForTimeout(500);
    const hasBtn = await p.evaluate(() => { const s = document.getElementById("tfxSound"); if (s) s.open = true; return !!document.getElementById("tfxDub"); });
    check("🎧 Sound has 🌐 Dub…", hasBtn);
    await p.evaluate(() => document.getElementById("tfxDub").click());
    await p.waitForFunction(() => document.getElementById("tlDubDlg") && document.getElementById("tlDubDlg").open && document.getElementById("tdbTo"), null, { timeout: 10000 });
    const d1 = await p.evaluate(() => ({ to: document.getElementById("tdbTo").value, langs: document.querySelectorAll("#tdbTo option").length, voice: document.getElementById("tdbVoice").options[0].textContent,
      bed: [...document.querySelectorAll("#tdbBed option")].map((o) => o.value), fit: document.getElementById("tdbFit").checked, undo: document.getElementById("tdbUndo").style.display, head: document.querySelector("#tlDubDlg .fx-body .fx-dim").textContent }));
    check("the dialog: into Spanish by default (every caption language), the speaker's own voice first, music & effects / ducked / nothing, fit on, no ↩ yet",
      d1.to === "es" && d1.langs >= 20 && /speaker's own/.test(d1.voice) && JSON.stringify(d1.bed) === '["music","duck","mute"]' && d1.fit && d1.undo === "none" && /dubtalk\.mp4 · 6\.0 s/.test(d1.head), d1);
    // song separation is not installed here: picking "music" would ask for it - pick "duck" so no box opens
    await p.evaluate(() => { const s = document.getElementById("tdbBed"); s.value = "duck"; s.dispatchEvent(new Event("change")); window.H3NeedInstall.ensure = () => Promise.resolve(true); });
    await p.evaluate(() => document.getElementById("tdbGo").click());
    await p.waitForFunction(() => /Dubbed into Spanish/.test(document.getElementById("tdbMsg").textContent), null, { timeout: 15000 }).catch(() => {});
    const r1 = await p.evaluate(() => ({ msg: document.getElementById("tdbMsg").textContent, c: tl.video[0], tr: tl.audio.map((L) => ({ n: L.name, role: L.role, c: L.clips.map((x) => [x.name, x.start, x.out]) })),
      lines: document.querySelectorAll("#tdbLines textarea").length, t1: (document.querySelector('#tdbLines textarea[data-tr="1"]') || {}).value, fast: document.getElementById("tdbLines").textContent, again: document.getElementById("tdbAgain").style.display, undo: document.getElementById("tdbUndo").style.display }));
    check("🌐 Dub sends the clip, its in / out, the language, the voice and what is behind it", sent[0] && sent[0].name === "dubtalk.mp4" && sent[0].in === 0 && sent[0].out === 6 && sent[0].to === "es" && sent[0].voice === "auto" && sent[0].bed === "duck" && sent[0].fit === true && !sent[0].lines, sent[0]);
    check("done: the dub on a new DUB es track at the clip's start (2 s), the clip's own sound off, said",
      /Dubbed into Spanish - dub_dubtalk_es\.wav on DUB es/.test(r1.msg) && r1.c.soundOut === true && r1.c.dub.name === "dub_dubtalk_es.wav" && r1.tr.length === 2 && r1.tr[1].n === "DUB es" && r1.tr[1].role === "voice" && JSON.stringify(r1.tr[1].c) === '[["dub_dubtalk_es.wav",2,6]]', r1);
    check("the lines come back to edit (a sped-up one marked ⚡), 🔁 Dub again and ↩ shown", r1.lines === 2 && r1.t1 === "¿Cómo estás hoy?" && /⚡1\.12x/.test(r1.fast) && r1.again === "" && r1.undo === "", r1);
    await p.evaluate(() => { const t = document.querySelector('#tdbLines textarea[data-tr="1"]'); t.value = "¿Qué tal?"; document.getElementById("tdbAgain").click(); });
    await p.waitForFunction(() => tl.audio[1] && tl.audio[1].clips[0] && tl.audio[1].clips[0].name === "dub_dubtalk_es_2.wav", null, { timeout: 15000 }).catch(() => {});
    const r2 = await p.evaluate(() => ({ tr: tl.audio.map((L) => [L.name, L.clips.map((x) => x.name)]), dub: tl.video[0].dub }));
    check("🔁 Dub again: the edited words sent as lines; the new dub replaces the old one on the same track", sent[1] && sent[1].lines && sent[1].lines[1].tr === "¿Qué tal?" && sent[1].lines[0].tr === "Hola."
      && JSON.stringify(r2.tr) === '[["A1",[]],["DUB es",["dub_dubtalk_es_2.wav"]]]' && r2.dub.name === "dub_dubtalk_es_2.wav", { sent: sent[1], r2 });
    await p.evaluate(() => document.getElementById("tdbUndo").click());
    const r3 = await p.evaluate(() => ({ c: tl.video[0], n: tl.audio.length, msg: document.getElementById("tdbMsg").textContent }));
    check("↩ Original sound: the clip's sound back, the dub and its track gone (the file stays in Sound)", !r3.c.soundOut && !r3.c.dub && r3.n === 1 && /own sound is back/.test(r3.msg)
      && fs.existsSync(path.join(ROOT, "projects", P, "sound", "dub_dubtalk_es.wav")), r3);
    const sp = await p.evaluate(() => { tl.video[0].fx = { speed: 0.5 }; TlDub.open(tl.video[0], "v1"); return new Promise((r) => setTimeout(() => { TlDub.run(null).then(() => r(document.getElementById("tdbMsg").textContent)); }, 600)); });
    check("a slowed clip: not dubbed, said (dub it at normal speed)", /cannot be dubbed - dub it at normal speed/.test(sp) && sent.length === 2, sp);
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
