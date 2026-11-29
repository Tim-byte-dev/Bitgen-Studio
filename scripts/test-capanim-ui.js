// bitGen Studio — scripts/test-capanim-ui.js (3.21.0): the 💬 Captions dialog's Preset / Animation controls, and the
// canvas drawing each animation (TlCaptions.paint - the same painter the canvas preview calls) word by word.
// Run against the running app (H3_URL, default :8311). No Playwright = SKIP (exit 0).
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); }
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCaptions && window.H3CapAnim && document.getElementById("tlCapBtn"), null, { timeout: 30000 });
    await p.evaluate(() => {
      delete tl.captions;
      tl.captions = { cues: [{ start: 1, end: 3, text: "Hello big world",
        words: [{ s: 1.2, e: 1.6, w: "Hello" }, { s: 1.7, e: 2.1, w: "big" }, { s: 2.2, e: 2.8, w: "world" }] }], burn: true, srt: false, visible: true, style: {} };
    });
    await p.evaluate(() => TlCaptions.open());
    await p.waitForFunction(() => document.getElementById("tcapPreset") && document.getElementById("tcapAnim"), null, { timeout: 10000 });
    const opts = await p.evaluate(() => ({ presets: document.querySelectorAll("#tcapPreset option").length - 1, anims: document.querySelectorAll("#tcapAnim option").length }));
    check("the dialog offers the presets and the animations", opts.presets >= 12 && opts.anims === 6, opts);
    await p.evaluate(() => { const s = document.getElementById("tcapPreset"); s.value = "comic"; s.dispatchEvent(new Event("change")); });
    const st = await p.evaluate(() => ({ st: tl.captions.style, anim: document.getElementById("tcapAnim").value, font: document.getElementById("tcapFont").value }));
    check("Preset → Comic sets the look (and the controls show it)", st.st.anim === "pop" && st.st.font === "Impact" && st.st.uppercase === true && st.st.color === "#ffde00" && st.anim === "pop" && st.font === "Impact", st);
    await p.evaluate(() => { const s = document.getElementById("tcapAnim"); s.value = "karaoke"; s.dispatchEvent(new Event("change"));
      const h = document.getElementById("tcapHi"); h.value = "#00ff00"; h.dispatchEvent(new Event("input")); });
    const st2 = await p.evaluate(() => tl.captions.style);
    check("the Animation and its colour are stored with the style", st2.anim === "karaoke" && st2.hi_color === "#00ff00" && st2.font === "Impact", st2);

    // each animation drawn at a few moments: count the green (hi) pixels and the bright (text) pixels
    const draw = (anim, t) => p.evaluate(([anim, t]) => {
      Object.assign(tl.captions.style, { anim, hi_color: "#00ff00", color: "#ffffff", outline: 0, box: false, uppercase: false, size: 12, font: "Arial", position: "middle" });
      const cv = document.createElement("canvas"); cv.width = 640; cv.height = 360;
      const g = cv.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 640, 360);
      TlCaptions.paint(g, t, { W: 640, H: 360 });
      const d = g.getImageData(0, 0, 640, 360).data; let green = 0, white = 0, minX = 640, maxX = 0;
      for (let i = 0; i < d.length; i += 4) {
        const x = (i / 4) % 640;
        if (d[i + 1] > 200 && d[i] < 80 && d[i + 2] < 80) green++;
        if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) { white++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
      }
      return { green, white, w: white ? maxX - minX : 0, png: anim === "pop" && t === 1.8 ? cv.toDataURL() : null };
    }, [anim, t]);
    const none = await draw("none", 1.8);
    check("none: the whole line, no highlight", none.white > 300 && none.green === 0, none);
    const hlBefore = await draw("highlight", 1.1), hl = await draw("highlight", 1.8);
    check("highlight: nothing lit before the first word, then the word being said", hlBefore.green === 0 && hl.green > 50 && hl.white > 150, [hlBefore, hl]);
    const k1 = await draw("karaoke", 1.3), k2 = await draw("karaoke", 2.5);
    check("karaoke: the fill grows as the words are said", k1.green > 0 && k2.green > k1.green * 2, [k1.green, k2.green]);
    const pop = await draw("pop", 1.8);
    check("pop: the word being said is lit", pop.green > hl.green, [pop.green, hl.green]);
    const r0 = await draw("reveal", 1.1), r1 = await draw("reveal", 1.3), r3 = await draw("reveal", 2.5);
    check("reveal: nothing, then one word, then the whole line", r0.white === 0 && r1.white > 0 && r3.white > r1.white * 2, [r0.white, r1.white, r3.white]);
    const s1 = await draw("single", 1.3), s3 = await draw("single", 2.5);
    check("single: one word at a time, each centred", s1.white > 0 && s3.white > 0 && s1.w < none.w / 2 && s3.w < none.w / 2, [s1, s3, none.w]);
    if (pop.png) fs.writeFileSync("/tmp/capanim-pop.png", Buffer.from(pop.png.split(",")[1], "base64"));
    const typed = await p.evaluate(() => { tl.captions.cues[0].text = "Hello there big world"; return H3CapAnim.words(tl.captions.cues[0]).length; });
    check("typed over: still animates (the time shared out over the new words)", typed === 4);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
