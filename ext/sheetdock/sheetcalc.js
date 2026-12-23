/* ext/sheetdock/sheetcalc.js — ▦ SPREADSHEET (2.822.0): THE FORMULA ENGINE, window.SheetCalc (pure - Node tests:
 * scripts/test-sheet822.js). Our own (no library): Tim: "continue with the spreadsheet please" - the agreed plan's formula
 * engine.
 *
 *   ADDRESSES   colName(0) = "A", colIndex("AB") = 27, addr(c, r) = "B3" (0-based in, 1-based row out), parseAddr("$B$3")
 *   FORMULAS    "=…": numbers, "strings", TRUE / FALSE, A1 / $A$1 / A1:B9 / A:A / 1:1 / Sheet2!A1 / 'My sheet'!A1:B2,
 *               + - * / ^ & = <> < > <= >=, unary -, postfix %, functions (FUNCS below); errors #REF! #DIV/0! #NAME?
 *               #VALUE! #N/A #NUM! and #CYCLE! (a formula that needs itself)
 *   Book        new Book(sheets) - sheets = [{name, cells: {A1: {v: "raw"}}}]; value(sheet, "A1"), recalc(), the values
 *               of every cell computed once per recalc (memo, cycles caught)
 *   shiftFormula(text, dr, dc)   the relative references moved (fill / copy-paste); a reference off the sheet = #REF!
 *   parseInput(text)             what a typed entry is: {value, fmt?} - "12%" = 0.12 + percent, "$1,200" = 1200 +
 *                                currency, "2026-11-17" = a date serial + date, TRUE / FALSE
 *   format(value, fmt)           a format code (sheetfmt.js; 2.822.0's names general / number / currency / percent /
 *                                date / text still read) -> the words shown
 */
