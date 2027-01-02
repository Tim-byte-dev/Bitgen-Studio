#!/usr/bin/env node
/* bitGen Studio 3.379.3: "FIND A RED SPORTSCAR" DOWNLOADS THE PICTURES ITS OWN SEARCH FOUND, AND THE TOOL LOOP CAN BE STOPPED (lib/llmAgent.js,
 * routes/webSearch.js POST /api/websearch/stop, ext/promptdock/ptweb.js ⏹ Stop).
 * Tim (14 Dec): "find a red sportscar" -> "The download into the project didn't take, so those are links" - "different sites, until i
 * click the abort button". The words name no picture, so every web_download was refused and the LLM went from site to site; the Abort
 * button only stops generations, so nothing stopped the loop. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const A = require(path.join(ROOT, "lib", "llmAgent.js"));
const call = (name, args) => "<tool>" + JSON.stringify(Object.assign({ name }, args)) + "</tool>";
const U = (k) => "https://img.example.org/red" + k + ".jpg";
// stand-in tools: the media search finds 6 pictures; downloads "work" (recorded); a page read is slow when asked
function tools(o) {
  const got = { dl: [], read: 0 };
  return { got, t: {
    web_media_search: { risk: "read", about: "pictures", args: { query: "q", kind: "k" }, async run(a, ctx) { ctx.mediaFound = new Set([1, 2, 3, 4, 5, 6].map(U)); ctx.mediaPages = {}; return { kind: "images", query: a.query, results: [1, 2, 3, 4, 5, 6].map((k) => ({ src: U(k), title: "Red car " + k, n: ctx.source("Red car " + k, U(k)) })) }; } },
    web_read: { risk: "read", about: "read", args: { url: "u" }, async run(a, ctx) { got.read++; if (o && o.slow) await new Promise((r) => setTimeout(r, o.slow)); return { url: a.url, title: "page", text: "x", n: ctx.source("page", a.url, true) }; } },
    web_download: { risk: "media", about: "download", args: { url: "u" }, async run(a, ctx) { got.dl.push(a.url); const r = { name: path.basename(a.url), kind: "image", size: 2048, url: a.url }; ctx.files.push(r); return r; } } } };
}
const msgs = (t) => [{ role: "system", content: "You help." }, { role: "user", content: t }];
(async () => {
  check("Tim's words name no picture (\"find a red sportscar\") - not a download ask by the old rule", !A.asksMedia(msgs("https://www.minimax.io/blog/mflashkv-open ... can we use this?, find a red sportscar")));
  // 1: its own media search's pictures are downloaded (4 at most), the answer lists them
  let T = tools(), said = [call("web_media_search", { query: "red sports car", kind: "images" }), ...[1, 2, 3, 4, 5].map((k) => call("web_download", { url: U(k) })), "Here are red sports cars."], k = 0;
  let out = await A.run(null, { tools: T.t, downloads: "/tmp/x", complete: async () => ({ ok: true, text: said[k++] || "done" }), messages: msgs("find a red sportscar") });
  check("the pictures ITS OWN web_media_search found are downloaded (4 of them) - the 5th is refused (4 a turn unasked)", T.got.dl.length === 4 && out.steps.filter((s) => s.tool === "web_download" && !s.ok).length === 1, { dl: T.got.dl, steps: out.steps.map((s) => s.tool + (s.ok ? "" : " ✗")) });
  check("…the answer lists them as downloaded (the chat shows them)", /Downloaded to web\/downloads/.test(out.text) && (out.files || []).length === 4, out.text);
  // 2: an address the search did not find is still refused when not asked
  T = tools(); said = [call("web_download", { url: "https://other.example.org/x.jpg" }), "ok"]; k = 0;
  out = await A.run(null, { tools: T.t, downloads: "/tmp/x", complete: async () => ({ ok: true, text: said[k++] || "done" }), messages: msgs("find a red sportscar") });
  check("an address the media search did NOT find: still refused unasked (nothing downloaded)", T.got.dl.length === 0 && out.steps[0] && !out.steps[0].ok, out.steps);
  // 3: refused twice -> told to answer now (no site after site)
  T = tools(); said = [call("web_download", { url: "https://a.example.org/1.jpg" }), call("web_download", { url: "https://b.example.org/2.jpg" }), call("web_read", { url: "https://c.example.org" }), call("web_read", { url: "https://d.example.org" }), "the answer"]; k = 0;
  const seenLast = []; out = await A.run(null, { tools: T.t, downloads: "/tmp/x", complete: async (o) => { seenLast.push(/That is the last tool call/.test(o.messages[o.messages.length - 1].content)); return { ok: true, text: said[k++] || "done" }; }, messages: msgs("find a red sportscar") });
  check("two refused downloads: the next reply is the last (told to answer) - no reads of more sites", out.steps.length === 2 && T.got.read === 0 && seenLast[2] === true, { steps: out.steps.length, read: T.got.read, seenLast });
  check("…and a tool call written anyway on that last reply is never shown as the answer", !/<tool>|<function=/.test(out.text), out.text);
  // 4: the time budget
  T = tools(); let n = 0; const sl = [];
  out = await A.run(null, { tools: T.t, budget: 1, complete: async (o) => { sl.push(/That is the last tool call/.test(o.messages[o.messages.length - 1].content)); await new Promise((r) => setTimeout(r, 5)); return { ok: true, text: n++ < 6 ? call("web_read", { url: "https://s" + n + ".example.org" }) : "done" }; }, messages: msgs("what is new") });
  check("a web-only turn past its time budget is told to answer (after its first step, not site after site)", T.got.read === 1 && sl[1] === true && out.ok, { read: T.got.read, sl });
  // 5: ⏹ Stop - in the middle of a slow page read
  T = tools({ slow: 4000 }); let stop = false; said = [call("web_search", { query: "x" })]; k = 0;
  T.t.web_search = { risk: "read", about: "s", args: { query: "q" }, async run(a, ctx) { setTimeout(() => { stop = true; }, 300); await new Promise((r) => setTimeout(r, 4000)); return { results: [] }; } };
  const s0 = Date.now();
  out = await A.run(null, { tools: T.t, stopped: () => stop, complete: async () => ({ ok: true, text: said[k++] || "done" }), messages: msgs("find a red sportscar") });
  check("⏹ Stop in the middle of a slow step: the turn ends at once (well under the step's 4 s), says Stopped", out.ok && out.stopped && /⏹ Stopped/.test(out.text) && Date.now() - s0 < 2500, { ms: Date.now() - s0, text: out.text });
  const R = read("routes", "webSearch.js"), PW = read("ext", "promptdock", "ptweb.js");
  check("the route: POST /api/websearch/stop stops the chat's turns; every turn has its own stop and passes stopped() (3.605.0)", /app\.post\("\/api\/websearch\/stop"/.test(R) && /const t = \{ stop: false, chat: !opts\.owner \}/.test(R) && /stopped: \(\) => t\.stop/.test(R));
  check("the page: a ⏹ Stop button on the \"…thinking\" line posts it", /ptStop/.test(PW) && /fetch\("\/api\/websearch\/stop", \{ method: "POST" \}\)/.test(PW));
  check("misc/server.js untouched", !/websearch\/stop|AUTO_MEDIA/.test(read("misc", "server.js")));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
