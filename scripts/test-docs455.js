#!/usr/bin/env node
/* 3.455.0 - 📄 the Gallery's Documents tab. Tim (18 Dec): "can we add a tab to gallery docker - Documents, add all generated/saved document
 * types to this docker, create a pdf viewer dialog for pdf files". lib/documentsList.js (the project's pdf / dtp / docs / slides / sheets /
 * output folders), routes/documents.js, static/galdocs.js actionOf (pure). */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const core = require(path.join(ROOT, "lib", "core.js")), D = require(path.join(ROOT, "lib", "documentsList.js"));
const T = "docs455_" + process.pid;
const made = [];
const put = (folder, name, body, ago) => { const d = core.pDir(folder); fs.mkdirSync(d, { recursive: true }); const p = path.join(d, name); fs.writeFileSync(p, body || "x"); const t = (Date.now() - (ago || 0)) / 1000; fs.utimesSync(p, t, t); made.push(p); return p; };
(async () => {
  try {
    put("dtp", T + " poster.pdf", "%PDF-1.4", 1000);   // Kevin's print PDF
    put("pdf", T + " Sam report.pdf", "%PDF-1.4", 5000);
    put("docs", T + " letter.docx", "PK", 9000);
    put("slides", T + " deck.bgk", "{}", 12000);
    put("sheets", T + " budget.bgs", "{}", 15000);
    put("output", T + " notes.md", "# hi", 20000);
    put("output", T + " render.mp4", "x", 100);        // not a document
    put("dtp", T + " art.svg", "<svg/>", 30000);
    const L = D.list().filter((f) => f.name.startsWith(T));
    check("every document made or saved, from each folder, newest first (Kevin's print PDF first) - not a video",
      L.map((f) => f.folder + ":" + f.name.slice(T.length + 1)).join("|") === "dtp:poster.pdf|pdf:Sam report.pdf|docs:letter.docx|slides:deck.bgk|sheets:budget.bgs|output:notes.md|dtp:art.svg", L.map((f) => f.name));
    check("…each with its kind, size, time and a file address", L[0].kind === "pdf" && L[2].kind === "word" && L[3].kind === "slides" && L[4].kind === "sheet" && L[5].kind === "text" && L[6].kind === "vector" && L[0].size === 8 && L[0].mtime > 0 && /^\/api\/documents\/file\?folder=dtp&name=/.test(L[0].url), L[0]);
    check("file(): only from those folders, only documents, never outside", D.file("dtp", T + " poster.pdf") === made[0] && [["images", "a.png"], ["dtp", "../x.pdf"], ["output", T + " render.mp4"], ["dtp", "nope.pdf"]].every(([f, n]) => { try { D.file(f, n); return false; } catch (e) { return e.status === 404; } }));
    const R = {}; require(path.join(ROOT, "routes", "documents.js")).mount({ get(u, ...f) { R[u] = f.pop(); }, post() {}, delete() {} });   // 3.458.0: + hide / show / save / delete (test-docs458)
    const call = (u, req) => new Promise((res) => { let st = 200; const o = { set() { return o; }, status(s) { st = s; return o; }, json(j) { res({ st, j }); }, sendFile(p) { res({ st, sent: p }); }, download(p) { res({ st, dl: p }); } }; R[u](req, o); });
    let r = await call("/api/documents", { query: {} });
    check("GET /api/documents lists them", r.j.files.some((f) => f.name === T + " poster.pdf"));
    r = await call("/api/documents/file", { query: { folder: "dtp", name: T + " poster.pdf" } });
    check("GET /api/documents/file: the file (inline - the viewer reads it); ?download=1 as an attachment", r.sent === made[0] && (await call("/api/documents/file", { query: { folder: "dtp", name: T + " poster.pdf", download: "1" } })).dl === made[0]);
    r = await call("/api/documents/file", { query: { folder: "../..", name: "x.pdf" } });
    check("…a folder that is not one of them: 404", r.st === 404);
    // the page's click (static/galdocs.js - pure part)
    global.window = { document: { getElementById: () => null } }; delete require.cache[require.resolve(path.join(ROOT, "static", "galdocs.js"))]; require(path.join(ROOT, "static", "galdocs.js"));
    const G = global.window.H3GalDocs;
    check("a click: a PDF -> the viewer; a deck -> Slides; a workbook -> Sheets; Word / text / SVG -> saved", G.actionOf(L[0]) === "view" && G.actionOf(L[3]) === "slides" && G.actionOf(L[4]) === "sheets" && G.actionOf(L[2]) === "save" && G.actionOf(L[5]) === "save" && G.actionOf(L[6]) === "save");
    const ix = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8");
    check("the Gallery has a Documents tab beside Video / Images / Audio; the page loads the viewer + the tab", /<button data-gtab="audio">Audio<\/button>\s*<button data-gtab="docs"[^>]*>Documents<\/button>/.test(ix) && /src="\/static\/pdfviewer\.js"/.test(ix) && /src="\/static\/galdocs\.js"/.test(ix) && /if \(tab === "docs"\) return refreshDocs\(box\);/.test(ix));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { for (const p of made) { try { fs.unlinkSync(p); } catch (e) { /* gone */ } } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
