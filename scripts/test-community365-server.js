#!/usr/bin/env node
/* bitGen Studio 3.365.0 - WHICH FEATURES WORK on the Community server (act_features.php), over real HTTP (`php -S`, SQLite): an admin's
 * confirmed 🔬 self-test (feature_report - admins only, ✗ needs a note, the newest per feature) and features_reported (no sign-in, GET
 * too - tigerart.com.au ▸ Features reads it); a schema 7 database upgraded to 8. SKIP without php. Harness: test-community3185-server.js's.
 * Tim: "get bitgen to do the tests automatically, show me the result of the tests it did and i confirm that it worked?" + "only make
 * visible to user admin". (Below: the 3.185.0 header the harness came with.)
 * 3.185.0 - TESTERS AND VERIFIED RELEASES on the Community server, over real HTTP (`php -S`, SQLite).
 * Tim: "can we add tester as a category of user in the db, so i can be admin + tester and other testers can be assigned when
 * requested by them … update only versions verified working by a registered tester" + "i think 1 tester is ok to release".
 * Asking / answering (tester_request, admin_testers, admin_tester), verdicts (release_verdict, release_status - the newest per
 * tester counts; one ✓ and no ✗ = verified), verified (GET, no sign-in - the repo's GitHub job), an admin's hold / promote /
 * clear, version order, a schema 6 database upgraded. SKIP without php. Harness: test-community723-server.js's. */
"use strict";
const fs = require("fs");
const os = require("os");
const net = require("net");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
if (spawnSync("php", ["-v"]).status !== 0) { console.log("SKIP: no php here - the 3.365.0 feature reports server test did not run"); process.exit(0); }
const DIR = path.join(__dirname, "..", "community");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "bgc365-"));
const MAIL = path.join(TMP, "mail.log"), DB = path.join(TMP, "c.db"), NOTES = path.join(TMP, "notes");
let BASE = "", php = null;
async function call(action, body, token) {
  const r = await fetch(BASE + "/api.php?a=" + action, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}), body: JSON.stringify(body || {}) });
  let j = null; try { j = await r.json(); } catch (e) { j = {}; }
  return { status: r.status, j };
}
const ok = (r) => r.status === 200 && r.j.ok === true;
const err = (r, s, re) => r.status === s && r.j.ok === false && (!re || re.test(r.j.error));
const codeFor = (email) => { const m = fs.readFileSync(MAIL, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((x) => x.to === email).pop(); return m.text.match(/\b(\d{6})\b/)[1]; };
const join = async (h) => { const e = h + "@example.com"; const r = await call("register", { handle: h, password: "pw-" + h + "-123", first_name: "F", last_name: "L", email: e }); await call("verify_email", { code: codeFor(e) }, r.j.token); return r.j.token; };
const note = (file, n) => fs.writeFileSync(path.join(NOTES, file), JSON.stringify(n));
async function start(env) {
  const port = await freePort();
  BASE = "http://127.0.0.1:" + port;
  php = spawn("php", ["-S", "127.0.0.1:" + port, "-t", DIR], { stdio: "ignore", env: Object.assign({}, process.env, { BGC_POW_BITS: "0", BGC_DSN: "sqlite:" + DB, BGC_ADMINS: "boss", BGC_REGISTER_PER_HOUR: "100", BGC_MAIL_LOG: MAIL, BITGEN_PRIVATE_DIR: path.join(TMP, "none") }, env) });
  for (let i = 0; i < 60; i++) { try { await fetch(BASE + "/api.php?a=info"); break; } catch (e) { await sleep(100); } }
}


(async () => {
  await start({});
  const boss = await join("boss"), ann = await join("ann");
  let r = await call("info");
  check("info: 3.365.0 or newer", /^(3\.(36[5-9]|3[7-9]\d|[4-9]\d\d)|[4-9]\.)/.test(r.j.version), r.j);
  r = await fetch(BASE + "/api.php?a=features_reported"); let j = await r.json();
  check("features_reported works by GET with no sign-in: nothing reported yet", r.status === 200 && j.ok && Array.isArray(j.reports) && j.reports.length === 0, j);
  check("a member cannot report a feature (admins only)", err(await call("feature_report", { feature: "📅 Staff calendar from a spreadsheet", version: "3.361.0", works: true }, ann), 403));
  check("signed out cannot either", err(await call("feature_report", { feature: "📅 Staff calendar from a spreadsheet", version: "3.361.0", works: true }), 401));
  check("✗ needs a note; a bad version is refused", err(await call("feature_report", { feature: "x feature", version: "3.361.0", works: false }, boss), 400, /note/) && err(await call("feature_report", { feature: "x feature", version: "3.361", works: true }, boss), 400));
  r = await call("feature_report", { feature: "📅 Staff calendar from a spreadsheet", version: "3.361.0", works: true, item: "roster-month", note: "self-test passed 7 checks" }, boss);
  check("the admin's ✓: kept - state works, by bitGen self-test, the day", ok(r) && r.j.report.state === "works" && r.j.report.by === "bitGen self-test" && /^\d{4}-\d\d-\d\d$/.test(r.j.report.on) && r.j.report.item === "roster-month", r.j);
  await sleep(5);
  r = await call("feature_report", { feature: "✏ Edit in the LLM chat wherever it is opened", version: "3.364.0", works: false, item: "llmchat-edit", note: "it opened as General" }, boss);
  check("…a ✗ with a note: state problem", ok(r) && r.j.report.state === "problem" && r.j.report.note === "it opened as General", r.j);
  await sleep(5);
  await call("feature_report", { feature: "📅 Staff calendar from a spreadsheet", version: "3.362.0", works: false, item: "roster-week", note: "the week page was blank" }, boss);
  j = await (await fetch(BASE + "/api.php?a=features_reported")).json();
  const cal = j.reports.filter((x) => x.feature === "📅 Staff calendar from a spreadsheet");
  check("features_reported: the newest answer per feature (the calendar's later ✗ replaced its ✓), newest first", j.ok && j.reports.length === 2 && cal.length === 1 && cal[0].state === "problem" && cal[0].version === "3.362.0" && j.reports[0].feature === "📅 Staff calendar from a spreadsheet", j.reports);
  r = await call("features_reported", {});
  check("…by POST too, no sign-in", ok(r) && r.j.reports.length === 2);
  php.kill(); await sleep(300);
  const { DatabaseSync } = (() => { try { return require("node:sqlite"); } catch (e) { return {}; } })();
  if (DatabaseSync) {
    const d = new DatabaseSync(DB); d.exec("UPDATE bgc_meta SET v = '7' WHERE k = 'schema'"); d.exec("DROP TABLE bgc_feature_reports"); d.close();
    await start({});
    j = await (await fetch(BASE + "/api.php?a=features_reported")).json();
    check("a schema 7 database: upgraded at the next request (bgc_feature_reports made, schema 8), nothing reported", j.ok && j.reports.length === 0 && (() => { const e = new DatabaseSync(DB); const v = e.prepare("SELECT v FROM bgc_meta WHERE k = 'schema'").get().v; e.close(); return v === "8"; })(), j);
  } else check("(node:sqlite not here - the upgrade check skipped)", true);
  php.kill();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + (e.stack || e)); if (php) php.kill(); process.exit(1); });
