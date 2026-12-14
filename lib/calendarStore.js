// bitGen Studio — lib/calendarStore.js (3.381.0): 📅 THE CALENDAR FILES - one plain iCalendar file a calendar in <app>/calendar/
// (lib/calendar.js reads and writes the text). Tim: "we need to create a calendar inside bitgen" / "for the calendar we will build one
// for bitgen not worry about outlook". The files are yours and stay on this computer; Outlook, Google Calendar or a phone can import
// one (⬇ Export) and bitGen imports theirs (⬆ Import - merged by UID). Gitignored user content (like styles/).
//
//   dir()                          <app>/calendar (env BITGEN_CALENDAR_DIR for the tests)
//   list()                         [{id, name, color, count}] - "personal" ("My calendar") is made when there is none
//   load(id) / save(id, cal)       {id, name, color, events} <-> calendar/<id>.ics (written whole, then renamed into place)
//   create(name, color) / update(id, {name, color}) / remove(id)   remove moves the file to calendar/removed/ (never deleted)
//   upsert(id, raw)                add an event, or change the one with its uid -> the event
//   del(id, uid, occ?)             the event - or with occ only that one time of a repeating event (an exception)
//   range(from, to, ids?)          every calendar's occurrences in [from, to) with their calendar's id / name / colour
//   due(fromMs, toMs)              the reminders whose moment falls in (from, to]
//   importIcs(id, text) / exportIcs(id)
"use strict";
const fs = require("fs");
const path = require("path");
const C = require("./calendar");

const COLORS = ["#f59e2c", "#4aa3df", "#5cb85c", "#d9534f", "#a77bd6", "#e0c341", "#3fbfad", "#e07bb0"];
const RE_ID = /^[a-z0-9][a-z0-9_-]{0,39}$/;
function dir() {
  const d = process.env.BITGEN_CALENDAR_DIR || path.join(require("./core").BASE, "calendar");
  fs.mkdirSync(d, { recursive: true });
  return d;
}
const fileOf = (id) => path.join(dir(), id + ".ics");
const slug = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "calendar";
function checkId(id) { if (!RE_ID.test(String(id || ""))) { const e = new Error("no such calendar"); e.status = 404; throw e; } return String(id); }

