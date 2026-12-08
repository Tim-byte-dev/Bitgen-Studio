#!/usr/bin/env node
/* bitGen Studio 3.267.0 in a REAL browser: ＋ New ▸ 🎹 Synth -> Wi-Fi MIDI (USB host) - "for" switches to the native port as a USB host
 * (⚙ says Serial / upload go through the UART port), its libraries named, its two files as tabs; ⬆ Upload with the board on its UART
 * port goes ahead with the host settings (the old port check would have refused it). Faked server side (page.route). */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const PR = require("../lib/boardProfiles.js"), ID = "freenove-s3-lite", U = PR.fqbnFor(ID, "uart"), H = PR.fqbnFor(ID, "host");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const T = PR.template("fns3-synthmidi"), tl = [{ id: "blank", name: "Blank" }].concat(PR.forPage()[0].templates.map((t) => Object.assign({ board: "Freenove S3 Lite" }, t)));
  let files = [{ name: "Old.ino", text: "void setup(){}\nvoid loop(){}\n" }], made = null, uploads = [], job = null, names = ["Old"];
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "C:/x/arduino-cli.exe", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [], dir: "E:/tools/sketches", job } }));
  await p.route("**/api/arduino/sketches", (r) => { if (r.request().method() === "POST") { made = JSON.parse(r.request().postData()); names.push(made.name); files = [{ name: made.name + ".ino", text: T.text }, { name: "secrets.h", text: T.extra[0].text }]; return r.fulfill({ json: { name: made.name, files } }); }
    r.fulfill({ json: { dir: "E:/tools/sketches", sketches: names.map((n) => ({ name: n, changed: 1 })), templates: tl } }); });
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => { if (r.request().method() === "POST") return r.fulfill({ json: { saved: [] } }); r.fulfill({ json: { name: names[names.length - 1], files } }); });
  await p.route("**/api/arduino/upload", (r) => { const q = JSON.parse(r.request().postData()); uploads.push(q); job = { id: 1, kind: "⬆", state: "done", lines: ["[upload] ✓"], result: { ok: true, uploaded: true, stage: "done", port: q.port, uploadSecs: 6.1, problems: [], size: { flash: 900000, flashMax: 3145728, ram: 40000, ramMax: 327680 } } }; r.fulfill({ json: job }); });
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: job || {} }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino, null, { timeout: 60000 });
    await ev((u) => { for (const k of ["h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target", "h3.codedock.mon"]) localStorage.removeItem(k); localStorage.setItem("h3.codedock.board", JSON.stringify({ port: "COM7", name: "Freenove S3 Lite · UART", fqbn: u, profile: "freenove-s3-lite", portKind: "uart" })); }, U);
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.style.height = "700px"; d.scrollIntoView(); });
    await ev(() => document.getElementById("cdSketchBtn").click()); await p.waitForTimeout(1500);
    const o0 = await ev(() => [...document.getElementById("cdaTarget").options].map((o) => o.textContent));
    check("'for' offers the third use: the native USB as a USB host", o0.some((t) => /native USB as USB host/.test(t)), o0);
    await ev(() => { window.__asks = []; window.askText = (t, q, d, ch) => { window.__asks.push(ch); return Promise.resolve(window.__asks.length === 1 ? "SynthMidi" : "🎹 Synth -> Wi-Fi MIDI (USB host)"); }; });
    await ev(() => document.getElementById("cdaNew").click()); await p.waitForTimeout(1500);
    const n1 = await ev(() => ({ target: document.getElementById("cdaTarget").value, info: document.getElementById("cdaInfo").textContent, tip: (document.querySelector("#cdaInfo span") || {}).title, out: document.getElementById("cdaOut").textContent, tabs: [...document.querySelectorAll("#cdaTabs button")].map((x) => x.textContent), ch: window.__asks[1] }));
    check("＋ New ▸ 🎹 Synth: the template asked for; 'for' switches to the host use (its FQBN on hover); ⚙ says Serial and uploads go through the CH343 / UART port; its libraries named; .ino + secrets.h as tabs (3.268.0: beside Old, still open)",
      made && made.template === "fns3-synthmidi" && n1.target === "prof:" + "freenove-s3-lite" + ":host" && n1.tip === H && /upload and 🖥 on the UART port/.test(n1.info) && /it needs AppleMIDI \+ MIDI Library/.test(n1.out) && n1.tabs.join() === "Old.ino,SynthMidi.ino,secrets.h" && n1.ch.includes("🎹 Synth -> Wi-Fi MIDI (USB host)"), n1);
    await ev(() => document.getElementById("cdaUpload").click()); await p.waitForTimeout(2200);
    const u1 = await ev(() => document.getElementById("cdaOut").textContent);
    check("⬆ Upload with the board on its UART port: goes ahead - the host settings, COM7, the profile", uploads[0] && uploads[0].fqbn === H && uploads[0].port === "COM7" && uploads[0].profile === "freenove-s3-lite" && /uploaded to COM7/.test(u1), { uploads, u1 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await ev(() => { for (const k of ["h3.codedock.board", "h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target"]) localStorage.removeItem(k); }).catch(() => {}); await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
