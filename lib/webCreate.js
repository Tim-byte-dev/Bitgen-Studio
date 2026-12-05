"use strict";
/**
 * bitGen Studio — lib/webCreate.js (3.192.0): ✨ THE WEB EDITOR'S LLM MAKES FILES - a whole site, or one new page.
 *
 * Tim (verbatim): "can i ask qwen 4 to create a website and it creates the files and our web editor is updated?" -> (my
 * suggestion: "a ✨ Create in the Web editor's AI panel … the LLM writes the files straight into www, the file list
 * refreshes, index.html opens; an About page = just that page, linked from the menu of the others; anything already
 * there kept in web/trash") -> "build your suggestion".
 *
 *   create({ask, kind: "site" | "page", name})   the LLM (Settings ▸ LLM - Qwen 4 or any) writes the files; each goes into
 *       the project's www folder (lib/webProject.write) - one already there is moved to web/trash first (never lost);
 *       inc/config.php is never written. A page: its <nav> link is added to every other page's first <nav> (no LLM).
 *       -> {files: [{path, was: "new" | "replaced"}], open (the page to open), linked: [pages whose nav got the link], notes}
 *   parseFiles(text)  the answer -> [{path, text}] (pure): each code block named by the line just above it
 *                     ("FILE: about.html", "### about.html", "**css/style.css**", "`js/main.js`") or by its fence
 *                     ("```html about.html")
 *   addNav(html, href, label)  a link into the page's first <nav> (pure; none when it already links there)
 *   pageName(name, ask)        "about" / "About us" -> "about-us.html" (pure)
 */
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
let completeFn = null;
function setComplete(f) { completeFn = f; }   // tests
const W = () => require("./webProject");
const EXT = /\.(html?|css|m?js|json|php|svg|txt|xml|md)$/i;
const MAX_FILES = 16;
const NEVER = /^inc\/config\.php$/i;

