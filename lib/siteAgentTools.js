// lib/siteAgentTools.js - 3.440.0 🌐 THE PROJECT'S LOCAL WEBSITES AS TOOLS (Tim, 17 Dec: "we'll keep kevin to editing local websites in the
// project"). On with the app's actions (🎛 - every 🎯 goal, so Kevin's goals have them). The files are lib/localSites.js:
// <project>/websites/<site>/ only - nothing on the internet; every write keeps the file as it was (site_undo takes it back).
// A turn that has read a web page may not write (a page's words never change your site).
"use strict";
const S = () => require("./localSites");
const done = (ctx, t) => { (ctx.appDone = ctx.appDone || []).push("🌐 " + t); };

const TOOLS = {
  site_list: { risk: "app", about: "the project's LOCAL websites (folders in <project>/websites/) - or, with site, that site's files (pages, css, pictures)", args: { site: "a website's name (optional)" },
    async run(a) { return a.site ? { site: a.site, files: S().files(a.site) } : { sites: S().list(), built: S().built(), note: "a website to edit is a folder in the project's websites/ folder; site_new makes one - or copies one of 'built' (made by Build Me a Website, which rebuilds them) with from" }; } },
  site_read: { risk: "app", about: "read one text file of a local website (html, css, js, json, md, php …) - read it before you change it", args: { site: "the website", file: "its path in the site, e.g. index.html or css/style.css" },
    async run(a) { return S().read(a.site, a.file); } },
  site_write: { risk: "app", about: "write a WHOLE text file of a local website (the complete new content - read it first and change only what the brief asks); the old version is kept so it can be undone", args: { site: "the website", file: "its path", text: "the complete new content of the file" },
    async run(a, ctx) {
      if (ctx && ctx.tainted) throw new Error("this answer has read a web page - it may not change the website now (ask again without the web)");
      const r = S().write(a.site, a.file, a.text, undefined, { by: (ctx && ctx.who) || "" });
      done(ctx || {}, `${a.site}/${r.file} ${r.created ? "made" : r.unchanged ? "unchanged" : "changed (" + r.lines.changed + " lines)"}`);
      return r;
    } },
  site_new: { risk: "app", about: "make a NEW local website in the project (a folder with index.html + style.css to build on)", args: { site: "its name", title: "its title", from: "optional: a built website's name (site_list's built) to copy instead" },
    async run(a, ctx) { const r = S().create(a.site, undefined, { title: a.title, from: a.from }); done(ctx || {}, `a new website ${a.site}${a.from ? " (a copy of " + a.from + ")" : ""}: ${r.url}`); return r; } },
  site_check: { risk: "app", about: "CHECK a local website as a careful designer would: titles, one h1 a page, lang, viewport (phones), alt text, broken links and missing files; gives its preview address", args: { site: "the website" },
    async run(a, ctx) { const r = S().check(a.site); done(ctx || {}, `${a.site} checked: ${r.ok ? "no problems" : r.problems.length + " to look at"} - preview ${r.url}`); return r; } },
  site_undo: { risk: "app", about: "take back the LAST change made to a local website", args: { site: "the website" },
    async run(a, ctx) { const r = S().undo(a.site); done(ctx || {}, `${a.site}/${r.file}: ${r.undone}`); return r; } },
};
module.exports = { TOOLS };
