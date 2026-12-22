#!/usr/bin/env node
/* bitGen Studio 3.502.0 - 🌐 a 360° picture on a 🌍 place, in a REAL browser (the details below). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const TAG = "T502 " + process.pid;
/* bitGen Studio 3.502.0 in a REAL browser (Tim, 22 Dec: "give user option for 360 pic"): 🌍 Environments ▸ a location ▸ its Kitchen ▸ 🌐 360°
 * picture… (the file input - the Open dialog is off in the test) - the view through its camera shows; ↔ 45 typed - saved, the view made
 * again; 🌐 Look around - the 360 viewer over it (WebGL) and ⤓ Use this view - the camera taken from it; ☐ scenes use this view; ✕ removes it.
 * Everything made is deleted. Screenshot /tmp/pano502.png */
function png(w, h) {
  const zlib = require("zlib"), raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = x * 2; raw[o + 1] = y * 4; raw[o + 2] = 160; }
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let r = 0xffffffff; for (const x of b) r = t[(r ^ x) & 0xff] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
  const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "pano502ui-")), pano = path.join(T, "kitchen360.png"); fs.writeFileSync(pano, png(128, 64));
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { if (window.top !== window || sessionStorage.getItem("t502")) return; sessionStorage.setItem("t502", "1"); localStorage.removeItem("h3.menudock.items"); } catch (e) { /* fine */ } });
  const ev = (f, a) => p.evaluate(f, a);
  const ask = async (v) => { await p.waitForFunction(() => document.getElementById("askdlg") && document.getElementById("askdlg").open, null, { timeout: 5000 }); await p.locator("#ask_input").fill(v); await p.locator("#ask_ok").click(); };
  const env = () => ev(async () => (await fetch("/api/env")).json());
  const kitPano = async () => { const j = await env(), l = j.locations.find((x) => x.name === TAG + " house"); return l ? (l.subs.find((s) => s.name === "Kitchen") || {}).pano : undefined; };
  const K = '#evdEdit .evdsub:has(.evdsubname[value="Kitchen"])';
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3MenuDock && document.querySelector('#mdCol [data-md="dock:envdock"]') && window.H3Env && window.VR360, null, { timeout: 30000 });
    await ev(() => { for (const f of document.querySelectorAll(".secfloat, .pf-float")) if (f.id !== "sf-menudock") f.style.display = "none"; if (window.FileDialog) window.FileDialog.enabled = false; window.FileDialog = null; });
    const shown = () => ev(() => { const d = document.getElementById("envdock"); return !!d && !d.classList.contains("dockgone"); });
    if (!(await shown())) await p.locator('#mdCol [data-md="dock:envdock"]').click();
    await p.waitForFunction(() => { const d = document.getElementById("envdock"); return d && !d.classList.contains("dockgone"); }, null, { timeout: 5000 });
    await ev(() => { const d = document.getElementById("envdock"); if (d.classList.contains("collapsed") && typeof toggleCollapse === "function") toggleCollapse("envdock"); });
    await p.locator("#evdNew").click(); await ask(TAG + " house");
    await p.waitForFunction((t) => document.getElementById("evdName") && document.getElementById("evdName").value === t, TAG + " house", { timeout: 8000 });
    await p.selectOption("#evdKind", "house").catch(() => {});
    await p.waitForSelector(K + " .evdpanoset", { timeout: 8000 });
    const none = await ev((k) => document.querySelector(k + " .evdpano").textContent, K);
    check("each part has a 🌐 360° picture… button (\"none - a scene here uses its pictures\")", /360° picture…/.test(none) && /none - a scene here uses its pictures/.test(none), none);
    await p.locator(K + " .evdpanoin").setInputFiles(pano);
    await p.waitForSelector(K + " .evdpanoview", { timeout: 10000 });
    await p.waitForFunction((k) => { const i = document.querySelector(k + " .evdpanoview"); return i && i.complete && i.naturalWidth > 0; }, K, { timeout: 15000 }).catch(() => {});
    const v1 = await ev((k) => { const i = document.querySelector(k + " .evdpanoview"); return { w: i.naturalWidth, h: i.naturalHeight, yaw: document.querySelector(k + " .evdpyaw").value, on: document.querySelector(k + " .evdpanoon").checked }; }, K);
    const p1 = await kitPano();
    check("a 360° picture in (the file): the view through its camera shows (320 x 180, made by ffmpeg); ↔ 0, scenes use it", v1.w === 320 && v1.h === 180 && v1.yaw === "0" && v1.on && p1 && p1.file === "360.png", { v1, p1 });
    await p.locator(K + " .evdpyaw").fill("45"); await p.locator(K + " .evdpyaw").press("Tab");
    await p.waitForFunction(async () => true, null, { timeout: 100 }); await p.waitForTimeout(1500);
    const p2 = await kitPano();
    check("↔ 45 typed: the camera saved (45° right) and the view made again", p2 && p2.yaw === 45 && (await ev((k) => /45/.test(document.querySelector(k + " .evdpanoview").getAttribute("src")), K)), p2);
    await p.locator(K + " .evdplook").click(); await p.waitForTimeout(1200);
    const lk = await ev((k) => ({ canvas: !!document.querySelector(k + " .evdpanobox canvas.vr360canvas"), use: getComputedStyle(document.querySelector(k + " .evdpuse")).display !== "none" }), K);
    check("🌐 Look around: the 360 viewer over the box and ⤓ Use this view", lk.canvas && lk.use, lk);
    if (lk.canvas) {
      const c = await ev((k) => { const r = document.querySelector(k + " .evdpanobox canvas").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, K);
      await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(c.x - 80, c.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
      await p.locator(K + " .evdpuse").click(); await p.waitForTimeout(1500);
      const p3 = await kitPano();
      check("dragged, then ⤓ Use this view: the camera taken from the viewer (it turned from 45°)", p3 && p3.yaw !== 45 && p3.yaw >= -180 && p3.yaw <= 180, p3);
    }
    await p.screenshot({ path: "/tmp/pano502.png" });
    await p.locator(K + " .evdpanoon").uncheck(); await p.waitForTimeout(1200);
    check("☐ scenes here use this view: saved (off)", (await kitPano()).use === false);
    await p.locator(K + " .evdpanorm").click();
    await p.waitForFunction(() => document.getElementById("notedlg") && document.getElementById("notedlg").open, null, { timeout: 5000 });
    await p.locator("#note_ok").click(); await p.waitForTimeout(1500);
    check("✕ (asked in the app's own box): the 360° picture gone, the 🌐 360° picture… button back", !(await kitPano()) && (await ev((k) => !!document.querySelector(k + " .evdpanoset") && !document.querySelector(k + " .evdpanoview"), K)));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally {
    try { await ev(async (o) => { const post = (x) => fetch("/api/env/do", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(x) });
      const j = await (await fetch("/api/env")).json(); for (const l of j.locations || []) if (l.name.startsWith(o)) await post({ do: "remove-location", id: l.id }); }, TAG); } catch (e) { /* gone */ }
    await b.close(); fs.rmSync(T, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
