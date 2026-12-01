/* bitGen Studio 3.87.0: a Vanishing Point stamp stroke on a 4000 x 3000 picture, 30 moves a frame apart, twice (the second with the
 * flattened source cached) - against the RUNNING app: node scripts/bench-vp-stamp.js -> {ms, second, stamped}.
 * 3.86.0: {ms: 3518, second: 2855}; 3.87.0: {ms: 2176, second: 1226} (headless, the same pixels stamped). */
const { chromium } = require("playwright");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  await p.goto("http://127.0.0.1:8311/"); await p.waitForFunction(() => window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish, null, { timeout: 60000 }); await p.waitForTimeout(600);
  await p.evaluate(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); window.imageEditorInstance.E.setFull(true); });
  await p.waitForTimeout(800);
  const r = await p.evaluate(async () => {
    const E = window.imageEditorInstance.E, W = 4000, H = 3000;
    E.openDoc(W, H, "big.png", (g) => { for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${i * 9},60%,50%)`; g.fillRect((i % 8) * 500, Math.floor(i / 8) * 600, 500, 600); } });
    E.ui.run("flt.vanish"); document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click();
    document.querySelector('[data-vpm="stamp"]').click();
    const s = document.getElementById("vpSize"); s.value = "120"; s.dispatchEvent(new Event("change"));
    const P = window.PCVanish, ps = E.vanish.planes(), L = P.planeOf(ps[0].q), src = P.toPic(L, L.W * 0.3, L.H * 0.3), a = P.toPic(L, L.W * 0.5, L.H * 0.6), bb = P.toPic(L, L.W * 0.9, L.H * 0.6);
    const st = document.getElementById("ieStage"), z = window.imageEditorInstance.state, rc = st.getBoundingClientRect();
    const ev = (t, x, y, alt) => st.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: rc.left + z.panX + x * z.zoom, clientY: rc.top + z.panY + y * z.zoom, button: 0, buttons: t === "pointerup" ? 0 : 1, pointerId: 1, altKey: !!alt, isPrimary: true, pointerType: "mouse" }));
    ev("pointerdown", src[0], src[1], true); ev("pointerup", src[0], src[1], true);
    const t0 = performance.now(); ev("pointerdown", a[0], a[1]);
    for (let i = 1; i <= 30; i++) { ev("pointermove", a[0] + (bb[0] - a[0]) * i / 30, a[1] + (bb[1] - a[1]) * i / 30); await new Promise((r) => requestAnimationFrame(r)); }
    ev("pointerup", bb[0], bb[1]); const t1 = performance.now();
    const t2 = performance.now(); ev("pointerdown", a[0], a[1] + 40);
    for (let i = 1; i <= 30; i++) { ev("pointermove", a[0] + (bb[0] - a[0]) * i / 30, a[1] + 40 + (bb[1] - a[1]) * i / 30); await new Promise((r) => requestAnimationFrame(r)); }
    ev("pointerup", bb[0], bb[1] + 40); const t3 = performance.now();
    let n = 0; const d = E.vanish.render().getContext("2d").getImageData(0, 0, W, H).data; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    return { ms: Math.round(t1 - t0), second: Math.round(t3 - t2), stamped: n };
  });
  console.log(JSON.stringify(r)); await b.close(); })();
