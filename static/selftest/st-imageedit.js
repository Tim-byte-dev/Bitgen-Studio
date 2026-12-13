/* bitGen Studio — static/selftest/st-imageedit.js (3.370.0): 🔬 the self-test's scripts for the image editor's fixes of 3.370.0 -
 * the colour palette strip kept in every view, ⊞ Vanishing Point text kept live on its plane, the prompt docker's ✨ Generate into
 * ⏳ Pending. Each works in a picture of its own (closed after); your views, palette setting and Pending cards are put back. No AI
 * render is queued - the Pending one hands the editor a picture the way a finished render does (the prompt docker's mode and
 * ✨ op are set to image / Generate for it and put back). Registered with window.H3SelfTest. */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  const $ = (i) => document.getElementById(i);
  /** the palette strip is on: the editor's own state (Window ▸ Color Palette ticked, not hidden by .pal-off) - the docked editor
   *  may be too small on screen for a layout check */
  const palOn = (E) => { const el = $("pcPalette"); return !!(el && !E.kx.classList.contains("pal-off") && getComputedStyle(el).display !== "none"); };

  ST.register({ version: "3.370.0", id: "ie-palette-views", feature: "📝 ✒ 🖼 🌐 Four views on the image editor's top strip", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.views || !E.views.apply) t.skip("the image editor's views (pcviews.js) are not loaded");
    const was = E.views.current(), off0 = E.store.get("pal.off", false);
    t.after(() => { try { E.store.set("pal.off", off0); if (was) E.views.apply(was, true); } catch (e) { /* fine */ } });
    E.openDoc(800, 600, "selftest-palette.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 600); });
    E.views.apply("vector", true); await t.sleep(300);
    t.check("✒ Vector View: the colour palette strip is shown", palOn(E));
    for (const id of ["image", "wp", "web"]) {
      E.views.apply(id, true); await t.sleep(300);
      t.check(`${id === "image" ? "🖼 Image" : id === "wp" ? "📝 WP" : "🌐 Web"} View keeps it (it hid the palette before 3.370.0)`, palOn(E), E.views.current());
    }
    await t.shot("the palette strip in Web View", "editor");
  } });

  ST.register({ version: "3.370.0", id: "ie-vp-live", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor(), D = E.D, P = window.PCVanish;
    if (!E.vanish || !P || !E.vpDbl) t.skip("⊞ Vanishing Point (pcvanish.js) is not loaded");
    E.openDoc(600, 400, "selftest-vp.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
    const L = E.makeLayer("Sign", 600, 400, "text");
    L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", font: "DejaVu Sans", x: 60, y: 160, size: 50, color: "#d00000", align: "left" });
    D.rasterize(L); E.addLayer(L, "text", false); E.renderLayersPanel();
    t.after(() => { try { if (E.vanish.state()) E.vanish.leave(false); } catch (e) { /* fine */ } });
    E.ui.run("flt.vanish"); await t.waitFor(() => $("vpPre"), 5000, "the Vanishing Point grid");
    $("vpPre").value = "cube"; $("vpPreAdd").click(); await t.sleep(300);
    const sign = () => E.S.layers.find((x) => x.name === "Sign") || L;
    t.log("a 600 × 400 picture, a red HELLO type layer, the cube's three planes");
    const red = () => { const d = sign().canvas.getContext("2d").getImageData(0, 0, 600, 400).data, qs = E.vanish.planes().map((x) => x.q); let n = 0, inside = 0;
      for (let y = 0; y < 400; y += 2) for (let x = 0; x < 600; x += 2) { const i = (y * 600 + x) * 4; if (d[i + 3] > 128 && d[i] > 150 && d[i + 1] < 90) { n++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; } }
      return { n, inside, at: n ? inside / n : 0 }; };
    E.vanish.leave(true); await t.sleep(400);
    const r1 = red();
    t.check("✔ Apply (Enter): the words drawn ON the plane", !E.vanish.state() && r1.n > 50 && r1.at > 0.95, r1);
    t.check("…and still type, its place on the plane kept (L.vp)", sign().type === "text" && sign().text.str === "HELLO" && !!(sign().vp && sign().vp.item), { type: sign().type, vp: !!sign().vp });
    E.setLayer(sign(), "the words", (x) => { x.text.str = "HELLO WORLD"; }); await t.sleep(300);
    const r2 = red();
    t.check("the words edited with the grid closed: still on the plane", r2.n > r1.n && r2.at > 0.95, { r1: r1.n, r2 });
    E.undo(); await t.sleep(300);
    const d = sign().canvas.getContext("2d").getImageData(0, 0, 600, 400).data; let pt = null;
    for (let y = 0; y < 400 && !pt; y++) for (let x = 0; x < 600; x++) if (d[(y * 600 + x) * 4 + 3] > 200) { pt = [x, y]; break; }
    const hit = pt && E.vpDbl(pt[0] + 0.5, pt[1] + 0.5);
    const V = E.vanish.state(), it = V && V.items[V.active];
    t.check("a double-click on the text opens the grid again with it picked (the edit in place)", !!hit && !!V && it && it.own === sign().id, { hit, open: !!V });
    await t.shot("the grid open again on the live text", "editor");
    E.vanish.leave(false); await t.sleep(300);
    t.check("✕ Cancel: back on the plane as it was", sign().visible !== false && !!sign().vp && red().at > 0.95);
  } });

  ST.register({ version: "3.370.0", id: "ie-pending-generate", feature: "⏳ Pending", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.pending || !E.pending.take) t.skip("⏳ Pending (pcpending.js, 3.370.0) is not loaded");
    if (E.pending.auto) t.skip("Pending is switched to the old straight-in way here (__H3_PENDING_AUTO)");
    const mine = E.pending.items.slice();
    t.after(() => { try { for (const it of E.pending.items.slice()) if (!mine.includes(it)) E.pending.remove(it, true); } catch (e) { /* fine */ } });
    E.openDoc(640, 480, "selftest-pending.png", (g) => { g.fillStyle = "#cc3333"; g.fillRect(0, 0, 640, 480); });
    // the prompt docker on image + ✨ Generate (as when you press Generate there) - put back after
    const gm = $("genModeSel"), gm0 = gm ? gm.value : null, op0 = E.imgOp ? E.imgOp.get() : null;
    t.after(() => { try { if (gm && gm0 != null) { gm.value = gm0; gm.dispatchEvent(new Event("change")); } if (E.imgOp && op0) E.imgOp.set(op0); } catch (e) { /* fine */ } });
    if (gm && gm.value !== "image") { gm.value = "image"; gm.dispatchEvent(new Event("change")); }
    if (E.imgOp) E.imgOp.set("generate");
    await t.sleep(200);
    // a "finished render" at the canvas's size, as the prompt docker's ✨ Generate hands it over (pcaifill takeGenerated)
    const asked = window.H3ImageSize ? window.H3ImageSize({}) : null;
    t.log("the prompt docker would ask for " + (asked ? asked.width + " × " + asked.height : "(no size - " + (gm ? gm.value : "?") + ")"));
    const c = E.newCanvas(640, 480), g = c.getContext("2d"); g.fillStyle = "#2050e0"; g.fillRect(0, 0, 640, 480);
    const img = await new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = c.toDataURL("image/png"); });
    const n0 = E.S.layers.length, k0 = E.pending.items.length;
    const took = E.aiFill && E.aiFill.takeGenerated(img, "✨ a self-test picture");
    t.check("the prompt docker's picture waits in ⏳ Pending (no layer yet)", !!took && E.pending.items.length === k0 + 1 && E.S.layers.length === n0, { took, cards: E.pending.items.length - k0, layers: E.S.layers.length - n0 });
    t.check("the Pending docker is showing", !!(E.pending.panel && !E.pending.panel.classList.contains("off")));
    await t.shot("the card in ⏳ Pending", "editor");
    const it = E.pending.items[E.pending.items.length - 1], L = it && E.pending.apply(it);
    const px = L && L.canvas.getContext("2d").getImageData(4, 4, 1, 1).data;
    t.check("✔ Apply: a new layer over the whole canvas", !!L && px[2] > 200 && px[3] === 255 && E.S.layers.length > n0, px && [px[0], px[1], px[2], px[3]]);
  } });
  ST.register({ version: "3.372.0", id: "ie-text-edit-seen", feature: "⏳ Pending", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.api || typeof E.api.aiedit !== "function" || typeof window.generateFrom !== "function") t.skip("the image editor's AI is not connected here");
    // the prompt docker on image + ✏ Edit, put back after; the edit model is NOT called - the request is caught and looked at
    const gm = $("genModeSel"), gm0 = gm ? gm.value : null, op0 = E.imgOp ? E.imgOp.get() : null, real = E.api.aiedit, mine = E.pending ? E.pending.items.slice() : [];
    let req = null;
    E.api.aiedit = async (r) => { req = r; return { mode: "edit", jobs: [] }; };
    t.after(() => { E.api.aiedit = real; try { if (gm && gm0 != null) { gm.value = gm0; gm.dispatchEvent(new Event("change")); } if (E.imgOp && op0) E.imgOp.set(op0); if (E.pending) for (const it of E.pending.items.slice()) if (!mine.includes(it)) E.pending.remove(it, true); } catch (e) { /* fine */ } });
    E.openDoc(1600, 900, "selftest-textedit.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1600, 900); });
    const L = E.makeLayer("Text", 1600, 900, "text");
    L.text = Object.assign({}, E.D.TEXT_DEFAULT, { str: "GOLD", font: "DejaVu Sans", x: 400, y: 250, size: 240, color: "#e00000", align: "left", weight: 700 });
    E.D.rasterize(L); E.addLayer(L, "text", false); E.renderLayersPanel();
    if (gm && gm.value !== "image") { gm.value = "image"; gm.dispatchEvent(new Event("change")); }
    if (E.imgOp) E.imgOp.set("edit");
    await t.sleep(300);
    t.log("a red GOLD type layer on white; ✏ Edit \"make the text look like gold bars\" (the request caught, nothing rendered)");
    window.generateFrom("image", "make the text look like gold bars");
    await t.waitFor(() => req, 15000, "the edit request");
    const im = await createImageBitmap(req.crop), c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let opaque = 0, white = 0, red = 0; const n = d.length / 4;
    for (let i = 0; i < n; i++) { const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; if (d[i * 4 + 3] > 250) opaque++; if (R > 230 && G > 230 && B > 230) white++; if (R > 180 && G < 60 && B < 60) red++; }
    const k = { opaque: +(opaque / n).toFixed(3), white: +(white / n).toFixed(3), red: +(red / n).toFixed(3) };
    t.check("the edit model gets the letters AS SEEN - an opaque picture, red letters on white (before 3.372.0: all red, the letters gone)", k.opaque > 0.99 && k.white > 0.3 && k.red > 0.05 && k.red < 0.6, k);
    t.check("…an Edit of that layer (not the whole picture)", req.mode === "edit" && req.width < 1600, { mode: req.mode, w: req.width, h: req.height });
    const v = document.createElement("canvas"); v.width = c.width; v.height = c.height; v.getContext("2d").drawImage(c, 0, 0);
    await t.shot("what the edit model is sent", v);
  } });
  ST.manual("3.370.0", "quick-edit-style", "renders through your edit model on your graphics card - compare the quick prompt's ✏ Edit with the prompt docker's yourself");
})();
