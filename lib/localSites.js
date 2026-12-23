// lib/localSites.js - 3.440.0 🌐 THE PROJECT'S LOCAL WEBSITES (Tim, 17 Dec: "we'll keep kevin to editing local websites in the project").
// A website Kevin may edit is a folder in the project: <project>/websites/<site>/ (index.html, pages, css, js, pictures). Nothing on the
// internet is touched - you put a copy of a site there (or Kevin starts a new one), he edits it, you look at it and publish it yourself.
//
//   list(project)                          the sites: [{site, files, pages, updated}]
//   files(site, project)                   its files: [{file, size, kind}] (no .history)
//   read(site, file, project)              a text file (html / css / js / json / md / txt / svg / php), at most READ_MAX characters
//   write(site, file, text, project, o)    writes it; the file as it was is kept in .history/<time>/<file> first, so every change can be
//                                          taken back (undo); -> {file, created, lines: {before, after, changed}}
//   undo(site, project)                    the last change put back (from .history)
//   create(site, project, {title})         a new site with a plain index.html + style.css
//   check(site, project)                   what a careful designer looks at: every page has a <title>, one <h1>, a lang, a viewport, its
//                                          pictures and links are there (no broken local link / missing picture), alt text on pictures
//                                          -> {ok, pages, problems: [{file, what}], url}
//   url(site, file)                        the preview address: /api/localsites/<site>/<file> (served by routes/localSites.js - static files only;
//                                          a .php page is shown as its source, not run)
"use strict";
const fs = require("fs");
const path = require("path");

const READ_MAX = 60000, WRITE_MAX = 400000, KEEP_HISTORY = 40;
const TEXT = /\.(html?|css|js|mjs|json|md|txt|svg|xml|php|ts)$/i, PAGE = /\.html?$/i, PIC = /\.(png|jpe?g|webp|gif|svg|avif|ico)$/i;
const SITE = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,60}$/;

