// bitGen Studio — scripts/test-stickers-ui.js (3.29.0): 😀 Stickers, emoji and GIFs in the running app - the library opens
// from the timeline's menu bar; a search finds an emoji by its Unicode name; a click puts it on a new image layer at the marker,
// picked, a third of the picture high (a trimmed PNG of the emoji in the project); a built-in sticker comes in the colour picked
// and with its own word; ⬆ Import fills 📁 Mine (a GIF marked ▶, a PNG, an SVG); tags make a search find a sticker; the GIF goes
// on a VIDEO layer as a looping transparent clip; 🕘 Recent; ✕ deletes (into .deleted); and the COMPILED MOVIE shows the GIF
// moving and the emoji where the canvas put them. Against the running app (H3_URL, default :8311).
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
const P = "zz_stk_" + process.pid, TAG = "zzstk" + process.pid;
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const T = fs.mkdtempSync(path.join(os.tmpdir(), "stickersui_"));
const ff = (a) => execFileSync("ffmpeg", ["-v", "error", "-y"].concat(a));
// the base picture (grey, 640 x 360, 4 s), a transparent animated GIF (a yellow box sliding right, 1 s loop), a still PNG, an SVG
ff(["-f", "lavfi", "-i", "color=c=0x606060:s=640x360:r=30:d=4", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(T, "base.mp4")]);
ff(["-f", "lavfi", "-i", "color=c=black@0.0:s=120x80:r=10:d=1,format=rgba,geq=r='255':g='220':b='0':a='if(between(X,mod(T*100,100),mod(T*100,100)+20)*between(Y,20,60),255,0)',split[a][b];[a]palettegen=reserve_transparent=1[p];[b][p]paletteuse=alpha_threshold=128", "-loop", "0", path.join(T, TAG + "_slide.gif")]);
ff(["-f", "lavfi", "-i", "color=c=0x22aa44:s=100x100", "-frames:v", "1", path.join(T, TAG + "_green.png")]);
fs.writeFileSync(path.join(T, TAG + "_dot.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#3366ff"/></svg>');
const rgbAt = (file, t, x, y, W) => { const b = execFileSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", file, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]); const i = (y * W + x) * 3; return [b[i], b[i + 1], b[i + 2]]; };
const frame = (file, t) => execFileSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", file, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);

(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  const stkDir = path.join(ROOT, "projects", "Stickers");
  try {
    await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
    const fd = new FormData(); fd.append("file", new Blob([fs.readFileSync(path.join(T, "base.mp4"))]), "base.mp4");
    await fetch(URL_ + "api/passets", { method: "POST", body: fd });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlStickers && document.getElementById("tlStkBtn"), null, { timeout: 30000 });
    await p.waitForTimeout(2000);
    await p.evaluate(() => {
      try { localStorage.removeItem("h3.stickers"); } catch (e) { /* fine */ }
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      tl.video = [{ name: "base.mp4", src: "video", in: 0, out: 4, dur: 4, start: 0, opacity: 1 }];
      tl.vlayers = []; tl.images = []; tl.audio = []; if (tl.captions) tl.captions.visible = false;
      tlSave(); renderTimeline(); tlSeek(0.5);
    });
    await p.waitForFunction(() => TlCanvas.state.W === 640 && TlCanvas.state.H === 360, null, { timeout: 10000 }).catch(() => {});

    /* ---- the library */
    await p.click("#tlStkBtn");
    await p.waitForFunction(() => document.querySelectorAll("#tstkGrid .tstk-t").length > 50, null, { timeout: 15000 }).catch(() => {});
    const o = await p.evaluate(() => ({ open: document.getElementById("tlStkDlg").open, tiles: document.querySelectorAll("#tstkGrid .tstk-t").length, first: (document.querySelector("#tstkGrid .tstk-t") || {}).title,
      chips: [...document.querySelectorAll("#tstkTools .tstk-chips button")].map((x) => x.textContent) }));
    check("😀 on the timeline's menu bar opens the library on 😀 Emoji: the Smileys group, the group chips (no Component)",
      o.open && o.tiles > 50 && /grinning face/.test(o.first) && o.chips.includes("Animals & Nature") && !o.chips.includes("Component"), o);

    /* ---- search -> an emoji */
    await p.fill("#tstkQ", "party popper");
    await p.waitForFunction(() => document.querySelector('#tstkGrid .tstk-t[title="party popper"]'), null, { timeout: 5000 }).catch(() => {});
    const s1 = await p.evaluate(() => [...document.querySelectorAll("#tstkGrid .tstk-t")].map((x) => x.dataset.k + ":" + x.title));
    check("🔍 “party popper” finds the 🎉 emoji by its Unicode name", s1.some((x) => x === "emoji:party popper"), s1);
    await p.click('#tstkGrid .tstk-t[title="party popper"]');
    await p.waitForFunction(() => TlStickers.state.last && TlStickers.state.last.clip && /emoji/.test(TlStickers.state.last.clip.name), null, { timeout: 15000 }).catch(() => {});
    const e1 = await p.evaluate(() => { const L = tl.images[tl.images.length - 1], c = L && L.clips[0]; return { n: tl.images.length, L: L && L.name, c, picked: typeof tlSelClip !== "undefined" && tlSelClip === c, msg: document.getElementById("tstkMsg").textContent, a: TlStickers.state.last.asset }; });
    check("a click: 🎉 on a NEW image layer at the marker (0.5 s, 4 s long), picked for the Move tool, the message says where",
      e1.n === 1 && e1.c && /^stk_emoji_party_popper_[0-9a-f]{10}\.png$/.test(e1.c.name) && Math.abs(e1.c.start - 0.5) < 1e-6 && e1.c.len === 4 && e1.picked && /on I1 at 0\.50 s/.test(e1.msg), e1);
    const sz = e1.a.w && e1.a.h ? e1.c.tf.scale * Math.min(e1.a.w, 640) * e1.a.h / e1.a.w : 0;
    check("…a third of the picture high (" + Math.round(sz) + " of 360 px), centred; the emoji PNG trimmed to what was drawn", Math.abs(sz - 120) < 2 && e1.c.tf.x === 0 && e1.c.tf.y === 0 && e1.a.w < 640 && e1.a.h < 640 && e1.a.w > 100, e1.a);
    check("…the PNG is in the project's images (an asset)", fs.existsSync(path.join(ROOT, "projects", P, "images", e1.c.name)));

    /* ---- a built-in sticker in a colour, with a word */
    await p.fill("#tstkQ", "");
    await p.click('#tlStkDlg .tstk-tabs button[data-tab="pack"]');
    await p.evaluate(() => { const c = document.getElementById("tstkCol"); c.value = "#1188ff"; c.dispatchEvent(new Event("input")); const w = document.getElementById("tstkWord"); w.value = "HOT"; w.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(300);
    await p.click('#tstkGrid .tstk-t[data-id="star"]');
    await p.waitForFunction(() => TlStickers.state.last && /^stk_star_/.test(TlStickers.state.last.clip.name), null, { timeout: 15000 }).catch(() => {});
    const starName = await p.evaluate(() => TlStickers.state.last.clip.name);
    const col = await p.evaluate(async (n) => { const im = new Image(); im.src = "/passets/images/" + encodeURIComponent(n); await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); return [...g.getImageData(im.width >> 1, Math.round(im.height * 0.55), 1, 1).data]; }, starName);
    check("✨ Stickers: the star in the colour picked (#1188ff at its middle)", Math.abs(col[0] - 0x11) < 12 && Math.abs(col[1] - 0x88) < 12 && Math.abs(col[2] - 0xff) < 12 && col[3] === 255, col);
    await p.click('#tstkGrid .tstk-t[data-id="new"]');
    await p.waitForFunction(() => TlStickers.state.last && /^stk_new_/.test(TlStickers.state.last.clip.name), null, { timeout: 15000 }).catch(() => {});
    const hot = await p.evaluate(() => { const svg = H3StickerPack.svgOf("new", "#1188ff", "HOT"); return { tile: decodeURIComponent((document.querySelector('#tstkGrid .tstk-t[data-id="new"] img') || {}).src || ""), has: /HOT/.test(svg) }; });
    check("…a badge says the word given (NEW -> HOT) - in the tile and the sticker made", /HOT/.test(hot.tile) && hot.has, hot.tile.slice(0, 120));

    /* ---- 📁 Mine: import (a GIF, a PNG, an SVG) */
    await p.click('#tlStkDlg .tstk-tabs button[data-tab="mine"]');
    await p.setInputFiles("#tstkFile", [path.join(T, TAG + "_slide.gif"), path.join(T, TAG + "_green.png"), path.join(T, TAG + "_dot.svg")]);
    await p.waitForFunction((t) => [...document.querySelectorAll("#tstkGrid .tstk-t")].filter((x) => x.dataset.id.startsWith(t)).length === 3, TAG, { timeout: 15000 }).catch(() => {});
    const m1 = await p.evaluate((t) => [...document.querySelectorAll("#tstkGrid .tstk-t")].filter((x) => x.dataset.id.startsWith(t)).map((x) => ({ id: x.dataset.id, anim: x.dataset.anim, badge: !!x.querySelector(".tstk-a"), type: x.dataset.type })), TAG);
    check("📁 ⬆ Import: the three files in your Stickers folder (every project), the GIF marked ▶ GIF", m1.length === 3 && m1.some((x) => /slide\.gif$/.test(x.id) && x.anim === "1" && x.badge && x.type === "gif") && m1.some((x) => /green\.png$/.test(x.id) && x.anim === "0")
      && m1.some((x) => /dot\.svg$/.test(x.id) && x.type === "svg") && fs.existsSync(path.join(stkDir, TAG + "_slide.gif")), m1);
    await api("/api/stickers/tags", { name: TAG + "_green.png", tags: "grass, lawn" });
    await p.evaluate(() => TlStickers.reload());
    await p.fill("#tstkQ", "lawn");
    await p.waitForTimeout(400);
    const m2 = await p.evaluate(() => [...document.querySelectorAll("#tstkGrid .tstk-t")].map((x) => x.dataset.id));
    check("🏷 tags: a search for “lawn” finds the tagged PNG (and nothing else of yours)", m2.includes(TAG + "_green.png") && !m2.includes(TAG + "_slide.gif"), m2);
    await p.fill("#tstkQ", "");
    await p.click('#tlStkDlg .tstk-tabs button[data-tab="mine"]');
    await p.click('#tstkGrid .tstk-t[data-id="' + TAG + '_dot.svg"]');
    await p.waitForFunction(() => TlStickers.state.last && /dot_svg|_dot/.test(TlStickers.state.last.clip.name), null, { timeout: 15000 }).catch(() => {});
    const sv = await p.evaluate(() => ({ name: TlStickers.state.last.clip.name, kind: TlStickers.state.last.asset.kind }));
    check("an SVG of yours: drawn into a PNG, on an image layer", /\.png$/.test(sv.name) && sv.kind === "image", sv);

    /* ---- the GIF: a looping transparent clip on a video layer */
    await p.evaluate(() => { document.getElementById("tstkLen").value = "3"; document.getElementById("tstkLen").dispatchEvent(new Event("change")); tlSeek(0); });
    await p.click('#tstkGrid .tstk-t[data-id="' + TAG + '_slide.gif"]');
    await p.waitForFunction(() => TlStickers.state.last && /\.webm$/.test(TlStickers.state.last.clip.name), null, { timeout: 30000 }).catch(() => {});
    const g1 = await p.evaluate(() => { const L = tl.vlayers[tl.vlayers.length - 1], c = L && L.clips[0]; return { L: L && L.name, c, n: tl.vlayers.length }; });
    const gf = g1.c ? path.join(ROOT, "projects", P, "video", g1.c.name) : "";
    const tags = gf && fs.existsSync(gf) ? execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name:stream_tags=alpha_mode:format=duration", "-of", "compact", gf], { encoding: "utf8" }) : "";
    check("the GIF: on a NEW video layer (V2) at 0 s, 3 s long, its transparent looping WebM in the project (vp9, alpha_mode=1, 3 s)",
      g1.n === 1 && g1.L === "V2" && g1.c.src === "video" && g1.c.start === 0 && g1.c.out === 3 && /vp9/.test(tags) && /alpha_mode=1/.test(tags) && /duration=3\.0/.test(tags), { g1, tags });
    check("…sized a third of the picture high (80 px GIF -> scale 1.5)", g1.c && Math.abs(g1.c.tf.scale - 1.5) < 1e-3, g1.c && g1.c.tf);

    /* ---- 🕘 Recent */
    await p.click('#tlStkDlg .tstk-tabs button[data-tab="recent"]');
    const rc = await p.evaluate(() => [...document.querySelectorAll("#tstkGrid .tstk-t")].map((x) => x.dataset.k + ":" + x.dataset.id));
    check("🕘 Recent: the last ones used, newest first (the GIF, the SVG, the badge, the star, the emoji)", rc[0] === "mine:" + TAG + "_slide.gif" && rc.includes("pack:star") && rc.includes("emoji:🎉"), rc);

    /* ---- the compiled movie: the GIF moves, the emoji is there */
    await p.evaluate(() => {
      // the emoji on the right, the GIF on the left; the badges / SVG / star layers off (a clean picture)
      tl.images.forEach((L) => { const c = L.clips[0]; if (/emoji/.test(c.name)) { c.tf = Object.assign({}, c.tf, { x: 200 }); c.start = 0; c.len = 4; } else L.visible = false; });
      tl.vlayers[0].clips[0].tf = Object.assign({}, tl.vlayers[0].clips[0].tf, { x: -200 });
      tlSave(); renderTimeline();
    });
    const answered = p.waitForResponse((r) => /\/api\/export$/.test(r.url()), { timeout: 20000 }).catch(() => null);
    await p.evaluate(() => document.getElementById("tlExport").click());
    const ar = await answered, job = ar ? await ar.json().catch(() => null) : null;
    let st = "", out = "";
    for (let i = 0; i < 240 && job; i++) { const g = await api("/api/jobs/" + job.id); st = g.status; out = g.output; if (st === "done" || st === "failed") break; await new Promise((r) => setTimeout(r, 1000)); }
    const file = out ? path.join(ROOT, "projects", P, out) : "";
    check("⚙ Compile: done", st === "done" && fs.existsSync(file), { st, out });
    if (st === "done") {
      // the GIF's box (scaled 1.5: 180 x 120, centred 200 px left of the middle) - where its yellow is, at two moments
      const yel = (t) => { const f = frame(file, t); let xs = []; for (let y = 140; y < 220; y += 4) for (let x = 30; x < 210; x++) { const i = (y * 640 + x) * 3; if (f[i] > 200 && f[i + 1] > 170 && f[i + 2] < 90) xs.push(x); } return xs.length ? [Math.min(...xs), xs.length] : [-1, 0]; };
      const a = yel(0.1), c = yel(0.55);
      check("the movie: the GIF's yellow box is there and MOVES (left edge " + a[0] + " px at 0.1 s, " + c[0] + " px at 0.55 s)", a[1] > 50 && c[1] > 50 && c[0] - a[0] > 40, { a, c });
      const bg = rgbAt(file, 0.1, 40, 300, 640);
      check("…the GIF's transparent part shows the picture under it (grey, not black)", bg.every((v) => Math.abs(v - 0x60) < 14), bg);
      const em = rgbAt(file, 1, 520, 180, 640);
      check("…and the emoji is drawn where the canvas put it (not the grey background)", !em.every((v) => Math.abs(v - 0x60) < 14), em);
    }

    /* ---- ✕ deletes (kept in .deleted) */
    await p.click('#tlStkDlg .tstk-tabs button[data-tab="mine"]');
    await p.evaluate((t) => { window.appConfirm = () => Promise.resolve(true); document.querySelector('#tstkGrid .tstk-t[data-id="' + t + '_green.png"] .tstk-x').click(); }, TAG);
    await p.waitForFunction((t) => !document.querySelector('#tstkGrid .tstk-t[data-id="' + t + '_green.png"]'), TAG, { timeout: 8000 }).catch(() => {});
    check("✕ deletes one of yours - gone from the list, kept in Stickers/.deleted", !fs.existsSync(path.join(stkDir, TAG + "_green.png")) && fs.existsSync(path.join(stkDir, ".deleted", TAG + "_green.png")));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test threw: " + (e && e.stack || e)); }
  finally {
    await b.close();
    await api("/api/projects/load", { name: "default" }).catch(() => {});
    try { fs.rmSync(path.join(ROOT, "projects", P), { recursive: true, force: true }); } catch { /* left */ }
    for (const d of [stkDir, path.join(stkDir, ".deleted")]) { try { for (const f of fs.readdirSync(d)) if (f.startsWith(TAG)) fs.unlinkSync(path.join(d, f)); } catch { /* none */ } }
    try { const tj = path.join(stkDir, ".tags.json"), j = JSON.parse(fs.readFileSync(tj, "utf8")); Object.keys(j).forEach((k) => { if (k.startsWith(TAG)) delete j[k]; }); fs.writeFileSync(tj, JSON.stringify(j, null, 1)); } catch { /* none */ }
    fs.rmSync(T, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
