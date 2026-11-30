/* ext/sheetdock/sheetfill.js — ▦ the FILL HANDLE's series (3.42.0), as Excel's AutoFill makes them. Pure (Node:
 * scripts/test-sheet34200.js) - window.SheetFill in the page, require() in Node; sheetdock.js fill() asks it per line.
 *
 * Tim: "make it work more like excel" (the spreadsheet's behaviour part; he picked the smarter fill handle).
 *   SheetFill.plan(cells, opt) -> null (copy the cells as before - formulas move their references) or
 *                                 at(k) -> {v, f?} the raw value for offset k from the first source cell (k < 0 = up / left)
 *   cells = the source cells along the fill, [{v, f}] (v = what was typed, f = its number format code)
 *   opt   = {ctrl: Ctrl held when the drag ended, parse: SheetCalc.parseInput}
 * Rules (Excel's):
 *   numbers           one: copied (Ctrl: +1); two or more: their straight-line trend (1, 2 -> 3, 4; 1, 2, 4 -> the
 *                     best-fit line, as Excel's AutoFill does)
 *   a date            one: the next day (Ctrl: copied); two or more: the same step - a whole number of months or
 *                     years when that is what they are (31 Jan, 28 Feb -> 31 Mar), else days
 *   a time            one: an hour later (Ctrl: copied); two or more: the same step
 *   text + a number   "Item 1" -> Item 2, Item 3 (the LAST number in the text; leading zeros kept: 007 -> 008); two or
 *                     more with the same text: their step (Item 1, Item 3 -> Item 5); Ctrl: copied
 *   month / day names Jan -> Feb ... Dec -> Jan, Monday -> Tuesday, as written (JAN / Jan / january); two or more: their step
 *   anything else     copied (formulas move)
 */
