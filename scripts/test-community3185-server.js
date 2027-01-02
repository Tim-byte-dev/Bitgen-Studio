#!/usr/bin/env node
/* bitGen Studio 3.185.0 - TESTERS AND VERIFIED RELEASES on the Community server, over real HTTP (`php -S`, SQLite).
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
if (spawnSync("php", ["-v"]).status !== 0) { console.log("SKIP: no php here - the 3.185.0 testers server test did not run"); process.exit(0); }
const DIR = path.join(__dirname, "..", "community");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "bgc3185-"));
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
  const boss = await join("boss"), ann = await join("ann"), bob = await join("bob");
  let r = await call("info");
  check("info: 3.185.0 or newer", /^(3\.(18[5-9]|19\d|[2-9]\d\d)|[4-9]\.)/.test(r.j.version), r.j);
  r = await fetch(BASE + "/api.php?a=verified"); let j = await r.json();
  check("verified works by GET (the GitHub job reads it), no sign-in: nothing verified yet", r.status === 200 && j.ok && j.verified === null, j);
  r = await call("me", {}, ann);
  check("me: a member is not a tester, has not asked; an admin is a tester", ok(r) && r.j.tester === false && r.j.tester_asked === false && (await call("me", {}, boss)).j.tester === true, r.j);

  // ---- asking, answering
  check("a member cannot say whether a version works", err(await call("release_verdict", { version: "3.185.0", works: true }, ann), 403, /tester/));
  check("…nor see the verdicts", err(await call("release_status", { version: "3.185.0" }, ann), 403));
  r = await call("tester_request", {}, ann);
  check("Ann asks to be a tester: asked", ok(r) && r.j.asked === true && r.j.tester === false && (await call("me", {}, ann)).j.tester_asked === true, r.j);
  check("a member cannot see the testers list / make testers", err(await call("admin_testers", {}, ann), 403) && err(await call("admin_tester", { handle: "ann", tester: true }, ann), 403));
  r = await call("admin_testers", {}, boss);
  check("the admin sees Ann's request (no testers yet; boss is an admin)", ok(r) && r.j.asked.map((x) => x.handle).join() === "ann" && r.j.testers.length === 0 && r.j.admins.includes("boss"), r.j);
  r = await call("admin_tester", { handle: "ann", tester: true }, boss);
  check("the admin makes Ann a tester: her request is answered", ok(r) && r.j.tester === true && (await call("admin_testers", {}, boss)).j.asked.length === 0, r.j);
  r = await call("me", {}, ann);
  check("…Ann is a tester now", r.j.tester === true && r.j.tester_asked === false, r.j);
  check("nobody by that name: 404", err(await call("admin_tester", { handle: "nobody", tester: true }, boss), 404));

  // ---- verdicts
  check("a bad version is refused", err(await call("release_verdict", { version: "latest", works: true }, ann), 400, /version/));
  r = await call("release_verdict", { version: "3.185.0", works: true, note: "renders fine" }, ann);
  check("Ann: 3.185.0 works -> verified (one tester's ✓ is enough)", ok(r) && r.j.release.ok === 1 && r.j.release.verified === true && r.j.verified.version === "3.185.0", r.j);
  j = await (await fetch(BASE + "/api.php?a=verified")).json();
  check("…verified (GET) = 3.185.0", j.verified && j.verified.version === "3.185.0" && /Z$/.test(j.verified.at), j);
  await call("release_verdict", { version: "3.186.0", works: true }, ann);
  r = await call("release_verdict", { version: "3.186.0", works: false, note: "the Sketcher will not open" }, boss);
  check("3.186.0: Ann ✓, the admin ✗ -> NOT verified (a ✗ holds it); verified stays 3.185.0", ok(r) && r.j.release.broken === 1 && r.j.release.verified === false && r.j.verified.version === "3.185.0", r.j);
  r = await call("release_verdict", { version: "3.186.0", works: true }, boss);
  check("…the admin changes their verdict to ✓ (the newest counts) -> 3.186.0 verified", r.j.release.broken === 0 && r.j.release.ok === 2 && r.j.verified.version === "3.186.0", r.j);
  r = await call("release_status", { version: "3.186.0" }, ann);
  check("release_status: the tally, my own verdict, the notes", ok(r) && r.j.release.mine === true && r.j.release.notes.length === 2, r.j);

  // ---- admin hold / promote / clear
  r = await call("admin_release", { version: "3.186.0", state: "hold" }, boss);
  check("the admin holds 3.186.0 back -> verified goes back to 3.185.0 (the GitHub job moves stable back)", ok(r) && r.j.release.state === "held" && r.j.verified.version === "3.185.0", r.j);
  r = await call("admin_release", { version: "3.187.0", state: "promote" }, boss);
  check("the admin promotes 3.187.0 (no verdicts - an urgent fix) -> verified 3.187.0", ok(r) && r.j.verified.version === "3.187.0", r.j);
  r = await call("admin_release", { version: "3.187.0", state: "clear" }, boss);
  check("…cleared: back to the testers (3.187.0 has none) -> 3.185.0 (3.186.0 still held)", ok(r) && r.j.verified.version === "3.185.0", r.j);
  check("a bad state / a member: refused", err(await call("admin_release", { version: "3.187.0", state: "ship" }, boss), 400) && err(await call("admin_release", { version: "3.187.0", state: "promote" }, ann), 403));
  check("versions sort as numbers (3.10.0 above 3.9.0, below 3.185.0)", (await (async () => { await call("admin_release", { version: "3.9.0", state: "promote" }, boss); await call("admin_release", { version: "3.10.0", state: "promote" }, boss); const x = await call("admin_testers", {}, boss); return x.j.releases.map((v) => v.version).join(); })()) === "3.186.0,3.185.0,3.10.0,3.9.0");
  r = await call("admin_testers", {}, boss);
  check("admin_testers: Ann is a tester; the recent versions newest first with their tallies (3.187.0 cleared with no verdicts = gone)", r.j.testers.map((t) => t.handle).join() === "ann" && r.j.releases[0].version === "3.186.0" && !r.j.releases.some((v) => v.version === "3.187.0") && r.j.releases.find((v) => v.version === "3.186.0").state === "held", r.j);
  r = await call("admin_tester", { handle: "ann", tester: false }, boss);
  check("the admin takes Ann off the testers", ok(r) && r.j.tester === false && (await call("me", {}, ann)).j.tester === false && err(await call("release_verdict", { version: "3.188.0", works: true }, ann), 403));
  check("Bob (never asked) stays a member", (await call("me", {}, bob)).j.tester === false);

  // ---- 3.605.0: signatures - an admin hands one in, anybody may read it, and it is the same one
  { const g = async (v) => { const x = await fetch(BASE + "/api.php?a=signature&v=" + v); return { s: x.status, j: await x.json() }; }, sig = { v: 1, version: "3.186.0", commit: "a".repeat(40), root: "b".repeat(64), at: 1798857538822, key: "0A1B2C3D", sig: "A".repeat(85) + "Q==" };
    check("a version nobody signed: 404", (await g("3.186.0")).s === 404); check("a member cannot hand a signature in", err(await call("admin_signature", { signature: sig }, bob), 403)); r = await call("admin_signature", { signature: sig }, boss); const back = await g("3.186.0"); check("the admin's is kept and given to anybody, letter for letter, line for line", ok(r) && back.s === 200 && JSON.stringify(back.j.signature) === JSON.stringify(sig), back);
    check("something else is refused (a wrong root, a time in words, a line end behind the version)", err(await call("admin_signature", { signature: Object.assign({}, sig, { root: "x" }) }, boss), 400) && err(await call("admin_signature", { signature: Object.assign({}, sig, { at: "now" }) }, boss), 400) && err(await call("admin_signature", { signature: Object.assign({}, sig, { version: "3.186.0\n" }) }, boss), 400) && (await g("../x")).s === 400); await call("admin_signature", { signature: Object.assign({}, sig, { at: sig.at + 5 }) }, boss); check("signed again: the newest counts", (await g("3.186.0")).j.signature.at === sig.at + 5); r = await call("admin_testers", {}, boss); check("the admin's list says which are signed", r.j.releases.find((v) => v.version === "3.186.0").signed === true); }

  // ---- an older database gains the columns + tables
  php.kill(); await sleep(300);
  const { DatabaseSync } = (() => { try { return require("node:sqlite"); } catch (e) { return {}; } })();
  if (DatabaseSync) {
    const d = new DatabaseSync(DB); d.exec("UPDATE bgc_meta SET v = '6' WHERE k = 'schema'"); d.exec("DROP TABLE bgc_verdicts"); d.exec("DROP TABLE bgc_releases"); d.close();
    await start({});
    r = await call("me", {}, bob); j = await (await fetch(BASE + "/api.php?a=verified")).json();
    check("a schema 6 database: upgraded at the next request (tables made again, schema 7 or newer - 3.365.0: 8)", ok(r) && j.ok && j.verified === null && (() => { const e = new DatabaseSync(DB); const v = e.prepare("SELECT v FROM bgc_meta WHERE k = 'schema'").get().v; e.close(); return Number(v) >= 7; })(), j);
  } else check("(node:sqlite not here - the upgrade check skipped)", true);
  php.kill();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + (e.stack || e)); if (php) php.kill(); process.exit(1); });
