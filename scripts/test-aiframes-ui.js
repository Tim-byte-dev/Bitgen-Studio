// bitGen Studio — scripts/test-aiframes-ui.js (3.30.0): AI in-between frames and 🔏 Content Credentials in the running app.
// STAND-IN tools (scripts with the real command lines - the real rife-ncnn-vulkan and c2patool are not run here) are
// installed through 📦 install from a file (POST /api/bintools/<id>/install-zip, the Add-ons job); a clip slowed to 25 % with
// Speed ▸ Frames ▸ AI (RIFE) - no Download box when it is installed; 📤 Export ▸ 🔏 sign what is made (AI-made: yes); ⚙ Compile:
// the movie's slowed frames are RIFE's in-betweens, the master carries the manifest, the log says both. Then both are removed.
// Against the running app (H3_URL, default :8311). Refuses to run where RIFE or C2PA Tool is really installed (it would
// replace them) unless H3_TEST_TOOLS=1.
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const P = "zz_aif_" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "aifui_"));
const ff = (a) => execFileSync("ffmpeg", ["-v", "error", "-y"].concat(a));
const zipOf = (out, files, modes) => execFileSync("python3", ["-c", "import sys,zipfile,json\nz=zipfile.ZipFile(sys.argv[1],'w')\nm=json.loads(sys.argv[3])\nfor n,d in json.loads(sys.argv[2]).items():\n i=zipfile.ZipInfo(n); i.external_attr=(m.get(n,0o644))<<16; z.writestr(i,d)\nz.close()", out, JSON.stringify(files), JSON.stringify(modes || {})]);
const yavg = (f) => execFileSync("ffmpeg", ["-v", "error", "-i", f, "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-", "-f", "null", "-"], { encoding: "utf8" })
  .split("\n").filter((l) => /YAVG=/.test(l)).map((l) => +l.split("=")[1]);
const RIFE = "#!/usr/bin/env python3\n"
  + "import sys, os, shutil, json, subprocess\n"
  + "a = sys.argv[1:]; g = lambda k: a[a.index(k) + 1] if k in a else None\n"
  + "open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'calls.log'), 'a').write(json.dumps(a) + '\\n')\n"
  + "src = sorted(f for f in os.listdir(g('-i')) if f.endswith('.png')); n = int(g('-n')); k = n // len(src)\n"
  + "for i in range(n):\n"
  + "    s = os.path.join(g('-i'), src[i // k]); o = os.path.join(g('-o'), '%08d.png' % (i + 1))\n"
  + "    if i % k == 0: shutil.copyfile(s, o)\n"
  + "    else: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', s, '-vf', 'negate', o], check=True)\n";
const C2PA = "#!/usr/bin/env python3\n"
  + "import sys, json, os\n"
  + "a = sys.argv[1:]; g = lambda k: a[a.index(k) + 1]\n"
  + "open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'calls.log'), 'a').write(json.dumps(a) + '\\n')\n"
  + "m = json.load(open(g('-m')))\n"
  + "open(g('-o'), 'wb').write(open(a[0], 'rb').read() + b'C2PA' + json.dumps(m).encode())\n";

