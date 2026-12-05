#!/usr/bin/env node
/* bitGen Studio 3.188.0 — 🌐 360 VIDEO FROM TEXT (lib/ltx360.js + routes/ltx.js + static/ltx360.js wiring).
 * Tim: "yeh build it but make our own and try to fix the seam". LTX 2.3 + the 360 LoRA on bitGen's own LTX 2.3 style:
 * 2:1, the trigger first, the LoRA asked of ltx_worker.py, the job marked for the seam fix + 360 metadata; refused in words
 * on LTX 2.5 / other modes. The route with core.makeJob caught. (The seam itself: scripts/test-ltx360.py.) */
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const X = require(path.join(ROOT, "lib", "ltx360.js"));

check("size: 2:1 from the long side, 768 - 2048, multiples of 64 (the half a multiple of 32)",
  JSON.stringify([X.size(1280, 720), X.size(720, 1280), X.size(3000, 100), X.size(300, 200), X.size(1500, 800)])
  === JSON.stringify([{ width: 1280, height: 640 }, { width: 1280, height: 640 }, { width: 2048, height: 1024 }, { width: 768, height: 384 }, { width: 1472, height: 736 }]));
check("prompt: the LoRA's trigger first, never twice; empty = the trigger alone",
  X.prompt("a waterfall in a forest") === "A 360-degree panoramic video, a waterfall in a forest" && X.prompt("A 360-degree panoramic video of a beach") === "A 360-degree panoramic video of a beach" && X.prompt("") === "A 360-degree panoramic video.");
const base = () => ({ mode: "ltx", ltx_mode: "t2v", ltx_label: "Text to video", ltx_family: "ltx23", prompt: "a waterfall", width: 1280, height: 720 });
let p = base(), r = X.apply(p);
check("apply (LTX 2.3, text): 2:1, the trigger, the LoRA asked (LTX2.3_360vr @ 0.6, a fallback pattern, its page), the seam + metadata marked",
  !r.error && p.width === 1280 && p.height === 640 && /^A 360-degree panoramic video, a waterfall$/.test(p.prompt) && p.pano_lora.path === "LTX2.3_360vr.safetensors"
  && p.pano_lora.weight === 0.6 && /360/.test(p.pano_lora.re) && /civitai\.com\/models\/2327337/.test(p.pano_lora.page) && p.pano360.seam === true && p.pano360.mode === "mono360"
  && r.notes.some((n) => /2:1/.test(n)) && / · 🌐 360$/.test(p.ltx_label), { p, r });
p = base(); X.apply(p, { seam: false });
check("…seam off: only the metadata (pano360.seam false)", p.pano360.seam === false);
check("refused in words: an LTX 2.5 style; LTX 2.3 first / last frame or 3D render -> real",
  /LTX 2\.3 style/.test(X.apply(Object.assign(base(), { ltx_family: "ltx25" })).error) && /Text or Image to video/.test(X.apply(Object.assign(base(), { ltx_mode: "flf", ltx_label: "First / last frame" })).error)
  && /Text or Image to video/.test(X.apply(Object.assign(base(), { ltx_mode: "3dreal" })).error) && !X.apply(Object.assign(base(), { ltx_mode: "i2v" })).error);
check("the licence is said (the LoRA's page states none)", /states no licence/.test(X.LICENCE) && /personal use/.test(X.LICENCE));

