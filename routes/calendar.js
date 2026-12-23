// bitGen Studio — routes/calendar.js (3.381.0): 📅 BITGEN'S CALENDAR (lib/calendarStore.js, lib/calendar.js). Mounted from routes/index.js
// (never server.js). Tim: "we need to create a calendar inside bitgen" / "for the calendar we will build one for bitgen not worry about
// outlook".
//   GET  /api/calendar/cals                      -> {cals: [{id, name, color, count}]}
//   POST /api/calendar/cals {name, color}        -> {cal}            a new calendar
//   POST /api/calendar/cals/:id {name, color}    -> {cal}            rename / recolour
//   POST /api/calendar/cals/:id/remove           -> {ok}             to calendar/removed/ (the last one stays)
//   GET  /api/calendar/events?from&to[&cals=a,b] -> {events: [occurrence + cal, calName, color]}   local days / date-times
//   POST /api/calendar/event {cal, event}        -> {event}          add, or change the one with event.uid (moving it to `cal` too)
//   POST /api/calendar/event/delete {cal, uid, occ?}  -> {ok, gone, only?}   occ = only that time of a repeating event
//   POST /api/calendar/parse {text, now?}        -> {ok, start, end, allDay, minutes, said} | {ok: false, error}   "tuesday at 3pm"
//   POST /api/calendar/event/move {uid, occ?, start, end, allDay} · /event/cancel {uid, occ?}   3.527.0: 🗂 Sam's cards
//   GET  /api/calendar/due?from&to               -> {due: [{uid, title, start, at, minutes, cal, color}]}   reminders (ms times)
//   GET  /api/calendar/export?cal=id             -> the .ics file (text/calendar, a download)
//   POST /api/calendar/import {cal, ics}         -> {added, changed, notes}   merged by UID
"use strict";
const S = () => require("../lib/calendarStore");
const C = () => require("../lib/calendar");

function mount(app) {
  const J = require("express").json({ limit: "20mb" });
  const send = (res, fn) => { try { res.json(fn()); } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); } };
  app.get("/api/calendar/cals", (_req, res) => send(res, () => ({ cals: S().list() })));
  app.post("/api/calendar/cals", J, (req, res) => send(res, () => ({ cal: S().create((req.body || {}).name, (req.body || {}).color) })));
  app.post("/api/calendar/cals/:id", J, (req, res) => send(res, () => ({ cal: S().update(req.params.id, req.body || {}) })));
  app.post("/api/calendar/cals/:id/remove", (req, res) => send(res, () => S().remove(req.params.id)));
  app.get("/api/calendar/events", (req, res) => send(res, () => {
    const q = req.query || {}, from = String(q.from || ""), to = String(q.to || "");
    if (!C().toDate(from) || !C().toDate(to)) { const e = new Error("from and to: local days (2026-12-14) or date-times (2026-12-14T09:00)"); e.status = 400; throw e; }
    return { events: S().range(from, to, q.cals ? String(q.cals).split(",").filter(Boolean) : null) };
  }));
  app.post("/api/calendar/event", J, (req, res) => send(res, () => {
    const b = req.body || {}, cal = String(b.cal || "personal"), ev = b.event || {};
    if (ev.uid) { const f = S().find(ev.uid); if (f && f.cal !== cal) { S().del(f.cal, ev.uid); } }   // moved to another calendar
    return { event: S().upsert(cal, ev) };
  }));
  app.post("/api/calendar/event/delete", J, (req, res) => send(res, () => { const b = req.body || {}; return S().del(String(b.cal || "personal"), String(b.uid || ""), b.occ || null); }));
  // 3.527.0: an event moved / taken out from one of 🗂 Sam's cards - one time of a repeating event alone (lib/assistantDiary.js)
  app.post("/api/calendar/event/move", J, (req, res) => send(res, () => ({ event: require("../lib/assistantDiary").move(req.body || {}) })));
  app.post("/api/calendar/event/cancel", J, (req, res) => send(res, () => require("../lib/assistantDiary").cancel(req.body || {})));
  app.post("/api/calendar/parse", J, (req, res) => send(res, () => { const b = req.body || {}; const now = b.now ? new Date(+b.now) : new Date(), D = require("../lib/assistantDiary");
    if (b.event && b.event.uid) { const f = S().find(String(b.event.uid)); if (!f) return { ok: false, error: "that event is not in the calendar any more" }; const e = Object.assign({}, f.event, { occ: b.event.occ || f.event.start }); if (f.event.repeat && b.event.occ) { const len = C().minutesBetween(e.start, e.end); e.start = String(b.event.occ); e.end = C().addMinutes(e.start, len); } const r = D.retime(e, String(b.text || ""), now); return r.error ? { ok: false, error: r.error } : Object.assign({ ok: true }, r); }   // 3.527.0
    const r = C().parseWhen(b.text, now); if (r.ok && b.clash) r.clash = D.clash(r.start, r.end, r.allDay); return r; }));
  app.get("/api/calendar/due", (req, res) => send(res, () => {
    const to = +req.query.to || Date.now(), from = Math.max(+req.query.from || to - 60000, to - 86400000);   // at most a day back
    return { due: S().due(from, to) };
  }));
  app.get("/api/calendar/export", (req, res) => {
    try {
      const x = S().exportIcs(String(req.query.cal || "personal"));
      res.setHeader("Content-Type", "text/calendar; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${S().slug(x.name)}.ics"`);
      res.send(x.text);
    } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); }
  });
  app.post("/api/calendar/import", J, (req, res) => send(res, () => { const b = req.body || {}; return S().importIcs(String(b.cal || "personal"), String(b.ics || "")); }));
}
module.exports = { mount };
