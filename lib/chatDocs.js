// lib/chatDocs.js — 3.162.0: FILES FOR THE CHAT'S LLM TO ANALYSE. Tim: "allow me to add an excel, csv, or document file to the
// prompt for the llm to analyze".
//   ＋ / drop a workbook (.xlsx / .xlsm), a .csv / .tsv, a document (.docx, .pdf - its text read in the page with pdf.js -, .txt,
//   .md, .json, .html) on the Prompt docker: it is read HERE once and kept with the project's chat (projects/<p>/chat/attached.json,
//   at most 6 files) - every chat turn after that carries it to the LLM until ✕ (the 📎 strip over the prompt), 🧹 Clear or
//   New chat. A spreadsheet still opens in the ▦ spreadsheet too (2.828.0 - dashboards, payments).
//   What the LLM gets (block): for a table, the FACTS computed here - each sheet's size, its columns with their type and, for
//   numbers, count / sum / mean / min / max, for words the distinct count and the most common - so totals and averages are right
//   even when the rows do not all fit; then the rows as CSV (all of them when they fit the budget, else the first and the last
//   with the count left out said). For a document, its text (cut at the budget, said). The budget follows Settings ▸ LLM's
//   context (ctx tokens x 4 chars x 0.45; ctx 0 = the model's own = 60 000 chars).
//   parse(name, buf) -> {name, kind: "table" | "text", sheets: [{name, rows}] | text, note} · facts(rows) · block(docs, budget) ·
//   budgetFor(config) · list / add / remove / clear (dir) - pure but for the files
"use strict";
const fs = require("fs");
const path = require("path");

const MAX_FILES = 6, MAX_ROWS = 20000, MAX_COLS = 80, MAX_TEXT = 400000;
const TABLE_RE = /\.(xlsx|xlsm|csv|tsv)$/i, TEXT_RE = /\.(txt|md|markdown|json|html?|xml|rtf|log|pdf\.txt)$/i, DOC_RE = /\.docx$/i;
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const isDoc = (name) => TABLE_RE.test(name) || TEXT_RE.test(name) || DOC_RE.test(name) || /\.pdf$/i.test(name);

/** CSV / TSV text -> rows (quotes, doubled quotes, newlines inside quotes) */
function parseDelimited(text, sep) {
  const s = String(text || "").replace(/^﻿/, ""), rows = []; let row = [], cell = "", q = false;
  const d = sep || (s.split("\n", 1)[0].split("\t").length > s.split("\n", 1)[0].split(",").length ? "\t" : ",");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"' && cell === "") { q = true; continue; }
    if (c === d) { row.push(cell); cell = ""; continue; }
    if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x !== "")) rows.push(row); row = []; if (rows.length >= MAX_ROWS) break; continue; }
    cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); if (row.some((x) => x !== "")) rows.push(row); }
  return rows.slice(0, MAX_ROWS).map((r) => r.slice(0, MAX_COLS).map((x) => x.trim()));
}
/** a workbook (ExcelJS) -> [{name, rows}] - saved formula results, dates as YYYY-MM-DD */
async function sheetsOf(buf) {
  const ExcelJS = require("exceljs"), wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buf); } catch (e) { throw bad("that workbook could not be read: " + e.message); }
  const cell = (v) => {
    if (v == null) return "";
    if (v instanceof Date) return isNaN(v) ? "" : v.toISOString().slice(0, 10);
    if (typeof v === "object") { if ("result" in v) return cell(v.result); if (v.richText) return v.richText.map((r) => r.text).join(""); if ("text" in v) return String(v.text); if (v.error) return String(v.error); return ""; }
    return String(v).replace(/[\r\n]+/g, " ").trim();
  };
  const out = [];
  wb.eachSheet((ws) => {
    const rows = [];
    ws.eachRow({ includeEmpty: false }, (row) => { if (rows.length >= MAX_ROWS) return; const vals = []; for (let c = 1; c <= Math.min(ws.columnCount || row.cellCount, MAX_COLS); c++) vals.push(cell(row.getCell(c).value)); while (vals.length && !vals[vals.length - 1]) vals.pop(); if (vals.some(Boolean)) rows.push(vals); });
    if (rows.length) out.push({ name: ws.name, rows });
  });
  return out;
}
/** a file -> what is kept */
async function parse(name, buf) {
  const n = path.basename(String(name || "file")), b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || "");
  if (!b.length) throw bad(`${n} is empty`);
  if (/\.(xlsx|xlsm)$/i.test(n)) { const sheets = await sheetsOf(b); if (!sheets.length) throw bad(`${n} has no cells with anything in them`); return { name: n, kind: "table", sheets }; }
  if (/\.(csv|tsv)$/i.test(n)) { const rows = parseDelimited(b.toString("utf8"), /\.tsv$/i.test(n) ? "\t" : null); if (!rows.length) throw bad(`${n} has no rows`); return { name: n, kind: "table", sheets: [{ name: n.replace(/\.(csv|tsv)$/i, ""), rows }] }; }
  if (DOC_RE.test(n)) { const m = await require("mammoth").extractRawText({ buffer: b }); return { name: n, kind: "text", text: String(m.value || "").slice(0, MAX_TEXT) }; }
  if (/\.pdf$/i.test(n)) throw bad(`${n}: a PDF's text is read in the page (pdf.js) - send it through the Prompt docker's ＋`);
  if (TEXT_RE.test(n)) { let t = b.toString("utf8"); if (/\.html?$/i.test(n)) t = t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " "); return { name: n.replace(/\.pdf\.txt$/i, ".pdf"), kind: "text", text: t.slice(0, MAX_TEXT) }; }
  if (/\.xls$/i.test(n)) throw bad(`${n} is the old Excel format - save it as .xlsx (or .csv) and attach that`);
  throw bad(`${n}: attach a .xlsx, .csv, .tsv, .docx, .pdf, .txt, .md or .json file`);
}

