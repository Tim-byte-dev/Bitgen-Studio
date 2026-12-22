#!/usr/bin/env node
/* bitGen Studio 3.503.0 - ▶ Start training survives a write Windows refuses (Tim: "lora still doesn't start training - EBADF: bad file
 * descriptor, write"). fs.writeFileSync is made to refuse like his PC: once / always for a file / for a whole folder. lib/safeWrite.js, then
 * the REAL lib/loraTrain.js start() in a temp project (the queue's makeJob stood in), then the real queue with a refused job file. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const L = (f) => require(path.join(ROOT, "lib", f));
const T = fs.mkdtempSync(path.join(os.tmpdir(), "sw503-")), real = fs.writeFileSync;
const ebadf = () => Object.assign(new Error("EBADF: bad file descriptor, write"), { code: "EBADF", syscall: "write", errno: -4083 });
/** refuse(f) -> true = this write is denied */
const withRefusal = async (refuse, fn) => { fs.writeFileSync = function (f, ...a) { if (refuse(String(f))) throw ebadf(); return real.call(fs, f, ...a); }; try { return await fn(); } finally { fs.writeFileSync = real; } };
const rd = (f) => fs.readFileSync(f, "utf8");
(async () => {
  const SW = L("safeWrite.js"), LT = L("loraTrain.js"), core = L("core.js"), AF = L("aitkFind.js");
  const k = { projDir: core.projDir, getProject: core.getProject, makeJob: core.makeJob };
  try {
    const f = path.join(T, "a.txt");
    check("writeText: straight in; the same words again = not touched", SW.writeText(f, "one") === "direct" && SW.writeText(f, "one") === "same");
    let n = 0; await withRefusal((x) => x === f && n++ < 2, async () => check("refused twice (a scanner let go): the third try is in", SW.writeText(f, "two") === "direct" && rd(f) === "two"));
    await withRefusal((x) => x === f, async () => check("that file always refused: a new one renamed over it, nothing left beside it", SW.writeText(f, "three") === "replaced" && rd(f) === "three" && fs.readdirSync(T).join() === "a.txt", fs.readdirSync(T)));
    let e1 = null; await withRefusal(() => true, async () => { try { SW.writeText(f, "four", "the config"); } catch (e) { e1 = e; } });
    check("everything refused: an error naming the step, the file and what to allow; the old file still there", e1 && /could not write the config - Windows refused it \(EBADF\)/.test(e1.message) && e1.message.includes(f) && /Controlled folder access/.test(e1.message) && rd(f) === "three", e1 && e1.message);
    let e2 = null; try { SW.writeText(path.join(T, "none", "x.txt"), "x"); } catch (e) { e2 = e; }
    check("another kind of error (no such folder) is not retried", e2 && e2.code === "ENOENT");

    // the real start()
    core.projDir = () => path.join(T, "proj"); core.getProject = () => "P503";
    const jobs = []; core.makeJob = (p) => { jobs.push(p); return { id: "j" + jobs.length, params: p, log: [], status: "queued", created: 0, chunk: {} }; };
    const real0 = AF.find; const fake = { ready: true, dir: "/aitk", python: "python", state: "ready" };
    for (const key of Object.keys(AF)) if (/^(find|status|state|look)$/.test(key) && typeof AF[key] === "function") AF[key] = () => fake;
    LT.save({ name: "riley", kind: "lora", preset: "zimage_turbo", trigger: "r1ly" });
    LT.addImage("riley", "a.png", Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64"));
    const d = LT.jobDir("riley");
    const go = async (refuse) => { let r = null, e = null; await withRefusal(refuse, async () => { try { r = LT.start("riley"); } catch (x) { e = x; } }); return { r, e: e && e.message, p: (jobs[jobs.length - 1] || {}).lora }; };
    const base = await go(() => false);
    check("▶ Start with nothing refused: queued with the job folder's config.yaml", base.r && base.p.config === path.join(d, "config.yaml") && /name: "riley"/.test(rd(base.p.config)), base);
    for (const [what, re] of [["config.yaml", /config\.yaml$/], ["a caption", /dataset[\\/]a\.txt$/], ["the run record", /\.bitgen-run\.json$/]]) {
      if (what === "config.yaml") fs.writeFileSync(path.join(d, "config.yaml"), "old"); else if (what === "a caption") LT.setCaption("riley", "a.png", "plain");
      const was = jobs.length, g = await go((x) => re.test(x) && !/\.new$/.test(x));
      check(`▶ Start with ${what} refused (his EBADF): it still queues`, g.r && jobs.length === was + 1 && /name: "riley"/.test(rd(g.p.config)), g);
    }
    fs.writeFileSync(path.join(d, "config.yaml"), "old");
    const g2 = await go((x) => x.startsWith(d));
    check("▶ Start with the WHOLE job folder refused: queued with a config beside the queue's jobs, and the notes say so", g2.r && !g2.p.config.startsWith(d) && /name: "riley"/.test(rd(g2.p.config)) && g2.p.notes.some((x) => /this run uses/.test(x)), g2);
    if (g2.p) fs.rmSync(g2.p.config, { force: true });

    // the real queue: a refused job file fails that job, and the queue goes on
    core.projDir = k.projDir; core.getProject = k.getProject; core.makeJob = k.makeJob;
    let j = null; await withRefusal((x) => /jobs[\\/][0-9a-f]{12}[\\/]/.test(x), async () => { j = core.makeJob({ mode: "download", prompt: "t503", url: "" }); await new Promise((ok) => setTimeout(ok, 1500)); });
    check("the queue: a job whose file cannot be written FAILS with the reason (it stayed \"running\" and blocked every job after it)", j.status === "failed" && j.log.some((l) => /not started - could not write the queue's job file/.test(l)), { s: j.status, log: j.log.slice(-3) });
    fs.rmSync(j.dir, { recursive: true, force: true });
    const J = rd(path.join(ROOT, "static", "loratrain.js"));
    check("the page: a save that failed stops there with its own reason", /not started - the job's settings were not saved: /.test(J));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  fs.writeFileSync = real; Object.assign(core, k); fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
