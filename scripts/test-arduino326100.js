#!/usr/bin/env node
/* bitGen Studio 3.261.0 - the ESP32 / Arduino IDE step 2 (lib/arduino.js, routes/arduino.js, ext/codedock/cdarduino.js): the release
 * file for each computer, gcc's errors (the sketch's own files by name, line / column, kind), the flash / RAM sizes, the cores list
 * (1.x + 0.x), sketches (new from a template, read, write, bad names refused), ✓ Verify through a STAND-IN arduino-cli (the real one
 * cannot reach Arduino's / Espressif's servers from the test machine): the job, its problems + size; a missing core named; wiring. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const core = require("../lib/core.js"), A = require("../lib/arduino.js"), C = require("../ext/codedock/cdarduino.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const names = ["arduino-cli_1.5.1_Windows_64bit.zip", "arduino-cli_1.5.1_Windows_32bit.zip", "arduino-cli_1.5.1_Linux_64bit.tar.gz", "arduino-cli_1.5.1_Linux_ARM64.tar.gz", "arduino-cli_1.5.1_macOS_ARM64.tar.gz", "arduino-cli_1.5.1_macOS_64bit.tar.gz", "arduino-cli_1.5.1_Windows_64bit.msi", "arduino-cli_1.5.1-1_amd64.deb"].map((name) => ({ name }));
  check("the release for this computer: Windows 64-bit = the .zip (not the .msi), Linux x64 / ARM64, a Mac M-chip = macOS_ARM64",
    A.assetFor(names, "win32", "x64").name === "arduino-cli_1.5.1_Windows_64bit.zip" && A.assetFor(names, "linux", "x64").name === "arduino-cli_1.5.1_Linux_64bit.tar.gz"
    && A.assetFor(names, "linux", "arm64").name === "arduino-cli_1.5.1_Linux_ARM64.tar.gz" && A.assetFor(names, "darwin", "arm64").name === "arduino-cli_1.5.1_macOS_ARM64.tar.gz" && A.assetFor(names, "win32", "ia32").name === "arduino-cli_1.5.1_Windows_32bit.zip");
  const SD = path.join(os.tmpdir(), "ard3261", "Blink");
  const err = [`${SD}/Blink.ino: In function 'void loop()':`, `${SD}/Blink.ino:12:3: error: 'foo' was not declared in this scope`, `${SD}/Blink.ino:12:3: error: 'foo' was not declared in this scope`,
    `${SD}/notes.h:4:9: warning: unused variable 'x' [-Wunused-variable]`, `C:\\Users\\t\\AppData\\Local\\Arduino15\\packages\\esp32\\hardware\\esp32\\3.1.0\\cores\\esp32\\Arduino.h:30:1: note: in expansion of macro`, `${SD}/Blink.ino:20: fatal error: WiFi2.h: No such file or directory`].join("\n");
  const P = A.parseProblems(err, SD);
  check("gcc's lines -> problems: the sketch's own files by name with line / column, a repeat kept once, fatal = an error, a core header = not own",
    P.length === 4 && P[0].file === "Blink.ino" && P[0].own && P[0].line === 12 && P[0].col === 3 && P[0].kind === "error" && /'foo'/.test(P[0].msg)
    && P[1].file === "notes.h" && P[1].kind === "warning" && !P[2].own && P[2].kind === "note" && P[3].line === 20 && P[3].col === 0 && P[3].kind === "error", P);
  const sz = A.sizeOf({ executable_sections_size: [{ name: "text", size: 271234, max_size: 1310720 }, { name: "data", size: 20112, max_size: 327680 }] });
  check("the size: flash 271234 of 1310720, globals 20112 of 327680; the panel says it in KB / %", sz.flash === 271234 && sz.ramMax === 327680 && /flash 265 KB of 1\.3 MB \(21%\), globals 20 KB of 320 KB \(6%\)/.test(C.sizeText(sz)), C.sizeText(sz));
  const c1 = A.parseCores({ platforms: [{ id: "esp32:esp32", installed_version: "3.1.0", latest_version: "3.1.1", releases: { "3.1.0": { name: "esp32" } } }, { id: "arduino:avr", latest_version: "1.8.6" }] }), c0 = A.parseCores([{ id: "arduino:avr", installed: "1.8.6", latest: "1.8.6", name: "Arduino AVR Boards" }]);
  check("the cores list (1.x {platforms} / 0.x array): only installed ones, with the version", c1.length === 1 && c1[0].id === "esp32:esp32" && c1[0].version === "3.1.0" && c0[0].name === "Arduino AVR Boards");
  check("lineStart (go to a line): line 3 of a\\nbb\\nccc starts at 5", C.lineStart("a\nbb\nccc", 3) === 5 && C.lineStart("a\nbb", 9) === 4);
  // sketches in a test folder + a stand-in arduino-cli
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "ard3261-")), cfg = core.getConfig(), was = cfg.boards;
  const fake = path.join(T, "fake-arduino-cli.js");
  fs.writeFileSync(fake, `#!/usr/bin/env node
const a = process.argv.slice(2);
if (a[0] === "version") { console.log("arduino-cli  Version: 1.5.1 Commit: test"); process.exit(0); }
if (a[0] === "core" && a[1] === "list") { console.log(JSON.stringify({ platforms: [{ id: "esp32:esp32", installed_version: "3.1.0", latest_version: "3.1.0" }] })); process.exit(0); }
if (a[0] === "compile") {
  const fq = a[a.indexOf("--fqbn") + 1], dir = a[a.length - 1], src = require("fs").readFileSync(dir + "/" + require("path").basename(dir) + ".ino", "utf8");
  if (!/^esp32:/.test(fq)) { console.log(JSON.stringify({ success: false, compiler_out: "", compiler_err: "", builder_result: null, error: "Error during build: Platform 'arduino:avr' not found: platform not installed" })); process.exit(0); }
  const bad = src.split("\\n").findIndex((l) => /oops\\(/.test(l));
  if (bad >= 0) console.log(JSON.stringify({ success: false, compiler_out: "", compiler_err: dir + "/" + require("path").basename(dir) + ".ino:" + (bad + 1) + ":3: error: 'oops' was not declared in this scope\\n", builder_result: null, error: "Error during build: exit status 1" }));
  else console.log(JSON.stringify({ success: true, compiler_out: "ok", compiler_err: "", builder_result: { executable_sections_size: [{ name: "text", size: 271234, max_size: 1310720 }, { name: "data", size: 20112, max_size: 327680 }] } }));
  process.exit(0);
}
process.exit(2);
`); fs.chmodSync(fake, 0o755);
  cfg.boards = { sketch_dir: path.join(T, "sketches"), arduino_cli: fake };
  try {
    const n = A.create("Blinky", "blink");
    check("＋ New from the Blink template: <dir>/Blinky/Blinky.ino with the blink code; listed; the templates offered", n.files[0].name === "Blinky.ino" && /digitalWrite\(LED_BUILTIN/.test(n.files[0].text) && A.list().sketches[0].name === "Blinky" && A.list().templates.map((t) => t.id).slice(0, 4).join() === "blank,blink,serial,wifiscan");
    let e1 = null; try { A.create("../evil"); } catch (e) { e1 = e; } let e2 = null; try { A.create("Blinky"); } catch (e) { e2 = e; }
    check("…a name that climbs out (../) refused (400), the same name twice refused (409)", e1 && e1.status === 400 && e2 && e2.status === 409);
    A.write("Blinky", [{ name: "Blinky.ino", text: "void setup(){}\nvoid loop(){\n  oops();\n}\n" }, { name: "pins.h", text: "#define P 2\n" }, { name: "../x.ino", text: "no" }, { name: "evil.exe", text: "no" }]);
    const r = A.read("Blinky");
    check("💾 write: the .ino and a header kept; a path that climbs out / a non-source file never written; read lists the .ino first", r.files.map((f) => f.name).join() === "Blinky.ino,pins.h" && !fs.existsSync(path.join(T, "sketches", "x.ino")) && !fs.existsSync(path.join(T, "sketches", "Blinky", "evil.exe")));
    const st = await A.status();
    check("status through the stand-in: arduino-cli 1.5.1, the ESP32 core installed (3.1.0), the sketch folder", /1\.5\.1/.test(st.version) && st.cores[0].id === "esp32:esp32" && st.dir === path.join(T, "sketches"));
    const wait = async () => { for (let i = 0; i < 100; i++) { const j = A.job(); if (j && j.state !== "running") return j; await sleep(50); } return A.job(); };
    A.compile("Blinky", "esp32:esp32:esp32s3"); let j = await wait();
    check("✓ Verify with an error: the job ends, not ok, the problem on Blinky.ino line 3 (own), the log says ✗", j.state === "done" && j.result.ok === false && j.result.problems[0].file === "Blinky.ino" && j.result.problems[0].line === 3 && j.result.problems[0].own && j.lines.some((l) => /✗/.test(l)), j);
    A.write("Blinky", [{ name: "Blinky.ino", text: "void setup(){}\nvoid loop(){}\n" }]);
    A.compile("Blinky", "esp32:esp32:esp32s3"); j = await wait();
    check("…fixed: ✓ compiled, the size (flash 271234 of 1310720), no problems", j.result.ok === true && j.result.size.flash === 271234 && j.result.problems.length === 0 && j.lines.some((l) => /✓ compiled/.test(l)), j.result);
    A.compile("Blinky", "arduino:avr:uno"); j = await wait();
    check("…for a board whose core is not installed: missingCore arduino:avr (the panel offers its ⬇)", j.result.ok === false && j.result.missingCore === "arduino:avr", j.result);
    let e3 = null; try { A.compile("Blinky", "not a board"); } catch (e) { e3 = e; }
    check("…no board id = refused in words", e3 && e3.status === 400 && /board/.test(e3.message));
  } finally { cfg.boards = was; fs.rmSync(T, { recursive: true, force: true }); }
  const RI = read("routes", "index.js"), RA = read("routes", "arduino.js"), EX = JSON.parse(read("ext", "codedock", "ext.json")), DH = read("ext", "codedock", "dock.html"), SV = read("misc", "server.js"), GI = read(".gitignore");
  check("wiring: routes/arduino.js mounted from routes/index.js (not server.js), the endpoints; cdarduino.js after cdboards.js; 📝 + the panel; /sketches/ not in the repo",
    /require\("\.\/arduino"\)\.mount\(app\)/.test(RI) && !/arduino/.test(SV) && ["/api/arduino/status", "/api/arduino/install-cli", "/api/arduino/install-core", "/api/arduino/sketches", "/api/arduino/sketch", "/api/arduino/compile", "/api/arduino/job"].every((u) => RA.includes(u))
    && EX.scripts.indexOf("cdarduino.js") === EX.scripts.indexOf("cdboards.js") + 1 && /id="cdSketchBtn"/.test(DH) && /id="cdSketch"/.test(DH) && /^\/sketches\/$/m.test(GI));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
