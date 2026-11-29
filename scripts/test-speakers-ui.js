// bitGen Studio — scripts/test-speakers-ui.js (3.33.0): 🗣 captions per speaker in the running app. 💬 Captions ▸ 🗣 per
// speaker asks for speaker detection only when it is not here (the Download / Cancel box - answered here), ✨ From speech
// sends {speakers, n} (the build itself is answered by a stand-in - no speech model here), the speakers come back with a
// colour each, renamed / recoloured in the dialog, who says a caption changed per row; the canvas draws each speaker in
// their colour (with the name in front), and the COMPILED movie burns the same colour. Against the running app (H3_URL).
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
const P = "zz_spk_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "spkui_"));

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x303030:s=640x360:r=25:d=4", "-f", "lavfi", "-i", "sine=f=300:d=4", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", path.join(T, "spktalk.mp4")]);
    await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
    const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, "spktalk.mp4"))]), "spktalk.mp4");
    await fetch(URL_ + "api/passets", { method: "POST", body: fd });
    const st0 = await api("/api/captions/speakers/status");
    check("GET /api/captions/speakers/status: not installed here, it downloads the first time", st0.installed === false && /downloads the first time/.test(st0.note), st0);
    const sent = [];
    await p.route("**/api/captions/build", async (route) => {
      sent.push(JSON.parse(route.request().postData() || "{}"));
      await route.fulfill({ json: { ok: true, sources: [{ name: "spktalk.mp4", words: 6, speakers: 2, first: 0 }], skipped: [],
        speakers: [{ name: "Speaker 1", color: "#ffffff" }, { name: "Speaker 2", color: "#ffe066" }],
        cues: [{ start: 0.2, end: 1.8, text: "Hello Sam", spk: 0 }, { start: 2, end: 3.8, text: "Hi Ann", spk: 1 }] } });
    });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCaptions && window.H3CapAnim && window.TlCanvas && document.getElementById("tlExport"), null, { timeout: 30000 });
    await p.waitForTimeout(2000);
    await p.evaluate(() => {
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      tl.video = [{ name: "spktalk.mp4", src: "video", in: 0, out: 4, dur: 4, start: 0, opacity: 1 }];
      tl.vlayers = []; tl.images = []; tl.audio = [];
      tl.captions = { cues: [], burn: true, srt: false, visible: true, style: {} };
      tlSave(); renderTimeline();
      window.__ens = []; window.H3NeedInstall.ensure = (w) => { window.__ens.push(w); return Promise.resolve(true); };
      TlCaptions.open();
    });
    await p.waitForFunction(() => document.getElementById("tcapSpk"), null, { timeout: 10000 });
    await p.evaluate(() => { document.getElementById("tcapSpk").checked = true; document.getElementById("tcapSpkN").value = "2"; document.getElementById("tcapBuild").click(); });
    await p.waitForFunction(() => document.querySelector("[data-skn]"), null, { timeout: 10000 }).catch(() => {});
    const r1 = await p.evaluate(() => ({ ens: window.__ens.slice(), st: tl.captions.style.speakers, cues: tl.captions.cues, rows: document.querySelectorAll("#tcapList select[data-spk]").length,
      names: [...document.querySelectorAll("[data-skn]")].map((e) => e.value), counts: [...document.querySelectorAll("[data-skcount]")].map((e) => e.textContent) }));
    check("🗣 per speaker: speaker detection asked for (not here); the build sends speakers + how many", JSON.stringify(r1.ens) === '["speakers"]' && sent[0] && sent[0].speakers === true && sent[0].n === 2, { ens: r1.ens, sent: sent[0] });
    check("the speakers come back (a colour each), the editor lists them with their caption counts, each caption row says who",
      r1.st && r1.st.on && r1.st.list.length === 2 && JSON.stringify(r1.names) === '["Speaker 1","Speaker 2"]' && /1 caption/.test(r1.counts[1]) && r1.rows === 2 && r1.cues[1].spk === 1, r1);
    await p.evaluate(() => {
      const n = document.querySelector('[data-skn="1"]'); n.value = "Sam"; n.dispatchEvent(new Event("change"));
      const c = document.querySelector('[data-skc="1"]'); c.value = "#ff0000"; c.dispatchEvent(new Event("input"));
      const nm = document.getElementById("tcapSpkNames"); nm.checked = true; nm.dispatchEvent(new Event("change"));
    });
    const r2 = await p.evaluate(() => ({ st: tl.captions.style.speakers, opt: [...document.querySelectorAll('#tcapList select[data-spk="1"] option')].map((o) => o.textContent) }));
    check("renamed Sam, red, names on - kept in the style; the rows' choices say Sam", r2.st.list[1].name === "Sam" && r2.st.list[1].color === "#ff0000" && r2.st.names === true && r2.opt.includes("Sam"), r2);
    const draw = (t) => p.evaluate((t) => {
      Object.assign(tl.captions.style, { anim: "none", outline: 0, box: false, size: 10, font: "Arial", position: "middle" });
      const cv = document.createElement("canvas"); cv.width = 640; cv.height = 360; const g = cv.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 640, 360);
      TlCaptions.paint(g, t, { W: 640, H: 360 });
      const d = g.getImageData(0, 0, 640, 360).data; let red = 0, white = 0, minX = 640;
      for (let i = 0; i < d.length; i += 4) { if (d[i] > 200 && d[i + 1] < 60 && d[i + 2] < 60) { red++; minX = Math.min(minX, (i / 4) % 640); } if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) white++; }
      return { red, white, minX };
    }, t);
    const a = await draw(1), s2 = await draw(3);
    await p.evaluate(() => { tl.captions.style.speakers.names = false; });
    const s3 = await draw(3);
    check("the canvas: Ann's line white (no red), Sam's line red - wider with \"Sam:\" in front than without", a.red === 0 && a.white > 200 && s2.red > 200 && s2.white === 0 && s3.red > 100 && s3.red < s2.red && s2.minX < s3.minX, { a, s2, s3 });
    await p.evaluate(() => { tl.captions.style.speakers.names = true; const s = document.querySelector('#tcapList select[data-spk="0"]'); s.value = "1"; s.dispatchEvent(new Event("change")); });
    const a2 = await draw(1);
    check("who says a caption changed in its row: the first line is Sam's now (red)", a2.red > 200, a2);
    await p.evaluate(() => { const s = document.querySelector('#tcapList select[data-spk="0"]'); s.value = "0"; s.dispatchEvent(new Event("change")); tlSave(); });

    /* ---- the compile burns the same colours */
    const answered = p.waitForResponse((r) => /\/api\/export$/.test(r.url()) && r.status() === 200, { timeout: 30000 }).catch(() => null);
    await p.evaluate(() => { Object.assign(tl.captions.style, { size: 10, position: "middle", outline: 0, box: false }); tlSave(); document.getElementById("tlExport").click(); });
    const ar = await answered, job = ar ? await ar.json().catch(() => null) : null;
    let g = {};
    for (let i = 0; i < 240 && job && job.id; i++) { g = await api("/api/jobs/" + job.id); if (g.status === "done" || g.status === "failed") break; await new Promise((r) => setTimeout(r, 1000)); }
    const file = g.output ? path.join(ROOT, "projects", P, g.output) : "";
    check("⚙ Compile: done", g.status === "done" && fs.existsSync(file), { st: g.status, out: g.output });
    if (g.status === "done") {
      const px = (t) => { const buf = execFileSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", file, "-frames:v", "1", "-vf", "scale=640:360", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]); let red = 0, white = 0; for (let i = 0; i < buf.length; i += 3) { if (buf[i] > 180 && buf[i + 1] < 90 && buf[i + 2] < 90) red++; if (buf[i] > 210 && buf[i + 1] > 210 && buf[i + 2] > 210) white++; } return { red, white }; };
      const m1 = px(1), m3 = px(3);
      check("the movie: Ann's caption burned white, Sam's (with \"Sam:\") burned red - as the canvas showed", m1.white > 150 && m1.red < 30 && m3.red > 150 && m3.white < 60, { m1, m3 });
    }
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
