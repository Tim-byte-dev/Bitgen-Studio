// lib/sheetXlsx.js — ▦ SPREADSHEET .XLSX IN + OUT (2.824.0), with exceljs (MIT).
//
// Tim: "can we use the llm to look through an excel file and format it like a dashboard in our spreadsheet. and continue
// next" (next = the agreed .xlsx / .csv step). Our workbook model (lib/sheetFiles.js) <-> an .xlsx:
//   values (numbers, text, booleans, dates -> day serials), formulas (+ the file's own last result kept as cell.c, so a
//   function our engine does not know still shows the right value), number format codes (the same codes - sheetfmt.js),
//   fonts, fills (solid / the 17 patterns / two-colour gradients), borders (13 styles + diagonals), alignment (incl.
//   centre across selection, indent, rotation, vertical text, wrap, shrink), protection (locked / hidden + the sheet's),
//   merges, column widths, row heights, frozen panes, sheet names, the active sheet.
//   fromXlsx(buffer) -> {sheets, active, notes}      toXlsx(doc, results) -> Buffer (results: [{A1: value}] per sheet)
// Theme colours are turned into plain colours (Office's default theme + tint). Charts in an .xlsx are not read and ours
// are not written (exceljs has no charts) - said in notes.
"use strict";

const EPOCH = Date.UTC(1899, 11, 30);
const THEME = ["FFFFFF", "000000", "E7E6E6", "44546A", "4472C4", "ED7D31", "A5A5A5", "FFC000", "5B9BD5", "70AD47", "0563C1", "954F72"];
const PAT_IN = { darkGray: "gray75", mediumGray: "gray50", lightGray: "gray25", gray125: "gray125", gray0625: "gray0625" };
const PAT_OUT = { gray75: "darkGray", gray50: "mediumGray", gray25: "lightGray" };
const PATS = new Set(["darkHorizontal", "darkVertical", "darkDown", "darkUp", "darkGrid", "darkTrellis", "lightHorizontal", "lightVertical", "lightDown", "lightUp", "lightGrid", "lightTrellis", "gray125", "gray0625"]);
const LINES = new Set(["hair", "dotted", "dashDotDot", "dashDot", "dashed", "thin", "mediumDashDotDot", "slantDashDot", "mediumDashDot", "mediumDashed", "medium", "thick", "double"]);

