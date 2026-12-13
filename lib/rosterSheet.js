// bitGen Studio — lib/rosterSheet.js (3.361.0): 📅 STAFF AVAILABILITY FROM A SPREADSHEET -> a roster the image editor draws as a calendar
// (ext/imageeditdock/pcroster.js). Tim (verbatim): "I would like to be able to upload an excel file with staff availability and have bitgen
// draw up a calendar for a specified period this can be done in image editor on multiple pages and composed into a pdf with the reference
// logo and background".
// People keep availability in many shapes, so the sheet's shape is worked out, not assumed:
//   grid        staff down the first column, dates across the header ("Mon 3 Mar", 3/03/2027, a real date cell) - a cell per day
//   grid-t      the same turned: dates down the first column, staff across the header
//   weekly      staff down, weekdays across (Mon … Sun) - a pattern repeated over the period
//   list        a row per shift / day off: a name column + a date column (+ start / end, a shift, a status), or From / To dates (leave)
// A cell's words -> available (a time like 9-5, AM, Early, ✓, yes, 8 = 8 h) or not (off, x, -, leave, sick, holiday, RDO …), empty = not given.
// Dates read day first (Australia) unless the day cannot be (13/2/2027 is fine either way; 2/13/2027 is read month first).
// 3.362.0 CASUALS (Tim: "add availability for casuals"): a casual is available to call in, not rostered. Told by a type column (Type /
// Employment / Contract / Basis … saying casual), a tag on the name ("Ben (casual)", "Ben (C)", "Ben - casual"), a heading row
// ("Casuals" / "Casual staff" … until "Permanent" / "Full time" / "Staff"), or a sheet of its own (a sheet named "Casuals" - merged by
// mergeRoster). staff[i].casual = true.
// 3.363.0 (Tim: "also add times available for each day unless the day is not available"): a person's usual hours from a column (Hours /
// Times / Usual hours / Available hours …) -> staff[i].hours (as written); the day cells' own times stay in their text - the page reads
// and formats them (ext/imageeditdock/pcroster.js parseTimes / timeText).
//   statusOf(text)                    -> {on, text} | null (pure)
//   parseDate(v, {year, dayFirst})    -> "YYYY-MM-DD" | null (pure)
//   parseRoster(rows, {from, to, dayFirst}) -> {layout, staff [{name, color}], days {iso: {on [{name, text}], off [{name, text}]}}, from, to, notes} (pure)
//   readRows(buffer, fileName, {sheet}) -> {rows (strings), sheet, sheets}   (.xlsx with exceljs, .csv / .tsv / .txt)
//   nameOf(cell) -> {name, casual} (pure); mergeRoster(a, b) -> a roster with b's staff + days added (pure)
"use strict";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const COLORS = ["#2b7bd9", "#e8590c", "#2f9e44", "#ae3ec9", "#d6336c", "#1098ad", "#8d6e63", "#e0a800", "#495057", "#5c7cfa", "#c2255c", "#0ca678", "#f76707", "#7048e8", "#a61e4d", "#37b24d"];   // 3.362.0: the first 8 far apart (no two blues / oranges side by side)
const pad = (n) => String(n).padStart(2, "0");
/** a real calendar day -> "YYYY-MM-DD" | null */
function iso(y, m, d) {
  y = +y; m = +m; d = +d; if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 ? `${y}-${pad(m)}-${pad(d)}` : null;
}
const monthOf = (s) => { const i = MONTHS.indexOf(String(s || "").slice(0, 3).toLowerCase()); return i < 0 ? 0 : i + 1; };
const wdayOf = (s) => { const m = /^\s*(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?\s*$/i.exec(String(s || "")); return m ? WDAYS.indexOf(m[1].toLowerCase()) : -1; };
/** a cell -> a day (pure): ISO, d/m/y (day first unless it cannot be), "3 Mar 2027", "Mon 3 March", "March 3, 2027", an Excel serial */
function parseDate(v, opts) {
  const o = opts || {}, year = +o.year || new Date().getFullYear(), s = String(v == null ? "" : v).trim().replace(/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,?\s+(?=\d+[/.\-]\d)/i, ""); if (!s) return null;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/.exec(s); if (m) return iso(m[1], m[2], m[3]);
  m = /^(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2,4}))?$/.exec(s);
  if (m) { const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : year, a = +m[1], b = +m[2]; if (!m[3] && !o.loose) return null;
    return o.dayFirst === false ? iso(y, a, b) || iso(y, b, a) : a > 12 ? iso(y, b, a) : b > 12 ? iso(y, a, b) : iso(y, b, a); }
  m = /^(?:[a-z]{3,9}\.?,?\s+)?(\d{1,2})(?:st|nd|rd|th)?[\s\-]+([a-z]{3,9})\.?,?(?:[\s\-]+(\d{2,4}))?$/i.exec(s);
  if (m && monthOf(m[2])) return iso(m[3] ? (m[3].length === 2 ? 2000 + +m[3] : m[3]) : year, monthOf(m[2]), m[1]);
  m = /^(?:[a-z]{3,9}\.?,?\s+)?([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?(?:\s+(\d{4}))?$/i.exec(s);
  if (m && monthOf(m[1])) return iso(m[3] || year, monthOf(m[1]), m[2]);
  if (/^\d{5}(\.\d+)?$/.test(s) && o.serial) { const n = Math.floor(+s); if (n > 20000 && n < 80000) { const t = new Date(Date.UTC(1899, 11, 30) + n * 86400000); return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); } }
  return null;
}
const OFF_RE = /^(off|no|n|x|✗|✘|×|-|–|—|unavailable|not available|n\/a|na|leave|annual leave|al|sick|sick leave|sl|holiday|hol|ph|public holiday|rdo|away|absent|closed|busy|0)$/i;
const OFF_IN = /\b(leave|sick|holiday|unavailable|off|away|absent|rdo)\b/i;
const ON_RE = /^(yes|y|✓|✔|☑|available|avail|a|1|true|on|work|working|in)$/i;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** a cell's words -> {on, text} | null (pure) */
function statusOf(raw) {
  const s = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim(); if (!s) return null;
  if (ON_RE.test(s)) return { on: true, text: "" };
  if (OFF_RE.test(s) || OFF_IN.test(s)) { const t = /^(x|✗|✘|×|-|–|—|no|n|0|off|unavailable|not available|n\/a|na|busy|closed)$/i.test(s) ? "Off" : /^al$/i.test(s) ? "Annual leave" : /^sl$/i.test(s) ? "Sick leave" : /^(ph|hol)$/i.test(s) ? "Holiday" : /^rdo$/i.test(s) ? "RDO" : cap(s.toLowerCase()); return { on: false, text: t }; }
  if (/^\d+(\.\d+)?$/.test(s)) { const n = +s; return n > 0 && n <= 24 ? { on: true, text: n + " h" } : null; }
  return { on: true, text: s.replace(/(\d)\s*-\s*(\d)/g, "$1–$2").replace(/(m)\s*-\s*(\d)/gi, "$1–$2").slice(0, 40) };
}
const each = (from, to, fn) => { let t = Date.parse(from + "T00:00:00Z"); const e = Date.parse(to + "T00:00:00Z"); for (let k = 0; t <= e && k < 800; t += 86400000, k++) { const d = new Date(t); fn(iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), d.getUTCDay()); } };
const TYPE_H = /^\s*(type|status|employment|employment type|emp\.? type|staff type|contract|contract type|basis|category|position type|engagement)\s*$/i;
const EMP_H = /^\s*(employment|employment type|emp\.? type|staff type|contract|contract type|basis|category|position type|engagement)\s*$/i;   // in a list, "Type" is the leave's
const HOURS_H = /^\s*(hours|times|usual hours|usual times|available hours|available times|availability hours|work(ing)? hours|shift times|normal hours|standard hours)\s*$/i;
const SECTION_RE = /^\s*(casuals?|casual staff|casual pool|casual employees|permanent|permanents|permanent staff|full[\s-]*time|part[\s-]*time|regular staff|rostered staff|staff|employees)\s*:?\s*$/i;
/** a name cell -> the name without its casual tag (pure) */
function nameOf(cell) {
  const s = String(cell || "").trim(), re = /\s*(\(\s*(casual|cas|c)\s*\)|\[\s*(casual|cas|c)\s*\]|[-–—]\s*casual)\s*$/i;
  return re.test(s) ? { name: s.replace(re, "").trim(), casual: true } : { name: s, casual: false };
}
const NAME_H = /\b(name|staff|employee|person|who|member|worker|team)\b/i, DATE_H = /^\s*(date|day|shift date|work date)\s*$/i, FROM_H = /^\s*(from|start date|begin|first day|leave from|start)\s*$/i, TO_H = /^\s*(to|end date|until|last day|leave to|end|finish)\s*$/i;
const START_H = /^\s*(start|start time|from|in|begin|time in)\s*$/i, END_H = /^\s*(end|end time|finish|to|out|until|time out)\s*$/i, SHIFT_H = /\b(shift|time|hours|roster|availability|available)\b/i, STATUS_H = /\b(status|type|leave|note|notes|reason)\b/i;
/** the sheet's rows -> the roster (pure) */
function parseRoster(rowsIn, opts) {
  const o = opts || {}, notes = [], dayFirst = o.dayFirst !== false;
  const rows = (rowsIn || []).map((r) => (Array.isArray(r) ? r : []).map((c) => String(c == null ? "" : c).trim()));
  const yearHint = +(String(o.from || o.to || "").slice(0, 4)) || new Date().getFullYear();
  const D = (v, extra) => parseDate(v, Object.assign({ year: yearHint, dayFirst }, extra || {}));
  let h = rows.findIndex((r, i) => i < 20 && r.filter(Boolean).length >= 2); if (h < 0) throw new Error("the sheet has no table in it (no row with two or more filled cells near the top)");
  const head = rows[h], body = rows.slice(h + 1).filter((r) => r.some(Boolean));
  const entries = [], casualSet = new Set(), hoursOf = {};   // {name, date | wday, on, text}; who is casual
  let layout = "";
  // "Mon 3", "Tue 4" … with no month: days of the period's months, in order
  const dayNum = (cells) => { if (!o.from) return null; let y = +o.from.slice(0, 4), m = +o.from.slice(5, 7), last = 0; return cells.map((c) => { const x = /^(?:[a-z]{3,9}\.?\s+)?(\d{1,2})$/i.exec(c); if (!x || !/[a-z]/i.test(c)) return null; const d = +x[1]; if (d < last) { m++; if (m > 12) { m = 1; y++; } } last = d; return iso(y, m, d); }); };
  const hDates = head.map((c, i) => (i === 0 ? null : D(c)));
  const hNums = dayNum(head.map((c, i) => (i === 0 ? "" : c))) || [];
  const hd = head.map((c, i) => hDates[i] || hNums[i] || null), nDateCols = hd.filter(Boolean).length;
  const nWd = head.filter((c, i) => i > 0 && wdayOf(c) >= 0).length;
  const col0Dates = body.filter((r) => D(r[0], { serial: true })).length;
  const findCol = (re) => head.findIndex((c) => re.test(c));
  const nameC = findCol(NAME_H), dateC = findCol(DATE_H), fromC = head.findIndex((c, i) => FROM_H.test(c) && body.some((r) => D(r[i], { serial: true }))), toC = head.findIndex((c, i) => TO_H.test(c) && body.some((r) => D(r[i], { serial: true })));
  if (nDateCols >= 2) {
    layout = "grid"; const nc0 = head.findIndex((c, i) => !hd[i]), nc = nc0 < 0 ? 0 : nc0, tc = head.findIndex((c, i) => !hd[i] && i !== nc && TYPE_H.test(c)), hc = head.findIndex((c, i) => !hd[i] && i !== nc && HOURS_H.test(c));
    let section = false;
    for (const r of body) {
      const raw = r[nc]; if (!raw || /^(total|totals|sum)$/i.test(raw)) continue;
      if (SECTION_RE.test(raw) && hd.every((d, i) => !d || !r[i])) { section = /casual/i.test(raw); continue; }   // a heading row: Casuals / Permanent …
      const nm = nameOf(raw), name = nm.name; if (nm.casual || section || (tc >= 0 && /casual/i.test(r[tc]))) casualSet.add(name);
      if (hc >= 0 && r[hc]) hoursOf[name] = r[hc];
      hd.forEach((d, i) => { if (!d) return; const st = statusOf(r[i]); if (st) entries.push({ name, date: d, on: st.on, text: st.text }); });
    }
  } else if (nWd >= 3) {
    layout = "weekly"; const tc = head.findIndex((c, i) => i > 0 && wdayOf(c) < 0 && TYPE_H.test(c)), hc = head.findIndex((c, i) => i > 0 && wdayOf(c) < 0 && HOURS_H.test(c));
    let section = false;
    for (const r of body) {
      const raw = r[0]; if (!raw) continue;
      if (SECTION_RE.test(raw) && head.every((c, i) => i === 0 || wdayOf(c) < 0 || !r[i])) { section = /casual/i.test(raw); continue; }
      const nm = nameOf(raw), name = nm.name; if (nm.casual || section || (tc >= 0 && /casual/i.test(r[tc]))) casualSet.add(name);
      if (hc >= 0 && r[hc]) hoursOf[name] = r[hc];
      head.forEach((c, i) => { const w = i > 0 ? wdayOf(c) : -1; if (w < 0) return; const st = statusOf(r[i]); if (st) entries.push({ name, wday: w, on: st.on, text: st.text }); });
    }
  } else if (nameC >= 0 && (dateC >= 0 || (fromC >= 0 && toC >= 0))) {
    layout = "list";
    const tC = findCol(EMP_H), sC = findCol(START_H), eC = findCol(END_H), shC = head.findIndex((c, i) => SHIFT_H.test(c) && i !== nameC && i !== dateC), stC = head.findIndex((c, i) => STATUS_H.test(c) && i !== nameC);
    for (const r of body) {
      const nm = nameOf(r[nameC]), name = nm.name; if (!name) continue;
      if (nm.casual || (tC >= 0 && /casual/i.test(r[tC]))) casualSet.add(name);
      const tm = sC >= 0 && eC >= 0 && sC !== fromC && r[sC] && r[eC] ? `${r[sC]}–${r[eC]}` : "";
      const st = (stC >= 0 && statusOf(r[stC])) || (shC >= 0 && statusOf(r[shC])) || (tm ? { on: true, text: tm } : null) || { on: dateC >= 0, text: dateC >= 0 ? "" : "Leave" };
      const text = st.on ? (tm && !st.text ? tm : st.text || tm) : st.text;
      if (dateC >= 0 && D(r[dateC], { serial: true })) entries.push({ name, date: D(r[dateC], { serial: true }), on: st.on, text });
      else if (fromC >= 0 && toC >= 0) { const a = D(r[fromC], { serial: true }), b = D(r[toC], { serial: true }) || a; if (a) each(a, b < a ? a : b, (d) => entries.push({ name, date: d, on: st.on, text })); }
    }
  } else if (col0Dates >= 2) {
    layout = "grid-t";
    const names = head.map((c) => nameOf(c)); names.forEach((n) => { if (n.casual) casualSet.add(n.name); });
    for (const r of body) { const d = D(r[0], { serial: true }); if (!d) continue; head.forEach((c, i) => { const name = names[i].name; if (i === 0 || !name) return; const st = statusOf(r[i]); if (st) entries.push({ name, date: d, on: st.on, text: st.text }); }); }
  } else throw new Error("I could not tell how this sheet is laid out - put the staff names down the first column and the dates (or Mon … Sun) across the top, or one row per shift with a Name and a Date column");
  if (!entries.length) throw new Error("the sheet's table has no availability in it (every day cell is empty)");
  // the period: given, else the dates the sheet covers (a weekly pattern: this month)
  const dated = entries.filter((e) => e.date).map((e) => e.date).sort();
  const now = new Date(), m0 = iso(now.getFullYear(), now.getMonth() + 1, 1), m1 = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0));
  let from = parseDate(o.from, { year: yearHint }) || dated[0] || m0, to = parseDate(o.to, { year: yearHint }) || dated[dated.length - 1] || iso(m1.getUTCFullYear(), m1.getUTCMonth() + 1, m1.getUTCDate());
  if (to < from) { const t = from; from = to; to = t; }
  const names = []; entries.forEach((e) => { if (!names.includes(e.name)) names.push(e.name); });
  const days = {}, put = (d, e) => { const x = days[d] || (days[d] = { on: [], off: [] }), L = e.on ? x.on : x.off, old = L.find((q) => q.name === e.name); if (old) { if (e.text && !old.text.includes(e.text)) old.text = old.text ? old.text + ", " + e.text : e.text; } else L.push({ name: e.name, text: e.text }); };
  each(from, to, (d, wd) => { days[d] = { on: [], off: [] }; entries.forEach((e) => { if (e.date === d || (e.wday != null && e.wday === wd)) put(d, e); }); });
  for (const d of Object.keys(days)) { const x = days[d]; x.off = x.off.filter((q) => !x.on.some((p) => p.name === q.name)); const ord = (a, b) => names.indexOf(a.name) - names.indexOf(b.name); x.on.sort(ord); x.off.sort(ord); }
  const outside = dated.filter((d) => d < from || d > to).length; if (outside) notes.push(`${outside} day entr${outside === 1 ? "y is" : "ies are"} outside the period and left out`);
  if (o.casual) names.forEach((n) => casualSet.add(n));   // a sheet of casuals
  return { layout, staff: names.map((name, i) => Object.assign({ name, color: COLORS[i % COLORS.length], casual: casualSet.has(name) }, hoursOf[name] ? { hours: String(hoursOf[name]).slice(0, 40) } : {})), days, from, to, notes };
}
/** a second roster (a Casuals sheet) added to the first: its staff after (a name in both = one person, as the first sheet says), its days
 *  merged; colours dealt again in order (pure) */
