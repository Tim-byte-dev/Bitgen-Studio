// bitGen Studio — lib/trainRun.js (3.498.0): A TRAINING RUN NEVER RESUMES FROM ANOTHER RUN'S FILES.
// Tim (22 Dec): "Bitgen crashed on run for lora creator, bad optimizer file". ai-toolkit carries a run on from what is in its save folder
// (<job>/output/<name>/): the last LoRA / model save AND optimizer.pt (the optimizer's state). A job run again after its base model, rank,
// alpha, optimizer or type changed - or after a crash that left a half-written optimizer.pt - loads files that do not fit and stops.
// Before every ▶ Start:
//   · the run's SIGNATURE (what the saves depend on - the arch and model, full or LoRA, rank / alpha / network type, optimizer, quantize)
//     is kept in <save folder>/.bitgen-run.json; a save folder from a run with ANOTHER signature (or none - made before 3.498.0) is moved
//     aside to <job>/output/.old/<name>-<time> and the run starts at step 0
//   · an optimizer.pt that is not a whole file (torch saves a zip: it ends with the zip's end record) is moved aside too
//   · 🧹 Start fresh (opts.fresh) moves the save folder aside whatever it holds
// The same signature = the run CONTINUES from its last save (more steps after a stop - ai-toolkit's own resume).
// Pure: sigOf(proc) · sameSig(a, b) · zipWhole(tailBuffer). Live: prepare(saveDir, sig, opts) -> {notes, moved, continued}.
"use strict";
const fs = require("fs");
const path = require("path");

/** what a run's saves depend on, from its ai-toolkit process (the YAML's process[0]) (pure) */
function sigOf(proc) {
  const p = proc || {}, m = p.model || {}, n = p.network || null, t = p.train || {};
  return {
    arch: String(m.arch || ""), model: String(m.name_or_path || ""), full: !n,
    network: n ? { type: String(n.type || "lora"), linear: +n.linear || 0, alpha: +n.linear_alpha || 0, conv: +n.conv || 0 } : null,
    optimizer: String(t.optimizer || ""), quantize: !!m.quantize, qtype: String(m.qtype || ""),
  };
}
function sameSig(a, b) { return !!a && !!b && JSON.stringify(sigOf0(a)) === JSON.stringify(sigOf0(b)); }
function sigOf0(s) { const x = s || {}; return { arch: x.arch || "", model: x.model || "", full: !!x.full, network: x.network || null, optimizer: x.optimizer || "", quantize: !!x.quantize, qtype: x.qtype || "" }; }
/** 3.514.0 (Tim: "it used the reference images … not the actual dataset"): are these other pictures than the last run's? was / now =
 *  lib/trainData.js prints -> {most, gone, added}: most = under half of the last run's pictures are still there (pure) */
function swapped(was, now) {
  const top = (o) => Object.keys(o || {}).filter((k) => !k.includes("/")).map((k) => o[k]), a = top(was), b = new Set(top(now)), w = new Set(a);
  const kept = a.filter((x) => b.has(x)).length;
  return { most: a.length > 0 && kept * 2 < a.length, gone: a.length - kept, added: [...b].filter((x) => !w.has(x)).length };
}
/** is this the end of a whole zip (torch.save's format)? the end-of-central-directory record "PK\x05\x06" in the last bytes (pure) */
function zipWhole(tail) {
  const b = Buffer.isBuffer(tail) ? tail : Buffer.from(tail || []);
  for (let i = b.length - 22; i >= 0; i--) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 0x05 && b[i + 3] === 0x06) return true;
  return false;
}
function tailOf(f, n) {
  const fd = fs.openSync(f, "r");
  try { const size = fs.fstatSync(fd).size, len = Math.min(size, n), buf = Buffer.alloc(len); fs.readSync(fd, buf, 0, len, size - len); return buf; } finally { fs.closeSync(fd); }
}
function stamp() { return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19); }
/** the save folder holds a run's saves (a .safetensors, optimizer.pt or a diffusers folder) */
function hasSaves(dir) {
  try { return fs.readdirSync(dir).some((f) => /\.safetensors$|^optimizer\.pt$|^(transformer|unet)$/i.test(f)); } catch { return false; }
}
/** before ▶ Start: saveDir = <job>/output/<name>; sig = sigOf(the run's process); opts = {fresh} -> {notes, moved, continued} */
function prepare(saveDir, sig, opts) {
  const o = opts || {}, notes = [];
  let moved = "", continued = false;
  const sigFile = path.join(saveDir, ".bitgen-run.json");
  let prev = null; try { prev = JSON.parse(fs.readFileSync(sigFile, "utf8")); } catch { prev = null; }
  if (fs.existsSync(saveDir) && hasSaves(saveDir)) {
    const why = o.fresh ? "🧹 Start fresh" : !prev ? "its saves are from a run bitGen did not mark (before 3.498.0)" : !sameSig(prev, sig) ? "the job's model / network / optimizer changed since its last run"
      : o.data && prev.data && swapped(prev.data, o.data).most ? "most of its pictures are other ones than the last run's" : o.data && !prev.data && o.newer && o.newer(Date.parse(prev.when) || 0) ? "most of its pictures were put in after the last run" : "";
    if (why) {
      const bin = path.join(path.dirname(saveDir), ".old");
      fs.mkdirSync(bin, { recursive: true });
      moved = path.join(bin, path.basename(saveDir) + "-" + stamp());
      for (let i = 2; fs.existsSync(moved); i++) moved = path.join(bin, path.basename(saveDir) + "-" + stamp() + "-" + i);   // two in one second
      fs.renameSync(saveDir, moved);
      notes.push(`the last run's saves were moved aside (${why}) - this run starts at step 0: ${moved}`);
    } else continued = true;
  }
  const opt = path.join(saveDir, "optimizer.pt");
  if (fs.existsSync(opt)) {
    let whole = false; try { whole = fs.statSync(opt).size > 1024 && zipWhole(tailOf(opt, 65536)); } catch { whole = false; }
    if (!whole) {
      let bad = opt + ".broken-" + stamp();
      for (let i = 2; fs.existsSync(bad); i++) bad = opt + ".broken-" + stamp() + "-" + i;
      fs.renameSync(opt, bad);
      notes.push("optimizer.pt was not a whole file (a run stopped while saving it?) - moved aside, the optimizer starts fresh: " + bad);
    }
  }
  if (continued) notes.push("the run carries on from its last save (the same model and settings)");
  if (continued && o.data && prev.data) { const w = swapped(prev.data, o.data); if (w.gone || w.added) notes.push(`its pictures changed since that save (${w.added} new, ${w.gone} gone) - what it learned from the old ones stays in; 🧹 Start fresh forgets it`); }
  fs.mkdirSync(saveDir, { recursive: true });
  try { require("./safeWrite").writeText(sigFile, JSON.stringify(Object.assign({}, sig, { when: new Date().toISOString() }, o.data ? { data: o.data } : {}), null, 1), "the run's record"); }
  catch (e) { notes.push("the run's record could not be written (" + (e.code || e.message) + ") - the next ▶ Start will begin at step 0"); }   // 3.503.0
  return { notes, moved, continued };
}

module.exports = { sigOf, sameSig, swapped, zipWhole, hasSaves, prepare };
