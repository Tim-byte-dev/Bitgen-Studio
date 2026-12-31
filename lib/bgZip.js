// bitGen Studio — lib/bgZip.js (3.588.0): the whole project folder as projectname.bgp, a plain ZIP.
//
// Tim (31 Dec, verbatim): "when user saves a bitgen project, save the entire project folder as a zip and rename it to projectname.bgp"
// Renamed to .zip any unzip program opens it: the project's folder, and beside it bitgen-project.json (whose it is, when, the files' dates).
// lib/bgProject.js still reads and writes the older XML kind (the "manifest only" one is still XML); its peek() and importFrom() hand a zip on to here.
//
//   pack(pdir, out, {name, app, caches, fresh, tick})  -> Promise {path, size, files, written, kept, missing, fresh}
//        The first time everything is written (to .part, then renamed). After that only what changed: new files go to the end, then a new table of
//        contents; only when that is safely on the disk the old pieces are blanked, so nothing deleted from a project stays readable in its .bgp.
//        When a quarter of the file is blank it is written anew. fresh: always anew. Pictures, films and songs go in as they are, the rest is compressed.
//   isZip(file)    peek(file) -> {name, mode, saved, app, dir, files}    entries(file) -> [{name, method, crc, csize, usize, offset}]
//   importFrom(file, dest) -> like lib/bgProject.js importFrom
// Files over 4 GB and more than 65535 of them: ZIP64. Nothing is read into memory whole but text.
"use strict";
const fs = require("fs"), fsp = fs.promises, path = require("path"), zlib = require("zlib"), { pipeline } = require("stream/promises"), { Transform } = require("stream");
const META = "bitgen-project.json", ABOUT = "About this file.txt", WORDS = "This is a whole bitGen Studio project in one file (.bgp).\r\n\r\nIn bitGen: the box button beside Save, then Open a .bgp. It becomes a new project.\r\nWithout bitGen: rename it to .zip. The folder in it is the project as it was saved.\r\n", BIG = 0xffffffff, CHUNK = 4 * 1024 * 1024, SLACK = 64 * 1024 * 1024;
// pressed already: these go in as they are. Everything else (drawings, timelines, .wav, .blend …) is pressed on its way in
const PRESSED = /\.(mp4|m4v|mov|webm|mkv|avi|png|jpe?g|webp|gif|avif|jxl|heic|mp3|m4a|aac|ogg|opus|flac|zip|7z|rar|gz|bgs|bgi|bgp|docx|xlsx|pptx|odt|epub|apk|jar|usdz|pdf|woff2?|safetensors|gguf|ckpt|pth?|sft)$/i;
const bad = (m, s) => { const e = new Error(m); e.status = s || 400; return e; };
let TABLE = null, LIMIT = BIG; // LIMIT: from here on sizes are written the long way (the tests set it low)
function crc(buf, was) { if (typeof zlib.crc32 === "function") return zlib.crc32(buf, was || 0) >>> 0; if (!TABLE) { TABLE = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; TABLE[n] = c >>> 0; } } let c = ~(was || 0) >>> 0; for (let i = 0; i < buf.length; i++) c = TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }
function dos(ms) { const t = new Date(ms || Date.now()), y = Math.max(1980, Math.min(2107, t.getFullYear())); return [(t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), ((y - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate()]; }
const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };

/* ================================ the pieces of a zip ================================ */
function local(e, wide) { const n = Buffer.from(e.name, "utf8"), h = Buffer.alloc(30), x = wide ? Buffer.concat([Buffer.from([1, 0, 16, 0]), u64(e.usize), u64(e.csize)]) : Buffer.alloc(0), [t, d] = dos(e.ms); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(wide ? 45 : 20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(e.method, 8); h.writeUInt16LE(t, 10); h.writeUInt16LE(d, 12); h.writeUInt32LE(e.crc, 14); h.writeUInt32LE(wide ? BIG : e.csize, 18); h.writeUInt32LE(wide ? BIG : e.usize, 22); h.writeUInt16LE(n.length, 26); h.writeUInt16LE(x.length, 28); return Buffer.concat([h, n, x]); }
function central(E, at) {
  const out = []; for (const e of E) { const n = Buffer.from(e.name, "utf8"), h = Buffer.alloc(46), x = [], [t, d] = dos(e.ms), W = (v) => (v >= LIMIT ? (x.push(u64(v)), BIG) : v), us = W(e.usize), cs = W(e.csize), of = W(e.offset), xb = x.length ? Buffer.concat([Buffer.from([1, 0, x.length * 8, 0]), ...x]) : Buffer.alloc(0); h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(xb.length ? 45 : 20, 4); h.writeUInt16LE(xb.length ? 45 : 20, 6); h.writeUInt16LE(0x0800, 8); h.writeUInt16LE(e.method, 10); h.writeUInt16LE(t, 12); h.writeUInt16LE(d, 14); h.writeUInt32LE(e.crc, 16); h.writeUInt32LE(cs, 20); h.writeUInt32LE(us, 24); h.writeUInt16LE(n.length, 28); h.writeUInt16LE(xb.length, 30); if (e.name.endsWith("/")) h.writeUInt32LE(16, 38); h.writeUInt32LE(of, 42); out.push(h, n, xb); }
  const cd = Buffer.concat(out), end = Buffer.alloc(22), n = E.length, tail = []; if (n >= 0xffff || at >= LIMIT || cd.length >= LIMIT) { const z = Buffer.alloc(56), l = Buffer.alloc(20); z.writeUInt32LE(0x06064b50, 0); z.writeBigUInt64LE(44n, 4); z.writeUInt16LE(45, 12); z.writeUInt16LE(45, 14); [[24, n], [32, n], [40, cd.length], [48, at]].forEach(([o, v]) => z.writeBigUInt64LE(BigInt(v), o)); l.writeUInt32LE(0x07064b50, 0); l.writeBigUInt64LE(BigInt(at + cd.length), 8); l.writeUInt32LE(1, 16); tail.push(z, l); }
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Math.min(n, 0xffff), 8); end.writeUInt16LE(Math.min(n, 0xffff), 10); end.writeUInt32LE(cd.length >= LIMIT ? BIG : cd.length, 12); end.writeUInt32LE(at >= LIMIT ? BIG : at, 16); return Buffer.concat([cd, ...tail, end]);
}
async function at(fh, pos, n) { const b = Buffer.alloc(n), { bytesRead } = await fh.read(b, 0, n, pos); return bytesRead === n ? b : b.subarray(0, bytesRead); }
/** the table of contents; {list, cd: where it begins, size} */
async function table(fh) {
  const size = (await fh.stat()).size, n = Math.min(size, 65557), T = await at(fh, size - n, n); let i = T.length - 22; while (i >= 0 && T.readUInt32LE(i) !== 0x06054b50) i--; if (i < 0) throw bad("the .bgp is damaged or was not written to its end"); let count = T.readUInt16LE(i + 10), len = T.readUInt32LE(i + 12), pos = T.readUInt32LE(i + 16);
  if (count === 0xffff || len === BIG || pos === BIG) { const l = await at(fh, size - n + i - 20, 20); if (l.length === 20 && l.readUInt32LE(0) === 0x07064b50) { const z = await at(fh, Number(l.readBigUInt64LE(8)), 56); if (z.length < 56 || z.readUInt32LE(0) !== 0x06064b50) throw bad("the .bgp is damaged"); count = Number(z.readBigUInt64LE(32)); len = Number(z.readBigUInt64LE(40)); pos = Number(z.readBigUInt64LE(48)); } }
  if (pos + len > size || len > 1 << 30) throw bad("the .bgp is damaged"); const C = await at(fh, pos, len), list = []; let p = 0; for (let k = 0; k < count; k++) {
    if (p + 46 > C.length || C.readUInt32LE(p) !== 0x02014b50) throw bad("the .bgp is damaged"); const nl = C.readUInt16LE(p + 28), xl = C.readUInt16LE(p + 30), cl = C.readUInt16LE(p + 32), e = { name: C.toString("utf8", p + 46, p + 46 + nl), method: C.readUInt16LE(p + 10), crc: C.readUInt32LE(p + 16), csize: C.readUInt32LE(p + 20), usize: C.readUInt32LE(p + 24), offset: C.readUInt32LE(p + 42) }; let x = p + 46 + nl; const xe = x + xl;
    while (x + 4 <= xe) { const id = C.readUInt16LE(x), l = C.readUInt16LE(x + 2); let q = x + 4; if (id === 1) ["usize", "csize", "offset"].forEach((f) => { if (e[f] === BIG && q + 8 <= x + 4 + l) { e[f] = Number(C.readBigUInt64LE(q)); q += 8; } }); x += 4 + l; } list.push(e); p += 46 + nl + xl + cl; } return { list, cd: pos, size };
}
/** where an entry's bytes begin (its own header says how long the header is) */
async function body(fh, e) { const h = await at(fh, e.offset, 30); if (h.length < 30 || h.readUInt32LE(0) !== 0x04034b50) throw bad("the .bgp is damaged at " + e.name); return e.offset + 30 + h.readUInt16LE(26) + h.readUInt16LE(28); }
async function small(fh, e, max) { const p = await body(fh, e); if (e.csize > max || e.usize > max) throw bad(e.name + " is too large"); const b = await at(fh, p, e.csize); return e.method === 8 ? zlib.inflateRawSync(b, { maxOutputLength: max }) : b; }
function isZip(file) { let fd = -1; try { fd = fs.openSync(file, "r"); const b = Buffer.alloc(4); fs.readSync(fd, b, 0, 4, 0); return b.readUInt32LE(0) === 0x04034b50; } catch { return false; } finally { if (fd >= 0) fs.closeSync(fd); } }
async function meta(fh, T) { const e = T.list.find((q) => q.name === META); if (!e) return null; try { const m = JSON.parse((await small(fh, e, 256 << 20)).toString("utf8")); return m && typeof m === "object" ? m : null; } catch { return null; } }

/* ================================ writing ================================ */
async function pack(pdir, out, o) {
  o = o || {}; const BP = require("./bgProject"), top = path.basename(path.resolve(pdir)), self = path.resolve(out), list = BP.walk(pdir, { caches: !!o.caches }).filter((f) => path.resolve(f.abs) !== self && !/^exports\/[^/]*\.bgp$/i.test(f.rel) && f.rel !== META); for (const f of list) if (!f.dir) { try { f.ms = Math.round(fs.statSync(f.abs).mtimeMs); } catch { f.ms = 0; } }
  const missing = [], stamps = {}, tick = o.tick || (() => {}); let old = null, fh = null, tmp = "";
  if (!o.fresh && isZip(out)) { try { fh = await fsp.open(out, "r+"); const T = await table(fh), m = await meta(fh, T); if (m && m.folder === top && m.stamps && !!m.caches === !!o.caches && T.list.some((e) => e.name === ABOUT)) { const by = new Map(T.list.map((e) => [e.name, e])), dead = m.blank || 0; if (dead <= Math.max(SLACK, 0.25 * T.size)) old = { T, m, by, dead }; } } catch { old = null; } if (!old && fh) { await fh.close(); fh = null; } }
  if (!old) { fs.mkdirSync(path.dirname(self), { recursive: true }); tmp = out + ".part"; fh = await fsp.open(tmp, "w+"); }
  const E = []; let pos = old ? old.T.size : 0, written = 0, kept = 0, done = 0; const start = pos, same = (f) => { const s = old && old.m.stamps[f.rel]; return s && s[0] === f.size && s[1] === f.ms ? old.by.get(top + "/" + f.rel) : null; }, all = list.reduce((a, f) => a + (f.dir || same(f) ? 0 : f.size), 0);
  const put = async (e, data, src) => { // data = a buffer, or src = {fh, size} read in pieces
    const wide = !!src && src.size >= LIMIT - SLACK; e.offset = pos; const hl = local(Object.assign({ crc: 0, csize: 0, usize: 0 }, e), wide).length; let p = pos + hl;
    if (src) { let flow = Promise.resolve(), sink = null; const press = e.method === 8 ? zlib.createDeflateRaw({ level: 4, chunkSize: 1 << 18 }) : null; if (press) press.on("data", (z) => { const w = p; p += z.length; flow = flow.then(() => fh.write(z, 0, z.length, w)).catch((x) => { sink = sink || x; }); }); const b = Buffer.alloc(Math.min(CHUNK, Math.max(1, src.size))); let c = 0, n = 0; while (n < src.size) { const { bytesRead } = await src.fh.read(b, 0, Math.min(b.length, src.size - n), n); if (!bytesRead) break; const q = b.subarray(0, bytesRead); c = crc(q, c); if (press) { if (!press.write(q)) await new Promise((ok) => press.once("drain", ok)); await flow; } else { await fh.write(q, 0, bytesRead, p); p += bytesRead; } n += bytesRead; done += bytesRead; tick(done, all); } if (press) { const end = new Promise((ok, no) => { press.once("end", ok); press.once("error", no); }); press.end(); await end; await flow; if (sink) throw sink; } e.crc = c; e.csize = p - pos - hl; e.usize = n; } else { await fh.write(data, 0, data.length, p); p += data.length; }
    const h = local(e, wide); await fh.write(h, 0, h.length, pos); pos = p; E.push(e); };
  try {
    // the first piece never changes, so the file always begins as a zip does
    if (old) E.push(Object.assign({}, old.by.get(ABOUT))); else await put({ name: ABOUT, method: 0, crc: crc(Buffer.from(WORDS)), csize: WORDS.length, usize: WORDS.length, ms: 0 }, Buffer.from(WORDS));
    for (const f of list) {
      const name = top + "/" + f.rel; if (f.dir) { const was = old && old.by.get(name + "/"); if (was) E.push(Object.assign({}, was)); else await put({ name: name + "/", method: 0, crc: 0, csize: 0, usize: 0, ms: 0 }, Buffer.alloc(0)); continue; }
      const was = same(f); if (was) { E.push(Object.assign({ ms: f.ms }, was)); stamps[f.rel] = [f.size, f.ms]; kept++; continue; }
      let src = null; try { src = await fsp.open(f.abs, "r"); if (f.size > 1 << 20 || PRESSED.test(f.rel)) await put({ name, method: PRESSED.test(f.rel) ? 0 : 8, crc: 0, csize: 0, usize: 0, ms: f.ms }, null, { fh: src, size: f.size }); else { const t = await src.readFile(), z = await new Promise((ok, no) => zlib.deflateRaw(t, { level: 6 }, (e, b) => (e ? no(e) : ok(b)))); await put({ name, method: 8, crc: crc(t), csize: z.length, usize: t.length, ms: f.ms }, z); done += f.size; tick(done, all); } stamps[f.rel] = [f.size, f.ms]; written++; }
      catch (e) { if (["ENOSPC", "EIO", "EDQUOT"].includes(e.code) && !(src === null)) throw e; if (E.length && E[E.length - 1].name === name) E.pop(); const w = old && old.by.get(name); if (w) { E.push(Object.assign({ ms: f.ms }, w)); kept++; } else missing.push(f.rel); } // in use or gone: the piece saved before stays
      finally { if (src) await src.close().catch(() => {}); }
    }
    if (old && !written && list.filter((f) => !f.dir).length === Object.keys(old.m.stamps).length && E.length + 1 === old.T.list.length) { await fh.close(); return { path: out, size: old.T.size, files: kept, written: 0, kept, missing, fresh: false }; }
    // the old pieces nobody points to any more
    const live = new Set(E.map((e) => e.offset)), gone = []; if (old) { for (const e of old.T.list) if (!live.has(e.offset)) { const b = await body(fh, e); gone.push([e.offset, b + e.csize]); } gone.push([old.T.cd, old.T.size]); } const blank = (old ? old.dead : 0) + gone.reduce((a, g) => a + g[1] - g[0], 0);
    const m = Buffer.from(JSON.stringify({ bitgen: "project", version: 2, name: o.name || top, folder: top, dir: path.resolve(pdir), app: o.app || "", saved: new Date().toISOString(), files: E.filter((e) => !e.name.endsWith("/")).length - 1, caches: !!o.caches, blank, stamps }), "utf8"), z = zlib.deflateRawSync(m); await put({ name: META, method: 8, crc: crc(m), csize: z.length, usize: m.length, ms: Date.now() }, z);
    const t = central(E, pos); await fh.write(t, 0, t.length, pos); pos += t.length; await fh.sync(); const zero = Buffer.alloc(1 << 20); for (const [a, b] of gone) for (let p = a; p < b; p += zero.length) await fh.write(zero, 0, Math.min(zero.length, b - p), p);
    await fh.close(); fh = null; if (tmp) await swap(tmp, out); return { path: out, size: pos, files: E.length - 2 - E.filter((e) => e.name.endsWith("/")).length, written, kept, missing, fresh: !old };
  } catch (e) { if (fh) { if (old) await fh.truncate(start).catch(() => {}); await fh.close().catch(() => {}); } if (tmp) fs.rmSync(tmp, { force: true }); throw e; }
}
/** Windows: a virus scanner may hold the new file for a moment */
async function swap(a, b) { for (let i = 0; ; i++) { try { fs.renameSync(a, b); return; } catch (e) { if (i > 9 || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e; await new Promise((ok) => setTimeout(ok, 200)); } } }

/* ================================ reading ================================ */
async function withFile(file, f) { const fh = await fsp.open(file, "r"); try { return await f(fh, await table(fh)); } finally { await fh.close(); } }
const entries = (file) => withFile(file, async (fh, T) => T.list);
const peek = (file) => withFile(file, async (fh, T) => { const m = await meta(fh, T); if (!m || m.bitgen !== "project") throw bad("not a bitGen project (no " + META + " in it)"); if (+m.version > 2) throw bad("this .bgp was written by a newer bitGen"); return { name: m.name || "", mode: "embedded", saved: m.saved || "", app: m.app || "", dir: m.dir || "", files: m.files, folder: m.folder || "" }; });
const importFrom = (file, destDir) => withFile(file, async (fh, T) => {
  const m = await meta(fh, T); if (!m || m.bitgen !== "project") throw bad("not a bitGen project (no " + META + " in it)"); const BP = require("./bgProject"), dest = path.resolve(destDir), skipped = [], lead = (m.folder || "") + "/"; let files = 0, written = 0; fs.mkdirSync(dest, { recursive: true });
  for (const e of T.list) {
    if (e.name === META || e.name === ABOUT) continue; const dir = e.name.endsWith("/"), rel = BP.safeRel((e.name.startsWith(lead) ? e.name.slice(lead.length) : e.name).replace(/\/$/, "")), p = rel && path.join(dest, ...rel.split("/")); if (!dir) files++; if (!p || !p.startsWith(dest + path.sep)) { skipped.push(e.name); continue; } if (dir) { fs.mkdirSync(p, { recursive: true }); continue; } if (e.method !== 0 && e.method !== 8) throw bad(e.name + ": packed in a way bitGen does not know"); fs.mkdirSync(path.dirname(p), { recursive: true }); if (!e.usize) { fs.writeFileSync(p, ""); written++; continue; }
    const s = await body(fh, e); let c = 0, n = 0; const chk = new Transform({ transform(b, _, cb) { c = crc(b, c); n += b.length; cb(n > e.usize ? bad(e.name + " is larger than it says") : null, b); } }); await pipeline([fs.createReadStream(file, { start: s, end: s + e.csize - 1, highWaterMark: 1 << 20 }), ...(e.method === 8 ? [zlib.createInflateRaw()] : []), chk, fs.createWriteStream(p)]); if (c !== e.crc || n !== e.usize) throw bad(e.name + " is damaged in the .bgp"); const st = m.stamps && m.stamps[rel]; if (st) { try { fs.utimesSync(p, new Date(), new Date(st[1])); } catch { /* its date only */ } } written++;
  }
  return { files, written, missing: [], skipped, fromDir: m.dir || "", name: m.name || "", mode: "embedded", app: m.app || "", saved: m.saved || "" };
});

/* ================================ on every 💾 Save ================================ */
const J = { name: "", running: false, done: 0, all: 0, error: "", path: "", size: 0, written: 0, at: 0, again: null };
const cfgPath = () => path.join(require("./core").WORKSPACE, "bgp_auto.json"), isOn = () => { try { return JSON.parse(fs.readFileSync(cfgPath(), "utf8")).on !== false; } catch { return true; } };
function setOn(on) { fs.mkdirSync(path.dirname(cfgPath()), { recursive: true }); fs.writeFileSync(cfgPath(), JSON.stringify({ on: !!on })); return isOn(); }
const state = () => ({ on: isOn(), name: J.name, running: J.running, done: J.done, all: J.all, error: J.error, path: J.path, size: J.size, written: J.written, at: J.at });
const fileOf = (name) => { const core = require("./core"), d = path.resolve(core.projDir(name)); return path.join(path.dirname(d), path.basename(d) + ".bgp"); };
/** one at a time; a Save while it runs makes it run once more. Never in the way of the Save itself */
function auto(name, app) {
  if (J.running) { J.again = [name, app]; return J.wait; } const core = require("./core"), pdir = core.projDir(name), out = fileOf(name); Object.assign(J, { name, running: true, done: 0, all: 0, error: "", path: out, written: 0, again: null });
  J.wait = (async () => {
    try {
      if (fs.existsSync(out) && !isZip(out)) { let k = out.replace(/\.bgp$/i, " (older).bgp"); for (let i = 2; fs.existsSync(k); i++) k = out.replace(/\.bgp$/i, ` (older ${i}).bgp`); fs.renameSync(out, k); } // a .bgp of the person's own of that name
      const need = require("./bgProject").estimate(pdir).embeddedBytes, have = fs.existsSync(out) ? fs.statSync(out).size : 0; let free = Infinity; try { const s = fs.statfsSync(path.dirname(out)); free = s.bavail * s.bsize; } catch { /* not known here */ } if (Math.max(0, need - have) + 1073741824 > free) throw new Error(`not enough room on the disk: it needs ${(need / 1073741824).toFixed(1)} GB, ${(free / 1073741824).toFixed(1)} GB are free`);
      const r = await pack(pdir, out, { name, app, tick: (d, a) => { J.done = d; J.all = a; } }); Object.assign(J, { size: r.size, written: r.written, at: Date.now(), missing: r.missing });
    } catch (e) { J.error = String((e && e.message) || e); } J.running = false; const a = J.again; J.again = null; if (a) return auto(a[0], a[1]); return state(); })(); return J.wait;
}
module.exports = { META, pack, isZip, peek, entries, importFrom, auto, state, isOn, setOn, fileOf, _limit: (n) => { LIMIT = n || BIG; } };
