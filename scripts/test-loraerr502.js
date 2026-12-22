#!/usr/bin/env node
/* bitGen Studio 3.500.1 - Tim (22 Dec): "lora still doesn't start training - EBADF: bad file descriptor, write". Not reproducible here (no
 * Windows), so ▶ Start says WHERE a system error happened (routes/loraTrain.js: the first app frame of its stack + its syscall / path), and
 * the steps that must not block a start (the trigger word into captions, lib/trainRun.js prepare) become notes instead. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
(async () => {
  const routes = {}, app = { get: (p, ...h) => { routes["GET " + p] = h[h.length - 1]; }, post: (p, ...h) => { routes["POST " + p] = h[h.length - 1]; }, delete: () => {}, use: () => {} };
  const LT = require(path.join(ROOT, "lib", "loraTrain.js")), s0 = LT.start;
  const call = () => new Promise((ok) => routes["POST /api/loratrain/start/:name"]({ params: { name: "x" }, query: {}, body: {} }, { status: (c) => ({ json: (j) => ok({ c, j }) }), json: (j) => ok({ c: 200, j }) }));
  const ce = console.error; console.error = () => {};
  try {
    require(path.join(ROOT, "routes", "loraTrain.js")).mount(app);
    LT.start = () => { const e = new Error("EBADF: bad file descriptor, write"); e.code = "EBADF"; e.syscall = "write"; e.stack = "Error: EBADF\n    at writeSync (node:fs:900:3)\n    at prepare (E:\\Bitgen-Studio\\lib\\trainRun.js:88:6)\n    at start (E:\\Bitgen-Studio\\lib\\loraTrain.js:350:9)"; throw e; };
    const a = await call();
    check("a system error (no status): the reply says where - the first app frame and its syscall", a.c === 500 && a.j.error === "EBADF: bad file descriptor, write (at lib/trainRun.js:88, write)", a);
    LT.start = () => { const e = new Error("the dataset is empty - add pictures first"); e.status = 400; throw e; };
    const b = await call();
    check("…one of ours (with a status): as it was, no location", b.c === 400 && b.j.error === "the dataset is empty - add pictures first", b);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally { LT.start = s0; console.error = ce; }
  const src = fs.readFileSync(path.join(ROOT, "lib", "loraTrain.js"), "utf8");
  check("▶ Start: the run check (trainRun.prepare) and the trigger word in captions cannot block a start - they become the job's notes",
    /let prep; try \{ prep = require\("\.\/trainRun"\)\.prepare\(/.test(src) && /try \{ setCaption\(n, im\.file, c\); \} catch \(e\) \{ soft\.push\(/.test(src) && /prep\.notes = soft\.concat\(prep\.notes\);/.test(src));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
