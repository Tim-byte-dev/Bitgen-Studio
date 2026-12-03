#!/usr/bin/env node
/* bitGen Studio 3.162.0 in a REAL browser, against the running app (H3_URL) + a stand-in LLM (an OpenAI-style server started here,
 * set as Settings ▸ LLM's external endpoint): a CSV attached with the Prompt docker's ＋ shows on the 📎 strip, the next chat turn
 * gives the LLM its FACTS + rows; a PDF (made in the page with pdf-lib) is read with pdf.js and attached as text; ✕ takes one off;
 * New chat empties the strip. Tim: "allow me to add an excel, csv, or document file to the prompt for the llm to analyze".
 * Settings put back. Screenshot /tmp/docs3162.png. No Playwright = SKIP. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), http = require("http");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const post = async (p, b) => (await fetch(URL_ + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })).json();
(async () => {
  let seen = null;
  const srv = http.createServer((req, res) => { let s = ""; req.on("data", (d) => { s += d; }); req.on("end", () => { try { seen = JSON.parse(s); } catch (e) { seen = { raw: s }; }
    const body = JSON.stringify({ choices: [{ message: { role: "assistant", content: "Housing is the biggest: 2401." } }] }); res.writeHead(200, { "Content-Type": "application/json" }); res.end(body); }); });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  const before = (await (await fetch(URL_ + "api/config")).json()).llm || {};
  await post("api/config", { llm: Object.assign({}, before, { external_url: `http://127.0.0.1:${srv.address().port}/v1/chat/completions`, external_model: "stub" }) });
  await post("api/chat/new");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "docsui-")), csv = path.join(tmp, "budget.csv");
  fs.writeFileSync(csv, 'Date,Item,Category,Amount\n2026-01-03,Rent,Housing,"1,200.50"\n2026-01-05,Coffee,Food,4.5\n2026-02-03,Rent,Housing,1200.5\n2026-02-09,Book,Leisure,25\n');
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatDocs && document.getElementById("pdAttachFile") && typeof window.chatSend === "function", null, { timeout: 60000 });
    await p.waitForTimeout(500);
    const strip0 = await ev(() => document.getElementById("pdDocs").classList.contains("hidden"));
    await p.setInputFiles("#pdAttachFile", csv);
    await p.waitForFunction(() => window.H3ChatDocs.list().length === 1, null, { timeout: 15000 }).catch(() => {});
    const s1 = await ev(() => ({ chips: [...document.querySelectorAll("#pdDocs .pddoc")].map((x) => x.textContent), shown: !document.getElementById("pdDocs").classList.contains("hidden"), said: document.getElementById("chatlog").textContent }));
    check("＋ a CSV: the 📎 strip over the prompt shows it (1 sheet, 4 rows) - it was empty before; the chat says it is attached", strip0 && s1.shown && s1.chips.length === 1 && /📎 budget\.csv · 1 sheet, 4 rows/.test(s1.chips[0]) && /budget\.csv \(1 sheet, 4 rows\) attached/.test(s1.said), s1);
    seen = null; await ev(() => window.chatSend("which category costs the most?"));
    const t0 = Date.now(); while (!seen && Date.now() - t0 < 15000) await p.waitForTimeout(100);
    const sys = seen && seen.messages ? seen.messages[0].content : "";
    check("the next chat turn gives the LLM the file: ATTACHED FILES, the FACTS (Amount sum 2430.5), Amount by Category (Housing 2401), the rows", /ATTACHED FILES/.test(sys) && /### FILE: budget\.csv/.test(sys) && /Amount: number, 4 values, sum 2430\.5/.test(sys) && /Amount by Category: Housing 2401/.test(sys) && /2026-02-09,Book,Leisure,25/.test(sys), sys.slice(-900));
    // a PDF made here (pdf-lib), read with pdf.js, attached as its text
    await ev(async () => {
      await new Promise((ok, no) => { if (window.PDFLib) return ok(); const s = document.createElement("script"); s.src = "/static/vendor/pdf-lib.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      const d = await PDFLib.PDFDocument.create(), pg = d.addPage([400, 200]), font = await d.embedFont(PDFLib.StandardFonts.Helvetica);
      pg.drawText("Quarterly revenue grew 12 percent to 4.2 million.", { x: 20, y: 120, size: 12, font });
      const bytes = await d.save(); await window.H3ChatDocs.add([new File([bytes], "report.pdf", { type: "application/pdf" })]);
    });
    await p.waitForFunction(() => window.H3ChatDocs.list().length === 2, null, { timeout: 20000 }).catch(() => {});
    const l2 = await ev(() => window.H3ChatDocs.list());
    seen = null; await ev(() => window.chatSend("summarise the report"));
    const t1 = Date.now(); while (!seen && Date.now() - t1 < 15000) await p.waitForTimeout(100);
    const sys2 = seen && seen.messages ? seen.messages[0].content : "";
    check("a PDF: its text read in the page (pdf.js) and attached as report.pdf; the LLM gets both files", l2.length === 2 && l2[1].name === "report.pdf" && /### FILE: report\.pdf \(a document/.test(sys2) && /revenue grew 12 percent to 4\.2 million/.test(sys2) && /### FILE: budget\.csv/.test(sys2), { l2, tail: sys2.slice(-500) });
    await p.screenshot({ path: "/tmp/docs3162.png" });
    await ev(() => document.querySelector("#pdDocs .pddoc .pddocx").click());
    await p.waitForFunction(() => window.H3ChatDocs.list().length === 1, null, { timeout: 8000 }).catch(() => {});
    const l3 = await ev(() => window.H3ChatDocs.list().map((d) => d.name));
    check("✕ on a chip takes that file off (budget.csv gone, report.pdf kept)", JSON.stringify(l3) === '["report.pdf"]', l3);
    await ev(() => document.getElementById("chatNew").click());
    await p.waitForFunction(() => window.H3ChatDocs.list().length === 0, null, { timeout: 8000 }).catch(() => {});
    const l4 = await ev(() => ({ n: window.H3ChatDocs.list().length, hidden: document.getElementById("pdDocs").classList.contains("hidden") }));
    check("New chat: no files attached, the strip hidden", l4.n === 0 && l4.hidden, l4);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: threw " + (e.stack || e.message)); }
  await b.close(); await post("api/config", { llm: before }); srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
  await fetch(URL_ + "api/chat/docs", { method: "DELETE" }).catch(() => {});
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
