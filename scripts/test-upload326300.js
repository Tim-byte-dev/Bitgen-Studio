#!/usr/bin/env node
/* bitGen Studio 3.263.0 - the ESP32 / Arduino IDE step 3 (B3): ⬆ Upload (lib/arduino.js upload, buildPath, progressOf, uploadHint) and the
 * 🖥 Serial Monitor (lib/serialMon.js) on serialport's own SerialPortMock: lines split across chunks (\r\n / \n / \r, a \r at a chunk's
 * end waits), send with each line ending, reset, close, a port in use said in words; ⬆ Upload through a STAND-IN arduino-cli: Verify and
 * Upload share the build folder (outside the sketch), the progress logged in 10% steps, the monitor paused for the upload and opened
 * again afterwards, a compile error = nothing uploaded, a failed upload's hint (BOOT); the plotter's line formats (cdmonitor.js);
 * the Freenove's USB pins the right way round (Espressif: GPIO19 = D-, GPIO20 = D+); the wiring. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const core = require("../lib/core.js"), A = require("../lib/arduino.js"), M = require("../lib/serialMon.js"), PR = require("../lib/boardProfiles.js"), CM = require("../ext/codedock/cdmonitor.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  // pure
  const s1 = M.splitLines("", "a\r\nb\nc\rd"), s2 = M.splitLines("x", "y\r"), s3 = M.splitLines(s2.rest, "\nz\n");
  check("splitLines: \\r\\n, \\n and a lone \\r end a line; the unfinished end is kept; a \\r at a chunk's end waits for its \\n (no empty line)",
    s1.lines.join("|") === "a|b|c" && s1.rest === "d" && s2.lines.length === 0 && s2.rest === "xy\r" && s3.lines.join("|") === "xy|z" && s3.rest === "", [s1, s2, s3]);
  check("progressOf: esptool v4 '(12 %)', v5 '[==>  ] 45.6%', a line with no % = null", A.progressOf("Writing at 0x00010000... (12 %)") === 12 && A.progressOf("Writing at 0x00010000 [====>    ] 45.6% 123456 bytes") === 46 && A.progressOf("Wrote 300000 bytes") === null && A.progressOf("Connecting....") === null);
  check("uploadHint: no answer = hold BOOT / tap RESET; port in use; port gone; a dropped link; nothing known = \"\"",
    /hold BOOT, tap RESET/.test(A.uploadHint("A fatal error occurred: Failed to connect to ESP32-S3: No serial data received.")) && /in use by another program/.test(A.uploadHint("could not open port 'COM7': PermissionError(13, 'Access is denied.')"))
    && /still plugged in/.test(A.uploadHint("could not open port 'COM9': FileNotFoundError(2, 'The system cannot find the file specified.')")) && /another USB cable/.test(A.uploadHint("Packet content transfer stopped")) && A.uploadHint("ok") === "");
  const b1 = A.buildPath("Blink", "esp32:esp32:esp32s3"), b2 = A.buildPath("Blink", "esp32:esp32:esp32s3:PSRAM=opi");
  check("buildPath: in the temp folder (nothing in the sketch folder), one per sketch + board", b1.startsWith(os.tmpdir()) && b1 !== b2 && b1 === A.buildPath("Blink", "esp32:esp32:esp32s3") && /bitgen-arduino/.test(b1));
  const p1 = CM.plotOf("temp:21.5 hum:40"), p2 = CM.plotOf("1,2,-3.5"), p3 = CM.plotOf("1\t2e3");
  check("📈 plotOf: labels 'temp:21.5 hum:40', '1,2,-3.5', tabs + exponents; words / the monitor's own --- lines are not plotted",
    p1.labels.join() === "temp,hum" && p1.values.join() === "21.5,40" && p2.values.join() === "1,2,-3.5" && p3.values.join() === "1,2000" && CM.plotOf("hello 2") === null && CM.plotOf("--- COM7 open at 115200 baud ---") === null && CM.plotOf("") === null);
  check("plotRange: room above / below; a flat line gets ±1", (() => { const r = CM.plotRange([{ v: [0, 10] }]); return r.lo < 0 && r.hi > 10; })() && CM.plotRange([{ v: [3, 3] }]).lo === 2);
  check("fmtLine: ⏱ = hh:mm:ss.mmm > text", /^\d\d:\d\d:\d\d\.\d{3} > hi$/.test(CM.fmtLine({ t: Date.now(), text: "hi" }, true)) && CM.fmtLine({ t: 0, text: "hi" }, false) === "hi");
  const fn = PR.byId("freenove-s3-lite").pins;
  check("the Freenove's USB pins (Espressif's datasheet): GPIO19 = D-, GPIO20 = D+", fn.usb[19] === "D-" && fn.usb[20] === "D+" && fn.onBoard.find((o) => o.gpio === 20).what === "USB D+ (native port)");
  // 🖥 the monitor on serialport's own mock port
  const { SerialPortMock } = require("serialport");
  SerialPortMock.binding.createPort("/dev/BG3263", { echo: false, record: true });
  M.setPortClass(SerialPortMock);
  try {
    let e0 = null; try { await M.open({ port: "", baud: 115200 }); } catch (e) { e0 = e; } let e1 = null; try { await M.open({ port: "/dev/BG3263", baud: 1234 }); } catch (e) { e1 = e; }
    check("open: no port / a baud not in the list = refused in words", e0 && e0.status === 400 && /port/.test(e0.message) && e1 && /baud/.test(e1.message));
    const st = await M.open({ port: "/dev/BG3263", baud: 115200 });
    const mp = M._port().port;
    check("▶ open: /dev/BG3263 at 115200, a '--- open ---' line", st.open && st.port === "/dev/BG3263" && st.baud === 115200 && /open at 115200/.test(M.read(0).lines.slice(-1)[0].text));
    const s0 = M.state().seq;
    mp.emitData(Buffer.from("boot ok\r\ntemp:2")); mp.emitData(Buffer.from("1.5 hum:40\r\n12")); await sleep(60);
    const r1 = M.read(s0);
    check("data in chunks -> whole lines (a line split over two chunks joined), the unfinished one as partial", r1.lines.map((l) => l.text).join("|") === "boot ok|temp:21.5 hum:40" && r1.partial === "12" && r1.lines.every((l) => l.n > s0 && l.t > 0), r1);
    await M.send("ping", "\r\n"); await M.send("x", ""); await sleep(40);
    check("send: 'ping' + CR LF, then 'x' with no line ending - what the board got", mp.recording.toString() === "ping\r\nx", mp.recording.toString());
    await M.reset();
    check("↺ reset: a '--- ↺ reset ---' line (RTS on / off with DTR off)", /reset/.test(M.read(0).lines.slice(-1)[0].text));
    // ⬆ Upload through a stand-in arduino-cli
    const T = fs.mkdtempSync(path.join(os.tmpdir(), "up3263-")), fake = path.join(T, "fake-arduino-cli.js"), log = path.join(T, "calls.txt");
    fs.writeFileSync(fake, `#!/usr/bin/env node
const fs = require("fs"), a = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(a) + "\\n");
if (a[0] === "version") { console.log("arduino-cli  Version: 1.5.1"); process.exit(0); }
if (a[0] === "compile") {
  const dir = a[a.length - 1], src = fs.readFileSync(dir + "/" + require("path").basename(dir) + ".ino", "utf8");
  if (/oops\\(/.test(src)) { console.log(JSON.stringify({ success: false, compiler_err: dir + "/" + require("path").basename(dir) + ".ino:2:3: error: 'oops' was not declared in this scope\\n", builder_result: null, error: "exit status 1" })); process.exit(0); }
  console.log(JSON.stringify({ success: true, compiler_err: "", builder_result: { executable_sections_size: [{ name: "text", size: 300000, max_size: 3145728 }, { name: "data", size: 20000, max_size: 327680 }] } })); process.exit(0);
}
if (a[0] === "upload") {
  const port = a[a.indexOf("-p") + 1];
  if (port === "COMBAD") { console.error("A fatal error occurred: Failed to connect to ESP32-S3: No serial data received."); process.exit(1); }
  console.log("esptool.py v4.8.1\\nSerial port " + port + "\\nConnecting....\\nChip is ESP32-S3 (QFN56) (revision v0.2)");
  for (let p = 0; p <= 100; p += 5) process.stdout.write("Writing at 0x000" + (10000 + p * 100) + "... (" + p + " %)\\r\\n");
  console.log("Wrote 300000 bytes\\nHard resetting via RTS pin..."); process.exit(0);
}
process.exit(2);
`); fs.chmodSync(fake, 0o755);
    const cfg = core.getConfig(), was = cfg.boards;
    const wait = async () => { for (let i = 0; i < 200; i++) { const j = A.job(); if (j && j.state !== "running") return j; await sleep(50); } return A.job(); };
    try {
      cfg.boards = { sketch_dir: path.join(T, "sketches"), arduino_cli: fake };
      A.create("Up", "fns3-blink");
      const U = PR.fqbnFor("freenove-s3-lite", "uart");
      const seqBefore = M.state().seq;
      A.upload("Up", U, "/dev/BG3263", "freenove-s3-lite"); await sleep(150);
      const during = M.state();
      let j = await wait();
      const calls = fs.readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l)), comp = calls.find((c) => c[0] === "compile"), up = calls.find((c) => c[0] === "upload");
      const bp = A.buildPath("Up", U);
      check("⬆ Upload: compile with --build-path (the temp folder), then upload -p /dev/BG3263 --fqbn <the S3 Lite's> --input-dir the same folder",
        comp && comp[comp.indexOf("--build-path") + 1] === bp && up && up[up.indexOf("-p") + 1] === "/dev/BG3263" && up[up.indexOf("--fqbn") + 1] === U && up[up.indexOf("--input-dir") + 1] === bp, calls);
      check("…done: uploaded, the size, the port; the log has 0% … 100% in 10% steps (not every line), esptool's own lines kept",
        j.state === "done" && j.result.ok && j.result.uploaded && j.result.stage === "done" && j.result.port === "/dev/BG3263" && j.result.size.flash === 300000
        && j.lines.filter((l) => /^\[upload\] \d+%$/.test(l)).map((l) => +l.match(/\d+/)[0]).join() === "0,10,20,30,40,50,60,70,80,90,100" && j.lines.some((l) => /Chip is ESP32-S3/.test(l)) && j.lines.some((l) => /✓ uploaded in/.test(l)), j.lines);
      await sleep(1600);
      const after = M.read(seqBefore);
      check("…the 🖥 monitor let go of the port for the upload (paused) and opened it again afterwards", during.paused === "/dev/BG3263" && !during.open && M.state().open && M.state().port === "/dev/BG3263"
        && after.lines.some((l) => /paused for ⬆ Upload/.test(l.text)) && after.lines.some((l) => /open at 115200/.test(l.text)) && j.lines.some((l) => /let go of \/dev\/BG3263/.test(l)), { during, after: after.lines.map((l) => l.text) });
      fs.writeFileSync(log, "");
      A.upload("Up", U, "COMBAD", "freenove-s3-lite"); j = await wait();
      check("a board that does not answer: not uploaded, stage upload, the hint says hold BOOT / tap RESET; the monitor (another port) left alone", j.result.ok === false && j.result.uploaded === false && j.result.stage === "upload" && /hold BOOT/.test(j.result.hint) && M.state().open, j.result);
      A.write("Up", [{ name: "Up.ino", text: "void setup(){\n  oops();\n}\nvoid loop(){}\n" }]);
      fs.writeFileSync(log, "");
      A.upload("Up", U, "/dev/BG3263", "freenove-s3-lite"); j = await wait();
      const c2 = fs.readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l));
      check("a compile error: nothing uploaded (no upload call), stage compile, the error on Up.ino line 2", j.result.uploaded === false && j.result.stage === "compile" && j.result.problems.some((p) => p.line === 2 && p.kind === "error") && !c2.some((c) => c[0] === "upload"), j.result);
      let e2 = null; try { A.upload("Up", U, "", null); } catch (e) { e2 = e; }
      check("no port = refused in words (🔌 ✓ Use)", e2 && e2.status === 400 && /🔌/.test(e2.message));
      A.compile("Up", U, null); j = await wait();
      check("✓ Verify uses the same build folder", j && fs.readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((c) => c[0] === "compile").pop().includes(bp));
    } finally { cfg.boards = was; fs.rmSync(T, { recursive: true, force: true }); }
    await M.pause("/dev/BG3263"); await M.close(false); const rs = await M.resume(10);
    check("■ pressed while ⬆ Upload has the port: not opened again afterwards", !rs.open && !M.state().paused && !M.state().open, rs);
    await M.open({ port: "/dev/BG3263", baud: 115200 });
    await M.close();
    check("■ close: closed, a '--- closed ---' line", !M.state().open && /closed/.test(M.read(0).lines.slice(-1)[0].text));
  } finally { M.setPortClass(null); }
  const RI = read("routes", "index.js"), RS = read("routes", "serial.js"), RA = read("routes", "arduino.js"), EX = JSON.parse(read("ext", "codedock", "ext.json")), SV = read("misc", "server.js"), CA = read("ext", "codedock", "cdarduino.js");
  check("wiring: routes/serial.js mounted from routes/index.js (not server.js) with its endpoints; /api/arduino/upload; cdmonitor.js right after cdarduino.js; ⬆ / 🖥 / #cdMon in the panel",
    /require\("\.\/serial"\)\.mount\(app\)/.test(RI) && !/serialMon|routes\/serial/.test(SV) && ["/api/serial/state", "/api/serial/open", "/api/serial/close", "/api/serial/read", "/api/serial/send", "/api/serial/reset", "/api/serial/clear"].every((u) => RS.includes(u))
    && /\/api\/arduino\/upload/.test(RA) && EX.scripts.indexOf("cdmonitor.js") === EX.scripts.indexOf("cdarduino.js") + 1 && /id="cdaUpload"/.test(CA) && /id="cdaMonBtn"/.test(CA) && /id="cdMon"/.test(CA));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
