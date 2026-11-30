// bitGen Studio 3.42.0 - ▦ the spreadsheet more like Excel: array constants {1,2;3,4}, ROW / COLUMN (sheetcalc.js), the
// fill handle's series (sheetfill.js), typing helpers - names offered, argument tips, F4, Ctrl+; (sheettype.js).
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
const C = require(path.join(ROOT, "ext", "sheetdock", "sheetcalc.js"));
const FL = require(path.join(ROOT, "ext", "sheetdock", "sheetfill.js"));
const T = require(path.join(ROOT, "ext", "sheetdock", "sheettype.js"));
const SF = require(path.join(ROOT, "ext", "sheetdock", "sheetfmt.js"));
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); }
};
const book = (cells) => { const o = {}; for (const k of Object.keys(cells)) o[k] = { v: cells[k] }; return new C.Book([{ name: "Sheet1", cells: o }]); };
const V = (B, a) => B.value("Sheet1", a);

/* ---------------- array constants, ROW / COLUMN */
{
  const B = book({ A1: "=SUM({1,2,3;4,5,6})", A2: "=INDEX({10,20,30},2)", A3: "=ROWS({1,2;3,4;5,6})", A4: '=VLOOKUP(2,{1,"a";2,"b"},2,FALSE)', A5: '=MATCH("b",{"a","b","c"},0)',
    A6: '=SUM({1,"2",TRUE})', A7: "={-1.5,2%}", A8: "={1,2", A9: "={1,2;3}", A10: "=COLUMNS({1,2,3})", A11: "=AVERAGE({2,4;6,8})", A12: "=SUM({1;2}, 10)" });
  check("{1,2,3;4,5,6}: SUM 21, INDEX, ROWS / COLUMNS, VLOOKUP and MATCH in one, AVERAGE, with other arguments",
    V(B, "A1") === 21 && V(B, "A2") === 20 && V(B, "A3") === 3 && V(B, "A10") === 3 && V(B, "A4") === "b" && V(B, "A5") === 2 && V(B, "A11") === 5 && V(B, "A12") === 13, ["A1", "A2", "A3", "A4", "A5", "A10", "A11", "A12"].map((a) => V(B, a)));
  check("text and TRUE in an array are left out of SUM (as in Excel); signs and % read; a cell shows its first value", V(B, "A6") === 1 && V(B, "A7") === -1.5, [V(B, "A6"), V(B, "A7")]);
  check("an unclosed array or ragged rows = #VALUE!", (V(B, "A8") || {}).err === "#VALUE!" && (V(B, "A9") || {}).err === "#VALUE!", [V(B, "A8"), V(B, "A9")]);
  const R = book({ A4: "=ROW()", B1: "=COLUMN()", D3: "=ROW()*10+COLUMN()", E1: "=ROW(C7)", E2: "=COLUMN(D2:F9)", E3: "=ROW(Sheet1!B5)", E4: '=ROW("x")', E5: "=INDEX(A1:A9,ROW())" });
  check("ROW() / COLUMN(): the formula's own cell; ROW(C7) 7, COLUMN(D2:F9) 4 (its first), another sheet's reference too",
    V(R, "A4") === 4 && V(R, "B1") === 2 && V(R, "D3") === 34 && V(R, "E1") === 7 && V(R, "E2") === 4 && V(R, "E3") === 5, ["A4", "B1", "D3", "E1", "E2", "E3"].map((a) => V(R, a)));
  check("ROW of something that is not a reference = #VALUE!", (V(R, "E4") || {}).err === "#VALUE!", V(R, "E4"));
  check("an array constant is not taken for a reference when a formula is filled", C.shiftFormula("=SUM({1,2})+A1", 1, 0) === "=SUM({1,2})+A2");
  check("ROW / COLUMN are in the function list (ƒ▾ and the ✨ AI)", C.FUNCS.includes("ROW") && C.FUNCS.includes("COLUMN"));
}