(async () => {
  const before = await Promise.all(["rife", "c2pa"].map((id) => api("/api/bintools/" + id)));
  if (before.some((s) => s.installed) && process.env.H3_TEST_TOOLS !== "1") {
    console.log("SKIP: RIFE or C2PA Tool is installed here - this test would replace it with a stand-in (H3_TEST_TOOLS=1 to run anyway)");
    console.log("\nRESULT: 0 failed"); process.exit(0);
  }
  const waitJob = async () => { for (let i = 0; i < 120; i++) { const j = (await api("/api/addons/job")).job; if (j && j.state !== "running") return j; await new Promise((r) => setTimeout(r, 250)); } return null; };
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  try {
    /* ---- 📦 install from a file: the stand-ins */
    const rz = path.join(T, "rife-ncnn-vulkan-20221029-ubuntu.zip"), cz = path.join(T, "c2patool.zip");
    zipOf(rz, { "rife-ncnn-vulkan-20221029-ubuntu/rife-ncnn-vulkan": RIFE, "rife-ncnn-vulkan-20221029-ubuntu/LICENSE": "MIT", "rife-ncnn-vulkan-20221029-ubuntu/rife-v4.6/flownet.bin": "B", "rife-ncnn-vulkan-20221029-ubuntu/rife-v4.6/flownet.param": "P" });
    zipOf(cz, { "c2patool/c2patool": C2PA, "c2patool/sample/es256_certs.pem": "CERT", "c2patool/sample/es256_private.key": "KEY" });
    const bad = await fetch(URL_ + "api/bintools/rife/install-zip", { method: "POST", body: Buffer.from("this is not an archive, just words") });
    check("📦 a file that is not a .zip / .tar.gz: 400 in words", bad.status === 400 && /not a \.zip or a \.tar\.gz/.test((await bad.json()).error));
    const up = async (id, f) => { const r = await fetch(URL_ + "api/bintools/" + id + "/install-zip", { method: "POST", body: fs.readFileSync(f) }); const j = await r.json(); return { ok: r.ok && j.ok, job: await waitJob() }; };
    const ur = await up("rife", rz), uc = await up("c2pa", cz);
    const st = await Promise.all(["rife", "c2pa"].map((id) => api("/api/bintools/" + id)));
    const ad = (await api("/api/addons")).addons.filter((a) => a.id === "rife" || a.id === "c2pa");
    check("both installed through the Add-ons job; Settings ▸ Add-ons shows them installed (reinstall / remove)",
      ur.ok && uc.ok && ur.job.state === "done" && uc.job.state === "done" && st.every((s) => s.installed) && ad.length === 2 && ad.every((a) => a.installed && a.actions.includes("remove")), { ur, uc, st, ad });

    /* ---- the project: a black clip with a tone, slowed to 25 % with AI frames */
    ff(["-f", "lavfi", "-i", "color=c=black:s=320x180:r=10:d=2", "-f", "lavfi", "-i", "sine=f=440:d=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", path.join(T, "aifblack.mp4")]);
    await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
    const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, "aifblack.mp4"))]), "aifblack.mp4");
    await fetch(URL_ + "api/passets", { method: "POST", body: fd });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlClipFx && window.TlDeliver && window.H3NeedInstall && document.getElementById("tlExport"), null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => {
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      if (document.getElementById("tlStage").classList.contains("off")) document.getElementById("tlStageTog").click();
      tl.video = [{ name: "aifblack.mp4", src: "video", in: 0, out: 1, dur: 2, start: 0, opacity: 1 }];
      tl.vlayers = []; tl.images = []; tl.audio = []; delete tl.deliver; delete tl.c2pa; if (tl.captions) tl.captions.visible = false;
      tlSave(); renderTimeline();
      window.__c = tl.video[0];
      TlCanvas.select(__c, TlCanvas.layerOf(__c));
    });
    await p.waitForTimeout(500);
    const opts = await p.evaluate(() => [...document.querySelectorAll("#tfxBlend option")].map((o) => o.value + ":" + o.textContent));
    check("Speed ▸ Frames: repeat, blend, optical flow, AI (RIFE)", JSON.stringify(opts) === '["dup:repeat","blend:blend","flow:optical flow","ai:AI (RIFE)"]', opts);
    await p.evaluate(() => { const d = document.getElementById("tfxSpeed"); d.open = true; const i = document.getElementById("tfxSp"); i.value = "25"; i.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(300);
    await p.evaluate(() => { TlCanvas.paintProps(); const s = document.getElementById("tfxBlend"); s.value = "ai"; s.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(800);
    const s1 = await p.evaluate(() => ({ fx: tl.video[0].fx, dlg: !!document.querySelector("dialog.nidlg[open]"), eff: effDur(tl.video[0]) }));
    check("Frames = AI stored on the clip (speed 25 %, 4 s); RIFE is installed, so no Download / Cancel box", s1.fx && s1.fx.blend === "ai" && s1.fx.speed === 0.25 && Math.abs(s1.eff - 4) < 1e-6 && !s1.dlg, s1);

    /* ---- 📤 Export ▸ 🔏 */
    await p.evaluate(() => TlDeliver.open());
    await p.waitForFunction(() => document.getElementById("tdlC2pa"), null, { timeout: 10000 });
    const leg = await p.evaluate(() => ({ sum: document.querySelector("#tdlC2paOwn summary").textContent, has: !!document.getElementById("tdlC2paAi") }));
    check("📤 Export has 🔏 Content Credentials; with no signer of yours it says the TEST certificate (untrusted)", leg.has && /TEST certificate - viewers show it as untrusted/.test(leg.sum), leg);
    await p.evaluate(() => { const a = document.getElementById("tdlC2paAi"); a.value = "yes"; a.dispatchEvent(new Event("change")); const c = document.getElementById("tdlC2pa"); c.checked = true; c.dispatchEvent(new Event("change")); });
    await p.waitForFunction(() => /ready/.test((document.getElementById("tdlC2paSt") || {}).textContent || ""), null, { timeout: 8000 }).catch(() => {});
    const c1 = await p.evaluate(() => ({ st: document.getElementById("tdlC2paSt").textContent, tl: tl.c2pa, send: TlDeliver.c2pa(), dlg: !!document.querySelector("dialog.nidlg[open]") }));
    check("ticking it: C2PA Tool is ready (no Download box), kept on the timeline, sent with ⚙ Compile",
      /✓ C2PA Tool is ready/.test(c1.st) && c1.tl.on === true && c1.tl.ai === "yes" && c1.send.on === true && c1.send.ai === "yes" && !c1.dlg, c1);
    await p.evaluate(() => { document.getElementById("tdlC2paCert").value = "/nowhere/me.pem"; document.getElementById("tdlC2paCert").dispatchEvent(new Event("change")); document.getElementById("tdlC2paKey").value = "/nowhere/me.key"; document.getElementById("tdlC2paKey").dispatchEvent(new Event("change")); });
    const badAns = p.waitForResponse((r) => /\/api\/export$/.test(r.url()), { timeout: 20000 }).catch(() => null);
    await p.evaluate(() => document.getElementById("tlExport").click());
    const br = await badAns, bj = br ? await br.json().catch(() => null) : null;
    check("a signer of yours that is not there: ⚙ Compile refused in words (400)", br && br.status() === 400 && /certificate \/nowhere\/me\.pem is not there/.test((bj || {}).error), { s: br && br.status(), bj });
    await p.evaluate(() => { localStorage.removeItem("bitgen.c2pa.signer"); });
    await p.waitForTimeout(1500);

    /* ---- ⚙ Compile */
    const answered = p.waitForResponse((r) => /\/api\/export$/.test(r.url()) && r.status() === 200, { timeout: 30000 }).catch(() => null);
    await p.evaluate(() => { document.getElementById("tlExport").click(); });
    const ar = await answered, job = ar ? await ar.json().catch(() => null) : null;
    let g = {};
    for (let i = 0; i < 300 && job && job.id; i++) { g = await (await fetch(URL_ + "api/jobs/" + job.id + "?log_from=0")).json(); if (g.status === "done" || g.status === "failed") break; await new Promise((r) => setTimeout(r, 1000)); }
    const file = g.output ? path.join(ROOT, "projects", P, g.output) : "";
    const log = (g.log || []).join("\n");
    check("⚙ Compile: done", g.status === "done" && fs.existsSync(file), { st: g.status, out: g.output, log: log.slice(-1500) });
    if (g.status === "done") {
      const calls = fs.readFileSync(path.join(ROOT, "tools", "rife", "calls.log"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
      check("RIFE was asked for 4x the frames of the played second (10 -> 40) with its rife-v4.6 model", calls.length === 1 && calls[0][calls[0].indexOf("-n") + 1] === "40" && /rife-v4\.6$/.test(calls[0][calls[0].indexOf("-m") + 1]), calls);
      const head = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-t", "4", "-c", "copy", "-f", "matroska", "-"]);
      const tmp = path.join(T, "m.mkv"); fs.writeFileSync(tmp, head);
      const ys = yavg(tmp).slice(0, 40), wh = ys.filter((y) => y > 200).length;
      check("the movie: 4 s slowed, 3 of every 4 frames are RIFE's in-betweens (white here), none repeated", ys.length >= 38 && wh >= 27 && wh <= 31, { n: ys.length, wh });
      const buf = fs.readFileSync(file), at = buf.lastIndexOf("C2PA"), man = at > 0 ? JSON.parse(buf.slice(at + 4).toString()) : null;
      const act = man && man.assertions[0].data.actions[0];
      check("the master carries the manifest: its own title, bitGen Studio + version, c2pa.created, AI-made (composite), the test signer",
        man && man.title === path.basename(file) && man.claim_generator_info[0].name === "bitGen Studio" && man.claim_generator_info[0].version === require(path.join(ROOT, "package.json")).version
        && act.action === "c2pa.created" && /compositeWithTrainedAlgorithmicMedia$/.test(act.digitalSourceType) && /sample[\\/]es256_certs\.pem$/.test(man.sign_cert), man);
      check("the log says both: AI frames (RIFE x4) and the credentials (partly made by AI, the TEST certificate, signed)",
        /AI frames \(RIFE x4\)/.test(log) && /🔏 Content Credentials: partly made by AI; signed with C2PA's TEST certificate/.test(log) && new RegExp(path.basename(file).replace(/\./g, "\\.") + " signed").test(log), log.slice(-1500));
    }
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test threw: " + (e && e.stack || e)); }
  finally {
    await b.close();
    for (const id of ["rife", "c2pa"]) { await api("/api/addons/" + id + "/remove", {}).catch(() => {}); await waitJob(); }
    const gone = await Promise.all(["rife", "c2pa"].map((id) => api("/api/bintools/" + id)));
    check("the stand-ins removed again (Add-ons ▸ remove)", gone.every((s) => !s.installed), gone);
    await api("/api/projects/load", { name: "default" }).catch(() => {});
    try { fs.rmSync(path.join(ROOT, "projects", P), { recursive: true, force: true }); } catch { /* left */ }
    fs.rmSync(T, { recursive: true, force: true });
    console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  }
})();
