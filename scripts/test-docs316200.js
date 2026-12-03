#!/usr/bin/env node
/* bitGen Studio 3.162.0 - FILES FOR THE CHAT'S LLM TO ANALYSE (lib/chatDocs.js + routes/chatDocs.js + ext/promptdock/ptdocs.js):
 * a workbook / CSV / document attached on the Prompt docker is read once, kept with the chat and given to the LLM with every
 * message - a table as FACTS (from all the rows) + totals by group + its rows (all, or the first and last when they do not fit),
 * a document as its text. Tim: "allow me to add an excel, csv, or document file to the prompt for the llm to analyze".
 * The real run: scripts/test-docs316200-ui.js. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, ".."), rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const C = require(path.join(ROOT, "lib", "chatDocs.js")), PT = require(path.join(ROOT, "ext", "promptdock", "ptdocs.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  const csv = 'Date,Item,Category,Amount\n2026-01-03,Rent,Housing,"1,200.50"\n2026-01-05,Coffee,Food,4.5\n2026-02-03,Rent,Housing,1200.5\n2026-02-09,"Books, used",Leisure,$25\n';
  const d = await C.parse("budget.csv", Buffer.from(csv));
  check("CSV: quoted cells with commas, the header row; a table", d.kind === "table" && d.sheets[0].rows.length === 5 && d.sheets[0].rows[4][1] === "Books, used" && d.sheets[0].rows[1][3] === "1,200.50", d.sheets[0].rows);
  const f = C.facts(d.sheets[0].rows), amt = f.cols.find((c) => c.name === "Amount");
  check("facts: the header found; Amount a number (1,200.50 and $25 read as numbers) - sum 2430.5, mean 607.625, min 4.5, max 1200.5; Date a date range; Item words with the most common",
    f.header && f.n === 4 && amt.type === "number" && amt.sum === 2430.5 && amt.mean === 607.625 && amt.min === 4.5 && amt.max === 1200.5 && f.cols[0].type === "date" && f.cols[0].min === "2026-01-03" && f.cols[1].top[0] === "Rent (2)", f);
  const blk = C.block([d], 16000);
  check("the block: the instructions (answer from the files, use the FACTS, say what is not there), the FACTS, totals by group (Amount by Category: Housing 2401 …), every row as CSV",
    /^\n\nATTACHED FILES \(the user attached these for you to analyse/.test(blk) && /say plainly when something is not in the files/.test(blk) && /- Amount: number, 4 values, sum 2430\.5/.test(blk)
    && /Amount by Category: Housing 2401, Leisure 25, Food 4\.5/.test(blk) && /ROWS \(CSV, all of them\):\nDate,Item,Category,Amount\n2026-01-03,Rent,Housing,"1,200\.50"/.test(blk), blk);
  const big = { name: "big.csv", kind: "table", sheets: [{ name: "big", rows: [["n", "v"]].concat(Array.from({ length: 5000 }, (_, i) => [String(i), String(i * 2)])) }] };
  const bb = C.block([big], 6000), gap = /… (\d+) rows left out …/.exec(bb);
  check("a big table within the budget: the FACTS still count all 5000 rows (sum of n = 12497500); the first and last rows shown, the gap said", bb.length < 7000 && /sum 12497500/.test(bb) && gap && +gap[1] > 4000 && /^4999,9998$/m.test(bb) && /^0,0$/m.test(bb), bb.length);
  const ExcelJS = require("exceljs"), wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Sales"); ws.addRow(["Region", "Units", "Price"]); ws.addRow(["North", 10, 2.5]); ws.addRow(["South", 4, 3]); ws.addRow(["North", 6, { formula: "B2*1", result: 2.5 }]);
  wb.addWorksheet("Empty"); const x = await C.parse("sales.xlsx", Buffer.from(await wb.xlsx.writeBuffer()));
  check("a workbook: each sheet with cells (the empty one left out); formulas as their saved results; Units by Region", x.kind === "table" && x.sheets.length === 1 && x.sheets[0].name === "Sales" && x.sheets[0].rows[3][2] === "2.5" && /Units by Region: North 16, South 4/.test(C.block([x], 9000)), x.sheets);
  const { Document, Packer, Paragraph } = require("docx"); const dx = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph("The lease ends on 30 June 2027."), new Paragraph("Rent is 600 a week.")] }] }));
  const w = await C.parse("lease.docx", dx), tx = await C.parse("report.pdf.txt", Buffer.from("[page 1]\nRevenue grew 12%."));
  check("a .docx (mammoth) and a PDF's text (sent by the page as <name>.pdf.txt - kept as <name>.pdf)", w.kind === "text" && /30 June 2027/.test(w.text) && /600 a week/.test(w.text) && tx.name === "report.pdf" && /grew 12%/.test(tx.text), { w, tx });
  const longDoc = { name: "long.txt", kind: "text", text: "x".repeat(50000) }, lb = C.block([longDoc], 8000);
  check("a long document is cut at the budget and says so", lb.length < 9000 && /the first 8000 are below - the rest is left out to fit/.test(lb) && /\[… the rest of the document is left out …\]/.test(lb));
  let e1 = "", e2 = "", e3 = ""; try { await C.parse("old.xls", Buffer.from("x")); } catch (e) { e1 = e.message; } try { await C.parse("x.exe", Buffer.from("x")); } catch (e) { e2 = e.message; } try { await C.parse("a.csv", Buffer.alloc(0)); } catch (e) { e3 = e.message; }
  check("refusals in words: an old .xls (save as .xlsx / .csv), an unknown kind, an empty file", /old Excel format/.test(e1) && /attach a \.xlsx, \.csv/.test(e2) && /is empty/.test(e3), [e1, e2, e3]);
  check("budget from Settings ▸ LLM's context: ctx 8192 -> 14746 chars; ctx 0 (the model's own) -> 60000; at least 6000", C.budgetFor({ llm: { ctx: 8192 } }) === 14746 && C.budgetFor({ llm: { ctx: 0 } }) === 60000 && C.budgetFor({ llm: { ctx: 1024 } }) === 6000);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cdocs-"));
  try {
    const a1 = await C.add(tmp, "budget.csv", Buffer.from(csv)), a2 = await C.add(tmp, "lease.docx", dx), a3 = await C.add(tmp, "budget.csv", Buffer.from(csv + "2026-03-01,Rent,Housing,1200.5\n"));
    check("kept with the chat (attached.json): a list with what each is (1 sheet, 4 rows / characters); the same name again replaces it", a1.doc.about === "1 sheet, 4 rows" && a3.docs.length === 2 && a3.docs[1].name === "budget.csv" && a3.docs[1].about === "1 sheet, 5 rows" && /characters$/.test(a2.doc.about), a3.docs);
    check("blockFor: every kept file in the turn's block", /### FILE: lease\.docx/.test(C.blockFor(tmp, { llm: { ctx: 8192 } })) && /### FILE: budget\.csv/.test(C.blockFor(tmp, {})));
    const r = C.remove(tmp, a2.doc.id);
    check("✕ one off; clear = none; no files = no block", r.length === 1 && C.clear(tmp).length === 0 && C.list(tmp).length === 0 && C.blockFor(tmp, {}) === "");
    for (let i = 0; i < 8; i++) await C.add(tmp, `f${i}.txt`, Buffer.from("t" + i));
    check("at most 6 files (the oldest go)", C.list(tmp).length === 6 && C.list(tmp)[0].name === "f2.txt");
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  check("ptdocs: which files go to the LLM (.xlsx .xlsm .xls .csv .tsv .docx .pdf .txt .md .json .html), not pictures / sound", ["a.xlsx", "b.CSV", "c.docx", "d.pdf", "e.md", "f.json", "g.tsv"].every(PT.isDoc) && !PT.isDoc("p.png") && !PT.isDoc("s.wav") && PT.label({ name: "a.csv", about: "1 sheet, 4 rows" }) === "📎 a.csv · 1 sheet, 4 rows");
  const RI = rd("routes", "index.js"), RD = rd("routes", "chatDocs.js"), PD = rd("ext", "promptdock", "promptdock.js"), DH = rd("ext", "promptdock", "dock.html"), PJ = JSON.parse(rd("ext", "promptdock", "ext.json")), IDX = rd("static", "index.html");
  check("wired: routes/chatDocs.js mounted (GET / POST / DELETE /api/chat/docs); /api/chat's system message carries chatDocs.blockFor; New chat / 🧹 Clear empty them; server.js untouched",
    /require\("\.\/chatDocs"\)\.mount\(app\)/.test(RI) && /\+ require\("\.\.\/lib\/chatDocs"\)\.blockFor\(dir, core\.getConfig\(\)\)/.test(RI) && (RI.match(/require\("\.\.\/lib\/chatDocs"\)\.clear\(chatDir\(\)\)/g) || []).length === 2
    && /app\.get\("\/api\/chat\/docs"/.test(RD) && /app\.post\("\/api\/chat\/docs", upload\.array\("file", 6\)/.test(RD) && /app\.delete\("\/api\/chat\/docs\/:id"/.test(RD) && !/chatDocs/.test(rd("misc", "server.js")));
  check("the page: ＋ / drop sends documents and spreadsheets to H3ChatDocs (a workbook still opens in ▦ too); the 📎 strip #pdDocs over the prompt; ptdocs.js loaded; loadChat refreshes the strip",
    /if \(window\.H3ChatDocs && window\.H3ChatDocs\.isDoc\(f\.name\)\) \{ docs\.push\(f\); continue; \}/.test(PD) && /window\.H3SheetChat\.attach\(f\)[^\n]*if \(window\.H3ChatDocs\) docs\.push\(f\)/.test(PD) && /if \(docs\.length\) window\.H3ChatDocs\.add\(docs\)/.test(PD)
    && /id="pdDocs"/.test(DH) && /\.json, \.html">/.test(DH) && PJ.scripts.includes("ptdocs.js") && /if \(window\.H3ChatDocs\) H3ChatDocs\.refresh\(\);/.test(IDX));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
