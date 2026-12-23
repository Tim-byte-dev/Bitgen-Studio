// bitGen Studio — lib/sheetFiles.js (2.822.0): ▦ SPREADSHEET - the workbooks, kept in the project.
//
// Tim: "continue with the spreadsheet please" (the agreed plan: an Excel-like docker of our own - ext/sheetdock; the
// formula engine is ext/sheetdock/sheetcalc.js). A workbook is a .bgs JSON file in projects/<project>/sheets/:
//   {v: 1, app: "bitGen Studio", sheets: [{name, cells: {"A1": {v: "raw text or =formula", f?: format, s?: style}},
//    cols: {"0": width}, rows: {"0": height}, merges: ["A1:B2"], freeze: {r, c}}], active}
//   dir()  list()  read(name)  write(name, doc)  remove(name)  - names are cleaned to <name>.bgs inside that folder
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");

const MAX = 40 * 1024 * 1024;
function bad(msg, status) { const e = new Error(msg); e.status = status || 400; return e; }
/** the sheets folder of the open project - or (3.518.0) of the one named, when it is still there (a workbook is saved where it came from) */
function dir(project) {
  let d = core.pDir("sheets");
  if (project && typeof project === "string") { const p = core.projDir(project); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) d = path.join(p, "sheets"); }
  fs.mkdirSync(d, { recursive: true }); return d;
}
const projectOf = (d) => path.basename(path.dirname(d));
/** a name that stays in the folder and ends in .bgs */
function safeName(n) {
  let b = path.basename(String(n || "")).replace(/\.bgs$/i, "").normalize("NFC").replace(/[^\p{L}\p{M}\p{N} ._()&-]+/gu, "_").replace(/^[.\s]+/, "").trim();   // 3.518.0: letters of every language (売上 and 予算 were both "_" - one written over the other)
  b = [...b].slice(0, 80).join(""); while (Buffer.byteLength(b) > 230) b = [...b].slice(0, -1).join("");
  if (!b) b = "Workbook";
  return b + ".bgs";
}
/** a posted workbook -> the kept shape (unknown keys dropped, sizes checked) */
// 2.823.0: a cell's looks - only known keys with safe values (they become CSS in the page)
const COLOR = /^#[0-9a-fA-F]{3,8}$/;
const LINE = new Set(["hair", "dotted", "dashDotDot", "dashDot", "dashed", "thin", "mediumDashDotDot", "slantDashDot", "mediumDashDot", "mediumDashed", "medium", "thick", "double"]);
const PATS = new Set(["gray75", "gray50", "gray25", "gray125", "gray0625", "darkHorizontal", "darkVertical", "darkDown", "darkUp", "darkGrid", "darkTrellis", "lightHorizontal", "lightVertical", "lightDown", "lightUp", "lightGrid", "lightTrellis"]);
const ENUM = { align: ["left", "center", "right", "fill", "justify", "centerSel", "distributed"], valign: ["top", "center", "justify", "distributed", "bottom"], dir: ["ltr", "rtl"], u: ["double", "acc", "dacc"] };
function cleanStyle(st) {
  if (!st || typeof st !== "object") return undefined;
  const o = {};
  for (const k of ["b", "i", "wrap", "shrink", "stack", "strike", "sup", "sub", "unlock", "hide"]) if (st[k] === true) o[k] = true;
  if (st.u === true) o.u = true; else if (ENUM.u.includes(st.u)) o.u = st.u;
  for (const k of ["align", "valign", "dir"]) if (ENUM[k].includes(st[k])) o[k] = st[k];
  for (const k of ["color", "bg"]) if (typeof st[k] === "string" && COLOR.test(st[k])) o[k] = st[k];
  const int = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
  if (int(st.indent, 1, 15) != null) o.indent = int(st.indent, 1, 15);
  if (int(st.rot, -90, 90)) o.rot = int(st.rot, -90, 90);
  if (int(st.dp, 0, 30) != null) o.dp = int(st.dp, 0, 30);
  { const n = Number(st.size); if (Number.isFinite(n) && n >= 1 && n <= 409) o.size = Math.round(n * 2) / 2; }
  if (typeof st.font === "string") { const f = st.font.replace(/[^\w \-.]/g, "").trim().slice(0, 64); if (f) o.font = f; }
  if (st.bd && typeof st.bd === "object") {
    const bd = {};
    for (const k of ["t", "r", "b", "l", "d1", "d2"]) { const v = st.bd[k]; if (v === 1 || v === true) bd[k] = 1; else if (v && typeof v === "object" && LINE.has(v.s)) bd[k] = Object.assign({ s: v.s }, typeof v.c === "string" && COLOR.test(v.c) ? { c: v.c } : {}); }
    if (Object.keys(bd).length) o.bd = bd;
  }
  if (st.pat && typeof st.pat === "object" && PATS.has(st.pat.t)) o.pat = Object.assign({ t: st.pat.t }, typeof st.pat.c === "string" && COLOR.test(st.pat.c) ? { c: st.pat.c } : {});
  if (st.grad && typeof st.grad === "object" && COLOR.test(String(st.grad.c1)) && COLOR.test(String(st.grad.c2))) o.grad = { c1: st.grad.c1, c2: st.grad.c2, d: ["h", "v", "du", "dd", "c"].includes(st.grad.d) ? st.grad.d : "c" };
  return Object.keys(o).length ? o : undefined;
}

