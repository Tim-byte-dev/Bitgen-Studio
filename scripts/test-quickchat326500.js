#!/usr/bin/env node
/* bitGen Studio 3.265.0 - ✨ the quick prompt: lib/llmChat.js streaming (sseLines, readStream -> the same body a plain call gives, a
 * reasoning model's thinking kept apart), lib/quickChat.js (its own conversation per docker, the docker's own note to the LLM, the
 * user's words kept when the LLM fails, 🆕 keeps the old one), routes/quickChat.js streaming JSON lines over real HTTP (the tokens
 * arrive BEFORE the reply is finished), the page's pure helpers (static/quickchat.js), the wiring (Ctrl+Space, the h3:generated
 * event, H3Multi.dropAt(sec, list), H3PicScene.open(pick), floats.quickprompt). */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const core = require("../lib/core.js"), LC = require("../lib/llmChat.js"), Q = require("../lib/quickChat.js"), QP = require("../static/quickchat.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  // ---- llmChat streaming ----
  const a = LC.sseLines("", 'data: {"x":1}\n\ndata: [DONE]\ndata: {"y"'), b = LC.sseLines(a.rest, ':2}\n');
  check("sseLines: whole data lines out, the unfinished one kept for the next chunk", a.data.join("|") === '{"x":1}|[DONE]' && a.rest === 'data: {"y"' && b.data[0] === '{"y":2}');
  const chunks = ['data: {"choices":[{"delta":{"reasoning_content":"hmm "}}]}\n\n', 'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\ndata: {"choices":[{"de', 'lta":{"content":"lo!"},"finish_reason":"stop"}],"usage":{"prompt_tokens":5,"completion_tokens":3}}\n\n', "data: [DONE]\n\n"];
  const enc = new TextEncoder(), toks = [];
  const fakeRes = { body: { getReader: () => { let i = 0; return { read: async () => (i < chunks.length ? { done: false, value: enc.encode(chunks[i++]) } : { done: true }) }; } } };
  const body = await LC.readStream(fakeRes, (d) => toks.push(d));
  const rr = LC.readReply(body);
  check("readStream: each piece to onToken (the thinking apart), a line split over two chunks joined; readReply gives 'Hello!' as a plain call would",
    toks.map((t) => t.content).join("") === "Hello!" && toks[0].reasoning === "hmm " && body.choices[0].finish_reason === "stop" && body.usage.completion_tokens === 3 && rr.ok && rr.text === "Hello!", { toks, body, rr });
  const LCs = read("lib", "llmChat.js");
  check("complete(): stream: true only with onToken and no remote; a JSON answer read as before", /const streaming = typeof opts\.onToken === "function" && !remote;/.test(LCs) && /\.\.\.\(streaming \? \{ stream: true \} : \{\}\)/.test(LCs) && /streaming && !\/json\/i\.test\(ctype\) \? await readStream/.test(LCs));
  // ---- lib/quickChat.js ----
  const qdir = path.join(core.pDir("chat"), "quick"), had = fs.existsSync(qdir) ? fs.readdirSync(qdir) : null;
  const bak = path.join(core.pDir("chat"), "quick.__bak3265"); if (had) fs.renameSync(qdir, bak);
  try {
    let asked = null;
    Q.setComplete(async (y) => { asked = y; for (const p of ["A red ", "fox:\n```image\n", "a red fox in snow\n```"]) { y.onToken({ content: p }); await sleep(120); } return { ok: true, text: "A red fox:\n```image\na red fox in snow\n```" }; });
    const got = []; const r1 = await Q.chat("imageedit", "a fox please", { llm_file: "qwen.gguf", onToken: (c) => got.push(c) });
    check("chat (image editor): the image editor's own note to the LLM, the prompt docker's model, the reply streamed in pieces, both turns saved in chat/quick/imageedit.json",
      r1.ok && r1.streamed && got.length === 3 && /image editor/.test(asked.messages[0].content) && /```image fence/.test(asked.messages[0].content) && asked.llm_file === "qwen.gguf" && typeof asked.onToken === "function"
      && Q.history("imageedit").map((m) => m.role).join() === "user,assistant" && fs.existsSync(path.join(qdir, "imageedit.json")), { r1, sys: asked.messages[0].content });
    await Q.chat("timeline", "a drone shot", {});
    check("…the timeline's conversation is its own (the image editor's is not sent with it); its note says videos land at the playhead",
      Q.history("timeline").length === 2 && Q.history("imageedit").length === 2 && asked.messages.length === 2 && /timeline/.test(asked.messages[0].content) && /playhead/.test(asked.messages[0].content));
    await Q.chat("imageedit", "and a wolf", {});
    check("…the image editor's second turn carries its first two (history)", asked.messages.length === 4 && asked.messages[1].content === "a fox please" && asked.messages[2].role === "assistant");
    Q.setComplete(async () => ({ ok: false, error: "no model loaded" }));
    const r2 = await Q.chat("audio", "a song about rain", {});
    check("an LLM that fails: the error, and the user's words are still kept", !r2.ok && /no model/.test(r2.error) && Q.history("audio").length === 1);
    let e0 = null; try { await Q.chat("audio", "   ", {}); } catch (e) { e0 = e; }
    check("nothing typed = refused; an unknown docker = general", e0 && e0.status === 400 && Q.history("nope").length === 0);
    Q.clear("imageedit");
    check("🆕 clear: a fresh conversation, the old one kept as imageedit-<time>.json", Q.history("imageedit").length === 0 && fs.readdirSync(qdir).some((f) => /^imageedit-\d{8}-\d{6}\.json$/.test(f)));
    // ---- the route, streaming over real HTTP ----
    Q.setComplete(async (y) => { for (const p of ["one ", "two ", "three"]) { y.onToken({ content: p }); await sleep(250); } return { ok: true, text: "one two three" }; });
    const express = require("express"), app = express(); require("../routes/quickChat.js").mount(app);
    const srv = app.listen(0); await new Promise((r) => srv.once("listening", r));
    const port = srv.address().port, t0 = Date.now(), seen = [];
    await new Promise((resolve) => {
      const rq = http.request({ port, method: "POST", path: "/api/quick/chat", headers: { "Content-Type": "application/json" } }, (res) => {
        let rest = ""; res.setEncoding("utf8");
        res.on("data", (d) => { const x = QP.readLines(rest, d); rest = x.rest; for (const it of x.items) seen.push(Object.assign({ ms: Date.now() - t0 }, it)); });
        res.on("end", resolve);
      });
      rq.end(JSON.stringify({ ctx: "sketcher", text: "a chair" }));
    });
    const toks2 = seen.filter((x) => x.t === "tok"), fin = seen.find((x) => x.t === "done");
    check("POST /api/quick/chat streams JSON lines: the first token arrives long before the end (live), then done with the whole text",
      toks2.map((x) => x.c).join("") === "one two three" && fin && fin.text === "one two three" && toks2[0].ms < fin.ms - 400, seen);
    Q.setComplete(async () => ({ ok: true, text: "whole answer" }));
    const seen2 = []; await new Promise((resolve) => { const rq = http.request({ port, method: "POST", path: "/api/quick/chat", headers: { "Content-Type": "application/json" } }, (res) => { let rest = ""; res.setEncoding("utf8"); res.on("data", (d) => { const x = QP.readLines(rest, d); rest = x.rest; seen2.push(...x.items); }); res.on("end", resolve); }); rq.end(JSON.stringify({ ctx: "general", text: "hi" })); });
    check("…a remote LLM that answers whole: sent as one token, then done", seen2[0].t === "tok" && seen2[0].c === "whole answer" && seen2[1].t === "done");
    const h = await (await fetch(`http://127.0.0.1:${port}/api/quick/history?ctx=sketcher`)).json();
    check("GET /api/quick/history?ctx=sketcher: that docker's talk", h.ctx === "sketcher" && h.messages.length === 2 && h.messages[1].text === "one two three");
    srv.close();
  } finally { Q.setComplete(null); fs.rmSync(qdir, { recursive: true, force: true }); if (had) fs.renameSync(bak, qdir); }
  // ---- the page's pure helpers ----
  check("promptOf: the ```image / ```video fence, else the whole reply (thinking dropped)", QP.promptOf("ok\n```video\na drone shot over cliffs\n```\nenjoy").text === "a drone shot over cliffs" && QP.promptOf("ok\n```video\nx\n```").kind === "video" && QP.promptOf("<think>hm</think> just this").text === "just this");
  check("ctxFromIds: the innermost docker - image editor / timeline / audio / Sketcher; elsewhere = null", QP.ctxFromIds(["pcCanvas", "imageeditdock"]) === "imageedit" && QP.ctxFromIds(["tlCanvasWrap"]) === "timeline" && QP.ctxFromIds(["musicdock"]) === "audio" && QP.ctxFromIds(["x", "pushpulldock"]) === "sketcher" && QP.ctxFromIds(["promptdock"]) === null);
  check("typesFor: image editor = Image, LLM; timeline = Video, Image, LLM; audio = Music, LLM; Sketcher = 3D, Image, LLM", QP.typesFor("imageedit").join() === "edit,refine,background,image,llm" && QP.typesFor("timeline").join() === "video,image,llm" && QP.typesFor("audio").join() === "music,llm" && QP.typesFor("sketcher").join() === "3d,image,llm" && QP.typesFor("zz").join() === "image,video,llm");
  check("gmOf: the prompt docker's Generate mode - 3D and Image = image, Music = audio, LLM = chat", QP.gmOf("3d") === "image" && QP.gmOf("music") === "audio" && QP.gmOf("video") === "video" && QP.gmOf("llm") === "chat");
  // ---- wiring ----
  const IX = read("static", "index.html"), QS = read("static", "quickchat.js"), MS = read("static", "multisel.js"), PS = read("ext", "pushpulldock", "ppscene.js"), DS = read("lib", "dockerStatus.js"), RI = read("routes", "index.js"), SV = read("misc", "server.js");
  check("wiring: quickchat.js after community.js; generateOne tells the page (h3:generated); Ctrl+Shift+Space; SecFloat window (its ✕); floats.quickprompt; dropAt(sec, list); open(pick); routes/quickChat.js from routes/index.js, not server.js",
    IX.indexOf('/static/quickchat.js') > IX.indexOf('/static/community.js') && /new CustomEvent\("h3:generated", \{ detail: \{ mode: gm, text, job: id, status: st \} \}\)/.test(IX)
    && /e\.ctrlKey && e\.shiftKey && !e\.altKey && !e\.metaKey && \(e\.code === "Space"/.test(QS) && /SecFloat\.add\(\{ id: SFID, title: "💬 LLM chat"/ /* 3.348.0: the quick prompt is the 💬 LLM chat now */.test(QS) && /"community", "quickprompt"(, "[a-z]+")*\]/.test(DS)
    && /async function dropAt\(sec, list\)/.test(MS) && /function open\(pick\)/.test(PS) && /require\("\.\/quickChat"\)\.mount\(app\)/.test(RI) && !/quickChat/.test(SV));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
