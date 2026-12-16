#!/usr/bin/env node
/* bitGen Studio — 3.406.0: PhoneLogPlugin.java (the bitGen app's 💬 texts + 📞 call log reader) compiles - against Android + Capacitor
 * stand-ins (scripts/fixtures/android-stubs, capacitor-stubs): the real Android SDK is not reachable where it was written. By hand (javac). */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
(() => {
  let jdk = ""; try { jdk = execFileSync("javac", ["-version"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { jdk = ""; }
  {
    let ok = null; const out = fs.mkdtempSync(path.join(os.tmpdir(), "bg406j-"));
    try { execFileSync("javac", ["-d", out, "-sourcepath", path.join(ROOT, "scripts/fixtures/android-stubs") + path.delimiter + path.join(ROOT, "scripts/fixtures/capacitor-stubs"), path.join(ROOT, "mobile/android/app/src/main/java/au/com/tigerart/bitgen/PhoneLogPlugin.java")], { stdio: "pipe" }); ok = true; }
    catch (e) { ok = e.code === "ENOENT" ? "nojdk" : false; if (ok === false) console.log(String(e.stderr || e).slice(0, 1500)); }
    finally { try { fs.rmSync(out, { recursive: true, force: true }); } catch (e) { /* fine */ } }
    if (ok === "nojdk") console.log("SKIP: no JDK here - PhoneLogPlugin.java not compiled");
    else check("PhoneLogPlugin.java compiles (against Android + Capacitor stand-ins - the real SDK is not reachable here)", ok === true);
  }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
