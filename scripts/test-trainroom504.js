#!/usr/bin/env node
/* bitGen Studio 3.504.0 - "lora started and crashed, no log" / "the entire app crashed" (Tim, 22 Dec): lib/trainRoom.js (ComfyUI + the chat
 * model unloaded before a training run) and the run's log on the disk, written by the REAL misc/lora_worker.py with a stand-in ai-toolkit -
 * finished, failed, killed half way (the app gone), and its reader gone. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { spawn, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), R = require(path.join(ROOT, "lib", "trainRoom.js"));
const LT = require(path.join(ROOT, "lib", "loraTrain.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "tr504-")), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PY = process.platform === "win32" ? "python" : "python3";
(async () => {
  try {
    const deps = (o) => { const did = []; return { did, settle: 0, core: { llamaState: () => ({ proc: o.chat ? {} : null }), stopLlama: () => did.push("chat") },
      comfy: { freeMemory: async () => { did.push("free"); await sleep(30); return o.off ? { ok: false, error: "ComfyUI is not reachable at x" } : { ok: true, line: "VRAM: 2 -> 30" }; }, stop: () => { did.push("stop"); return { stopped: true }; }, ensure: async () => did.push("start") },
      freemem: () => o.ram * 2 ** 30 }; };
    const go = async (job, d) => { let n = 0; for (;;) { const g = R.gate(job, d); if (!g) return n; n++; await sleep(10); } };
    const a = deps({ chat: true, ram: 80 }), j = { params: { mode: "lora_train", lora: {} } };
    const waits = await go(j, a);
    check("a training job waits while the chat model and ComfyUI are unloaded, then goes", waits > 0 && a.did.join() === "chat,free" && /chat model was unloaded/.test(j.params.lora.room.join()) && /VRAM: 2 -> 30/.test(j.params.lora.room.join()), [waits, a.did, j.params.lora.room]);
    const b = deps({ ram: 9 }), j2 = { params: { mode: "ft_llm", ft: {} } }; await go(j2, b);
    check("RAM still short: ComfyUI is stopped too, and it says so", b.did.join() === "free,stop" && /ComfyUI was stopped/.test(j2.params.ft.room.join()), b.did);
    R.after(j2, b); R.after(j2, b); R.after(j, a); await sleep(10);
    check("the run ended: the ComfyUI it stopped starts again - once; one that was not stopped is left alone", b.did.join() === "free,stop,start" && a.did.join() === "chat,free", [b.did, a.did]);
    const c = deps({ ram: 80, off: true }), j3 = { params: { mode: "lora_train", lora: {} } }; await go(j3, c);
    check("no ComfyUI running: nothing to complain about", !/ComfyUI/.test(j3.params.lora.room.join()), j3.params.lora.room);
    const e = deps({ ram: 80 }); check("a render is not held", R.gate({ params: { mode: "t2v" } }, e) === null && !e.did.length);

    // the real worker
    const AT = path.join(T, "aitk"); fs.mkdirSync(AT, { recursive: true });
    require("./fixtures/aitk-standin.js").stub(AT);
    fs.writeFileSync(path.join(AT, "run.py"), "import os,sys,time\nprint('loading the model')\nm=os.environ.get('TR_MODE')\n"
      + "if m=='hang':\n  print('step one'); time.sleep(60)\nif m=='slow':\n  time.sleep(2); print('after the reader went')\nsys.exit(7)\n");
    const py = spawnSync(PY, ["-c", "import sys;print(sys.executable)"], { encoding: "utf8" }).stdout.trim();
    const mk = (n) => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); const cfg = path.join(d, "config.yaml"); fs.mkdirSync(path.join(d, "dataset")); fs.writeFileSync(path.join(d, "dataset", "a.png"), "x"); fs.writeFileSync(path.join(d, "dataset", "a.txt"), "a tiger");
      fs.writeFileSync(cfg, LT.toYaml(LT.buildConfig(LT.normalize({ name: n, preset: LT.PRESETS[0].id }), { dataset: path.join(d, "dataset"), training_folder: path.join(d, "output") })));
      const jf = path.join(d, "job.json"); fs.writeFileSync(jf, JSON.stringify({ params: { mode: "lora_train", lora: { name: n, config: cfg, aitk_dir: AT, python: py, job_dir: d, output: d, log: R.newLog(d), room: ["ComfyUI's models were unloaded"], steps: 5, images: 3 } } })); return { d, jf }; };
    const W = path.join(ROOT, "misc", "lora_worker.py"), env = (m) => Object.assign({}, process.env, { TR_MODE: m });
    const f = mk("fails"), r = spawnSync(PY, ["-u", W, f.jf], { env: env(""), encoding: "utf8" }), lf = R.last(f.d, T);
    check("a run that fails: its log on the disk - the room made, the memory, ai-toolkit's words, the exit code", r.status === 7 && lf && lf.ended && lf.code === 7 && /ComfyUI's models/.test(lf.lines.join("\n")) && /free: RAM [\d.]+ GB/.test(lf.lines.join("\n")) && /loading the model/.test(lf.lines.join("\n")), [r.status, r.stdout.slice(-300), lf]);
    const k = mk("killed"), p = spawn(PY, ["-u", W, k.jf], { env: env("hang"), stdio: "ignore", detached: true });
    for (let i = 0; i < 100; i++) { await sleep(150); const l = R.last(k.d, T); if (l && /loading the model/.test(l.lines.join())) break; }
    fs.mkdirSync(path.join(T, "logs"), { recursive: true });
    fs.writeFileSync(path.join(T, "logs", "electron-crash.log"), "2020-01-01T00:00:00.000Z renderer gone: old\n" + new Date().toISOString() + ' gpu gone: {"reason":"crashed"}\n' + new Date().toISOString() + " start 3.504.0: caches\n");
    try { process.kill(process.platform === "win32" ? p.pid : -p.pid, "SIGKILL"); } catch { /* gone */ }
    const lk = R.last(k.d, T);
    check("killed half way: the log is there, marked as cut off, with the app's own crash lines from that time only", lk && !lk.ended && /loading the model/.test(lk.lines.join()) && lk.app.length === 1 && /gpu gone/.test(lk.app[0]), lk);
    const g = mk("orphan"), q = spawn(PY, ["-u", W, g.jf], { env: env("slow"), stdio: ["ignore", "pipe", "pipe"] });
    await new Promise((res) => q.stdout.on("data", (x) => { if (/loading the model/.test(String(x))) res(); }).on("close", res)); q.stdout.destroy(); q.stderr.destroy();
    await new Promise((res) => q.on("exit", res)); const lo = R.last(g.d, T);
    check("the app that read it is gone: the log goes on to the end", lo && lo.ended && /after the reader went/.test(lo.lines.join()), lo);
    for (let i = 0; i < 14; i++) { fs.writeFileSync(R.newLog(g.d), "x"); await sleep(3); }
    check("the last 10 logs are kept", R.logsOf(g.d).length === R.KEEP, R.logsOf(g.d).length);
  } catch (e) { check("no error", false, e.stack); }
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