function colName(i) { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
const addr = (c, r) => colName(c) + (r + 1);
function tint(hex, t) {
  if (!t) return hex;
  const n = parseInt(hex, 16), ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t));
  return ch.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("").toUpperCase();
}
/** an exceljs colour -> "#rrggbb" (or null) */
function colorIn(c) {
  if (!c || typeof c !== "object") return null;
  if (typeof c.argb === "string" && /^[0-9a-f]{6,8}$/i.test(c.argb)) return "#" + c.argb.slice(-6).toLowerCase();
  if (Number.isInteger(c.theme) && THEME[c.theme]) return "#" + tint(THEME[c.theme], +c.tint || 0).toLowerCase();
  return null;
}
const colorOut = (h) => (typeof h === "string" && /^#[0-9a-f]{3,8}$/i.test(h) ? { argb: "FF" + (h.length === 4 ? h.slice(1).split("").map((x) => x + x).join("") : h.slice(1, 7)).toUpperCase() } : undefined);
const sideIn = (b) => (b && LINES.has(b.style) ? Object.assign({ s: b.style }, colorIn(b.color) ? { c: colorIn(b.color) } : {}) : null);
const sideOut = (b) => (!b ? undefined : b === 1 || b === true ? { style: "thin" } : LINES.has(b.s) ? Object.assign({ style: b.s }, b.c ? { color: colorOut(b.c) } : {}) : undefined);

/* ------------------------------------------------------------------ in */
function styleIn(cell) {
  const s = {}, f = cell.font || {}, a = cell.alignment || {}, fl = cell.fill, bd = cell.border || {}, pr = cell.protection;
  if (f.bold) s.b = true; if (f.italic) s.i = true; if (f.strike) s.strike = true;
  if (f.underline) s.u = f.underline === "double" ? "double" : f.underline === "singleAccounting" ? "acc" : f.underline === "doubleAccounting" ? "dacc" : true;
  if (f.vertAlign === "superscript") s.sup = true; else if (f.vertAlign === "subscript") s.sub = true;
  if (f.name && !/^(calibri|aptos( narrow)?)$/i.test(f.name)) s.font = String(f.name).replace(/[^\w \-.]/g, "").slice(0, 64);
  if (f.size && Math.abs(f.size - 11) > 0.01) s.size = Math.round(f.size * 2) / 2;
  const fc = colorIn(f.color);
  const H = { left: "left", center: "center", right: "right", fill: "fill", justify: "justify", centerContinuous: "centerSel", distributed: "distributed" };
  if (H[a.horizontal]) s.align = H[a.horizontal];
  const V = { top: "top", middle: "center", justify: "justify", distributed: "distributed" };
  if (V[a.vertical]) s.valign = V[a.vertical];
  if (a.wrapText) s.wrap = true; if (a.shrinkToFit) s.shrink = true;
  if (a.indent) s.indent = Math.min(15, a.indent);
  if (a.readingOrder === "rtl") s.dir = "rtl";
  if (a.textRotation === "vertical" || a.textRotation === 255) s.stack = true;
  else if (typeof a.textRotation === "number" && a.textRotation) s.rot = a.textRotation > 90 ? 90 - a.textRotation : a.textRotation;
  if (fl && fl.type === "pattern" && fl.pattern && fl.pattern !== "none") {
    if (fl.pattern === "solid") { const c = colorIn(fl.fgColor); if (c) s.bg = c; }
    else { const t = PAT_IN[fl.pattern] || (PATS.has(fl.pattern) ? fl.pattern : null); if (t) { const bgc = colorIn(fl.bgColor); if (bgc) s.bg = bgc; s.pat = Object.assign({ t }, colorIn(fl.fgColor) ? { c: colorIn(fl.fgColor) } : {}); } }
  } else if (fl && fl.type === "gradient" && Array.isArray(fl.stops) && fl.stops.length >= 2) {
    const c1 = colorIn(fl.stops[0].color), c2 = colorIn(fl.stops[fl.stops.length - 1].color);
    if (c1 && c2) { const deg = ((+fl.degree || 0) % 360 + 360) % 360; s.grad = { c1, c2, d: fl.gradient === "path" ? "c" : deg === 90 || deg === 270 ? "h" : deg === 45 || deg === 225 ? "dd" : deg === 135 || deg === 315 ? "du" : "v" }; }
  }
  // the text colour: black (or automatic) text on no fill = our theme's ink (the grid is dark); on a light fill it stays black
  const light = (h) => { if (!h) return false; const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.55; };
  const under = s.grad ? s.grad.c1 : s.bg;
  if (fc && fc !== "#000000") s.color = fc; else if (under && light(under)) s.color = "#000000";
  const b = {};
  for (const [k, side] of [["t", "top"], ["r", "right"], ["b", "bottom"], ["l", "left"]]) { const o = sideIn(bd[side]); if (o) b[k] = o; }
  if (bd.diagonal) { const o = sideIn(bd.diagonal); if (o && bd.diagonal.up) b.d1 = o; if (o && bd.diagonal.down) b.d2 = o; }
  if (Object.keys(b).length) s.bd = b;
  if (pr && pr.locked === false) s.unlock = true; if (pr && pr.hidden) s.hide = true;
  return Object.keys(s).length ? s : null;
}
const calc = () => require("../ext/sheetdock/sheetcalc.js");
/** 3.518.0: words that look like something else (007, 5/12/2026, TRUE) stay the words they are in the file - they came in as 7, a date, TRUE */
function wordsIn(v, isText) { return !isText && v !== "" && (v[0] === "'" || (v[0] === "=" && v.length > 1) || typeof calc().parseInput(v).value !== "string") ? "'" + v : v; }
function valueIn(v, isText) {
  if (v == null) return { raw: null };
  if (typeof v === "number") return { raw: String(v) };
  if (typeof v === "boolean") return { raw: v ? "TRUE" : "FALSE" };
  if (v instanceof Date) return { raw: String(+((v.getTime() - EPOCH) / 86400000).toFixed(10)), date: true };
  if (typeof v === "string") return { raw: wordsIn(v, isText) };
  if (typeof v === "object") {
    if (v.richText) return { raw: wordsIn(v.richText.map((r) => r.text).join(""), isText) };
    if (v.error) return { raw: v.error };
    if (v.text != null && v.hyperlink) return { raw: wordsIn(v.text && v.text.richText ? v.text.richText.map((r) => r.text).join("") : String(v.text), isText) };
    if ("result" in v || v.formula || v.sharedFormula) return { result: v.result };
  }
  return { raw: String(v) };
}
async function fromXlsx(buf) {
  const ExcelJS = require("exceljs");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const notes = [], sheets = [], left = new Set();
  let active = 0;
  let constants = null, ledger = null;
  wb.eachSheet((ws) => {
    if (sheets.length >= 200) return;
    { const k = constantsIn(ws); if (k) { constants = k.constants; ledger = k.ledger; return; } }   // 2.828+: bitGen's own Constants sheet -> 📌 Constants
    if (ws.state === "hidden" || ws.state === "veryHidden") notes.push(`"${ws.name}" was hidden in the file - shown here`);
    const S = { name: String(ws.name).replace(/[\[\]*?:\\/]/g, "").slice(0, 60) || "Sheet" + (sheets.length + 1), cells: {}, cols: {}, rows: {}, merges: [], freeze: { r: 0, c: 0 } };
    let n = 0;
    ws.eachRow({ includeEmpty: true }, (row, rn) => {
      if (row.height && row.customHeight !== false && Math.abs(row.height - 15) > 0.5) S.rows[rn - 1] = Math.min(2000, Math.round(row.height * 4 / 3));
      row.eachCell({ includeEmpty: true }, (cell, cn) => {
        if (n++ > 400000) return;
        const k = addr(cn - 1, rn - 1), o = {};
        if (cell.isMerged && cell.master && cell.master.address !== cell.address) { const st = styleIn(cell); if (st) S.cells[k] = { s: st }; return; }
        let formula = null; try { formula = cell.formula || (cell.value && cell.value.formula) || null; } catch (e) { formula = null; }
        if (formula) { o.v = "=" + String(formula).replace(/^=/, "").replace(/_xlfn\.|_xlws\./g, ""); const res = cell.value && typeof cell.value === "object" ? cell.value.result : undefined; if (res != null) { const r = valueIn(res); if (r.raw != null) o.c = r.raw; } }
        else { const r = valueIn(cell.value, cell.numFmt === "@"); if (r.raw != null && r.raw !== "") o.v = r.raw; }
        // built-in format 14 (the locale's short date) comes as "mm-dd-yy" - shown day first, as here
        if (cell.numFmt && !/^general$/i.test(cell.numFmt)) o.f = /^mm-dd-yy$/i.test(cell.numFmt) ? "d/mm/yyyy" : String(cell.numFmt).slice(0, 255);
        else if (o.v != null && cell.value instanceof Date) o.f = "d/mm/yyyy";
        const st = styleIn(cell); if (st) o.s = st;
        if (Object.keys(o).length) S.cells[k] = o;
      });
    });
    (ws.columns || []).forEach((col, i) => { if (col && col.width && Math.abs(col.width - 9.140625) > 0.2 && Math.abs(col.width - 8.43) > 0.2) S.cols[i] = Math.max(16, Math.min(2000, Math.round(col.width * 7 + 5))); });
    const merges = (ws.model && ws.model.merges) || [];
    S.merges = merges.filter((m) => /^[A-Z]{1,3}\d+:[A-Z]{1,3}\d+$/.test(m)).slice(0, 5000);
    const v = (ws.views || [])[0];
    if (v && v.state === "frozen") S.freeze = { r: Math.min(100, +v.ySplit || 0), c: Math.min(50, +v.xSplit || 0) };
    if (ws.sheetProtection && ws.sheetProtection.sheet) S.protect = true;
    { const f = ws.autoFilter, m = typeof f === "string" ? /^\$?([A-Z]{1,3})\$?(\d+):\$?([A-Z]{1,3})\$?(\d+)$/.exec(f) : null; if (m) S.filter = { r: +m[2] - 1, r2: +m[4] - 1, c1: calc().colIndex(m[1]), c2: calc().colIndex(m[3]), cols: {} }; }   // 3.518.0
    try { if ((ws.conditionalFormattings || []).length) left.add("conditional formats"); if (Object.keys((ws.dataValidations || {}).model || {}).length) left.add("drop-down lists"); if (ws.getImages().length) left.add("pictures"); } catch (e) { /* only the note */ }
    if (v && v.tabSelected) active = sheets.length;
    if (n > 400000) notes.push(`"${S.name}": only the first 400,000 cells were read`);
    sheets.push(S);
  });
  if (!sheets.length) throw Object.assign(new Error("there are no sheets in that file"), { status: 400 });
  // 3.518.0: the file's named cells (=Rate*B2) read as the cells they are; what this spreadsheet cannot work out is said, not left to go stale
  const names = new Map(); try { for (const n of wb.definedNames.model || []) if (n && n.ranges && n.ranges.length === 1 && !/^_xlnm/i.test(n.name)) names.set(String(n.name).toLowerCase(), n.ranges[0]); } catch (e) { /* none */ }
  const Cc = calc(), known = new Set(Cc.FUNCS), odd = new Set(); let stale = 0;
  for (const S of sheets) for (const o of Object.values(S.cells)) {
    if (!o.v || o.v[0] !== "=" || o.f === "@") continue;
    let T; try { T = Cc.tokenize(o.v.slice(1)); } catch (e) { stale++; continue; }
    if (T.some((t) => t.t === "name" && names.has(t.v.toLowerCase()))) { const b = o.v.slice(1); let x = "", last = 0; for (const t of T) if (t.t === "name" && names.has(t.v.toLowerCase())) { x += b.slice(last, t.at) + names.get(t.v.toLowerCase()); last = t.at + t.len; } o.v = "=" + x + b.slice(last); try { T = Cc.tokenize(o.v.slice(1)); } catch (e) { stale++; continue; } }
    const un = T.filter((t) => (t.t === "fn" && !known.has(t.v)) || t.t === "name"); if (un.length) { stale++; un.forEach((t) => odd.add(t.v)); }
  }
  if (stale) notes.push(`${stale} formula${stale === 1 ? "" : "s"} use something this spreadsheet does not have${odd.size ? " (" + [...odd].slice(0, 6).join(", ") + (odd.size > 6 ? " …" : "") + ")" : ""} - they show the file's last result and do not recalculate`);
  if (buf.includes("xl/charts/")) left.add("charts");
  if (left.size) notes.push(`not brought in: ${[...left].join(", ")}`);
  const out = { sheets, active, notes };
  if (constants && constants.length) { out.constants = constants; if (ledger) out.ledger = { sheet: ledger }; notes.push(`📌 ${constants.length} constant${constants.length === 1 ? "" : "s"} read from the "Constants" sheet`); }
  return out;
}

/* ------------------------------------------------------------------ out */
function styleOut(xc, s, f) {
  if (f && !/^general$/i.test(f)) xc.numFmt = f;
  if (!s) return;
  const font = {};
  if (s.b) font.bold = true; if (s.i) font.italic = true; if (s.strike) font.strike = true;
  if (s.u) font.underline = s.u === true ? true : s.u === "acc" ? "singleAccounting" : s.u === "dacc" ? "doubleAccounting" : "double";
  if (s.sup) font.vertAlign = "superscript"; else if (s.sub) font.vertAlign = "subscript";
  if (s.font) font.name = s.font; if (s.size) font.size = s.size;
  if (s.color) font.color = colorOut(s.color);
  if (Object.keys(font).length) xc.font = font;
  const al = {};
  const H = { left: "left", center: "center", right: "right", fill: "fill", justify: "justify", centerSel: "centerContinuous", distributed: "distributed" };
  if (H[s.align]) al.horizontal = H[s.align];
  const V = { top: "top", center: "middle", justify: "justify", distributed: "distributed" };
  if (V[s.valign]) al.vertical = V[s.valign];
  if (s.wrap) al.wrapText = true; if (s.shrink) al.shrinkToFit = true; if (s.indent) al.indent = s.indent;
  if (s.dir === "rtl") al.readingOrder = "rtl";
  if (s.stack) al.textRotation = "vertical"; else if (s.rot) al.textRotation = s.rot;
  if (Object.keys(al).length) xc.alignment = al;
  if (s.grad) { const d = s.grad.d; xc.fill = d === "c" ? { type: "gradient", gradient: "path", center: { left: 0.5, top: 0.5 }, stops: [{ position: 0, color: colorOut(s.grad.c2) }, { position: 1, color: colorOut(s.grad.c1) }] } : { type: "gradient", gradient: "angle", degree: d === "h" ? 90 : d === "dd" ? 45 : d === "du" ? 135 : 0, stops: [{ position: 0, color: colorOut(s.grad.c1) }, { position: 1, color: colorOut(s.grad.c2) }] }; }
  else if (s.pat && s.pat.t) xc.fill = { type: "pattern", pattern: PAT_OUT[s.pat.t] || s.pat.t, fgColor: colorOut(s.pat.c || "#000000"), bgColor: s.bg ? colorOut(s.bg) : undefined };
  else if (s.bg) xc.fill = { type: "pattern", pattern: "solid", fgColor: colorOut(s.bg) };
  if (s.bd) {
    const b = {};
    for (const [k, side] of [["t", "top"], ["r", "right"], ["b", "bottom"], ["l", "left"]]) { const o = sideOut(s.bd[k]); if (o) b[side] = o; }
    if (s.bd.d1 || s.bd.d2) b.diagonal = Object.assign(sideOut(s.bd.d1 || s.bd.d2) || { style: "thin" }, { up: !!s.bd.d1, down: !!s.bd.d2 });
    if (Object.keys(b).length) xc.border = b;
  }
  if (s.unlock || s.hide) xc.protection = { locked: !s.unlock, hidden: !!s.hide };
}
/** what is typed in a cell -> the value Excel gets. 3.518.0: $1,200.50, 5/12/2026, 12% and 9:30 went out as WORDS - no sum in Excel saw them */
function plainValue(raw) {
  const p = calc().parseInput(String(raw)), v = p.value;
  return v && typeof v === "object" ? { value: { error: v.err } } : { value: v, fmt: p.fmt && p.fmt !== "text" ? p.fmt : null };
}
// functions younger than Excel 2007 are written with a prefix in the file (without it Excel shows #NAME?)
const XLFN = new Set("XLOOKUP IFS SWITCH MAXIFS MINIFS TEXTJOIN CONCAT IFNA XOR DAYS ISOWEEKNUM UNICHAR UNICODE NUMBERVALUE ISFORMULA CEILING.MATH FLOOR.MATH STDEV.S STDEV.P VAR.S VAR.P MODE.SNGL PERCENTILE.INC QUARTILE.INC RANK.EQ FORECAST.LINEAR TEXTBEFORE TEXTAFTER".split(" "));
const NEWER = { FILTER: "_xlfn._xlws.", SORT: "_xlfn._xlws." };          // ones we do not have, from an Excel file: they go back as they came
"UNIQUE SEQUENCE SORTBY XMATCH RANDARRAY TOCOL TOROW VSTACK HSTACK TAKE DROP CHOOSECOLS CHOOSEROWS EXPAND WRAPROWS WRAPCOLS TEXTSPLIT VALUETOTEXT ARRAYTOTEXT BYROW BYCOL NORM.DIST NORM.INV NORM.S.DIST NORM.S.INV T.DIST T.INV T.TEST CHISQ.DIST CHISQ.TEST F.DIST CONFIDENCE.NORM CONFIDENCE.T COVARIANCE.P COVARIANCE.S PERCENTILE.EXC QUARTILE.EXC PERCENTRANK.INC PERCENTRANK.EXC RANK.AVG MODE.MULT BINOM.DIST POISSON.DIST EXPON.DIST NETWORKDAYS.INTL WORKDAY.INTL ACOT COT CSC SEC COMBINA PERMUTATIONA BASE DECIMAL ARABIC BITAND BITOR BITXOR FORMULATEXT SHEET SHEETS ISOWEEKNUM PDURATION RRI ENCODEURL".split(" ")
  .forEach((k) => { NEWER[k] = /\.INTL$/.test(k) ? "" : "_xlfn."; });
const OURS = new Set(["CONST", "PAIDTO", "COUNTUNIQUE"]);
/** our formula -> {formula, array} as Excel writes it, {own: true} when only bitGen has it (its value goes instead), {bad: true} when it does not
 *  read (Excel calls the whole file damaged over one of those); names = our sheet names -> the file's */
function formulaOut(text, names, fromFile) {
  const Cc = calc(), b = String(text).slice(1), q = require("../ext/sheetdock/sheetedit.js").quoteName; let T, ast;
  try { T = Cc.tokenize(b); ast = Cc.parse(b); } catch (e) { return { bad: true }; }
  if (T.some((t) => t.t === "name" || (t.t === "fn" && (OURS.has(t.v) || (!Cc.FUNCS.includes(t.v) && !fromFile))))) return { own: true };
  let x = "", last = 0;
  for (const t of T) {
    let w = null;
    if (t.t === "fn" && XLFN.has(t.v)) w = "_xlfn." + t.v; else if (t.t === "fn" && fromFile && !Cc.FUNCS.includes(t.v) && NEWER[t.v]) w = NEWER[t.v] + t.v; else if (t.t === "op" && b[t.at] === ";") w = ",";
    else if (t.t === "ref" && t.sheet != null) w = q((names && names.get(t.sheet.toLowerCase())) || t.sheet) + "!" + t.v;
    if (w != null) { x += b.slice(last, t.at) + w; last = t.at + t.len; }
  }
  // a range worked out cell by cell inside an ordinary function (SUM(IF(A1:A9="x",B1:B9))) is an array formula there; SUMPRODUCT does it itself
  const many = (n) => !n ? false : n.k === "range" ? n.r1 !== n.r2 || n.c1 !== n.c2 : n.k === "bin" ? many(n.a) || many(n.b) : n.k === "neg" || n.k === "pct" ? many(n.e) : n.k === "fn" ? (n.v === "IF" ? many(n.args[0]) : n.args.some((a, i) => many(a) && Cc.lifts(n.v, i))) : false;
  const needs = (n) => !n ? false : (n.k !== "range" && many(n)) || (n.k === "bin" ? needs(n.a) || needs(n.b) : n.k === "neg" || n.k === "pct" ? needs(n.e) : n.k === "fn" && n.v !== "SUMPRODUCT" ? n.args.some(needs) : false);
  return { formula: x + b.slice(last), array: needs(ast) };
}
/** sheet names as Excel takes them: 31 letters, no ' at either end, one of each -> Map(ours in small letters -> theirs) */
function namesOut(sheets) {
  const used = new Set(), out = new Map();
  for (const S of sheets) {
    const base = S.name.replace(/^'+|'+$/g, "") || "Sheet"; let n = base.slice(0, 31).trim(), i = 2; if (/^history$/i.test(n)) n = "History_";
    while (used.has(n.toLowerCase())) { const t = ` (${i++})`; n = base.slice(0, 31 - t.length).trim() + t; }
    used.add(n.toLowerCase()); out.set(S.name.toLowerCase(), n);
  }
  return out;
}
/* 2.829.0 (Tim: "add the constants sheet to excel export"): the 📌 Constants as a sheet of their own - one row per amount (its
   From / To dates), Ledger in J1:K1 - read back into the Constants when the .xlsx is opened in bitGen again (constantsIn). */
const CONST_HEAD = ["Type", "Income / Expense", "Amount", "Every", "From", "To", "Description", "Entered by ⟳"];
const isoDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
const dayBefore = (iso) => { const d = isoDate(iso); return d ? new Date(d.getTime() - 86400000) : null; };
function constantsOut(wb, d, names) {
  if (!Array.isArray(d.constants) || !d.constants.length) return;
  let name = "Constants", i = 2; while (names.has(name.toLowerCase())) name = `Constants (${i++})`;
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.addRow(CONST_HEAD);
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF203864" } }; });
  for (const k of d.constants) {
    const R = (k.rates || []).slice().sort((a, b) => (a.start < b.start ? -1 : 1));
    R.forEach((r, j) => {
      const to = j + 1 < R.length ? dayBefore(R[j + 1].start) : k.end ? isoDate(k.end) : null;
      const row = ws.addRow([k.name, k.kind === "income" ? "Income" : "Expense", +r.amount, r.every, isoDate(r.start), to, k.desc || "", k.manual ? "no" : "yes"]);
      row.getCell(3).numFmt = '"$"#,##0.00'; row.getCell(5).numFmt = "d/mm/yyyy"; row.getCell(6).numFmt = "d/mm/yyyy";
    });
  }
  if (d.ledger && d.ledger.sheet) { ws.getCell("J1").value = "Ledger"; ws.getCell("J1").font = { bold: true }; ws.getCell("K1").value = d.ledger.sheet; }
  [16, 16, 12, 11, 12, 12, 28, 13, 2, 9, 16].forEach((w, c) => { ws.getColumn(c + 1).width = w; });
}
/** a sheet that is bitGen's Constants sheet -> {constants, ledger} (null when it is not one) */
function constantsIn(ws) {
  if (!/^constants( \(\d+\))?$/i.test(String(ws.name || ""))) return null;
  const txt = (v) => (v == null ? "" : typeof v === "object" && v.richText ? v.richText.map((x) => x.text).join("") : typeof v === "object" && v.text ? v.text : String(v)).trim();
  const head = CONST_HEAD.map((h, c) => txt(ws.getCell(1, c + 1).value));
  if (head.slice(0, 5).join("|") !== CONST_HEAD.slice(0, 5).join("|")) return null;
  const iso = (v) => { if (v instanceof Date) return v.toISOString().slice(0, 10); const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(txt(v)); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : /^\d{4}-\d{2}-\d{2}$/.test(txt(v)) ? txt(v) : null; };
  const by = new Map();
  ws.eachRow((row, rn) => {
    if (rn === 1) return;
    const name = txt(row.getCell(1).value); if (!name) return;
    const amount = +(typeof row.getCell(3).value === "object" && row.getCell(3).value && row.getCell(3).value.result != null ? row.getCell(3).value.result : row.getCell(3).value);
    const start = iso(row.getCell(5).value); if (!start || !isFinite(amount)) return;
    let k = by.get(name.toLowerCase());
    if (!k) { k = { id: "k" + (by.size + 1), name, kind: /^income$/i.test(txt(row.getCell(2).value)) ? "income" : "expense", rates: [] }; by.set(name.toLowerCase(), k); }
    k.rates.push({ amount, every: txt(row.getCell(4).value).toLowerCase() || "month", start });
    const desc = txt(row.getCell(7).value); if (desc) k.desc = desc;
    if (/^no$/i.test(txt(row.getCell(8).value))) k.manual = true;
    const to = iso(row.getCell(6).value); k._last = { start, to };
  });
  for (const k of by.values()) { k.rates.sort((a, b) => (a.start < b.start ? -1 : 1)); const last = k.rates[k.rates.length - 1]; if (k._last && k._last.start === last.start && k._last.to) k.end = k._last.to; delete k._last; }
  const lg = txt(ws.getCell("J1").value) === "Ledger" ? txt(ws.getCell("K1").value) : "";
  return { constants: [...by.values()], ledger: lg || null };
}
async function toXlsx(doc, results) {
  const ExcelJS = require("exceljs"), clean = require("./sheetFiles").clean;
  const d = clean(doc), wb = new ExcelJS.Workbook();
  wb.creator = "bitGen Studio"; wb.created = new Date();
  const names = namesOut(d.sheets), notes = []; let own = 0, bad = 0;
  for (let si = 0; si < d.sheets.length; si++) {
    const S = d.sheets[si];
    const ws = wb.addWorksheet(names.get(S.name.toLowerCase()), { views: [Object.assign(S.freeze && (S.freeze.r || S.freeze.c) ? { state: "frozen", xSplit: S.freeze.c, ySplit: S.freeze.r } : {}, si === d.active ? { tabSelected: true } : {})] });
    const res = (results && results[si]) || {};
    for (const [k, cell] of Object.entries(S.cells)) {
      const at = calc().parseAddr(k); if (!at || at.c >= calc().MAXC || at.r >= calc().MAXR) continue;      // past Excel's last column / row
      const xc = ws.getCell(k); let f = cell.f;
      if (cell.v != null) {
        if (cell.f === "@") xc.value = String(cell.v);
        else if (cell.v[0] === "=" && cell.v.length > 1) {
          const r = res[k] && typeof res[k] === "object" ? undefined : res[k] == null ? (cell.c == null ? undefined : plainValue(cell.c).value) : res[k], F = formulaOut(cell.v, names, cell.c != null);   // cell.c = the file's own last result
          if (F.formula) xc.value = F.array ? { formula: F.formula, result: r, shareType: "array", ref: k } : { formula: F.formula, result: r };
          else if ((F.own || cell.c != null) && r != null) { own++; xc.value = r; } else { bad++; xc.value = String(cell.v); }
        } else { const p = plainValue(cell.v); xc.value = p.value; if (!f && p.fmt) f = p.fmt; }
      }
      styleOut(xc, cell.s, f);
    }
    for (const [c, w] of Object.entries(S.cols)) ws.getColumn(+c + 1).width = Math.max(1, (w - 5) / 7);
    for (const [r, h] of Object.entries(S.rows)) ws.getRow(+r + 1).height = h * 0.75;
    for (const m of S.merges) { try { ws.mergeCells(m); } catch (e) { /* overlapping - left out */ } }
    if (S.filter && S.filter.r2 > S.filter.r) ws.autoFilter = { from: { row: S.filter.r + 1, column: S.filter.c1 + 1 }, to: { row: S.filter.r2 + 1, column: S.filter.c2 + 1 } };
    if (S.protect) await ws.protect("", { selectLockedCells: true, selectUnlockedCells: true });
  }
  constantsOut(wb, d, new Set([...names.values()].map((n) => n.toLowerCase())));   // 2.829.0
  if (own) notes.push(`${own} formula${own === 1 ? "" : "s"} Excel would not read (📌 constants, COUNTUNIQUE, table names …) went as ${own === 1 ? "its value" : "their values"}`);
  if (bad) notes.push(`${bad} formula${bad === 1 ? " that does" : "s that do"} not read went as text`);
  if ([...names].some(([a, n]) => a !== n.toLowerCase())) notes.push("long sheet names were shortened to Excel's 31 letters");
  return Object.assign(Buffer.from(await wb.xlsx.writeBuffer()), { notes });
}

module.exports = { formulaOut, namesOut, plainValue, valueIn, constantsIn, constantsOut, CONST_HEAD, fromXlsx, toXlsx, colorIn, styleIn, styleOut, tint, THEME };
