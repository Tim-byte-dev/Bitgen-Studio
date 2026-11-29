#!/usr/bin/env node
// bitGen Studio 3.40.0 - ▦ the spreadsheet's new Excel functions (ext/sheetdock/sheetcalc.js): date / time, maths,
// statistics, text, lookup, logic, finance. Expected values are the worked examples in Microsoft's Excel function
// reference (rounded as it shows them) or the arithmetic itself.
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
const C = require(path.join(ROOT, "ext", "sheetdock", "sheetcalc.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };
const cells = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { v: String(v) }]));
// A: data for the statistics / lookups; the formulas are evaluated one at a time in Z1
const data = { A1: 1345, A2: 1301, A3: 1368, A4: 1322, A5: 1310, A6: 1370, A7: 1318, A8: 1350, A9: 1303, A10: 1299,
  B1: -70000, B2: 12000, B3: 15000, B4: 18000, B5: 21000, B6: 26000, C1: "2008-11-26", C2: "2008-12-04", C3: "2009-01-21",
  D1: "Axles", E1: "Bearings", F1: "Bolts", D2: 4, E2: 4, F2: 9, D3: 5, E3: 7, F3: 10, G1: 4.14, G2: 4.19, G3: 5.17, H1: "red", H2: "orange", H3: "yellow", I1: 1, I2: 2, I3: 3, I4: 4 };
const ev = (f) => { const B = new C.Book([{ name: "Sheet1", cells: cells(Object.assign({}, data, { Z1: f })) }]); return B.value("Sheet1", "Z1"); };
const near = (a, b, d) => typeof a === "number" && Math.abs(a - b) <= (d == null ? 0.005 : d);
const errOf = (v) => (C.isErr(v) ? v.err : null);
const S = (y, m, d) => C.serialOf(y, m, d);