function mergeRoster(a, b) {
  const staff = a.staff.map((x) => Object.assign({}, x)); b.staff.forEach((x) => { const s0 = staff.find((y) => y.name === x.name); if (!s0) staff.push(Object.assign({}, x)); });
  staff.forEach((x, i) => { x.color = COLORS[i % COLORS.length]; });
  const days = {}, ord = (p, q) => staff.findIndex((s0) => s0.name === p.name) - staff.findIndex((s0) => s0.name === q.name);
  for (const d of new Set(Object.keys(a.days).concat(Object.keys(b.days)))) {
    const x = { on: [], off: [] }; [a.days[d], b.days[d]].forEach((y) => { if (!y) return; y.on.forEach((q) => { if (!x.on.some((z) => z.name === q.name)) x.on.push(Object.assign({}, q)); }); y.off.forEach((q) => { if (!x.off.some((z) => z.name === q.name)) x.off.push(Object.assign({}, q)); }); });
    x.off = x.off.filter((q) => !x.on.some((z) => z.name === q.name)); x.on.sort(ord); x.off.sort(ord); days[d] = x;
  }
  return Object.assign({}, a, { staff, days, from: a.from < b.from ? a.from : b.from, to: a.to > b.to ? a.to : b.to, notes: a.notes.concat(b.notes) });
}

