// bitGen Studio — scripts/test-autocolour-ui.js (3.23.0): the 🎨 Colour panel's ✨ Auto colour - this clip and every
// clip - against a clip with a yellow cast (made with ffmpeg). Run against the running app (H3_URL, default :8311).
// No Playwright = SKIP (exit 0).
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
const P = "zz_autocol_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); }
};
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} :
  { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "autocolui_"));
for (const [n, mix] of [["autocast.webm", "rr=1.0:gg=0.9:bb=0.65"], ["autocast2.webm", "rr=0.7:gg=0.9:bb=1.0"]])
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=15:duration=3", "-vf", "eq=contrast=0.6,colorchannelmixer=" + mix,
    "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30", "-deadline", "realtime", "-pix_fmt", "yuv420p", path.join(T, n)]);

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1200 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    await api("/api/projects/new", { name: P });
    await api("/api/projects/load", { name: P });
    for (const f of ["autocast.webm", "autocast2.webm"]) {
      const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, f))]), f);
      await fetch(URL_ + "api/passets", { method: "POST", body: fd });
    }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlColour && window.H3ClipFx, null, { timeout: 30000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => {
      tl.video = [{ name: "autocast.webm", src: "video", in: 0, out: 3, dur: 3, start: 0, opacity: 1, fx: { grade: { curves: { m: [[0, 0.03], [1, 0.97]] } } } },
                  { name: "autocast2.webm", src: "video", in: 0.5, out: 2.5, dur: 3, start: 3, opacity: 1 }];
      tl.vlayers = []; tl.images = []; delete tl.captions;
      tlSave(); renderTimeline();
      window.__c = tl.video[0];
      TlCanvas.select(__c, TlCanvas.layerOf(__c));
      TlColour.open();
    });
    await p.waitForFunction(() => document.getElementById("tcpAutoGo"), null, { timeout: 10000 });
    await p.evaluate(() => document.getElementById("tcpAutoGo").click());
    await p.waitForFunction(() => / now/.test(document.getElementById("tcpAutoMsg").textContent) || /⚠/.test(document.getElementById("tcpAutoMsg").textContent), null, { timeout: 30000 });
    const one = await p.evaluate(() => ({ msg: document.getElementById("tcpAutoMsg").textContent, cu: tl.video[0].fx && tl.video[0].fx.grade.curves, other: tl.video[1].fx,
      sw: [...document.querySelectorAll("#tcpAutoMsg .tcp-sw")].map((e) => e.style.background) }));
    check("✨ This clip: R / G / B curves set, the master curve kept, the other clip untouched", one.cu && one.cu.r && one.cu.g && one.cu.b && one.cu.m && one.cu.m[0][1] === 0.03 && !one.other, one);
    const rgb = (s) => (s.match(/\d+/g) || []).map(Number);
    const was = rgb(one.sw[0]), now = rgb(one.sw[1]);
    check("the yellow cast taken out (was → now swatches: blue up against red)", now[2] - now[0] > was[2] - was[0] + 10, { was, now, msg: one.msg });
    await p.evaluate(() => { const s = document.getElementById("tcpAutoWhat"); s.value = "both"; document.getElementById("tcpAutoAll").click(); });
    await p.click("#note_ok");                                          // 3.410.0: the app's own "are you sure?" (H3Ask)
    await p.waitForFunction(() => /clip\(s\) balanced/.test(document.getElementById("tcpAutoMsg").textContent), null, { timeout: 60000 });
    const all = await p.evaluate(() => ({ msg: document.getElementById("tcpAutoMsg").textContent, a: tl.video[0].fx.grade.curves, b: tl.video[1].fx && tl.video[1].fx.grade.curves }));
    check("✨ Every clip: both clips balanced (the second one's blue cast too), the first keeps its master curve", /2 clip\(s\) balanced/.test(all.msg) && all.b && all.b.r && all.b.b
      && all.a.r && all.a.m, all);
    const saved = await api("/api/projects/load", { name: P });
    check("no page errors", !errs.length, errs);
    void saved;
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  try { fs.rmSync(path.join(__dirname, "..", "projects", P), { recursive: true, force: true }); } catch { /* left */ }
  fs.rmSync(T, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
