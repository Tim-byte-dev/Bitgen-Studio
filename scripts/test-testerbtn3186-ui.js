#!/usr/bin/env node
/* bitGen Studio 3.186.0 in a REAL browser against the REAL Community server (`php -S`, SQLite): 🧪 TESTER NEXT TO A USER.
 * Tim: "add a button next to user caller tester". The admin finds Ann (👥 Find) - 🧪 Tester after her name; a click makes her a
 * tester without her asking (the server says so), the button turns 🧪 Tester ✓; again = not a tester. Another admin shows
 * "🧪 admin" (no button). Not an admin: no 🧪 next to anyone. Screenshot /tmp/testerbtn3186.png. Harness: test-tester3185-ui.js's. */
"use strict";
const fs = require("fs");
const os = require("os");
const net = require("net");
const path = require("path");
const { execSync, spawn, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.186.0 tester-button browser test did not run"); process.exit(0); }
try { execSync("php -v", { stdio: "ignore" }); } catch { console.log("SKIP: no php here - the 3.186.0 tester-button browser test did not run"); process.exit(0); }
const URL0 = process.env.H3_URL || ("http://127.0.0.1:" + (process.env.H3_PORT || 8311) + "/");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
const post = async (u, b, tok) => { const r = await fetch(u, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, tok ? { Authorization: "Bearer " + tok } : {}), body: JSON.stringify(b || {}) }); return r.json(); };
(async () => {
  try { const r = await fetch(URL0); if (!r.ok) throw 0; } catch { console.log("SKIP: no studio at " + URL0 + " - the 3.186.0 tester-button browser test did not run"); process.exit(0); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bg-cm3186-")), port = await freePort(), MAIL = path.join(tmp, "mail.log"), DB = path.join(tmp, "c.db");
  const php = spawn("php", ["-S", "127.0.0.1:" + port, "-t", path.join(ROOT, "community")], { env: Object.assign({}, process.env, { BGC_POW_BITS: "0", BGC_DSN: "sqlite:" + DB, BGC_MAIL_LOG: MAIL, BGC_ADMINS: "boss,root", BGC_REGISTER_PER_HOUR: "100" }), stdio: "ignore" });
  const API = "http://127.0.0.1:" + port + "/api.php", A = (a) => API + "?a=" + a;
  const codeFor = (email) => { const m = fs.readFileSync(MAIL, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((x) => x.to === email).pop(); return m.text.match(/\b(\d{6})\b/)[1]; };
  for (let i = 0; i < 50; i++) { try { const j = await post(A("info")); if (j.ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
  const reg = async (h) => { const e = h + "@example.com"; const r = await post(A("register"), { handle: h, password: "pw-" + h + "-123", first_name: "F", last_name: "L", email: e }); await post(A("verify_email"), { code: codeFor(e) }, r.token); return r.token; };
  const boss = await reg("boss"); await reg("ann"); await reg("root");
  const was = await (await fetch(URL0 + "api/community")).json();
  const b = await chromium.launch();
  const tst = (p, h) => p.evaluate((h) => { const x = document.querySelector('#cmFound [data-testerbtn="' + h + '"]'); return x ? { tag: x.tagName, txt: x.textContent } : null; }, h);
  const findIt = async (p, q) => { await p.fill("#cmFind", q); await p.press("#cmFind", "Enter"); try { await p.waitForSelector('#cmFound [data-handle="' + q + '"]', { timeout: 10000 }); } catch (e) { throw new Error("find " + q + ": " + (await p.evaluate(() => document.getElementById("cmBody").innerText + " | " + ((document.getElementById("cmMsg") || {}).textContent || "")))); } };
  const isTester = async (h) => { const j = await post(A("admin_testers"), {}, boss); return (j.testers || []).some((t) => t.handle === h); };
  try {
    await post(URL0 + "api/community/url", { url: API }); await post(URL0 + "api/community/signout", {});
    let j = await post(URL0 + "api/community/join", { handle: "boss", password: "pw-boss-123", mode: "login", url: API });
    check("(the studio signs in to the test server as the admin)", j.ok !== false && !j.error, j);
    const p = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(URL0); await p.waitForFunction(() => window.H3Community && document.getElementById("tCm"), null, { timeout: 30000 });
    await p.evaluate(() => { if (!H3Community.isOpen()) H3Community.toggle(true); }); await p.waitForSelector("#cmMore", { timeout: 15000 });
    await p.evaluate(() => H3Community.show("friends")); await p.waitForSelector("#cmFind", { timeout: 10000 });
    await findIt(p, "ann");
    check("admin ▸ Find ann: '🧪 Tester' after her name (a button)", JSON.stringify(await tst(p, "ann")) === JSON.stringify({ tag: "BUTTON", txt: "🧪 Tester" }), await tst(p, "ann"));
    await p.screenshot({ path: "/tmp/testerbtn3186.png" });
    await p.click('#cmFound [data-testerbtn="ann"]');
    await p.waitForFunction(() => ((document.querySelector('#cmFound [data-testerbtn="ann"]') || {}).textContent || "") === "🧪 Tester ✓", null, { timeout: 10000 });
    check("a click: Ann is a tester on the server (she never asked); the button says 🧪 Tester ✓", await isTester("ann"));
    await p.click('#cmFound [data-testerbtn="ann"]');
    await p.waitForFunction(() => ((document.querySelector('#cmFound [data-testerbtn="ann"]') || {}).textContent || "") === "🧪 Tester", null, { timeout: 10000 });
    check("again: not a tester any more; the button says 🧪 Tester", !(await isTester("ann")));
    await findIt(p, "root");
    check("another admin: '🧪 admin' (no button - an admin is a tester already)", JSON.stringify(await tst(p, "root")) === JSON.stringify({ tag: "SPAN", txt: "🧪 admin" }), await tst(p, "root"));
    // not an admin: nothing
    await post(URL0 + "api/community/signout", {});
    j = await post(URL0 + "api/community/join", { handle: "ann", password: "pw-ann-123", mode: "login", url: API });
    await p.evaluate(() => H3Community.refresh()); await p.waitForSelector("#cmMore", { timeout: 15000 });
    await p.evaluate(() => H3Community.show("friends")); await p.waitForSelector("#cmFind", { timeout: 10000 });
    await findIt(p, "root");
    check("not an admin (Ann): no 🧪 next to anyone", !(await p.evaluate(() => document.querySelector("#cmFound [data-testerbtn]"))));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e && e.stack || e)); }
  finally { await post(URL0 + "api/community/signout", {}).catch(() => 0); await post(URL0 + "api/community/url", { url: was.url || "https://tigerart.com.au/bitgen-community/api.php" }).catch(() => 0); await b.close(); php.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
