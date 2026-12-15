// bitGen Studio — lib/assistantDecide.js (3.389.0): 🗂 A CARD DECIDED SOMEWHERE ELSE (the 📱 phone app's 🗂 Sam tab).
// Tim (15 Dec): "can i talk to sam using my phone, can you make the phone app version for email and calendar please". On the PC a card is
// decided in the page (ext/promptdock/ptassistant.js); the phone asks the PC: POST /api/assistant/decide (routes/characterTalk.js).
//   decide({name, kind, title, start, end, allDay, said}, o)  kind ok / move: the event goes into My calendar (lib/calendarStore.js);
//     every kind: what she SAYS - the same lines and the same "tomorrow at 10:00 am" as the PC (ptassistant.js SAY / niceWhen / sayLine,
//     its pure part - one list for both) - kept as her turn in the quick-prompt talk (lib/quickChat.js decide, role assistant), so the
//     PC and the phone show one conversation. -> {ok, line, event?}
"use strict";
const KINDS = ["ok", "move", "no", "draft", "sent", "mailno"];
const say = () => require("../ext/promptdock/ptassistant.js");   // its pure part in Node (SAY, niceWhen, sayLine)
function decide(b, o) {
  const x = b || {}, opt = o || {}, kind = KINDS.includes(x.kind) ? x.kind : "";
  const name = String(x.name || "").trim(), title = String(x.title || "").trim().slice(0, 200);
  if (!name || !kind || !title) { const e = new Error("name, kind (ok / move / no / draft / sent / mailno) and title"); e.status = 400; throw e; }
  let event = null;
  if (kind === "ok" || kind === "move") {
    const C = require("./calendar"); if (!C.toDate(String(x.start || ""))) { const e = new Error("start: a local date-time (2026-12-16T10:00) or day"); e.status = 400; throw e; }
    const S = opt.store || require("./calendarStore");
    event = S.upsert("personal", { title, start: String(x.start), end: x.end ? String(x.end) : undefined, allDay: !!x.allDay });
  }
  const P = say(), when = kind === "ok" || kind === "move" ? P.niceWhen(String(x.start), String(x.said || ""), opt.now || new Date()) : "";
  const line = P.sayLine(kind, title, when, opt.rnd != null ? { rnd: opt.rnd } : undefined);
  (opt.quick || require("./quickChat")).decide(name, line, "assistant");
  // 3.399.0: 📄 a line in her actions log (lib/assistantLog.js) - what her report lists as done
  if (!opt.noLog) (opt.log || require("./assistantLog")).log(name, { kind: require("./assistantLog").fromDecision(kind), title, when: when || "", via: "phone" }, { now: opt.now });
  return { ok: true, line, event };
}
module.exports = { KINDS, decide };
