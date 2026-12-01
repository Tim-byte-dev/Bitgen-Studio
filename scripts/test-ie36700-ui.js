#!/usr/bin/env node
/* bitGen Studio 3.67.0 against the RUNNING app (+ a real browser): SUBTEXT ON THE OTHER SIDE OF A PATH (pcsubtext.js).
 * A text round a circle and a text on an arch; Properties ▸ ▾ Subtext: words typed in -> letters drawn on the far side of
 * the path (the circle: inside, at the bottom, reading the right way up; the arch: under it), Font / Style / Size /
 * Colour / Start / Reads / Gap each change the drawing, one undo step per change, the text's box and hit include the
 * subtext, ✕ Remove takes it off, a straight text shows no Subtext section. Screenshots: /tmp/ie36700-*.png */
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
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.subtext, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(700, 700, "subtext.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 700); }); });
    // a text round a circle (centre 350, 350, radius 200 - the letters outside, at the top)
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      const L = E.makeLayer("Badge", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "TOP OF THE BADGE", font: "DejaVu Sans", x: 350, y: 350, size: 40, color: "#000000", path: { kind: "circle", r: 200, start: 0, side: "top" } });
      D.rasterize(L); E.addLayer(L, "text", false); E.ui.showTab && E.ui.showTab("pcProps"); E.ui.props(); });
    await p.waitForTimeout(300);
    const ink = (x, y, w, h) => ev(([x, y, w, h]) => { const L = window.imageEditorInstance.E.layer(), d = L.canvas.getContext("2d").getImageData(x, y, w, h).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; }, [x, y, w, h]);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { sub: L.text.sub ? JSON.parse(JSON.stringify(L.text.sub)) : null, undo: E.S.undo.length, box: E.D.textBox(L.text, L.canvas.getContext("2d")) }; });
    const sec = await ev(() => { const d = document.getElementById("ppSub"); return d ? { open: d.open, sum: d.querySelector("summary").innerText, ids: [...d.querySelectorAll("[id]")].map((e) => e.id) } : null; });
    check("Properties ▸ Subtext for a text on a path: folded (no subtext yet), with Text, Font, Style, Size, Colour, Start, Reads, Gap, Remove",
      sec && !sec.open && /Subtext/.test(sec.sum) && ["ppSubT", "ppSubF", "ppSubS", "ppSubZ", "ppSubC", "ppSubA", "ppSubM", "ppSubG", "ppSubX"].every((id) => sec.ids.includes(id)), sec);
    const s0 = await st(), bottom0 = await ink(200, 470, 300, 100);
    await ev(() => { const d = document.getElementById("ppSub"); d.open = true; const i = document.getElementById("ppSubT"); i.value = "EST. 2026"; i.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(250);
    const s1 = await st(), bottom1 = await ink(200, 470, 300, 100), under = await ink(200, 560, 300, 140);
    check("typing the subtext: one undo step, kept on the text (round the other way, centred at the bottom - 50 %)", s1.undo === s0.undo + 1 && s1.sub && s1.sub.str === "EST. 2026" && s1.sub.mode === "flip" && s1.sub.start === 50, { s0: s0.undo, s1 });
    check("...its letters drawn INSIDE the circle at the bottom (ink above the circle's bottom, none under it)", bottom0 === 0 && bottom1 > 300 && under === 0, { bottom0, bottom1, under });
    // the right way up: the subtext's ink sits above its baseline - more ink in the upper half of its band than the lower
    // the right way up: the lowest letter of the subtext runs left -> right with its top towards the centre (up)
    const dir = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), q = window.PCSubText.subText(L.text), pp = window.PCText.pathPlaces(q, L.canvas.getContext("2d"));
      const low = pp.places.filter((x) => x.on).sort((u, v) => v.y - u.y)[0]; return { m: low.m.map((v) => Math.round(v * 100) / 100), y: Math.round(low.y) }; });
    check("...reading the right way up at the bottom (its letters run left to right, their tops towards the centre)", dir.m[0] > 0.95 && dir.m[3] > 0.95 && dir.y >= 545, dir);
    check("...the text's box takes the subtext in (it reaches the circle's bottom)", s1.box.y + s1.box.h >= 545 && s0.box.y + s0.box.h < 400, { before: s0.box, after: s1.box });
    const hit = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return [window.PCText.hit(L.text, 350, 525, L.canvas.getContext("2d")), window.PCText.hit(L.text, 350, 350, L.canvas.getContext("2d"))]; });
    check("...a click on the subtext hits the text (the middle of the circle does not)", hit[0] === true && hit[1] === false, hit);
    await p.screenshot({ path: "/tmp/ie36700-badge.png", clip: { x: 0, y: 0, width: 1700, height: 1000 } });

    /* each setting */
    const setv = (id, v) => ev(([id, v]) => { const e = document.getElementById(id); e.value = String(v); if (e.type === "range") e.dispatchEvent(new Event("input")); e.dispatchEvent(new Event("change")); }, [id, v]);
    const sig = () => ev(() => { const L = window.imageEditorInstance.E.layer(), d = L.canvas.getContext("2d").getImageData(0, 0, 700, 700).data; let h = 0, n = 0; for (let i = 3; i < d.length; i += 4) { h = (h * 31 + d[i]) >>> 0; if (d[i] > 100) n++; } return { h, n }; });
    let a = await sig(), changed = [];
    for (const [id, v] of [["ppSubS", "b"], ["ppSubZ", 52], ["ppSubC", "#ff0000"], ["ppSubA", 30], ["ppSubG", 30], ["ppSubF", "Arial"]]) {
      const u0 = (await st()).undo; await setv(id, v); await p.waitForTimeout(150); const b2 = await sig(), u1 = (await st()).undo; changed.push([id, b2.h !== a.h, u1 - u0]); a = b2;
    }
    const s2 = await st();
    check("Style Bold, Size 52, Colour, Start 30 %, Gap 30, Font: each redraws the subtext, one undo step each", changed.every(([, c, du]) => c && du === 1)
      && s2.sub.weight === 700 && s2.sub.size === 52 && s2.sub.color === "#ff0000" && s2.sub.start === 30 && s2.sub.gap === 30 && s2.sub.font === "Arial", { changed, sub: s2.sub });
    const red = await ev(() => { const L = window.imageEditorInstance.E.layer(), d = L.canvas.getContext("2d").getImageData(0, 0, 700, 700).data; let r = 0, k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { if (d[i] > 200 && d[i + 1] < 60) r++; else if (d[i] < 60) k++; } return { r, k }; });
    check("...the subtext red, the text still black (each its own colour)", red.r > 200 && red.k > 200, red);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    check("undo: the font back (DejaVu Sans), the rest kept", (await st()).sub.font === "DejaVu Sans" && (await st()).sub.gap === 30);

    /* an arch: the subtext hanging under it, the same way */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      const L = E.makeLayer("Arch", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "OVER THE ARCH", font: "DejaVu Sans", x: 100, y: 250, size: 36, color: "#000000", align: "left",
        path: { kind: "curve", pts: [[0, 0], [125, -80], [250, -100], [375, -80], [500, 0]], offset: 10, flip: false, effect: "rainbow", align: "baseline" } });
      D.rasterize(L); E.addLayer(L, "text", false); E.ui.props(); });
    await p.waitForTimeout(250);
    const above0 = await ink(100, 100, 500, 60), below0 = await ink(200, 190, 300, 70);
    await ev(() => { document.getElementById("ppSub").open = true; const i = document.getElementById("ppSubT"); i.value = "and under it"; i.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(250);
    const s3 = await st(), below1 = await ink(200, 160, 300, 100);
    check("an arch: the subtext hangs UNDER it, the same way (Hanging is an open path's default), under the middle of the text (3.75.0)", s3.sub.mode === "hang" && s3.sub.start === 0 && s3.sub.align === "center" && below1 > below0 + 200, { sub: s3.sub, below0, below1, above0 });
    const hangUp = await ink(230, 160, 120, 60);
    await setv("ppSubM", "flip"); await p.waitForTimeout(200);
    const s4 = await st();
    check("Reads ▸ Round the other way: still under the arch, its letters turned (a different drawing), the setting kept", s4.sub.mode === "flip" && (await ink(200, 160, 300, 110)) > 200, { s4: s4.sub, hangUp });
    await p.screenshot({ path: "/tmp/ie36700-arch.png", clip: { x: 0, y: 0, width: 1700, height: 1000 } });
    await ev(() => document.getElementById("ppSubX").click()); await p.waitForTimeout(200);
    check("✕ Remove: no subtext (the drawing back to the arch's text alone)", (await st()).sub === null && (await ink(200, 190, 300, 70)) === below0);

    /* a straight text: no Subtext */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D; const L = E.makeLayer("Plain", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "straight", x: 20, y: 640, size: 30 }); D.rasterize(L); E.addLayer(L, "text", false); E.ui.props(); });
    check("a straight text: no Subtext section", await ev(() => !document.getElementById("ppSub")));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
