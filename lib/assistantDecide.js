// bitGen Studio — lib/assistantDecide.js (3.389.0): 🗂 A CARD DECIDED SOMEWHERE ELSE (the 📱 phone app's 🗂 Sam tab).
// Tim (15 Dec): "can i talk to sam using my phone, can you make the phone app version for email and calendar please". On the PC a card is
// decided in the page (ext/promptdock/ptassistant.js); the phone asks the PC: POST /api/assistant/decide (routes/characterTalk.js).
//   decide({name, kind, title, start, end, allDay, said}, o)  kind ok / move: the event goes into My calendar (lib/calendarStore.js);
//     every kind: what she SAYS - the same lines and the same "tomorrow at 10:00 am" as the PC (ptassistant.js SAY / niceWhen / sayLine,
//     its pure part - one list for both) - kept as her turn in the quick-prompt talk (lib/quickChat.js decide, role assistant), so the
//     PC and the phone show one conversation. -> {ok, line, event?}
"use strict";
// 3.527.0: shift / cancel / keep = an event ALREADY in the calendar moved / taken out / left (lib/assistantDiary.js move, cancel - {uid, occ, start, end,
// allDay}); ok / move carry remind (minutes before; none sent = 15 for a timed event) and repeat; a card decided is decided for good (quickChat
// settle: a second tap, or the same card on the PC, does not add it twice - {ok, already})
const KINDS = ["ok", "move", "no", "draft", "sent", "mailno", "shift", "cancel", "keep"];
const say = () => require("../ext/promptdock/ptassistant.js");   // its pure part in Node (SAY, niceWhen, sayLine)
const DONE = { ok: "✓ in your calendar", move: "✓ in your calendar", no: "✗ not added", draft: "💾 in your Drafts", sent: "📤 sent", mailno: "✗ not now", shift: "✓ moved", cancel: "✓ taken out", keep: "✗ left as it is" };
/** 3.527.0: her own words about a decision into her memory (history/<day>.hist) - before, only that window's talk had them, so the next day she
 *  remembered suggesting the dentist and not that Tim had agreed (or said no) */
function remember(name, line, now, project) { try { const M = require("./characterMind"), p = require("./characters").readProfile(name, project); if (p) M.rememberTurns(M.mindDir(p.name, project), M.speaker(p), [{ who: M.speaker(p), text: line }], now); } catch (e) { /* the decision stands */ } }
function decide(b, o) {
  const x = b || {}, opt = o || {}, kind = KINDS.includes(x.kind) ? x.kind : "";
  const name = String(x.name || "").trim(), title = String(x.title || "").trim().slice(0, 200);
  if (!name || !kind || !title) { const e = new Error("name, kind (ok / move / no / draft / sent / mailno) and title"); e.status = 400; throw e; }
  let event = null; const Q = opt.quick || require("./quickChat"), D = require("./assistantDiary");
  if (x.id && Q.settled) { const was = Q.settled(name, String(x.id)); if (was) return { ok: true, already: true, line: "", event: null, done: was }; }
  if (kind === "ok" || kind === "move") {
    const C = require("./calendar"); if (!C.toDate(String(x.start || ""))) { const e = new Error("start: a local date-time (2026-12-16T10:00) or day"); e.status = 400; throw e; }
    const S = opt.store || require("./calendarStore");
    const ring = Array.isArray(x.remind) ? x.remind : x.remind === undefined ? (x.allDay ? [] : [15]) : x.remind == null || x.remind === "" ? [] : [+x.remind];
    event = S.upsert("personal", { title, start: String(x.start), end: x.end ? String(x.end) : undefined, allDay: !!x.allDay, remind: ring, repeat: x.repeat || null });
  }
  if (kind === "shift") event = D.move({ uid: x.uid, occ: x.occ, start: x.start, end: x.end, allDay: x.allDay, store: opt.store });
  if (kind === "cancel") D.cancel({ uid: x.uid, occ: x.occ, store: opt.store });
  const P = say(), when = /^(?:ok|move|shift)$/.test(kind) ? P.niceWhen(String(x.start), String(x.said || ""), opt.now || new Date()) + (x.repeat ? ", " + require("./whenWords").repeatWords(x.repeat) : "") : "";
  const line = P.sayLine(kind === "shift" ? "move" : kind, title, when, opt.rnd != null ? { rnd: opt.rnd } : undefined);
  if (x.id && Q.settle) Q.settle(name, String(x.id), x.done || DONE[kind] || "✓");
  Q.decide(name, line, "assistant");
  if (!opt.noLog) remember(name, line, opt.now);
  // 3.399.0: 📄 a line in her actions log (lib/assistantLog.js) - what her report lists as done
  if (!opt.noLog) (opt.log || require("./assistantLog")).log(name, { kind: require("./assistantLog").fromDecision(kind), title, when: when || "", via: x.via === "pc" ? "pc" : "phone" }, { now: opt.now });
  return { ok: true, line, event };
}
module.exports = { KINDS, DONE, decide, remember };
