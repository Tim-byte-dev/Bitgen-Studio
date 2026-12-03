#!/usr/bin/env node
/* bitGen Studio 3.161.0 - THE PC'S CLOCK READ BY PYTHON FOR THE LLM (scripts/pc_now.py -> lib/sysClock.pcNow): the date, time,
 * UTC offset and zone name as the PC says it; the line FIRST in the chat's system message and short on the end of the user's
 * turn (the copy sent). Tim: "the llm thinks it was in 2023. can we use python to get the date and time from my pc and give it
 * to the llm". The running server: scripts/test-pt316100-server.js. */
"use strict";
const path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), SC = require(path.join(ROOT, "lib", "sysClock.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
(async () => {
  const py = process.platform === "win32" ? "python" : "python3";
  let j = null; try { j = JSON.parse(execFileSync(py, [path.join(ROOT, "scripts", "pc_now.py")], { env: Object.assign({}, process.env, { TZ: "Australia/Brisbane" }) }).toString()); } catch (e) { j = { error: String(e.message || e) }; }
  check("pc_now.py (standard library): the PC's clock as JSON - ms, 'Thursday 3 December 2026, 7:42 pm' style, offset +600 in Brisbane, the zone name, the year",
    j && Math.abs(j.ms - Date.now()) < 60000 && j.offset === 600 && /^[A-Z][a-z]+day \d{1,2} [A-Z][a-z]+ \d{4}, \d{1,2}:\d\d [ap]m$/.test(j.local) && j.year === new Date().getUTCFullYear() + (new Date().getUTCMonth() === 11 && new Date().getUTCDate() === 31 && new Date().getUTCHours() >= 14 ? 1 : 0) && typeof j.tzname === "string", j);
  SC._reset();
  let calls = 0; const out = JSON.stringify({ ms: 1796291000000, local: "x", iso: "y", offset: 600, tzname: "E. Australia Standard Time", year: 2026 });
  const pc = await SC.pcNow({ python: "py", run: async (exe, args) => { calls++; if (exe !== "py" || !/pc_now\.py$/.test(args[0])) throw new Error("wrong call"); return "noise\n" + out + "\n"; } });
  const again = await SC.pcNow({ run: async () => { calls++; return out; } });
  check("pcNow: runs the worker Python on scripts/pc_now.py, reads its last JSON line; cached 30 s (one run)", pc.from === "python" && pc.offset === 600 && pc.tzname === "E. Australia Standard Time" && again === pc && calls === 1, { pc, calls });
  SC._reset();
  const fb = await SC.pcNow({ run: async () => { throw new Error("python not found"); } });
  check("no Python / an error = Node's own clock (never throws)", fb.from === "node" && Number.isFinite(fb.offset), fb);
  const t = Date.UTC(2026, 11, 3, 9, 42), L = SC.line(t, { tz: "Asia/Bangkok" }, pc), S = SC.short(t, null, pc);
  check("the line uses the PC's clock (over the page's zone): 'NOW (read from the user's computer clock): Thursday 3 December 2026, 7:42 pm - E. Australia Standard Time (UTC+10:00). The current year is 2026.' + trust it over training",
    /^NOW \(read from the user's computer clock\): Thursday 3 December 2026, 7:42 pm - E\. Australia Standard Time \(UTC\+10:00\)\. The current year is 2026\. /.test(L) && /Your training data is older than this/.test(L) && /never say it is an earlier year/.test(L) && /added by the app, not typed by the user/.test(L), L);
  check("the short reminder for the end of the turn", S === "[My computer's clock: Thursday 3 December 2026, 7:42 pm, E. Australia Standard Time (UTC+10:00). The year is 2026.]", S);
  const late = SC.line(Date.UTC(2026, 11, 31, 14, 30), null, { offset: 600 });
  check("the year is the PC's local one (31 Dec 14:30 UTC = 1 January 2027 in UTC+10)", /Friday 1 January 2027/.test(late) && /The current year is 2027/.test(late), late);
  const fs = require("fs"), RI = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8"), AV = fs.readFileSync(path.join(ROOT, "lib", "appVoice.js"), "utf8");
  check("wired: /api/chat awaits sysClock.pcNow(), puts the line FIRST in the system message, the short one on the end of the last user message; the voice note uses the last Python read (and reads again)",
    /const SC = require\("\.\.\/lib\/sysClock"\), pcClock = await SC\.pcNow\(\), pageClock = b\.context && b\.context\.now;/.test(RI) && /content: SC\.line\(Date\.now\(\), pageClock, pcClock\) \+ "\\n\\n" \+ llmChat\.CHAT_SYSTEM/.test(RI)
    && /last\.content = String\(last\.content \|\| ""\) \+ "\\n\\n" \+ SC\.short\(Date\.now\(\), pageClock, pcClock\)/.test(RI) && /SC\.lastPc\(\)/.test(AV) && /SC\.pcNow\(\)\.catch/.test(AV));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
