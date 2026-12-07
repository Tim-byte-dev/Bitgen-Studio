#!/usr/bin/env node
/* bitGen Studio 3.185.0 in a REAL browser against the REAL Community server (`php -S`, SQLite): TESTERS.
 * Tim: "can we add tester as a category of user in the db, so i can be admin + tester and other testers can be assigned when
 * requested by them … update only versions verified working by a registered tester" + "i think 1 tester is ok to release".
 * Ann asks (⋯ ▸ 🧪 Testing), the admin makes her a tester; the status bar's 🧪 <version>?; ✓ Works = verified for everyone,
 * ✗ Broken holds it; the updater's channel follows (stable -> main); the admin's ⋯: testers, the version's tally and note,
 * Release now. Screenshot /tmp/tester3185.png. Harness: test-community713-ui.js's. */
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
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.185.0 testers browser test did not run"); process.exit(0); }
try { execSync("php -v", { stdio: "ignore" }); } catch { console.log("SKIP: no php here - the 3.185.0 testers browser test did not run"); process.exit(0); }
const URL0 = process.env.H3_URL || ("http://127.0.0.1:" + (process.env.H3_PORT || 8311) + "/");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
const post = async (u, b, tok) => { const r = await fetch(u, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, tok ? { Authorization: "Bearer " + tok } : {}), body: JSON.stringify(b || {}) }); return r.json(); };
(async () => {
  try { const r = await fetch(URL0); if (!r.ok) throw 0; } catch { console.log("SKIP: no studio at " + URL0 + " - the 3.185.0 testers browser test did not run"); process.exit(0); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bg-cm3185-")), port = await freePort(), MAIL = path.join(tmp, "mail.log"), DB = path.join(tmp, "c.db");
  const php = spawn("php", ["-S", "127.0.0.1:" + port, "-t", path.join(ROOT, "community")], { env: Object.assign({}, process.env, { BGC_POW_BITS: "0", BGC_DSN: "sqlite:" + DB, BGC_MAIL_LOG: MAIL, BGC_ADMINS: "boss", BGC_REGISTER_PER_HOUR: "100" }), stdio: "ignore" });
  const API = "http://127.0.0.1:" + port + "/api.php", A = (a) => API + "?a=" + a;
  const codeFor = (email) => { const m = fs.readFileSync(MAIL, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((x) => x.to === email).pop(); return m.text.match(/\b(\d{6})\b/)[1]; };
  for (let i = 0; i < 50; i++) { try { const j = await post(A("info")); if (j.ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
  const reg = async (h) => { const e = h + "@example.com"; const r = await post(A("register"), { handle: h, password: "pw-" + h + "-123", first_name: "F", last_name: "L", email: e }); await post(A("verify_email"), { code: codeFor(e) }, r.token); return r.token; };
  const boss = await reg("boss"); await reg("ann");
  const was = await (await fetch(URL0 + "api/community")).json();
  const ver = (await (await fetch(URL0 + "api/update/info")).json()).version;
  const b = await chromium.launch();
  const btnText = (p, t) => p.evaluate((t) => [...document.querySelectorAll("#cmBody button")].find((x) => x.textContent === t).click(), t);
  try {
    await post(URL0 + "api/community/url", { url: API }); await post(URL0 + "api/community/signout", {});
    let j = await post(URL0 + "api/community/join", { handle: "ann", password: "pw-ann-123", mode: "login", url: API });
    check("(the studio signs in to the test server as Ann)", j.ok !== false && !j.error, j);
    const p = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(URL0); await p.waitForFunction(() => window.H3Community && window.H3TesterBar && document.getElementById("tCm"), null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    check("not a tester: no 🧪 in the status bar", await p.evaluate(() => !document.getElementById("tTest")));
    const info0 = await (await fetch(URL0 + "api/update/info")).json();
    check("not a tester: the updater follows the verified versions (stable)", info0.channel === "verified" && info0.branch === "stable", info0);
    await p.evaluate(() => { if (!H3Community.isOpen()) H3Community.toggle(true); }); await p.waitForSelector("#cmMore", { timeout: 15000 });
    await p.click("#cmMore"); await p.waitForFunction(() => /🧪 Testing/.test(document.getElementById("cmBody").textContent));
    await btnText(p, "🧪 Ask to be a tester");
    await p.waitForSelector("#cmTesterAsked", { timeout: 10000 });
    check("⋯ ▸ 🧪 Testing ▸ Ask to be a tester: 'asked - an admin will answer'", /an admin will answer/.test(await p.textContent("#cmBody")));
    // the admin answers (over the API - the admin's own panel is checked below)
    j = await post(A("admin_tester"), { handle: "ann", tester: true }, boss);
    check("(the admin makes Ann a tester)", j.ok && j.tester === true, j);
    await p.evaluate(() => Promise.all([H3Community.refresh(), H3TesterBar.refresh()])); await p.waitForSelector("#tTest", { timeout: 15000 });
    const t0 = await p.evaluate(() => ({ txt: document.getElementById("tTest").textContent, ask: document.getElementById("tTest").classList.contains("ask"), prev: document.getElementById("tTest").previousElementSibling.id }));
    check("a tester: 🧪 <version>? after 💬 Community, lit (not answered yet)", t0.txt.replace(/ · \d+ open$/, "") === "🧪 " + ver + "?" && t0.ask && t0.prev === "tCm", t0);
    const info1 = await (await fetch(URL0 + "api/update/info")).json();
    check("…the updater follows main now (every new version)", info1.channel === "testing" && info1.branch === "main", info1);
    await p.click("#tTest"); await p.waitForSelector("#tbBox");
    check("the box: 'Does bitGen Studio <version> work?', ✓ Works, ✗ Broken, a note, 🐞", await p.evaluate((v) => document.querySelector("#tbBox h4").textContent === "🧪 Does bitGen Studio " + v + " work?" && !!document.getElementById("tbWorks") && !!document.getElementById("tbBroken") && !!document.getElementById("tbNote"), ver));
    await p.screenshot({ path: "/tmp/tester3185.png" });
    await p.fill("#tbNote", "rendered a clip, the Sketcher opens"); await p.click("#tbWorks");
    await p.waitForFunction(() => /goes to everyone/.test((document.getElementById("tbMsg") || {}).textContent || ""), null, { timeout: 10000 });
    const v1 = await (await fetch(A("verified"))).json();
    check("✓ Works: 'goes to everyone'; the server's verified (GET) = this version; the button shows 🧪 ✓", v1.verified && v1.verified.version === ver && (await p.textContent("#tTest")).replace(/ · \d+ open$/, "") === "🧪 ✓", v1);
    await p.fill("#tbNote", "the clip has no sound"); await p.click("#tbBroken");   // the box stays open after a verdict
    await p.waitForFunction(() => /held back/.test((document.getElementById("tbMsg") || {}).textContent || ""), null, { timeout: 10000 });
    const v2 = await (await fetch(A("verified"))).json();
    check("✗ Broken (changed her mind): 'held back'; nothing verified any more; 🧪 ✗", v2.verified === null && (await p.textContent("#tTest")).replace(/ · \d+ open$/, "") === "🧪 ✗", v2);
    await p.keyboard.press("Escape");
    // the admin's own panel
    await post(URL0 + "api/community/signout", {});
    j = await post(URL0 + "api/community/join", { handle: "boss", password: "pw-boss-123", mode: "login", url: API });
    await p.evaluate(() => H3Community.refresh()); await p.waitForSelector("#cmMore", { timeout: 15000 });
    await p.click("#cmMore"); await p.waitForSelector("#cmTesters [data-release]", { timeout: 15000 });
    const ad = await p.evaluate((v) => ({ rel: (document.querySelector('#cmTesters [data-release="' + v + '"]') || {}).textContent || "", testers: document.getElementById("cmTesters").textContent }), ver);
    check("the admin's ⋯: Testers (@ann, @boss (admin)); the version: ✓ 0 ✗ 1 and Ann's note", /@ann/.test(ad.testers) && /@boss \(admin\)/.test(ad.testers) && ad.rel.includes("✓ 0  ✗ 1") && /✗ @ann: the clip has no sound/.test(ad.rel), ad);
    await p.evaluate((v) => [...document.querySelectorAll('#cmTesters [data-release="' + v + '"] button')].find((x) => x.textContent === "Release now").click(), ver);
    await p.waitForFunction((v) => (document.querySelector("#cmTesters [data-verified]") || {}).getAttribute && document.querySelector("#cmTesters [data-verified]").getAttribute("data-verified") === v, ver, { timeout: 10000 });
    check("Release now (admin): everyone gets it - verified = this version", ((await (await fetch(A("verified"))).json()).verified || {}).version === ver);
    // 3.250.0 (Tim: "the testers tab in community only stays open for a few seconds and i didn't see a release button")
    await p.click("#cmTestBtn"); await p.waitForSelector("#cmTesters #cmRelVer", { timeout: 15000 });
    const b0 = await p.evaluate(() => ({ btn: document.getElementById("cmTestBtn").textContent, own: !!document.querySelector("#cmTesters [data-release-own], #cmTesters [data-release]") }));
    await p.waitForTimeout(9000);
    const b1 = await p.evaluate(() => ({ still: !!document.getElementById("cmRelVer"), view: (document.getElementById("cmTestBtn") || {}).className }));
    check("3.250.0: the head's 🧪 Releases (admin) opens Testers and releases with a Release now for any typed version - and it STAYS open through the polls", b0.btn === "🧪 Releases" && b0.own && b1.still, { b0, b1 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e && e.stack || e)); }
  finally { await post(URL0 + "api/community/signout", {}).catch(() => 0); await post(URL0 + "api/community/url", { url: was.url || "https://tigerart.com.au/bitgen-community/api.php" }).catch(() => 0); await b.close(); php.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