(function (root) {
  "use strict";
  /* ================================ addresses ================================ */
  const colName = (c) => { let s = "", n = c + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const colIndex = (s) => { let n = 0; for (const ch of String(s).toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  const addr = (c, r) => colName(c) + (r + 1);
  function parseAddr(a) {
    const m = /^(\$?)([A-Za-z]{1,3})(\$?)([0-9]{1,7})$/.exec(String(a || "").trim());
    return m ? { c: colIndex(m[2]), r: +m[4] - 1, ac: !!m[1], ar: !!m[3] } : null;
  }
  const MAXR = 1048576, MAXC = 16384;

  /* ================================ errors / values ================================ */
  const ERR = (e) => ({ err: e });
  const isErr = (v) => !!(v && typeof v === "object" && v.err);
  const ERRS = ["#REF!", "#DIV/0!", "#NAME?", "#VALUE!", "#N/A", "#NUM!", "#CYCLE!", "#NULL!"];
  const EPOCH = Date.UTC(1899, 11, 30);
  const serialOf = (y, m, d) => (Date.UTC(y, m - 1, d) - EPOCH) / 86400000;
  const dateOf = (n) => new Date(EPOCH + Math.round(n * 86400000));

  /* ================================ the tokenizer ================================ */
  /** 3.42.0: an ARRAY CONSTANT from s[i] = "{": numbers (signed), "text", TRUE / FALSE, #errors; "," between columns,
      ";" between rows (every row as long as the first, as in Excel) -> {rows: [[...]], end} or throws #VALUE! */
  function arrayConst(s, i) {
    const rows = [[]]; let j = i + 1, want = true;
    for (;;) {
      while (j < s.length && /\s/.test(s[j])) j++;
      if (j >= s.length) throw ERR("#VALUE!");
      const ch = s[j], rest = s.slice(j); let m;
      if (ch === "}") { if (want && (rows.length > 1 || rows[0].length)) throw ERR("#VALUE!"); j++; break; }
      if (!want) { if (ch === ",") { want = true; j++; continue; } if (ch === ";") { rows.push([]); want = true; j++; continue; } throw ERR("#VALUE!"); }
      if (ch === '"') { let k = j + 1, v = ""; while (k < s.length) { if (s[k] === '"') { if (s[k + 1] === '"') { v += '"'; k += 2; continue; } break; } v += s[k++]; } if (k >= s.length) throw ERR("#VALUE!"); rows[rows.length - 1].push(v); j = k + 1; }
      else if ((m = /^[-+]?(?:[0-9]*\.?[0-9]+)(?:[eE][+-]?[0-9]+)?%?/.exec(rest))) { let v = parseFloat(m[0].replace(/^\+/, "")); if (/%$/.test(m[0])) v /= 100; rows[rows.length - 1].push(v); j += m[0].length; }
      else if ((m = /^(TRUE|FALSE)(?![A-Za-z0-9_])/i.exec(rest))) { rows[rows.length - 1].push(m[1].toUpperCase() === "TRUE"); j += m[0].length; }
      else if (ch === "#" && (m = ERRS.find((x) => rest.toUpperCase().startsWith(x)))) { rows[rows.length - 1].push(ERR(m)); j += m.length; }
      else throw ERR("#VALUE!");
      want = false;
    }
    const w = rows[0].length;
    if (!w || rows.some((r) => r.length !== w)) throw ERR("#VALUE!");
    return { rows, end: j };
  }
  function tokenize(src) {
    const s = String(src), T = []; let i = 0;
    const REF = /^(?:(?:'((?:[^']|'')+)'|([\p{L}_][\p{L}\p{N}_.]*))!)?(\$?[A-Za-z]{1,3}\$?[0-9]{1,7}(?::\$?[A-Za-z]{1,3}\$?[0-9]{1,7})?|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}|\$?[0-9]{1,7}:\$?[0-9]{1,7})(?![\p{L}0-9_(])/u;
    while (i < s.length) {
      const ch = s[i], rest = s.slice(i);
      if (/\s/.test(ch)) { i++; continue; }
      let m;
      if (!/^\$?[0-9]+:\$?[0-9]+/.test(rest) && (m = /^(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?/.exec(rest))) { T.push({ t: "num", v: parseFloat(m[0]), at: i, len: m[0].length }); i += m[0].length; continue; }
      if (ch === '"') { let j = i + 1, v = ""; while (j < s.length) { if (s[j] === '"') { if (s[j + 1] === '"') { v += '"'; j += 2; continue; } break; } v += s[j++]; } if (j >= s.length) throw ERR("#VALUE!"); T.push({ t: "str", v, at: i, len: j + 1 - i }); i = j + 1; continue; }
      if (ch === "#") { const e = ERRS.find((x) => rest.toUpperCase().startsWith(x)); if (e) { T.push({ t: "err", v: e, at: i, len: e.length }); i += e.length; continue; } }
      if (ch === "{") { const a = arrayConst(s, i); T.push({ t: "arr", v: a.rows, at: i, len: a.end - i }); i = a.end; continue; }   // 3.42.0: {1,2,3;4,5,6}
      if ((m = REF.exec(rest))) { T.push({ t: "ref", v: m[3], sheet: m[1] != null ? m[1].replace(/''/g, "'") : m[2] || null, at: i, len: m[0].length, refAt: i + m[0].length - m[3].length }); i += m[0].length; continue; }
      if ((m = /^[\p{L}_][\p{L}\p{N}_.]*/u.exec(rest))) {
        const w = m[0], up = w.toUpperCase(), after = s.slice(i + w.length).match(/^\s*\(/);
        if (after) { T.push({ t: "fn", v: up, at: i, len: w.length }); i += w.length; continue; }
        if (up === "TRUE" || up === "FALSE") { T.push({ t: "bool", v: up === "TRUE", at: i, len: w.length }); i += w.length; continue; }
        T.push({ t: "name", v: w, at: i, len: w.length }); i += w.length; continue;
      }
      if ((m = /^(<>|<=|>=|[-+*/^&=<>%(),;:])/.exec(rest))) { T.push({ t: "op", v: m[0] === ";" ? "," : m[0], at: i, len: m[0].length }); i += m[0].length; continue; }
      throw ERR("#NAME?");
    }
    return T;
  }

  /* ================================ the parser (Pratt) ================================ */
  const BIN = { "=": 1, "<>": 1, "<": 1, ">": 1, "<=": 1, ">=": 1, "&": 2, "+": 3, "-": 3, "*": 4, "/": 4, "^": 5 };
  function parse(src) {
    const T = tokenize(src); let p = 0;
    const peek = () => T[p], next = () => T[p++];
    const expect = (v) => { const t = next(); if (!t || t.t !== "op" || t.v !== v) throw ERR("#NAME?"); };
    function primary() {
      const t = next(); if (!t) throw ERR("#NAME?");
      if (t.t === "num") return { k: "num", v: t.v };
      if (t.t === "str") return { k: "str", v: t.v };
      if (t.t === "bool") return { k: "bool", v: t.v };
      if (t.t === "err") return { k: "err", v: t.v };
      if (t.t === "arr") return { k: "arr", v: t.v };             // 3.42.0
      if (t.t === "ref") return refNode(t);
      if (t.t === "name") return { k: "name", v: t.v };
      if (t.t === "fn") {
        expect("("); const args = [];
        if (!(peek() && peek().t === "op" && peek().v === ")")) {
          for (;;) {
            if (peek() && peek().t === "op" && (peek().v === "," || peek().v === ")")) args.push({ k: "blank" }); else args.push(expr(0));
            const n = next(); if (!n || n.t !== "op") throw ERR("#NAME?");
            if (n.v === ")") break; if (n.v !== ",") throw ERR("#NAME?");
          }
        } else next();
        return { k: "fn", v: t.v, args };
      }
      if (t.t === "op" && t.v === "(") { const e = expr(0); expect(")"); return e; }
      if (t.t === "op" && (t.v === "-" || t.v === "+")) { const e = expr(6); return t.v === "-" ? { k: "neg", e } : e; }
      throw ERR("#NAME?");
    }
    function expr(min) {
      let left = primary();
      for (;;) {
        const t = peek(); if (!t || t.t !== "op") break;
        if (t.v === "%") { next(); left = { k: "pct", e: left }; continue; }
        const pr = BIN[t.v]; if (!pr || pr < min) break;
        next();
        const right = expr(pr + 1);                     // left to right, ^ too (2^3^2 = 64, as in other spreadsheets)
        left = { k: "bin", op: t.v, a: left, b: right };
      }
      return left;
    }
    const e = expr(0);
    if (p < T.length) throw ERR("#NAME?");
    return e;
  }
  function refNode(t) {
    const v = t.v.replace(/\$/g, "");
    if (/^[A-Za-z]+:[A-Za-z]+$/.test(v)) { const [a, b] = v.split(":"); return { k: "range", sheet: t.sheet, c1: Math.min(colIndex(a), colIndex(b)), r1: 0, c2: Math.max(colIndex(a), colIndex(b)), r2: MAXR - 1 }; }
    if (/^[0-9]+:[0-9]+$/.test(v)) { const [a, b] = v.split(":").map((x) => +x - 1); return { k: "range", sheet: t.sheet, c1: 0, r1: Math.min(a, b), c2: MAXC - 1, r2: Math.max(a, b) }; }
    const [x, y] = v.split(":"), A = parseAddr(x);
    if (!y) return { k: "ref", sheet: t.sheet, c: A.c, r: A.r };
    const B = parseAddr(y);
    return { k: "range", sheet: t.sheet, c1: Math.min(A.c, B.c), r1: Math.min(A.r, B.r), c2: Math.max(A.c, B.c), r2: Math.max(A.r, B.r) };
  }

  /* ================================ values ================================ */
  const one = (v) => (Array.isArray(v) ? (v[0] ? v[0][0] : "") : v);       // 3.518.0: a range where one value is wanted = its first cell
  function num(v) {
    if (Array.isArray(v)) v = one(v);
    if (isErr(v)) throw v;
    if (v == null || v === "") return 0;
    if (typeof v === "number") return v;
    if (typeof v === "boolean") return v ? 1 : 0;
    const s = String(v).trim().replace(/,/g, ""), n = Number(s.replace(/^\$/, "").replace(/%$/, ""));
    if (s !== "" && !isNaN(n)) return /%$/.test(s) ? n / 100 : n;
    // 3.41.1: text that reads as a date / time / fraction counts as its number in sums, as in Excel ("05-Dec-26" + 7)
    const p = parseInput(String(v).trim());
    if (typeof p.value === "number") return p.value;
    throw ERR("#VALUE!");
  }
  const str = (v) => { if (Array.isArray(v)) v = one(v); if (isErr(v)) throw v; if (v == null) return ""; if (typeof v === "boolean") return v ? "TRUE" : "FALSE"; if (typeof v === "number") return fmtGeneral(v); return String(v); };
  const bool = (v) => { if (Array.isArray(v)) v = one(v); if (isErr(v)) throw v; if (typeof v === "boolean") return v; if (typeof v === "number") return v !== 0; if (v == null || v === "") return false; const u = String(v).toUpperCase(); if (u === "TRUE") return true; if (u === "FALSE") return false; throw ERR("#VALUE!"); };
  function fmtGeneral(n) {
    if (!isFinite(n)) return "#NUM!";
    if (Number.isInteger(n)) return String(n);
    const a = Math.abs(n);
    if (a !== 0 && (a < 1e-9 || a >= 1e15)) return n.toExponential(5).replace(/\.?0+e/, "e");
    const t = String(+n.toPrecision(15)); return /e/.test(t) ? n.toFixed(20).replace(/0+$/, "") : t;   // 3.518.0: 0.0000001, not 1e-7
  }
  /** every value in the arguments, ranges flattened (2D arrays) */
  function flat(args) { const out = []; for (const a of args) { if (Array.isArray(a)) for (const row of a) for (const v of row) out.push({ v, cell: true }); else out.push({ v: a, cell: false }); } return out; }
  const nums = (args) => {
    const o = [];
    for (const a of args) {
      if (Array.isArray(a)) { for (const row of a) for (const v of row) { if (typeof v === "number") o.push(v); else if (isErr(v)) throw v; } }
      else { if (isErr(a)) throw a; o.push(num(a)); }
    }
    return o;
  };
  /* 3.518.0 (the spreadsheet's audit): what is left of a sum after everything cancels (0.1 + 0.2 - 0.3 = 5.6E-17) is 0, and two numbers the
   * same to 15 digits are equal - as in Excel; a ledger's balance showed -0.00 and "is it paid?" said no */
  const EPS = 3.5e-15;
  const tidy = (x, big) => (x !== 0 && Math.abs(x) < big * EPS ? 0 : x);
  const eqNum = (a, b) => a === b || Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * EPS;
  function sumOf(list) { let t = 0, c = 0, big = 0; for (const x of list) { const y = t + x, ax = Math.abs(x); c += Math.abs(t) >= ax ? (t - y) + x : (x - y) + t; t = y; if (ax > big) big = ax; } const z = t + c; return isFinite(z) ? tidy(z, big) : t; }
  const most = (list, up) => { let b = list[0]; for (const x of list) if (up ? x > b : x < b) b = x; return b; };   // Math.max(...200,000 numbers) overflows
  const r15 = (x) => +x.toPrecision(15);
  /** half away from zero at d places, as shown to 15 digits (1.005 -> 1.01, 0.4999999999 -> 0) ; way: 0 nearest, 1 up, -1 down */
  function roundAt(x, d, way) {
    d = Math.trunc(d); const n = Math.abs(x), k = Math.pow(10, Math.abs(d)), y = r15(d < 0 ? n / k : n * k); if (!isFinite(y)) return x;
    const q = way > 0 ? Math.ceil(y) : way < 0 ? Math.floor(y) : Math.round(y);
    return (x < 0 ? -1 : 1) * (d < 0 ? q * k : q / k) || 0;
  }
  /* ranges know their whole size: the cells read stop at the sheet's last used one (A1:A100 of 8 rows is still 100 rows) */
  const rowsOf = (a) => (a.ref ? a.ref.r2 - a.ref.r1 + 1 : a.length), colsOf = (a) => (a.ref ? a.ref.c2 - a.ref.c1 + 1 : (a[0] || []).length);
  const BIG = 100000;
  /** fn worked out for every cell of the arrays given (one value / one row / one column goes with each) -> a 2D array, or a plain value */
  function bmap(args, fn) {
    const arrs = args.filter(Array.isArray); if (!arrs.length) return fn(...args);
    let R = 1, C2 = 1;
    for (const a of arrs) { const fr = rowsOf(a), fc = colsOf(a), small = fr * fc <= BIG; R = Math.max(R, small ? fr : a.length); C2 = Math.max(C2, small ? fc : (a[0] || []).length); }
    if (R === 1 && C2 === 1) return fn(...args.map(one));
    const dim = args.map((a) => (Array.isArray(a) ? { r: rowsOf(a), c: colsOf(a) } : null)), out = [];
    for (let i = 0; i < R; i++) {
      const row = [];
      for (let j = 0; j < C2; j++) {
        let v;
        try {
          v = fn(...args.map((a, k) => { const d = dim[k]; if (!d) return a; const y = d.r === 1 ? 0 : i, x = d.c === 1 ? 0 : j; if (y >= d.r || x >= d.c) throw ERR("#N/A"); const w = a[y] && a[y][x]; return w === undefined ? "" : w; }));
          if (typeof v === "number" && !isFinite(v)) v = ERR("#NUM!");
        } catch (e) { if (!isErr(e)) throw e; v = e; }
        row.push(v);
      }
      out.push(row);
    }
    return out;
  }

  /** * and ? in a word looked for (~* = a real star) -> a RegExp, or null when it has none (pure) */
  function wildOf(t) {
    const w = String(t); if (!/[*?~]/.test(w)) return null;
    let re = ""; for (let i = 0; i < w.length; i++) { const ch = w[i]; if (ch === "~" && /[*?~]/.test(w[i + 1] || "")) { re += "\\" + w[++i]; continue; } re += ch === "*" ? "[^]*" : ch === "?" ? "[^]" : ch.replace(/[.+^${}()|[\]\\]/g, "\\$&"); }
    return new RegExp("^" + re + "$", "i");
  }
  /* criteria for SUMIF / COUNTIF: ">5", "<>x", "=a", "a*", 5, ">=1/7/2026" (3.518.0: dates, % and $ too) */
  function crit(c) {
    c = one(c);
    if (typeof c === "number" || typeof c === "boolean") return (v) => v === c || (typeof v === "number" && typeof c === "number" && eqNum(v, c)) || (typeof v === "string" && v !== "" && Number(v) === c);
    const m = /^(<>|<=|>=|<|>|=)?([^]*)$/.exec(String(c == null ? "" : c)), op = m[1] || "=", rhs = m[2], low = rhs.toLowerCase();
    let rn = rhs !== "" && !isNaN(Number(rhs)) ? Number(rhs) : null;
    if (rn === null && /[0-9]/.test(rhs) && !/[*?~]/.test(rhs)) { const p = parseInput(rhs); if (typeof p.value === "number") rn = p.value; }
    const wild = op === "=" || op === "<>" ? wildOf(rhs) : null;
    const order = (k) => (op === "<" ? k < 0 : op === ">" ? k > 0 : op === "<=" ? k <= 0 : k >= 0);
    return (v) => {
      if (isErr(v)) return op === "<>";
      if (op !== "=" && op !== "<>") {
        if (rn !== null) { const x = typeof v === "number" ? v : (typeof v === "string" && v !== "" && !isNaN(Number(v)) ? Number(v) : null); return x === null ? false : order(eqNum(x, rn) ? 0 : x - rn); }
        if (typeof v !== "string" || v === "") return false;
        const a = v.toLowerCase(); return order(a < low ? -1 : a > low ? 1 : 0);
      }
      let eq;
      if (rn !== null) eq = typeof v === "number" ? eqNum(v, rn) : typeof v === "string" && v !== "" && (Number(v) === rn || v.toLowerCase() === low);
      else if (wild) eq = typeof v === "string" && v !== "" && wild.test(v);
      else eq = v == null || v === "" ? rhs === "" : str(v).toLowerCase() === low;
      return op === "<>" ? !eq : eq;
    };
  }
  const grid = (a) => (Array.isArray(a) ? a : [[a]]);
  const rank = (v) => (typeof v === "number" ? 0 : typeof v === "boolean" ? 2 : 1);   // Excel's order: numbers, then text, then TRUE / FALSE
  const cmp = (a, b) => { if (typeof a === "number" && typeof b === "number") return eqNum(a, b) ? 0 : a - b; if (isErr(a)) throw a; if (isErr(b)) throw b; if (rank(a) !== rank(b)) return rank(a) - rank(b); const x = str(a).toLowerCase(), y = str(b).toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; };
  const eqv = (a, b) => {
    if (isErr(a)) throw a; if (isErr(b)) throw b;
    if (typeof a === "boolean" || typeof b === "boolean") return a === b || (typeof a === "boolean" ? b : a) === "" && !(typeof a === "boolean" ? a : b);
    if (typeof a === "number" || typeof b === "number") { try { return eqNum(num(a), num(b)); } catch (e) { if (isErr(e)) return false; throw e; } }
    return str(a).toLowerCase() === str(b).toLowerCase();
  };
  /** what a lookup looks for -> does this cell hold it (an empty cell is never a match, nor an error; * and ? in a word) */
  function finder(key, wildToo) {
    key = one(key); if (key === "" || key == null) return () => false;
    const w = typeof key === "string" && wildToo !== false ? wildOf(key) : null;
    return (v) => v !== "" && v != null && !isErr(v) && (w ? typeof v === "string" && w.test(v) : eqv(v, key));
  }
  /** the last one not over the key (up) / not under it (down), among the cells of the key's own kind */
  function nearest(list, key, up) { key = one(key); let best = -1; list.forEach((v, i) => { if (v === "" || v == null || isErr(v) || rank(v) !== rank(key)) return; const k = cmp(v, key); if (up === false ? k >= 0 : k <= 0) best = i; }); return best; }
  const cellOf = (T, i, j) => { const v = T[i] && T[i][j]; return v === undefined ? "" : v; };

  /* ================================ TEXT() formats ================================ */
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function textFmt(n, f) {
    const F = String(f);
    if (/[ymd]/i.test(F) && !/[#0]/.test(F)) {
      const d = dateOf(n), y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1, da = d.getUTCDate(), p2 = (x) => String(x).padStart(2, "0");
      return F.replace(/yyyy/gi, y).replace(/yy/gi, p2(y % 100)).replace(/mmmm/gi, ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][mo - 1]).replace(/mmm/gi, MON[mo - 1]).replace(/mm/gi, p2(mo)).replace(/dd/gi, p2(da)).replace(/(^|[^a-z])m($|[^a-z])/gi, "$1" + mo + "$2").replace(/(^|[^a-z])d($|[^a-z])/gi, "$1" + da + "$2");
    }
    const pct = /%/.test(F), v = pct ? n * 100 : n, dec = (/\.(0+)/.exec(F) || [0, ""])[1].length, comma = /,/.test(F);
    let s = Math.abs(v).toFixed(dec);
    if (comma) { const [a, b] = s.split("."); s = a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b ? "." + b : ""); }
    const pre = (/^[^#0]*/.exec(F) || [""])[0].replace(/["\\]/g, ""), post = (/[^#0.,%]*$/.exec(F.replace(/%$/, "")) || [""])[0].replace(/["\\]/g, "");
    return (v < 0 ? "-" : "") + pre + s + post + (pct ? "%" : "");
  }

  /* ================================ the functions ================================ */
  /** AND / OR: the TRUE / FALSE values (numbers count, words and empty cells of a range do not) */
  function logic(a) {
    const o = [];
    for (const x of a) { if (Array.isArray(x)) { for (const row of x) for (const v of row) { if (isErr(v)) throw v; if (typeof v === "boolean" || typeof v === "number") o.push(!!v); } } else if (x !== undefined && x !== "") o.push(bool(x)); }
    if (!o.length) throw ERR("#VALUE!"); return o;
  }
  /** SUMIF / AVERAGEIF: the numbers beside the cells that fit (the sum range has the first one's shape, from its top-left cell, as in Excel) */
  function ifCells(r, c, s, bk, take) {
    const R = grid(r), S = s == null ? R : grid(s), f = crit(c), ref = S.ref;
    R.forEach((row, i) => row.forEach((v, j) => { if (!f(v)) return; let x = S[i] && S[i][j]; if (x === undefined && ref && bk) x = bk.get(ref.s, ref.c1 + j, ref.r1 + i); if (isErr(x)) throw x; if (typeof x === "number") take(x); }));
  }
  const optNum = (x, d) => (x == null || x === "" ? d : num(x));
  const F = {
    SUM: (a) => sumOf(nums(a)),
    PRODUCT: (a) => { const n = nums(a); return n.length ? n.reduce((x, y) => x * y, 1) : 0; },
    AVERAGE: (a) => { const n = nums(a); if (!n.length) throw ERR("#DIV/0!"); return sumOf(n) / n.length; },
    MEDIAN: (a) => { const n = nums(a).sort((x, y) => x - y); if (!n.length) throw ERR("#NUM!"); const m = n.length >> 1; return n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2; },
    MIN: (a) => { const n = nums(a); return n.length ? most(n, false) : 0; },
    MAX: (a) => { const n = nums(a); return n.length ? most(n, true) : 0; },
    COUNT: (a) => { let n = 0; for (const x of a) { if (Array.isArray(x)) { for (const row of x) for (const v of row) if (typeof v === "number") n++; } else if (typeof x === "number" || typeof x === "boolean" || (typeof x === "string" && x !== "" && typeof parseInput(x).value === "number")) n++; } return n; },
    COUNTA: (a) => flat(a).filter(({ v }) => v != null && v !== "").length,
    COUNTBLANK: ([a]) => { const A = grid(a); let full = 0; for (const row of A) for (const v of row) if (v != null && v !== "") full++; return rowsOf(A) * colsOf(A) - full; },
    ABS: ([x]) => Math.abs(num(x)), INT: ([x]) => Math.floor(num(x)), SQRT: ([x]) => { const n = num(x); if (n < 0) throw ERR("#NUM!"); return Math.sqrt(n); },
    POWER: ([x, y]) => Math.pow(num(x), num(y)),
    MOD: ([x, y]) => { const d = num(y); if (d === 0) throw ERR("#DIV/0!"); const n = num(x); return n - d * Math.floor(n / d); },
    ROUND: ([x, d]) => roundAt(num(x), num(d == null ? 0 : d), 0),
    ROUNDUP: ([x, d]) => roundAt(num(x), num(d == null ? 0 : d), 1),
    ROUNDDOWN: ([x, d]) => roundAt(num(x), num(d == null ? 0 : d), -1),
    AND: (a) => { const o = logic(a); return o.every(Boolean); },
    OR: (a) => { const o = logic(a); return o.some(Boolean); },
    NOT: ([x]) => !bool(x),
    LEN: ([x]) => str(x).length, TRIM: ([x]) => str(x).trim().replace(/\s+/g, " "), UPPER: ([x]) => str(x).toUpperCase(), LOWER: ([x]) => str(x).toLowerCase(),
    LEFT: ([x, n]) => str(x).slice(0, n == null ? 1 : Math.max(0, num(n))),
    RIGHT: ([x, n]) => { const s = str(x), k = n == null ? 1 : Math.max(0, num(n)); return k ? s.slice(-k) : ""; },
    MID: ([x, st, n]) => { const a = num(st); if (a < 1) throw ERR("#VALUE!"); return str(x).substr(a - 1, Math.max(0, num(n))); },
    CONCAT: (a) => flat(a).map(({ v }) => str(v)).join(""),
    TEXT: ([x, f]) => {                                  // 3.41.1: date text is formatted as the date (TEXT("5/12/2026", "dd-mmm-yy"))
      if (typeof x === "string" && isNaN(Number(x))) { const p = parseInput(x.trim()); x = typeof p.value === "number" ? p.value : x; }
      return SF() ? SF().render(typeof x === "string" && isNaN(Number(x)) ? x : num(x), str(f)).text : textFmt(num(x), str(f));
    },
    VALUE: ([x]) => num(x),
    TODAY: () => { const d = new Date(); return serialOf(d.getFullYear(), d.getMonth() + 1, d.getDate()); },
    NOW: () => { const d = new Date(); return serialOf(d.getFullYear(), d.getMonth() + 1, d.getDate()) + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400; },
    DATE: ([y, m, d]) => serialOf(num(y), num(m), num(d)),
    YEAR: ([x]) => dateOf(num(x)).getUTCFullYear(), MONTH: ([x]) => dateOf(num(x)).getUTCMonth() + 1, DAY: ([x]) => dateOf(num(x)).getUTCDate(),
    SUMIF: ([r, c, s], bk) => { const o = []; ifCells(r, c, s, bk, (x) => o.push(x)); return sumOf(o); },
    COUNTIF: ([r, c]) => { const f = crit(c), A = grid(r); let n = 0; for (const row of A) for (const v of row) if (f(v)) n++; if (f("")) n += rowsOf(A) * colsOf(A) - A.reduce((t, row) => t + row.length, 0); return n; },
    AVERAGEIF: ([r, c, s], bk) => { const o = []; ifCells(r, c, s, bk, (x) => o.push(x)); if (!o.length) throw ERR("#DIV/0!"); return sumOf(o) / o.length; },
    SUMIFS: ([s, ...pairs]) => sumOf(condNums(s, pairs)),
    COUNTIFS: (pairs) => { const R0 = grid(pairs[0]), ok = ifs(pairs, R0); let n = 0; const R = rowsOf(R0) * colsOf(R0) <= BIG ? rowsOf(R0) : R0.length, K = rowsOf(R0) * colsOf(R0) <= BIG ? colsOf(R0) : (R0[0] || []).length; for (let i = 0; i < R; i++) for (let j = 0; j < K; j++) if (ok(i, j)) n++; return n; },
    VLOOKUP: ([key, tab, col, approx]) => {
      const T = grid(tab), c = Math.floor(num(col)) - 1; if (c < 0) throw ERR("#VALUE!"); if (c >= colsOf(T)) throw ERR("#REF!");
      const exact = approx != null && approx !== "" && !bool(approx), list = T.map((row) => row[0]);
      const i = exact ? list.findIndex(finder(key)) : nearest(list, key); if (i < 0) throw ERR("#N/A"); return cellOf(T, i, c);
    },
    XLOOKUP: ([key, look, ret, notFound, mode, way]) => {
      const L = grid(look), R = grid(ret), vert = rowsOf(L) > 1 || colsOf(L) === 1, list = vert ? L.map((row) => row[0]) : L[0] || [], M = optNum(mode, 0), back = optNum(way, 1) < 0;
      const f = finder(key, M === 2); let i = -1;                                          // 3.518.0: match_mode (-1 / 1 the next smaller / larger, 2 = * and ?) and search_mode (-1 = the last one)
      if (back) { for (let k = list.length - 1; k >= 0 && i < 0; k--) if (f(list[k])) i = k; } else i = list.findIndex(f);
      if (i < 0 && (M === 1 || M === -1)) { const k0 = one(key); list.forEach((v, k) => { if (v === "" || v == null || isErr(v) || rank(v) !== rank(k0)) return; const d = cmp(v, k0) * M; if (d > 0 && (i < 0 || cmp(v, list[i]) * M < 0)) i = k; }); }
      if (i < 0) { if (notFound !== undefined) return notFound; throw ERR("#N/A"); }
      return vert ? (colsOf(R) > 1 ? [R[i] || [""]] : cellOf(R, i, 0)) : rowsOf(R) > 1 ? R.map((row) => [row[i] === undefined ? "" : row[i]]) : cellOf(R, 0, i);
    },
    INDEX: ([tab, r, c]) => {
      const T = grid(tab), R = rowsOf(T), K = colsOf(T); let i = Math.floor(optNum(r, 0)), j = c == null ? null : Math.floor(optNum(c, 0));
      if (j === null) { if (R === 1) { j = i; i = 1; } else j = K === 1 ? 1 : 0; }
      if (i < 0 || j < 0) throw ERR("#VALUE!"); if (i > R || j > K) throw ERR("#REF!");
      if (i && j) return cellOf(T, i - 1, j - 1);
      return i ? [T[i - 1] || [""]] : j ? T.map((row) => [row[j - 1] === undefined ? "" : row[j - 1]]) : T;      // 0 = the whole row / column
    },
    MATCH: ([key, look, type]) => {
      const L = grid(look), list = rowsOf(L) > 1 ? L.map((row) => row[0]) : L[0] || [], t = type == null ? 1 : num(type);
      const i = t === 0 ? list.findIndex(finder(key)) : t > 0 ? nearest(list, key) : (() => { let b = -1; for (let k = 0; k < list.length; k++) { const v = list[k]; if (v === "" || v == null || isErr(v) || rank(v) !== rank(one(key))) continue; if (cmp(v, one(key)) >= 0) b = k; else break; } return b; })();
      if (i < 0) throw ERR("#N/A"); return i + 1;
    },
  };
  F.CONCATENATE = F.CONCAT;
  // 2.825.0 (Tim: "lets go next" - the ✨ AI writes formulas): the text, lookup, date and conditional functions it reaches for
  const ifs = (pairs, S) => {
    const P = []; for (let k = 0; k < pairs.length; k += 2) { const R = grid(pairs[k]); if (rowsOf(R) !== rowsOf(S) || colsOf(R) !== colsOf(S)) throw ERR("#VALUE!"); P.push([R, crit(pairs[k + 1])]); }
    return (i, j) => { for (const [R, f] of P) { const v = R[i] && R[i][j]; if (!f(v === undefined ? "" : v)) return false; } return true; };
  };
  const condNums = (s, pairs) => { const S = grid(s), ok = ifs(pairs, S), o = []; S.forEach((row, i) => row.forEach((x, j) => { if (isErr(x)) { if (ok(i, j)) throw x; } else if (typeof x === "number" && ok(i, j)) o.push(x); })); return o; };
  const findAt = (needle, hay, start, ci) => { const h = str(hay), n = str(needle), a = start == null ? 1 : num(start); if (a < 1 || a > h.length + 1) throw ERR("#VALUE!"); let i; if (ci) { const re = new RegExp(n.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, "."), "i"); const m = re.exec(h.slice(a - 1)); i = m ? m.index + a - 1 : -1; } else i = h.indexOf(n, a - 1); if (i < 0) throw ERR("#VALUE!"); return i + 1; };
  Object.assign(F, {
    PROPER: ([x]) => str(x).toLowerCase().replace(/(^|[^a-z\u00c0-\u024f])([a-z\u00c0-\u024f])/g, (m, a, b) => a + b.toUpperCase()),
    FIND: ([n, h, s]) => findAt(n, h, s, false),
    SEARCH: ([n, h, s]) => findAt(n, h, s, true),
    SUBSTITUTE: ([x, a, b, k]) => { const s = str(x), f = str(a), t = str(b); if (!f) return s; if (k == null) return s.split(f).join(t); let n = num(k), i = -1; while (n-- > 0) { i = s.indexOf(f, i + 1); if (i < 0) return s; } return s.slice(0, i) + t + s.slice(i + f.length); },
    REPLACE: ([x, st, n, t]) => { const s = str(x), a = num(st) - 1; if (a < 0) throw ERR("#VALUE!"); return s.slice(0, a) + str(t) + s.slice(a + Math.max(0, num(n))); },
    REPT: ([x, n]) => { const k = Math.floor(num(n)); if (k < 0) throw ERR("#VALUE!"); return str(x).repeat(Math.min(k, 32767)); },
    EXACT: ([a, b]) => str(a) === str(b),
    TEXTJOIN: ([d, skip, ...rest]) => flat(rest).map(({ v }) => str(v)).filter((v) => !bool(skip) || v !== "").join(str(d)),
    AVERAGEIFS: ([s, ...pairs]) => { const o = condNums(s, pairs); if (!o.length) throw ERR("#DIV/0!"); return o.reduce((a, b) => a + b, 0) / o.length; },
    MAXIFS: ([s, ...pairs]) => { const o = condNums(s, pairs); return o.length ? most(o, true) : 0; },
    MINIFS: ([s, ...pairs]) => { const o = condNums(s, pairs); return o.length ? most(o, false) : 0; },
    SUMPRODUCT: (arrs) => {
      const G = arrs.map(grid), R = rowsOf(G[0]), K = colsOf(G[0]); if (G.some((g) => rowsOf(g) !== R || colsOf(g) !== K)) throw ERR("#VALUE!");
      const o = [], h = Math.min(...G.map((g) => g.length)), w = Math.min(...G.map((g) => (g[0] || []).length));
      for (const g of G) for (const row of g) for (const v of row) if (isErr(v)) throw v;
      for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { let p = 1; for (const g of G) { const v = g[i][j]; p *= typeof v === "number" ? v : 0; } o.push(p); }
      return sumOf(o);
    },
    LARGE: (a) => { const o = nums([a[0]]).sort((x, y) => y - x), k = num(a[1]); if (k < 1 || k > o.length) throw ERR("#NUM!"); return o[k - 1]; },
    SMALL: (a) => { const o = nums([a[0]]).sort((x, y) => x - y), k = num(a[1]); if (k < 1 || k > o.length) throw ERR("#NUM!"); return o[k - 1]; },
    RANK: ([x, r, ord]) => { const o = nums([r]), v = num(x); if (!o.includes(v)) throw ERR("#N/A"); return 1 + o.filter((y) => (ord != null && num(ord) ? y < v : y > v)).length; },
    ROWS: ([a]) => rowsOf(grid(a)), COLUMNS: ([a]) => colsOf(grid(a)),
    CEILING: ([x, s]) => { const k = s == null ? 1 : num(s); return k ? Math.ceil(num(x) / k - 1e-9) * k : 0; },
    FLOOR: ([x, s]) => { const k = s == null ? 1 : num(s); return k ? Math.floor(num(x) / k + 1e-9) * k : 0; },
    WEEKDAY: ([x, t]) => { const d = dateOf(num(x)).getUTCDay(), k = t == null ? 1 : num(t); return k === 2 ? (d + 6) % 7 + 1 : k === 3 ? (d + 6) % 7 : d + 1; },
    HOUR: ([x]) => Math.floor((((num(x) % 1) + 1) % 1) * 24 + 1e-9), MINUTE: ([x]) => Math.floor((((num(x) % 1) + 1) % 1) * 1440 + 1e-9) % 60,
    EDATE: ([x, m]) => { const d = dateOf(Math.floor(num(x))), y = d.getUTCFullYear(), k = d.getUTCMonth() + 1 + Math.trunc(num(m)); return Math.min(serialOf(y, k, d.getUTCDate()), serialOf(y, k + 1, 0)); },
    EOMONTH: ([x, m]) => { const d = dateOf(num(x)); return serialOf(d.getUTCFullYear(), d.getUTCMonth() + 2 + Math.trunc(num(m)), 0); },
    DATEDIF: ([a, b, u]) => { const x = num(a), y = num(b); if (y < x) throw ERR("#NUM!"); const A = dateOf(x), B = dateOf(y), U = str(u).toUpperCase(); let mo = (B.getUTCFullYear() - A.getUTCFullYear()) * 12 + B.getUTCMonth() - A.getUTCMonth(); if (B.getUTCDate() < A.getUTCDate()) mo--; if (U === "D") return Math.floor(y) - Math.floor(x); if (U === "M") return mo; if (U === "Y") return Math.floor(mo / 12); if (U === "YM") return mo % 12; if (U === "MD") { const k = B.getUTCDate() - A.getUTCDate(); return k >= 0 ? k : k + dateOf(serialOf(B.getUTCFullYear(), B.getUTCMonth() + 1, 0)).getUTCDate(); } if (U === "YD") { const b = Math.floor(y); let s0 = serialOf(B.getUTCFullYear(), A.getUTCMonth() + 1, A.getUTCDate()); if (s0 > b) s0 = serialOf(B.getUTCFullYear() - 1, A.getUTCMonth() + 1, A.getUTCDate()); return b - s0; } throw ERR("#NUM!"); },
    CHOOSE: ([i, ...xs]) => { const k = Math.floor(num(i)); if (k < 1 || k > xs.length) throw ERR("#VALUE!"); return xs[k - 1]; },
  });
  /* 3.40.0 (Tim: "add more functions to the spreadsheet, like datetime add and subtract days etc. and other useful excel
     functions"): Excel's date / time, maths, statistics, text, lookup, logic and finance functions - same arguments and
     results as Excel (dates are day serials: =A1+7 adds a week, =B1-A1 is the days between) */
  const dayInt = (x) => Math.floor(num(x));
  const isWeekend = (n) => { const d = dateOf(n).getUTCDay(); return d === 0 || d === 6; };
  const holi = (h) => new Set(h == null ? [] : nums([h]).map(Math.floor));
  const sampleVar = (o, pop) => { const n = o.length; if (n < (pop ? 1 : 2)) throw ERR("#DIV/0!"); const m = o.reduce((a, b) => a + b, 0) / n; return o.reduce((a, b) => a + (b - m) * (b - m), 0) / (n - (pop ? 0 : 1)); };
  const pctile = (o, k) => { if (!o.length || k < 0 || k > 1) throw ERR("#NUM!"); o.sort((a, b) => a - b); const h = (o.length - 1) * k, lo = Math.floor(h); return lo + 1 < o.length ? o[lo] + (h - lo) * (o[lo + 1] - o[lo]) : o[lo]; };
  const gcd2 = (a, b) => { a = Math.abs(Math.floor(a)); b = Math.abs(Math.floor(b)); while (b) { const t = a % b; a = b; b = t; } return a; };
  // finance (Excel's sign convention: money paid out is negative; type 1 = paid at the start of each period)
  const fvOf = (r, n, pmt, pv, t) => (r === 0 ? -(pv + pmt * n) : -(pv * Math.pow(1 + r, n) + pmt * (1 + r * t) * (Math.pow(1 + r, n) - 1) / r));
  const pmtOf = (r, n, pv, fv, t) => { if (n === 0) throw ERR("#NUM!"); if (r === 0) return -(pv + fv) / n; const f = Math.pow(1 + r, n); return -(pv * f + fv) * r / ((1 + r * t) * (f - 1)); };
  const newton = (f, guess) => { let x = guess; for (let i = 0; i < 100; i++) { const y = f(x), h = 1e-7, d = (f(x + h) - y) / h; if (!isFinite(y) || !isFinite(d) || d === 0) break; const nx = x - y / d; if (Math.abs(nx - x) < 1e-10) return nx; x = nx; } throw ERR("#NUM!"); };
  Object.assign(F, {
    // ---- date / time
    TIME: ([h, m, sec]) => { const t = (num(h) * 3600 + num(m) * 60 + num(sec)) / 86400; if (t < 0) throw ERR("#NUM!"); return t - Math.floor(t); },
    SECOND: ([x]) => Math.floor((((num(x) % 1) + 1) % 1) * 86400 + 0.5) % 60,
    DAYS: ([e, b]) => dayInt(e) - dayInt(b),
    DAYS360: ([a, b, eu]) => { const A = dateOf(dayInt(a)), B = dateOf(dayInt(b)); let d1 = A.getUTCDate(), d2 = B.getUTCDate(); const euro = eu != null && bool(eu);
      if (euro) { if (d1 === 31) d1 = 30; if (d2 === 31) d2 = 30; } else { const lastFeb = (D) => D.getUTCMonth() === 1 && dateOf(serialOf(D.getUTCFullYear(), 3, 1) - 1).getUTCDate() === D.getUTCDate(); if (lastFeb(A)) d1 = 30; if (d1 === 31) d1 = 30; if (d2 === 31 && d1 >= 30) d2 = 30; }
      return (B.getUTCFullYear() - A.getUTCFullYear()) * 360 + (B.getUTCMonth() - A.getUTCMonth()) * 30 + d2 - d1; },
    WEEKNUM: ([x, t]) => { const n = dayInt(x), D = dateOf(n), y = D.getUTCFullYear(), k = optNum(t, 1); if (k === 21) return F.ISOWEEKNUM([n]);
      const start = k === 2 || k === 11 ? 1 : k === 1 || k === 17 ? 0 : k >= 11 && k <= 16 ? k - 10 : null; if (start == null) throw ERR("#NUM!");
      const j1 = serialOf(y, 1, 1), off = (dateOf(j1).getUTCDay() - start + 7) % 7; return Math.floor((n - j1 + off) / 7) + 1; },
    ISOWEEKNUM: ([x]) => { const n = dayInt(x), wd = (dateOf(n).getUTCDay() + 6) % 7, th = n - wd + 3, y = dateOf(th).getUTCFullYear(); return Math.floor((th - serialOf(y, 1, 1)) / 7) + 1; },
    WORKDAY: ([st, days, h]) => { let n = dayInt(st), k = Math.trunc(num(days)); const H = holi(h), step = k < 0 ? -1 : 1; while (k !== 0) { n += step; if (!isWeekend(n) && !H.has(n)) k -= step; } return n; },
    NETWORKDAYS: ([a, b, h]) => { let x = dayInt(a), y = dayInt(b), sign = 1; if (y < x) { const t = x; x = y; y = t; sign = -1; } const H = holi(h); let c = 0; for (let n = x; n <= y; n++) if (!isWeekend(n) && !H.has(n)) c++; return sign * c; },
    YEARFRAC: ([a, b, basis]) => { let x = dayInt(a), y = dayInt(b); if (y < x) { const t = x; x = y; y = t; } const k = optNum(basis, 0);
      if (k === 0) return F.DAYS360([x, y, false]) / 360; if (k === 4) return F.DAYS360([x, y, true]) / 360; if (k === 2) return (y - x) / 360; if (k === 3) return (y - x) / 365;
      if (k !== 1) throw ERR("#NUM!");
      const ya = dateOf(x).getUTCFullYear(), yb = dateOf(y).getUTCFullYear(), leap = (yr) => (yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0;
      let avg; if (ya === yb) avg = leap(ya) ? 366 : 365; else if (yb - ya === 1 && serialOf(ya + 1, dateOf(x).getUTCMonth() + 1, dateOf(x).getUTCDate()) >= y) avg = (leap(ya) && x <= serialOf(ya, 2, 29)) || (leap(yb) && y >= serialOf(yb, 2, 29)) ? 366 : 365;
      else { let d = 0; for (let yr = ya; yr <= yb; yr++) d += leap(yr) ? 366 : 365; avg = d / (yb - ya + 1); }
      return (y - x) / avg; },
    DATEVALUE: ([x]) => { if (typeof x === "number") return Math.floor(x); const p = parseInput(str(x)); if (typeof p.value !== "number" || !/[ymd]/i.test(p.fmt || "")) throw ERR("#VALUE!"); return Math.floor(p.value); },
    TIMEVALUE: ([x]) => { if (typeof x === "number") return x - Math.floor(x); const p = parseInput(str(x)); if (typeof p.value !== "number" || !/h/i.test(p.fmt || "")) throw ERR("#VALUE!"); return p.value - Math.floor(p.value); },
    // ---- maths
    TRUNC: ([x, d]) => { const k = optNum(d, 0); return k ? roundAt(num(x), k, -1) : Math.trunc(num(x)); },
    SIGN: ([x]) => Math.sign(num(x)), PI: () => Math.PI, EXP: ([x]) => Math.exp(num(x)),
    LN: ([x]) => { const n = num(x); if (n <= 0) throw ERR("#NUM!"); return Math.log(n); },
    LOG: ([x, b]) => { const n = num(x), k = optNum(b, 10); if (n <= 0 || k <= 0 || k === 1) throw ERR(k === 1 ? "#DIV/0!" : "#NUM!"); return Math.log(n) / Math.log(k); },
    LOG10: ([x]) => { const n = num(x); if (n <= 0) throw ERR("#NUM!"); return Math.log10(n); },
    RAND: () => Math.random(),
    RANDBETWEEN: ([a, b]) => { const lo = Math.ceil(num(a)), hi = Math.floor(num(b)); if (hi < lo) throw ERR("#NUM!"); return lo + Math.floor(Math.random() * (hi - lo + 1)); },
    MROUND: ([x, m]) => { const n = num(x), k = num(m); if (k === 0) return 0; if (n * k < 0) throw ERR("#NUM!"); return Math.round(n / k + Math.sign(n) * 1e-9) * k; },
    QUOTIENT: ([x, y]) => { const d = num(y); if (d === 0) throw ERR("#DIV/0!"); return Math.trunc(num(x) / d); },
    GCD: (a) => nums(a).reduce((x, y) => gcd2(x, y), 0),
    LCM: (a) => nums(a).reduce((x, y) => { x = Math.floor(x); y = Math.floor(y); return x && y ? Math.abs(x * y) / gcd2(x, y) : 0; }, 1),
    FACT: ([x]) => { const n = Math.floor(num(x)); if (n < 0) throw ERR("#NUM!"); let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; },
    EVEN: ([x]) => { const n = num(x), r = Math.ceil(Math.abs(n) / 2) * 2; return n < 0 ? -r : r; },
    ODD: ([x]) => { const n = num(x); let r = Math.ceil(Math.abs(n)); if (r % 2 === 0) r += 1; return n < 0 ? -r : r; },
    SUMSQ: (a) => nums(a).reduce((x, y) => x + y * y, 0),
    RADIANS: ([x]) => num(x) * Math.PI / 180, DEGREES: ([x]) => num(x) * 180 / Math.PI,
    SIN: ([x]) => Math.sin(num(x)), COS: ([x]) => Math.cos(num(x)), TAN: ([x]) => Math.tan(num(x)),
    ASIN: ([x]) => { const n = num(x); if (n < -1 || n > 1) throw ERR("#NUM!"); return Math.asin(n); }, ACOS: ([x]) => { const n = num(x); if (n < -1 || n > 1) throw ERR("#NUM!"); return Math.acos(n); },
    ATAN: ([x]) => Math.atan(num(x)), ATAN2: ([x, y]) => { const a = num(x), b = num(y); if (a === 0 && b === 0) throw ERR("#DIV/0!"); return Math.atan2(b, a); },
    // ---- statistics
    "STDEV.S": (a) => Math.sqrt(sampleVar(nums(a), false)), "STDEV.P": (a) => Math.sqrt(sampleVar(nums(a), true)),
    "VAR.S": (a) => sampleVar(nums(a), false), "VAR.P": (a) => sampleVar(nums(a), true),
    "MODE.SNGL": (a) => { const o = nums(a), c = new Map(); let best = null, bn = 1; for (const v of o) { const k = (c.get(v) || 0) + 1; c.set(v, k); if (k > bn) { bn = k; best = v; } } if (best == null) throw ERR("#N/A"); return best; },
    "PERCENTILE.INC": ([r, k]) => pctile(nums([r]), num(k)),
    "QUARTILE.INC": ([r, q]) => { const k = Math.floor(num(q)); if (k < 0 || k > 4) throw ERR("#NUM!"); return pctile(nums([r]), k / 4); },
    AVERAGEA: (a) => { const o = flat(a).filter(({ v }) => v !== "" && v != null).map(({ v }) => (typeof v === "number" ? v : typeof v === "boolean" ? (v ? 1 : 0) : 0)); if (!o.length) throw ERR("#DIV/0!"); return o.reduce((x, y) => x + y, 0) / o.length; },
    COUNTUNIQUE: (a) => new Set(flat(a).filter(({ v }) => v !== "" && v != null).map(({ v }) => (typeof v === "string" ? "s" + v.toLowerCase() : typeof v + v))).size,
    // ---- text
    CHAR: ([x]) => { const n = Math.floor(num(x)); if (n < 1 || n > 255) throw ERR("#VALUE!"); return String.fromCharCode(n); },
    CODE: ([x]) => { const s = str(x); if (!s) throw ERR("#VALUE!"); return s.charCodeAt(0); },
    UNICHAR: ([x]) => { const n = Math.floor(num(x)); if (n < 1 || n > 0x10ffff) throw ERR("#VALUE!"); return String.fromCodePoint(n); },
    UNICODE: ([x]) => { const s = str(x); if (!s) throw ERR("#VALUE!"); return s.codePointAt(0); },
    CLEAN: ([x]) => str(x).replace(/[\x00-\x1f]/g, ""),
    TEXTBEFORE: ([x, d, k, mode, , nf]) => { const s = str(x), dl = str(d), ci = mode != null && num(mode) === 1, n = optNum(k, 1); const H = ci ? s.toLowerCase() : s, D = ci ? dl.toLowerCase() : dl;
      let i = -1; if (n > 0) { for (let j = 0; j < n; j++) { i = H.indexOf(D, i + 1); if (i < 0) break; } } else { i = H.length; for (let j = 0; j < -n; j++) { i = H.lastIndexOf(D, i - 1); if (i < 0) break; } }
      if (i < 0) { if (nf !== undefined) return nf; throw ERR("#N/A"); } return s.slice(0, i); },
    TEXTAFTER: ([x, d, k, mode, , nf]) => { const s = str(x), dl = str(d), ci = mode != null && num(mode) === 1, n = optNum(k, 1); const H = ci ? s.toLowerCase() : s, D = ci ? dl.toLowerCase() : dl;
      let i = -1; if (n > 0) { for (let j = 0; j < n; j++) { i = H.indexOf(D, i + 1); if (i < 0) break; } } else { i = H.length; for (let j = 0; j < -n; j++) { i = H.lastIndexOf(D, i - 1); if (i < 0) break; } }
      if (i < 0) { if (nf !== undefined) return nf; throw ERR("#N/A"); } return s.slice(i + dl.length); },
    FIXED: ([x, d, nc]) => { const k = optNum(d, 2), n = num(x), r = roundAt(n, k, 0), t = Math.abs(r).toFixed(Math.max(0, k)); const [a, b] = t.split("."); return (r < 0 ? "-" : "") + (nc != null && bool(nc) ? a : a.replace(/\B(?=(\d{3})+(?!\d))/g, ",")) + (b ? "." + b : ""); },
    DOLLAR: ([x, d]) => { const k = optNum(d, 2), n = num(x), t = F.FIXED([Math.abs(n), k]); return n < 0 ? "-$" + t : "$" + t; },
    T: ([x]) => (typeof x === "string" ? x : ""), N: ([x]) => (typeof x === "number" ? x : typeof x === "boolean" ? (x ? 1 : 0) : 0),
    // ---- lookup
    HLOOKUP: ([key, tab, row, approx]) => { const T = grid(tab), r = Math.floor(num(row)) - 1; if (r < 0) throw ERR("#VALUE!"); if (r >= rowsOf(T)) throw ERR("#REF!"); const top = T[0] || [], exact = approx != null && approx !== "" && !bool(approx);
      const j = exact ? top.findIndex(finder(key)) : nearest(top, key); if (j < 0) throw ERR("#N/A"); return cellOf(T, r, j); },
    LOOKUP: ([key, look, res]) => { const L = grid(look), vec = L.length > 1 && (L[0] || []).length > 1 ? null : (L.length > 1 ? L.map((r) => r[0]) : L[0]);
      const list = vec || L.map((r) => r[0]), out = res == null ? (vec ? vec : L.map((r) => r[r.length - 1])) : (grid(res).length > 1 ? grid(res).map((r) => r[0]) : grid(res)[0]);
      const best = nearest(list, key); if (best < 0 || best >= out.length) throw ERR("#N/A"); return out[best]; },
    // ---- logic
    XOR: (a) => logic(a).reduce((x, v) => x !== v, false),
    TRUE: () => true, FALSE: () => false, NA: () => { throw ERR("#N/A"); },
    ISEVEN: ([x]) => Math.floor(Math.abs(num(x))) % 2 === 0, ISODD: ([x]) => Math.floor(Math.abs(num(x))) % 2 === 1,
    // ---- finance
    PMT: ([r, n, pv, fv, t]) => pmtOf(num(r), num(n), num(pv), optNum(fv, 0), optNum(t, 0) ? 1 : 0),
    FV: ([r, n, pmt, pv, t]) => fvOf(num(r), num(n), num(pmt), optNum(pv, 0), optNum(t, 0) ? 1 : 0),
    PV: ([r, n, pmt, fv, t]) => { const R = num(r), N = num(n), P = num(pmt), V = optNum(fv, 0), T = optNum(t, 0) ? 1 : 0; if (R === 0) return -(V + P * N); const f = Math.pow(1 + R, N); return -(V + P * (1 + R * T) * (f - 1) / R) / f; },
    NPER: ([r, pmt, pv, fv, t]) => { const R = num(r), P = num(pmt), V = num(pv), W = optNum(fv, 0), T = optNum(t, 0) ? 1 : 0; if (R === 0) { if (P === 0) throw ERR("#NUM!"); return -(V + W) / P; } const q = P * (1 + R * T) / R, x = (q - W) / (q + V); if (x <= 0) throw ERR("#NUM!"); return Math.log(x) / Math.log(1 + R); },
    RATE: ([n, pmt, pv, fv, t, guess]) => { const N = num(n), P = num(pmt), V = num(pv), W = optNum(fv, 0), T = optNum(t, 0) ? 1 : 0; return newton((r) => (Math.abs(r) < 1e-12 ? V + P * N + W : V * Math.pow(1 + r, N) + P * (1 + r * T) * (Math.pow(1 + r, N) - 1) / r + W), optNum(guess, 0.1)); },
    IPMT: ([r, per, n, pv, fv, t]) => { const R = num(r), K = num(per), N = num(n), V = num(pv), W = optNum(fv, 0), T = optNum(t, 0) ? 1 : 0; if (K < 1 || K > N) throw ERR("#NUM!"); const p = pmtOf(R, N, V, W, T);
      if (T === 1 && K === 1) return 0; return (T === 1 ? fvOf(R, K - 2, p, V, 1) - p : fvOf(R, K - 1, p, V, 0)) * R; },   // Excel's: the balance's FV x the rate
    PPMT: ([r, per, n, pv, fv, t]) => { const p = pmtOf(num(r), num(n), num(pv), optNum(fv, 0), optNum(t, 0) ? 1 : 0); return p - F.IPMT([r, per, n, pv, fv, t]); },
    NPV: ([r, ...cf]) => { const R = num(r); return nums(cf).reduce((s, v, i) => s + v / Math.pow(1 + R, i + 1), 0); },
    IRR: ([vals, guess]) => { const o = nums([vals]); if (!o.some((v) => v > 0) || !o.some((v) => v < 0)) throw ERR("#NUM!"); return newton((r) => o.reduce((s, v, i) => s + v / Math.pow(1 + r, i), 0), optNum(guess, 0.1)); },
  });
  // Excel's older names for the same functions
  Object.assign(F, { STDEV: F["STDEV.S"], STDEVP: F["STDEV.P"], VAR: F["VAR.S"], VARP: F["VAR.P"], MODE: F["MODE.SNGL"], PERCENTILE: F["PERCENTILE.INC"], QUARTILE: F["QUARTILE.INC"], "RANK.EQ": F.RANK });
  // the lazy ones (only the branch taken is worked out)
  function rowCol(args, book, k) {
    const a = args[0];
    if (!a || a.k === "blank") { if (!book || !book.cur) throw ERR("#VALUE!"); return book.cur[k] + 1; }
    if (a.k === "ref") return a[k] + 1;
    if (a.k === "range") return a[k + "1"] + 1;
    throw ERR("#VALUE!");
  }
  /** an argument worked out, its error (if it is one) as a value */
  const safe = (ev, n) => { try { return ev(n); } catch (e) { if (isErr(e)) return e; throw e; } };
  const isTest = (f) => (args, ev) => bmap([args.length ? safe(ev, args[0]) : ""], (v) => f(v));
  const SUBS = ["AVERAGE", "COUNT", "COUNTA", "MAX", "MIN", "PRODUCT", "STDEV.S", "STDEV.P", "SUM", "VAR.S", "VAR.P", "MEDIAN", "MODE.SNGL", "LARGE", "SMALL", "PERCENTILE.INC", "QUARTILE.INC"];
  /** SUBTOTAL / AGGREGATE: the shown cells of the ranges (rows a filter hides are left out, and other subtotals) */
  function subCells(args, ev, book, noErr) {
    const o = [];
    for (const n of args) {
      if (n.k !== "ref" && n.k !== "range") { const v = safe(ev, n); if (Array.isArray(v)) for (const row of v) for (const x of row) o.push(x); else o.push(v); continue; }
      const A = n.k === "ref" ? { c1: n.c, r1: n.r, c2: n.c, r2: n.r } : n, si = n.sheet != null ? book.sheetIndex(n.sheet) : (book.cur ? book.cur.si : 0); if (si < 0) throw ERR("#REF!");
      const u = book.used(si), hid = book.hidden ? book.hidden(si) : null;
      for (let r = A.r1; r <= Math.min(A.r2, u.r); r++) { if (hid && hid.has(r)) continue; for (let c = A.c1; c <= Math.min(A.c2, u.c); c++) { const raw = book.raw(si, c, r); if (typeof raw === "string" && raw[0] === "=" && /\b(SUBTOTAL|AGGREGATE)\s*\(/i.test(raw)) continue; o.push(book.get(si, c, r)); } }
    }
    return [noErr ? o.filter((v) => !isErr(v)) : o];
  }
  function refArg(n) { if (n && n.k === "ref") return { sheet: n.sheet, c1: n.c, r1: n.r, c2: n.c, r2: n.r }; if (n && n.k === "range") return n; throw ERR("#VALUE!"); }
  const LAZY = {
    ISERR: isTest((v) => isErr(v) && v.err !== "#N/A"), ISERROR: isTest(isErr), ISNA: isTest((v) => isErr(v) && v.err === "#N/A"),
    ISLOGICAL: isTest((v) => typeof v === "boolean"), ISNUMBER: isTest((v) => typeof v === "number"),
    ISTEXT: isTest((v) => typeof v === "string" && v !== ""), ISNONTEXT: isTest((v) => typeof v !== "string" || v === ""),
    ISBLANK: (args, ev, book) => { const n = args[0]; if (n && n.k === "ref" && book) { const s = n.sheet != null ? book.sheetIndex(n.sheet) : book.cur ? book.cur.si : 0, raw = book.raw(s, n.c, n.r); return raw == null || raw === ""; } return bmap([n ? safe(ev, n) : ""], (v) => v == null || v === ""); },
    ISFORMULA: (args, ev, book) => { const n = refArg(args[0]), raw = book.raw(n.sheet != null ? book.sheetIndex(n.sheet) : book.cur ? book.cur.si : 0, n.c1, n.r1); return typeof raw === "string" && raw[0] === "=" && raw.length > 1; },
    // 3.42.0: ROW / COLUMN - the reference's own row / column number (not its value); empty = the formula's own cell
    ROW: (args, ev, book) => rowCol(args, book, "r"),
    COLUMN: (args, ev, book) => rowCol(args, book, "c"),
    // 3.518.0: a range tested = every cell on its own (SUM(IF(A1:A9="x",B1:B9)))
    IF: (args, ev) => {
      const c = ev(args[0]), yes = () => (args[1] ? ev(args[1]) : true), no = () => (args[2] ? ev(args[2]) : false);
      if (Array.isArray(c) && rowsOf(c) * colsOf(c) > 1) return bmap([c, args[1] ? safe(ev, args[1]) : true, args[2] ? safe(ev, args[2]) : false], (x, a, b) => (bool(x) ? a : b));
      return bool(c) ? yes() : no();
    },
    IFS: (args, ev) => { for (let i = 0; i + 1 < args.length; i += 2) if (bool(ev(args[i]))) return ev(args[i + 1]); throw ERR("#N/A"); },
    // 2.826.0: CONST("Rent", date) - a 📌 constant's amount on that date (its rate then); no date = today
    CONST: (args, ev, book) => { const nm = str(ev(args[0])), d = args[1] ? num(ev(args[1])) : null, a = constAmount(book && book.consts, nm, d); if (a === undefined) throw ERR("#N/A"); return a; },
    // 2.827.0: PAIDTO("Rent", amount paid) - the last day that amount pays for (Rent per day = weekly / 7), as a date
    PAIDTO: (args, ev, book) => { const k = findConst(book && book.consts, str(ev(args[0]))); if (!k) throw ERR("#N/A"); const p = paidTo(k, args[1] ? num(ev(args[1])) : 0); if (!p) throw ERR("#N/A"); return p.to; },
    IFERROR: (args, ev) => { const v = safe(ev, args[0]), alt = () => (args[1] ? ev(args[1]) : ""); if (Array.isArray(v)) { const w = args[1] ? safe(ev, args[1]) : ""; return bmap([v, w], (x, y) => (isErr(x) ? y : x)); } return isErr(v) ? alt() : v; },
    IFNA: (args, ev) => { const v = safe(ev, args[0]); if (Array.isArray(v)) { const w = args[1] ? safe(ev, args[1]) : ""; return bmap([v, w], (x, y) => (isErr(x) && x.err === "#N/A" ? y : x)); } return isErr(v) && v.err === "#N/A" ? (args[1] ? ev(args[1]) : "") : v; },
    SWITCH: (args, ev) => { const v = ev(args[0]); let i = 1; for (; i + 1 < args.length; i += 2) if (eqv(one(ev(args[i])), one(v))) return ev(args[i + 1]); if (i < args.length) return ev(args[i]); throw ERR("#N/A"); },
    // 3.518.0: the ones Excel files use most that were missing
    SUBTOTAL: (args, ev, book) => { const k = Math.floor(num(ev(args[0]))) % 100, f = SUBS[k - 1]; if (!f || k > 11) throw ERR("#VALUE!"); return F[f]([subCells(args.slice(1), ev, book)]); },
    AGGREGATE: (args, ev, book) => { const k = Math.floor(num(ev(args[0]))), o = Math.floor(num(ev(args[1]))), f = SUBS[k - 1]; if (!f || o < 0 || o > 7) throw ERR("#VALUE!"); const cells = subCells(k > 13 ? [args[2]] : args.slice(2), ev, book, [2, 3, 6, 7].includes(o)); return F[f](k > 13 ? [cells, ev(args[3])] : [cells]); },
    INDIRECT: (args, ev) => { let n; try { n = parse(str(ev(args[0])).replace(/^=/, "")); } catch (e) { throw isErr(e) ? ERR("#REF!") : e; } if (n.k !== "ref" && n.k !== "range") throw ERR("#REF!"); return ev(n); },
    OFFSET: (args, ev) => {
      const A = refArg(args[0]), g = (i, d) => (args[i] && args[i].k !== "blank" ? Math.trunc(num(ev(args[i]))) : d), r = A.r1 + g(1, 0), c = A.c1 + g(2, 0), h = g(3, A.r2 - A.r1 + 1), w = g(4, A.c2 - A.c1 + 1);
      if (!h || !w) throw ERR("#REF!"); const r1 = h < 0 ? r + h + 1 : r, r2 = h < 0 ? r : r + h - 1, c1 = w < 0 ? c + w + 1 : c, c2 = w < 0 ? c : c + w - 1;
      if (r1 < 0 || c1 < 0 || r2 >= MAXR || c2 >= MAXC) throw ERR("#REF!"); return ev(r1 === r2 && c1 === c2 ? { k: "ref", sheet: A.sheet, c: c1, r: r1 } : { k: "range", sheet: A.sheet, c1, r1, c2, r2 });
    },
  };
  const pairsOf = (y, x) => { const Y = grid(y), X = grid(x), o = []; if (rowsOf(Y) * colsOf(Y) !== rowsOf(X) * colsOf(X)) throw ERR("#N/A"); const fy = [].concat(...Y), fx = [].concat(...X); for (let i = 0; i < Math.min(fy.length, fx.length); i++) { if (isErr(fy[i])) throw fy[i]; if (isErr(fx[i])) throw fx[i]; if (typeof fy[i] === "number" && typeof fx[i] === "number") o.push([fx[i], fy[i]]); } return o; };
  const fit = (y, x) => { const P = pairsOf(y, x), n = P.length; if (n < 2) throw ERR("#DIV/0!"); const mx = sumOf(P.map((p) => p[0])) / n, my = sumOf(P.map((p) => p[1])) / n; let sxy = 0, sxx = 0, syy = 0; for (const [a, b] of P) { sxy += (a - mx) * (b - my); sxx += (a - mx) ** 2; syy += (b - my) ** 2; } if (!sxx) throw ERR("#DIV/0!"); return { m: sxy / sxx, b: my - (sxy / sxx) * mx, sxy, sxx, syy }; };
  const permut = (n, k) => { n = Math.floor(n); k = Math.floor(k); if (n < 0 || k < 0 || k > n) throw ERR("#NUM!"); let t = 1; for (let i = 0; i < k; i++) t *= n - i; return t; };
  Object.assign(F, {
    ADDRESS: ([r, c, abs, a1, sh]) => { const R = Math.floor(num(r)), K = Math.floor(num(c)), t = optNum(abs, 1); if (R < 1 || K < 1) throw ERR("#VALUE!"); const s = sh == null || sh === "" ? "" : (/^[A-Za-z_][A-Za-z0-9_.]*$/.test(str(sh)) ? str(sh) : "'" + str(sh).replace(/'/g, "''") + "'") + "!"; return s + (t === 1 || t === 3 ? "$" : "") + colName(K - 1) + (t === 1 || t === 2 ? "$" : "") + R; },
    HYPERLINK: ([u, t]) => (t === undefined ? str(u) : one(t)),
    COMBIN: ([n, k]) => { const a = Math.floor(num(n)), b = Math.floor(num(k)); let t = permut(a, b); for (let i = 2; i <= b; i++) t /= i; return Math.round(t); }, PERMUT: ([n, k]) => permut(num(n), num(k)),
    SLOPE: ([y, x]) => fit(y, x).m, INTERCEPT: ([y, x]) => fit(y, x).b, CORREL: ([y, x]) => { const f = fit(y, x); if (!f.syy) throw ERR("#DIV/0!"); return r15(f.sxy / Math.sqrt(f.sxx * f.syy)); }, FORECAST: ([k, y, x]) => { const f = fit(y, x); return f.b + f.m * num(k); },
    GEOMEAN: (a) => { const n = nums(a); if (!n.length || n.some((v) => v <= 0)) throw ERR("#NUM!"); return Math.exp(sumOf(n.map(Math.log)) / n.length); },
    "CEILING.MATH": ([x, s]) => { const k = Math.abs(optNum(s, 1)); return k ? Math.ceil(r15(num(x) / k)) * k : 0; }, "FLOOR.MATH": ([x, s]) => { const k = Math.abs(optNum(s, 1)); return k ? Math.floor(r15(num(x) / k)) * k : 0; },
    SLN: ([c, sv, l]) => { const n = num(l); if (!n) throw ERR("#DIV/0!"); return (num(c) - num(sv)) / n; },
    NUMBERVALUE: ([t, d, g]) => { const dec = d == null ? "." : str(d)[0], grp = g == null ? "," : str(g)[0]; let s = str(t).replace(/\s+/g, ""); if (!s) return 0; s = s.split(grp).join("").replace(dec, "."); const p = (/%*$/.exec(s) || [""])[0].length, n = Number(s.slice(0, s.length - p)); if (isNaN(n)) throw ERR("#VALUE!"); return n / Math.pow(100, p); },
    TRANSPOSE: ([a]) => { const G = grid(a); return (G[0] || [""]).map((_, j) => G.map((row) => row[j])); },
  });
  F["FORECAST.LINEAR"] = F.FORECAST;
  // which arguments are taken cell by cell when a range is given (SUMPRODUCT(LEN(A1:A9)), SUMPRODUCT((MONTH(A1:A9)=1)*B1:B9)): true = all
  const LIFT = {};
  "ABS INT SQRT POWER MOD ROUND ROUNDUP ROUNDDOWN NOT LEN TRIM UPPER LOWER LEFT RIGHT MID TEXT VALUE DATE YEAR MONTH DAY PROPER FIND SEARCH SUBSTITUTE REPLACE REPT EXACT CEILING FLOOR CEILING.MATH FLOOR.MATH WEEKDAY HOUR MINUTE EDATE EOMONTH DATEDIF TIME SECOND DAYS TRUNC SIGN EXP LN LOG LOG10 MROUND QUOTIENT FACT EVEN ODD RADIANS DEGREES SIN COS TAN ASIN ACOS ATAN ATAN2 CHAR CODE UNICHAR UNICODE CLEAN TEXTBEFORE TEXTAFTER FIXED DOLLAR T N ISEVEN ISODD WEEKNUM ISOWEEKNUM DATEVALUE TIMEVALUE"
    .split(" ").forEach((k) => { LIFT[k] = () => true; });
  for (const [k, at] of Object.entries({ COUNTIF: [1], SUMIF: [1], AVERAGEIF: [1], VLOOKUP: [0], HLOOKUP: [0], MATCH: [0], XLOOKUP: [0], LOOKUP: [0], LARGE: [1], SMALL: [1], RANK: [0], "RANK.EQ": [0] })) LIFT[k] = (i) => at.includes(i);
  LIFT.COUNTIFS = (i) => i % 2 === 1; LIFT.SUMIFS = LIFT.AVERAGEIFS = LIFT.MAXIFS = LIFT.MINIFS = (i) => i > 0 && i % 2 === 0;
  // which arguments read ONE cell as a range is read (its words and an empty cell left out: AVERAGE(A1,A3) with A3 empty = A1)
  const CELLS = {};
  "SUM PRODUCT AVERAGE MEDIAN MIN MAX COUNT COUNTA COUNTBLANK AND OR XOR STDEV STDEVP STDEV.S STDEV.P VAR VARP VAR.S VAR.P MODE MODE.SNGL AVERAGEA COUNTUNIQUE SUMSQ GCD LCM GEOMEAN ROWS COLUMNS IRR SUMPRODUCT"
    .split(" ").forEach((k) => { CELLS[k] = () => true; });
  for (const [k, at] of Object.entries({ SUMIF: [0, 2], AVERAGEIF: [0, 2], COUNTIF: [0], LARGE: [0], SMALL: [0], RANK: [1], "RANK.EQ": [1], PERCENTILE: [0], "PERCENTILE.INC": [0], QUARTILE: [0], "QUARTILE.INC": [0] })) CELLS[k] = (i) => at.includes(i);
  CELLS.NPV = (i) => i > 0;
  const FUNCS = Object.keys(F).filter((k) => F[k]).concat(Object.keys(LAZY)).sort();

  /* ================================ the workbook ================================ */
  /** 2.826.0: a 📌 constant's amount on a day (a date serial; none = today): the newest rate started by then, 0 after it ends
   *  or before it starts; undefined = no constant of that name (a name's _ = a space, any case) */
  function constAmount(list, name, day) {
    if (!Array.isArray(list)) return undefined;
    const want = String(name || "").replace(/_/g, " ").trim().toLowerCase(), k = list.find((x) => x && String(x.name || "").trim().toLowerCase() === want);
    if (!k) return undefined;
    let d = day; if (d == null) { const t = new Date(); d = serialOf(t.getFullYear(), t.getMonth() + 1, t.getDate()); }
    if (k.end && d > parseInput(k.end).value) return 0;
    let best = null;
    for (const r of k.rates || []) { const st = parseInput(r.start).value; if (typeof st === "number" && st <= d && (!best || st >= best.st)) best = { st, a: +r.amount || 0 }; }
    return best ? best.a : 0;
  }
  /** 2.827.0 (Tim: "rent paid to this date, rent days is calculated by weekly/7"): a constant's amount for ONE day on a date
   *  (weekly / 7, fortnightly / 14, monthly x 12 / 365, quarterly x 4 / 365, yearly / 365); 0 before it starts / after it ends */
  const PER_DAY = { day: 1, week: 7, fortnight: 14, month: 365 / 12, quarter: 365 / 4, year: 365 };
  const isoSerial = (iso) => { const v = parseInput(iso).value; return typeof v === "number" ? v : null; };
  function dayRate(k, d) {
    if (!k || (k.end && d > isoSerial(k.end))) return 0;
    let best = null;
    for (const r of k.rates || []) { const st = isoSerial(r.start); if (st != null && st <= d && (!best || st >= best.st)) best = { st, r }; }
    return best ? (+best.r.amount || 0) / (PER_DAY[best.r.every] || 7) : 0;
  }
  /** what an amount paid covers, day by day from the first start: {to: the last day fully paid (a serial; the day before the start
   *  when nothing is), days, credit: what is left over toward the next day} */
  function paidTo(k, paid) {
    const starts = (k && k.rates || []).map((r) => isoSerial(r.start)).filter((x) => x != null);
    if (!starts.length) return null;
    const first = Math.min(...starts);
    let d = first, left = +paid || 0;
    for (let n = 0; n < 40000; n++) { const r = dayRate(k, d); if (r <= 0 || left + 1e-9 < r) break; left -= r; d++; }
    return { to: d - 1, days: d - first, credit: Math.max(0, Math.round(left * 100) / 100), from: first };
  }
  function findConst(list, name) { if (!Array.isArray(list)) return null; const want = String(name || "").replace(/_/g, " ").trim().toLowerCase(); return list.find((x) => x && String(x.name || "").trim().toLowerCase() === want) || null; }
  /* 3.518.0: a running balance of thousands of rows (each cell needs the one above) ran out of stack and took the sheet's drawing down with it:
   * past DEEP cells inside one another the innermost is worked out first, on its own, and the rest go on from it */
  const DEEP = 100;
  function Book(sheets) { this.sheets = sheets || []; this.busy = new Set(); this.parsed = new Map(); this.depth = 0; this.recalc(); }
  Book.prototype.sheetIndex = function (name) {
    if (name == null) return -1;
    const n = String(name).toLowerCase(); return this.sheets.findIndex((s) => s.name.toLowerCase() === n);
  };
  Book.prototype.recalc = function () { this.memo = []; this.sizes = []; this.ranges = new Map(); this.held = 0; };
  Book.prototype.raw = function (si, c, r) { const s = this.sheets[si], cell = s && s.cells[addr(c, r)]; return cell ? cell.v : undefined; };
  /** the computed value of a cell (number / string / boolean / {err} / "" for empty) */
  Book.prototype.get = function (si, c, r) {
    const M = this.memo[si] || (this.memo[si] = new Map()), key = r * MAXC + c, got = M.get(key);
    if (got !== undefined) return got;
    if (this.depth) return this.work(si, c, r, M, key);
    const todo = [[si, c, r]];
    for (;;) {
      const [s1, c1, r1] = todo[todo.length - 1], M1 = this.memo[s1] || (this.memo[s1] = new Map()), k1 = r1 * MAXC + c1;
      try { const v = M1.has(k1) ? M1.get(k1) : this.work(s1, c1, r1, M1, k1); todo.pop(); if (!todo.length) return v; }
      catch (e) {
        if (!e || !e.deep) throw e;
        const [s2, c2, r2] = e.deep;
        if (todo.some((t) => t[0] === s2 && t[1] === c2 && t[2] === r2)) (this.memo[s2] || (this.memo[s2] = new Map())).set(r2 * MAXC + c2, ERR("#CYCLE!")); else todo.push(e.deep);
      }
    }
  };
  Book.prototype.work = function (si, c, r, M, key) {
    const sheet = this.sheets[si], cl = sheet && sheet.cells[addr(c, r)], raw = cl ? cl.v : undefined, asText = cl && (cl.f === "@" || cl.f === "text");
    let v;
    if (raw == null || raw === "") return "";                 // (not kept: a whole column is mostly empty)
    if (asText) v = String(raw);                       // 2.823.0: a Text cell keeps what was typed - numbers and "=" too
    else if (typeof raw === "string" && raw[0] === "=" && raw.length > 1) {
      const id = si + "|" + key;
      if (this.busy.has(id)) return ERR("#CYCLE!");
      if (this.depth >= DEEP) throw { deep: [si, c, r] };
      this.busy.add(id); this.depth++;
      const was = this.cur; this.cur = { si, c, r };            // 3.42.0: ROW() / COLUMN() with nothing in = this cell
      try { v = this.evalText(raw.slice(1), si); }
      finally { this.busy.delete(id); this.cur = was; this.depth--; }
      if (Array.isArray(v)) v = one(v);                    // a range as a value = its first cell
      if (v == null) v = "";
      if (typeof v === "number" && !isFinite(v)) v = ERR("#NUM!");
      // 2.824.0: a formula from an .xlsx with a function this engine does not have: the file's own last result
      if (isErr(v) && v.err === "#NAME?" && cl.c != null && cl.c !== "") v = parseInput(cl.c).value;
    } else v = parseInput(raw).value;
    M.set(key, v);
    return v;
  };
  Book.prototype.value = function (sheet, a) { const si = typeof sheet === "number" ? sheet : this.sheetIndex(sheet), p = parseAddr(a); return si < 0 || !p ? ERR("#REF!") : this.get(si, p.c, p.r); };
  Book.prototype.evalText = function (text, si) {
    let ast = this.parsed.get(text);
    if (!ast) { try { ast = parse(text); } catch (e) { ast = { k: "err", v: isErr(e) ? e.err : "#NAME?" }; } this.parsed.set(text, ast); if (this.parsed.size > 20000) this.parsed.clear(); }
    try { return this.ev(ast, si); } catch (e) { if (isErr(e)) return e; throw e; }
  };
  Book.prototype.used = function (si) {
    if (this.sizes[si]) return this.sizes[si];
    const s = this.sheets[si]; let mr = 0, mc = 0;
    for (const k of Object.keys((s && s.cells) || {})) { const p = parseAddr(k); if (p) { if (p.r > mr) mr = p.r; if (p.c > mc) mc = p.c; } }
    return (this.sizes[si] = { r: mr, c: mc });
  };
  function binOp(op, A, B) {
    if (isErr(A)) throw A; if (isErr(B)) throw B;
    switch (op) {
      case "+": { const a = num(A), b = num(B); return tidy(a + b, Math.max(Math.abs(a), Math.abs(b))); }
      case "-": { const a = num(A), b = num(B); return tidy(a - b, Math.max(Math.abs(a), Math.abs(b))); }
      case "*": return num(A) * num(B);
      case "/": { const d = num(B), a = num(A); if (d === 0) throw ERR("#DIV/0!"); return a / d; }
      case "^": { const v = Math.pow(num(A), num(B)); if (!isFinite(v)) throw ERR("#NUM!"); return v; }
      case "&": return str(A) + str(B);
      case "=": return eqv(A, B);
      case "<>": return !eqv(A, B);
      default: { const k = cmp(A === "" ? (typeof B === "number" ? 0 : "") : A, B === "" ? (typeof A === "number" ? 0 : "") : B); return op === "<" ? k < 0 : op === ">" ? k > 0 : op === "<=" ? k <= 0 : k >= 0; }
    }
  }
  Book.prototype.ev = function (n, si) {
    const ev = (x) => this.ev(x, si);
    switch (n.k) {
      case "num": case "str": case "bool": return n.v;
      case "arr": return n.v;                                 // 3.42.0: an array constant is used like a range's values
      case "blank": return "";
      case "err": throw ERR(n.v);
      case "name": { const a = constAmount(this.consts, n.v); if (a === undefined) throw ERR("#NAME?"); return a; }   // 2.826.0: =Rent - a 📌 constant's amount today
      case "ref": { const s = n.sheet != null ? this.sheetIndex(n.sheet) : si; if (s < 0) throw ERR("#REF!"); const v = this.get(s, n.c, n.r); return v; }
      case "range": {
        const s = n.sheet != null ? this.sheetIndex(n.sheet) : si; if (s < 0) throw ERR("#REF!");
        const u = this.used(s), r2 = Math.min(n.r2, u.r), c2 = Math.min(n.c2, u.c), out = [], id = s + "|" + n.c1 + "|" + n.r1 + "|" + n.c2 + "|" + n.r2, was = this.ranges.get(id);
        if (Array.isArray(was)) return was;                    // the same range in many formulas (SUMIFS(B:B,A:A,A2) down a column) is read once
        for (let r = n.r1; r <= Math.max(n.r1, r2); r++) { const row = []; for (let c = n.c1; c <= Math.max(n.c1, c2); c++) row.push(this.get(s, c, r)); out.push(row); }
        out.ref = { s, c1: n.c1, r1: n.r1, c2: n.c2, r2: n.r2 };
        if (was && this.held < 3e6) { this.ranges.set(id, out); this.held += out.length * out[0].length; } else if (!was && this.ranges.size < 50000) this.ranges.set(id, 1);
        return out;
      }
      case "neg": return bmap([ev(n.e)], (x) => -num(x) || 0);
      case "pct": return bmap([ev(n.e)], (x) => num(x) / 100);
      case "bin": return bmap([ev(n.a), ev(n.b)], (A, B) => binOp(n.op, A, B));
      case "fn": {
        if (LAZY[n.v]) return LAZY[n.v](n.args, ev, this);
        const f = F[n.v]; if (!f) throw ERR("#NAME?");
        const cells = CELLS[n.v], lift = LIFT[n.v], soft = n.v === "COUNT" || n.v === "COUNTA";
        const args = n.args.map((x, i) => {
          if (x.k === "blank") return undefined;
          const v = soft ? safe(ev, x) : ev(x);
          if (cells && x.k === "ref" && !Array.isArray(v) && cells(i)) { const o = [[v]]; o.ref = { s: x.sheet != null ? this.sheetIndex(x.sheet) : si, c1: x.c, r1: x.r, c2: x.c, r2: x.r }; return o; }
          return v;
        });
        if (!soft) for (const a of args) if (isErr(a)) throw a;
        const done = (v) => { if (typeof v === "number" && !isFinite(v)) throw ERR("#NUM!"); return v; };
        if (lift && args.some((a, i) => Array.isArray(a) && lift(i))) {
          const at = args.map((a, i) => i).filter((i) => lift(i)), fixed = args.slice();
          return bmap(at.map((i) => args[i]), (...vs) => { at.forEach((i, k) => { if (isErr(vs[k])) throw vs[k]; fixed[i] = vs[k]; }); return one(done(f(fixed, this))); });
        }
        return done(f(args, this));
      }
    }
    throw ERR("#VALUE!");
  };

  /* ================================ fill / copy: the references moved ================================ */
  function shiftFormula(text, dr, dc) {
    const s = String(text); if (s[0] !== "=") return s;
    let T; try { T = tokenize(s.slice(1)); } catch (e) { return s; }
    let out = "", last = 0; const body = s.slice(1);
    const one = (a) => {
      const m = /^(\$?)([A-Za-z]{1,3})(\$?)([0-9]{1,7})$/.exec(a); if (!m) return a;
      const c = m[1] ? colIndex(m[2]) : colIndex(m[2]) + dc, r = m[3] ? +m[4] - 1 : +m[4] - 1 + dr;
      if (c < 0 || r < 0 || c >= MAXC || r >= MAXR) return "#REF!";
      return m[1] + colName(c) + m[3] + (r + 1);
    };
    for (const t of T) {
      if (t.t !== "ref") continue;
      const v = t.v; let nv;
      if (/^\$?[A-Za-z]+:\$?[A-Za-z]+$/.test(v)) nv = v.split(":").map((x) => (x[0] === "$" ? x : colName(Math.max(0, colIndex(x) + dc)))).join(":");
      else if (/^\$?[0-9]+:\$?[0-9]+$/.test(v)) nv = v.split(":").map((x) => (x[0] === "$" ? x : String(Math.max(1, +x + dr)))).join(":");
      else nv = v.split(":").map(one).join(":");
      out += body.slice(last, t.at) + (/#REF!/.test(nv) ? "#REF!" : body.slice(t.at, t.refAt) + nv);   // a reference off the sheet = #REF! (its sheet name too)
      last = t.at + t.len;
    }
    return "=" + out + body.slice(last);
  }

  /** rows / columns inserted (n > 0) or deleted (n < 0) at `at` on sheet `target`: every reference to them moves; a
   *  reference INTO deleted rows / columns = #REF! (ranges shrink) - axis "r" | "c"; cur = the formula's own sheet */
  function adjustRefs(text, target, cur, axis, at, n) {
    const s = String(text); if (s[0] !== "=") return s;
    let T; try { T = tokenize(s.slice(1)); } catch (e) { return s; }
    const body = s.slice(1); let out = "", last = 0;
    const mine = (t) => (t.sheet == null ? cur : t.sheet).toLowerCase() === String(target).toLowerCase();
    const mv = (i) => (i >= at ? (n < 0 && i < at - n ? null : i + n) : i);
    for (const t of T) {
      if (t.t !== "ref" || !mine(t)) continue;
      const v = t.v, parts = v.split(":"), whole = parts.map((x) => (axis === "r" ? /^\$?[A-Za-z]+$/.test(x) : /^\$?[0-9]+$/.test(x)));
      let bad = false;
      const one = (x, k, isEnd) => {
        if (whole[k]) return x;
        const m = /^(\$?)([A-Za-z]{0,3})(\$?)([0-9]{0,7})$/.exec(x); if (!m) return x;
        if (axis === "r" && m[4]) { let i = +m[4] - 1, j = mv(i); if (j == null) { if (parts.length > 1) j = isEnd ? at - 1 : at; else { bad = true; return x; } } return m[1] + m[2] + m[3] + (j + 1); }
        if (axis === "c" && m[2]) { let i = colIndex(m[2]), j = mv(i); if (j == null) { if (parts.length > 1) j = isEnd ? at - 1 : at; else { bad = true; return x; } } return m[1] + colName(j) + m[3] + m[4]; }
        return x;
      };
      let nv = parts.map((x, k) => one(x, k, k === 1)).join(":");
      if (parts.length > 1 && !bad) { const a = nv.split(":"); const pa = parseAddr(a[0]), pb = parseAddr(a[1]); if (pa && pb && (pa.r > pb.r || pa.c > pb.c)) bad = true;
        if (!pa && !pb) { const w = a.map((x) => x.replace(/\$/g, "")), i = w.map((x) => (/^[0-9]+$/.test(x) ? +x : colIndex(x))); if (i[0] > i[1]) bad = true; } }   // 3:5 with those rows deleted
      out += body.slice(last, t.at) + (bad ? "#REF!" : body.slice(t.at, t.refAt) + nv); last = t.at + t.len;
    }
    return "=" + out + body.slice(last);
  }

  /* ================================ typed entries + formats ================================ */
  /** 3.41.1: the ways of writing a date Excel reads (day first, as in Australia), with a time after it or not:
      5/12/2026, 5-12-2026, 5.12.2026, 5/12/26, 5-Dec-26, 05-Dec-2026, 5 Dec 2026, 5-Dec (this year), Dec 5, 2026,
      December 5 2026, Dec-26 / Dec 2026 (the 1st), 5/12/2026 14:30 ... A two-digit year is 2000-2029 below 30, else the
      1900s (Excel's rule). -> {value: serial, fmt} or null (a day the month does not have - 31/2, 12/31 - is not a date) */
  const MON_N = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  const MONTHS_L = "january february march april may june july august september october november december".split(" ");
  function monOf(w) { const k = String(w).toLowerCase(); return MON_N[k] || (MONTHS_L.indexOf(k) + 1); }
  function yearOf(y) { const n = +y; return y.length <= 2 ? (n < 30 ? 2000 + n : 1900 + n) : n; }
  function dateText(t) {
    let rest = t, time = null, m;
    if ((m = /^(.*?)[ T]+([0-9]{1,2}):([0-5][0-9])(?::([0-5][0-9]))?\s*(am|pm)?$/i.exec(t)) && /[0-9]/.test(m[1]) && /[a-z\/.\-]/i.test(m[1])) {
      let h = +m[2]; const ap = (m[5] || "").toLowerCase();
      if (ap) { if (h < 1 || h > 12) return null; h = (h % 12) + (ap === "pm" ? 12 : 0); } else if (h > 23) return null;
      time = (h * 3600 + +m[3] * 60 + +(m[4] || 0)) / 86400; rest = m[1].trim();
    }
    let y, mo, d, fmt;
    if ((m = /^([0-9]{1,2})[\s\-\/]+([a-z]{3,9})\.?(?:[\s\-\/,]+([0-9]{2}|[0-9]{4}))?$/i.exec(rest)) && monOf(m[2])) {   // 5-Dec-26, 5 Dec 2026, 5-Dec
      d = +m[1]; mo = monOf(m[2]); y = m[3] ? yearOf(m[3]) : new Date().getFullYear();
      fmt = !m[3] ? "d-mmm" : m[3].length === 2 ? "d-mmm-yy" : "d mmm yyyy";
    } else if ((m = /^([a-z]{3,9})\.?\s+([0-9]{1,2})(?:st|nd|rd|th)?,?\s+([0-9]{4})$/i.exec(rest)) && monOf(m[1])) {    // Dec 5, 2026
      mo = monOf(m[1]); d = +m[2]; y = +m[3]; fmt = "d mmm yyyy";
    } else if ((m = /^([a-z]{3,9})[\s\-\/]+([0-9]{2}|[0-9]{4})$/i.exec(rest)) && monOf(m[1])) {                      // Dec-26, Dec 2026 = the 1st
      mo = monOf(m[1]); d = 1; y = yearOf(m[2]); fmt = "mmm-yy";
    } else if ((m = /^([0-9]{1,2})([\/\-.])([0-9]{1,2})\2([0-9]{2}|[0-9]{4})$/.exec(rest))) {                          // 5/12/2026, 5/12/26, 5-12-2026, 5.12.2026
      d = +m[1]; mo = +m[3]; y = yearOf(m[4]); fmt = m[4].length === 2 ? "d/mm/yy" : "d/mm/yyyy";
    } else return null;
    if (mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null;
    const v = serialOf(y, mo, d);
    return time == null ? { value: v, fmt } : { value: v + time, fmt: fmt + " h:mm" + (m && /:[0-9]{2}:[0-9]{2}/.test(t) ? ":ss" : "") };
  }
  function parseInput(text) {
    const s = String(text == null ? "" : text);
    if (s === "") return { value: "" };
    if (s[0] === "'") return { value: s.slice(1), fmt: "text" };
    const t = s.trim(), up = t.toUpperCase();
    if (up === "TRUE" || up === "FALSE") return { value: up === "TRUE" };
    if (ERRS.includes(up)) return { value: ERR(up) };
    let m;
    // 2.823.0: the format a typed entry suggests is a format code (sheetfmt.js) - as spreadsheet programs do
    if (/^\+[0-9.$]/.test(t) && !/^\+[0-9 ]{7,}$/.test(t)) { const p = parseInput(t.slice(1)); if (typeof p.value === "number") return p; }   // 3.518.0: +5 (not +61400123456 - a phone number)
    if ((m = /^\((\$?)\s?([0-9][0-9,]*\.?[0-9]*)\)$/.exec(t))) { const p = parseInput(m[1] + m[2]), k = m[1] + "#,##0" + (/\./.test(m[2]) ? ".00" : ""); if (typeof p.value === "number") return { value: -p.value, fmt: `${k}_);(${k})` }; }   // (1,200) = -1,200, an accountant's minus
    if ((m = /^(-?)([€£¥฿₹₩])\s?([0-9][0-9,]*\.?[0-9]*)$/.exec(t))) return { value: (m[1] ? -1 : 1) * Number(m[3].replace(/,/g, "")), fmt: m[2] + "#,##0" + (/\./.test(m[3]) ? ".00" : "") };
    if ((m = /^(-?)\$\s?([0-9][0-9,]*\.?[0-9]*)$/.exec(t))) return { value: (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, "")), fmt: /\./.test(m[2]) ? "$#,##0.00" : "$#,##0" };
    if ((m = /^(-?[0-9][0-9,]*\.?[0-9]*|-?\.[0-9]+)%$/.exec(t))) return { value: Number(m[1].replace(/,/g, "")) / 100, fmt: /\./.test(m[1]) ? "0.00%" : "0%" };
    if (/^-?([0-9]{1,3}(,[0-9]{3})+|[0-9]+)?(\.[0-9]+)?([eE][+-]?[0-9]+)?$/.test(t) && /[0-9]/.test(t)) return /[eE]/.test(t) ? { value: Number(t.replace(/,/g, "")), fmt: "0.00E+00" } : /,/.test(t) ? { value: Number(t.replace(/,/g, "")), fmt: /\./.test(t) ? "#,##0.00" : "#,##0" } : { value: Number(t) };
    if ((m = /^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:[ T]([0-9]{1,2}):([0-5][0-9])(?::([0-5][0-9](?:\.[0-9]+)?))?Z?)?$/.exec(t))) {   // 2026-11-17, 3.518.0: 2026-11-17 14:30(:05)
      if (+m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate() || +(m[4] || 0) > 23) return { value: s };
      const d0 = serialOf(+m[1], +m[2], +m[3]); return m[4] == null ? { value: d0, fmt: "yyyy-mm-dd" } : { value: d0 + (+m[4] * 3600 + +m[5] * 60 + +(m[6] || 0)) / 86400, fmt: "yyyy-mm-dd h:mm" + (m[6] ? ":ss" : "") };
    }
    { const d = dateText(t); if (d) return d; }                       // 3.41.1: 5/12/2026, 05-Dec-26, 5 Dec 2026, Dec 5, 2026, 5/12/26, Dec-26 ...
    if ((m = /^([0-9]{1,2}):([0-5][0-9])(?::([0-5][0-9]))?\s*(am|pm|a|p)?$/i.exec(t))) {   // 9:30 / 21:15:00 / 9:30 pm
      let h = +m[1]; const ap = (m[4] || "").toLowerCase();
      if (ap && (h < 1 || h > 12)) return { value: s };
      if (ap) h = (h % 12) + (ap[0] === "p" ? 12 : 0);
      if (h > 23 && !ap) return { value: (h * 3600 + +m[2] * 60 + +(m[3] || 0)) / 86400, fmt: m[3] ? "[h]:mm:ss" : "[h]:mm" };
      return { value: (h * 3600 + +m[2] * 60 + +(m[3] || 0)) / 86400, fmt: ap ? (m[3] ? "h:mm:ss AM/PM" : "h:mm AM/PM") : m[3] ? "h:mm:ss" : "h:mm" };
    }
    if ((m = /^(-?)(?:([0-9]+) )?([0-9]+)\/([0-9]+)$/.exec(t)) && +m[4] > 0 && (m[2] || +m[3] < +m[4])) {   // 1 1/2 (a fraction; "1/2" alone stays text)
      if (!m[2]) return { value: s };
      const v = +m[2] + +m[3] / +m[4]; return { value: m[1] ? -v : v, fmt: +m[4] > 9 ? "# ??/??" : "# ?/?" };
    }
    return { value: s };
  }
  /** 2.823.0: the number-format codes (sheetfmt.js) - loaded before this file in the page, required in Node */
  let sfm = null;
  function SF() { if (sfm) return sfm; if (typeof window !== "undefined" && window.SheetFmt) return (sfm = window.SheetFmt); if (typeof require === "function") { try { sfm = require("./sheetfmt.js"); } catch (e) { sfm = null; } } return sfm; }
  function format(v, fmt, dp) {
    if (SF()) return SF().render(v, SF().upgrade(fmt, dp)).text;
    if (isErr(v)) return v.err;
    if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
    if (v === "" || v == null) return "";
    if (typeof v !== "number") return String(v);
    const d = dp == null ? 2 : dp;
    switch (fmt) {
      case "number": return textFmt(v, "#,##0" + (d ? "." + "0".repeat(d) : ""));
      case "currency": return (v < 0 ? "-$" : "$") + textFmt(Math.abs(v), "#,##0" + (d ? "." + "0".repeat(d) : ""));
      case "percent": return textFmt(v, "0" + (d ? "." + "0".repeat(d) : "") + "%");
      case "date": return textFmt(v, "yyyy-mm-dd");
      case "text": return fmtGeneral(v);
      default: return fmtGeneral(v);
    }
  }

  const SheetCalc = { lifts: (name, i) => !!(LIFT[name] && LIFT[name](i)), constAmount, dayRate, paidTo, findConst, PER_DAY, colName, colIndex, addr, parseAddr, tokenize, parse, Book, shiftFormula, adjustRefs, parseInput, format, textFmt, crit, FUNCS, ERRS, isErr, serialOf, dateOf, MAXR, MAXC };
  if (typeof module !== "undefined" && module.exports) module.exports = SheetCalc;
  else root.SheetCalc = SheetCalc;
})(typeof window !== "undefined" ? window : globalThis);