const cases = [
  // ---- date / time
  ["DATE + 7 days / days between (dates are serials)", "=DATE(2026,11,30)+7", S(2026, 12, 7)], ["", "=DATE(2026,12,25)-DATE(2026,11,30)", 25],
  ["DAYS", "=DAYS(DATE(2021,3,15),DATE(2021,2,1))", 42], ["TIME", "=TIME(12,0,0)", 0.5, 1e-12], ["SECOND", "=SECOND(TIME(12,30,45))", 45],
  ["DAYS360", "=DAYS360(DATE(2011,1,30),DATE(2011,2,1))", 1],
  ["WEEKNUM (Sunday start)", "=WEEKNUM(DATE(2012,3,9))", 10], ["WEEKNUM (Monday start)", "=WEEKNUM(DATE(2012,3,9),2)", 11], ["ISOWEEKNUM", "=ISOWEEKNUM(DATE(2012,3,9))", 10],
  ["ISOWEEKNUM across the year end (1 Jan 2021 = week 53)", "=ISOWEEKNUM(DATE(2021,1,1))", 53],
  ["WORKDAY with holidays", "=WORKDAY(DATE(2008,10,1),151,C1:C3)", S(2009, 5, 5)], ["WORKDAY backwards", "=WORKDAY(DATE(2026,11,30),-1)", S(2026, 11, 27)],
  ["NETWORKDAYS with a holiday", "=NETWORKDAYS(DATE(2012,10,1),DATE(2013,3,1),DATE(2012,11,22))", 109],
  ["YEARFRAC 30/360", "=YEARFRAC(DATE(2012,1,1),DATE(2012,7,30))", 0.58055556, 1e-7], ["YEARFRAC actual/actual", "=YEARFRAC(DATE(2012,1,1),DATE(2012,7,30),1)", 0.57650273, 1e-7],
  ["YEARFRAC actual/365", "=YEARFRAC(DATE(2012,1,1),DATE(2012,7,30),3)", 0.57808219, 1e-7],
  ["DATEVALUE", "=DATEVALUE(\"2026-11-30\")", S(2026, 11, 30)], ["DATEVALUE d/m/yyyy", "=DATEVALUE(\"30/11/2026\")", S(2026, 11, 30)], ["TIMEVALUE", "=TIMEVALUE(\"9:30 pm\")", 21.5 / 24, 1e-9],
  // ---- maths
  ["TRUNC", "=TRUNC(-8.9)", -8], ["TRUNC 1 place", "=TRUNC(3.14159,2)", 3.14, 1e-12], ["SIGN", "=SIGN(-0.5)", -1], ["PI", "=PI()", Math.PI, 1e-12],
  ["EXP / LN", "=LN(EXP(3))", 3, 1e-12], ["LOG base 2", "=LOG(8,2)", 3, 1e-12], ["LOG10", "=LOG10(1000)", 3, 1e-12],
  ["MROUND", "=MROUND(10,3)", 9], ["MROUND negative", "=MROUND(-10,-3)", -9], ["QUOTIENT", "=QUOTIENT(-10,3)", -3],
  ["GCD", "=GCD(24,36)", 12], ["LCM", "=LCM(24,36)", 72], ["FACT", "=FACT(5)", 120], ["EVEN", "=EVEN(1.5)", 2], ["EVEN negative", "=EVEN(-1)", -2],
  ["ODD", "=ODD(2)", 3], ["ODD negative", "=ODD(-1)", -1], ["SUMSQ", "=SUMSQ(3,4)", 25], ["DEGREES(PI())", "=DEGREES(PI())", 180, 1e-9], ["SIN(RADIANS(30))", "=SIN(RADIANS(30))", 0.5, 1e-12],
  ["ATAN2", "=ATAN2(1,1)", Math.PI / 4, 1e-12],
  // ---- statistics
  ["STDEV.S", "=STDEV.S(A1:A10)", 27.46392, 1e-5], ["STDEV (old name)", "=STDEV(A1:A10)", 27.46392, 1e-5], ["STDEV.P", "=STDEV.P(A1:A10)", 26.05456, 1e-5],
  ["VAR.S", "=VAR.S(A1:A10)", 754.2667, 1e-4], ["VAR.P", "=VAR.P(A1:A10)", 678.84, 1e-4], ["MODE", "=MODE(5.6,4,4,3,2,4)", 4],
  ["PERCENTILE", "=PERCENTILE(I1:I4,0.3)", 1.9, 1e-9], ["QUARTILE", "=QUARTILE(D2:F3,1)", 4.25, 1e-9],
  ["AVERAGEA counts TRUE as 1 and text as 0", "=AVERAGEA(10,TRUE)", 5.5, 1e-12], ["COUNTUNIQUE", "=COUNTUNIQUE(D2:F3)", 5],
  // ---- text
  ["CHAR / CODE", "=CHAR(65)&CODE(\"a\")", "A97"], ["UNICHAR", "=UNICHAR(9731)", "☃"], ["CLEAN", "=CLEAN(CHAR(9)&\"Monthly\"&CHAR(10))", "Monthly"],
  ["TEXTBEFORE", "=TEXTBEFORE(\"Red riding hood's, red hood\",\"hood\")", "Red riding "], ["TEXTAFTER", "=TEXTAFTER(\"Red riding hood's, red hood\",\"hood\")", "'s, red hood"],
  ["TEXTAFTER the last one", "=TEXTAFTER(\"a-b-c\",\"-\",-1)", "c"], ["TEXTBEFORE the 2nd", "=TEXTBEFORE(\"a-b-c\",\"-\",2)", "a-b"],
  ["FIXED", "=FIXED(1234.567,1)", "1,234.6"], ["FIXED no commas", "=FIXED(1234.567,-1,TRUE)", "1230"], ["DOLLAR", "=DOLLAR(-1234.567)", "-$1,234.57"],
  ["T / N", "=T(\"x\")&N(TRUE)", "x1"],
  // ---- lookup
  ["HLOOKUP exact", "=HLOOKUP(\"Bearings\",D1:F3,3,FALSE)", 7], ["HLOOKUP approximate", "=HLOOKUP(\"B\",D1:F3,3,TRUE)", 5],
  ["LOOKUP vector", "=LOOKUP(4.19,G1:G3,H1:H3)", "orange"], ["LOOKUP between", "=LOOKUP(5,G1:G3,H1:H3)", "orange"],
  // ---- logic
  ["XOR", "=XOR(TRUE,FALSE,TRUE)", false], ["ISEVEN / ISODD", "=AND(ISEVEN(-2),ISODD(3.9))", true], ["ISLOGICAL", "=ISLOGICAL(1<2)", true],
  ["ISNONTEXT", "=ISNONTEXT(5)", true], ["ISERR: not #N/A", "=ISERR(1/0)", true], ["ISERR of #N/A", "=ISERR(NA())", false], ["TRUE()", "=TRUE()", true],
  // ---- finance (Excel's examples)
  ["PMT", "=PMT(0.08/12,10,10000)", -1037.03], ["PMT, a mortgage", "=PMT(0.05/12,360,200000)", -1073.64],
  ["IPMT", "=IPMT(0.1/12,1,36,8000)", -66.67], ["IPMT yearly", "=IPMT(0.1,3,3,8000)", -292.45], ["PPMT", "=PPMT(0.1/12,1,24,2000)", -75.62],
  ["FV, paid at the start", "=FV(0.06/12,10,-200,-500,1)", 2581.40], ["PV", "=PV(0.08/12,12*20,500)", -59777.15],
  ["NPER", "=NPER(0.12/12,-100,-1000,10000,1)", 59.67], ["RATE", "=RATE(48,-200,8000)", 0.0077, 0.00005],
  ["NPV", "=NPV(0.1,-10000,3000,4200,6800)", 1188.44], ["IRR", "=IRR(B1:B6)", 0.0866, 0.00005],
];
for (const [name, f, want, tol] of cases) {
  const got = ev(f);
  const ok = typeof want === "number" ? near(got, want, tol) : got === want;
  check((name || "  ") + "  " + f + " = " + JSON.stringify(want), ok, got);
}
// errors where Excel gives them
const errs = [["=LN(0)", "#NUM!"], ["=QUOTIENT(1,0)", "#DIV/0!"], ["=NA()", "#N/A"], ["=TEXTBEFORE(\"abc\",\"z\")", "#N/A"], ["=CHAR(0)", "#VALUE!"],
  ["=DATEVALUE(\"hello\")", "#VALUE!"], ["=IRR(I1:I4)", "#NUM!"], ["=STDEV.S(5)", "#DIV/0!"], ["=WEEKNUM(1,99)", "#NUM!"]];
