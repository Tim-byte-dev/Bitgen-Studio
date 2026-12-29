#!/usr/bin/env node
/* bitGen Studio 3.573.0 - makes lib/trainingSets/sketcher-steps.jsonl.gz: the training examples for a small model that builds in the 📏 Sketcher (lib/sketcherSet.js). Every one is built with
 * OpenCascade and measured before it goes in. node scripts/make-sketcher-set.js [how many, 9000] [seed, 573] [processes, 2] [out]
 * (a process makes 400 at a time and starts afresh: OpenCascade's memory only grows) */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), zlib = require("zlib"), cp = require("child_process"), S = require("../lib/sketcherSet");
if (process.argv[2] === "--part") {
  const [, , , seed, n, out] = process.argv, N = require("../lib/buildNode"); (async () => { await N.ready(); const f = fs.openSync(out, "w"); let i = 0, ok = 0; for (const c of S.make({ seed: +seed })) { if (i++ >= +n) break; let p; try { p = S.prove(c, N); } catch (e) { p = { ok: false }; } N.free(); if (!p.ok) continue; ok++; fs.writeSync(f, JSON.stringify(Object.assign({ sort: c.sort, kind: c.kind, key: c.words }, S.record(c))) + "\n"); } fs.closeSync(f); console.log(ok); process.exit(0); })();
} else {
  const want = +process.argv[2] || 9000, seed = +process.argv[3] || 573, W = +process.argv[4] || 2, out = process.argv[5] || path.join(__dirname, "..", "lib", "trainingSets", "sketcher-steps.jsonl.gz"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "sketchset-")); let part = 0, got = 0; const files = [], t0 = Date.now();
  const one = () => new Promise((res) => { const k = part++, f = path.join(dir, k + ".jsonl"), c = cp.spawn(process.execPath, ["--no-warnings", __filename, "--part", String(seed * 1000 + k), "400", f], { stdio: ["ignore", "pipe", "ignore"] }); let o = ""; c.stdout.on("data", (d) => { o += d; }); c.on("close", () => { const n = parseInt(o, 10) || 0; if (n) { files.push(f); got += n; } console.log(`${got} of ${want} (${Math.round((Date.now() - t0) / 1000)} s)`); res(); }); });
  (async () => {
    await Promise.all(Array.from({ length: W }, async () => { while (got < want && part < want / 100) await one(); })); const ex = new Set(S.exam(9001, 100).map((q) => q.words.toLowerCase().replace(/\W+/g, " ").trim())), seen = new Set(), all = []; for (const f of files) for (const l of fs.readFileSync(f, "utf8").split("\n")) { if (!l) continue; const r = JSON.parse(l), k = r.messages[1].content; if (seen.has(k) || ex.has(r.key.toLowerCase().replace(/\W+/g, " ").trim())) continue; seen.add(k); all.push(r); }
    const L = S.rng(seed).mix(all).slice(0, want), by = {}; L.forEach((r) => { by[r.sort] = (by[r.sort] || 0) + 1; delete r.key; }); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, zlib.gzipSync(L.map((r) => JSON.stringify(r)).join("\n") + "\n", { level: 9 })); fs.rmSync(dir, { recursive: true, force: true }); console.log(`${L.length} examples ${JSON.stringify(by)}, ${Math.round(fs.statSync(out).size / 1024)} KB -> ${out}`);
  })();
}