function cleanPath(p) {
  let s = String(p || "").trim().replace(/\\/g, "/").replace(/^\.?\/+/, "").replace(/^www\//i, "");
  if (!s || s.length > 120 || /(^|\/)\.\.?(\/|$)/.test(s) || /^[a-z]+:/i.test(s) || !EXT.test(s) || !/^[\w][\w./ -]*$/.test(s)) return "";
  return s;
}
function parseFiles(text) {
  const t = String(text || ""), out = [], seen = new Set();
  const re = /```([^\n`]*)\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(t))) {
    const info = m[1].trim(), before = t.slice(Math.max(0, m.index - 300), m.index).split("\n").map((l) => l.trim()).filter(Boolean).slice(-2);
    let p = "";
    const fromFence = info.split(/\s+/).find((w) => EXT.test(w.replace(/^(title|file(name)?)=/i, "").replace(/["']/g, "")));
    if (fromFence) p = fromFence.replace(/^(title|file(name)?)=/i, "").replace(/["']/g, "");
    for (let i = before.length - 1; !p && i >= 0; i--) {
      const hit = before[i].match(/([\w./-]+\.(?:html?|css|m?js|json|php|svg|txt|xml|md))\b/i);
      if (hit) p = hit[1];
    }
    p = cleanPath(p);
    if (!p || seen.has(p.toLowerCase())) continue;
    seen.add(p.toLowerCase());
    out.push({ path: p, text: m[2].replace(/\s+$/, "") + "\n" });
  }
  return out;
}
const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function addNav(html, href, label) {
  const h = String(html || "");
  const m = h.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/i);
  if (!m) return { html: h, added: false };
  const esc = String(href).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp("href=[\"'](\\./)?" + esc + "[\"'#?]", "i").test(m[1])) return { html: h, added: false };
  const inner = m[1];
  // the same shape as the links there: inside a <ul> -> an <li>, else a bare <a> with the first link's class
  const firstA = inner.match(/<a\b([^>]*)>/i), cls = firstA && (firstA[1].match(/class=["'][^"']*["']/i) || [""])[0];
  const link = `<a href="${escHtml(href)}"${cls ? " " + cls.replace(/\bactive\b/, "").replace(/\s+"/, '"').replace(/class="\s*"/, "") : ""}>${escHtml(label)}</a>`;
  let next;
  if (/<\/ul>/i.test(inner)) next = inner.replace(/(\s*)<\/ul>(?![\s\S]*<\/ul>)/i, `$1  <li>${link}</li>$1</ul>`);
  else next = inner.replace(/(\s*)$/, (ws) => `\n      ${link}${ws || "\n    "}`);
  const start = m.index + m[0].indexOf(m[1]);
  return { html: h.slice(0, start) + next + h.slice(start + inner.length), added: true };
}
function pageName(name, ask) {
  let n = String(name || "").trim();
  if (!n) { const mm = String(ask || "").match(/\b(?:an?|the)\s+([\w -]{2,30}?)\s+page\b/i); n = mm ? mm[1] : "new page"; }
  const slug = n.toLowerCase().replace(/\.html?$/, "").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "page";
  return slug + ".html";
}
const titleOf = (file) => file.replace(/\.html?$/, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const RULES_SITE = `You build a small, complete website for bitGen Studio's web editor. Write every file it needs:
index.html plus the other pages the user asks for (at most 6 pages), css/style.css (one shared sheet), and js/main.js only if
something needs script. Every page: <!DOCTYPE html>, <meta charset="utf-8">, a viewport meta, a <title>, <link rel="stylesheet"
href="css/style.css">, the SAME <nav> with links to every page (relative hrefs like about.html), a header, a main and a footer.
Real, specific words for the business - no lorem ipsum. Modern, responsive CSS (flex / grid, a mobile menu that works without
a framework). No external URLs, CDNs or fonts that need the internet. Pictures: only the files listed under images/ (if none fit,
use a CSS gradient block instead of a picture). Answer with each file as ONE line "FILE: <path>" followed by ONE code block with
the whole file - nothing else between the files, no explanations.`;
const RULES_PAGE = `You add ONE new page to an existing website made with bitGen Studio's web editor. Match the site exactly: the
same <head> (its stylesheet links), the same <nav> (with a link to the new page added), the same header and footer markup and the
same classes as the page you are shown. Real, specific words - no lorem ipsum. No external URLs. Pictures: only the files listed
under images/. Answer with ONE line "FILE: <path>" followed by ONE code block with the whole page - no explanations.`;

async function create(o) {
  const x = o || {};
  const ask = String(x.ask || "").trim();
  if (!ask) throw bad("say what the site (or the page) is for");
  const kind = x.kind === "page" ? "page" : "site";
  const P = W();
  let fresh = false;
  if (!P.has()) {
    if (kind === "page") throw bad("this project has no website yet - make one first (✨ New site, or 🌐 Make the www folder)", 404);
    P.create(); fresh = true;                              // the folders (+ the starter, whose pages the new site replaces)
  }
  const files = P.tree().files.filter((f) => !f.dir);
  const list = files.map((f) => f.path).slice(0, 300);
  const pics = list.filter((p) => /^images\//i.test(p) && /\.(png|jpe?g|webp|gif|svg)$/i.test(p));
  const llm = completeFn || ((y) => require("./llmChat").complete(require("./core"), y));
  let user, target = "";
  if (kind === "page") {
    target = pageName(x.name, ask);
    let model = "";
    const base = list.find((p) => /^index\.html?$/i.test(p)) || list.find((p) => /\.html?$/i.test(p));
    if (base) { try { model = P.read(base).text.slice(0, 14000); } catch (e) { model = ""; } }
    let css = ""; try { css = P.read("css/style.css").text.slice(0, 6000); } catch (e) { css = ""; }
    user = `The new page: ${target}\nWhat it is for: ${ask.slice(0, 3000)}\nThe site's pictures: ${pics.join(", ") || "(none)"}\nThe site's pages: ${list.filter((p) => /\.html?$/i.test(p)).join(", ")}\n\n`
      + (model ? `A page of the site to match (${base}):\n\`\`\`html\n${model}\n\`\`\`\n` : "") + (css ? `\nIts stylesheet (css/style.css):\n\`\`\`css\n${css}\n\`\`\`\n` : "");
  } else {
    user = `What the website is for: ${ask.slice(0, 4000)}\nThe pictures already in the site: ${pics.join(", ") || "(none)"}`;
  }
  const r = await llm({ messages: [{ role: "system", content: kind === "page" ? RULES_PAGE : RULES_SITE }, { role: "user", content: user }],
    temperature: 0.4, max_tokens: kind === "page" ? 12000 : 32000 });
  if (!r || !r.ok) throw bad("the LLM did not answer" + (r && r.error ? ": " + r.error : ""), 502);
  let got = parseFiles(r.text);
  if (kind === "page") {
    // one page: the file asked for (a differently named answer is taken as it)
    let pg = got.find((f) => f.path.toLowerCase() === target) || got.find((f) => /\.html?$/i.test(f.path));
    if (!pg) {   // a page answered without its name: the biggest code block that is a page
      const blocks = [...String(r.text || "").matchAll(/```[^\n`]*\n([\s\S]*?)```/g)].map((m) => m[1]).filter((b) => /<html[\s>]|<!doctype/i.test(b));
      if (blocks.length) pg = { text: blocks.sort((p1, p2) => p2.length - p1.length)[0].replace(/\s+$/, "") + "\n" };
    }
    got = pg ? [{ path: target, text: pg.text }] : [];
  }
  got = got.filter((f) => !NEVER.test(f.path)).slice(0, MAX_FILES);
  if (!got.length) throw bad("the LLM's answer had no files in it - ask again, or say it more plainly (a smaller model may need fewer pages)", 502);
  if (got.some((f) => /\.html?$/i.test(f.path) && !/<html[\s>]|<body[\s>]|<!doctype/i.test(f.text))) {
    const badOne = got.find((f) => /\.html?$/i.test(f.path) && !/<html[\s>]|<body[\s>]|<!doctype/i.test(f.text));
    throw bad(`the LLM sent back only part of ${badOne.path} - ask again`, 502);
  }
  const have = new Set(list.map((p) => p.toLowerCase()));
  const out = [], notes = [];
  for (const f of got) {
    const was = have.has(f.path.toLowerCase()) ? "replaced" : "new";
    if (was === "replaced") P.remove(f.path);              // the old one into web/trash - never lost
    P.write(f.path, f.text);
    out.push({ path: f.path, was });
  }
  // a brand-new www: the starter's sample pages the LLM did not write go to web/trash (its 404 page stays)
  if (fresh) {
    const wrote = new Set(out.map((f) => f.path.toLowerCase()));
    for (const f of P.tree().files.filter((y) => !y.dir && /\.html?$/i.test(y.path) && !/^404\.html$/i.test(y.path) && !wrote.has(y.path.toLowerCase()))) {
      try { P.remove(f.path); notes.push(`the starter's ${f.path} put in web/trash`); } catch (e) { /* kept */ }
    }
  }
  const linked = [];
  if (kind === "page") {
    const label = titleOf(target);
    for (const p of P.tree().files.filter((f) => !f.dir && /\.html?$/i.test(f.path) && f.path.toLowerCase() !== target).map((f) => f.path)) {
      try {
        const cur = P.read(p), n = addNav(cur.text, target, label);
        if (n.added) { P.write(p, n.html, cur.mtime); linked.push(p); }
      } catch (e) { notes.push(`${p}: ${e.message}`); }
    }
  }
  const htmls = out.filter((f) => /\.html?$/i.test(f.path)).map((f) => f.path);
  return { kind, files: out, open: kind === "page" ? target : (htmls.find((p) => /^index\.html?$/i.test(p)) || htmls[0] || out[0].path), linked, notes,
    trashed: out.filter((f) => f.was === "replaced").length };
}

module.exports = { create, parseFiles, addNav, pageName, cleanPath, setComplete, MAX_FILES };
