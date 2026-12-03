#!/usr/bin/env node
/* bitGen Studio 3.161.0 against the RUNNING app (H3_URL): a chat turn reaches a stand-in LLM (an OpenAI-style server started here,
 * set as Settings ▸ LLM's external endpoint) with the PC's clock - read by Python (scripts/pc_now.py) - FIRST in the system message
 * and short on the end of the user's message; the saved chat keeps only what the user typed. Settings put back. */
"use strict";
const http = require("http");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (p, b) => (await fetch(URL_ + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })).json();
(async () => {
  let seen = null;
  const srv = http.createServer((req, res) => { let s = ""; req.on("data", (d) => { s += d; }); req.on("end", () => { try { seen = JSON.parse(s); } catch (e) { seen = { raw: s }; }
    const body = JSON.stringify({ choices: [{ message: { role: "assistant", content: "It is 2026." } }] }); res.writeHead(200, { "Content-Type": "application/json" }); res.end(body); }); });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  const port = srv.address().port, before = (await (await fetch(URL_ + "api/config")).json()).llm || {};
  try {
    await post("api/config", { llm: Object.assign({}, before, { external_url: `http://127.0.0.1:${port}/v1/chat/completions`, external_model: "stub" }) });
    await post("api/chat/new");
    const t0 = Date.now(), r = await post("api/chat", { text: "what year is it?", context: { gen_mode: "video", now: { ms: Date.now(), tz: "Australia/Brisbane", offset: 600 } } });
    const msgs = (seen && seen.messages) || [], sys = (msgs[0] || {}).content || "", last = msgs[msgs.length - 1] || {};
    const y = new Date().getFullYear();
    check("the stand-in LLM answered the turn", r && /2026/.test(String(r.reply || "")) && !r.error, r);
    check("the system message STARTS with the PC's clock line (read by Python) - the year said outright, trusted over training",
      new RegExp(`^NOW \\(read from the user's computer clock\\): \\w+day \\d{1,2} \\w+ ${y}, \\d{1,2}:\\d\\d [ap]m - .*\\(UTC[+-]\\d\\d:\\d\\d\\)\\. The current year is ${y}\\. `).test(sys) && /Your training data is older than this/.test(sys), sys.slice(0, 400));
    check("the user's message ends with the short clock note (what the model reads last)", last.role === "user" && /^what year is it\?\n\n\[My computer's clock: \w+day .* The year is \d{4}\.\]$/.test(last.content), last);
    const hist = await (await fetch(URL_ + "api/chat")).json();
    const saved = JSON.stringify(hist).includes("My computer's clock");
    check("the saved chat keeps only what the user typed (the clock note rides the copy sent)", !saved, Object.keys(hist || {}));
    check("it took one Python read (well under the 8 s limit)", Date.now() - t0 < 8000);
  } catch (e) { fail++; console.log("FAIL: threw " + (e.stack || e.message)); }
  await post("api/config", { llm: before }); srv.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
