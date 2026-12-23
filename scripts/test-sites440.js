#!/usr/bin/env node
/* bitGen Studio - 3.440.0 🌐 Kevin edits the project's LOCAL websites. Tim (17 Dec, verbatim): "we'll keep kevin to editing local websites in the
 * project". lib/localSites.js (websites/<site>/: list, files, read, write with history, undo, create, check, url), lib/siteAgentTools.js (the
 * tools, in every 🎯 goal; no write after a web page was read), lib/goalAgent.js (the plan for a website change), lib/designerKevin.js,
 * routes/localSites.js (the preview), ext/promptdock/ptgoal.js (🌐 open the page). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "localSites.js")), T = require(path.join(ROOT, "lib", "siteAgentTools.js")).TOOLS;
const PROJ = "t440sites" + process.pid, PD = core.projDir(PROJ);
(async () => {
  try {
    check("list(): no websites yet", S.list(PROJ).length === 0);
    const c = S.create("Cafe Rosa", PROJ, { title: "Cafe Rosa" });
    check("create(): a new site - index.html + style.css in <project>/websites/Cafe Rosa/, its preview address", fs.existsSync(path.join(PD, "websites", "Cafe Rosa", "index.html")) && c.url === "/api/localsites/Cafe%20Rosa/index.html");
    check("check(): the new site is clean (title, one h1, lang, viewport)", S.check("Cafe Rosa", PROJ).ok === true, S.check("Cafe Rosa", PROJ));
    const r1 = S.read("Cafe Rosa", "index.html", PROJ);
    const w = S.write("Cafe Rosa", "index.html", r1.text.replace("<h1>Cafe Rosa</h1>", "<h1>Fresh bread daily</h1>").replace("<p>Welcome.</p>", '<p>Welcome.</p>\n    <img src="loaf.jpg">\n    <a href="menu.html">Menu</a>'), PROJ, { by: "Kevin" });
    check("write(): the file changed (lines counted), the old one kept in .history", w.lines.changed >= 2 && !w.created && fs.readdirSync(path.join(PD, "websites", "Cafe Rosa", ".history")).length === 1 && /Fresh bread daily/.test(S.read("Cafe Rosa", "index.html", PROJ).text), w);
    const ck = S.check("Cafe Rosa", PROJ);
    check("check(): finds the picture without alt text, the missing picture and the missing page", !ck.ok && ck.problems.some((p) => /without alt text/.test(p.what)) && ck.problems.some((p) => /missing file: loaf\.jpg/.test(p.what)) && ck.problems.some((p) => /missing file: menu\.html/.test(p.what)), ck.problems);
    S.write("Cafe Rosa", "menu.html", '<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>Menu</title></head><body><h1>Menu</h1><a href="index.html">Home</a></body></html>', PROJ);
    check("write(): a new page (created)", S.files("Cafe Rosa", PROJ).some((f) => f.file === "menu.html" && f.kind === "page"));
    check("undo(): the new page taken out again, then the index put back as it was", S.undo("Cafe Rosa", PROJ).undone === "the new file removed" && !S.files("Cafe Rosa", PROJ).some((f) => f.file === "menu.html")
      && S.undo("Cafe Rosa", PROJ).undone === "put back as it was" && /<h1>Cafe Rosa<\/h1>/.test(S.read("Cafe Rosa", "index.html", PROJ).text));
    let bad = 0; for (const f of ["../x.html", ".history/a", "/etc/passwd", "a/../../b.html"]) { try { S.read("Cafe Rosa", f, PROJ); } catch (e) { bad++; } }
    let badSite = 0; for (const s of ["../other", "", ".hidden"]) { try { S.files(s, PROJ); } catch (e) { badSite++; } }
    check("never outside the site or its project: ../, .history, absolute paths, odd site names refused", bad === 4 && badSite === 3);
    let bin = false; try { S.write("Cafe Rosa", "loaf.jpg", "x", PROJ); } catch (e) { bin = /not a text file/.test(e.message); }
    check("only text files are written (html / css / js / json / md / php …)", bin);
    const BD = S.builtDir("Shop440", PROJ); fs.mkdirSync(path.join(BD, "css"), { recursive: true }); fs.writeFileSync(path.join(PD, "sites", "Shop440", "site.json"), JSON.stringify({ name: "Shop440" }));
    fs.writeFileSync(path.join(BD, "index.html"), "<h1>Shop</h1>"); fs.writeFileSync(path.join(BD, "css", "site.css"), "body{}");
    const cp = S.create("Shop copy", PROJ, { from: "Shop440" });
    check("a website Build Me a Website made (sites/<name>/build - rebuilt from the editor's pages) is COPIED into websites/ to edit", cp.files.join() === "css/site.css,index.html" && /<h1>Shop<\/h1>/.test(S.read("Shop copy", "index.html", PROJ).text) && /api\/localsites\/Shop%20copy\/index\.html/.test(cp.url), cp);
    let nob = ""; try { S.create("X", PROJ, { from: "nope" }); } catch (e) { nob = e.message; } check("…a built website that is not there is said", /no built website "nope"/.test(nob), nob);
    // the tools (the current project = a temp one for this part)
    const p0 = core.getProject(); core.setProject ? core.setProject(PROJ) : null;
    if (core.getProject() === PROJ) {
      const ctx = {}; const lt = await T.site_list.run({}, ctx);
      check("site_list / site_write / site_check (tools): the site listed, written, checked - each said on the goal card (🌐)", lt.sites.some((x) => x.site === "Cafe Rosa")
        && (await T.site_write.run({ site: "Cafe Rosa", file: "about.html", text: "<!DOCTYPE html><html lang=\"en\"><head><meta name=\"viewport\" content=\"x\"><title>About</title></head><body><h1>About</h1></body></html>" }, ctx)).created
        && (await T.site_check.run({ site: "Cafe Rosa" }, ctx)).pages === 2 && lt.built.includes("Shop440") && ctx.appDone.some((l) => /^🌐 Cafe Rosa\/about\.html made/.test(l)) && ctx.appDone.some((l) => /checked: .* - preview \/api\/localsites\/Cafe%20Rosa\/index\.html/.test(l)), ctx.appDone);
      let refused = ""; try { await T.site_write.run({ site: "Cafe Rosa", file: "index.html", text: "x" }, { tainted: true }); } catch (e) { refused = e.message; }
      check("…after reading a web page the turn may not write the site", /read a web page - it may not change the website/.test(refused), refused);
      if (core.setProject) core.setProject(p0);
    } else console.log("NOTE: core.setProject not available - the tools part checked through lib/localSites.js only");
    const GA = require(path.join(ROOT, "lib", "goalAgent.js")), K = require(path.join(ROOT, "lib", "designerKevin.js"));
    const tools = GA.toolsFor({}), pm = GA.planMessages("update the cafe website's opening hours", tools)[0].content;
    check("every 🎯 goal has the site tools; the plan for a website change: site_list, site_read, site_edit / site_write, site_check - local copies only", ["site_list", "site_read", "site_write", "site_new", "site_check", "site_undo"].every((k) => tools[k])
      && /For a change to a WEBSITE[\s\S]*1\. site_list[\s\S]*2\. site_read[\s\S]*3\. site_edit[\s\S]*4\. site_check[\s\S]*never a live site/.test(pm));
    check("Kevin edits websites - the project's local copies; never a live site; asks for a copy when it is not there", /You also edit WEBSITES - the project's own local copies/.test(K.designBlock()) && /never change a live site on the internet/.test(K.designBlock()));
    const G = require(path.join(ROOT, "ext", "promptdock", "ptgoal.js"));
    check("the goal card: a site page's address becomes '🌐 open the page'", /<a href="\/api\/localsites\/Cafe%20Rosa\/index\.html" target="_blank" rel="noopener">🌐 open the page<\/a>/.test(G.linkPdf("checked - preview /api/localsites/Cafe%20Rosa/index.html")));
    // the preview route (a real express app on a free port): the page as it is, a .php page as text, dot paths refused
    const express = require("express"), app = express(); require(path.join(ROOT, "routes", "localSites.js")).mount(app);
    S.write("Cafe Rosa", "x.php", "<?php echo 1; ?>", PROJ); const p0b = core.getProject(); core.setProject(PROJ);
    const srv = app.listen(0), port = srv.address().port, get = async (u) => { const r = await fetch("http://127.0.0.1:" + port + u); return { st: r.status, ty: r.headers.get("content-type") || "", tx: await r.text() }; };
    const g1 = await get("/api/localsites/Cafe%20Rosa/index.html"), g2 = await get("/api/localsites/Cafe%20Rosa/x.php"), g3 = await get("/api/localsites/Cafe%20Rosa/.history/x"), g4 = await get("/api/localsites");
    srv.close(); core.setProject(p0b);
    check("routes: GET /api/localsites lists; …/<site>/<file> is the page; a .php page shown as text (not run); .history refused", g1.st === 200 && /text\/html/.test(g1.ty) && /<h1>Cafe Rosa<\/h1>/.test(g1.tx) && g2.st === 200 && /text\/plain/.test(g2.ty) && /<\?php/.test(g2.tx) && g3.st === 404 && JSON.parse(g4.tx).sites.some((x) => x.site === "Cafe Rosa"), [g1.st, g1.ty, g2.ty, g3.st, g4.tx.slice(0, 120)]);
    const R = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8"), A = fs.readFileSync(path.join(ROOT, "lib", "llmAgent.js"), "utf8");
    check("routes/localSites.js mounted from routes/index.js (not server.js); the chat's 🎛 tools include them", /require\("\.\/localSites"\)\.mount\(app\)/.test(R) && /o\.app \? SITE\(\)\.TOOLS : \{\}/.test(A) && !/localSites/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { fs.rmSync(PD, { recursive: true, force: true }); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