/* ---- reading the file */
/** a CSV / TSV text -> rows (quotes, doubled quotes, the delimiter guessed from the first line) */
function csvRows(text) {
  const t = String(text || "").replace(/^\uFEFF/, ""), first = t.split(/\r?\n/)[0] || "", dl = ["\t", ";", ","].map((c) => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"' && cell === "") q = true; else if (ch === dl) { row.push(cell); cell = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const isDateFmt = (f) => /(^|[^"\\])[dy]|mmm|m\/|\/m|d\//i.test(String(f || "").replace(/"[^"]*"/g, "")) && !/^general$/i.test(String(f || ""));
const isTimeFmt = (f) => /h+:mm|\bam\/pm\b/i.test(String(f || ""));
/** an exceljs cell -> its text as the sheet shows it (dates "YYYY-MM-DD", times "HH:MM") */
function cellText(cell) {
  let v = cell.value;
  if (v && typeof v === "object" && !(v instanceof Date)) { if (v.richText) v = v.richText.map((r) => r.text).join(""); else if ("result" in v) v = v.result; else if (v.text != null) v = v.text; else if (v.error) v = ""; }
  const t2 = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`, d2 = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  if (v instanceof Date) { if (v.getUTCFullYear() < 1901) return t2(v); return v.getUTCHours() || v.getUTCMinutes() ? d2(v) + " " + t2(v) : d2(v); }
  if (typeof v === "number") {
    const f = cell.numFmt;
    if (v >= 0 && v < 1 && isTimeFmt(f)) { const m = Math.round(v * 1440); return `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`; }
    if (v > 20000 && v < 80000 && isDateFmt(f)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000); return d2(d); }
    return String(v);
  }
  if (typeof v === "boolean") return v ? "yes" : "no";
  return v == null ? "" : String(v);
}
/** the file -> {rows, sheet, sheets} (.xlsx: the named sheet, else the first one with a table) */
async function readRows(buf, fileName, opts) {
  const o = opts || {}, n = String(fileName || "").toLowerCase();
  if (!buf || !buf.length) throw new Error("no file came");
  if (buf[0] === 0x50 && buf[1] === 0x4b) {
    const ExcelJS = require("exceljs"), wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
    const sheets = [], data = {};
    wb.eachSheet((ws) => {
      if (ws.state === "hidden" || ws.state === "veryHidden") return;
      const rows = []; ws.eachRow({ includeEmpty: true }, (row, rn) => { if (rn > 3000) return; const r = []; row.eachCell({ includeEmpty: true }, (cell, cn) => { if (cn <= 400) r[cn - 1] = cellText(cell); }); rows[rn - 1] = Array.from(r, (x) => x || ""); });
      sheets.push(ws.name); data[ws.name] = Array.from(rows, (x) => x || []);
    });
    if (!sheets.length) throw new Error("there are no sheets in that workbook");
    const name = o.sheet && data[o.sheet] ? o.sheet : sheets.find((s) => data[s].filter((r) => r.filter(Boolean).length >= 2).length >= 2) || sheets[0];
    return { rows: data[name], sheet: name, sheets };
  }
  if (buf[0] === 0xd0 && buf[1] === 0xcf) throw new Error("that is an old .xls workbook - save it as .xlsx (or .csv) in Excel first");
  if (/\.(csv|tsv|txt)$/.test(n) || !/\.\w+$/.test(n)) return { rows: csvRows(buf.toString("utf8")), sheet: "", sheets: [] };
  throw new Error("that is not a spreadsheet I can read - an .xlsx or a .csv");
}
module.exports = { MONTHS, WDAYS, COLORS, iso, parseDate, statusOf, nameOf, parseRoster, mergeRoster, csvRows, cellText, readRows };
