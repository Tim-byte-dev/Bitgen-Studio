/* bitGen Studio — static/talkstream.js (3.447.0): 💬 A CHARACTER'S ANSWER AS IT IS WRITTEN (window.H3TalkStream).
 * Tim (17 Dec): "yes please build the streaming" - the words show as the model writes them, and its voice starts at the first sentence instead
 * of after the whole answer. The model's raw words stream from POST /api/characters/talk with Accept: text/event-stream (routes/characterTalk.js - events:
 * token {t} … then done {the whole answer, as /api/characters/talk gives it}); this file decides what of the raw words Tim may SEE and HEAR:
 *   visible(raw)                the words so far without thinking (<think>…</think>, an unfinished one hidden) and without the control lines the
 *                               answer is cleaned of afterwards (DESIGN: / SHOT: / HANDOFF: / OWN: / GOT: … - any line that starts with an
 *                               ALL-CAPS label and a colon); a last line that may still become such a label is held back until it is clear
 *   sentences(text, from)       the sentences finished since `from` -> {said: [..], next} (a sentence ends with . ! ? … and a space or a line end;
 *                               *actions* and *🔊 cues* are not spoken)
 *   post(url, body, onText)     the stream read in the page: onText(visible so far, raw, meta) on each piece; resolves with the done answer;
 *                               3.448.0: after a tool (🌐 web search, 🗺 maps) onText("", "", {reset: true, tool, detail, args}) - start again
 *   toolLine(meta)              "🌐 searched: …" / "🌐 reading …" - what to show while the answer is found (pure)
 * The final answer (done) is still the one shown and kept - the stream is only how it arrives.
 */