function readCal(id) {
  const f = fileOf(id);
  const txt = fs.readFileSync(f, "utf8");
  const p = C.fromICS(txt), col = /^X-BITGEN-COLOR:(#[0-9a-fA-F]{6})\s*$/m.exec(txt);
  return { id, name: p.name || id, color: col ? col[1].toLowerCase() : COLORS[0], events: p.events };
}
function writeCal(cal) {
  const txt = C.toICS({ name: cal.name, events: cal.events }).replace("CALSCALE:GREGORIAN\r\n", `CALSCALE:GREGORIAN\r\nX-BITGEN-COLOR:${cal.color || COLORS[0]}\r\n`);
  const f = fileOf(cal.id), tmp = f + ".tmp" + process.pid;
  fs.writeFileSync(tmp, txt, "utf8");
  fs.renameSync(tmp, f);
}
function list() {
  let ids = fs.readdirSync(dir()).filter((f) => /\.ics$/i.test(f)).map((f) => f.slice(0, -4)).filter((x) => RE_ID.test(x));
  if (!ids.length) { writeCal({ id: "personal", name: "My calendar", color: COLORS[0], events: [] }); ids = ["personal"]; }
  return ids.map((id) => { try { const c = readCal(id); return { id, name: c.name, color: c.color, count: c.events.length }; } catch (e) { return { id, name: id, color: "#888888", count: 0, error: e.message }; } })
    .sort((a, b) => (a.id === "personal" ? -1 : b.id === "personal" ? 1 : a.name.localeCompare(b.name)));
}
function load(id) { checkId(id); if (!fs.existsSync(fileOf(id))) { if (id === "personal") list(); else { const e = new Error("no such calendar"); e.status = 404; throw e; } } return readCal(id); }
function save(id, cal) { checkId(id); writeCal(Object.assign({}, cal, { id })); return load(id); }
function create(name, color) {
  const nm = String(name || "").trim().slice(0, 80) || "Calendar";
  let id = slug(nm), n = 2; while (fs.existsSync(fileOf(id))) id = slug(nm).slice(0, 28) + "-" + n++;
  const used = list().map((c) => c.color);
  writeCal({ id, name: nm, color: /^#[0-9a-f]{6}$/i.test(color || "") ? color.toLowerCase() : COLORS.find((c) => !used.includes(c)) || COLORS[used.length % COLORS.length], events: [] });
  return load(id);
}
function update(id, o) {
  const c = load(id);
  if (o && String(o.name || "").trim()) c.name = String(o.name).trim().slice(0, 80);
  if (o && /^#[0-9a-f]{6}$/i.test(o.color || "")) c.color = o.color.toLowerCase();
  writeCal(c); return load(id);
}
function remove(id) {
  checkId(id); const f = fileOf(id);
  if (!fs.existsSync(f)) return { ok: true };
  if (list().length <= 1) { const e = new Error("the last calendar stays - make another one first"); e.status = 400; throw e; }
  const bin = path.join(dir(), "removed"); fs.mkdirSync(bin, { recursive: true });
  fs.renameSync(f, path.join(bin, `${id}-${Date.now()}.ics`));
  return { ok: true };
}
function upsert(id, raw) {
  const c = load(id), now = Math.floor(Date.now() / 1000) * 1000, old = raw && raw.uid ? c.events.find((e) => e.uid === raw.uid) : null;   // to the second, as the file keeps it
  const e = C.normEvent(Object.assign({}, old || {}, raw, { created: old ? old.created : now, updated: now }), now);
  if (!e) { const er = new Error("an event needs a start - a day, or a day and a time"); er.status = 400; throw er; }
  c.events = old ? c.events.map((x) => (x.uid === e.uid ? e : x)) : c.events.concat([e]);
  writeCal(c); return e;
}
function del(id, uid, occ) {
  const c = load(id), e = c.events.find((x) => x.uid === uid);
  if (!e) return { ok: true, gone: 0 };
  if (occ && e.repeat) { e.exdates = [...new Set((e.exdates || []).concat([String(occ)]))]; e.updated = Date.now(); writeCal(c); return { ok: true, gone: 1, only: occ }; }
  c.events = c.events.filter((x) => x.uid !== uid); writeCal(c); return { ok: true, gone: 1 };
}
/** find an event by uid in any calendar -> {cal, event} | null */
function find(uid) {
  for (const k of list()) { const c = load(k.id), e = c.events.find((x) => x.uid === uid); if (e) return { cal: k.id, event: e }; }
  return null;
}
function range(from, to, ids) {
  const out = [];
  for (const k of list()) {
    if (Array.isArray(ids) && ids.length && !ids.includes(k.id)) continue;
    for (const o of C.expand(load(k.id).events, from, to)) out.push(Object.assign(o, { cal: k.id, calName: k.name, color: k.color }));
  }
  return out.sort((a, b) => (C.toDate(a.start) - C.toDate(b.start)) || (a.allDay === b.allDay ? 0 : a.allDay ? -1 : 1));
}
function due(fromMs, toMs) {
  const out = [];
  for (const k of list()) for (const r of C.dueReminders(load(k.id).events, fromMs, toMs)) out.push(Object.assign(r, { cal: k.id, calName: k.name, color: k.color }));
  return out.sort((a, b) => a.at - b.at);
}
function importIcs(id, text) {
  const p = C.fromICS(text);
  if (!p.events.length) { const e = new Error("no events in that file (an iCalendar .ics with VEVENTs)"); e.status = 400; throw e; }
  const c = load(id), byUid = new Map(c.events.map((e) => [e.uid, e]));
  let added = 0, changed = 0;
  for (const e of p.events) { if (byUid.has(e.uid)) changed++; else added++; byUid.set(e.uid, e); }
  c.events = [...byUid.values()]; writeCal(c);
  return { added, changed, notes: p.notes, name: p.name };
}
function exportIcs(id) { const c = load(id); return { name: c.name, text: C.toICS({ name: c.name, events: c.events }) }; }

module.exports = { COLORS, dir, list, load, save, create, update, remove, upsert, del, find, range, due, importIcs, exportIcs, slug };
