#!/usr/bin/env node
/* bitGen Studio 3.185.0 - TESTERS AND VERIFIED RELEASES, the app's side (Node): the relayed actions, the gate's tester answer
 * (kept from any fresh "me"; cleared on sign-out), the status bar 🧪, the ⋯ sections, the Updates panel's channel, the docs'
 * clone line, the workflow + script there. (Server: test-community3185-server.js; the updater on real git:
 * test-updchannel3185.js; stable on a scratch repo: test-stablebranch3185.js; the page: test-tester3185-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const C = require(path.join(ROOT, "lib", "community.js")), AG = require(path.join(ROOT, "lib", "adminGate.js"));
check("the studio relays the tester actions (and only those new ones)", ["tester_request", "release_verdict", "release_status", "admin_testers", "admin_tester", "admin_release"].every((a) => C.ACTIONS.includes(a)) && !C.ACTIONS.includes("verified"));
AG.clear(); AG.note({ ok: true, admin: false, tester: true });
check("a fresh 'me' answer is kept: tester (not admin)", AG.isTester() === true && AG.isAdmin() === false);
AG.note({ ok: true, admin: true, tester: false });
check("…an admin is a tester too", AG.isTester() === true && AG.isAdmin() === true);
AG.note({ ok: false }); check("…a failed answer changes nothing", AG.isTester() === true);
AG.clear(); check("cleared (signed out / left): not a tester", AG.isTester() === false && AG.isAdmin() === false);
const LC = read("lib/community.js");
check("lib/community.js: every ok 'me' goes to the gate; sign-out and leave clear it", /if \(action === "me" && j\.ok\) \{ try \{ require\("\.\/adminGate"\)\.note\(j\)/.test(LC) && (LC.match(/require\("\.\/adminGate"\)\.clear\(\)/g) || []).length === 2);
const H = read("static/index.html"), TB = read("static/testerbar.js"), CM = read("static/community.js");
check("the page loads static/testerbar.js after community.js", H.indexOf('src="/static/testerbar.js"') > H.indexOf('src="/static/community.js"') && H.indexOf('src="/static/community.js"') > 0);
check("🧪: only for a tester (me.tester); after 💬 Community; lit until answered; ✓ Works / ✗ Broken send release_verdict with this version; 🐞 opens the bug report",
  /S\.tester = !!\(me && me\.ok && me\.tester\)/.test(TB) && /after\.after\(b\)/.test(TB) && /classList\.toggle\("ask", mine === null\)/.test(TB) && /call\("release_verdict", \{ version: S\.version, works, note/.test(TB) && /H3BugReport\.open\(\)/.test(TB));
check("⋯: 🧪 Testing (ask / asked / you are one); the admin's Testers and releases (Make a tester, No, Remove, Release now, Hold back, Leave to the testers)",
  /"🧪 Ask to be a tester"/.test(CM) && /cmTesterAsked/.test(CM) && /cmTesterOn/.test(CM) && /call\("admin_testers"\)/.test(CM) && ["Make a tester", "\"No\"", "Remove", "Release now", "Hold back", "Leave to the testers"].every((w) => CM.includes(w)));
const UP = read("static/updater.js"), RU = read("routes/updater.js");
check("Settings ▸ Updates: the channel (🧪 testing / ✓ verified only) and the 'go back' note; /api/update/info asks the gate first", /🧪 testing: every new version/.test(UP) && /✓ verified versions only/.test(UP) && /c\.back \?/.test(UP) && /testerNow\(3000\)/.test(RU));
check("the docs clone stable (the verified versions)", /git clone -b stable https:\/\/github\.com\/Tim-byte-dev\/Bitgen-Studio/.test(read("README.md")) && /git clone -b stable https:\/\/github\.com\/Tim-byte-dev\/Bitgen-Studio\.git/.test(read("docs/INSTALL.md")));
check("the workflow + its script are there; nothing in misc/server.js", fs.existsSync(path.join(ROOT, ".github", "workflows", "stable.yml")) && fs.existsSync(path.join(ROOT, "misc", "stable-branch.sh")) && !/adminGate|stable-branch|testerbar/.test(read("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