/* ---- the facts of a table ---- */
const NUM_RE = /^[-+(]?[$€£¥]?\s*-?[\d,]*\.?\d+\s*%?\)?$/, DATE_RE = /^\d{4}-\d{2}-\d{2}/;
const num = (s) => { const t = String(s).trim(); if (!NUM_RE.test(t)) return null; const neg = /^\(.*\)$/.test(t) || /^-/.test(t.replace(/^[+(]?[$€£¥]?\s*/, "")); const v = parseFloat(t.replace(/[^\d.]/g, "")); return Number.isFinite(v) ? (neg ? -v : v) : null; };
const round = (v) => (Math.abs(v) >= 1000 ? Math.round(v * 100) / 100 : Math.round(v * 10000) / 10000);
/** rows -> {header (bool), cols: [{name, type, count, sum, mean, min, max, distinct, top}], n (data rows)} */
function facts(rows) {
  const R = rows || [], first = R[0] || [], rest = R.slice(1);
  const header = R.length > 1 && first.some((c) => c && num(c) == null) && first.filter((c) => c && num(c) == null).length >= first.filter(Boolean).length * 0.6
    && rest.some((r) => r.some((c) => num(c) != null) || r.length);
  const data = header ? rest : R, width = Math.max(0, ...R.map((r) => r.length));
  const cols = [];
  for (let c = 0; c < width; c++) {
    const vals = data.map((r) => (r[c] == null ? "" : String(r[c]))).filter((v) => v !== "");
    const nums = vals.map(num).filter((v) => v != null);
    const col = { name: header && first[c] ? String(first[c]) : "column " + (c + 1), count: vals.length };
    if (vals.length && nums.length >= vals.length * 0.8) {
      const sum = nums.reduce((a, b) => a + b, 0);
      Object.assign(col, { type: "number", sum: round(sum), mean: round(sum / nums.length), min: round(Math.min(...nums)), max: round(Math.max(...nums)) });
    } else if (vals.length && vals.filter((v) => DATE_RE.test(v)).length >= vals.length * 0.8) {
      const ds = vals.filter((v) => DATE_RE.test(v)).sort();
      Object.assign(col, { type: "date", min: ds[0].slice(0, 10), max: ds[ds.length - 1].slice(0, 10) });
    } else {
      const m = new Map(); for (const v of vals) m.set(v, (m.get(v) || 0) + 1);
      Object.assign(col, { type: "text", distinct: m.size, top: [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([v, k]) => `${v.slice(0, 40)} (${k})`) });
    }
    cols.push(col);
  }
  return { header, cols, n: data.length };
}
const csvCell = (v) => { const s = String(v == null ? "" : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csvRow = (r) => r.map(csvCell).join(",");
function factsText(f) {
  return f.cols.map((c) => `  - ${c.name}: ${c.type}, ${c.count} value${c.count === 1 ? "" : "s"}`
    + (c.type === "number" ? `, sum ${c.sum}, mean ${c.mean}, min ${c.min}, max ${c.max}` : c.type === "date" ? `, from ${c.min} to ${c.max}` : `, ${c.distinct} different${c.top.length ? " - most common: " + c.top.join(", ") : ""}`)).join("\n");
}
/** sums of the number columns by the values of a few-valued text column ("spending by category") - at most 2 x 3 */
function groups(rows, f) {
  const data = f.header ? rows.slice(1) : rows, out = [];
  const keys = f.cols.map((c, i) => [c, i]).filter(([c]) => c.type === "text" && c.distinct >= 2 && c.distinct <= 15).slice(0, 2);
  const nums = f.cols.map((c, i) => [c, i]).filter(([c]) => c.type === "number").slice(0, 3);
  for (const [kc, ki] of keys) for (const [nc, ni] of nums) {
    const m = new Map(); for (const r of data) { const v = num(r[ni] == null ? "" : r[ni]); if (v == null) continue; const k = String(r[ki] == null ? "" : r[ki]) || "(blank)"; m.set(k, (m.get(k) || 0) + v); }
    if (m.size) out.push(`  - ${nc.name} by ${kc.name}: ` + [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.slice(0, 40)} ${round(v)}`).join(", "));
  }
  return out.join("\n");
}
/** a sheet's text within `room` chars: the facts, then the rows (all, or the first + last with the gap said) */
function sheetBlock(sheet, room) {
  const f = facts(sheet.rows), g = groups(sheet.rows, f), head = `sheet "${sheet.name}": ${f.n} data row${f.n === 1 ? "" : "s"} x ${f.cols.length} column${f.cols.length === 1 ? "" : "s"}${f.header ? " (row 1 = the column names)" : ""}\n`
    + `FACTS (computed by the app from ALL the rows - use these for totals, averages, ranges):\n${factsText(f)}\n` + (g ? `TOTALS BY GROUP (all the rows):\n${g}\n` : "");
  const lines = sheet.rows.map(csvRow), all = lines.join("\n");
  const left = Math.max(400, room - head.length - 40);
  if (all.length <= left) return head + "ROWS (CSV, all of them):\n" + all;
  const top = [], bottom = []; let used = 0; const hdr = f.header ? 1 : 0;
  for (let i = 0; i < lines.length && used + lines[i].length + 1 <= left * 0.7; i++) { top.push(lines[i]); used += lines[i].length + 1; }
  for (let i = lines.length - 1; i >= top.length && used + lines[i].length + 1 <= left; i--) { bottom.unshift(lines[i]); used += lines[i].length + 1; }
  const gap = lines.length - top.length - bottom.length;
  return head + `ROWS (CSV - the first ${top.length - hdr} and the last ${bottom.length} data rows; ${gap} rows in between are left out to fit, the FACTS above count them all):\n`
    + top.join("\n") + (gap > 0 ? `\n… ${gap} rows left out …\n` : "\n") + bottom.join("\n");
}
/** the system-message block for the kept files */
function block(docs, budget) {
  const D = (docs || []).filter(Boolean); if (!D.length) return "";
  const per = Math.max(1500, Math.floor((budget || 16000) / D.length));
  const parts = D.map((d) => {
    if (d.kind === "table") {
      const room = Math.max(800, Math.floor(per / Math.max(1, d.sheets.length)));
      return `### FILE: ${d.name} (${d.sheets.length} sheet${d.sheets.length === 1 ? "" : "s"})\n` + d.sheets.map((s) => sheetBlock(s, room)).join("\n\n");
    }
    const t = String(d.text || ""), cut = t.length > per;
    return `### FILE: ${d.name} (a document, ${t.length} characters${cut ? `; the first ${per} are below - the rest is left out to fit` : ""})\n` + (cut ? t.slice(0, per) + "\n[… the rest of the document is left out …]" : t);
  });
  return "\n\nATTACHED FILES (the user attached these for you to analyse - answer from them: quote the numbers and words that are in them, "
    + "use the FACTS for totals / averages / ranges, and say plainly when something is not in the files; when rows were left out, say your "
    + "answer is from the rows shown + the FACTS):\n" + parts.join("\n\n");
}
/** how many characters of files fit the LLM's context (Settings ▸ LLM ctx tokens; 0 = the model's own) */
function budgetFor(config) {
  const ctx = +(((config || {}).llm || {}).ctx);
  const chars = ctx > 0 ? ctx * 4 * 0.45 : 60000;
  return Math.round(Math.max(6000, Math.min(300000, chars)));
}
/** what a kept file says about itself (the 📎 strip) */
function summary(d) {
  if (d.kind === "table") { const rows = d.sheets.reduce((a, s) => a + Math.max(0, s.rows.length - (facts(s.rows).header ? 1 : 0)), 0); return `${d.sheets.length} sheet${d.sheets.length === 1 ? "" : "s"}, ${rows} row${rows === 1 ? "" : "s"}`; }
  return `${String(d.text || "").length} characters`;
}

/* ---- kept with the project's chat ---- */
const fileOf = (dir) => path.join(dir, "attached.json");
function load(dir) { try { const j = JSON.parse(fs.readFileSync(fileOf(dir), "utf8")); return Array.isArray(j) ? j : []; } catch { return []; } }
function save(dir, docs) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(fileOf(dir), JSON.stringify(docs)); return docs; }
const view = (docs) => docs.map((d) => ({ id: d.id, name: d.name, kind: d.kind, at: d.at, about: summary(d) }));
const list = (dir) => view(load(dir));
async function add(dir, name, buf) {
  const d = await parse(name, buf);
  d.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); d.at = new Date().toISOString();
  const docs = load(dir).filter((x) => x.name !== d.name).concat([d]).slice(-MAX_FILES);
  save(dir, docs); return { doc: view([d])[0], docs: view(docs) };
}
function remove(dir, id) { const docs = load(dir).filter((x) => x.id !== String(id)); save(dir, docs); return view(docs); }
function clear(dir) { try { fs.rmSync(fileOf(dir), { force: true }); } catch { /* none */ } return []; }
/** the block for this chat's kept files (routes/index.js /api/chat) */
const blockFor = (dir, config) => block(load(dir), budgetFor(config));

module.exports = { MAX_FILES, isDoc, parseDelimited, sheetsOf, parse, facts, groups, sheetBlock, block, budgetFor, summary, load, list, add, remove, clear, blockFor };
