/* ext/sheetdock/sheettype.js — ▦ TYPING A FORMULA as in Excel (3.42.0): function names offered as you type (↑ ↓, Tab /
 * click puts NAME( in), the function's arguments shown with the one you are on in bold, F4 cycles a reference's
 * $ (A1 -> $A$1 -> A$1 -> $A1 -> A1), Ctrl+; puts today's date in, Ctrl+Shift+; the time. (Tab or a click takes a
 * name, as in Excel - Enter enters the cell as typed.) window.SheetType; the pure
 * parts are required in Node (scripts/test-sheet34200.js).
 *
 * Tim: "make it work more like excel" (he picked the typing helpers).
 *   SheetType.attach(input, {begin})  the cell editor (#shEdit) and the formula bar (#shFormula); begin() = start editing
 *                                     the active cell first when the formula bar is typed into without it
 *   pure: SIG (the arguments of every function), prefixAt(text, caret), matches(word, names), callAt(text, caret),
 *         cycleRef(text, caret), todayText(date), nowText(date)
 */
(function (root) {
  "use strict";
  /* the arguments, as Excel names them ([ ] = may be left out, … = more of the same) */
  const SIG = {
    ABS: "number", ACOS: "number", AND: "logical1, [logical2], …", ASIN: "number", ATAN: "number", ATAN2: "x_num, y_num",
    AVERAGE: "number1, [number2], …", AVERAGEA: "value1, [value2], …", AVERAGEIF: "range, criteria, [average_range]",
    AVERAGEIFS: "average_range, criteria_range1, criteria1, …", CEILING: "number, [significance]", CHAR: "number",
    CHOOSE: "index_num, value1, [value2], …", CLEAN: "text", CODE: "text", COLUMN: "[reference]", COLUMNS: "array",
    CONCAT: "text1, [text2], …", CONCATENATE: "text1, [text2], …", CONST: "name, [date]", COS: "number",
    COUNT: "value1, [value2], …", COUNTA: "value1, [value2], …", COUNTBLANK: "range", COUNTIF: "range, criteria",
    COUNTIFS: "criteria_range1, criteria1, …", COUNTUNIQUE: "value1, [value2], …", DATE: "year, month, day",
    DATEDIF: "start_date, end_date, unit", DATEVALUE: "date_text", DAY: "serial_number", DAYS: "end_date, start_date",
    DAYS360: "start_date, end_date, [method]", DEGREES: "angle", DOLLAR: "number, [decimals]", EDATE: "start_date, months",
    EOMONTH: "start_date, months", EVEN: "number", EXACT: "text1, text2", EXP: "number", FACT: "number", FALSE: "",
    FIND: "find_text, within_text, [start_num]", FIXED: "number, [decimals], [no_commas]", FLOOR: "number, [significance]",
    FV: "rate, nper, pmt, [pv], [type]", GCD: "number1, [number2], …",
    HLOOKUP: "lookup_value, table_array, row_index_num, [range_lookup]", HOUR: "serial_number",
    IF: "logical_test, [value_if_true], [value_if_false]", IFERROR: "value, value_if_error", IFNA: "value, value_if_na",
    IFS: "logical_test1, value_if_true1, …", INDEX: "array, row_num, [column_num]", INT: "number",
    IPMT: "rate, per, nper, pv, [fv], [type]", IRR: "values, [guess]", ISBLANK: "value", ISERR: "value", ISERROR: "value",
    ISEVEN: "number", ISLOGICAL: "value", ISNA: "value", ISNONTEXT: "value", ISNUMBER: "value", ISODD: "number",
    ISOWEEKNUM: "date", ISTEXT: "value", LARGE: "array, k", LCM: "number1, [number2], …", LEFT: "text, [num_chars]",
    LEN: "text", LN: "number", LOG: "number, [base]", LOG10: "number", LOOKUP: "lookup_value, lookup_vector, [result_vector]",
    LOWER: "text", MATCH: "lookup_value, lookup_array, [match_type]", MAX: "number1, [number2], …",
    MAXIFS: "max_range, criteria_range1, criteria1, …", MEDIAN: "number1, [number2], …", MID: "text, start_num, num_chars",
    MIN: "number1, [number2], …", MINIFS: "min_range, criteria_range1, criteria1, …", MINUTE: "serial_number",
    MOD: "number, divisor", MODE: "number1, [number2], …", "MODE.SNGL": "number1, [number2], …", MONTH: "serial_number",
    MROUND: "number, multiple", N: "value", NA: "", NETWORKDAYS: "start_date, end_date, [holidays]", NOT: "logical",
    NOW: "", NPER: "rate, pmt, pv, [fv], [type]", NPV: "rate, value1, [value2], …", ODD: "number", OR: "logical1, [logical2], …",
    PAIDTO: "name, amount", PERCENTILE: "array, k", "PERCENTILE.INC": "array, k", PI: "", PMT: "rate, nper, pv, [fv], [type]",
    POWER: "number, power", PPMT: "rate, per, nper, pv, [fv], [type]", PRODUCT: "number1, [number2], …", PROPER: "text",
    PV: "rate, nper, pmt, [fv], [type]", QUARTILE: "array, quart", "QUARTILE.INC": "array, quart", QUOTIENT: "numerator, denominator",
    RADIANS: "angle", RAND: "", RANDBETWEEN: "bottom, top", RANK: "number, ref, [order]", "RANK.EQ": "number, ref, [order]",
    RATE: "nper, pmt, pv, [fv], [type], [guess]", REPLACE: "old_text, start_num, num_chars, new_text", REPT: "text, number_times",
    RIGHT: "text, [num_chars]", ROUND: "number, num_digits", ROUNDDOWN: "number, num_digits", ROUNDUP: "number, num_digits",
    ROW: "[reference]", ROWS: "array", SEARCH: "find_text, within_text, [start_num]", SECOND: "serial_number", SIGN: "number",
    SIN: "number", SMALL: "array, k", SQRT: "number", STDEV: "number1, [number2], …", "STDEV.P": "number1, [number2], …",
    "STDEV.S": "number1, [number2], …", STDEVP: "number1, [number2], …", SUBSTITUTE: "text, old_text, new_text, [instance_num]",
    SUM: "number1, [number2], …", SUMIF: "range, criteria, [sum_range]", SUMIFS: "sum_range, criteria_range1, criteria1, …",
    SUMPRODUCT: "array1, [array2], …", SUMSQ: "number1, [number2], …", SWITCH: "expression, value1, result1, …, [default]",
    T: "value", TAN: "number", TEXT: "value, format_text", TEXTAFTER: "text, delimiter, [instance_num]",
    TEXTBEFORE: "text, delimiter, [instance_num]", TEXTJOIN: "delimiter, ignore_empty, text1, …", TIME: "hour, minute, second",
    TIMEVALUE: "time_text", TODAY: "", TRIM: "text", TRUE: "", TRUNC: "number, [num_digits]", UNICHAR: "number", UNICODE: "text",
    UPPER: "text", VALUE: "text", VAR: "number1, [number2], …", "VAR.P": "number1, [number2], …", "VAR.S": "number1, [number2], …",
    VARP: "number1, [number2], …", VLOOKUP: "lookup_value, table_array, col_index_num, [range_lookup]",
    WEEKDAY: "serial_number, [return_type]", WEEKNUM: "serial_number, [return_type]", WORKDAY: "start_date, days, [holidays]",
    XLOOKUP: "lookup_value, lookup_array, return_array, [if_not_found], [match_mode], [search_mode]", XOR: "logical1, [logical2], …",
    // 3.518.0
    ADDRESS: "row_num, column_num, [abs_num], [a1], [sheet_text]", AGGREGATE: "function_num, options, ref1, [ref2], …", "CEILING.MATH": "number, [significance]",
    COMBIN: "number, number_chosen", CORREL: "array1, array2", "FLOOR.MATH": "number, [significance]", FORECAST: "x, known_ys, known_xs",
    "FORECAST.LINEAR": "x, known_ys, known_xs", GEOMEAN: "number1, [number2], …", HYPERLINK: "link_location, [friendly_name]", INDIRECT: "ref_text",
    INTERCEPT: "known_ys, known_xs", ISFORMULA: "reference", NUMBERVALUE: "text, [decimal_separator], [group_separator]",
    OFFSET: "reference, rows, cols, [height], [width]", PERMUT: "number, number_chosen", SLN: "cost, salvage, life", SLOPE: "known_ys, known_xs",
    SUBTOTAL: "function_num, ref1, [ref2], …", TRANSPOSE: "array",
    YEAR: "serial_number", YEARFRAC: "start_date, end_date, [basis]",
  };

  /** is the caret inside a "string" (an odd number of quotes before it)? */
  const inString = (s) => (s.match(/"/g) || []).length % 2 === 1;
  /** the partial function name just before the caret in a formula -> {start, word} or null */
  function prefixAt(text, caret) {
    const t = String(text || ""), before = t.slice(0, caret == null ? t.length : caret);
    if (t[0] !== "=" || inString(before)) return null;
    const m = /(^=|[=(,+\-*/^&<>:;\s{])([A-Za-z_][A-Za-z0-9_.]*)$/.exec(before);
    if (!m) return null;
    const w = m[2];
    if (/^\$?[A-Za-z]{1,3}\$?[0-9]+$/.test(w)) return null;           // a cell address (A1, AB12), not a name
    if (/^\s*\(/.test(t.slice(before.length))) return null;           // the name already has its (
    return { start: before.length - w.length, word: w };
  }
  /** the names that start with word (TODAY before TODAYX ...), at most n */
  function matches(word, names, n) {
    const u = String(word || "").toUpperCase(); if (!u) return [];
    return (names || []).filter((f) => f.startsWith(u)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).slice(0, n || 12);
  }
  /** the innermost function call the caret is in -> {fn, arg (0-based), open (the "(" index)} or null */
  function callAt(text, caret) {
    const t = String(text || ""), end = caret == null ? t.length : caret;
    if (t[0] !== "=") return null;
    const stack = []; let q = false, br = 0;
    for (let i = 1; i < end; i++) {
      const ch = t[i];
      if (ch === '"') { q = !q; continue; }
      if (q) continue;
      if (ch === "{") { br++; continue; } if (ch === "}") { br = Math.max(0, br - 1); continue; }
      if (ch === "(") { const m = /([A-Za-z_][A-Za-z0-9_.]*)\s*$/.exec(t.slice(0, i)); stack.push({ fn: m ? m[1].toUpperCase() : null, arg: 0, open: i }); }
      else if (ch === ")") stack.pop();
      else if ((ch === "," || ch === ";") && !br && stack.length) stack[stack.length - 1].arg++;
    }
    for (let k = stack.length - 1; k >= 0; k--) if (stack[k].fn) return stack[k];
    return null;
  }
  /** F4: the reference at (or just before) the caret with its $ moved on: A1 -> $A$1 -> A$1 -> $A1 -> A1 (a range: both
      ends together). -> {text, start, end} (the new reference's place) or null when the caret is not on a reference */
  function cycleRef(text, caret) {
    const t = String(text || ""); if (t[0] !== "=") return null;
    const RE = /(\$?)([A-Za-z]{1,3})(\$?)([0-9]{1,7})(?::(\$?)([A-Za-z]{1,3})(\$?)([0-9]{1,7}))?/g;
    let m, hit = null, q = false, lastQ = 0;
    while ((m = RE.exec(t))) {
      for (; lastQ < m.index; lastQ++) if (t[lastQ] === '"') q = !q;
      const a = m.index, b = a + m[0].length, prev = t[a - 1] || "", next = t[b] || "";
      if (q || /[A-Za-z0-9_.]/.test(prev) || /[A-Za-z0-9_(]/.test(next)) continue;     // part of a name / a function / a string
      if (caret >= a && caret <= b) { hit = { m, a, b }; break; }
    }
    if (!hit) return null;
    const one = (d1, c, d2, r) => {
      const st = (d1 ? 2 : 0) + (d2 ? 1 : 0), to = st === 0 ? 3 : st === 3 ? 1 : st === 1 ? 2 : 0;   // none -> both -> row -> column -> none
      return (to & 2 ? "$" : "") + c + (to & 1 ? "$" : "") + r;
    };
    const g = hit.m, rep = one(g[1], g[2], g[3], g[4]) + (g[6] ? ":" + one(g[5], g[6], g[7], g[8]) : "");
    return { text: t.slice(0, hit.a) + rep + t.slice(hit.b), start: hit.a, end: hit.a + rep.length };
  }
  const p2 = (n) => String(n).padStart(2, "0");
  function todayText(d) { d = d || new Date(); return d.getDate() + "/" + p2(d.getMonth() + 1) + "/" + d.getFullYear(); }
  function nowText(d) { d = d || new Date(); return d.getHours() + ":" + p2(d.getMinutes()); }

  /* ---------------------------------------------------------------- the page */
  const doc = root.document;
  let LIST = null, TIP = null, cur = null;
  function names() { return root.SheetCalc ? root.SheetCalc.FUNCS : Object.keys(SIG); }
  function box(id, css) { let el = doc.getElementById(id); if (!el) { el = doc.createElement("div"); el.id = id; el.style.cssText = css; doc.body.appendChild(el); } return el; }
  function under(el, pop) { const r = el.getBoundingClientRect(); pop.style.left = Math.round(r.left) + "px"; pop.style.top = Math.round(r.bottom + 2) + "px"; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function hide() { if (LIST) LIST.style.display = "none"; if (TIP) TIP.style.display = "none"; cur = null; }
  function setVal(el, v, caret) {
    el.value = v; el.setSelectionRange(caret, caret);
    el.dispatchEvent(new Event("input", { bubbles: true }));            // the cell editor and the formula bar keep in step
  }
  function refresh(el) {
    const t = el.value, k = el.selectionStart, P = prefixAt(t, k), M = P ? matches(P.word, names()) : [];
    if (M.length) {
      LIST = box("shAuto", "position:fixed;z-index:9999;background:var(--ink,#111);color:var(--text,#eee);border:1px solid var(--line,#444);font:12px monospace;max-height:220px;overflow:auto;min-width:160px;box-shadow:0 4px 14px #0008");
      cur = { el, P, M, i: cur && cur.el === el && cur.M.join() === M.join() ? cur.i : 0 };
      LIST.innerHTML = M.map((f, i) => `<div data-fn="${f}" data-noi18n style="padding:2px 8px;cursor:pointer;${i === cur.i ? "background:var(--tiger,#f59e2c);color:#000" : ""}">${f}<span style="opacity:.6"> (${esc(SIG[f] != null ? SIG[f] : "…")})</span></div>`).join("");
      LIST.style.display = "block"; under(el, LIST);
      LIST.onmousedown = (e) => { const it = e.target.closest("[data-fn]"); if (!it) return; e.preventDefault(); cur.i = M.indexOf(it.dataset.fn); accept(); };
    } else { if (LIST) LIST.style.display = "none"; cur = null; }
    const call = !cur && callAt(t, k);
    if (call && SIG[call.fn] != null) {
      TIP = box("shTip", "position:fixed;z-index:9998;background:#ffffe6;color:#111;border:1px solid #999;font:12px sans-serif;padding:2px 6px;box-shadow:0 2px 8px #0006");
      const parts = SIG[call.fn] ? SIG[call.fn].split(", ") : [], more = parts[parts.length - 1] === "…";
      const rep = !parts.length ? -1 : more && call.arg >= parts.length - 2 ? parts.length - 2 : Math.min(call.arg, parts.length - 1);   // past the last: the repeating one
      TIP.innerHTML = '<span data-noi18n>' + esc(call.fn) + "(" + parts.map((a, i) => (i === rep ? "<b>" + esc(a) + "</b>" : esc(a))).join(", ") + ")</span>";
      TIP.style.display = "block"; under(el, TIP);
    } else if (TIP) TIP.style.display = "none";
  }
  function accept() {
    if (!cur) return false;
    const { el, P, M, i } = cur, f = M[i], t = el.value, k = el.selectionStart;
    setVal(el, t.slice(0, P.start) + f + "(" + t.slice(k), P.start + f.length + 1);
    if (LIST) LIST.style.display = "none"; cur = null; refresh(el);
    return true;
  }
  function insert(el, s) { const a = el.selectionStart, b = el.selectionEnd; setVal(el, el.value.slice(0, a) + s + el.value.slice(b), a + s.length); }
  function attach(el, opt) {
    if (!el || el._shType) return; el._shType = true; opt = opt || {};
    // capture on the input itself: runs before the editor's own Enter / Tab / Esc handling
    el.addEventListener("keydown", (e) => {
      const k = e.key, ctl = e.ctrlKey || e.metaKey;
      const begin = () => { if (opt.begin) opt.begin(); };
      if (cur && cur.el === el) {
        if (k === "ArrowDown" || k === "ArrowUp") { e.preventDefault(); e.stopImmediatePropagation(); cur.i = (cur.i + (k === "ArrowDown" ? 1 : cur.M.length - 1)) % cur.M.length; refresh(el); return; }
        if (k === "Tab") { e.preventDefault(); e.stopImmediatePropagation(); begin(); accept(); return; }   // Excel: Tab (or a click) puts the name in; Enter enters the cell
        if (k === "Enter") hide();
        if (k === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); hide(); return; }
      }
      if (k === "F4" && !ctl && !e.altKey) {
        const r = cycleRef(el.value, el.selectionStart);
        e.preventDefault(); e.stopImmediatePropagation();
        if (r) { begin(); setVal(el, r.text, r.end); refresh(el); }
        return;
      }
      if (ctl && !e.altKey && (k === ";" || k === ":" || e.code === "Semicolon")) {
        e.preventDefault(); e.stopImmediatePropagation(); begin();
        insert(el, e.shiftKey || k === ":" ? nowText() : todayText()); refresh(el);
      }
    }, true);
    el.addEventListener("input", () => refresh(el));
    el.addEventListener("keyup", (e) => { if (/^Arrow|Home|End/.test(e.key) && !(cur && /Up|Down/.test(e.key))) refresh(el); });
    el.addEventListener("click", () => refresh(el));
    el.addEventListener("blur", () => setTimeout(() => { if (doc.activeElement !== el) hide(); }, 120));
  }

  const api = { SIG, prefixAt, matches, callAt, cycleRef, todayText, nowText, attach, hide, _refresh: refresh };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SheetType = api;
})(typeof window !== "undefined" ? window : this);
