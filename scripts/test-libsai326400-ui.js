#!/usr/bin/env node
/* bitGen Studio 3.264.0 in a REAL browser: 📚 libraries + ✨ the AI in the 📝 sketch panel (cdlibs.js, cdsketchai.js, cdarduino.js) - the
 * Arduino side faked with page.route: ✓ Verify missing AppleMIDI.h -> 📚 opens with "AppleMIDI.h is not installed - it comes with:
 * AppleMIDI ⬇ Install" -> the install job with the busy pill; 🔍 search; ⧉ an example as a new sketch; ✨ Fix (off before an error, the
 * ✨ button hinted after one) -> the preview (why, the diff, ✓ Apply & Verify) -> saved + verified; ✨ Write sends what was asked, ✗
 * Discard. Screenshot /tmp/libsai3264.png */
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
  const PR = require("../lib/boardProfiles.js"), ID = "freenove-s3-lite", U = PR.fqbnFor(ID, "uart");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  let files = [{ name: "Synth.ino", text: "#include <AppleMIDI.h>\nvoid setup() {\n}\n\nvoid loop() {\n}\n" }], installed = [{ name: "Zeta", version: "1.0.0", location: "user", examples: [{ name: "Hello", path: "/x/Zeta/examples/Hello" }] }];
  const reqs = { compile: [], install: [], ai: [], saves: [], example: [] }; let job = null, sketches = ["Synth"];
  const done = (kind, result, lines) => (job = { id: Date.now(), kind, state: "done", lines: lines || ["[x] …"], result });
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "C:/bitgen/tools/arduino-cli/arduino-cli.exe", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [{ id: "esp32:esp32", name: "ESP32 (Espressif)", big: true }], dir: "E:/tools/sketches", job } }));
  await p.route("**/api/arduino/sketches", (r) => r.fulfill({ json: { dir: "E:/tools/sketches", sketches: sketches.map((name) => ({ name, changed: 1 })), templates: [{ id: "blank", name: "Blank" }] } }));
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => { if (r.request().method() === "POST") { const q = JSON.parse(r.request().postData()); reqs.saves.push(q); if (q.name === "Synth") files = q.files; return r.fulfill({ json: { name: q.name, saved: q.files.map((f) => f.name) } }); }
    const n = new URL(r.request().url()).searchParams.get("name"); r.fulfill({ json: n === "Hello" ? { name: "Hello", dir: "E:/tools/sketches/Hello", files: [{ name: "Hello.ino", text: "#include <Zeta.h>\nvoid setup(){}\nvoid loop(){}\n" }] } : { name: "Synth", dir: "E:/tools/sketches/Synth", files } }); });
  await p.route("**/api/arduino/compile", (r) => {
    const q = JSON.parse(r.request().postData()); reqs.compile.push(q); const src = files[0].text;
    const res = /AppleMIDI/.test(src) && !installed.some((l) => l.name === "AppleMIDI") ? { ok: false, problems: [{ file: "Synth.ino", own: true, line: 1, col: 10, kind: "error", msg: "AppleMIDI.h: No such file or directory" }], missingHeaders: ["AppleMIDI.h"], error: "exit status 1", secs: 2 }
      : /oops\(/.test(src) ? { ok: false, problems: [{ file: "Synth.ino", own: true, line: 3, col: 3, kind: "error", msg: "'oops' was not declared in this scope" }], missingHeaders: [], error: "exit status 1", secs: 2 }
      : { ok: true, problems: [], missingHeaders: [], size: { flash: 301234, flashMax: 3145728, ram: 20112, ramMax: 327680 }, secs: 8.2 };
    r.fulfill({ json: done("✓ Verify Synth", res, ["[verify] …", res.ok ? "[verify] ✓ compiled" : "[verify] ✗ 1 error(s)"]) });
  });
  await p.route(/\/api\/arduino\/libs(\?|$)/, (r) => r.fulfill({ json: { libraries: installed } }));
  await p.route(/\/api\/arduino\/libs\/provides/, (r) => r.fulfill({ json: { header: "AppleMIDI.h", libraries: [{ name: "AppleMIDI", version: "3.3.2", author: "lathoub", sentence: "AppleMIDI (rtpMIDI) over Wi-Fi", includes: ["AppleMIDI.h"] }] } }));
  await p.route(/\/api\/arduino\/libs\/search/, (r) => r.fulfill({ json: { q: "json", libraries: [{ name: "ArduinoJson", version: "7.2.0", author: "Benoit Blanchon <x@y>", sentence: "A simple and efficient JSON library", includes: ["ArduinoJson.h"] }, { name: "Zeta", version: "1.0.0", author: "z" }] } }));
  await p.route("**/api/arduino/libs/install", async (r) => { const q = JSON.parse(r.request().postData()); reqs.install.push(q); installed = installed.concat([{ name: q.name, version: "3.3.2", location: "user", examples: [] }]); job = { id: Date.now(), kind: "⬇ library " + q.name, state: "running", lines: ["[library] installing " + q.name + "…"] }; setTimeout(() => { job = Object.assign({}, job, { state: "done", lines: job.lines.concat(["[library] " + q.name + " ready"]), result: installed }); }, 1600); r.fulfill({ json: job }); });
  await p.route("**/api/arduino/libs/example", (r) => { const q = JSON.parse(r.request().postData()); reqs.example.push(q); sketches = sketches.concat(["Hello"]); r.fulfill({ json: { name: "Hello", files: [] } }); });
  await p.route("**/api/arduino/ai", (r) => {
    const q = JSON.parse(r.request().postData()); reqs.ai.push(q);
    const res = q.mode === "fix" ? { mode: "fix", name: "Synth", why: "oops() was never written - it blinks the blue LED now", libraries: [], files: [{ name: "Synth.ino", text: files[0].text.replace("  oops();\n", "  digitalWrite(2, !digitalRead(2));\n  delay(500);\n") }] }
      : { mode: "write", name: "Synth", why: "a Wi-Fi MIDI bridge", libraries: ["AppleMIDI", "MIDI Library"], files: [{ name: "Synth.ino", text: "#include <AppleMIDI.h>\n// new\nvoid setup(){}\nvoid loop(){}\n" }, { name: "secrets.h", text: "#define SSID \"x\"\n" }] };
    r.fulfill({ json: done("✨", res, ["[ai] answered"]) });
  });
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: job || {} }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3ArduinoLibs && window.H3SketchAi, null, { timeout: 60000 });
    await ev((u) => { for (const k of ["h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target", "h3.codedock.mon"]) localStorage.removeItem(k); localStorage.setItem("h3.codedock.board", JSON.stringify({ port: "COM7", name: "Freenove S3 Lite · UART", fqbn: u, profile: "freenove-s3-lite", portKind: "uart" })); }, U);
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3SketchAi, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.style.setProperty("--cdh", "800px"); d.style.height = "800px"; d.scrollIntoView(); });
    await p.waitForTimeout(400);
    await ev(() => document.getElementById("cdSketchBtn").click()); await p.waitForTimeout(1500);
    await ev(() => document.getElementById("cdaAiBtn").click()); await p.waitForTimeout(300);
    const f0 = await ev(() => ({ fix: document.getElementById("cdiFix").disabled, shown: document.getElementById("cdAi").style.display }));
    check("✨: the AI panel opens; ✨ Fix is off before any ✓ Verify", f0.shown === "" && f0.fix === true, f0);
    // ✓ Verify -> missing AppleMIDI.h -> 📚 offers it
    await ev(() => document.getElementById("cdaVerify").click()); await p.waitForTimeout(2600);
    const o1 = await ev(() => ({ libs: document.getElementById("cdLibs").style.display, ai: document.getElementById("cdAi").style.display, offer: document.getElementById("cdlOffer").textContent, btn: !!document.querySelector('#cdlOffer [data-act="install"][data-name="AppleMIDI"]') }));
    check("✓ Verify missing AppleMIDI.h: 📚 opens by itself (✨ closes) - 'AppleMIDI.h is not installed - it comes with: AppleMIDI' with ⬇ Install",
      o1.libs === "" && o1.ai === "none" && /AppleMIDI\.h is not installed - it comes with:/.test(o1.offer) && /AppleMIDI \(rtpMIDI\) over Wi-Fi/.test(o1.offer) && o1.btn, o1);
    await ev(() => document.querySelector('#cdlOffer [data-act="install"][data-name="AppleMIDI"]').click()); await p.waitForTimeout(500);
    const pill = await ev(() => (window.H3Busy && H3Busy.activity ? H3Busy.activity() : []).map((a) => a.words).join("|"));
    await p.waitForTimeout(2600);
    const i1 = await ev(() => ({ out: document.getElementById("cdaOut").textContent, inst: document.getElementById("cdlInstalled").textContent, offer: document.getElementById("cdlOffer").textContent, sum: document.getElementById("cdlSum").textContent, pill: (H3Busy.activity ? H3Busy.activity() : []).filter((a) => !a.state).map((a) => a.words).join("|") }));
    check("⬇ Install AppleMIDI: the install job, the busy pill while it runs ('Installing AppleMIDI'), then '📚 AppleMIDI installed', the installed list (2), the offer gone, the pill gone",
      reqs.install[0] && reqs.install[0].name === "AppleMIDI" && /Installing AppleMIDI/.test(pill) && /📚 AppleMIDI installed/.test(i1.out) && /AppleMIDI/.test(i1.inst) && i1.sum === "Installed (2)" && i1.offer === "" && !/Installing AppleMIDI/.test(i1.pill), { pill, i1 });
    await ev(() => { document.getElementById("cdlQ").value = "json"; document.getElementById("cdlGo").click(); }); await p.waitForTimeout(600);
    const s1 = await ev(() => ({ rows: [...document.querySelectorAll("#cdlResults .cdlrow")].map((x) => x.textContent.replace(/\s+/g, " ").trim()), note: document.getElementById("cdlNote").textContent }));
    check("🔍 search 'json': ArduinoJson with ⬇ Install, Zeta '✓ installed 1.0.0'; '2 found'", s1.rows.length === 2 && /ArduinoJson 7\.2\.0 · Benoit Blanchon/.test(s1.rows[0]) && /⬇ Install/.test(s1.rows[0]) && /✓ installed 1\.0\.0/.test(s1.rows[1]) && s1.note === "2 found", s1);
    await ev(() => document.querySelector('#cdlInstalled [data-act="example"][data-name="Zeta"]').click()); await p.waitForTimeout(1200);
    const e1 = await ev(() => ({ pick: document.getElementById("cdaPick").value, out: document.getElementById("cdaOut").textContent }));
    check("⧉ Zeta's Hello example: asked for, opened as the new sketch Hello", reqs.example[0] && reqs.example[0].lib === "Zeta" && reqs.example[0].example === "Hello" && e1.pick === "Hello" && /⧉ Zeta's Hello is the new sketch Hello/.test(e1.out), e1);
    await ev(() => H3Arduino.openSketch("Synth")); await p.waitForTimeout(600);
    // a real error -> ✨ Fix
    await ev(() => { const ta = document.getElementById("cdaText"); ta.value = "#include <AppleMIDI.h>\nvoid setup() {\n  oops();\n}\n\nvoid loop() {\n}\n"; ta.dispatchEvent(new Event("input")); });
    await ev(() => document.getElementById("cdaVerify").click()); await p.waitForTimeout(2600);
    const h1 = await ev(() => ({ hint: document.getElementById("cdaAiBtn").classList.contains("cdhint") }));
    await ev(() => document.getElementById("cdaAiBtn").click()); await p.waitForTimeout(300);
    const h2 = await ev(() => ({ fix: document.getElementById("cdiFix").disabled, libs: document.getElementById("cdLibs").style.display }));
    check("an error: the ✨ button is hinted; ✨ opens (📚 closes) with ✨ Fix on", h1.hint && !h2.fix && h2.libs === "none", [h1, h2]);
    await ev(() => document.getElementById("cdiFix").click()); await p.waitForTimeout(2600);
    const a1 = await ev(() => ({ why: document.querySelector(".cdiwhy").textContent, sum: document.querySelector(".cdifile summary").textContent.replace(/\s+/g, " "), dels: [...document.querySelectorAll(".cdil.del")].map((x) => x.textContent), adds: [...document.querySelectorAll(".cdil.add")].map((x) => x.textContent), acts: !!document.querySelector('[data-act="applyv"]'), text: document.getElementById("cdaText").value }));
    check("✨ Fix: the board, the profile, the error and the compiler's lines sent; the preview - why, Synth.ino +2 -1, '- oops();' / '+ digitalWrite(2…', ✓ Apply & Verify; the editor NOT changed yet",
      reqs.ai[0].mode === "fix" && reqs.ai[0].fqbn === U && reqs.ai[0].profile === ID && reqs.ai[0].problems[0].msg === "'oops' was not declared in this scope" && /verify/.test(reqs.ai[0].log)
      && /oops\(\) was never written/.test(a1.why) && /Synth\.ino \+2 -1/.test(a1.sum) && a1.dels.some((d) => /oops\(\);/.test(d)) && a1.adds.some((d) => /digitalWrite\(2/.test(d)) && a1.acts && /oops\(\);/.test(a1.text), a1);
    const nComp = reqs.compile.length;
    await ev(() => document.querySelector('[data-act="applyv"]').click()); await p.waitForTimeout(2800);
    const a2 = await ev(() => ({ text: document.getElementById("cdaText").value, out: document.getElementById("cdaOut").textContent, prev: document.getElementById("cdiOut").textContent }));
    check("✓ Apply & Verify: the editor has the fix, it is saved, ✓ Verify runs and compiles; the preview is gone",
      /digitalWrite\(2, !digitalRead\(2\)\)/.test(a2.text) && /digitalWrite\(2/.test(reqs.saves[reqs.saves.length - 1].files[0].text) && reqs.compile.length === nComp + 1 && /✓ Synth compiled in 8\.2 s/.test(a2.out) && a2.prev === "", a2);
    await ev(() => { document.getElementById("cdiAsk").value = "make it a Wi-Fi MIDI bridge for my synth"; document.getElementById("cdiWrite").click(); }); await p.waitForTimeout(2600);
    const w1 = await ev(() => ({ files: [...document.querySelectorAll(".cdifile summary b")].map((x) => x.textContent), libs: document.querySelector(".cdilibs").textContent.replace(/\s+/g, " "), newf: document.querySelectorAll(".cdifile summary")[1].textContent, need: document.querySelector(".cdiacts").textContent }));
    check("✨ Write: what was asked sent; Synth.ino + secrets.h (new file); 📚 'it uses: ✓ AppleMIDI ⬇ MIDI Library'; 'install MIDI Library first'",
      reqs.ai[1].mode === "write" && reqs.ai[1].ask === "make it a Wi-Fi MIDI bridge for my synth" && w1.files.join() === "Synth.ino,secrets.h" && /\(new file\)/.test(w1.newf) && /✓ AppleMIDI/.test(w1.libs) && /⬇ MIDI Library/.test(w1.libs) && /install MIDI Library first/.test(w1.need), w1);
    await p.screenshot({ path: "/tmp/libsai3264.png" });
    await ev(() => document.querySelector('[data-act="drop"]').click()); await p.waitForTimeout(300);
    check("✗ Discard: the preview gone, the sketch unchanged", (await ev(() => document.getElementById("cdiOut").textContent)) === "" && !/new/.test(await ev(() => document.getElementById("cdaText").value)));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await ev(() => { for (const k of ["h3.codedock.board", "h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target", "h3.codedock.mon"]) localStorage.removeItem(k); }).catch(() => {}); await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