check("Excel's errors: " + errs.map((e) => e[0] + " " + e[1]).join(", "), errs.every(([f, e]) => errOf(ev(f)) === e), errs.map(([f]) => [f, ev(f)]));
check("TEXTBEFORE's if-not-found (6th argument) instead of #N/A", ev("=TEXTBEFORE(\"abc\",\"z\",1,0,0,\"none\")") === "none");
check("RAND in [0, 1); RANDBETWEEN inside its bounds", (() => { for (let i = 0; i < 50; i++) { const r = ev("=RAND()"), k = ev("=RANDBETWEEN(3,5)"); if (!(r >= 0 && r < 1) || ![3, 4, 5].includes(k)) return false; } return true; })());
const names = ["TIME", "SECOND", "DAYS", "DAYS360", "WEEKNUM", "ISOWEEKNUM", "WORKDAY", "NETWORKDAYS", "YEARFRAC", "DATEVALUE", "TIMEVALUE", "TRUNC", "SIGN", "PI", "EXP", "LN",
  "LOG", "LOG10", "RAND", "RANDBETWEEN", "MROUND", "QUOTIENT", "GCD", "LCM", "FACT", "EVEN", "ODD", "SUMSQ", "STDEV", "STDEV.S", "STDEV.P", "VAR", "VAR.S", "VAR.P",
  "MODE", "PERCENTILE", "QUARTILE", "AVERAGEA", "CHAR", "CODE", "CLEAN", "TEXTBEFORE", "TEXTAFTER", "FIXED", "DOLLAR", "HLOOKUP", "LOOKUP", "XOR", "ISEVEN",
  "ISODD", "ISLOGICAL", "ISNONTEXT", "ISERR", "NA", "PMT", "IPMT", "PPMT", "FV", "PV", "NPER", "RATE", "NPV", "IRR"];
check("all of them in FUNCS (the ƒ▾ menu and the ✨ AI's list) - " + C.FUNCS.length + " functions now", names.every((n) => C.FUNCS.includes(n)) && C.FUNCS.length >= 160, names.filter((n) => !C.FUNCS.includes(n)));
console.log(`\nRESULT: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