function core() { return require("./core"); }
function base(project) { return path.join(core().projDir(project || core().getProject()), "websites"); }
function siteDir(site, project) {
  const s = String(site || "").trim();
  if (!SITE.test(s) || s.includes("..")) throw Object.assign(new Error(`"${s}" is not a website name (letters, digits, space, . _ -)`), { status: 400 });
  return path.join(base(project), s);
}
/** a file inside the site - never outside it, never in .history */
function fileIn(dir, file) {
  const rel = String(file || "").replace(/\\/g, "/").replace(/^\/+/, "");
  if (!rel || rel.split("/").some((p) => p === ".." || p === ".history" || p.startsWith("."))) throw Object.assign(new Error(`"${file}" is not a file of the site`), { status: 400 });
  const f = path.resolve(dir, rel);
  if (!f.startsWith(path.resolve(dir) + path.sep)) throw Object.assign(new Error(`"${file}" is outside the site`), { status: 400 });
  return { f, rel };
}
function walk(dir, rel, out) {
  let L = []; try { L = fs.readdirSync(path.join(dir, rel), { withFileTypes: true }); } catch (e) { return out; }
  for (const e of L) {
    if (e.name.startsWith(".")) continue;
    const r = rel ? rel + "/" + e.name : e.name;
    if (e.isDirectory()) walk(dir, r, out);
    else if (out.length < 2000) { let size = 0; try { size = fs.statSync(path.join(dir, r)).size; } catch (er) { size = 0; } out.push({ file: r, size, kind: PAGE.test(r) ? "page" : PIC.test(r) ? "picture" : TEXT.test(r) ? "text" : "other" }); }
  }
  return out;
}
function list(project) {
  let L = []; try { L = fs.readdirSync(base(project), { withFileTypes: true }); } catch (e) { return []; }
  return L.filter((e) => e.isDirectory() && SITE.test(e.name)).map((e) => {
    const d = path.join(base(project), e.name), F = walk(d, "", []);
    let updated = 0; for (const x of F) { try { updated = Math.max(updated, fs.statSync(path.join(d, x.file)).mtimeMs); } catch (er) { /* fine */ } }
    return { site: e.name, files: F.length, pages: F.filter((x) => x.kind === "page").map((x) => x.file), updated, url: url(e.name, F.some((x) => x.file === "index.html") ? "index.html" : "") };
  });
}
function files(site, project) {
  const d = siteDir(site, project); if (!fs.existsSync(d)) throw Object.assign(new Error(`there is no website "${site}" in the project (websites/)`), { status: 404 });
  return walk(d, "", []);
}
const PART = 9000;           // 3.528.0: what a model gets of a file at a time (it was cut to 6000 characters without a word, and the whole page then written from that)
function read(site, file, project) {
  const d = siteDir(site, project), { f, rel } = fileIn(d, file);
  if (!fs.existsSync(f)) throw Object.assign(new Error(`${site} has no file "${rel}"`), { status: 404 });
  if (!TEXT.test(rel)) throw Object.assign(new Error(`"${rel}" is not a text file`), { status: 400 });
  const t = fs.readFileSync(f, "utf8");
  return { site, file: rel, text: t.slice(0, READ_MAX), cut: t.length > READ_MAX, size: t.length };
}
/** 3.528.0: a part of a text file, whole lines, from line `from` (1-based), at most PART characters -> {text, from, to, lines, more} */
function part(site, file, from, project) {
  const d = siteDir(site, project), { f, rel } = fileIn(d, file);
  if (!fs.existsSync(f)) throw Object.assign(new Error(`${site} has no file "${rel}"`), { status: 404 });
  if (!TEXT.test(rel)) throw Object.assign(new Error(`"${rel}" is not a text file`), { status: 400 });
  const all = fs.readFileSync(f, "utf8"), L = all.split(/\r?\n/), a = Math.max(1, Math.min(L.length, parseInt(from, 10) || 1)), out = []; let n = 0, i = a - 1;
  for (; i < L.length; i++) { if (out.length && n + L[i].length + 1 > PART) break; out.push(L[i].slice(0, PART)); n += L[i].length + 1; }
  return { site, file: rel, text: out.join("\n"), from: a, to: a + out.length - 1, lines: L.length, more: i < L.length, size: all.length };
}
/** 3.528.0: change ONE part of a file: the exact old text -> the new (found once, or all) - the way to change a page without writing all of it again */
function edit(site, file, oldText, newText, project, o) {
  const d = siteDir(site, project), { f, rel } = fileIn(d, file);
  if (!fs.existsSync(f)) throw Object.assign(new Error(`${site} has no file "${rel}"`), { status: 404 });
  if (!TEXT.test(rel)) throw Object.assign(new Error(`"${rel}" is not a text file`), { status: 400 });
  const cur = fs.readFileSync(f, "utf8"), crlf = /\r\n/.test(cur), nl = (t) => { const s = String(t == null ? "" : t).replace(/\r\n/g, "\n"); return crlf ? s.replace(/\n/g, "\r\n") : s; };
  const a = nl(oldText), b = nl(newText); if (!a.trim()) throw Object.assign(new Error("say the exact text to replace (old)"), { status: 400 });
  const n = cur.split(a).length - 1;
  if (!n) throw Object.assign(new Error(`that exact text is not in "${rel}" - site_read it again and copy the text exactly`), { status: 400 });
  if (n > 1 && !(o && o.all)) throw Object.assign(new Error(`that text is in "${rel}" ${n} times - give more of the text round it, or all: true`), { status: 400 });
  return Object.assign(write(site, file, cur.split(a).join(b), project, o), { replaced: n });
}
let lastStamp = 0;
/** a folder name that sorts in the order the changes were made (milliseconds, never the same twice) */
const stamp = () => { const t = Math.max(Date.now(), lastStamp + 1); lastStamp = t; return new Date(t).toISOString().replace(/[:.]/g, "-").slice(0, 23); };
function write(site, file, text, project, o) {
  const d = siteDir(site, project), { f, rel } = fileIn(d, file), t = String(text == null ? "" : text);
  if (!fs.existsSync(d)) throw Object.assign(new Error(`there is no website "${site}" in the project - make it first`), { status: 404 });
  if (!TEXT.test(rel)) throw Object.assign(new Error(`"${rel}" is not a text file Kevin may write`), { status: 400 });
  if (t.length > WRITE_MAX) throw Object.assign(new Error(`"${rel}" would be too big (${t.length} characters)`), { status: 400 });
  const had = fs.existsSync(f), before = had ? fs.readFileSync(f, "utf8") : "";
  if (had && before === t) return { site, file: rel, created: false, unchanged: true, lines: { before: before.split("\n").length, after: before.split("\n").length, changed: 0 } };
  // the file as it was, kept first (a new file is recorded as new - undo deletes it)
  const H = path.join(d, ".history", stamp());
  fs.mkdirSync(H, { recursive: true });
  fs.writeFileSync(path.join(H, "change.json"), JSON.stringify({ file: rel, created: !had, at: Date.now(), by: (o && o.by) || "" }));
  if (had) fs.writeFileSync(path.join(H, "before"), before);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, t);
  prune(d);
  const a = before.split("\n"), b = t.split("\n"), set = new Set(a);
  return { site, file: rel, created: !had, lines: { before: had ? a.length : 0, after: b.length, changed: b.filter((l) => !set.has(l)).length + Math.max(0, a.length - b.length) }, url: PAGE.test(rel) ? url(site, rel) : "" };
}
function history(d) { try { return fs.readdirSync(path.join(d, ".history")).sort(); } catch (e) { return []; } }
function prune(d) { const H = history(d); for (const h of H.slice(0, Math.max(0, H.length - KEEP_HISTORY))) fs.rmSync(path.join(d, ".history", h), { recursive: true, force: true }); }
/** 3.441.0: the files changed since a moment (a goal's start) - [{site, file, at, created}], oldest first (lib/selfReview.js) */
function changedSince(t, project) {
  const out = [];
  for (const s of list(project)) {
    const d = siteDir(s.site, project);
    for (const h of history(d)) { try { const c = JSON.parse(fs.readFileSync(path.join(d, ".history", h, "change.json"), "utf8")); if (c.at >= (+t || 0)) out.push({ site: s.site, file: c.file, at: c.at, created: !!c.created }); } catch (e) { /* skip */ } }
  }
  return out.sort((a, b) => a.at - b.at);
}
function undo(site, project) {
  const d = siteDir(site, project), H = history(d), last = H[H.length - 1];
  if (!last) throw Object.assign(new Error(`nothing to undo in ${site}`), { status: 409 });
  const hd = path.join(d, ".history", last), c = JSON.parse(fs.readFileSync(path.join(hd, "change.json"), "utf8")), { f } = fileIn(d, c.file);
  if (c.created) fs.rmSync(f, { force: true }); else fs.writeFileSync(f, fs.readFileSync(path.join(hd, "before"), "utf8"));
  fs.rmSync(hd, { recursive: true, force: true });
  return { site, file: c.file, undone: c.created ? "the new file removed" : "put back as it was", left: H.length - 1 };
}
function create(site, project, o) {
  const d = siteDir(site, project); if (fs.existsSync(d)) throw Object.assign(new Error(`a website "${site}" is already in the project`), { status: 409 });
  if (o && o.from) return copyBuilt(site, project, o.from, d);
  const title = String((o && o.title) || site).replace(/[<>&"]/g, "").slice(0, 80);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, "index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${title}</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <header><h1>${title}</h1></header>\n  <main>\n    <p>Welcome.</p>\n  </main>\n</body>\n</html>\n`);
  fs.writeFileSync(path.join(d, "style.css"), "body { margin: 0; font-family: system-ui, sans-serif; line-height: 1.5; color: #222; }\nheader, main { max-width: 960px; margin: 0 auto; padding: 16px; }\n");
  return { site, files: ["index.html", "style.css"], url: url(site, "index.html") };
}
/** the websites 🌐 Build Me a Website made from the editor's pages (lib/siteBuild.js - <project>/sites/<name>/build): they are REBUILT from
 *  the editor's pages, so Kevin edits a copy of one here (create(site, project, {from})) */
function built(project) { try { return require("./siteBuild").list().map((m) => m.name).filter((n) => fs.existsSync(builtDir(n, project))); } catch (e) { return []; } }
function builtDir(name, project) { return path.join(core().projDir(project || core().getProject()), "sites", String(name || ""), "build"); }
function copyBuilt(site, project, from, d) {
  const src = builtDir(from, project);
  if (!/^[^\\/]{1,60}$/.test(String(from)) || !fs.existsSync(src)) throw Object.assign(new Error(`no built website "${from}" (build it first in 🌐 Build Me a Website)`), { status: 404 });
  fs.cpSync(src, d, { recursive: true });
  const F = files(site, project);
  return { site, from, files: F.map((x) => x.file), url: url(site, F.some((x) => x.file === "index.html") ? "index.html" : (F.find((x) => x.kind === "page") || {}).file || "") };
}
function url(site, file) { return "/api/localsites/" + encodeURIComponent(site) + "/" + String(file || "").split("/").map(encodeURIComponent).join("/"); }

/** a designer's look over the pages (pure apart from reading the files) */
function check(site, project) {
  const d = siteDir(site, project), F = files(site, project), have = new Set(F.map((x) => x.file)), problems = [];
  const pages = F.filter((x) => x.kind === "page");
  for (const p of pages) {
    let h = ""; try { h = fs.readFileSync(path.join(d, p.file), "utf8"); } catch (e) { continue; }
    const say = (what) => problems.push({ file: p.file, what });
    if (!/<title>[^<]+<\/title>/i.test(h)) say("no <title>");
    const h1 = (h.match(/<h1[\s>]/gi) || []).length; if (h1 !== 1) say(h1 ? `${h1} <h1> headings (one is clearer)` : "no <h1> heading");
    if (!/<html[^>]*\slang=/i.test(h)) say("no lang on <html>");
    if (!/name=["']viewport["']/i.test(h)) say("no viewport (it will not fit a phone)");
    for (const m of h.matchAll(/<img\b[^>]*>/gi)) if (!/\salt=/i.test(m[0])) say("a picture without alt text: " + m[0].slice(0, 80));
    const dir = path.posix.dirname(p.file);
    for (const m of h.matchAll(/\s(?:href|src)=["']([^"'#?]+)[^"']*["']/gi)) {
      let u = m[1].trim().replace(/&amp;/g, "&"); try { u = decodeURIComponent(u); } catch (e) { /* as written */ } if (!u || /^(?:[a-z]+:|\/\/|mailto:|tel:|javascript:|data:)/i.test(u)) continue;
      const t = path.posix.normalize(u.startsWith("/") ? u.slice(1) : (dir === "." ? u : dir + "/" + u)).replace(/\/$/, "/index.html");
      if (!have.has(t) && !have.has(t + "/index.html") && !have.has(t.replace(/\/$/, ""))) say(`a broken link / missing file: ${u}`);
    }
  }
  return { ok: !problems.length, site, pages: pages.length, problems: problems.slice(0, 40), url: url(site, have.has("index.html") ? "index.html" : (pages[0] && pages[0].file) || "") };
}

module.exports = { PART, part, edit, built, builtDir, changedSince, READ_MAX, base, siteDir, list, files, read, write, undo, create, check, url };
