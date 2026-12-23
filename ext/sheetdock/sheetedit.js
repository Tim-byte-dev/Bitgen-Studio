/* ext/sheetdock/sheetedit.js — ▦ the grid's editing rules (3.518.0, the spreadsheet's audit), pure: window.SheetEdit in the page, require() in
 * Node (scripts/test-sheetaudit518.js). sheetdock.js uses them.
 *
 * Tim: "please do an audit of the spread sheet".
 *   parseTsv(text) / toTsv(rows)      cells from / for other programs ("…" round a cell with a line break, a tab or a quote in it)
 *   closeBrackets(text)               =SUM(A1:A3 -> =SUM(A1:A3) (only when that makes it a formula that reads)
 *   moveRefs(text, o)                 cells CUT and pasted: every formula that reads them follows (o = {cur, now, src, dst, rect, dr, dc})
 *   formatOf(text, fmtAt)             the format a typed formula takes from what it reads (=TODAY() a date, =A1+7 A1's, =SUM(C2:C9) C2's)
 *   entry(text, fmt)                  5 typed in a percent cell = 5%
 *   editText(raw, fmt)                what F2 / the ƒx bar shows: a date as a date (not 46000), 0.5 in a percent cell as 50%
 *   headerRow(rows, looks)            is the first row the headings (sort leaves it on top)
 *   quoteName(name)                   a sheet's name as a formula writes it
 */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const C = () => (node ? require("./sheetcalc.js") : root.SheetCalc);

  function parseTsv(text) {
    const s = String(text == null ? "" : text).replace(/\r\n?/g, "\n"), rows = []; let row = [], cur = "", i = 0;
    const cell = () => { row.push(cur); cur = ""; }, line = () => { cell(); rows.push(row); row = []; };
    for (; i < s.length; i++) {
      const ch = s[i];
      if (ch === '"' && cur === "") {                             // a quoted cell - only when its closing quote ends the cell (5" pipe stays as it is)
        let j = i + 1, v = "", ok = false;
        for (; j < s.length; j++) { if (s[j] === '"') { if (s[j + 1] === '"') { v += '"'; j++; continue; } ok = j + 1 >= s.length || s[j + 1] === "\t" || s[j + 1] === "\n"; break; } v += s[j]; }
        if (ok && /[\t\n"]/.test(v)) { cur = v; i = j; continue; }
      }
      if (ch === "\t") cell(); else if (ch === "\n") line(); else cur += ch;
    }
    if (cur !== "" || row.length || !rows.length) line();
    return rows;
  }
  const toTsv = (rows) => rows.map((r) => r.map((v) => { const t = String(v == null ? "" : v); return /[\t\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join("\t")).join("\n");

  function closeBrackets(text) {
    const t = String(text || ""); if (t[0] !== "=" || t.length < 2) return t;
    const reads = (x) => { try { C().parse(x.slice(1)); return true; } catch (e) { return false; } };
    let open = 0, q = null;
    for (const ch of t) { if (q) { if (ch === q) q = null; continue; } if (ch === '"' || ch === "'") q = ch; else if (ch === "(") open++; else if (ch === ")") open--; }
    if (q || open < 1 || reads(t)) return t;
    const full = t.replace(/[\s,;]+$/, "") + ")".repeat(open);
    return reads(full) ? full : t;
  }

  const quoteName = (n) => { const x = String(n); return /^[\p{L}_][\p{L}\p{N}_.]*$/u.test(x) && !/^[A-Za-z]{1,3}[0-9]+$/.test(x) && !/^(true|false|r|c|r[0-9]*c[0-9]*)$/i.test(x) ? x : "'" + x.replace(/'/g, "''") + "'"; };

  /** o.cur = the sheet the formula was on, o.now = the sheet it is on now (the same, unless it was itself cut); the block o.rect of o.src went to
   *  o.dst, o.dr rows down and o.dc columns right */
  function moveRefs(text, o) {
    const s = String(text); if (s[0] !== "=") return s;
    const S = C(); let T; try { T = S.tokenize(s.slice(1)); } catch (e) { return s; }
    const body = s.slice(1), low = (x) => String(x).toLowerCase(), R = o.rect; let out = "", last = 0;
    for (const t of T) {
      if (t.t !== "ref") continue;
      const sheet = t.sheet == null ? o.cur : t.sheet, parts = t.v.split(":"), P = parts.map(S.parseAddr);
      let v = t.v, to = sheet;
      if (low(sheet) === low(o.src) && P.every(Boolean) && P.every((p) => p.r >= R.r1 && p.r <= R.r2 && p.c >= R.c1 && p.c <= R.c2)) {
        to = o.dst; v = P.map((p) => (p.ac ? "$" : "") + S.colName(p.c + o.dc) + (p.ar ? "$" : "") + (p.r + o.dr + 1)).join(":");
      } else if (low(o.now) === low(o.cur)) continue;
      const bare = low(to) === low(o.now) && (t.sheet == null || low(to) !== low(sheet));
      out += body.slice(last, t.at) + (bare ? "" : quoteName(to) + "!") + v; last = t.at + t.len;
    }
    return "=" + out + body.slice(last);
  }

  const bare = (f) => String(f || "").replace(/"[^"]*"|\\.|\[\$[^\]]*\]/g, "").split(";")[0];
  const isDate = (f) => { const b = bare(f).replace(/\[(?:h+|m+|s+)\]/gi, "h").replace(/\[[^\]]*\]/g, ""); return !/general/i.test(b) && /[dy]|mmm/i.test(b) ? "date" : /[hs]/i.test(b) && !/general/i.test(b) ? "time" : ""; };
  const isMoney = (f) => /[$€£¥฿₹₩]/.test(String(f || ""));
  const isPct = (f) => /%/.test(bare(f));
  const DATE_FNS = { TODAY: "d/mm/yyyy", DATE: "d/mm/yyyy", EDATE: "d/mm/yyyy", EOMONTH: "d/mm/yyyy", WORKDAY: "d/mm/yyyy", DATEVALUE: "d/mm/yyyy", PAIDTO: "d/mm/yyyy", NOW: "d/mm/yyyy h:mm", TIME: "h:mm AM/PM", TIMEVALUE: "h:mm AM/PM" };
  const SAME = { SUM: 0, AVERAGE: 0, MIN: 0, MAX: 0, MEDIAN: 0, LARGE: 0, SMALL: 0, SUMIF: 2, AVERAGEIF: 2, SUMIFS: 0, AVERAGEIFS: 0, MAXIFS: 0, MINIFS: 0, SUBTOTAL: 1, ROUND: 0, ROUNDUP: 0, ROUNDDOWN: 0, ABS: 0, INDEX: 0, XLOOKUP: 2, IFERROR: 0, IFNA: 0, IF: 1 };
  function formatOf(text, fmtAt) {
    const t = String(text || ""); if (t[0] !== "=") return null;
    let ast; try { ast = C().parse(t.slice(1)); } catch (e) { return null; }
    const f = (n) => {
      if (!n) return null;
      if (n.k === "ref") return fmtAt(n.sheet, n.c, n.r) || null;
      if (n.k === "range") return fmtAt(n.sheet, n.c1, n.r1) || fmtAt(n.sheet, n.c1, Math.min(n.r1 + 1, n.r2)) || null;
      if (n.k === "neg") return f(n.e);
      if (n.k === "fn") { if (DATE_FNS[n.v]) return DATE_FNS[n.v]; if (SAME[n.v] == null) return null; let i = SAME[n.v]; if (n.args[i] == null && i === 2) i = 0; return f(n.args[i]) || (n.v === "IF" ? f(n.args[2]) : null); }
      if (n.k === "bin") {
        const a = f(n.a), b = f(n.b), da = isDate(a), db = isDate(b);
        if (n.op === "-" && da === "date" && db === "date") return null;                 // the days between
        if (n.op === "+" || n.op === "-") return da === "date" ? a : n.op === "+" && db === "date" ? b : a || b;
        if (n.op === "*") return da || db ? null : isMoney(a) ? a : isMoney(b) ? b : null;
        if (n.op === "/") return isMoney(a) && !isMoney(b) && !da && !db ? a : null;
      }
      return null;
    };
    const got = f(ast); return got && !/^(general|@|text)$/i.test(got) ? got : null;
  }
  const entry = (text, fmt) => { const t = String(text); return isPct(fmt) && /^[-+]?(?:[0-9][0-9,]*\.?[0-9]*|\.[0-9]+)$/.test(t.trim()) ? t.trim() + "%" : t; };
  function editText(raw, fmt) {
    if (raw == null) return ""; const t = String(raw);
    if (!fmt || !/^-?[0-9]+(?:\.[0-9]+)?(?:e-?[0-9]+)?$/i.test(t)) return t;
    const n = Number(t), kind = isDate(fmt);
    if (isPct(fmt)) return +(n * 100).toPrecision(15) + "%";
    if (!kind || n < 0) return t;
    const S = C(), p2 = (x) => String(x).padStart(2, "0"), sec = Math.round((n - Math.floor(n)) * 86400), day = Math.floor(n) + (sec >= 86400 ? 1 : 0), h = Math.floor(sec / 3600) % 24;
    if (kind === "time" && n >= 1) return t;                       // [h]:mm - 30 hours
    const time = `${h}:${p2(Math.floor(sec / 60) % 60)}` + (sec % 60 ? ":" + p2(sec % 60) : "");
    if (kind === "time") return time;
    const d = S.dateOf(day), txt = `${d.getUTCDate()}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` + (sec % 86400 ? " " + time : "");
    const back = S.parseInput(txt).value; return typeof back === "number" && Math.abs(back - n) < 1e-6 ? txt : t;
  }
  /** rows = the values (2D, the first row the one asked about), looks = the first two rows' styles [[{b, bg}…], […]] */
  function headerRow(rows, looks) {
    if (!rows || rows.length < 2) return false;
    const a = rows[0], rest = rows.slice(1, 40), full = (v) => v !== "" && v != null, word = (v) => typeof v === "string" && v !== "";
    if (a.filter(full).length < Math.max(1, Math.ceil(a.length / 2))) return false;
    if (a.some((v, c) => { if (!word(v)) return false; const col = rest.map((r) => r[c]).filter(full); return col.length > 0 && col.filter((x) => typeof x === "number").length > col.length / 2; })) return true;
    const [l0, l1] = looks || []; if (!l0 || !l1) return false;
    let n = 0, m = 0; a.forEach((v, c) => { if (!full(v)) return; m++; const x = l0[c] || {}, y = l1[c] || {}; if ((x.b && !y.b) || (x.bg && x.bg !== y.bg)) n++; });
    return m > 0 && n >= m / 2;
  }

  const api = { parseTsv, toTsv, closeBrackets, moveRefs, formatOf, entry, editText, headerRow, quoteName, isDate, isPct, isMoney };
  if (node) module.exports = api; else root.SheetEdit = api;
})(typeof window !== "undefined" ? window : globalThis);