(function (root) {
  "use strict";
  const LABEL = /^\s*[*_`>•-]*\s*[A-Z][A-Z_]{1,15}(?:\s[A-Z_]{2,15})?\s*[*_`]*\s*:/;
  const BLOCK = /^[\s*_`>•#-]*(?:DIRECTION|JOBS?|PIECES|NOTES?)[*_`]*\s*:/;
  const MAYBE = /^\s*[*_`>•-]*\s*[A-Z][A-Z_ ]{0,20}$/;   // could still turn into "DESIGN:" - held back while the line grows
  /** the words Tim may see so far (pure) */
  function visible(raw) {
    let t = String(raw || "").replace(/\r/g, "");
    t = t.replace(/<think>[\s\S]*?<\/think>\s*/gi, "");
    const open = t.search(/<think>/i); if (open >= 0) t = t.slice(0, open);   // still thinking
    // 3.448.0: a tool call being written (🌐 web search, 🗺 maps) is never shown - from where it starts
    const call = t.search(/<tool(?:_call)?>|<function=|```tool|(?:^|\n)\s*\{\s*"(?:name|tool)"\s*:/i); if (call >= 0) t = t.slice(0, call);
    if (/(?:^|\n)\s*(?:<t?o?o?l?|<f?u?n?c?|```t?o?o?|\{\s*"?)$/i.test(t) && /[<`{]\s*\S{0,8}$/.test(t)) t = t.replace(/[<`{][^\n]{0,10}$/, "");   // maybe one starting
    // 3.532.0: 🎵 the songwriter's words (3.533.0: 🎬 the scriptwriter's SCENES:) show on the card - from LYRICS: on (or its first [verse]) nothing of them in the bubble
    const sg = t.search(/(?:^|\n)[\s#>*_`-]*(?:(?:LYRICS|SCENES)[*_`]*\s*:|\[(?:intro|verse|pre-?chorus|chorus|hook)[^\]\n]*\]\s*(?:\n|$))/); if (sg >= 0) t = t.slice(0, sg);
    const lines = t.split("\n"), last = lines.pop();
    // 3.530.0: 💡 the lines under the creative director's DIRECTION: / JOBS: / NOTES: (idea: …, - A3 poster …) belong to it
    let blk = false; const under = (l) => /^\s*(?:[-*•–]|\d+[.)])\s/.test(l) || /^[\s*_`>•-]*(?:idea|concept|audience|for|tone|look|pictures?|colou?rs?|palette|fonts?|type|line|tagline|avoid|never|don'?ts?)[*_`]*\s*:/i.test(l);
    const keep = lines.filter((l) => { if (LABEL.test(l)) { blk = BLOCK.test(l); return false; } if (blk && (!l.trim() || under(l))) return false; blk = false; return true; });
    if (!LABEL.test(last) && !(blk && (/^[\s*_`>•–-]*[\w']{0,12}$/.test(last) || under(last))) && !(last.length < 24 && MAYBE.test(last) && last.trim().length > 0)) keep.push(last);
    return keep.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\s+/, "");
  }
  /** what of a text is spoken: no *actions*, no *🔊 cues*, no markdown marks (pure) */
  function speakable(s) { return String(s || "").replace(/\*[^*\n]{1,200}\*/g, " ").replace(/[_`#>]+/g, " ").replace(/\s+/g, " ").trim(); }
  /** the sentences finished since `from` (pure) -> {said: [sentence], next: index after the last one} */
  function sentences(text, from) {
    // code (``` … ``` - an unfinished block to the end) and <tags> are never spoken: blanked out, the same length so the places hold
    const t = String(text || "").replace(/```[\s\S]*?(?:```|$)/g, (m) => " ".repeat(m.length)).replace(/<[^>\n]{1,200}>/g, (m) => " ".repeat(m.length));
    const start = Math.max(0, from || 0), said = []; let next = start;
    const re = /[^.!?…\n]*(?:[.!?…]+["')\]]*(?=\s)|\n)/g; re.lastIndex = start; let m;
    while ((m = re.exec(t))) { if (!m[0]) { re.lastIndex++; continue; } const s = speakable(m[0]); next = m.index + m[0].length; if (s && /[\p{L}\p{N}]/u.test(s)) said.push(s); }
    return { said, next };
  }
  /** server-sent events -> [{event, data}] + the unfinished rest (pure) */
  function parseSse(buf) {
    const out = [], parts = String(buf).split(/\n\n/), rest = parts.pop();
    for (const p of parts) { let ev = "message", data = ""; for (const l of p.split("\n")) { if (l.startsWith("event:")) ev = l.slice(6).trim(); else if (l.startsWith("data:")) data += l.slice(5).trim(); } if (data) { try { out.push({ event: ev, data: JSON.parse(data) }); } catch (e) { /* skip */ } } }
    return { out, rest };
  }
  /** 3.448.0: what the bubble says while a tool works (pure) */
  function toolLine(m) {
    const x = m || {}, a = x.args || {}, t = String(x.tool || "");
    const q = String(a.query || a.q || a.url || a.to || a.destination || "").slice(0, 80);
    return t === "web_search" ? `🌐 searched${q ? ": " + q : ""}${x.detail ? " (" + x.detail + ")" : ""} - reading…` : /^web_read/.test(t) ? `🌐 reading ${q || "a page"}…`
      : t === "maps_route" ? `🗺 working out the route${q ? " to " + q : ""}…` : t ? `⚙ ${t.replace(/_/g, " ")}…` : "…";
  }
  const pure = { visible, speakable, sentences, parseSse, toolLine, LABEL };
  if (typeof module !== "undefined" && module.exports && !(root && root.document)) { module.exports = pure; return; }
  /** the stream in the page: onText(visible so far, raw) on each piece; -> the done answer (as /api/characters/talk) */
  async function post(url, body, onText) {
    const r = await root.fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream" }, body: JSON.stringify(body) });
    // a plain JSON answer (an older server, or a stand-in) is the answer itself
    if (!r.body || !/event-stream/.test(r.headers.get("content-type") || "")) { const j = await r.json().catch(() => ({})); return r.ok ? j : Object.assign({ ok: false, error: j.error || "HTTP " + r.status }, j); }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "", raw = "", done = null;
    for (;;) {
      const { value, done: end } = await rd.read(); if (end) break;
      const x = parseSse(buf + dec.decode(value, { stream: true })); buf = x.rest;
      for (const e of x.out) {
        if (e.event === "token" && e.data && e.data.t) { raw += e.data.t; try { onText && onText(visible(raw), raw); } catch (er) { /* the page goes on */ } }
        else if (e.event === "reset") { raw = ""; try { onText && onText("", "", Object.assign({ reset: true }, e.data || {})); } catch (er) { /* the page goes on */ } }   // 3.448.0: 🌐 a tool was used
        else if (e.event === "done") done = e.data;
      }
    }
    return done || { ok: false, error: "the answer stopped half way" };
  }
  root.H3TalkStream = Object.assign({ post }, pure);
})(typeof window !== "undefined" ? window : globalThis);
