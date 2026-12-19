#!/usr/bin/env node
/* bitGen Studio 3.458.0: 📄 documents out of the Gallery but kept, deleted into the recycle bin, PDF edits saved; .bgi designs listed.
 * Tim: "add an x to the bottom right corner to remove the document from gallery (stays in assets until deleted from assets)" and "add editing
 * tools to the pdf viewer so user can edit pdf on the fly" and "when designer creates something save as .bgi file".
 * lib/documentsList.js (hide / show / remove / save, the bgi folder), static/galdocs.js (pure: actionOf, labelOf, stem, iconSvg). */
"use strict";
const fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const core = require("../lib/core"), D = require("../lib/documentsList");
const T = "zz458 " + process.pid, made = [];
const put = (folder, name, buf, ago) => { const d = core.pDir(folder); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, name); fs.writeFileSync(f, buf); made.push(f); if (ago) { const t = Date.now() / 1000 - ago; fs.utimesSync(f, t, t); } return f; };
const PDF = (s) => Buffer.from("%PDF-1.4\n% " + s + "\n%%EOF\n", "latin1");
const binHas = (stem) => { try { return fs.readdirSync(path.join(core.pDir(""), "recycle_bin")).filter((n) => n.startsWith(stem)); } catch (e) { return []; } };
const hidF = path.join(core.pDir(""), "documents-hidden.json"); let hidWas = null; try { hidWas = fs.readFileSync(hidF, "utf8"); } catch (e) { hidWas = null; }
(async () => {
  try {
    const a = put("dtp", T + " poster.pdf", PDF("one"), 120), w = put("docs", T + " letter.docx", Buffer.from("PK"), 60), g = put("bgi", T + " design.bgi", Buffer.from("PK\u0003\u0004"), 30);
    put("bgi", T + " stray.png", Buffer.from("x"));
    const L = D.list().filter((f) => f.name.startsWith(T));
    check("the list: the print PDF, the Word file and the image editor's project (a .bgi = a design) - nothing else from the bgi folder",
      L.map((f) => f.name + ":" + f.kind).join("|") === `${T} design.bgi:design|${T} letter.docx:word|${T} poster.pdf:pdf`, L.map((f) => f.name + ":" + f.kind));
    D.hide("docs", T + " letter.docx");
    const L2 = D.list().filter((f) => f.name.startsWith(T)), A2 = D.list({ all: true }).filter((f) => f.name.startsWith(T));
    check("hide (the Gallery's ✕): out of the Gallery's list, the file stays; the Assets list (all) still has it, marked hidden",
      !L2.some((f) => f.name === T + " letter.docx") && fs.existsSync(w) && A2.find((f) => f.name === T + " letter.docx").hidden === true, { L2: L2.map((f) => f.name), A2 });
    { const t = Date.now() / 1000 + 5; fs.utimesSync(w, t, t); }
    check("…a newer save of that file shows in the Gallery again", D.list().some((f) => f.name === T + " letter.docx"));
    D.hide("docs", T + " letter.docx"); D.show("docs", T + " letter.docx");
    check("show (↩ in Assets): back in the Gallery", D.list().some((f) => f.name === T + " letter.docx") && !(D.hiddenMap()["docs/" + T + " letter.docx"]));
    let threw = ""; try { D.hide("docs", "../config.json"); } catch (e) { threw = e.message; }
    check("…never a file outside the documents folders", /not a document/.test(threw), threw);
    const b0 = binHas(T + " letter").length, r = D.remove("docs", T + " letter.docx");
    check("remove (🗑 in Assets): into the project's recycle bin", r.recycled && !fs.existsSync(w) && binHas(T + " letter").length === b0 + 1, r);
    // the PDF viewer's saves
    const bp = binHas(T + " poster").length, s1 = D.save("dtp", T + " poster.pdf", PDF("edited"));
    check("save: the edited PDF over the same file, its old version into the recycle bin first", s1.ok && s1.name === T + " poster.pdf" && fs.readFileSync(a, "latin1").includes("edited") && s1.old_in_bin && binHas(T + " poster").length === bp + 1, s1);
    const s2 = D.save("dtp", T + " poster.pdf", PDF("copy"), { copy: true }); made.push(path.join(core.pDir("dtp"), s2.name));
    check("save a copy: a new name beside it (never over the first)", s2.name === T + " poster (2).pdf" && fs.readFileSync(a, "latin1").includes("edited"), s2);
    const bad = []; for (const [n, b] of [[T + " x.docx", PDF("x")], [T + " y.pdf", Buffer.from("not a pdf")], ["../" + T + " z.pdf", PDF("z")]]) { try { D.save("dtp", n, b); bad.push("saved " + n); } catch (e) { bad.push(e.status); } }
    check("…only a PDF, only real PDF bytes, only its own name in a documents folder", bad.join() === "400,400,400", bad);
    // the Gallery's tiles (pure parts of static/galdocs.js)
    global.window = { document: { getElementById: () => null } }; require("../static/galdocs.js"); const GD = global.window.H3GalDocs;
    check("the tiles: a click opens a PDF in the viewer, a deck / workbook in its docker, a .bgi in the image editor; the rest is saved",
      GD.actionOf({ kind: "pdf" }) === "view" && GD.actionOf({ ext: "bgk" }) === "slides" && GD.actionOf({ ext: "bgs" }) === "sheets" && GD.actionOf({ ext: "bgi" }) === "editor" && GD.actionOf({ ext: "docx", kind: "word" }) === "save");
    check("…the type's label on its icon and the name without its extension under it",
      GD.labelOf({ kind: "pdf", ext: "pdf" }) === "PDF" && GD.labelOf({ kind: "word", ext: "docx" }) === "DOCX" && GD.labelOf({ kind: "slides", ext: "bgk" }) === "DECK" && GD.labelOf({ kind: "design", ext: "bgi" }) === "BGI"
      && GD.stem("Tiger Art poster.pdf") === "Tiger Art poster" && GD.stem("v1.2 notes.docx") === "v1.2 notes" && /<svg[\s\S]*>PDF<\/text><\/svg>$/.test(GD.iconSvg({ kind: "pdf", ext: "pdf" })));
    void g;
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
  finally {
    for (const f of made) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
    try { for (const n of fs.readdirSync(path.join(core.pDir(""), "recycle_bin"))) if (n.startsWith(T)) fs.unlinkSync(path.join(core.pDir(""), "recycle_bin", n)); } catch (e) { /* none */ }
    try { if (hidWas == null) fs.rmSync(hidF, { force: true }); else fs.writeFileSync(hidF, hidWas); } catch (e) { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
