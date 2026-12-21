#!/usr/bin/env node
/* 3.491.0 - Tim (21 Dec): "kevin cancelled a job after 1 minute because the ai assistant wasn't responding, but the ai assistant was still
 * working". lib/agentTools.js ask waits for SILENCE: alive(id) (POST /api/agent/alive - the page every 15 s while it does an app action,
 * ext/promptdock/ptapp.js) starts the wait again; a chat's app actions get 5 minutes (routes/webSearch.js - was 60 s flat). */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const A = require(path.join(ROOT, "lib", "agentTools.js"));
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
(async () => {
  try {
    // the page keeps saying "still working" - the wait (300 ms here) never runs out while it does
    let r1 = null; A.ask({ kind: "app", action: { do: "editor_assist" } }, 300).then((r) => { r1 = r; });
    const id = A.asks().slice(-1)[0].id;
    for (let i = 0; i < 6; i++) { await sleep(150); A.alive(id); }
    check("still working: 900 ms of a 300 ms wait, kept alive every 150 ms - not given up", r1 === null);
    A.answer(id, true, false, { result: "the Assistant wrote it" });
    await sleep(20);
    check("…then its answer arrives - the job goes on with it", r1 && r1.ok === true && r1.result === "the Assistant wrote it", r1);
    // a page that goes quiet
    let r2 = null; A.ask({ kind: "app", action: { do: "editor_assist" } }, 200).then((r) => { r2 = r; });
    const id2 = A.asks().slice(-1)[0].id; await sleep(100); A.alive(id2);
    await sleep(400);
    check("a page that goes quiet for the whole wait is given up on - saying it was working, then went quiet", r2 && r2.ok === false && /went quiet/.test(r2.why), r2);
    check("alive on an ask that is gone: false", A.alive(id2) === false && A.alive("nope") === false);
    const W = fs.readFileSync(path.join(ROOT, "routes", "webSearch.js"), "utf8"), AG = fs.readFileSync(path.join(ROOT, "routes", "agent.js"), "utf8"), PA = fs.readFileSync(path.join(ROOT, "ext", "promptdock", "ptapp.js"), "utf8");
    check("a chat's app actions: 5 minutes (was 60 s); POST /api/agent/alive; the page beats every 15 s while it works and stops after",
      /o\.appRun = \(d\) => require\("\.\.\/lib\/agentTools"\)\.ask\(d, 5 \* 60000\)/.test(W) && !/ask\(d, 60000\)/.test(W) && /app\.post\("\/api\/agent\/alive"/.test(AG)
      && /setInterval\(\(\) => \{ post\("\/api\/agent\/alive", \{ id: a\.id \}\)/.test(PA) && /finally \{ root\.clearInterval\(beat\); \}/.test(PA));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
