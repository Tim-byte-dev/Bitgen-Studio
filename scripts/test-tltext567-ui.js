#!/usr/bin/env node
/* bitGen Studio 3.567.0 in a REAL browser: what cutting a 74-second film in the timeline showed (Tim, 28 Dec: "use timeline in bitgen studio. create
 * and keyframe text, use transitions, add the videos to layers") - clicks and keys. Its own project (e2e_tlt567). */
"use strict";
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const M = require("./fixtures/tlMedia"), C = M.clip, f = (x) => x / 24;
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", ROOT = path.join(__dirname, ".."), P = "e2e_tlt567", PD = path.join(ROOT, "projects", P);
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, b) => (await fetch(URL_ + u.replace(/^\//, ""), b === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) })).json();
(async () => {
  const before = ((await api("/api/projects").catch(() => ({}))) || {}).current || "";
  await api("/api/projects/load", { name: P });
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "tlt567ui-")); M.make(T);
  for (const d of ["video", "output", "sound", "images"]) fs.mkdirSync(path.join(PD, d), { recursive: true });
  for (const x of ["red", "green", "blue30"]) fs.copyFileSync(path.join(T, `tla_${x}.mp4`), path.join(PD, "video", `tla_${x}.mp4`));
  fs.copyFileSync(path.join(T, "tla_green.mp4"), path.join(PD, "output", "tla_gallery.mp4")); fs.copyFileSync(path.join(T, "tla_clicks.wav"), path.join(PD, "sound", "tla_clicks.wav"));
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] }), p = await b.newPage({ viewport: { width: 2100, height: 1300 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => { errs.push("a browser dialog: " + d.message()); d.accept().catch(() => {}); });
  await p.addInitScript(() => { window.__H3_PENDING_AUTO = true; });
  const ev = (g, a) => p.evaluate(g, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlClipKeys && window.TlExportBody && window.H3TlDrag && typeof dsReady !== "undefined" && dsReady && document.getElementById("tlEdit_slip"), null, { timeout: 60000 }); await p.waitForTimeout(2500);
    await ev(() => { document.querySelectorAll(".pf-float,.secfloat").forEach((x) => { x.style.visibility = "hidden"; }); if (typeof setVar === "function") setVar("th", 700); const d = document.getElementById("timelinedock"); if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock"); setVar("th", 860); if (window.TlFloat && TlFloat.dock) TlFloat.dock("L"); if (document.getElementById("tlStage").classList.contains("off")) document.getElementById("tlStageTog").click(); });
    const zoom = (v) => ev((x) => { const z = document.getElementById("tlZoom"); z.value = x; z.dispatchEvent(new Event("input")); }, v);
    const set = (x) => ev((y) => { tl = Object.assign(EMPTY_TL(), y); tl.vlayers = tl.vlayers.map((l, i) => asLayer(l, "V" + (i + 2))); tl.audio = tl.audio.map((l, i) => asLayer(l, "A" + (i + 1))); tl.images = tl.images.map((l, i) => asLayer(l, "I" + (i + 1))); playhead = null; tlSelClip = null; tlSave(); renderTimeline(); document.getElementById("tlscroll").scrollLeft = 0; }, x);
    const get = () => ev(() => JSON.parse(JSON.stringify(tl)));
    const el = (lk, i) => ev(([k, n]) => { const c = document.querySelector(`#tlinner .tltrack[data-lk="${k}"]`).querySelectorAll(".clip")[n || 0]; c.scrollIntoView({ block: "nearest" }); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width, s: PXS }; }, [lk, i]);
    const drag = async (x, y, dx, dy, o) => { await p.mouse.move(x, y); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(x + dx * k / 6, y + (dy || 0) * k / 6); if (o && o.esc) await p.keyboard.press("Escape"); if (o && o.hold) await p.waitForTimeout(o.hold); await p.mouse.up(); await p.waitForTimeout(200); };
    const S = (c) => [c.start, c.in, c.out].map((x) => Math.round(x * 24 * 100) / 100).join("/"), on = (o, s, i, u) => S(o) === [s, i, u].map((x) => Math.round(x * 2400) / 100).join("/");
    await zoom(62);
    const canvas = async () => { const r = await p.locator("#tlCanvas").boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const texts = () => ev(() => tl.images.reduce((a, L) => a.concat(L.clips.filter((c) => c.text).map((c) => Object.assign({ font: c.text.font, words: c.text.content, name: c.name }, { scale: c.tf && c.tf.scale }))), []));
    // a click on a clip shows its Properties
    await set({ video: [C("red", 0, 0, 3)], vlayers: [{ clips: [C("green", 0, 0, 3)] }], frame: { w: 320, h: 180 } }); await ev(() => { playhead = 1; if (typeof movePlayhead === "function") movePlayhead(1); TlCanvas.mark(); }); await p.waitForTimeout(900);
    let r = await el("vl:0"); await p.mouse.click(r.x + r.w / 2, r.y); await p.waitForTimeout(400);
    check("a clip clicked on the timeline: its Properties show (X, Scale ...)", await p.locator("#tlpS").isVisible().catch(() => false));
    // the Text tool on a film that fills an upper layer; on a small one it picks that one
    await p.click("#tlTool_text"); let c = await canvas(); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(700); let t = await texts();
    check("the Text tool on a film that fills the picture on V2: a new text over it", t.length === 1 && (await p.locator("#tlpText").isVisible().catch(() => false)), t);
    // a font of this computer (not one of the nine common ones) stays through the next edits
    const font = await ev(async () => { await H3Fonts.load(); const g = document.querySelector("#tlpFont optgroup.h3f-more option"); return g ? g.value : ""; });
    if (font) {
      await p.selectOption("#tlpFont", font); await p.waitForTimeout(300);
      r = await el("v1"); await p.mouse.click(r.x + r.w / 2, r.y); await p.waitForTimeout(400); r = await el("i:0"); await p.mouse.click(r.x + r.w / 2, r.y); await p.waitForTimeout(400);
      await p.click("#tlpText"); await p.keyboard.press("Control+A"); await p.keyboard.type("SECOND"); await p.waitForTimeout(900); t = await texts();
      check("picked again and typed in: the text keeps its font (it was Arial)", t[0].font === font && t[0].words === "SECOND", [font, t[0]]);
    } else console.log("SKIP: no other font on this computer");
    const src1 = await ev(() => document.querySelector('#tlinner [data-lk="i:0"] .clip img').src); await p.click("#tlpText"); await p.keyboard.press("End"); await p.keyboard.type(" ONE"); await p.waitForTimeout(1200);
    check("its clip shows the words it has now (a fresh picture)", (await ev(() => document.querySelector('#tlinner [data-lk="i:0"] .clip img').src)) !== src1, src1);
    // a keyframed text is saved twice (its white twin is tinted by the movie): the newest twin must be the last one, however slow an older one is
    { let last = null, n = 0; await p.route(/tlcanvas\/text\?variant=w/, async (q) => { last = q.request().postDataBuffer(); if (n++ === 0) await new Promise((k) => setTimeout(k, 1800)); await q.continue(); });
      await p.click("#tlpKAdd"); await p.waitForTimeout(200); await p.click("#tlpText"); await p.keyboard.press("Control+A"); await p.keyboard.type("OLD"); await p.waitForTimeout(600); await p.keyboard.press("Control+A"); await p.keyboard.type("NEW WORDS"); await p.waitForTimeout(4500);
      const nm = (await texts())[0].name.replace(".png", "_w.png"), disk = fs.readFileSync(path.join(PD, "images", nm)); check("words changed while an older picture was still on its way: the movie gets the new ones", n >= 2 && last && disk.equals(last), [n, disk.length, last && last.length]); await p.unroute(/tlcanvas\/text\?variant=w/); }
    await p.click("#tlpS"); await p.keyboard.press("Control+A"); await p.keyboard.press("Delete"); await p.waitForTimeout(200); t = await texts(); check("the Scale box emptied: the text keeps its size", t[0].scale === 1, t[0]);
    await set({ video: [C("red", 0, 0, 3)], vlayers: [{ clips: [Object.assign(C("green", 0, 0, 3), { tf: { x: 0, y: 0, scale: 0.4, rot: 0 } })] }], frame: { w: 320, h: 180 } }); await ev(() => { playhead = 1; TlCanvas.mark(); }); await p.waitForTimeout(900);
    await p.click("#tlTool_text"); c = await canvas(); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(500); check("on a small film it picks that one, as before", (await texts()).length === 0 && (await ev(() => document.getElementById("tlTool_move").classList.contains("on"))));
    // the marks of a clip scrolled under the layer names
    await set({ video: [C("red", 0, 0, 3)], images: [] }); await ev(() => { playhead = 1; renderTimeline(); }); await p.waitForTimeout(300); const z = await ev(() => { const q = (s) => +getComputedStyle(document.querySelector(s)).zIndex || 0; return [q("#tlinner .tltrack .tlab"), q("#tlinner .clip .cx"), q("#tlinner .tlruler"), q("#playhead")]; }); check("the layer's name stands over a scrolled clip's \u2715, the ruler over both, the marker on top", z[0] > z[1] && z[2] > z[0] && z[3] > z[2], z);
    // + Video clip knows the Assets videos
    await p.getByText("＋ Video clip", { exact: true }).first().click(); await p.waitForTimeout(1200); check("＋ Video clip lists the Assets videos", await ev(() => [...document.querySelectorAll("*")].some((e) => e.offsetParent && !e.children.length && /tla_red/.test(e.textContent) && !e.closest("#tlinner")))); await p.keyboard.press("Escape");
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); await p.screenshot({ path: "/tmp/tlt567.png" }).catch(() => {}); }
  await b.close(); if (before && before !== P) await api("/api/projects/load", { name: before }).catch(() => {});
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
