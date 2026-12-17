// bitGen Studio — lib/talkSse.js (3.447.0): 💬 A TALK SENT AS IT IS WRITTEN - server-sent events for a character's answer.
// Tim (17 Dec): "yes please build the streaming". Asked for with Accept: text/event-stream (static/talkstream.js) on the talk routes
// (routes/characterTalk.js POST /api/characters/talk, routes/quickChat.js POST /api/quick/talk):
//   event: start  data: {"ok": true}
//   event: token  data: {"t": "<the next words, raw>"}      (the page decides what of them is shown and spoken)
//   event: done   data: <the whole answer, exactly as the JSON answer>
// An answer with web search / maps in it (tools in between) sends no tokens - its done comes at the end as before.
"use strict";
/** does the request want the stream? */
const wants = (req) => /text\/event-stream/.test(String((req && req.headers && req.headers.accept) || ""));
/** run(onToken) -> the answer; its tokens and then the answer sent as events */
async function sse(req, res, run) {
  res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  let open = true; if (req && req.on) req.on("close", () => { open = false; });
  const ev = (name, data) => { if (open) { try { res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) { open = false; } } };
  ev("start", { ok: true });
  let j;
  try { j = await run((t) => { if (t) ev("token", { t: String(t) }); }); }
  catch (e) { j = { ok: false, error: e.message || String(e), status: e.status || 500 }; }
  ev("done", j || { ok: false, error: "no answer" }); if (open) res.end();
  return j;
}
module.exports = { wants, sse };
