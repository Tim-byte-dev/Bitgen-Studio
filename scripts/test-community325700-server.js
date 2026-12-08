#!/usr/bin/env node
/* bitGen Studio — 3.257.0: an official note that REPLIES to a discussion (community/notes reply_to), over real HTTP (`php -S` on
 * community/, SQLite). Tim: "add this to the discussion on the website Updating issues ... Let users know clearing the cache after an
 * update solves the issue". The real note (updating-issues-cache.json) replies once in a member's "Updating issues" (any case), by
 * bitGen Studio (official), the reply counted; a higher rev updates the reply's text (no new post); a reply_to with no such
 * discussion starts one of that title. SKIP without php. */
"use strict";
const fs = require("fs");
const os = require("os");
const net = require("net");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
if (spawnSync("php", ["-v"]).status !== 0) { console.log("SKIP: no php here - the 2.721.0 pins / notes server test did not run"); process.exit(0); }
const DIR = path.join(__dirname, "..", "community");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "bgc3257-"));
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
  fs.mkdirSync(NOTES);
  await start({ BGC_NOTES_DIR: NOTES });
  const ann = await join("ann");
  let r = await call("forum_new", { category: "help", title: "updating issues", body: "After updating, the image editor docker is blank." }, ann);
  check("a member starts \"updating issues\" (help)", ok(r), r.j);
  r = await call("forum_list", {});
  const tid = r.j.topics.find((t) => t.title === "updating issues").id;
  const real = JSON.parse(fs.readFileSync(path.join(DIR, "notes", "updating-issues-cache.json"), "utf8"));
  fs.copyFileSync(path.join(DIR, "notes", "updating-issues-cache.json"), path.join(NOTES, "updating-issues-cache.json"));
  r = await call("forum_list", {});
  check("the real note (reply_to \"Updating issues\") starts no new discussion", ok(r) && r.j.total === 1 && r.j.topics[0].id === tid, r.j.topics);
  r = await call("forum_topic", { id: tid });
  check("…it is a REPLY in the member's discussion (the title matched without case), by bitGen Studio (official), its text the note's; the reply counted",
    ok(r) && r.j.posts.length === 2 && r.j.posts[1].author.official === true && r.j.posts[1].body === real.lines.join("\n") && /Ctrl\+Shift\+R/.test(r.j.posts[1].body) && r.j.posts[0].body.startsWith("After updating"), r.j);
  r = await call("forum_list", {});
  check("…the list counts it (1 reply) and posts it once", r.j.total === 1 && r.j.topics[0].replies === 1, r.j.topics);
  fs.writeFileSync(path.join(NOTES, "updating-issues-cache.json"), JSON.stringify(Object.assign({}, real, { rev: real.rev + 1, lines: ["updated text"] })));
  r = await call("forum_list", {}); r = await call("forum_topic", { id: tid });
  check("a higher rev: the reply's text updated, no new post, the member's post untouched", r.j.posts.length === 2 && r.j.posts[1].body === "updated text" && r.j.posts[0].body.startsWith("After updating"), r.j.posts);
  note("z-new.json", { key: "reply-elsewhere", rev: 1, category: "help", reply_to: "Nobody asked yet", lines: ["first words"] });
  r = await call("forum_list", {});
  const nt = r.j.topics.find((t) => t.title === "Nobody asked yet");
  check("a reply_to with no such discussion starts one of that title (by bitGen Studio)", ok(r) && !!nt && JSON.stringify(nt.author) === '{"official":true,"name":"bitGen Studio"}', r.j.topics);
  php.kill();
  check("the notes README documents reply_to", /reply_to/.test(fs.readFileSync(path.join(DIR, "notes", "README.md"), "utf8")));
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n${pass} passed, ${fail} failed`);
  console.log(fail ? "RESULT: FAIL" : "RESULT: PASS");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: " + (e && e.stack || e)); if (php) php.kill(); process.exit(1); });
