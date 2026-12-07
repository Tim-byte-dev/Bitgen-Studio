// 3.192.0: the Preview docker retired (its button, the CSS, the workspaces, the voice words) + its video tools in the preview
// dialog (static/lbtools.js), and ✨ New site / ＋ New page in the Web editor (lib/webCreate.js with a stand-in LLM on a scratch
// project; the panel + the file list that follows www). Pure - no server.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log("FAIL", m); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

(async () => {
  // ---- the Preview docker retired
  const IX = rd("static", "index.html");
  t(/#previewdock, #tPv \{ display: none !important; \}/.test(IX) && /<button id="tPv" hidden/.test(IX), "the Preview docker + its status-bar button are never shown");
  t(/<script src="\/static\/lbtools\.js"><\/script>/.test(IX) && IX.indexOf('<script src="/static/lbtools.js">') > IX.indexOf('<script src="/static/lbframe.js">'), "lbtools.js loaded after lbframe.js");
  const LT = require("../static/lbtools.js");
  t(LT.TOOLS.map((x) => x[2]).join() === "SeedVR2Panel,Dlss5Panel,RtxVfxPanel,RelayVsrPanel,FlowHmrPanel", "the five video tools");
  for (const [, , g, el] of LT.TOOLS) {
    const file = { SeedVR2Panel: "seedvr2panel", Dlss5Panel: "dlss5panel", RtxVfxPanel: "rtxvfxpanel", RelayVsrPanel: "relayvsrpanel", FlowHmrPanel: "flowhmrpanel" }[g];
    const src = rd("static", file + ".js");
    t(new RegExp("window\\." + g + " = ").test(src) && src.includes('"' + el + '"'), `${g} is window.${g} with #${el}`);
  }
  const WS = require("../static/workspaces.js");
  const basic = WS.plan("basic");
  t(basic.bottom.previewdock === "gone" && basic.bottom.promptdock === "open", "the Basic workspace: the prompt, no preview");
  t(!/"tPv"/.test(rd("static", "workspaces.js")) && !/previewdock/.test(rd("static", "voicechat.js")), "no preview button / docker left (3.193.0: the voice's 'preview' = the dialog)");

  // ---- ✨ New site / ＋ New page
  const WC = require("../lib/webCreate");
  let f = WC.parseFiles("Here:\nFILE: index.html\n```html\n<!DOCTYPE html><html><body><nav><a href=\"index.html\">Home</a></nav></body></html>\n```\n\n### css/style.css\n```css\nbody{}\n```\n```js js/main.js\nx()\n```\n**../evil.php**\n```php\n<?php\n```\n");
  t(f.map((x) => x.path).join() === "index.html,css/style.css,js/main.js", "parseFiles: FILE:, ###, a fence name; '..' refused " + JSON.stringify(f.map((x) => x.path)));
  t(WC.cleanPath("/www/about.html") === "about.html" && WC.cleanPath("C:/x.html") === "" && WC.cleanPath("a.exe") === "", "cleanPath");
  t(WC.pageName("", "please add an FAQ page about delivery") === "faq.html" && WC.pageName("Our Menu") === "our-menu.html", "pageName");
  let n = WC.addNav('<nav class="m"><ul>\n  <li><a class="x active" href="index.html">Home</a></li>\n</ul></nav>', "faq.html", "Faq");
  t(n.added && /<li><a href="faq\.html" class="x">Faq<\/a><\/li>\s*<\/ul>/.test(n.html), "addNav into a <ul> " + n.html);
  t(!WC.addNav(n.html, "faq.html", "Faq").added, "addNav: already linked = nothing");
  n = WC.addNav('<nav><a href="index.html">Home</a></nav>', "about.html", "About");
  t(n.added && /<a href="index\.html">Home<\/a>\s*<a href="about\.html">About<\/a>\s*<\/nav>/.test(n.html), "addNav: bare links");
  t(!WC.addNav("<div>no nav</div>", "a.html", "A").added, "no <nav> = nothing");

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "t3192-"));
  const WP = require("../lib/webProject");
  WP.setProjectDir(() => tmp);
  const page = (title, extra) => `<!DOCTYPE html>\n<html><head><title>${title}</title><link rel="stylesheet" href="css/style.css"></head><body><nav><a href="index.html">Home</a>${extra || ""}</nav><main>${title}</main></body></html>`;
  let asked = null;
  WC.setComplete(async (o) => { asked = o; return { ok: true, text: "FILE: index.html\n```html\n" + page("Bakery") + "\n```\nFILE: breads.html\n```html\n" + page("Breads") + "\n```\nFILE: css/style.css\n```css\nbody{color:#333}\n```\nFILE: inc/config.php\n```php\n<?php $x=1;\n```\n" }; });
  let r = await WC.create({ kind: "site", ask: "a bakery in Fremantle" });
  t(r.files.map((x) => x.path + ":" + x.was).join() === "index.html:replaced,breads.html:new,css/style.css:replaced", "a new site: its files written (inc/config.php never) " + JSON.stringify(r.files));
  t(/bakery in Fremantle/.test(asked.messages[1].content) && /FILE: <path>/.test(asked.messages[0].content), "the LLM is asked for files");
  const www = path.join(tmp, "www");
  t(fs.readFileSync(path.join(www, "index.html"), "utf8").includes("<main>Bakery</main>") && !fs.existsSync(path.join(www, "inc", "config.php")), "index.html is the LLM's");
  t(!fs.existsSync(path.join(www, "about.html")) && !fs.existsSync(path.join(www, "contact.html")) && fs.existsSync(path.join(www, "404.html")), "a fresh site: the starter's sample pages to web/trash, its 404 kept");
  t(fs.readdirSync(path.join(tmp, "web", "trash")).some((x) => /index\.html$/.test(x)), "the replaced index.html is kept in web/trash");
  t(r.open === "index.html", "it opens index.html");
  WC.setComplete(async (o) => { asked = o; return { ok: true, text: "Sure!\n\n```html\n" + page("FAQ", '<a href="faq.html">FAQ</a>') + "\n```" }; });
  r = await WC.create({ kind: "page", ask: "an FAQ page about delivery and returns" });
  t(r.files.length === 1 && r.files[0].path === "faq.html" && r.files[0].was === "new" && r.open === "faq.html", "a new page: faq.html " + JSON.stringify(r));
  t(/<main>Bakery<\/main>/.test(asked.messages[1].content) && /body\{color:#333\}/.test(asked.messages[1].content), "the page is asked to match index.html + the stylesheet");
  t(r.linked.sort().join() === "404.html,breads.html,index.html" && /href="faq\.html">Faq<\/a>/.test(fs.readFileSync(path.join(www, "breads.html"), "utf8")), "the other pages' menus link to it " + JSON.stringify(r.linked));
  WC.setComplete(async () => ({ ok: true, text: "I cannot do that." }));
  let e = null; try { await WC.create({ kind: "site", ask: "x" }); } catch (x) { e = x; }
  t(e && e.status === 502 && /no files/.test(e.message), "an answer without files refused");
  WC.setComplete(async () => ({ ok: true, text: "FILE: a.html\n```html\n<div>half</div>\n```" }));
  e = null; try { await WC.create({ kind: "site", ask: "x" }); } catch (x) { e = x; }
  t(e && /only part of a\.html/.test(e.message), "half a page refused");
  fs.rmSync(tmp, { recursive: true, force: true });
  const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), "t3192b-"));
  WP.setProjectDir(() => tmp2);
  e = null; try { await WC.create({ kind: "page", ask: "an about page" }); } catch (x) { e = x; }
  t(e && e.status === 404 && /no website yet/.test(e.message), "a page needs a site first");
  fs.rmSync(tmp2, { recursive: true, force: true });

  // the wiring
  t(/app\.post\("\/api\/web\/ai\/create"/.test(rd("routes", "webEditor.js")) && !/webCreate/.test(rd("misc", "server.js")), "the route (routes/webEditor.js)");
  const AI = rd("ext", "webdock", "wbai.js") + rd("static", "webprompt.js");   // 3.240.0: the panel is the shared prompt
  t(/\["page", "＋ New page"\], \["site", "🌐 New site"\]/.test(AI) && /\/api\/web\/ai\/create/.test(AI) && /H3Web\.refresh\(\)/.test(AI) && /H3Web\.open\(p\)/.test(AI), "the AI panel: the modes, the call, refresh + open");
  t(/setInterval\(watchWww, 5000\)/.test(rd("ext", "webdock", "webdock.js")), "the file list follows www");

  console.log(`test-3192: ${ok} ok, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
