#!/usr/bin/env node
/* bitGen Studio — 3.521.0 in a REAL browser (Tim: "please do an audit of edit-booth"): the Edit Booth used with the mouse and the
 * keys, and the sound that comes out MEASURED - offline renders to the sample, and what plays through an analyser.
 * Against the running app (H3_URL). The sounds it needs are made here (200 Hz for 4 s, a 10 ms burst) and deleted at the end. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const near = (a, b, t) => Math.abs(a - b) <= t;
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const p = await (await b.newContext({ viewport: { width: 1900, height: 1050 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const made = new Set(), files = new Set();
  const ready = () => p.waitForFunction(() => window.H3Synth && window.H3SynthTL && typeof dsReady !== "undefined" && dsReady && document.querySelector("#synthdock .autabs"), null, { timeout: 60000 });
  const setup = async () => {
    await ev(() => { window.H3Audio.tab("synthdock"); window.toggleMax("synthdock", true); ["rack", "keys", "loop"].forEach((k) => window.H3Synth.fold(k, true)); window.H3Synth.ctx(); });
    await sleep(500);
    await ev(() => {
      const C = H3SynthCore;
      window.TL = (layers, x) => { const t = H3SynthTLCore.newTL(); layers.forEach((cl, i) => { t.layers[i] = Object.assign(t.layers[i] || H3SynthTLCore.newLayer(i), cl); }); H3SynthTL.setTL(Object.assign(t, x || {})); if (window.H3Synth.commit) window.H3Synth.commit(); };
      window.clip = (src, start, len, o) => Object.assign({ src: "my:" + src, name: src.replace(".wav", ""), start, off: 0, len, gain: 1, fi: 0, fo: 0 }, o || {});
      window.note = (notes, len, patch, o) => Object.assign({ kind: "notes", name: "n", start: 0, off: 0, len, gain: 1, fi: 0, fo: 0, notes, patch: Object.assign(C.defaults(), { chorus: 0, dMix: 0, rMix: 0, bLvl: 0, aA: 0.001, aD: 0.005, aS: 1, cut: 18000, fEnv: 0, res: 0, drive: 0 }, patch || {}) }, o || {});
      window.M = {
        rms: (d, a, b) => { let s = 0, n = 0; for (let i = Math.round(a * 48000); i < Math.min(d.length, Math.round(b * 48000)); i++) { s += d[i] * d[i]; n++; } return Math.sqrt(s / Math.max(1, n)); },
        on: (d, th, from) => { for (let i = Math.round((from || 0) * 48000); i < d.length; i++) if (Math.abs(d[i]) > (th || 0.02)) return i / 48000; return -1; },
        dip: (d, a, b, ra, rb) => { let m = 9; for (let t = a; t < b; t += 0.0025) m = Math.min(m, M.rms(d, t, t + 0.005)); return m / M.rms(d, ra, rb); },
        peak: (d) => { let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); return m; },
        live: async (ms) => { const c = H3Synth.ctx(), E = H3Synth.engine(), a = c.createAnalyser(); a.fftSize = 2048; E.scope.connect(a); await new Promise((r) => setTimeout(r, ms)); let m = 0; const d = new Float32Array(2048); for (let k = 0; k < 6; k++) { a.getFloatTimeDomainData(d); for (const v of d) m = Math.max(m, Math.abs(v)); await new Promise((r) => setTimeout(r, 40)); } E.scope.disconnect(a); return +m.toFixed(3); },
      };
    });
  };
  const live = (ms) => ev((x) => M.live(x), ms);
  const tl = () => ev(() => H3SynthTL.tl()), info = () => ev(() => H3SynthTL.info());
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await ready();
    await ev(() => { Object.keys(localStorage).filter((k) => /^h3\.synth\./.test(k)).forEach((k) => localStorage.removeItem(k)); });
    await p.reload({ waitUntil: "domcontentloaded" }); await ready(); await setup();
    await ev(async () => {
      const C = H3SynthCore, sr = 48000, mk = (n, f) => { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = f(i / sr); return C.wav([d, d], sr); };
      const up = async (name, bytes) => { await fetch("/api/synth/samples/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }); const fd = new FormData(); fd.append("files", new File([bytes], name)); await fetch("/api/synth/samples", { method: "POST", body: fd }); };
      await up("t521 sine.wav", mk(4 * sr, (t) => 0.25 * Math.sin(2 * Math.PI * 200 * t))); await up("t521 pulse.wav", mk(sr, (t) => t < 0.01 ? 0.25 * Math.sin(2 * Math.PI * 1000 * t) : 0));
    });
    ["t521 sine.wav", "t521 pulse.wav"].forEach((n) => made.add(n));
    const SI = "t521 sine.wav", PU = "t521 pulse.wav";

    /* ================= the sound that comes out ================= */
    let r = await ev(async ([PU, SI]) => { TL([{ clips: [clip(PU, 0.5, 1)] }]); const a = await H3SynthTL.render(48000); TL([{ clips: [clip(SI, 1, 2)] }]); const q = await H3SynthTL.render(48000); return { on: M.on(a.chans[0]), lvl: M.rms(q.chans[0], 1.5, 2.5) / (0.25 / Math.SQRT2) }; }, [PU, SI]);
    check("export: a sound at 0.5 s comes out at 0.5 s (within 1 ms), as loud as it is", near(r.on, 0.5, 0.001) && near(r.lvl, 1, 0.02), r);
    r = await ev(async () => { TL([{ clips: [note([{ m: 60, t: 0.5, d: 0.5, v: 0.8 }], 2)] }]); const a = await H3SynthTL.render(48000); TL([{ clips: [note([{ m: 60, t: 0, d: 1, v: 0.8 }], 1)] }]); const q = await H3SynthTL.render(48000); return { on: M.on(a.chans[0], 0.005), first: M.rms(q.chans[0], 0, 0.1) / M.rms(q.chans[0], 0.3, 0.8) }; });
    check("export: a note at 0.5 s too (within 1 ms), and a note on the very start is not half faded in", near(r.on, 0.5, 0.001) && r.first > 0.95, r);
    r = await ev(async (SI) => { TL([{ clips: [clip(SI, 0, 1), clip(SI, 1, 1, { off: 1 })] }]); const a = await H3SynthTL.render(48000);
      TL([{ clips: [clip(SI, 0, 3, { grp: "g1", ti: 0 }), clip(SI, 0, 3, { grp: "g1", ti: 1 })], comps: { g1: [{ t: 0, ti: 0 }, { t: 1, ti: 1 }] } }]); const q = await H3SynthTL.render(48000); return { split: M.dip(a.chans[0], 0.95, 1.05, 0.3, 0.7), comp: M.dip(q.chans[0], 0.95, 1.05, 0.3, 0.7) }; }, SI);
    check("a clip cut in two and left there: no hole at the cut; from take to take a crossfade, no hole either", r.split > 0.95 && r.comp > 0.9, r);
    r = await ev(async (SI) => { TL([{ clips: [clip(SI, 0, 1)], fx: Object.assign({}, H3SynthTLCore.FX0, { rev: 1 }) }]); const a = await H3SynthTL.render(48000); TL([{ clips: [note([{ m: 60, t: 0, d: 1, v: 0.8 }], 1, { aR: 2 })] }]); const q = await H3SynthTL.render(48000); return { rev: a.seconds, revEnd: M.rms(a.chans[0], a.seconds - 0.03, a.seconds), rel: q.seconds, relEnd: M.rms(q.chans[0], q.seconds - 0.03, q.seconds), just: M.rms(q.chans[0], 1.02, 1.1) }; }, SI);
    check("export: the reverb and a note's release ring out (they were cut at the last clip's end)", r.rev > 2 && r.revEnd < 0.003 && r.rel > 2 && r.relEnd < 0.003 && r.just > 0.03, r);
    r = await ev(async (SI) => { TL(Array.from({ length: 5 }, () => ({ vol: 1.5, clips: [clip(SI, 0, 2)] }))); const a = await H3SynthTL.render(48000), d = a.chans[0]; let h = 0; for (const v of d) if (Math.abs(v) > 1) h++; return { pk: M.peak(d), over: h, lvl: M.rms(d, 0.5, 1.5) }; }, SI);
    check("export: a mix that is too loud is held under full scale, not clipped", r.over === 0 && r.pk <= 0.985 && r.lvl > 0.6, r);
    r = await ev(async (SI) => { TL([{ clips: [clip(SI, 0, 1)] }, { clips: [clip(SI, 0, 1)], solo: true }]); const a = await H3SynthTL.render(48000, 0); return M.rms(a.chans[0], 0.2, 0.8); }, SI);
    check("one layer rendered (⤓, ⬇ Stems) is heard when another one is on solo (it was silence)", r > 0.15, r);
    r = await ev(async ([SI, PU]) => { TL([{ clips: [clip(SI, 0, 1), clip(PU, 2, 1)] }], { master: 0.5 }); const a = await H3SynthTL.render(48000); return { a: M.rms(a.chans[0], 0.3, 0.8), on: M.on(a.chans[0], 0.01, 1.8) }; }, [SI, PU]);
    await p.click('.sytlhead[data-l="0"] [data-bounce]'); await p.waitForFunction(() => H3SynthTL.info().clips.length === 5 && H3SynthTL.info().clips[4] === 1 && H3SynthTL.tl().layers[0].mute, null, { timeout: 20000 });
    let q = await ev(async () => { H3SynthTL.tl().layers[4].clips.forEach((c) => (window.__b = c.src)); const a = await H3SynthTL.render(48000); return { a: M.rms(a.chans[0], 0.3, 0.8), on: M.on(a.chans[0], 0.01, 1.8), src: window.__b }; }); made.add(q.src.replace("my:", ""));
    check("⤓ Bounce: the same loudness (the Master was in it twice) and in time with the rest", near(q.a / r.a, 1, 0.02) && near(q.on, r.on, 0.001), { r, q });
    r = await ev(async () => { TL([{ clips: [note([{ m: 60, t: 0, d: 0.6, v: 0.8 }, { m: 67, t: 0.5, d: 0.5, v: 0.8 }], 2, { mode: "mono", glide: 0 })] }]); const a = await H3SynthTL.render(48000), d = a.chans[0]; return { over: M.rms(d, 0.51, 0.59) / M.rms(d, 0.2, 0.45) }; });
    check("a one-voice patch in a note clip plays one voice (two notes that overlap sounded together)", near(r.over, 1, 0.1), r);
    r = await ev(async () => { TL([{ clips: [Object.assign(H3SynthTLCore.newSteps(0, 200), { div: 8 })] }], { tempoOn: true, tempo: [{ t: 0, bpm: 300 }] }); const e = H3SynthTLCore.stepEvents(H3SynthTL.tl().layers[0].clips[0], [{ t: 0, bpm: 300 }]); return e[e.length - 1].t; });
    check("a long ▦ step clip plays to its end (it went silent after 4096 steps)", r > 199, r);

    /* ================= while it plays ================= */
    await ev((SI) => TL([{ mute: true, clips: [clip(SI, 0, 4)] }, { vol: 0, clips: [clip(SI, 0, 4)] }]), SI);
    await p.click('.sytlhead[data-l="0"] [data-lplay]'); const a1 = await live(700); await ev(() => H3SynthTL.changedFx()); const a2 = await live(250);
    check("a muted layer's own ▶ stays heard when a mixer knob is turned", a1 > 0.1 && a2 > 0.1, [a1, a2]);
    await p.mouse.click((await p.locator("#syTCanvas").boundingBox()).x + 60, (await p.locator("#syTCanvas").boundingBox()).y + 15); const a3 = await live(400);
    check("…and it is still that layer after a click on the ruler", a3 > 0.1 && (await info()).only === 0, [a3, (await info()).only]);
    await ev(() => H3SynthTL.stop());
    await ev(([SI, PU]) => TL([{ mute: true, clips: [clip(SI, 0, 4)] }, { clips: [clip(PU, 0, 1), clip(PU, 3, 1)] }]), [SI, PU]);
    await p.click("#syTPlay"); await sleep(900); await p.click('.sytlhead[data-l="0"] .m'); r = await live(500); await ev(() => H3SynthTL.stop());
    check("a layer un-muted while it plays is heard", r > 0.1, r);
    await ev((PU) => TL([{ clips: [clip(PU, 0, 1), clip(PU, 7, 1)] }]), PU); await p.click("#syTPlay"); await sleep(700);
    await ev((SI) => H3SynthTL.addClip("my:" + SI, 1, 1.5), SI); r = await live(1600); const on = await ev(() => H3SynthTL.playing()); await ev(() => H3SynthTL.stop());
    check("a clip put on the timeline while it plays is heard", on && r > 0.1, r);
    await ev((SI) => { TL([{ clips: [clip(SI, 0, 4)] }]); H3SynthTL.setLoop({ on: true, a: 0, b: 1 }); H3SynthTL.play(); }, SI); await sleep(500); await p.click("#syTLoop"); await sleep(1500);
    r = await info(); await ev(() => H3SynthTL.stop()); check("⟳ switched off while it plays: it goes on past the range", !r.looping && r.ph > 1.3, { ph: r.ph, l: r.looping });
    r = await ev(async (SI) => {      // the window behind another: nothing is drawn
      const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
      TL([{ clips: [clip(SI, 0, 4)] }]); H3SynthTL.setLoop({ on: true, a: 0, b: 0.8 }); H3SynthTL.play(); await new Promise((q2) => setTimeout(q2, 2600)); const lv = await M.live(0), ph = H3SynthTL.info(); H3SynthTL.stop();
      TL([{ clips: [clip(SI, 0, 0.7)] }]); H3SynthTL.play(); await new Promise((q2) => setTimeout(q2, 1500)); const still = H3SynthTL.playing(); H3SynthTL.stop(); window.requestAnimationFrame = raf; return { lv, ph: ph.ph, still };
    }, SI);
    check("with the window hidden (nothing drawn): ⟳ goes round, and the timeline stops at its end", r.lv > 0.1 && r.ph <= 0.95 && !r.still, r);
    r = await ev(async (SI) => { TL([{ clips: [clip(SI, 0, 4)] }]); H3SynthTL.play(); H3SynthTL.stop(); H3SynthTL.play(); H3SynthTL.stop(); H3SynthTL.play(); await new Promise((q2) => setTimeout(q2, 500)); const x = await M.live(0); H3SynthTL.stop(); return x; }, SI);
    check("▶ ■ ▶ ■ ▶ quickly = one mix, not three on top of each other", r > 0.2 && r < 0.4, r);
    await ev(() => { TL([{ clips: [note([{ m: 60, t: 0, d: 0.5, v: 0.9 }], 0.5, { aR: 3 })] }]); H3SynthTL.play(); }); await p.waitForFunction(() => !H3SynthTL.playing(), null, { timeout: 5000 }); r = await live(150);
    check("▶ at its end: the last note rings out", r > 0.01, r); await sleep(300); await ev(() => H3SynthTL.stop());

    /* ================= the mouse and the keys on the timeline ================= */
    const box = async () => p.locator("#syTCanvas").boundingBox(), geo = () => ev(() => H3SynthTL.geo());
    let B = await box(), G = await geo(); const X = (t) => B.x + t * G.zoom - G.scroll, Y = (l) => B.y + G.RULER + l * G.LH + 40;
    const again = async () => { B = await box(); G = await geo(); };
    await ev((SI) => TL([{ clips: [clip(SI, 1.037, 2)] }]), SI); await again();
    await p.mouse.move(X(2), Y(0)); await p.mouse.down(); await p.mouse.move(X(2) + 1, Y(0)); await p.mouse.up();
    check("a click that shakes one pixel does not move the clip", near((await tl()).layers[0].clips[0].start, 1.037, 1e-6), (await tl()).layers[0].clips[0].start);
    await p.mouse.move(X(2), Y(0)); await p.mouse.down(); await p.mouse.move(X(4), Y(1), { steps: 5 }); await p.keyboard.press("Escape"); await p.mouse.up();
    let t = await tl(); check("Esc in the middle of a drag puts the clip back (its layer too)", t.layers[0].clips.length === 1 && near(t.layers[0].clips[0].start, 1.037, 1e-6), t.layers.map((l) => l.clips.map((c) => c.start)));
    await p.mouse.move(X(2), Y(0)); await p.mouse.down(); await p.mouse.move(X(4), Y(1), { steps: 5 }); await p.mouse.up(); t = await tl();
    check("…and without Esc it moves, to the other layer", t.layers[1].clips.length === 1 && near(t.layers[1].clips[0].start, 3, 0.07), t.layers.map((l) => l.clips.map((c) => c.start)));
    await ev((PU) => { TL([{ clips: [clip(PU, 1, 0.2)] }]); H3SynthTL.seek(0); }, PU); await again();
    await p.mouse.move(X(1.1), Y(0)); await p.mouse.down(); await p.mouse.move(X(2.1), Y(0), { steps: 4 }); await p.mouse.up(); t = await tl();
    check("a clip 8 px wide can be moved by its middle (it was only trimmed)", near(t.layers[0].clips[0].len, 0.2, 1e-6) && near(t.layers[0].clips[0].start, 2, 0.07), t.layers[0].clips[0]);
    const vw = await ev(() => document.getElementById("syTScroll").clientWidth);
    await ev((SI) => TL([{ clips: [clip(SI, 1, 2)] }]), SI); await again(); await p.mouse.move(X(2), Y(0)); await p.mouse.down(); await p.mouse.move(B.x + vw - 6, Y(0), { steps: 6 }); await sleep(900); await p.mouse.up();
    r = await ev(() => ({ s: document.getElementById("syTScroll").scrollLeft, st: H3SynthTL.tl().layers[0].clips[0].start })); check("a clip dragged to the edge takes the view along", r.s > 60 && r.st > vw / 40 - 1, r);
    await ev((SI) => { TL([{ clips: [clip(SI, 0, 4), clip(SI, 60, 4)] }]); H3SynthTL.seek(30); const s = document.getElementById("syTScroll"); s.scrollLeft = 30 * 40 - 300; }, SI); await sleep(100); await p.click("#syTZoomIn"); await sleep(100);
    r = await ev(() => { const g = H3SynthTL.geo(); return 30 * g.zoom - g.scroll; }); check("＋ zoom keeps the playhead where it is on the screen", near(r, 300, 3), r);
    await ev((SI) => { TL([{ clips: [clip(SI, 1, 2)] }], { zoom: 40 }); H3SynthTL.seek(0); }, SI); await again();
    await p.mouse.click(X(2), Y(0)); await p.keyboard.press("Control+c"); await ev(() => H3SynthTL.seek(5)); await p.keyboard.press("Control+v"); t = await tl();
    check("Ctrl+C, Ctrl+V: a copy at the playhead", t.layers[0].clips.length === 2 && near(t.layers[0].clips[1].start, 5, 0.07), t.layers[0].clips.map((c) => c.start));
    await ev(() => { TL([{ keys: [{ t: 0, a: 1, b: 0 }], clips: [clip("t521 sine.wav", 0, 4)] }]); H3SynthTL.seek(2); }); await p.click('.sytlhead[data-l="0"] [data-k]');
    r = await ev(() => { const l = H3SynthTL.tl().layers[0], T = H3SynthTLCore; return [T.env(l.keys, 1, 4), T.env(l.keys, 3, 4), l.keys.length]; }); check("◆ put into a ramp keeps the ramp (75 % before, 25 % after)", near(r[0], 0.75, 0.01) && near(r[1], 0.25, 0.01) && r[2] === 2, r);
    await p.locator("#syTCanvas").focus(); await p.keyboard.press("Delete"); r = await ev(() => H3SynthTLCore.env(H3SynthTL.tl().layers[0].keys, 3, 4)); check("…and taken out again the line is as it was", near(r, 0.25, 0.01), r);
    r = await ev(async (PU) => { TL([{ clips: Array.from({ length: 200 }, (_, i) => clip(PU, i, 0.5)) }]); H3SynthTL.select(0, 199); H3SynthTL.dup(); await H3SynthTL.addClip("my:" + PU, 0, 300); H3SynthTL.seek(5.2); H3SynthTL.select(0, 5); H3SynthTL.split(); return { n: H3SynthTL.tl().layers[0].clips.length, m: document.getElementById("syMsg").textContent }; }, PU);
    check("200 clips on a layer: one more is refused in words (it was gone at the next start)", r.n === 200 && /200/.test(r.m), r);
    await ev(() => TL([{}, {}, {}, {}])); await p.click(".sytladd"); r = await ev(() => [H3SynthTL.info().sel, document.getElementById("syTLName").value, document.querySelector('.sytlhead[data-l="4"] input').value]);
    check("＋ Layer: the panel shows the new layer (it showed - and renamed - the one before)", r[0] === 4 && r[1] === r[2], r);
    await ev(() => { TL([{}, {}, {}, {}]); H3SynthTL.setView(2, "pan"); H3SynthTL.select(3, null); }); await p.click('.sytlhead[data-l="0"] [data-x]'); r = await info(); check("a layer deleted: the others keep their lane in view, and the picked one stays picked", r.views.join() === "vol,pan,vol" && r.sel === 2, { v: r.views, s: r.sel });
    await ev(() => { TL([{}, {}]); H3SynthTL.select(0, null); }); await p.click("#syTMixBtn"); await sleep(100);
    await p.locator('#syMix .systrip[data-l="0"] [data-mix="vol"]').focus(); await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); await p.click('#syMix .systrip[data-l="1"] .m');
    r = await ev(() => ({ v: H3SynthTL.tl().layers[0].vol, head: document.querySelector('[data-vol="0"]').textContent, panel: document.querySelector('#syTKeyEd [data-lay="vol"]').textContent, m: document.querySelector('.sytlhead[data-l="1"] .m').classList.contains("on") }));
    const pct = Math.round(r.v * 100) + "%"; check("the mixer's Vol and M are the layer's: its head and panel show them too", r.v < 1 && r.head.includes(pct) && r.panel.includes(pct) && r.m, r);
    r = await ev(() => { let over = 0; document.querySelectorAll("#syMix .systrip").forEach((s) => { const a = s.getBoundingClientRect(); s.querySelectorAll(".sykn").forEach((k) => { const b2 = k.getBoundingClientRect(); if (b2.left < a.left - 0.5 || b2.right > a.right + 0.5) over++; }); }); return { over, what: document.getElementById("syTWhat").offsetWidth }; });
    check("the mixer's knobs stay inside their strip; the All / Layer list is as wide as its words", r.over === 0 && r.what < 260, r); await p.click("#syTMixBtn");
    await p.click("#syTAddBtn").catch(() => {}); await ev(() => { TL([{}, {}]); H3SynthTL.seek(0); });
    const wav = (n) => ({ name: n, mimeType: "audio/wav", buffer: Buffer.from(require("../ext/synthdock/synthcore.js").wav([new Float32Array(48000).fill(0.1)], 48000)) });
    await p.setInputFiles("#syTFile", [wav("t521 a.wav"), wav("t521 b.wav"), wav("t521 c.wav")]); await p.waitForFunction(() => H3SynthTL.info().clips[0] === 3, null, { timeout: 15000 }); await sleep(200); t = await tl(); t.layers[0].clips.forEach((c) => made.add(c.src.replace("my:", "")));
    check("three files in ＋ Sound: one after another (they were on top of each other)", t.layers[0].clips.map((c) => Math.round(c.start)).join() === "0,1,2", t.layers[0].clips.map((c) => c.start)); await ev(() => document.getElementById("syTPick").classList.remove("on"));

    /* ================= ↶, the piano roll, the step sequencer ================= */
    await ev((SI) => { TL([{ clips: [clip(SI, 0, 4)] }, {}, {}, {}]); H3SynthTL.setView(1, "pan"); H3SynthTL.select(2, null); H3SynthTL.play(); }, SI); await sleep(400);
    await p.fill('.sytlhead[data-l="0"] input', "Drums"); await p.keyboard.press("Tab"); await sleep(700); await p.click("#syUndo"); await sleep(300); r = await info(); r.name = (await tl()).layers[0].name; await ev(() => H3SynthTL.stop());
    check("↶ while it plays: it plays on, the picked layer and the lanes in view stay", r.name === "Layer 1" && r.playing && r.sel === 2 && r.views[1] === "pan", { n: r.name, p: r.playing, s: r.sel, v: r.views });
    await ev((SI) => TL([{ clips: [clip(SI, 0, 2)] }]), SI); const h0 = await ev(() => { H3Synth.commit(); return H3Synth.history().past; }); await p.click("#syTZoomIn"); await sleep(600); r = await ev(() => { H3Synth.commit(); return H3Synth.history().past; }); check("zooming is not an undo step", r === h0, [h0, r]);
    await ev(() => { TL([{ clips: [note([{ m: 60, t: 0, d: 0.5, v: 0.8 }], 2)] }]); H3SynthTL.openRoll(0, 0); }); await sleep(200);
    await p.focus("#syRoll"); const rb = await p.locator("#syRollCv").boundingBox(); await p.mouse.click(rb.x + 200, rb.y + 60); await sleep(700); const n1 = (await tl()).layers[0].clips[0].notes.length;
    await p.keyboard.press("Control+z"); await sleep(300); const n2 = (await tl()).layers[0].clips[0].notes.length, open = await ev(() => H3SynthRoll.isOpen()); await p.mouse.click(rb.x + 300, rb.y + 90); await sleep(600); const n3 = (await tl()).layers[0].clips[0].notes.length;
    check("Ctrl+Z works in the piano roll, and what is drawn after it counts", n1 === 2 && n2 === 1 && open && n3 === 2, [n1, n2, open, n3]);
    await p.click("#syRollPlay"); await sleep(200); r = await ev(() => H3SynthTL.playing()); await p.click("#syRollPlay"); await sleep(100); q = await ev(() => H3SynthTL.playing()); check("▶ in the piano roll plays the clip, ▶ again stops it", r && !q, [r, q]);
    await p.keyboard.press("Escape");
    r = await ev(async (SI) => { TL([{ clips: [Object.assign(H3SynthTLCore.newSteps(0, 0.6))] }, { clips: [clip(SI, 0, 4)] }]); H3SynthTL.openSteps(0, 0); document.getElementById("syStepPlay").click(); const lv = await M.live(250); await new Promise((x) => setTimeout(x, 900)); const pl = H3SynthTL.playing(); document.getElementById("syStepX").click(); H3SynthTL.stop(); return { lv, pl }; }, SI);
    check("▶ in the step sequencer: that clip alone, to its end (it played the whole timeline on)", !r.pl, r);

    /* ================= files ================= */
    const save = async (name) => { await p.click("#syTSaveAs"); await p.waitForSelector("#syDlgName"); await p.fill("#syDlgName", name); await p.click("#syDlg [data-ok]"); await sleep(400); if (await p.locator("#syDlg [data-ok]").count()) { await p.click("#syDlg [data-ok]"); await sleep(400); } files.add(name + ".sfx"); };
    const list = () => ev(async () => (await (await fetch("/api/synth/files")).json()).files.map((f) => f.name));
    await ev((SI) => TL([{ name: "THE A SONG", clips: [clip(SI, 0, 1)] }]), SI); await save("t521 A"); await ev((SI) => TL([{ name: "THE B SONG", clips: [clip(SI, 0, 1)] }]), SI); await save("t521 B");
    const openF = async (n) => { await p.click("#syTLoad"); await p.waitForSelector("#syDlg .item"); await p.click(`#syDlg .item[data-n="${n}.sfx"]`); await sleep(500); };
    await openF("t521 A"); await sleep(500); await p.click("#syUndo"); await sleep(300); const nm = (await tl()).layers[0].name; await p.click("#syTSave"); await sleep(600); if (await p.locator("#syDlg [data-no]").count()) await p.click("#syDlg [data-no]");
    r = await ev(async () => (await (await fetch("/api/synth/files/" + encodeURIComponent("t521 A.sfx"))).json()).tl.layers[0].name); check("🗂 Load, ↶, 💾 Save: the song before is not written over the one that was loaded", nm === "THE B SONG" && r === "THE A SONG", { nm, inA: r });
    await ev((SI) => H3SynthTL.addClip("my:" + SI, 2, 3), SI); await sleep(200); await p.click("#syTLoad"); await p.waitForSelector("#syDlg .item"); await p.click('#syDlg .item[data-n="t521 A.sfx"]'); await sleep(500);
    r = await ev(() => ({ asks: !!document.querySelector("#syDlg [data-ok]"), clips: H3SynthTL.info().clips })); check("🗂 Load over work that is not saved asks first", r.asks && r.clips[2] === 1, r); if (r.asks) await p.click("#syDlg [data-no]");
    await save("เพลงของฉัน 521"); r = await list(); check("a song's name in any language (Thai here)", r.includes("เพลงของฉัน 521.sfx"), r.filter((n) => !/^t9/.test(n)));
    await ev(() => H3Synth.upload([new File([H3SynthCore.wav([new Float32Array(4800).fill(0.1)], 48000)], "ドラム521.wav", { type: "audio/wav" })], null)); r = await ev(() => H3Synth.info().my); r.filter((n) => /521\.wav$/.test(n) && !/^t521/.test(n)).forEach((n) => made.add(n)); check("a sample's name in any language (Japanese here; it was \"ãã©ã…\")", r.includes("ドラム521.wav"), r.filter((n) => /521/.test(n)));
    r = await ev(async () => { const c = await H3SynthTL.addClip("my:t521..x.wav", 0, 0).catch(() => null); return [c, H3SynthTLCore.okSrc("my:song..final.mp3")]; }); check("a sound called song..final.mp3 is taken", r[1] === "my:song..final.mp3", r);
    // another project: the song goes back to its own, its sounds are still there
    const proj = await ev(async () => (await (await fetch("/api/projects")).json()).current);
    await ev(async () => { const fd = new FormData(); fd.append("to", "sound"); fd.append("name", "t521 asset"); fd.append("file", new Blob([H3SynthCore.wav([new Float32Array(48000).fill(0.1)], 48000)]), "x.wav"); await fetch("/api/synth/to-project", { method: "POST", body: fd }); await H3Synth.refresh(); TL([{ name: "HOME", clips: [] }]); await H3SynthTL.addClip("snd:t521 asset.wav", 0, 0); }); await save("t521 C"); await sleep(300);
    const PJ = "t521 other", sw = (n) => ev(async (x) => (await fetch("/api/projects/load", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: x }) })).status, n);
    const st = await ev(async (x) => (await fetch("/api/projects/new", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: x }) })).status, PJ); if (st >= 400) await sw(PJ);
    await p.reload({ waitUntil: "domcontentloaded" }); await ready(); await setup(); await sleep(1200);
    const cur = await ev(async () => (await (await fetch("/api/projects")).json()).current);
    r = await ev(() => ({ missing: H3SynthTL.info().missing, waves: H3SynthTL.info().waves, clips: H3SynthTL.info().clips })); check("after a change of project the song's own Sound assets still play (they were \"missing\")", cur === PJ && r.clips[0] === 1 && r.waves >= 1 && !r.missing.length, { cur, r });
    await ev(() => { H3SynthTL.tl().layers[0].name = "CHANGED"; H3SynthTL.changedFx(); }); await p.click("#syTSave"); await sleep(700); const here = await list(); await sw(proj); const back = await ev(async () => (await (await fetch("/api/synth/files/" + encodeURIComponent("t521 C.sfx"))).json()).tl.layers[0].name);
    check("…and 💾 Save puts it back into the project it came from", !here.includes("t521 C.sfx") && back === "CHANGED", { here, back });
    await p.reload({ waitUntil: "domcontentloaded" }); await ready(); await setup();
    await ev(async () => { const n = async (u, b) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); await n("/api/projects/delete", { name: "t521 other" }).catch(() => {}); });
    // the last moment before a reload
    await ev(() => { TL([{ name: "LAST WORD" }]); }); await p.reload({ waitUntil: "domcontentloaded" }); await ready(); await setup(); r = (await tl()).layers[0].name; check("closed right after a change: the change is kept (the last 0.3 s was lost)", r === "LAST WORD", r);
    // deleting a sample asks
    await ev(() => { H3Synth.fold("loop", false); H3SynthTL.stop(); }); await p.click("#syLibBtn"); await sleep(500); const row = p.locator("#syLibList > div", { hasText: "t521 a.wav" }); await row.locator("button").nth(1).click(); await sleep(400);
    r = await ev(() => ({ asks: !!document.querySelector("#syDlg [data-no]"), there: H3Synth.info().my.includes("t521 a.wav") })); check("🗑 on a sample asks before the file is gone", r.asks && r.there, r); if (r.asks) await p.click("#syDlg [data-no]"); await p.click("#syLibClose");

    /* ================= the looper, recording ================= */
    r = await ev(async () => {
      const L = H3SynthLoop, l = H3SynthCore.newLoop(); l.pats.forEach((g) => g.forEach((row) => row.fill(0))); for (let s = 0; s < 16; s++) l.pats[0][0][s] = 1; l.bpm = 60; L.setLoop(l); const c = H3Synth.ctx(), seen = []; const cs = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (w) { seen.push(w); return cs.apply(this, arguments); };
      const at = [], iv = setInterval(() => { const s = L.info().step; if (s >= 0 && at[at.length - 1] !== s) at.push(s); }, 8);
      await L.buffer(l.rows[0].snd); L.play(true); await new Promise((x) => setTimeout(x, 1600)); L.loop().bpm = 200; L.changed(); await new Promise((x) => setTimeout(x, 700)); clearInterval(iv); L.play(false); AudioBufferSourceNode.prototype.start = cs;
      const g = []; for (let i = 1; i < seen.length; i++) g.push(+(seen[i] - seen[i - 1]).toFixed(3)); return { g, at };
    });
    check("the looper's BPM turned while it plays: no step skipped or doubled (steps of 250 ms, then 75 ms)", r.g.length > 8 && r.g.every((x) => near(x, 0.25, 0.012) || near(x, 0.075, 0.012)) && r.at.every((s, i) => !i || (s - r.at[i - 1] + 16) % 16 <= 3), r);
    r = await ev(async () => { const l = H3SynthCore.newLoop(); l.rows[1].snd = "my:not there.wav"; H3SynthLoop.setLoop(l); try { const x = await H3SynthLoop.render(1); return { hits: x.hits, on: M.on(x.chans[0], 0.01) }; } catch (e) { return e.message; } });
    check("the loop with one sound gone is still made (from the others), and starts at 0", r.hits > 5 && r.on < 0.002, r);
    await ev(() => { TL([{ clips: [] }]); H3SynthTL.arm(0); document.getElementById("syTIn").value = "keys"; H3Synth.set("vol", 0.7); }); await ev(() => H3Synth.fold("loop", true)); await p.click("#syTRec"); await sleep(400); await ev(() => H3Synth.noteOn(60, 0.9)); await sleep(700); await ev(() => H3Synth.noteOff(60)); await p.click("#syUndo").catch(() => {}); await sleep(100); const recs = await ev(() => !!H3SynthTL.recording());
    await ev(() => window.H3Audio.tab("synthdock")); await p.click("#syTRec"); await sleep(1500); t = await tl(); t.layers[0].clips.forEach((c) => made.add(c.src.replace("my:", ""))); check("↶ pressed during a ● recording does not lose the take", recs && t.layers[0].clips.length === 1, t.layers.map((l) => l.clips.length));
    r = await ev(async () => {      // a steady tone recorded while the page is busy
      const c = H3Synth.ctx(); if (H3SynthRec.prepare) await H3SynthRec.prepare(c); const o = c.createOscillator(), g = c.createGain(); g.gain.value = 0.2; o.connect(g); o.start(); const rc = H3SynthRec.create(c, g, { clock: true }); rc.start();
      await new Promise((x) => setTimeout(x, 400)); for (let k = 0; k < 2; k++) { const t0 = performance.now(); while (performance.now() - t0 < 400); await new Promise((x) => setTimeout(x, 200)); }
      const got = await (rc.stopLater ? rc.stopLater() : rc.stop()); o.stop(); const d = got.chans[0]; let i = 0, run = 0, lost = 0; while (Math.abs(d[i]) < 0.001) i++; for (; i < d.length; i++) { if (Math.abs(d[i]) < 1e-6) run++; else { if (run > 100) lost += run; run = 0; } } return { lost: Math.round(lost / c.sampleRate * 1000), s: got.seconds };
    });
    check("a recording has no holes when the page is busy for a moment (0.4 s busy = 0.35 s of the take gone)", r.lost < 5 && r.s > 1, r);
    r = await ev(async () => { const s = document.getElementById("syCount"); s.value = "1"; H3SynthLoop.loop().bpm = 200; H3SynthTL.setTL(null); H3SynthTL.arm(0); document.getElementById("syTRec").click(); await new Promise((x) => setTimeout(x, 300)); document.getElementById("syTRec").click(); await new Promise((x) => setTimeout(x, 100)); const lv = await M.live(150); await new Promise((x) => setTimeout(x, 1200)); s.value = "0"; const out = { lv, rec: !!H3SynthTL.recording(), pl: H3SynthTL.playing() }; H3SynthTL.stop(); return out; });
    check("● pressed again in the count-in: no recording, and the clicks stop", r.lv < 0.02 && !r.rec && !r.pl, r);
    check("no page errors", errs.length === 0, errs.slice(0, 4));
  } catch (e) { fail++; console.log("FAIL: the test crashed: " + (e && e.stack || e)); }
  try {
    await ev(async ([ms, fs]) => { const post = (u, b) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); for (const n of ms) await post("/api/synth/samples/delete", { name: n }); for (const n of fs) await post("/api/synth/files/delete", { name: n }); Object.keys(localStorage).filter((k) => /^h3\.synth\./.test(k)).forEach((k) => localStorage.removeItem(k)); }, [[...made], [...files]]);
  } catch { /* fine */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
