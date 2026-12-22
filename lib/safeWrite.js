// bitGen Studio — lib/safeWrite.js (3.503.0): a small file written even when Windows refuses the first try.
//
// Tim (22 Dec): "lora still doesn't start training - EBADF: bad file descriptor, write". On Windows, Node says "EBADF … write" when a file
// OPENED but the write itself was denied (libuv turns "access denied" on a write into "bad file descriptor") - an antivirus / ransomware
// shield, a sync tool or another program holding that file. ▶ Start training writes several small files, and one refusal ended it.
//   writeText(file, text, what)  -> "same" (it already says that: not touched) | "direct" | "replaced" | "fresh"
//        1. straight in (3 tries, a short wait between)  2. a new file beside it, renamed over it  3. the old one moved aside, a new one
//        A refusal of all three throws one error that names the step, the file and the likely reason (err.step, err.path, err.code).
//   refused(e)                   -> is this the kind of refusal worth another way? (pure)
"use strict";
const fs = require("fs");
const path = require("path");

const CODES = new Set(["EBADF", "EPERM", "EACCES", "EBUSY", "UNKNOWN", "EIO"]);
const refused = (e) => CODES.has(String(e && e.code));
const wait = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch { /* no wait */ } };
const rm = (f) => { try { fs.rmSync(f, { force: true }); } catch { /* left */ } };

function writeText(file, text, what) {
  const buf = Buffer.from(String(text), "utf8");
  try { if (fs.readFileSync(file).equals(buf)) return "same"; } catch { /* not there yet */ }
  let last = null;
  const attempt = (how, fn) => { try { fn(); return how; } catch (e) { if (!refused(e)) throw e; last = e; return ""; } };
  for (const ms of [0, 60, 200]) {
    if (ms) wait(ms);
    if (attempt("direct", () => fs.writeFileSync(file, buf))) return "direct";
  }
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}-${Date.now().toString(36)}.new`);
  if (attempt("replaced", () => { fs.writeFileSync(tmp, buf); fs.renameSync(tmp, file); })) return "replaced";
  const aside = `${file}.locked-${Date.now().toString(36)}`;
  const moved = attempt("moved", () => { if (fs.existsSync(file)) fs.renameSync(file, aside); });
  if (moved && attempt("fresh", () => fs.writeFileSync(file, buf))) { rm(tmp); rm(aside); return "fresh"; }
  rm(tmp);
  if (moved && !fs.existsSync(file)) { try { fs.renameSync(aside, file); } catch { /* nothing to put back */ } }
  const e = new Error(`could not write ${what || path.basename(file)} - Windows refused it (${last.code}): ${file}. Another program is blocking that file: `
    + "allow bitGen in your antivirus / Windows Security ▸ Ransomware protection ▸ Controlled folder access, or close whatever has the folder open, then try again");
  Object.assign(e, { status: 500, code: last.code, step: what || "", path: file });
  throw e;
}
module.exports = { writeText, refused };