// 2.824.0: charts on a sheet (ext/sheetdock/sheetchart.js)
const CHART_TYPES = new Set(["column", "bar", "line", "area", "pie", "doughnut", "scatter"]);
function cleanCharts(list) {
  if (!Array.isArray(list)) return undefined;
  const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const out = list.slice(0, 50).filter((c) => c && typeof c === "object" && /^(?:[A-Z]{1,3}\d{1,7})(?::[A-Z]{1,3}\d{1,7})?$/.test(String(c.range || "").toUpperCase())).map((c, i) => ({
    id: String(c.id || "c" + (i + 1)).replace(/[^\w-]/g, "").slice(0, 20) || "c" + (i + 1), type: CHART_TYPES.has(c.type) ? c.type : "column", title: String(c.title || "").replace(/[\u0000-\u001f]/g, " ").slice(0, 120),
    range: String(c.range).toUpperCase(), x: int(c.x, 0, 1e6, 0), y: int(c.y, 0, 1e7, 0), w: int(c.w, 80, 4000, 420), h: int(c.h, 60, 3000, 260), legend: c.legend !== false,
    colors: Array.isArray(c.colors) ? c.colors.filter((x) => typeof x === "string" && COLOR.test(x)).slice(0, 12) : [] }));
  return out.length ? out : undefined;
}

// a filter: its block (rows r..r2, columns c1..c2) + the values picked per column - nothing else is kept
function cleanFilter(f) {
  if (!f || typeof f !== "object") return undefined;
  const int = (v, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 && n <= max ? n : 0; };
  const cols = {};
  if (f.cols && typeof f.cols === "object") for (const [c, v] of Object.entries(f.cols)) if (/^\d{1,5}$/.test(c) && Array.isArray(v)) cols[c] = v.slice(0, 5000).map((x) => String(x).slice(0, 500));
  const out = { r: int(f.r, 9999999), c1: int(f.c1, 18277), c2: int(f.c2, 18277), cols };
  if (f.r2 != null) out.r2 = int(f.r2, 9999999);
  return out;
}

