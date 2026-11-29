#!/usr/bin/env node
// bitGen Studio 3.27.2 - the gallery's 🗑 Clear and a thumbnail's ✕ when Windows holds a file (lib/recycleBin.js retryLocked /
// whyNot / recycle; routes/index.js DELETE /api/outputs/:name and POST /api/outputs/clear say what failed).
// Tim: "the gallery clear button and delete(on the thumbnail) button stopped working". A Windows lock (EPERM / EBUSY - an
// antivirus scan, Windows Search, a viewer) is played by making fs.renameSync / unlinkSync throw it.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const RB = require(path.join(ROOT, "lib", "recycleBin.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 500))); } };
const err = (code) => Object.assign(new Error(code + ": operation not permitted"), { code });

/* retryLocked */
let n = 0;
const t0 = Date.now();
check("retryLocked: a lock that lets go after 3 tries -> done (and waited)", RB.retryLocked(() => { if (++n < 4) throw err("EBUSY"); return "ok"; }) === "ok" && n === 4 && Date.now() - t0 >= 100, n);
let threw = null; const t1 = Date.now();
try { RB.retryLocked(() => { throw err("EPERM"); }, 300); } catch (e) { threw = e; }
check("retryLocked: a lock that stays -> the error after about the time given (300 ms)", threw && threw.code === "EPERM" && Date.now() - t1 >= 250 && Date.now() - t1 < 1500, Date.now() - t1);
n = 0; threw = null;
try { RB.retryLocked(() => { n++; throw err("ENOENT"); }); } catch (e) { threw = e; }
check("retryLocked: any other error at once (no waiting)", threw && threw.code === "ENOENT" && n === 1);
check("LOCKED: EPERM, EBUSY, EACCES (what Windows says for a file in use)", ["EPERM", "EBUSY", "EACCES"].every((c) => RB.LOCKED.has(c)) && RB.WIN_RETRY_MS >= 1000);
check("whyNot: a lock in words a person can act on; gone; disk full", /in use by another program.*antivirus.*try again/.test(RB.whyNot(err("EPERM"), "C:/x/shot.png")) && /^shot\.png/.test(RB.whyNot(err("EBUSY"), "/x/shot.png"))
  && /already gone/.test(RB.whyNot(err("ENOENT"), "a.png")) && /disk is full/.test(RB.whyNot(err("ENOSPC"), "a.png")));

