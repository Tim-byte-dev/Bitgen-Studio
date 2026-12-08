#!/usr/bin/env node
/* bitGen Studio 3.268.0 - the 📝 sketch TABS' server side and rules: lib/arduino.js askOf (a file that still needs the user's values -
 * secrets.h's "your-network"), read() marks it, write() says what is left, removeFile (never the .ino, never outside the sketch),
 * routes/arduino.js /api/arduino/sketch/remove; cdarduino.js afterClose / fileNameOk / starter; the 🎹 template's secrets.h is marked. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const core = require("../lib/core.js"), A = require("../lib/arduino.js"), C = require("../ext/codedock/cdarduino.js"), PR = require("../lib/boardProfiles.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const SECRETS = PR.template("fns3-synthmidi").extra[0].text;
check("askOf: the 🎹 sketch's secrets.h as made = fill in WIFI_SSID, WIFI_PASS, OTA_PASS", A.askOf("secrets.h", SECRETS) === "fill in WIFI_SSID, WIFI_PASS, OTA_PASS", A.askOf("secrets.h", SECRETS));
check("…filled in = nothing to ask; one left = only that one", A.askOf("secrets.h", '#define WIFI_SSID "Home"\n#define WIFI_PASS "hunter22"\n#define OTA_PASS "k9!"\n') === null && A.askOf("secrets.h", '#define WIFI_SSID "Home"\n#define WIFI_PASS "your-password"\n') === "fill in WIFI_PASS");
check("…Arduino's own arduino_secrets.h (empty \"\" = to fill in, in a secret file only); YOUR_SSID / change-me / <your key> / xxx anywhere; a real value or an empty one elsewhere is fine",
  A.askOf("arduino_secrets.h", '#define SECRET_SSID ""\n#define SECRET_PASS ""\n') === "fill in SECRET_SSID, SECRET_PASS" && A.askOf("Wifi.ino", 'const char* ssid = "YOUR_SSID";\nconst char *password = "real";\n') === "fill in ssid"
  && A.askOf("cfg.h", '#define KEY "<your key>"\n#define T "xxxx"\n#define N ""\n#define OK "hello"\n') === "fill in KEY, T" && A.askOf("a.h", 'static const char HOST[] = "change me";\n') === "fill in HOST" && A.askOf("a.h", "// nothing\n") === null);
check("…a file marked <-- fill in by its writer", A.askOf("pins.h", "#define LED 2 // <-- fill in your pin\n") === "fill in the lines marked <-- fill in");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "tabs3268-")), cfg = core.getConfig(), was = cfg.boards;
cfg.boards = { sketch_dir: path.join(T, "sketches") };
try {
  const made = A.create("Synth1", "fns3-synthmidi");
  check("＋ New from the 🎹 template: read() marks secrets.h (ask), the .ino not", made.files.map((f) => f.name + ":" + (f.ask || "-")).join("|") === "Synth1.ino:-|secrets.h:fill in WIFI_SSID, WIFI_PASS, OTA_PASS", made.files.map((f) => [f.name, f.ask]));
  const w = A.write("Synth1", [{ name: "secrets.h", text: '#define WIFI_SSID "Home"\n#define WIFI_PASS "your-password"\n#define OTA_PASS "x7"\n' }, { name: "notes.h", text: "#pragma once\n" }]);
  check("write() says what is left to fill in, file by file", w.asks["secrets.h"] === "fill in WIFI_PASS" && w.asks["notes.h"] === null && A.read("Synth1").files.find((f) => f.name === "secrets.h").ask === "fill in WIFI_PASS", w.asks);
  const r = A.removeFile("Synth1", "notes.h");
  const errs = ["Synth1.ino", "../x.h", "nope.h", ".hidden.h", "a.txt"].map((f) => { try { A.removeFile("Synth1", f); return "ok"; } catch (e) { return e.status; } });
  check("removeFile: notes.h gone; never the .ino, a path, a missing file, a dotfile or not a sketch file (400 / 404)", r.removed === "notes.h" && !fs.existsSync(path.join(T, "sketches", "Synth1", "notes.h")) && fs.existsSync(path.join(T, "sketches", "Synth1", "Synth1.ino")) && errs.join() === "400,400,404,400,400", errs);
} finally { cfg.boards = was; fs.rmSync(T, { recursive: true, force: true }); }
check("afterClose: the tab after the shown one closes = the next (the last = the one before), one before it = one down, after it = the same, the only one = none",
  C.afterClose(3, 1, 1) === 1 && C.afterClose(3, 2, 2) === 1 && C.afterClose(3, 2, 0) === 1 && C.afterClose(3, 0, 2) === 0 && C.afterClose(1, 0, 0) === -1);
check("fileNameOk / starter: config.h, helpers.cpp, more.ino yes; a path, no ending, .txt no; .h starts with #pragma once, .cpp with Arduino.h",
  ["config.h", "helpers.cpp", "more.ino", "a_b-c.hpp"].every(C.fileNameOk) && !["../x.h", "x", "x.txt", ".x.h", "a b.h"].some(C.fileNameOk) && C.starter("x.h") === "#pragma once\n\n" && /Arduino\.h/.test(C.starter("x.cpp")) && C.starter("x.ino") === "");
const R = read("routes", "arduino.js"), J = read("ext", "codedock", "cdarduino.js"), D = read("ext", "codedock", "dock.html");
check("routes: POST /api/arduino/sketch/remove -> removeFile (never server.js)", /app\.post\("\/api\/arduino\/sketch\/remove", json, wrap\(\(b\) => A\.removeFile\(/.test(R) && !/sketch\/remove/.test(read("misc", "server.js")));
check("cdarduino.js: a tab row (✕, ＋, 📄, 🗑, the ✎ note), the tabs kept in h3.codedock.tabs, a new sketch opens on its file to fill in, ⬆ Upload asks while one is left",
  /id="cdaTabs"/.test(J) && /id="cdaAddFile"/.test(J) && /id="cdaMore"/.test(J) && /id="cdaDelFile"/.test(J) && /id="cdaAsk"/.test(J) && /TABS = "h3\.codedock\.tabs"/.test(J)
  && /openSketch\(name, \{ askFirst: true, quiet: true \}\)/.test(J) && /still needs your own values \(\$\{ask\.ask\}\) - upload anyway\?/.test(J) && /#codedock \.cdtabw\.dirty \.cdtab::after/.test(D) && /#codedock \.cdtabw\.ask \.cdtab::before/.test(D));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