(function (root) {
  "use strict";
  const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const isFormula = (v) => typeof v === "string" && v[0] === "=";
  const strip = (f) => String(f || "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
  const dateFmt = (f) => /[dy]/i.test(strip(f)) || /m{3,}/i.test(strip(f));
  const timeFmt = (f) => /[hs]/i.test(strip(f)) && !dateFmt(f);
  const r15 = (x) => +(+x).toPrecision(15);

  /** a cell's kind: {k: "num" | "date" | "time" | "tnum" | "name" | "text", ...} */
  function kindOf(cell, parse) {
    const v = cell && cell.v;
    if (v == null || v === "" || isFormula(v)) return null;
    const p = parse ? parse(String(v)) : { value: isNaN(Number(v)) ? v : Number(v) };
    if (typeof p.value === "number") {
      const f = cell.f || p.fmt || "";
      if (dateFmt(f)) return { k: "date", n: p.value, f };
      if (timeFmt(f)) return { k: "time", n: p.value, f };
      return { k: "num", n: p.value, f: cell.f };
    }
    if (typeof p.value !== "string") return null;
    const s = p.value, low = s.toLowerCase();
    for (const [list, kind] of [[MONTHS, "mon"], [DAYS, "day"]]) {
      let i = list.indexOf(low), short = false;
      if (i < 0 && low.length >= 3) { i = list.findIndex((w) => w.slice(0, 3) === low || (kind === "mon" && low === "sept" && w === "september")); short = i >= 0; }
      if (i >= 0) return { k: "name", list: kind, i, short, len: low.length, case: s === s.toUpperCase() ? "up" : s[0] === s[0].toUpperCase() ? "cap" : "low" };
    }
    const m = /^(.*?)(\d+)(\D*)$/.exec(s);
    if (m) return { k: "tnum", pre: m[1], n: +m[2], width: m[2].length, post: m[3] };
    return { k: "text" };
  }
  function nameOut(K, i) {
    const list = K.list === "mon" ? MONTHS : DAYS, L = list.length, w = list[((i % L) + L) % L];
    let t = K.short ? (K.list === "mon" && K.len === 4 && w === "september" ? "sept" : w.slice(0, 3)) : w;
    return K.case === "up" ? t.toUpperCase() : K.case === "cap" ? t[0].toUpperCase() + t.slice(1) : t;
  }
  /** the straight line through the points (k = 0, 1, 2 ...): exact for an even step, least squares otherwise */
  function line(ns) {
    const n = ns.length, mx = (n - 1) / 2, my = ns.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0; ns.forEach((y, k) => { sxy += (k - mx) * (y - my); sxx += (k - mx) * (k - mx); });
    const d = sxx ? sxy / sxx : 0;
    return { a: my - d * mx, d };
  }
  // dates: a step of whole months / years (the same day, or every one the month's last day)
  function ymd(serial) { const t = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; }
  function serial(y, m, d) { return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000); }
  const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  function monthStep(ns) {
    if (ns.length < 2 || ns.some((x) => x !== Math.floor(x))) return null;
    const D = ns.map(ymd), idx = D.map((x) => x.y * 12 + x.m - 1), step = idx[1] - idx[0];
    if (!step) return null;
    const allLast = D.every((x) => x.d === lastDay(x.y, x.m)), sameDay = D.every((x) => x.d === D[0].d);
    if (!(allLast || sameDay) || !idx.every((v, k) => v === idx[0] + step * k)) return null;
    return (k) => { const t = idx[0] + step * k, y = Math.floor(t / 12), m = t - y * 12 + 1; return serial(y, m, allLast ? lastDay(y, m) : Math.min(D[0].d, lastDay(y, m))); };
  }

  function plan(cells, opt) {
    opt = opt || {};
    const K = (cells || []).map((c) => kindOf(c, opt.parse)), n = K.length, ctrl = !!opt.ctrl;
    if (!n || K.some((x) => !x) || K.some((x) => x.k !== K[0].k)) return null;
    const k0 = K[0];
    if (k0.k === "text") return null;
    if (ctrl && !(k0.k === "num" && n === 1)) return null;     // Ctrl swaps: a single number makes a series, the rest copy
    if (k0.k === "num") {
      if (n === 1) return ctrl ? (k) => ({ v: String(r15(k0.n + k)) }) : null;
      const L = line(K.map((x) => x.n));
      return (k) => ({ v: String(r15(L.a + L.d * k)) });
    }
    if (k0.k === "date" || k0.k === "time") {
      const f = k0.f, out = (x) => ({ v: String(r15(x)), f });
      if (n === 1) { if (ctrl) return null; const st = k0.k === "date" ? 1 : 1 / 24; return (k) => out(k0.n + st * k); }
      const ns = K.map((x) => x.n), ms = k0.k === "date" ? monthStep(ns) : null;
      if (ms) return (k) => out(ms(k));
      const L = line(ns);
      return (k) => out(L.a + L.d * k);
    }
    if (k0.k === "tnum") {
      if (ctrl || K.some((x) => x.pre !== k0.pre || x.post !== k0.post)) return null;
      const L = n === 1 ? { a: k0.n, d: 1 } : line(K.map((x) => x.n));
      if (n > 1 && Math.abs(L.d - Math.round(L.d)) > 1e-9) return null;
      return (k) => { const v = Math.round(L.a + L.d * k), a = String(Math.abs(v)).padStart(k0.width, "0"); return { v: k0.pre + (v < 0 ? "-" : "") + a + k0.post }; };
    }
    if (k0.k === "name") {
      if (K.some((x) => x.list !== k0.list)) return null;
      const L = n === 1 ? { a: k0.i, d: 1 } : (() => { const raw = K.map((x) => x.i), size = k0.list === "mon" ? 12 : 7; for (let j = 1; j < raw.length; j++) while (raw[j] <= raw[j - 1]) raw[j] += size; return line(raw); })();
      if (Math.abs(L.d - Math.round(L.d)) > 1e-9) return null;
      return (k) => ({ v: nameOut(k0, Math.round(L.a + L.d * k)) });
    }
    return null;
  }

  const api = { plan, kindOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SheetFill = api;
})(typeof window !== "undefined" ? window : this);
