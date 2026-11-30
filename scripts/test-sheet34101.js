// bitGen Studio 3.41.1 - ▦ dates written as text work as dates (ext/sheetdock/sheetcalc.js): Tim's formula
//   ="Rent to " &TEXT(RIGHT(B204,9)+((D215/77)*-1),"dd-MMM-YY")
// gave #VALUE! - RIGHT(...) is the text "05-Dec-26" and text + a number threw. Excel reads date text in sums, in TEXT()
// and when it is typed into a cell (day first in Australia); a day the month does not have stays text.
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
const C = require(path.join(ROOT, "ext", "sheetdock", "sheetcalc.js"));
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); }
};
const book = (cells) => { const o = {}; for (const k of Object.keys(cells)) o[k] = { v: cells[k] }; return new C.Book([{ name: "Sheet1", cells: o }]); };
const D = (y, m, d) => C.serialOf(y, m, d);

{
  const B = book({ B204: "Rent to 05-Dec-26", D215: "-154", B205: '="Rent to " &TEXT(RIGHT(B204,9)+((D215/77)*-1),"dd-MMM-YY")',
    B206: '="Rent to " &TEXT(RIGHT(B205,9)+7,"dd-MMM-YY")' });
  check("Tim's formula: \"Rent to 05-Dec-26\" + 154/77 days -> Rent to 07-Dec-26", B.value("Sheet1", "B205") === "Rent to 07-Dec-26", B.value("Sheet1", "B205"));
  check("...and the next row built on it -> Rent to 14-Dec-26", B.value("Sheet1", "B206") === "Rent to 14-Dec-26", B.value("Sheet1", "B206"));
  const B2 = book({ B204: 46361, D215: "-154", B205: '="Rent to " &TEXT(RIGHT(B204,9)+((D215/77)*-1),"dd-MMM-YY")' });
  check("the same with a real date in B204 (RIGHT of its number)", B2.value("Sheet1", "B205") === "Rent to 07-Dec-26", B2.value("Sheet1", "B205"));
}
{
  const want = D(2026, 12, 5), cases = {
    "05-Dec-26": want, "5-Dec-26": want, "05-Dec-2026": want, "5 Dec 2026": want, "5 December 2026": want, "Dec 5, 2026": want,
    "December 5 2026": want, "5/12/2026": want, "5/12/26": want, "5-12-2026": want, "5.12.2026": want, "Dec-26": D(2026, 12, 1),
    "Dec 2026": D(2026, 12, 1), "1-Jan-29": D(2029, 1, 1), "1-Jan-30": D(1930, 1, 1),
  };
  const bad = Object.keys(cases).filter((t) => C.parseInput(t).value !== cases[t]).map((t) => [t, C.parseInput(t)]);
  check("date text read as Excel reads it (day first; yy < 30 = 20yy): " + Object.keys(cases).length + " ways", !bad.length, bad);
  const p = C.parseInput("5-Dec"), y = new Date().getFullYear();
  check("5-Dec = this year's 5 December", p.value === D(y, 12, 5) && p.fmt === "d-mmm", p);
  const t = C.parseInput("5/12/2026 14:30"), t2 = C.parseInput("5-Dec-26 9:15 pm");
  check("with a time: 5/12/2026 14:30, 5-Dec-26 9:15 pm", Math.abs(t.value - (want + 14.5 / 24)) < 1e-9 && Math.abs(t2.value - (want + 21.25 / 24)) < 1e-9 && /h:mm/.test(t.fmt), [t, t2]);
  const text = ["31-Feb-26", "12/31/2026", "Rent to", "1-2-3", "Mar", "Mayday 2026", "1/2", "5 Decembers 2026"].filter((s) => typeof C.parseInput(s).value === "number");
  check("not dates stay text (31-Feb, 12/31 day-first, words, 1/2)", !text.length, text);
  check("the format a typed date suggests", C.parseInput("05-Dec-26").fmt === "d-mmm-yy" && C.parseInput("5 Dec 2026").fmt === "d mmm yyyy" && C.parseInput("Dec-26").fmt === "mmm-yy" && C.parseInput("5/12/26").fmt === "d/mm/yy");
}
{
  const B = book({ A1: "=\"05-Dec-26\"+1", A2: '=TEXT("5/12/2026","dd-MMM-YY")', A3: '="abc"+1', A4: '=DATEVALUE("5 Dec 2026")', A5: '="1 1/2"*2', A6: '=TEXT("Dec 5, 2026","dddd")',
    A7: '="05-Dec-26">"01-Dec-26"', B1: "05-Dec-26", B2: "10", B3: "=SUM(B1:B2)" });
  check("date text + 1 = the next day's number", B.value("Sheet1", "A1") === D(2026, 12, 6), B.value("Sheet1", "A1"));
  check("TEXT formats date text as the date", B.value("Sheet1", "A2") === "05-Dec-26" && B.value("Sheet1", "A6") === "Saturday", [B.value("Sheet1", "A2"), B.value("Sheet1", "A6")]);
  check("words + 1 is still #VALUE!", (B.value("Sheet1", "A3") || {}).err === "#VALUE!", B.value("Sheet1", "A3"));
  check("DATEVALUE reads the new ways too; a fraction counts", B.value("Sheet1", "A4") === D(2026, 12, 5) && B.value("Sheet1", "A5") === 3, [B.value("Sheet1", "A4"), B.value("Sheet1", "A5")]);
  check("a date typed as 05-Dec-26 is a date: SUM counts it", B.value("Sheet1", "B1") === D(2026, 12, 5) && B.value("Sheet1", "B3") === D(2026, 12, 5) + 10, [B.value("Sheet1", "B1"), B.value("Sheet1", "B3")]);
  check("comparing two date texts compares them as text (as Excel)", B.value("Sheet1", "A7") === true, B.value("Sheet1", "A7"));
}

console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
