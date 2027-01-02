// bitGen Studio — lib/bookTxn.js (3.605.0): THE BOOKS AND THE STOCK CHANGE TOGETHER, OR NOT AT ALL.
//
// An audit Tim had made (2 Jan 2027, BG-A03 "Make Accounts and Inventory transactions recoverable"), proved by cutting the power at every step:
// a sale is written in two files - accounting/<biz>/books.json, then inventory.json - and a stop between them left the sale in the books and
// the goods on the shelf for good. An error half-way (the second posting of a stocktake, a full disk) did the same without any stop.
//
//   tx(fn)        all read() / write() of fn go together: nothing is on the disk until fn is through; fn throws = nothing has happened.
//                 One inside another is one. fn is not async (the whole of Accounts and Inventory is not)
//   read(file) -> text | null; exists(file); write(file, text)
//   after(fn)     done once it is on the disk (an old attachment deleted)
// On the disk: one file = written beside, flushed, renamed over. Two or more = first ALL of them into <folder>/pending.json (flushed, renamed:
// from here on it has happened), then each in its place, then pending.json goes. recover(file), before every read, finishes what a stop left.
// pending.json knows what each file was before: a file that is neither that nor the new one has been changed since, and is left alone.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const sum = (t) => (t == null ? "" : crypto.createHash("sha256").update(t, "utf8").digest("hex"));
const get = (f) => { try { return fs.readFileSync(f, "utf8"); } catch (e) { if (e.code === "ENOENT") return null; throw e; } };
const pendingOf = (f) => path.join(path.dirname(f), "pending.json");
let cur = null, later = null;

function put(file, text) {
  const tmp = file + ".part", fd = fs.openSync(tmp, "w");
  try { const b = Buffer.from(text, "utf8"); let at = 0; while (at < b.length) at += fs.writeSync(fd, b, at); try { fs.fsyncSync(fd); } catch (e) { /* a disk that cannot */ } } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}
function drop(p) { try { fs.unlinkSync(p); } catch (e) { if (e.code !== "ENOENT") { try { fs.writeFileSync(p, "{}"); } catch (e2) { /* held by another program: its sums keep it from doing harm */ } } } }
function commit(m) {
  const all = [...m].map(([file, text]) => ({ file, text, was: get(file) })).filter((x) => x.was !== x.text); if (!all.length) return;
  for (const d of new Set(all.map((x) => path.dirname(x.file)))) fs.mkdirSync(d, { recursive: true });
  const groups = new Map(); for (const x of all) { const d = path.dirname(x.file); (groups.get(d) || groups.set(d, []).get(d)).push(x); }
  for (const [d, g] of groups) {
    if (g.length > 1) { const files = g.map((x) => ({ name: path.basename(x.file), was: sum(x.was), text: x.text })); put(path.join(d, "pending.json"), JSON.stringify({ v: 1, files, sum: sum(JSON.stringify(files)) })); }
    for (const x of g) put(x.file, x.text);
    if (g.length > 1) drop(path.join(d, "pending.json"));
  }
}
/** a stop left a change half in its place: the rest of it, before anything is read */
function recover(file) {
  const p = pendingOf(file); let t = null; try { t = get(p); } catch (e) { return false; } if (t == null) return false;
  let j = null; try { j = JSON.parse(t); } catch (e) { j = null; } if (!j || j.v !== 1 || !Array.isArray(j.files) || sum(JSON.stringify(j.files)) !== j.sum) { drop(p); return false; }
  const todo = j.files.map((x) => ({ x, f: path.join(path.dirname(p), path.basename(x.name)), now: sum(get(path.join(path.dirname(p), path.basename(x.name)))) }));
  if (todo.some((q) => q.now !== q.x.was && q.now !== sum(q.x.text))) { drop(p); return false; }      // changed since: this is an old one that could not be deleted
  let n = 0; for (const q of todo) if (q.now !== sum(q.x.text)) { put(q.f, q.x.text); n++; }
  drop(p); if (n) console.warn("[accounts] a change that was stopped half-way has been finished (" + path.basename(path.dirname(p)) + ")"); return n > 0;
}
function read(file) { const k = path.resolve(file); if (cur && cur.has(k)) return cur.get(k); recover(k); return get(k); }
function write(file, text) { const k = path.resolve(file); if (cur) cur.set(k, text); else { recover(k); commit(new Map([[k, text]])); } }
const exists = (file) => read(file) != null;
function after(fn) { if (later) later.push(fn); else fn(); }
function tx(fn) {
  if (cur) return fn();
  cur = new Map(); later = []; let m, l, r;
  try { r = fn(); if (r && typeof r.then === "function") throw new Error("bookTxn: not for async work"); m = cur; l = later; } finally { cur = null; later = null; }
  commit(m); for (const f of l) { try { f(); } catch (e) { /* tidying */ } } return r;
}
/** each of an object's functions as one change */
const whole = (o, names) => { for (const n of names) { const f = o[n]; if (typeof f !== "function") throw new Error("bookTxn: no " + n); o[n] = function (...a) { return tx(() => f.apply(this, a)); }; } return o; };
module.exports = { tx, read, write, exists, after, recover, whole };
