// bitGen Studio — lib/characterShelf.js (3.419.0): 📖 A CHARACTER'S BOOKSHELF - links to stories / knowledge it (or Tim) keeps, and PDF
// "books" Tim adds; it reads what fits the talk.
// Tim (16 Dec, verbatim): "add a bookshelf to the character editor where the character can add links to stories/knowledge or user can add
// pdf "books""
//   characters/<id>/bitgen/books/shelf.json [{id, kind link | pdf, title, url, note, file, by tim | character, added, chars}] + <id>.txt
//   (the words: a PDF's text read in the page with pdf.js, a link's page read with 📥 - lib/webTools.js read) + <id>.pdf
//   list / addLink / addPdf / remove / setText / filePath
//   block(dir, question) -> the shelf's titles + the excerpts that fit the question best (keyword chunks) + the SHELF: rule
//   parse(reply) -> {text, add [{title, url}]} - the character's own SHELF: <title> | <https://…> lines (never shown)
// Pure (scripts/test-shelf419.js): chunks, best, parse, block.
"use strict";
const fs = require("fs");
const path = require("path");
const MAX_TEXT = 2000000, CHUNK = 700, EXCERPTS = 1600;

const shelfDir = (dir) => path.join(dir, "books");
const idOf = (now) => "b" + (+now || Date.now()).toString(36) + Math.floor(Math.random() * 1296).toString(36);
/** a text -> pieces of about CHUNK characters (on paragraph / sentence ends) */
function chunks(text) {
  const out = []; let cur = "";
  for (const para of String(text || "").replace(/\r/g, "").split(/\n\s*\n|(?<=[.!?])\s+/)) {
    const p = para.replace(/\s+/g, " ").trim(); if (!p) continue;
    if ((cur + " " + p).length > CHUNK && cur) { out.push(cur.trim()); cur = ""; }
    cur += " " + p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
/** the pieces that fit the question best -> [{title, text}] (keywords - lib/characterMind.js) */
function best(books, question, cap) {
  const kw = require("./characterMind").keywords, q = new Set(kw(question)); if (!q.size) return [];
  const hits = [];
  for (const b of books || []) for (const c of chunks(b.text)) { const s = kw(c).filter((w) => q.has(w)).length; if (s > 0) hits.push({ title: b.title, text: c, s }); }
  hits.sort((a, b) => b.s - a.s);
  const out = []; let left = cap || EXCERPTS;
  for (const h of hits) { if (left <= 0) break; const t = h.text.slice(0, left); out.push({ title: h.title, text: t }); left -= t.length; }
  return out;
}
/** the character's SHELF: lines -> {text, add} */
function parse(reply) {
  const add = [], keep = [];
  for (const l of String(reply || "").split(/\r?\n/)) {
    const m = /^\s*[*_`>•-]*\s*\**\s*SHELF\s*\**\s*:\s*(.+)$/i.exec(l);
    if (!m) { keep.push(l); continue; }
    const c = m[1].replace(/[*_`<>]+/g, "").split("|").map((x) => x.trim()), url = (c.find((x) => /^https?:\/\/\S+$/i.test(x)) || "");
    const title = c.find((x) => x && x !== url) || url;
    if (/^https:\/\//i.test(url)) add.push({ title: title.slice(0, 160), url: url.slice(0, 600) });
  }
  return { text: keep.join("\n").trim(), add };
}
/** the words for its system prompt */
function block(list, excerpts) {
  const L = (list || []).map((b) => `- ${b.title}${b.kind === "pdf" ? " (a book)" : b.url ? " (" + b.url + ")" : ""}${b.note ? " - " + b.note : ""}`);
  return "YOUR BOOKSHELF (what you have read or keep to read):\n" + (L.length ? L.slice(0, 30).join("\n") : "(empty)")
    + (excerpts && excerpts.length ? "\nFROM YOUR BOOKS (the parts that fit - use them, say where they are from):\n" + excerpts.map((e) => `[${e.title}] ${e.text}`).join("\n") : "")
    + "\nWhen you find a story or a page worth keeping (from a web search or this talk), end your answer with a line (never shown): SHELF: <title> | <https://address>";
}

/* ---- the files */
function list(dir) { try { return JSON.parse(fs.readFileSync(path.join(shelfDir(dir), "shelf.json"), "utf8")); } catch (e) { return []; } }
function save(dir, L) { fs.mkdirSync(shelfDir(dir), { recursive: true }); fs.writeFileSync(path.join(shelfDir(dir), "shelf.json"), JSON.stringify(L, null, 1)); return L; }
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
function textOf(dir, b) { try { return fs.readFileSync(path.join(shelfDir(dir), b.id + ".txt"), "utf8"); } catch (e) { return ""; } }
function setText(dir, id, text) {
  const L = list(dir), b = L.find((x) => x.id === id); if (!b) throw bad("not on the shelf", 404);
  const t = String(text || "").slice(0, MAX_TEXT); fs.mkdirSync(shelfDir(dir), { recursive: true }); fs.writeFileSync(path.join(shelfDir(dir), id + ".txt"), t);
  b.chars = t.length; save(dir, L); return b;
}
function addLink(dir, o, now) {
  const url = String((o && o.url) || "").trim(); if (!/^https?:\/\/\S+$/i.test(url)) throw bad("a link starts with https://");
  const L = list(dir); const had = L.find((x) => x.url === url); if (had) return had;
  const b = { id: idOf(now), kind: "link", title: String((o && o.title) || url).trim().slice(0, 160) || url, url, note: String((o && o.note) || "").trim().slice(0, 300), by: o && o.by === "character" ? "character" : "tim", added: new Date(+now || Date.now()).toISOString().slice(0, 10), chars: 0 };
  L.push(b); save(dir, L); return b;
}
function addPdf(dir, src, o, now) {
  if (!src || !fs.existsSync(src)) throw bad("no PDF came");
  const head = Buffer.alloc(5); const fd = fs.openSync(src, "r"); fs.readSync(fd, head, 0, 5, 0); fs.closeSync(fd);
  if (head.toString("latin1") !== "%PDF-") throw bad("that is not a PDF");
  const L = list(dir), b = { id: idOf(now), kind: "pdf", title: String((o && o.title) || "a book").replace(/\.pdf$/i, "").trim().slice(0, 160) || "a book", url: "", note: String((o && o.note) || "").trim().slice(0, 300), by: "tim", added: new Date(+now || Date.now()).toISOString().slice(0, 10), chars: 0, file: "" };
  fs.mkdirSync(shelfDir(dir), { recursive: true }); fs.copyFileSync(src, path.join(shelfDir(dir), b.id + ".pdf")); b.file = b.id + ".pdf";
  L.push(b); save(dir, L);
  if (o && o.text) setText(dir, b.id, o.text);
  return list(dir).find((x) => x.id === b.id);
}
function remove(dir, id) {
  const L = list(dir), b = L.find((x) => x.id === id); if (!b) throw bad("not on the shelf", 404);
  for (const f of [b.id + ".txt", b.id + ".pdf"]) { try { fs.unlinkSync(path.join(shelfDir(dir), f)); } catch (e) { /* none */ } }
  return save(dir, L.filter((x) => x.id !== id));
}
function filePath(dir, id) { const b = list(dir).find((x) => x.id === id); return b && b.file ? path.join(shelfDir(dir), path.basename(b.file)) : ""; }
/** 📥 a link's page read (lib/webTools.js - its filters apply) -> its text kept */
async function readLink(dir, id, reader) {
  const b = list(dir).find((x) => x.id === id); if (!b || !b.url) throw bad("not a link on the shelf", 404);
  const pg = await (reader || require("./webTools").read)(b.url);
  const t = [pg.title, pg.text].filter(Boolean).join("\n\n");
  if (!t.trim()) throw bad("the page had no words to read", 502);
  return setText(dir, id, t);
}
/** before a turn: the shelf block for this question */
function before(dir, question, found) {
  const L = list(dir); if (!L.length) return block([], []);
  if (Array.isArray(found)) return block(L, found);   // 3.429.0: the pieces lib/charMemory.js found (one index for everything)
  return block(L, best(L.map((b) => ({ title: b.title, text: textOf(dir, b) })).filter((b) => b.text), question, EXCERPTS));
}
/** after a turn: its SHELF: lines out of the reply, the links kept -> {text, added} */
function after(dir, reply, now) {
  const pr = parse(reply), added = [];
  for (const a of pr.add) { try { const had = list(dir).some((x) => x.url === a.url); const b = addLink(dir, Object.assign({ by: "character" }, a), now); if (!had) added.push(b); } catch (e) { /* not a link */ } }
  return { text: pr.text, added };
}
module.exports = { CHUNK, chunks, best, parse, block, list, addLink, addPdf, remove, setText, textOf, filePath, readLink, before, after, shelfDir };
