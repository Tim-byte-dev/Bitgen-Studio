// bitGen Studio — lib/pageGuard.js (3.605.0, BG-A07): THE STUDIO'S PAGE RUNS ITS OWN SCRIPTS ONLY.
//   page(res, html)     the studio's page with a Content-Security-Policy: a script runs when it is a file of this server or carries this
//                       answer's own number (nonce); no handler written into markup (onerror=, onclick=) ever runs. So a name, a colour or an
//                       answer of a language model that reaches the page as markup is a picture at most, never a program
//   files(req, res, next)   what lies in a project (/outputs, /passets, /projrefs): an .svg or .html opened in its own tab is a program of
//                       the studio's own address - it gets a box without scripts; the browser does not guess other kinds
//   previews(app)       POST /api/preview-doc {html} -> {url}; GET /preview-doc/<id>: YOUR page in the 👁 / ▶ preview, which must run its
//                       scripts - at an address of its own, in a box that is not the studio (an <iframe srcdoc> would inherit the rule above)
"use strict";
const crypto = require("crypto"), DOCS = new Map(), KEEP = 24, MAX = 48 * 1024 * 1024;
const policy = (n) => `script-src 'self' 'nonce-${n}' 'unsafe-eval' 'wasm-unsafe-eval' blob:; script-src-attr 'none'; object-src 'none'; base-uri 'self'`;
/** unquoted and hex: also right where the page's own scripts hold "<script>" as text */
const sign = (html, n) => String(html).replace(/<script(?=[\s>])/g, "<script nonce=" + n);
function page(res, html) { const n = crypto.randomBytes(16).toString("hex"); res.set("Content-Security-Policy", policy(n)); res.type("html").send(sign(html, n)); }
const BOX = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; font-src data:";
function files(req, res, next) { let p = req.path; try { p = decodeURIComponent(p); } catch (e) { /* as it is */ } res.set("X-Content-Type-Options", "nosniff"); if (/\.(svgz?|x?html?|shtml|xml|xsl|mht(ml)?)$/i.test(p.replace(/[. ]+$/, ""))) res.set("Content-Security-Policy", BOX); next(); }
function previews(app) {
  const express = require("express");
  app.post("/api/preview-doc", express.json({ limit: MAX }), (req, res) => { const h = (req.body || {}).html; if (typeof h !== "string") return res.status(400).json({ error: "no page" }); const id = crypto.randomBytes(16).toString("hex"); DOCS.set(id, h); while (DOCS.size > KEEP) DOCS.delete(DOCS.keys().next().value); res.json({ url: "/preview-doc/" + id }); });
  app.get("/preview-doc/:id", (req, res) => { const h = DOCS.get(String(req.params.id)); if (h == null) return res.status(404).type("text").send("this preview is over - open it again"); res.set("Content-Security-Policy", "sandbox allow-scripts allow-forms allow-modals allow-popups"); res.set("Cache-Control", "no-store"); res.type("html").send(h); });
}
module.exports = { page, files, previews, policy, sign, BOX };
