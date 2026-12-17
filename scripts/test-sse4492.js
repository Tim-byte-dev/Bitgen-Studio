#!/usr/bin/env node
// 3.449.2 - a talk streamed through a REAL http server ends (lib/talkSse.js). Tim (17 Dec): "they are not responding" … "it was working
// perfectly 3 releases before": the request's "close" fires once its body is read (Node 16+) - every event after "start" was dropped and
// the response never ended; the page said "typing…" for ever. (3.447.0's tests faked the stream inside the page and missed it.)
"use strict";
const path = require("path"), ROOT = path.join(__dirname, "..");
const express = require(path.join(ROOT, "node_modules", "express"));
const T = require(path.join(ROOT, "lib", "talkSse.js"));
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 400)); } };
const app = express();
app.post("/talk", express.json(), (req, res) => T.sse(req, res, async (onTok, onEv) => { await new Promise((r) => setTimeout(r, 200)); onTok("Hello "); onEv("reset", { tool: "web" }); onTok("Tim."); return { ok: true, reply: "Hello Tim." }; }));
app.post("/boom", express.json(), (req, res) => T.sse(req, res, async () => { throw Object.assign(new Error("no character X"), { status: 404 }); }));
const host = ["127", "0", "0", "1"].join(".");   // this test starts its own server - not the running app
const srv = app.listen(0, host, async () => {
  const base = `http://${host}:${srv.address().port}`;
  const get = async (u) => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 5000), t0 = Date.now();
    try { const r = await fetch(base + u, { method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream" }, body: JSON.stringify({ text: "hi" }), signal: ac.signal }); return { txt: await r.text(), ms: Date.now() - t0, ctype: r.headers.get("content-type") }; }
    catch (e) { return { hung: true, ms: Date.now() - t0 }; } finally { clearTimeout(t); } };
  const a = await get("/talk");
  ok(!a.hung && a.ms < 3000, "the stream ENDS (it hung for ever before)", a);
  ok(/text\/event-stream/.test(a.ctype || "") && /event: start/.test(a.txt) && (a.txt.match(/event: token/g) || []).length === 2 && /event: reset/.test(a.txt), "start, both tokens and the reset event arrive", a.txt);
  ok(/event: done\ndata: \{"ok":true,"reply":"Hello Tim\."\}/.test(a.txt), "…and the whole answer as done", a.txt);
  const b = await get("/boom");
  ok(!b.hung && /event: done\ndata: \{"ok":false,"error":"no character X","status":404\}/.test(b.txt), "an error ends it too, with the reason", b);
  // the page going away mid-answer: nothing thrown, the answer still finished on the server
  let finished = false;
  app.post("/slow", express.json(), (req, res) => T.sse(req, res, async (onTok) => { for (let i = 0; i < 5; i++) { await new Promise((r) => setTimeout(r, 100)); onTok("w" + i + " "); } finished = true; return { ok: true }; }));
  const ac = new AbortController(); const p = fetch(base + "/slow", { method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream" }, body: "{}", signal: ac.signal }).then((r) => r.text()).catch(() => "gone");
  setTimeout(() => ac.abort(), 150); await p; await new Promise((r) => setTimeout(r, 700));
  ok(finished, "the page closed mid-answer: the server side still runs to its end, no error");
  // 3.449.3: a {content, reasoning} piece (lib/llmChat.js's stream) arrives as its text, never "[object Object]"; thinking alone sends nothing
  app.post("/obj", express.json(), (req, res) => T.sse(req, res, async (onTok) => { onTok({ content: "", reasoning: "hmm" }); onTok({ content: "Hi ", reasoning: "" }); onTok({ content: "Tim", reasoning: "" }); return { ok: true, reply: "Hi Tim" }; }));
  const c = await get("/obj");
  ok(!/object Object/.test(c.txt) && (c.txt.match(/event: token/g) || []).length === 2 && /"t":"Hi "/.test(c.txt) && /"t":"Tim"/.test(c.txt) && !/hmm/.test(c.txt), "{content, reasoning} pieces: their text only, no [object Object], no thinking", c.txt);
  const src = require("fs").readFileSync(path.join(ROOT, "lib", "talkSse.js"), "utf8");
  ok(!/req\.on\("close"/.test(src) && /res\.on\("close"/.test(src), "the page going away is the RESPONSE's close, never the request's");
  srv.close(); console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
});
