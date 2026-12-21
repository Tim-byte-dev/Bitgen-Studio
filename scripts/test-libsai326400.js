#!/usr/bin/env node
/* bitGen Studio 3.264.0 - the ESP32 / Arduino IDE step 4 (B4): 📚 libraries (lib/arduinoLibs.js) + ✨ the LLM writes / fixes sketches
 * (lib/arduinoAi.js) + the chat's arduino_verify / arduino_board (lib/arduinoAgentTools.js): arduino-cli's library JSON (1.x + 0.x), the
 * missing headers of a compile, versions compared; search / provides / install / uninstall / an example as a new sketch through a
 * STAND-IN arduino-cli; the board's facts for the LLM (free pins, LEDs, the pins NOT free, where Serial goes), the prompts, the LLM's
 * answer -> files (FILE: blocks, one unnamed block = the main .ino, a renamed main, unchanged / bad names left out, LIBRARIES), ✨ Fix
 * through a STAND-IN LLM writes nothing; arduino_verify's answer; the chat gets the tools only with 🧰 + arduino-cli; the page's
 * pure helpers (diff, busy words, library rows); the wiring. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const core = require("../lib/core.js"), A = require("../lib/arduino.js"), L = require("../lib/arduinoLibs.js"), AI = require("../lib/arduinoAi.js"), AT = require("../lib/arduinoAgentTools.js"), PR = require("../lib/boardProfiles.js");
const CA = require("../ext/codedock/cdarduino.js"), CL = require("../ext/codedock/cdlibs.js"), CS = require("../ext/codedock/cdsketchai.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  // ---- pure: arduino-cli's library JSON ----
  const S1 = L.parseSearch({ libraries: [{ name: "ArduinoJson", latest: { author: "Benoit Blanchon <blog.benoitblanchon.fr>", version: "7.2.0", sentence: "A simple and efficient JSON library", category: "Data Processing", provides_includes: ["ArduinoJson.h"] }, available_versions: ["6.21.5", "7.1.0", "7.2.0"] }], status: "success" });
  const S0 = L.parseSearch({ libraries: [{ name: "MIDI Library", releases: { "5.0.1": { version: "5.0.1", author: "Francois Best" }, "5.0.2": { version: "5.0.2", author: "Francois Best, lathoub", sentence: "MIDI I/Os for Arduino", provides_includes: ["MIDI.h"] }, "4.3.1": { version: "4.3.1" } } }] });
  check("lib search JSON: 1.x (latest) and 0.x (releases only - the newest picked by version, not text order)",
    S1[0].name === "ArduinoJson" && S1[0].version === "7.2.0" && S1[0].includes[0] === "ArduinoJson.h" && S1[0].versions.length === 3 && S0[0].version === "5.0.2" && S0[0].includes[0] === "MIDI.h" && S0[0].versions.join() === "4.3.1,5.0.1,5.0.2", [S1, S0]);
  const I1 = L.parseInstalled({ installed_libraries: [{ library: { name: "Zeta", version: "1.0.0", location: "user", install_dir: "/x/Zeta", examples: ["/x/Zeta/examples/Hello"] }, release: { version: "1.1.0" } }, { library: { name: "Adafruit NeoPixel", version: "1.12.3", location: "user", provides_includes: ["Adafruit_NeoPixel.h"] }, release: { version: "1.12.3" } }] }), I0 = L.parseInstalled([{ library: { name: "WiFi", version: "3.1.0", location: "platform" } }]);
  check("lib list JSON: 1.x / 0.x - sorted by name, a newer release noted, its examples, where it lives",
    I1.map((l) => l.name).join() === "Adafruit NeoPixel,Zeta" && I1[1].latest === "1.1.0" && I1[0].latest === "" && I1[1].examples[0].name === "Hello" && I0[0].location === "platform", I1);
  check("missingHeaders: from the problems and from the compiler's text, once each", L.missingHeaders([{ msg: "ArduinoJson.h: No such file or directory", kind: "error" }], "x.ino:3:10: fatal error: AppleMIDI.h: No such file or directory\nx.ino:3:10: fatal error: AppleMIDI.h: No such file or directory").join() === "ArduinoJson.h,AppleMIDI.h");
  check("cmpVer: 1.10.0 > 1.9.2; 7.2.0 = 7.2.0", L.cmpVer("1.10.0", "1.9.2") > 0 && L.cmpVer("7.2.0", "7.2.0") === 0);
  // ---- pure: the board for the LLM, the prompts, the answer ----
  const U = PR.fqbnFor("freenove-s3-lite", "uart"), N = PR.fqbnFor("freenove-s3-lite", "native"), bt = AI.boardText("freenove-s3-lite", U), btN = AI.boardText("freenove-s3-lite", N);
  check("boardText: the S3 Lite, its LEDs (digitalWrite 2 / rgbLedWrite(48…)), BOOT GPIO0 LOW pressed, NOT free 35-37 / 19 / 20 / 43 / 44, free pins, ADC2 + Wi-Fi, the port's Serial",
    /Freenove ESP32-S3 WROOM Lite/.test(bt) && /digitalWrite\(2, HIGH\)/.test(bt) && /rgbLedWrite\(48, r, g, b\)/.test(bt) && /GPIO0, INPUT_PULLUP, reads LOW/.test(bt) && /GPIO36 \(the OPI PSRAM\)/.test(bt) && /GPIO19 \(USB D-\)/.test(bt) && /GPIO43 \(Serial TX\)/.test(bt)
    && /Free GPIOs: 1, 3, 4/.test(bt) && !/Free GPIOs:[^\n]*\b36\b/.test(bt) && /ADC2[^\n]*Wi-Fi/.test(bt) && /UART port \(CH343\)/.test(bt) && /native USB port/.test(btN) && /Board id: esp32:esp32:esp32\b/.test(AI.boardText(null, "esp32:esp32:esp32") + " Board id: esp32:esp32:esp32"), bt);
  const sk = { name: "Blink", files: [{ name: "Blink.ino", text: "void setup(){}\nvoid loop(){ oops(); }\n" }] };
  const pf = AI.prompt("fix", sk, bt, { problems: [{ file: "Blink.ino", line: 2, col: 14, kind: "error", msg: "'oops' was not declared in this scope" }], log: "exit status 1", libraries: ["ArduinoJson"] });
  const pw = AI.prompt("write", sk, bt, { ask: "blink the RGB LED red", libraries: [] });
  check("prompt: the rules (whole files, FILE: blocks, only free pins, Library Manager names); ✨ Fix carries the problems + the compiler's end + the installed libraries; ✨ Write carries the ask",
    pf[0].role === "system" && /WHOLE new file/.test(pf[0].content) && /FILE: <file name>/.test(pf[0].content) && /Never use pins listed as not free/.test(pf[0].content)
    && /Blink\.ino:2:14: error: 'oops'/.test(pf[1].content) && /exit status 1/.test(pf[1].content) && /Installed libraries: ArduinoJson/.test(pf[1].content) && /FILE: Blink\.ino/.test(pf[1].content) && /blink the RGB LED red/.test(pw[1].content) && /No extra libraries/.test(pw[1].content));
  const ans = "WHY: oops() did not exist - it is blink() now\nLIBRARIES: none\n\nFILE: Blink.ino\n```cpp\nvoid blink(){}\nvoid setup(){}\nvoid loop(){ blink(); }\n```\nFILE: pins.h\n```cpp\n#define LED_PIN 2\n```\nFILE: ../evil.ino\n```cpp\nbad\n```\n";
  const pa = AI.parseAnswer(ans, "Blink.ino", sk.files);
  check("parseAnswer: WHY, LIBRARIES none = [], Blink.ino + the new pins.h; '../evil.ino' left out", pa.why === "oops() did not exist - it is blink() now" && pa.libraries.length === 0 && pa.files.map((f) => f.name).join() === "Blink.ino,pins.h" && /blink\(\);/.test(pa.files[0].text), pa);
  const pb = AI.parseAnswer("Here you go:\n```cpp\n#include <AppleMIDI.h>\nvoid setup(){}\nvoid loop(){}\n```\nLIBRARIES: AppleMIDI, \"MIDI Library\"", "Blink.ino", sk.files);
  const pc = AI.parseAnswer("FILE: MySketch.ino\n```cpp\nvoid setup(){ }\nvoid loop(){ }\n```", "Blink.ino", sk.files), pd = AI.parseAnswer("FILE: Blink.ino\n```cpp\nvoid setup(){}\nvoid loop(){ oops(); }\n```", "Blink.ino", sk.files);
  check("…one unnamed C++ block = the main .ino; LIBRARIES with quotes; the main renamed by the LLM = the main; an unchanged file = no change",
    pb.files.length === 1 && pb.files[0].name === "Blink.ino" && pb.libraries.join("|") === "AppleMIDI|MIDI Library" && pc.files[0].name === "Blink.ino" && pd.files.length === 0, [pb, pc, pd]);
  // ---- the page's pure helpers ----
  const dd = CS.diffHtml(CS.lineDiff("a\nb\nc\nd\ne\nf\ng\nh\ni\n", "a\nb\nc\nd\nE\nf\ng\nh\ni\nj\n"));
  check("✨ the diff: 1 changed line + 1 added; the unchanged run folded ('⋯ 2 lines the same'); a new file = all added",
    dd.add === 2 && dd.del === 1 && /⋯ 2 lines the same/.test(dd.html) && /class="cdil del">- d|class="cdil del">- e/.test(dd.html) && CS.lineDiff(undefined, "x\ny").every((o) => o.t === "+"), dd);
  check("the busy pill's words for each job", CA.jobWords("/api/arduino/compile", { name: "Blink" }) === "Compiling Blink" && CA.jobWords("/api/arduino/upload", { name: "Blink" }) === "Uploading Blink" && CA.jobWords("/api/arduino/libs/install", { name: "ArduinoJson" }) === "Installing ArduinoJson"
    && CA.jobWords("/api/arduino/install-core", { id: "esp32:esp32" }) === "Installing the esp32:esp32 core" && CA.jobWords("/api/arduino/ai", { mode: "fix" }) === "The AI is fixing the sketch" && CA.jobWords("/api/arduino/install-cli") === "Installing arduino-cli");
  const r1 = CL.resultHtml(S1[0], {}), r2 = CL.resultHtml(S1[0], { ArduinoJson: "7.2.0" }), r3 = CL.resultHtml(S1[0], { ArduinoJson: "6.21.5" });
  check("📚 rows: ⬇ Install / ✓ installed 7.2.0 / ⬆ 7.2.0 (an older one installed); the author without the address; the #include",
    /data-act="install"[^>]*>⬇ Install/.test(r1) && /✓ installed 7\.2\.0/.test(r2) && /⬆ 7\.2\.0/.test(r3) && /Benoit Blanchon/.test(r1) && !/blog\.benoit/.test(r1) && /#include &lt;ArduinoJson\.h&gt;/.test(r1));
  const ih = CL.installedHtml(I1.concat(I0));
  check("📚 installed: examples -> ⧉, ⬆ when newer, 🗑 only for your own (not the core's WiFi)", /data-ex="Zeta"/.test(ih) && /data-act="example" data-name="Zeta"/.test(ih) && /data-act="install" data-name="Zeta"/.test(ih) && /data-act="uninstall" data-name="Zeta"/.test(ih) && !/data-act="uninstall" data-name="WiFi"/.test(ih));
  // ---- through a stand-in arduino-cli + a stand-in LLM ----
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "la3264-")), fake = path.join(T, "fake-arduino-cli.js"), calls = path.join(T, "calls.txt"), exDir = path.join(T, "libs", "Zeta", "examples", "Hello");
  fs.mkdirSync(exDir, { recursive: true }); fs.writeFileSync(path.join(exDir, "Hello.ino"), "#include <Zeta.h>\nvoid setup(){}\nvoid loop(){}\n"); fs.writeFileSync(path.join(exDir, "cfg.h"), "#define X 1\n"); fs.writeFileSync(path.join(exDir, "notes.txt"), "no");
  fs.writeFileSync(fake, `#!/usr/bin/env node
const fs = require("fs"), a = process.argv.slice(2), J = (o) => { console.log(JSON.stringify(o)); process.exit(0); };
fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(a) + "\\n");
if (a[0] === "version") { console.log("arduino-cli  Version: 1.5.1"); process.exit(0); }
if (a[0] === "lib" && a[1] === "search") { const q = a[2]; if (q === "provides:AppleMIDI.h") J({ libraries: [{ name: "AppleMIDI", latest: { version: "3.3.2", provides_includes: ["AppleMIDI.h"] } }] }); if (q === "provides:Nope.h" || q === "Nope") J({ libraries: [] }); J({ libraries: [{ name: "ArduinoJson", latest: { version: "7.2.0", sentence: "JSON" } }] }); }
if (a[0] === "lib" && a[1] === "list") J({ installed_libraries: [{ library: { name: "Zeta", version: "1.0.0", location: "user", install_dir: ${JSON.stringify(path.join(T, "libs", "Zeta"))}, examples: [${JSON.stringify(exDir)}] } }] });
if (a[0] === "lib" && a[1] === "update-index") { console.log("Downloading index: library_index.tar.bz2 downloaded"); process.exit(0); }
if (a[0] === "lib" && a[1] === "install") { if (a[2] === "Broken") { console.error("Error installing Broken: Library 'Broken' not found"); process.exit(1); } console.log("Downloading " + a[2] + "...\\nInstalled " + a[2]); process.exit(0); }
if (a[0] === "lib" && a[1] === "uninstall") { console.log("Uninstalling " + a[2]); process.exit(0); }
if (a[0] === "compile") {
  const dir = a[a.length - 1], b = require("path").basename(dir), src = fs.readFileSync(dir + "/" + b + ".ino", "utf8");
  if (/AppleMIDI/.test(src)) J({ success: false, compiler_err: dir + "/" + b + ".ino:1:10: fatal error: AppleMIDI.h: No such file or directory\\ncompilation terminated.\\n", builder_result: null, error: "exit status 1" });
  if (/oops\\(/.test(src)) J({ success: false, compiler_err: dir + "/" + b + ".ino:2:14: error: 'oops' was not declared in this scope\\n", builder_result: null, error: "exit status 1" });
  J({ success: true, compiler_err: "", builder_result: { executable_sections_size: [{ name: "text", size: 280000, max_size: 3145728 }, { name: "data", size: 19000, max_size: 327680 }] } });
}
process.exit(2);
`); fs.chmodSync(fake, 0o755);
  const cfg = core.getConfig(), was = cfg.boards;
  const wait = async () => { for (let i = 0; i < 200; i++) { const j = A.job(); if (j && j.state !== "running") return j; await sleep(40); } return A.job(); };
  try {
    cfg.boards = { sketch_dir: path.join(T, "sketches"), arduino_cli: fake };
    const s1 = await L.search("json");
    check("search: through lib search --format json (+ Espressif's index URL)", s1.libraries[0].name === "ArduinoJson" && fs.readFileSync(calls, "utf8").includes('"lib","search","json","--format","json","--additional-urls"'));
    const pv = await L.provides("AppleMIDI.h"), pn = await L.provides("Nope.h");
    check("provides: AppleMIDI.h -> AppleMIDI (search provides:…); nothing -> []", pv.libraries[0].name === "AppleMIDI" && pv.header === "AppleMIDI.h" && pn.libraries.length === 0);
    let eh = null; try { await L.provides("../../etc/passwd"); } catch (e) { eh = e; } let en = null; try { L.install("rm -rf; x"); } catch (e) { en = e; }
    check("…a bad header / a bad library name = refused", eh && eh.status === 400 && en && en.status === 400);
    L.install("ArduinoJson"); let j = await wait();
    const cl = fs.readFileSync(calls, "utf8");
    check("⬇ install: the job - lib update-index once, then lib install ArduinoJson; done = the installed list", j.state === "done" && /"lib","update-index"/.test(cl) && /"lib","install","ArduinoJson"/.test(cl) && Array.isArray(j.result) && j.lines.some((l) => /ArduinoJson ready/.test(l)), j);
    fs.writeFileSync(calls, ""); L.install("ArduinoJson", "6.21.5"); j = await wait();
    check("…a version = Name@version; the index is not fetched twice", /"lib","install","ArduinoJson@6.21.5"/.test(fs.readFileSync(calls, "utf8")) && !/update-index/.test(fs.readFileSync(calls, "utf8")));
    L.install("Broken"); j = await wait();
    check("…a failing install = the job's error", j.state === "error" && /lib install Broken failed/.test(j.error));
    L.uninstall("Zeta"); j = await wait();
    check("🗑 uninstall: lib uninstall Zeta", j.state === "done" && /"lib","uninstall","Zeta"/.test(fs.readFileSync(calls, "utf8")));
    const ex = await L.exampleToSketch("Zeta", "Hello");
    check("⧉ an example as a new sketch: Hello/Hello.ino + cfg.h copied (not notes.txt); again = Hello_2", ex.name === "Hello" && ex.files.map((f) => f.name).join() === "Hello.ino,cfg.h" && (await L.exampleToSketch("Zeta", "Hello")).name === "Hello_2");
    A.create("Midi", "blank"); A.write("Midi", [{ name: "Midi.ino", text: "#include <AppleMIDI.h>\nvoid setup(){}\nvoid loop(){}\n" }]);
    A.compile("Midi", U, "freenove-s3-lite"); j = await wait();
    check("a compile missing AppleMIDI.h: result.missingHeaders = [AppleMIDI.h] (📚 offers it)", j.result.ok === false && j.result.missingHeaders.join() === "AppleMIDI.h", j.result);
    check("…lastBoard = the board that build used", A.lastBoard().fqbn === U && A.lastBoard().profile === "freenove-s3-lite");
    // ✨ Fix through a stand-in LLM
    A.create("Fixme", "blank"); A.write("Fixme", [{ name: "Fixme.ino", text: "void setup(){}\nvoid loop(){ oops(); }\n" }]);
    let asked = null;
    AI.setComplete(async (y) => { asked = y; return { ok: true, text: "WHY: oops() was not declared - replaced with a blink\nLIBRARIES: none\nFILE: Fixme.ino\n```cpp\nconst int LED_PIN = 2;\nvoid setup(){ pinMode(LED_PIN, OUTPUT); }\nvoid loop(){ digitalWrite(LED_PIN, !digitalRead(LED_PIN)); delay(500); }\n```" }; });
    await AI.fix("Fixme", { fqbn: U, profile: "freenove-s3-lite", problems: [{ file: "Fixme.ino", line: 2, col: 14, kind: "error", msg: "'oops' was not declared in this scope" }], log: "exit status 1" }); j = await wait();
    check("✨ Fix: the job asks the LLM with the board's facts, the installed libraries (Zeta) and the error; answers Fixme.ino + why; NOTHING written to the sketch",
      j.state === "done" && j.result.mode === "fix" && j.result.files[0].name === "Fixme.ino" && /LED_PIN = 2/.test(j.result.files[0].text) && /oops\(\) was not declared/.test(j.result.why)
      && /Freenove ESP32-S3 WROOM Lite/.test(asked.messages[1].content) && /Installed libraries: Zeta/.test(asked.messages[1].content) && /'oops' was not declared/.test(asked.messages[1].content)
      && /oops\(\)/.test(A.read("Fixme").files[0].text), j);
    AI.setComplete(async () => ({ ok: false, error: "no model loaded" }));
    await AI.write("Fixme", { fqbn: U, profile: "freenove-s3-lite", ask: "blink faster" }); j = await wait();
    check("✨ Write with no LLM: the job's error says to load a model", j.state === "error" && /no model loaded/.test(j.error) && /prompt docker/.test(j.error), j.error);
    let ew = null; try { await AI.write("Fixme", { ask: "  " }); } catch (e) { ew = e; }
    check("…✨ Write with nothing asked = refused", ew && ew.status === 400);
    // the chat's tools
    const v = await AT.TOOLS.arduino_verify.run({ sketch: "sketches/Fixme/Fixme.ino" });
    check("arduino_verify (the chat): a path given as sketches/Fixme/Fixme.ino = Fixme; built for the last board; the error as file:line text", v.ok === false && /Freenove S3 Lite/.test(v.board) && v.problems[0] === "Fixme.ino:2:14: error: 'oops' was not declared in this scope", v);
    const v2 = await AT.TOOLS.arduino_verify.run({ sketch: "Midi" });
    check("…missing headers named with what to do (📚)", v2.missingHeaders.join() === "AppleMIDI.h" && /📚/.test(v2.note));
    const fb = await AT.TOOLS.arduino_board.run({});
    check("arduino_board: the board's facts", /GPIO36 \(the OPI PSRAM\)/.test(fb.facts));
    check("the chat gets them only with 🧰 + arduino-cli (on() now true; risk local)", AT.on() === true && AT.TOOLS.arduino_verify.risk === "local" && AT.TOOLS.arduino_board.risk === "local");
  } finally { cfg.boards = was; AI.setComplete(null); fs.rmSync(T, { recursive: true, force: true }); }
  cfg.boards = { arduino_cli: "/nonexistent-cli" };
  try { check("…and not without arduino-cli", AT.on() === false); } finally { cfg.boards = was; }
  const RA = read("routes", "arduino.js"), EX = JSON.parse(read("ext", "codedock", "ext.json")), LA = read("lib", "llmAgent.js"), SV = read("misc", "server.js"), CD = read("ext", "codedock", "cdarduino.js");
  check("wiring: the libs + ai endpoints in routes/arduino.js; llmAgent adds the arduino tools with 🧰 + on(); cdlibs.js then cdsketchai.js after cdmonitor.js; 📚 / ✨ in the panel; the busy pill in startJob; nothing in server.js",
    ["/api/arduino/libs\"", "/api/arduino/libs/search", "/api/arduino/libs/provides", "/api/arduino/libs/install", "/api/arduino/libs/uninstall", "/api/arduino/libs/example", "/api/arduino/ai"].every((u) => RA.includes(u))
    && /o\.files && ARD\(\)\.on\(\) \? ARD\(\)\.TOOLS/.test(LA) && EX.scripts.join().includes("cdmonitor.js,cdlibs.js,cdsketchai.js")   /* 3.483.0: cdwiring.js + cdwiringui.js after them */ && /id="cdaLibsBtn"/.test(CD) && /id="cdaAiBtn"/.test(CD) && /B\.begin\(words\)/.test(CD) && !/arduinoLibs|arduinoAi/.test(SV));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