/* recycle() with a lock */
const PROJ = "zz_galdel_" + process.pid, was = core.getProject();
const real = { rename: fs.renameSync, unlink: fs.unlinkSync, copy: fs.copyFileSync };
try {
  core.ensureProject(PROJ); core.setProject(PROJ);
  const out = path.join(core.projDir(PROJ), "output"); fs.mkdirSync(out, { recursive: true });
  const mk = (nm) => { const f = path.join(out, nm); fs.writeFileSync(f, "png"); return f; };
  // a lock for the first few tries (an antivirus scan of a new screenshot) -> moved
  let k = 0; const a = mk("screenshot_a.png");
  fs.renameSync = function (s, d) { if (s === a && ++k < 3) throw err("EPERM"); return real.rename.apply(fs, arguments); };
  const r = RB.recycle(a);
  check("recycle: a file locked for a moment is moved once it lets go (into recycle_bin)", r && r.name === "screenshot_a.png" && !fs.existsSync(a) && fs.existsSync(path.join(r.to, r.name)), { k, r });
  // a lock that stays on rename, copy works, unlink stays locked -> refused with words, the original kept, no stray copy
  const b = mk("screenshot_b.png");
  fs.renameSync = function (s) { if (s === b) throw err("EBUSY"); return real.rename.apply(fs, arguments); };
  fs.unlinkSync = function (s) { if (s === b) throw err("EBUSY"); return real.unlink.apply(fs, arguments); };
  let e2 = null; try { RB.recycle(b); } catch (e) { e2 = e; }
  check("recycle: a file that stays locked -> an error with .why (in use by another program); the original kept, no half copy in the bin",
    e2 && /in use by another program/.test(e2.why) && fs.existsSync(b) && !fs.existsSync(path.join(RB.binDir(), "screenshot_b.png")), e2 && e2.why);
  fs.renameSync = real.rename; fs.unlinkSync = real.unlink;
  // another drive (EXDEV): copied then deleted
  const c = mk("screenshot_c.png");
  fs.renameSync = function (s) { if (s === c) throw err("EXDEV"); return real.rename.apply(fs, arguments); };
  const rc = RB.recycle(c);
  check("recycle: another drive (EXDEV) -> copied into the bin, the original deleted", !fs.existsSync(c) && fs.existsSync(path.join(rc.to, rc.name)));
  fs.renameSync = real.rename;

  /* the routes */
  const routes = {};
  const app = new Proxy({}, { get: (_t, m) => (m === "use" || m === "set" || m === "locals" || m === "engine" || m === "listen" || m === "param") ? () => {} : (u, ...h) => { if (typeof u === "string") routes[m + " " + u] = h[h.length - 1]; } });
  try { require(path.join(ROOT, "routes", "index.js")).mount(app); } catch (e) { /* other mounts may want more; the two routes are registered before */ }
  const call = (key, params) => new Promise((resolve) => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(j) { resolve({ code: this.code, j }); } };
    try { routes[key]({ params: params || {}, query: {}, body: {} }, res); } catch (e) { resolve({ code: 500, j: { thrown: e.message } }); }
  });
  check("the two gallery routes are found", typeof routes["delete /api/outputs/:name"] === "function" && typeof routes["post /api/outputs/clear"] === "function", Object.keys(routes).filter((k) => /outputs/.test(k)));
  (async () => {
    const d = mk("screenshot_d.png");
    fs.renameSync = function (s) { if (s === d) throw err("EPERM"); return real.rename.apply(fs, arguments); };
    fs.unlinkSync = function (s) { if (s === d) throw err("EPERM"); return real.unlink.apply(fs, arguments); };
    const r1 = await call("delete /api/outputs/:name", { name: "screenshot_d.png" });
    check("✕ on a locked file: 409 with the reason in words (was a silent 500)", r1.code === 409 && /screenshot_d\.png is in use by another program/.test(r1.j.error) && r1.j.code === "EPERM", r1);
    const e1 = mk("screenshot_e.png"), e2b = mk("clip_f.webm");
    const r2 = await call("post /api/outputs/clear");
    check("🗑 Clear with one locked file: the others moved, the locked one listed in failed[] with its reason",
      r2.j.ok && r2.j.cleared >= 2 && r2.j.failed.length === 1 && r2.j.failed[0].name === "screenshot_d.png" && /in use/.test(r2.j.failed[0].error) && !fs.existsSync(e1) && !fs.existsSync(e2b), r2);
    fs.renameSync = real.rename; fs.unlinkSync = real.unlink;
    const r3 = await call("delete /api/outputs/:name", { name: "screenshot_d.png" });
    check("…let go: ✕ moves it to the recycle bin", r3.code === 200 && r3.j.recycled === true && !fs.existsSync(d), r3);
    const r4 = await call("post /api/outputs/clear");
    check("Clear on an empty gallery: 0 moved, nothing failed", r4.j.ok && r4.j.cleared === 0 && r4.j.failed.length === 0, r4);
    const page = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8");
    check("the page reads both answers: ✕ says a refusal (appNote + status line), Clear lists what could not be moved, with the busy animation",
      /if \(!ok\) \{ gallerySay\(/.test(page) && /could not be moved:/.test(page) && /H3Busy\.task\("Clearing the gallery"/.test(page));
    done();
  })().catch((e) => { F++; console.log("FAIL: threw " + e.stack); done(); });
} catch (e) { F++; console.log("FAIL: threw " + (e && e.stack || e)); done(); }
function done() {
  fs.renameSync = real.rename; fs.unlinkSync = real.unlink; fs.copyFileSync = real.copy;
  try { core.setProject(was); } catch { /* default */ }
  try { fs.rmSync(core.projDir(PROJ), { recursive: true, force: true }); } catch { /* left */ }
  console.log("\nRESULT: " + P + " passed, " + F + " failed");
  process.exit(F ? 1 : 0);
}
