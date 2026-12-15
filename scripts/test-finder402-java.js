#!/usr/bin/env node
/* bitGen Studio — 3.402.0: 📟 THE bitGen FINDER APP'S OWN JAVA (mobile-finder/ RelayBox, Json, Link - the parts that need no Android)
 * compiled with javac and run against the PC's side: a request Java sealed is opened by lib/relayBox.js and the PC's sealed answer is
 * opened in Java (wrong key / wrong direction refused); its JSON reader on the PC's answers; then, with the studio running
 * (127.0.0.1:8311 - H3_URL), the app's own Link pairs with a code made on the PC, checks in, is rung by the PC, sees it, and STOPs.
 * Needs javac (a JDK) - not part of ci-units (it runs programs). The Android parts are checked by compiling - see START-HERE-3.402.0. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawn } = require("child_process");
const ROOT = path.join(__dirname, "..");
const URL_ = (process.env.H3_URL || "http://127.0.0.1:8311").replace(/\/$/, "");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const B = require(path.join(ROOT, "lib", "relayBox.js"));
const SRC = path.join(ROOT, "mobile-finder", "app", "src", "main", "java", "au", "com", "tigerart", "bitgen", "finder");
(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "finderjava-"));
  let made = "";
  try {
    try { execFileSync("javac", ["--release", "17", "-d", out, ...["RelayBox", "Json", "Link"].map((n) => path.join(SRC, n + ".java")), path.join(__dirname, "fixtures", "FinderCheck.java")], { stdio: "pipe" }); }
    catch (e) { console.log("FAIL: javac: " + String(e.stderr || e.message).slice(0, 600)); fail++; throw new Error("no javac"); }
    // the Android parts too - against API stand-ins with the real signatures (scripts/fixtures/android-stubs - no Android SDK here)
    const stubs = [], walk = (d) => { for (const f of fs.readdirSync(d)) { const q = path.join(d, f); if (fs.statSync(q).isDirectory()) walk(q); else if (q.endsWith(".java")) stubs.push(q); } };
    walk(path.join(__dirname, "fixtures", "android-stubs")); const appSrc = fs.readdirSync(SRC).filter((f) => f.endsWith(".java")).map((f) => path.join(SRC, f));
    const out2 = fs.mkdtempSync(path.join(os.tmpdir(), "finderandroid-"));
    let aerr = ""; try { execFileSync("javac", ["--release", "17", "-Xlint:none", "-d", out2, ...stubs, ...appSrc], { stdio: "pipe" }); } catch (e) { aerr = String(e.stderr || e.message).replace(/Picked up[^\n]*\n/g, "").slice(0, 900); }
    const classes = fs.existsSync(path.join(out2, "au", "com", "tigerart", "bitgen", "finder")) ? fs.readdirSync(path.join(out2, "au", "com", "tigerart", "bitgen", "finder")) : [];
    check("every class of the app (" + appSrc.length + " files) compiles against the Android stand-ins - MainActivity, FinderService, Ringer, RingActivity …", !aerr && ["MainActivity.class", "FinderService.class", "Ringer.class", "RingActivity.class", "BootReceiver.class", "StopReceiver.class", "Store.class"].every((c) => classes.includes(c)), aerr || classes);
    fs.rmSync(out2, { recursive: true, force: true });
    const java = (...a) => execFileSync("java", ["-cp", out, "au.com.tigerart.bitgen.finder.FinderCheck", ...a], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
    const key = B.newKey();
    const box = Buffer.from(java("seal", key, "/api/phone/finder3/here", '{"lat":-35.28}'), "base64");
    const u = B.unpack(B.open(key, B.AAD_REQ, box));
    check("Java seals a request -> the PC's lib/relayBox.js opens it: head {v 1, n, t now, m POST, p, h}, the body", u && u.head.v === 1 && /^[A-Za-z0-9_-]{22}$/.test(u.head.n) && Math.abs(u.head.t - Date.now()) < 10000 && u.head.m === "POST" && u.head.p === "/api/phone/finder3/here" && u.body.toString() === '{"lat":-35.28}' && !B.fresh(u.head, Date.now(), null), u && u.head);
    const rep = B.seal(key, B.AAD_RES, B.pack({ v: 1, n: "abcdefghijklmnop", s: 200, h: { "content-type": "application/json" } }, Buffer.from('{"ring":true,"every":5}'))).toString("base64");
    const o = java("open", key, rep).split("\n");
    check("the PC seals an answer -> Java opens it (head + body); a wrong key or the request direction's AAD: refused", JSON.parse(o[0]).s === 200 && o[1] === '{"ring":true,"every":5}' && o[2] === "wrongkey=true" && o[3] === "wrongaad=true", o);
    const js = java("json", '{"ring":true,"every":5,"sharing":true,"trail":[1,2,{"a":[3]}],"away":{"mode":"relay","url":"https://tigerart.com.au/bitgen-community/relay.php","id":"pc_9"},"x":null}');
    check("Json reads the PC's answers (an array skipped, a nested object read); Json.str escapes", js === 'ring=true every=5 mode=relay url=https://tigerart.com.au/bitgen-community/relay.php err= str="a\\"b\\\\c\\n\\u0001"', js);
    // live
    let up = false; try { up = (await fetch(URL_ + "/")).ok; } catch (e) { up = false; }
    if (!up) { console.log("FAIL: no studio at " + URL_ + " - start it for the live part"); fail++; }
    else {
      const c = await (await fetch(URL_ + "/api/phone/finder/new", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Java finder" }) })).json();
      made = c.id;
      const host = new URL(URL_).host, p = spawn("java", ["-cp", out, "au.com.tigerart.bitgen.finder.FinderCheck", "live", host, c.code]);
      let txt = ""; p.stdout.on("data", (d) => { txt += d; }); p.stderr.on("data", (d) => { txt += d; });
      for (let i = 0; i < 100 && !/WAIT/.test(txt) && p.exitCode == null; i++) await new Promise((r) => setTimeout(r, 100));
      const v1 = await (await fetch(URL_ + "/api/phone?since=1")).json(), d1 = (v1.devices || []).find((d) => d.id === c.id);
      check("live: the app's Link pairs with the PC's code (its id, a 43-char secret, a 32-byte relay key) and checks in: 200 on the Wi-Fi, not ringing, every 60 s", new RegExp("claimed=" + c.id + " secret=43 rk=32").test(txt) && /here1=200 via=wifi ring=false every=60/.test(txt), txt);
      check("…the PC's 📱 docker sees it: a finder, its position and battery", d1 && d1.kind === "finder" && Math.abs(d1.last.lat + 35.2809) < 1e-9 && d1.last.battery === 64, d1);
      await fetch(URL_ + "/api/phone/" + c.id + "/ring", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on: true }) });
      p.stdin.write("\n");
      await new Promise((r) => p.on("close", r));
      const v2 = await (await fetch(URL_ + "/api/phone?since=1")).json(), d2 = (v2.devices || []).find((d) => d.id === c.id);
      check("🔔 rung from the PC: its next check-in says ring (every 5 s); its STOP turns the PC's ring off", /here2=200 ring=true every=5/.test(txt) && /stop=200/.test(txt) && d2 && d2.ring.on === false, txt);
    }
  } catch (e) { if (!/no javac/.test(e.message)) { fail++; console.log("FAIL: crashed " + (e.stack || e)); } }
  if (made) { try { await fetch(URL_ + "/api/phone/" + made, { method: "DELETE" }); } catch (e) { /* gone */ } }
  fs.rmSync(out, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
