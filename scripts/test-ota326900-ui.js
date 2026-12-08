#!/usr/bin/env node
/* bitGen Studio 3.269.0 in a REAL browser: 📡 UPLOAD OVER WI-FI in the 💻 Code docker's 📝 panel - the server's Arduino side faked with
 * page.route: 📡 opens the line with the sketch's own address (bitgen-synth.local), 🔎 Find lists the boards on the network, 📡 Upload
 * over Wi-Fi sends {name, fqbn (the host use), host, password, profile} and says how it went; a failure says why; no address = asked
 * for; the address remembered. Screenshot /tmp/ota3269.png */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
const PR = require("../lib/boardProfiles");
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const T = PR.template("fns3-synthmidi"), H = PR.forPage()[0].ports.host.fqbn;
  const files = [{ name: "SynthX.ino", text: T.text }, { name: "secrets.h", text: '#define WIFI_SSID "Home"\n#define WIFI_PASS "hunter22"\n#define OTA_PASS "k9"\n' }];
  const sent = []; let job = null, mode = "ok", finds = 0;
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "C:/x/arduino-cli.exe", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [], dir: "E:/tools/sketches", job } }));
  await p.route("**/api/arduino/sketches", (r) => r.fulfill({ json: { dir: "E:/tools/sketches", sketches: [{ name: "SynthX", changed: 1 }], templates: [{ id: "blank", name: "Blank" }] } }));
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => { if (r.request().method() === "POST") return r.fulfill({ json: { saved: [], asks: {} } }); r.fulfill({ json: { name: "SynthX", dir: "E:/tools/sketches/SynthX", files } }); });
  await p.route("**/api/arduino/netports", (r) => { finds++; r.fulfill({ json: { ports: [{ address: "192.168.1.77", label: "bitgen-synth at 192.168.1.77", name: "esp32s3" }] } }); });
  await p.route("**/api/arduino/upload-ota", (r) => {
    const q = JSON.parse(r.request().postData()); sent.push(q);
    job = { id: 9, kind: "📡 Upload SynthX", state: "done", lines: ["[wifi] 100%"], result: mode === "ok" ? { ok: true, uploaded: true, via: "wifi", stage: "done", port: q.host, uploadSecs: 7.2, problems: [], size: { flash: 1000000, flashMax: 3145728 } }
      : { ok: false, uploaded: false, via: "wifi", stage: "upload", port: q.host, problems: [], hint: "the board was asked but did not connect back - let espota through this PC's firewall (Windows: allow it on private networks) and keep the PC and the board on the same Wi-Fi" } };
    r.fulfill({ json: job });
  });
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: job || {} }));
  const out = () => ev(() => document.getElementById("cdaOut").textContent);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino, null, { timeout: 60000 });
    await ev(() => { for (const k of ["h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.mon", "h3.codedock.tabs", "h3.codedock.otahost", "h3.codedock.board"]) localStorage.removeItem(k); localStorage.setItem("h3.codedock.target", "prof:freenove-s3-lite:host"); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.style.height = "700px"; d.scrollIntoView(); });
    await ev(() => document.getElementById("cdSketchBtn").click()); await p.waitForTimeout(1500);
    const s0 = await ev(() => ({ btn: !!document.getElementById("cdaOtaBtn"), shown: document.getElementById("cdaOta").style.display }));
    await ev(() => document.getElementById("cdaOtaBtn").click()); await p.waitForTimeout(200);
    const s1 = await ev(() => ({ shown: document.getElementById("cdaOta").style.display, host: document.getElementById("cdaOtaHost").value, on: document.getElementById("cdaOtaBtn").classList.contains("on") }));
    check("📡 beside ⬆ Upload (its line shut at first); a click opens it with the sketch's own address - bitgen-synth.local", s0.btn && s0.shown === "none" && s1.shown === "" && s1.on && s1.host === "bitgen-synth.local", { s0, s1 });
    await ev(() => document.getElementById("cdaOtaFind").click()); await p.waitForTimeout(500);
    const f1 = await ev(() => [...document.querySelectorAll("#cdaOtaList option")].map((o) => o.value));
    check("🔎 Find: the boards on the network in the address list (the sketch's own name first), said in words", finds === 1 && f1.join() === "bitgen-synth.local,192.168.1.77" && /1 on the network: bitgen-synth at 192\.168\.1\.77/.test(await out()), { f1, o: await out() });
    await ev(() => { document.getElementById("cdaOtaPass").value = "k9"; document.getElementById("cdaOtaGo").click(); }); await p.waitForTimeout(2300);
    const o1 = await out();
    check("📡 Upload over Wi-Fi: sends the sketch, the host use's FQBN, the address, the password, the profile; ✓ said (over Wi-Fi, the board restarts)",
      sent.length === 1 && sent[0].name === "SynthX" && sent[0].fqbn === H && sent[0].host === "bitgen-synth.local" && sent[0].password === "k9" && sent[0].profile === "freenove-s3-lite" && /✓ SynthX uploaded to bitgen-synth\.local over Wi-Fi in 7\.2 s/.test(o1) && /restarts with it/.test(o1), { sent, o1 });
    mode = "fw"; await ev(() => { document.getElementById("cdaOtaHost").value = "192.168.1.77"; document.getElementById("cdaOtaPass").value = ""; document.getElementById("cdaOtaGo").click(); }); await p.waitForTimeout(2300);
    const o2 = await out();
    check("…a failure says why (the firewall); an empty password = left for the sketch's OTA_PASS", sent.length === 2 && sent[1].host === "192.168.1.77" && sent[1].password === "" && /✗ the Wi-Fi upload to 192\.168\.1\.77 failed - the board was asked but did not connect back - let espota through this PC's firewall/.test(o2), { o2, s: sent[1] });
    await ev(() => { document.getElementById("cdaOtaHost").value = ""; document.getElementById("cdaOtaGo").click(); }); await p.waitForTimeout(300);
    check("no address: asked for, nothing sent", sent.length === 2 && /type the board's address/.test(await out()), await out());
    const kept = await ev(() => localStorage.getItem("h3.codedock.otahost"));
    check("the address used last is remembered", kept === "192.168.1.77", kept);
    await ev(() => document.getElementById("cdaOta").scrollIntoView());
    await p.screenshot({ path: "/tmp/ota3269.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await ev(() => { for (const k of ["h3.codedock.target", "h3.codedock.sketch", "h3.codedock.tabs", "h3.codedock.otahost"]) localStorage.removeItem(k); }).catch(() => {}); await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