// 2.826.0: 📌 constants - amounts that repeat, each with its rates over time - and the ledger sheet they are entered in
const EVERY = ["day", "week", "fortnight", "month", "quarter", "year"];
const isoDay = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v + "T00:00:00Z")) ? v : null);
function cleanConstants(list) {
  if (!Array.isArray(list)) return undefined;
  const out = [], names = new Set();
  for (const k of list.slice(0, 500)) {
    if (!k || typeof k !== "object") continue;
    const name = String(k.name || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60);
    if (!name || names.has(name.toLowerCase())) continue;
    const rates = (Array.isArray(k.rates) ? k.rates : []).map((r) => ({ amount: Math.round((+(r && r.amount) || 0) * 10000) / 10000, every: EVERY.includes(r && r.every) ? r.every : "month", start: isoDay(r && r.start) }))
      .filter((r) => r.start && isFinite(r.amount)).sort((a, b) => (a.start < b.start ? -1 : 1)).slice(0, 200);
    if (!rates.length) continue;
    names.add(name.toLowerCase());
    const o = { id: String(k.id || "").replace(/[^\w-]/g, "").slice(0, 24) || "k" + (out.length + 1), name, kind: k.kind === "income" ? "income" : "expense", rates };
    if (k.desc) o.desc = String(k.desc).replace(/[\u0000-\u001f]/g, " ").slice(0, 200);
    if (isoDay(k.end)) o.end = k.end;
    if (k.manual === true) o.manual = true;   // 2.827.0: "you enter it" - ⟳ makes no entries, Paid to counts your payments
    out.push(o);
  }
  return out.length ? out : undefined;
}
function clean(doc) {
  const d = doc && typeof doc === "object" ? doc : null;
  if (!d || !Array.isArray(d.sheets) || !d.sheets.length) throw bad("a workbook has at least one sheet");
  if (d.sheets.length > 200) throw bad("at most 200 sheets");
  const names = new Set();
  const sheets = d.sheets.map((s, i) => {
    let name = String((s && s.name) || "Sheet" + (i + 1)).replace(/[\u0000-\u001f\[\]*?:\\\/]/g, "").trim().slice(0, 60) || "Sheet" + (i + 1);
    while (names.has(name.toLowerCase())) name += " (2)";
    names.add(name.toLowerCase());
    const cells = {};
    for (const [k, c] of Object.entries((s && s.cells) || {})) {
      if (!/^[A-Z]{1,3}[1-9][0-9]{0,6}$/.test(k) || !c || typeof c !== "object") continue;
      const o = {};
      if (c.v != null && c.v !== "") o.v = String(c.v).slice(0, 32000);
      if (c.f && typeof c.f === "string") o.f = c.f.slice(0, 255);
      if (c.c != null && c.c !== "" && typeof c.v === "string" && c.v[0] === "=") o.c = String(c.c).slice(0, 32000);   // 2.824.0: the .xlsx's own last result of a formula          // a number format code (2.823.0) - text, shown as text
      { const st = cleanStyle(c.s); if (st) o.s = st; }
      if (Object.keys(o).length) cells[k] = o;
    }
    const num = (m) => { const o = {}; for (const [k, v] of Object.entries(m || {})) if (/^\d+$/.test(k) && +v > 0) o[k] = Math.min(2000, Math.round(+v)); return o; };
    return { name, cells, cols: num(s.cols), rows: num(s.rows), merges: (Array.isArray(s.merges) ? s.merges : []).filter((m) => /^[A-Z]{1,3}\d+:[A-Z]{1,3}\d+$/.test(m)).slice(0, 5000),
      freeze: s.freeze && typeof s.freeze === "object" ? { r: Math.max(0, Math.min(100, +s.freeze.r || 0)), c: Math.max(0, Math.min(50, +s.freeze.c || 0)) } : { r: 0, c: 0 },
      filter: cleanFilter(s.filter), protect: s.protect === true ? true : undefined, charts: cleanCharts(s.charts), dash: s.dash === true ? true : undefined };
  });
  const out = { v: 1, app: "bitGen Studio", sheets, active: Math.max(0, Math.min(sheets.length - 1, +d.active || 0)) };
  const consts = cleanConstants(d.constants); if (consts) out.constants = consts;
  if (d.ledger && typeof d.ledger === "object" && d.ledger.sheet) out.ledger = { sheet: String(d.ledger.sheet).slice(0, 60) };
  return out;
}
function list() {
  try {
    return fs.readdirSync(dir()).filter((f) => /\.bgs$/i.test(f)).map((f) => {
      const st = fs.statSync(path.join(dir(), f));
      return { name: f, size: st.size, mtime: Math.round(st.mtimeMs) };
    }).sort((a, b) => b.mtime - a.mtime || (a.name < b.name ? -1 : 1));
  } catch { return []; }
}
function file(name, project) {
  const n = safeName(name), p = path.join(dir(project), n);
  if (!fs.existsSync(p)) throw bad(`${n} is not in this project's sheets folder`, 404);
  return p;
}
function read(name) { const p = file(name); return Object.assign(JSON.parse(fs.readFileSync(p, "utf8")), { name: path.basename(p), project: projectOf(dir()) }); }
/** o (3.518.0): {was: the file it was opened from, project, ask} - ask + another workbook has that name = 409 {exists, name} and nothing written */
function write(name, doc, o) {
  const x = o || {}, n = safeName(name), body = JSON.stringify(clean(doc)), d = dir(x.project);
  if (body.length > MAX) throw bad("the workbook is over 40 MB");
  if (x.ask) { const low = n.toLowerCase(), there = fs.readdirSync(d).find((f) => f.toLowerCase() === low); if (there && low !== String(x.was || "").toLowerCase()) throw Object.assign(bad(`${there} is already in this project`, 409), { extra: { exists: true, name: there } }); }
  const p = path.join(d, n);
  fs.writeFileSync(p + ".part", body); fs.renameSync(p + ".part", p);
  return { name: n, size: body.length, project: projectOf(d), elsewhere: d !== dir() || undefined };
}
/* 3.518.0: the open workbook as it is, when it is too big for the browser's own store (sheetdock.js draftNow) */
const draftFile = () => path.join(core.pDir("sheets"), ".draft.json");
function draftSave(b) {
  const x = b || {}, body = JSON.stringify({ name: String(x.name || "Workbook").slice(0, 120), file: x.file ? safeName(x.file) : null, project: x.project ? String(x.project).slice(0, 200) : null, dirty: !!x.dirty, doc: clean(x.doc) });
  if (body.length > MAX) throw bad("the workbook is over 40 MB");
  dir(); fs.writeFileSync(draftFile() + ".part", body); fs.renameSync(draftFile() + ".part", draftFile()); return { ok: true };
}
function draftRead() { if (!fs.existsSync(draftFile())) throw bad("no draft", 404); return JSON.parse(fs.readFileSync(draftFile(), "utf8")); }
function remove(name) { fs.rmSync(file(name), { force: true }); return { ok: true }; }

module.exports = { draftSave, draftRead, dir, safeName, clean, cleanStyle, cleanCharts, cleanConstants, EVERY, list, read, write, remove };