// wiring
const R = fs.readFileSync(path.join(ROOT, "routes", "ltx.js"), "utf8"), W = fs.readFileSync(path.join(ROOT, "misc", "ltx_worker.py"), "utf8");
const IX = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8"), DK = fs.readFileSync(path.join(ROOT, "ext", "promptdock", "dock.html"), "utf8");
check("routes/ltx.js: pano360=1 -> lib/ltx360.apply after the job params, refused with 400, its notes in the job log",
  /if \(b\.pano360 === "1"\) \{\s*pano = require\("\.\.\/lib\/ltx360"\)\.apply\(p, \{ seam: b\.pano360_seam !== "0" \}\);/.test(R) && /job\.log\.push\("\[360\] " \+ n\)/.test(R));
check("ltx_worker.py: the 360 LoRA added to the style's LoRAs (stops in words when ComfyUI lacks it), pano_finish after BOTH download places",
  /pl = params\.get\("pano_lora"\)/.test(W) && /🌐 360 needs the 360 LoRA in ComfyUI's loras/.test(W) && (W.match(/pano_finish\(output_dir \/ name, params\)/g) || []).length === 2
  && /import pano360_seam as _PS/.test(W) && /_VR\.inject\(path, pz\.get\("mode"\) or "mono360"\)/.test(W));
check("the prompt docker: the 🌐 360 button (hidden until an LTX 2.3 style), static/ltx360.js loaded, ltxModePaint paints it, submitLtx sends it",
  /<button id="ltx360Btn" class="ghost" type="button" hidden aria-pressed="false"/.test(DK) && /<script src="\/static\/ltx360\.js"><\/script>/.test(IX)
  && /H3Ltx360\.paint\(is23, sel \? sel\.value : "auto"\)/.test(IX) && /H3Ltx360\.fields\(fd\)/.test(IX));
check("nothing in misc/server.js", !/ltx360|pano360/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")));

// the route (core.makeJob caught)
(async () => {
  const core = require(path.join(ROOT, "lib", "core.js"));
  const styles = require(path.join(ROOT, "lib", "styles.js"));
  const st = styles.read(core.STYLES_DIR, "video").find((s) => s.arch === "ltx-2.3");
  if (!st) { console.log("(no LTX 2.3 style in this install - the route legs skipped)"); return done(); }
  const made = []; const keep = core.makeJob; core.makeJob = (q) => { made.push(q); return { id: "j" + made.length, log: [] }; };
  const express = require("express"), app = express(); app.use(express.json()); require(path.join(ROOT, "routes", "ltx.js")).mount(app);
  const srv = http.createServer(app); await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  const U = "http://127.0.0.1:" + srv.address().port + "/api/ltx";
  const post = async (f) => { const fd = new FormData(); for (const [k, v] of Object.entries(f)) fd.append(k, v); const res = await fetch(U, { method: "POST", body: fd }); return { status: res.status, j: await res.json() }; };
  try {
    let a = await post({ prompt: "a waterfall", ltx_mode: "t2v", video_style_id: st.id, width: "1280", height: "720", seconds: "4", seed: "3", pano360: "1" });
    const q = made[0] || {};
    check("POST /api/ltx pano360=1 (LTX 2.3, text): the job is 1280x640 with the trigger, pano_lora + pano360, the note says 360",
      a.status === 200 && q.width === 1280 && q.height === 640 && /^A 360-degree panoramic video, a waterfall/.test(q.prompt) && q.pano_lora && q.pano360 && q.pano360.seam === true && /360/.test(a.j.note), { a, q: { w: q.width, h: q.height, p: q.prompt } });
    a = await post({ prompt: "x", ltx_mode: "t2v", video_style_id: st.id, width: "1280", height: "720", seconds: "4", pano360: "1", pano360_seam: "0" });
    check("…pano360_seam=0 = the seam left", (made[1] || {}).pano360 && made[1].pano360.seam === false);
    a = await post({ prompt: "x", ltx_mode: "flf", video_style_id: st.id, width: "1280", height: "720", seconds: "4", pano360: "1" });
    check("…first / last frame + 360 -> refused (400) in words (the LTX check or the 360 one)", a.status === 400 && !!a.j.error && made.length === 2, a);
    a = await post({ prompt: "x", ltx_mode: "t2v", video_style_id: st.id, width: "1280", height: "720", seconds: "4" });
    check("…without pano360: an ordinary job (no 360 fields, the size as asked - 720 snapped to 736 by LTX)", (made[2] || {}).width === 1280 && made[2].height === 736 && !made[2].pano360 && !made[2].pano_lora, { a, m: made[2] && { w: made[2].width, h: made[2].height } });
  } catch (e) { check("the route run finished", false, String(e && e.stack || e)); }
  finally { core.makeJob = keep; srv.close(); for (const q of made) try { if (q.workdir) fs.rmSync(q.workdir, { recursive: true, force: true }); } catch { /* fine */ } }
  done();
})();
function done() { console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); }
