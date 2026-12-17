// bitGen Studio — lib/talkSse.js (3.447.0): 💬 A TALK SENT AS IT IS WRITTEN - server-sent events for a character's answer.
// Tim (17 Dec): "yes please build the streaming". Asked for with Accept: text/event-stream (static/talkstream.js) on the talk routes
// (routes/characterTalk.js POST /api/characters/talk, routes/quickChat.js POST /api/quick/talk):
//   event: start  data: {"ok": true}
//   event: token  data: {"t": "<the next words, raw>"}      (the page decides what of them is shown and spoken)
//   event: reset  data: {"tool", "detail", "args"}           3.448.0: 🌐 a tool was used (web search / maps) - what streamed before was the
//                                                         model asking for it; the page starts the bubble again ("🌐 searching …")
//   event: done   data: <the whole answer, exactly as the JSON answer>
"use strict";
/** does the request want the stream? */
const wants = (req) => /text\/event-stream/.test(String((req && req.headers && req.headers.accept) || ""));
/** run(onToken, onEvent) -> the answer; its tokens (and onEvent's events) and then the answer sent as events */
async function sse(req, res, run) {
  res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  // 3.449.2 (Tim: "they are not responding" - "it was working perfectly 3 releases before"): the REQUEST's "close" fires as soon as its
  // body has been read (Node 16+), not when the page goes away - every answer after "start" was dropped and the stream never ended, so
  // the page said "typing…" for ever while the model had long finished. The RESPONSE's "close" is the page going away.
  let open = true; if (res && res.on) res.on("close", () => { open = false; });
  const ev = (name, data) => { if (open) { try { res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) { open = false; } } };
  ev("start", { ok: true });
  let j;
  // 3.449.3: text only - a {content, reasoning} piece gives its content (it showed as "[object Object]")
  try { j = await run((t) => { const c = t && typeof t === "object" ? t.content : t; if (c) ev("token", { t: String(c) }); }, (name, data) => ev(String(name || "note"), data || {})); }
  catch (e) { j = { ok: false, error: e.message || String(e), status: e.status || 500 }; }
  ev("done", j || { ok: false, error: "no answer" }); try { if (!res.writableEnded) res.end(); } catch (e) { /* gone */ }
  return j;
}
module.exports = { wants, sse };