/* ---------------- the fill handle's series */
{
  const P = (vals, o) => { const p = FL.plan(vals.map((v) => (typeof v === "object" ? v : { v })), Object.assign({ parse: C.parseInput }, o)); return p ? [1, 2, 3, 4].map((k) => p(k)) : null; };
  const vs = (r) => r && r.map((x) => x.v);
  const shown = (r) => r && r.map((x) => SF.render(+x.v, x.f).text);
  check("one number is copied; Ctrl: 1 -> 2, 3, 4", P(["1"]) === null && JSON.stringify(vs(P(["1"], { ctrl: true }).slice(0, 3))) === '["2","3","4"]');
  check("two numbers: their step (2, 4 -> 6, 8 ...); 1, 2, 4: the best-fit line (as Excel)", JSON.stringify(vs(P(["2", "4"]).slice(1))) === '["6","8","10"]' && vs(P(["1", "2", "4"]))[2] === "5.33333333333333", vs(P(["1", "2", "4"])));
  check("Ctrl with two numbers copies them", P(["2", "4"], { ctrl: true }) === null);
  check("a date: the next days; Ctrl copies", JSON.stringify(shown(P(["5/12/2026"]).slice(0, 3))) === '["6/12/2026","7/12/2026","8/12/2026"]' && P(["5/12/2026"], { ctrl: true }) === null, shown(P(["5/12/2026"])));
  check("two dates a month apart: months (15th -> 15th); month ends stay month ends (31 Jan, 28 Feb -> 31 Mar, 30 Apr)",
    JSON.stringify(shown(P(["15/01/2026", "15/02/2026"]).slice(1, 3))) === '["15/03/2026","15/04/2026"]' && JSON.stringify(shown(P(["31/01/2026", "28/02/2026"]).slice(1, 3))) === '["31/03/2026","30/04/2026"]',
    [shown(P(["15/01/2026", "15/02/2026"])), shown(P(["31/01/2026", "28/02/2026"]))]);
  check("a week apart: weeks", JSON.stringify(shown(P(["1/12/2026", "8/12/2026"]).slice(1, 3))) === '["15/12/2026","22/12/2026"]');
  check("a time: an hour later each", JSON.stringify(shown(P(["9:00"]).slice(0, 2))) === '["10:00","11:00"]', shown(P(["9:00"])));
  check("Item 1 -> Item 2, 3; Item 1, Item 3 -> 5, 7; Room 007 -> 008 (zeros kept); Q1 -> Q2; Ctrl copies",
    JSON.stringify(vs(P(["Item 1"]).slice(0, 2))) === '["Item 2","Item 3"]' && JSON.stringify(vs(P(["Item 1", "Item 3"]).slice(1, 3))) === '["Item 5","Item 7"]'
    && vs(P(["Room 007"]))[0] === "Room 008" && vs(P(["Q1"]))[0] === "Q2" && P(["Item 1"], { ctrl: true }) === null);
  check("Jan -> Feb ... Dec -> Jan, as written (JANUARY, sept); Mon -> Tue; Jan, Mar -> May; Nov, Dec -> Jan",
    vs(P(["Jan"])).join() === "Feb,Mar,Apr,May" && vs(P(["JANUARY"]))[0] === "FEBRUARY" && vs(P(["Dec"]))[0] === "Jan" && vs(P(["Sept"]))[0] === "Oct" && vs(P(["Mon"]))[0] === "Tue"
    && vs(P(["Saturday"]))[1] === "Monday" && vs(P(["Jan", "Mar"]))[1] === "May" && vs(P(["Nov", "Dec"]))[1] === "Jan", [vs(P(["Jan"])), vs(P(["Jan", "Mar"])), vs(P(["Nov", "Dec"]))]);
  check("anything else is copied: words, mixed kinds, formulas, different texts", P(["apple"]) === null && P(["1", "x"]) === null && P(["=A1"]) === null && P(["Item 1", "Box 2"]) === null);
  const up = FL.plan([{ v: "Item 5" }], { parse: C.parseInput });
  check("dragged up / left: counts down (Item 5 -> Item 4)", up(-1).v === "Item 4");
}

/* ---------------- typing helpers */
{
  check("every function has its arguments for the tip", C.FUNCS.every((f) => T.SIG[f] != null), C.FUNCS.filter((f) => T.SIG[f] == null));
  const p1 = T.prefixAt("=SU", 3), p2 = T.prefixAt("=A1+VL", 6);
  check("the partial name before the caret (not a cell address, not inside \"text\", not one that has its ( already, not without =)",
    p1 && p1.word === "SU" && p1.start === 1 && p2 && p2.word === "VL" && !T.prefixAt("=A1", 3) && !T.prefixAt('="SU', 4) && !T.prefixAt("=SUM(", 5) && !T.prefixAt("SU", 2) && !T.prefixAt("=SUM()", 4));
  check("the names offered: SUM first for su; TODAY for tod", T.matches("su", C.FUNCS)[0] === "SUM" && T.matches("tod", C.FUNCS).join() === "TODAY");
  const c1 = T.callAt("=IF(A1>2,SUM(B1,", 16), c2 = T.callAt("=IF(A1>2,SUM(B1,B2),", 20), c3 = T.callAt('=SUM("a,b",', 11), c4 = T.callAt("=SUM({1,2,3},", 13);
  check("the function and argument the caret is in (nested; commas in text or {arrays} not counted)", c1.fn === "SUM" && c1.arg === 1 && c2.fn === "IF" && c2.arg === 2 && c3.arg === 1 && c4.arg === 1, [c1, c2, c3, c4]);
  let t = "=A1+B2", seen = []; for (let i = 0; i < 4; i++) { t = T.cycleRef(t, 2).text; seen.push(t); }
  check("F4: A1 -> $A$1 -> A$1 -> $A1 -> A1", seen.join(" ") === "=$A$1+B2 =A$1+B2 =$A1+B2 =A1+B2", seen);
  const r = T.cycleRef("=SUM(B2:C3)", 8);
  check("F4 on a range: both ends; the caret after it", r.text === "=SUM($B$2:$C$3)" && r.end === 14, r);
  check("F4 not on a reference / in a name / in text: nothing", !T.cycleRef("=LOG10(2)", 4) && !T.cycleRef('="A1"', 3) && !T.cycleRef("=1+2", 2));
  check("Ctrl+; = today as d/mm/yyyy, Ctrl+Shift+; = the time (both read back as a date / time)",
    T.todayText(new Date(2026, 11, 5)) === "5/12/2026" && T.nowText(new Date(2026, 11, 5, 9, 5)) === "9:05" && C.parseInput("5/12/2026").value === C.serialOf(2026, 12, 5) && /h/.test(C.parseInput("9:05").fmt));
}

console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
