#!/usr/bin/env node
/* bitGen Studio 3.240.0: ONE ✨ website prompt for both web editors on the project's www folder - static/webprompt.js (pure:
 * isSiteAsk, MODES), ext/imageeditdock/pcwww.js (pure: pagesOf, picsOf, fmtOf) + the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const WP = require("../static/webprompt.js"), WW = require("../ext/imageeditdock/pcwww.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
try {
  const yes = ["build me a website for my bakery", "new site: a gym in Perth", "New website for a dentist", "website: a florist in Subiaco", "Website - a cafe", "can you make a website for my cafe", "I want an online shop for my candles", "create a new website about dogs", "make our website please"];
  const no = ["change the website header colour", "fix the website's menu", "make the hero blue", "write a story about a website", "what is a website?", "update my website footer", "add a page to the website", "a picture of a spider web"];
  check("isSiteAsk: 'build me a website …', 'new site …', 'website: …' go to the Web editor", yes.every(WP.isSiteAsk), yes.filter((t) => !WP.isSiteAsk(t)));
  check("isSiteAsk: a change to the site (or anything else) is not a new site", no.every((t) => !WP.isSiteAsk(t)), no.filter(WP.isSiteAsk));
  check("MODES: ✎ Change this page · ＋ New page · 🌐 New site; one history for both (wb.ai.hist)", WP.MODES.map((m) => m[0]).join() === "edit,page,site" && WP.histKey === "wb.ai.hist");
  const fl = [{ path: "about.html" }, { path: "css", dir: true }, { path: "index.html" }, { path: "shop/cart.php" }, { path: "admin/index.php" }, { path: "inc/db.php" }, { path: "images/a.png" }, { path: "images/b.JPG" }, { path: "images/c.webp" }, { path: "images/d.svg" }, { path: "images/e.gif" }, { path: "css/style.css" }];
  check("pagesOf: the html / php pages, the home page first, no admin / inc", JSON.stringify(WW.pagesOf(fl)) === JSON.stringify(["index.html", "about.html", "shop/cart.php"]), WW.pagesOf(fl));
  check("picsOf: the pictures the image editor saves back (png / jpg / webp)", JSON.stringify(WW.picsOf(fl)) === JSON.stringify(["images/a.png", "images/b.JPG", "images/c.webp"]), WW.picsOf(fl));
  check("fmtOf: each picture back in its own format (svg / gif not)", WW.fmtOf("a.png")[0] === "image/png" && WW.fmtOf("x/b.JPEG")[0] === "image/jpeg" && WW.fmtOf("c.webp")[0] === "image/webp" && WW.fmtOf("d.svg") === null && WW.fmtOf("e.gif") === null);

  const IX = read("static/index.html"), PW = read("static/webprompt.js"), AI = read("ext/webdock/wbai.js"), WD = read("ext/webdock/webdock.js"), IE = read("ext/imageeditdock/imageedit.js"),
    EX = JSON.parse(read("ext/imageeditdock/ext.json")), WV = read("ext/imageeditdock/pcwww.js"), VS = read("ext/imageeditdock/pcviews.js"), DC = read("ext/imageeditdock/pcdocs.js"),
    ST = read("ext/imageeditdock/pcsite.js"), WA = read("ext/imageeditdock/pcwebai.js"), CR = read("ext/imageeditdock/pccreate.js");
  check("static/webprompt.js loaded right after lbtools.js", IX.indexOf('<script src="/static/webprompt.js">') > IX.indexOf('<script src="/static/lbtools.js">') && IX.indexOf('<script src="/static/lbtools.js">') > 0);
  check("the shared prompt: ✎ = /api/web/ai/edit then the file saved (/api/web/file or the docker's own save), ＋ / 🌐 = /api/web/ai/create, ↶ Undo saved, h3www told",
    /api\("\/api\/web\/ai\/edit"/.test(PW) && /api\("\/api\/web\/file", \{ path: p, text: t \}\)/.test(PW) && /api\("\/api\/web\/ai\/create"/.test(PW) && /new root\.CustomEvent\("h3www"/.test(PW) && /undos\.push\(\{ path: p, text \}\)/.test(PW));
  check("the prompt docker's site asks go first to the Web editor (H3ChatRoutes, messenger: docker shown, prompt docker closed, 🌐 New site started)",
    /root\.H3ChatRoutes = \[async \(t\) => \(isSiteAsk\(t\) && doc\.getElementById\("webdock"\) \? messenger\(t\) : null\)\]\.concat/.test(PW) && /closeDock\("promptdock"\)/.test(PW) && /W\.bar\.ask\(words, "site", true\)/.test(PW) && /if \(root\.H3WebPrompt && doc\.getElementById\("webdock"\)\) return null;/.test(WA));
  check("the Web editor docker's panel = H3WebPrompt.mount (prefix wbAi), its own save keeps the editor in step, h3www opens a changed file again",
    /H3WebPrompt\.mount\(holder, host\)/.test(AI) && /prefix: "wbAi"/.test(AI) && /root\.H3Web\.setText\(t\); await root\.H3Web\.save\(\);/.test(AI) && /addEventListener\("h3www"/.test(AI));
  check("the docker: a png / jpg / webp has 🖼 Edit in the image editor (H3WebPrompt.editPicture)", /id="wbPicEdit"/.test(WD) && /H3WebPrompt\.editPicture\(p0\)/.test(WD));
  check("pcwww.js: in ext.json after pcstar.js; installed after PCWebAi (it uses E.views); the bar's prompt prefix wvAi",
    EX.scripts[EX.scripts.indexOf("pcstar.js") + 1] === "pcwww.js" && IE.indexOf("win.PCWww.install(E)") > IE.indexOf("win.PCWebAi.install(E)") && IE.indexOf("win.PCWebAi.install(E)") > IE.indexOf("win.PCViews.install(E)") && /prefix: "wvAi"/.test(WV));
  check("Save: a picture from www goes back there first (E.wwwSave in saveToImages); wwwPath is a per-document key",
    /if \(!blob && S\.wwwPath && E\.wwwSave\) \{ const back = await E\.wwwSave\(\); if \(back\) return back; \}/.test(IE) && /"bits", "wwwPath"[,\]]/.test(DC) && /wwwPath: null[,}]/.test(DC) && /api\("\/api\/web\/upload", \{ path: p, b64 \}\)/.test(WV));
  check("Web View's preview = the www page, scripts run (never same-origin), room for the bar; Build Website always into www",
    /E\.www\.previewUrl && E\.www\.previewUrl\(\)\) \|\| "\/sites-preview\/"/.test(VS) && /sandbox="allow-scripts allow-forms allow-popups allow-modals" title="Website preview"/.test(VS) && /E\.www\.barH \? E\.www\.barH\(\)/.test(VS)
    && /const toWww = true;/.test(ST) && /id="siteWww" checked disabled/.test(ST));
  check("Build Me a Website = the Web View prompt's 🌐 New site; 🎨 Design a Website as Pages keeps the picture builder; ✨ Create ▸ Website too",
    /E\.www && E\.www\.siteAsk \? E\.www\.siteAsk\(""\) : dialog\(\)/.test(WA) && /addCmd\("file\.webdesign", "🎨 Design a Website as Pages…"/.test(WA) && /kind === "website" && E\.www && E\.www\.siteAsk/.test(CR));
  check("nothing added to misc/server.js", !/webprompt|pcwww|wwwPath/.test(read("misc/server.js")));
} catch (e) { fail++; console.log("FAIL: exception " + (e && e.stack || e)); }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
