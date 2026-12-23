#!/usr/bin/env node
/* bitGen Studio 3.524.0 in a REAL browser: THE TIMELINE'S AUDIT (Tim, 23 Dec: "do an audit of timeline") - with the mouse and the keys, and what
 * the preview shows held against the compiled movie, frame by frame (films whose frames say their number: scripts/fixtures/tlMedia.js). Its own
 * project (e2e_tla524). The maths and the compile alone: test-tlaudit524.js */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const M = require("./fixtures/tlMedia"), C = M.clip, f = (x) => x / 24;
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", ROOT = path.join(__dirname, ".."), P = "e2e_tla524", PD = path.join(ROOT, "projects", P);
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, b) => (await fetch(URL_ + u.replace(/^\//, ""), b === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) })).json();
(async () => {
  const before = ((await api("/api/projects").catch(() => ({}))) || {}).current || "";
  await api("/api/projects/load", { name: P });
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "tla524ui-")); M.make(T);
  for (const d of ["video", "output", "sound", "images"]) fs.mkdirSync(path.join(PD, d), { recursive: true });
  for (const x of ["red", "green", "blue30"]) fs.copyFileSync(path.join(T, `tla_${x}.mp4`), path.join(PD, "video", `tla_${x}.mp4`));
  fs.copyFileSync(path.join(T, "tla_green.mp4"), path.join(PD, "output", "tla_gallery.mp4")); fs.copyFileSync(path.join(T, "tla_clicks.wav"), path.join(PD, "sound", "tla_clicks.wav"));
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] }), p = await b.newPage({ viewport: { width: 2100, height: 1300 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => { errs.push("a browser dialog: " + d.message()); d.accept().catch(() => {}); });
  await p.addInitScript(() => { window.__H3_PENDING_AUTO = true; });
  const ev = (g, a) => p.evaluate(g, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.TlCanvas && window.TlClipKeys && window.TlExportBody && window.H3TlDrag && typeof dsReady !== "undefined" && dsReady && document.getElementById("tlEdit_slip"), null, { timeout: 60000 }); await p.waitForTimeout(2500);
    await ev(() => { document.querySelectorAll(".pf-float,.secfloat").forEach((x) => { x.style.visibility = "hidden"; }); if (typeof setVar === "function") setVar("th", 700); const d = document.getElementById("timelinedock"); if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock"); setVar("th", 860); if (window.TlFloat && TlFloat.dock) TlFloat.dock("L"); if (document.getElementById("tlStage").classList.contains("off")) document.getElementById("tlStageTog").click(); });
    const zoom = (v) => ev((x) => { const z = document.getElementById("tlZoom"); z.value = x; z.dispatchEvent(new Event("input")); }, v);
    const set = (x) => ev((y) => { tl = Object.assign(EMPTY_TL(), y); tl.vlayers = tl.vlayers.map((l, i) => asLayer(l, "V" + (i + 2))); tl.audio = tl.audio.map((l, i) => asLayer(l, "A" + (i + 1))); tl.images = tl.images.map((l, i) => asLayer(l, "I" + (i + 1))); playhead = null; tlSelClip = null; tlSave(); renderTimeline(); document.getElementById("tlscroll").scrollLeft = 0; }, x);
    const get = () => ev(() => JSON.parse(JSON.stringify(tl)));
    const el = (lk, i) => ev(([k, n]) => { const c = document.querySelector(`#tlinner .tltrack[data-lk="${k}"]`).querySelectorAll(".clip")[n || 0]; c.scrollIntoView({ block: "nearest" }); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width, s: PXS }; }, [lk, i]);
    const drag = async (x, y, dx, dy, o) => { await p.mouse.move(x, y); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(x + dx * k / 6, y + (dy || 0) * k / 6); if (o && o.esc) await p.keyboard.press("Escape"); if (o && o.hold) await p.waitForTimeout(o.hold); await p.mouse.up(); await p.waitForTimeout(200); };
    const S = (c) => [c.start, c.in, c.out].map((x) => Math.round(x * 24 * 100) / 100).join("/"), on = (o, s, i, u) => S(o) === [s, i, u].map((x) => Math.round(x * 2400) / 100).join("/");
    await zoom(62);
    const base = () => set({ video: [C("red", 1, 0.5, 3)], vlayers: [{ clips: [C("green", 1, 0.5, 3)] }], audio: [{ clips: [C("clicks", 1, 1, 4)] }] });
    // moved by its pictures, six times (the browser dragged the picture instead)
    let ok = 0; for (let k = 0; k < 6; k++) { await base(); await p.waitForTimeout(k ? 500 : 0); const r = await el("vl:0"); await drag(r.x + r.w / 2, r.y, r.s * 0.52); if (on((await get()).vlayers[0].clips[0], 1.5, 0.5, 3)) ok++; }
    check("a clip dragged by its pictures moves, every time, onto a whole frame", ok === 6, ok);
    let r, t, all = [];
    for (const lk of ["v1", "vl:0", "a:0"]) { await base(); r = await el(lk); await drag(r.x + 3, r.y, r.s * 0.5); t = await get(); all.push(lk === "v1" ? t.video[0] : lk === "vl:0" ? t.vlayers[0].clips[0] : t.audio[0].clips[0]); }
    check("a left edge trimmed: the start goes with it - V1, a video layer, a sound (the clip jumped back)", on(all[0], 1.5, 1, 3) && on(all[1], 1.5, 1, 3) && on(all[2], 1.5, 1.5, 4), all.map(S));
    await base(); r = await el("vl:0"); await drag(r.x + r.w - 3, r.y, -r.s * 0.5); check("a right edge trimmed", on((await get()).vlayers[0].clips[0], 1, 0.5, 2.5), S((await get()).vlayers[0].clips[0]));
    await base(); r = await el("vl:0"); await drag(r.x + r.w / 2, r.y, r.s, 0, { esc: 1 }); t = await get(); check("Esc before letting go: it is where it was", on(t.vlayers[0].clips[0], 1, 0.5, 3), S(t.vlayers[0].clips[0]));
    await set({ video: [C("red", 0, 0, f(37))], vlayers: [{ clips: [C("green", 3, 0, 1)] }] }); r = await el("vl:0"); await drag(r.x + r.w / 2, r.y, (f(37) - 3) * r.s + 5); check("let go near another clip's end: they meet exactly", on((await get()).vlayers[0].clips[0], f(37), 0, 1), S((await get()).vlayers[0].clips[0]));
    await set({ video: [C("red", 0, 0, 1)], vlayers: [{ clips: [C("green", 1, 0, 2)] }, { clips: [C("red", 5, 0, 2)] }], audio: [{ clips: [C("clicks", 0, 0, 1)] }] });
    r = await el("vl:1"); const y2 = r.y; r = await el("vl:0"); await drag(r.x + r.w / 2, r.y, 0, (await el("vl:1")).y - r.y); t = await get();
    check("dragged onto another video layer: it is there, the emptied one is gone", t.vlayers.length === 1 && t.vlayers[0].clips.length === 2 && t.vlayers[0].clips[0].start === 1, [y2, t.vlayers.map((l) => l.clips.map(S))]);
    r = await el("a:0"); const v1y = (await el("v1")).y; r = await el("a:0"); await drag(r.x + r.w / 2, r.y, 0, v1y - r.y); await p.waitForTimeout(300); t = await get(); check("a sound dropped on V1 stays where it was, and it says why", t.audio[0].clips.length === 1 && t.video.length === 1 && /sound layer/.test(await ev(() => document.body.innerText)));
    await p.keyboard.press("Escape"); await ev(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
    // at the edge the timeline comes along
    await base(); r = await el("vl:0"); const right = await ev(() => document.getElementById("tlscroll").getBoundingClientRect().right); await drag(r.x + r.w / 2, r.y, right - 6 - r.x - r.w / 2, 0, { hold: 700 }); t = await get(); const vis = (right - r.x) / r.s; check("held at the right edge: the timeline scrolls along with the clip", t.vlayers[0].clips[0].start > vis + 2, [t.vlayers[0].clips[0].start, vis]);
    // keys
    await base(); r = await el("vl:0"); await p.mouse.click(r.x + r.w / 2, r.y); await p.waitForTimeout(250); await p.keyboard.press("Delete"); await p.waitForTimeout(200); const d1 = (await get()).vlayers.length;
    r = await el("v1"); await p.mouse.click(r.x + r.w / 2, r.y); await p.waitForTimeout(250); await p.keyboard.press("Delete"); await p.waitForTimeout(200); const d2 = (await get()).video.length; await p.keyboard.press("Control+z"); await p.waitForTimeout(300);
    check("Del removes the picked clip, on V1 too; Ctrl+Z brings it back", d1 === 0 && d2 === 0 && (await get()).video.length === 1, [d1, d2]);
    await set({ video: [C("red", 0, 0, 1), C("green", 1, 0, 1), C("red", 2, 1, 2)] }); r = await el("v1", 1); await p.mouse.click(r.x + r.w / 2, r.y); await p.waitForTimeout(250); await p.keyboard.press("Shift+Delete"); await p.waitForTimeout(200); t = await get(); check("Shift+Del closes the gap", t.video.length === 2 && on(t.video[1], 1, 1, 2), t.video.map(S));
    await base(); r = await el("a:0"); await p.mouse.click(r.x + r.w / 2, r.y); await p.waitForTimeout(250); await p.keyboard.press("Control+c"); await ev(() => { playhead = 6; }); await p.keyboard.press("Control+v"); await p.waitForTimeout(250); await p.keyboard.press("Control+v"); await p.waitForTimeout(250); t = await get();
    check("Ctrl+C, Ctrl+V: at the marker on its layer; where there is no room, on a new one", t.audio.length === 2 && t.audio[0].clips.length === 2 && t.audio[0].clips[1].start === 6 && t.audio[1].clips[0].start === 6, t.audio.map((l) => l.clips.map(S)));
    // ＋ Video clip, a file from the computer
    await set({ video: [C("red", 0, 0, 1)] }); await p.click("#tlAddVideo"); await p.waitForSelector("#ask_list button"); await p.locator("#ask_list button", { hasText: "tla_gallery" }).click(); await p.waitForTimeout(400); t = await get(); check("＋ Video clip ▸ the one picked: on V1 after the last (nothing was added)", t.video.length === 2 && t.video[1].name === "tla_gallery.mp4" && t.video[1].start === 1, t.video.map((c) => c.name));
    const b64 = fs.readFileSync(path.join(T, "tla_green.mp4")).toString("base64");
    await ev(async (s) => { const bin = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), dt = new DataTransfer(); dt.items.add(new File([bin], "tla_dropped.mp4", { type: "video/mp4" })); const h = document.getElementById("tlinner"), q = h.getBoundingClientRect(); h.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: q.left + LABW + 2 * PXS, clientY: q.top + 60 })); }, b64);
    await p.waitForFunction(() => tl.vlayers.length > 0, null, { timeout: 15000 }).catch(() => {}); t = await get(); check("a file from the computer dropped on the layers lands there (an error, nothing added)", t.vlayers.length === 1 && /tla_dropped/.test(t.vlayers[0].clips[0].name) && Math.abs(t.vlayers[0].clips[0].start - 2) < 0.05, t.vlayers);
    await p.waitForTimeout(600); await ev(() => { const d = document.getElementById("notedlg"); if (d && d.open) d.close(); });   // "renamed to avoid overwriting" - a second run finds the first one's file
    // zoom, ticks, thumbnails
    await set({ video: [C("red", 0, 0, 4)], vlayers: [{ clips: [C("green", 40, 0, 4)] }] }); await ev(() => { playhead = 41; renderTimeline(); tlRevealPlayhead(); });
    const mx = () => ev(() => Math.round(document.getElementById("playhead").getBoundingClientRect().left)); const x0 = await mx(); await zoom(85); const x1 = await mx(); check("zooming keeps the position marker where it is on the screen", Math.abs(x0 - x1) <= 2, [x0, x1]);
    const bx = await ev(() => { const q = document.getElementById("tlscroll").getBoundingClientRect(); return [q.left + 420, q.top + 28]; }), at = () => ev((x) => (document.getElementById("tlscroll").scrollLeft + x - document.getElementById("tlscroll").getBoundingClientRect().left - LABW) / PXS, bx[0]); const a0 = await at(); await p.mouse.move(...bx); await p.keyboard.down("Control"); await p.waitForTimeout(150); await p.mouse.wheel(0, 300); await p.waitForFunction(() => +document.getElementById("tlZoom").value < 85, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150); await p.keyboard.up("Control"); const a1 = await at();
    check("Ctrl + wheel over the layers zooms around the mouse", Math.abs(a0 - a1) < 0.05 && +(await ev(() => document.getElementById("tlZoom").value)) < 85, [a0, a1, await ev((q) => { const e = document.elementFromPoint(q[0], q[1]); return e && (e.id || e.className); }, bx)]);
    await zoom(75); await set({ video: [C("red", 0, 0, 4)] }); await ev(() => { thumbCache.clear(); renderTimeline(); }); await p.waitForTimeout(2500); const th = await ev(() => [...document.querySelectorAll('[data-lk="v1"] .strip img')].map((i) => i.naturalWidth)); check("V1 shows the pictures of a Video asset (they were empty)", th.length > 1 && th.every((w) => w > 0), th);
    await ev(() => scrubTo(1)); await p.waitForTimeout(1500); check("scrubbing over it does not get stuck", !(await ev(() => scrubBusy)));
    check("⊢ First of a clip at 2x takes the frame that is on", Math.abs(await ev(() => { tl.video = [{ name: "tla_red.mp4", src: "video", start: 0, in: 0, out: 4, dur: 4, fx: { speed: 2 } }]; return captureAt(1).off; }) - 2) < 1e-6);
    // another timeline opened right after an edit
    await set({ video: [C("red", 0, 0, 1)] }); await ev(() => tlSaveNamed("main")); await ev(() => tlSaveNamed("two")); await set({ video: [C("green", 0, 0, 2), C("red", 2, 0, 1)] });
    const sw = async (n) => { await ev((x) => { const s = document.getElementById("tlSel"); s.value = x; s.dispatchEvent(new Event("change")); }, n); await p.waitForFunction((x) => tlName === x, n, { timeout: 10000 }); await p.waitForTimeout(300); }; await sw("main"); const m1 = (await get()).video.length; await sw("two"); check("another timeline opened right after an edit: the edit is in the one it was made in (it was gone)", m1 === 1 && (await get()).video.length === 2, [m1, (await get()).video.map(S)]); await sw("main");
    // heard: ◆ volume and V1's transition
    await set({ v1: { name: "V1", transitionOut: { type: "dissolve", dur: 1 } }, video: [C("red", 0, 0, 2), C("green", 2, 0, 2)], audio: [{ clips: [C("clicks", 0, 0, 4, { kf: [{ at: 0, vol: 0 }, { at: 4, vol: 1 }] })] }] });
    await ev(() => { window.__A = []; const q = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (__A.indexOf(this) < 0) __A.push(this); return q.apply(this, arguments); }; playhead = 0; TlCanvas.go(0); TlCanvas.play(); }); await p.waitForFunction(() => TlCanvas.state.t > 2.4, null, { timeout: 15000 });
    const vol = await ev(() => { TlCanvas.pause; const o = { t: TlCanvas.state.t }; __A.forEach((a) => { o[a.src.split("/").pop()] = [a.volume, a.paused]; }); TlCanvas.pause(); return o; });
    check("▶ plays the ◆ volume of a sound and cross-fades V1's clips (only the movie did)", Math.abs(vol["tla_clicks.wav"][0] - vol.t / 4) < 0.05 && Math.abs(vol["tla_red.mp4"][0] - (3 - vol.t)) < 0.1 && Math.abs(vol["tla_green.mp4"][0] - (vol.t - 2)) < 0.1, vol);
    // the preview against the movie
    const D = { type: "dissolve", dur: 0.5 }, W = { "V1 with transitions and an opening": { v1: { name: "V1", transitionOut: D, transitionIn: D }, video: [C("red", 0, 0, 2), C("green", 2, 0, 2), C("red", 4, 2, 4)] },
      "cuts, a 30 fps clip, a placed layer": { video: [C("red", 0, f(7), f(50)), C("blue30", f(50), f(13), f(60))], vlayers: [{ clips: [C("green", f(25), f(13), f(37), { tf: { x: 40, y: 20, scale: 0.5, rot: 0 } })] }] },
      "backwards, then ◆ opacity": { video: [C("red", 0, f(12), f(48), { fx: { reverse: true } }), C("green", f(48), 0, 1, { kf: [{ at: 0, op: 0, ease: "in" }, { at: 1, op: 1 }] })] } };
    for (const k in W) {
      await set(W[k]); const body = await ev(async () => { await TlCanvas.beforeExport(); return TlExportBody(tl); }), j = await api("/api/export", body); let dn; for (let i = 0; i < 400; i++) { dn = await api("/api/jobs/" + j.id + "?log_from=0"); if (!/running|queued/.test(dn.status)) break; await new Promise((q) => setTimeout(q, 250)); }
      const mv = M.read(path.join(PD, P + ".mp4")), bad = []; let n = 0;
      for (let i = 1; i < mv.n; i += 5) {
        const g = JSON.parse(await ev(async (tt) => { TlCanvas.go(tt); const c = document.createElement("canvas"); c.width = 320; c.height = 180; const x = c.getContext("2d", { willReadFrequently: true }); let last = ""; for (let q = 0; q < 40; q++) { await new Promise((z) => setTimeout(z, 50)); x.setTransform(320 / TlCanvas.state.W, 0, 0, 180 / TlCanvas.state.H, 0, 0); TlCanvas.paintComp(x, tt); const px = (a, y) => [...x.getImageData(a, y, 1, 1).data].slice(0, 3), o = JSON.stringify([px(150, 30), Array.from({ length: 9 }, (_, z) => px(25 + z * 33, 90)[1])]); if (o === last && q > 5) break; last = o; } return last; }, i / 24));
        n++; const m = mv.frames[i], num = g[1].reduce((a, v, z) => a + (v > 127 ? 1 << z : 0), 0), dc = Math.max(...g[0].map((v, z) => Math.abs(v - m[3][z]))); if (dc > 30 || (m[2] >= 0 && Math.min(...g[1].map((v) => Math.min(v, 255 - v)).concat(99)) < 20 && !/transition/.test(k) && ((num ^ m[2]) & (/placed layer/.test(k) ? 0x107 : 0x1ff)) !== 0)) bad.push([i, g[0], num, m[3], m[2]]);
      }
      check(`the preview and the movie show the same frames: ${k}`, dn.status === "done" && n > 5 && bad.length === 0, dn.status === "done" ? bad.slice(0, 4) : dn.log.slice(-4));
    }
    // the movie itself on the timeline
    await set({ video: [C("red", 0, 0, 1)], vlayers: [{ clips: [{ name: P + ".mp4", src: "output", start: 1, in: 0, out: 1, dur: 2 }] }] }); const j2 = await api("/api/export", await ev(() => TlExportBody(tl))); let d2n; for (let i = 0; i < 400; i++) { d2n = await api("/api/jobs/" + j2.id + "?log_from=0"); if (!/running|queued/.test(d2n.status)) break; await new Promise((q) => setTimeout(q, 250)); }
    const m2 = d2n.status === "done" ? M.read(path.join(PD, P + ".mp4")) : null; check("the project's own movie, back on the timeline, compiles (its file was not found)", m2 && m2.n === 48 && m2.frames[30][1] !== "black", d2n.status === "done" ? m2.n : d2n.log.slice(-4));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); await p.screenshot({ path: "/tmp/tla524.png" }).catch(() => {}); }
  await b.close(); if (before && before !== P) await api("/api/projects/load", { name: before }).catch(() => {});
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
