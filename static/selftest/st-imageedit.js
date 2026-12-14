/* bitGen Studio — static/selftest/st-imageedit.js (3.370.0; 3.373.0 + typing on a ⊞ plane, in the grid, ✏ Edit kept on the plane; 3.374.0 + picking the text = the grid; 3.374.1 + live pictures, the AI's line drawing): 🔬 the self-test's scripts for the image editor's fixes of 3.370.0 -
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
    // 3.373.0: a plain double-click types on it where it is (ie-vp-type); Ctrl+double-click is the grid with it on it
    const hit = pt && E.vpDbl(pt[0] + 0.5, pt[1] + 0.5, true);
    const V = E.vanish.state(), it = V && V.items[V.active];
    t.check("a Ctrl+double-click on the text opens the grid again with it picked", !!hit && !!V && it && it.own === sign().id, { hit, open: !!V });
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
  /** 3.373.0: a red HELLO type layer live on the cube's planes (applied) in a picture of its own; the grid closed */
  async function vpSign(t, E, name) {
    const D = E.D;
    E.openDoc(600, 400, name, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
    const L = E.makeLayer("Sign", 600, 400, "text");
    L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", font: "DejaVu Sans", x: 60, y: 160, size: 50, color: "#d00000", align: "left" });
    D.rasterize(L); E.addLayer(L, "text", false); E.renderLayersPanel();
    t.after(() => { try { const ta = document.querySelector("#ieStage .pctext"); if (ta) ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); if (E.vanish.state()) E.vanish.leave(false); } catch (e) { /* fine */ } });
    E.ui.run("flt.vanish"); await t.waitFor(() => $("vpPre"), 5000, "the Vanishing Point grid");
    $("vpPre").value = "cube"; $("vpPreAdd").click(); await t.sleep(300);
    E.vanish.leave(true); await t.sleep(400);
    return E.S.layers.find((x) => x.name === "Sign") || L;
  }
  /** red letters of L: how many, the share inside the planes, a lit point well inside a letter */
  function vpRed(E, L) {
    const P = window.PCVanish, d = L.canvas.getContext("2d").getImageData(0, 0, L.canvas.width, L.canvas.height).data, W = L.canvas.width, qs = E.vanish.planes().map((x) => x.q);
    let n = 0, inside = 0, pt = null;
    for (let y = 0; y < L.canvas.height; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] > 200 && d[i] > 150 && d[i + 1] < 90) { n++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; if (!pt && d[((y + 2) * W + x) * 4 + 3] > 200) pt = [x, y + 2]; } }
    return { n, inside, at: n ? inside / n : 0, pt };
  }
  ST.register({ version: "3.373.0", id: "ie-vp-type", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.vanish || !E.vanish.onPlane || !E.vpDbl || !E.editText) t.skip("⊞ Vanishing Point (pcvanish.js 3.373.0) is not loaded");
    const L = await vpSign(t, E, "selftest-vptype.png");
    const r0 = vpRed(E, L);
    t.log("a red HELLO type layer put on the cube's planes (Enter)");
    t.check("set up: on the plane, live", !!(L.vp && L.vp.item) && r0.n > 100 && r0.at > 0.95 && !!r0.pt, r0);
    t.check("no second, baked copy on a new \"Vanishing Point\" layer (3.370.0 made one - old words showed through edits)", !E.S.layers.some((x) => /^Vanishing Point/.test(x.name)), E.S.layers.map((x) => x.name));
    const ok = E.vpDbl(r0.pt[0] + 0.5, r0.pt[1] + 0.5, false); await t.sleep(200);
    const ta = document.querySelector("#ieStage .pctext");
    t.check("a double-click on the letters: a box to type in, the grid stays shut", !!ok && !!ta && ta.value === "HELLO" && !E.vanish.state(), { ok, ta: !!ta, grid: !!E.vanish.state() });
    if (!ta) return;
    ta.value = "HELLO BOX"; ta.dispatchEvent(new Event("input", { bubbles: true })); await t.sleep(300);
    const r1 = vpRed(E, L), keep = L.canvas.getContext("2d").getImageData(r0.pt[0], r0.pt[1], 1, 1).data[3];
    t.check("typing \" BOX\": the words redraw ON the plane (more letters, all inside the planes)", L.text.str === "HELLO BOX" && r1.n > r0.n * 1.3 && r1.at > 0.95, { r0: r0.n, r1 });
    t.check("…the letter double-clicked stays where it was (the line grows to the right, like flat type)", keep > 200, keep);
    await t.shot("typing on the plane", "editor");
    ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await t.sleep(200);
    t.check("Esc: done, still live on the plane", !document.querySelector("#ieStage .pctext") && !!(L.vp && L.vp.item));
  } });
  ST.register({ version: "3.373.0", id: "ie-vp-grid-type", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.vanish || !E.vanish.reopen || !E.editText) t.skip("⊞ Vanishing Point (pcvanish.js 3.373.0) is not loaded");
    const L = await vpSign(t, E, "selftest-vpgrid.png");
    E.setActive(E.S.layers.indexOf(L)); E.ui.run("flt.vanish"); await t.sleep(300);
    let V = E.vanish.state(), it = V && V.items[V.active];
    t.check("Filter ▸ Vanishing Point with the text picked: the grid, the text on it, picked", !!V && V.mode === "place" && !!it && it.own === L.id, { open: !!V, own: it && it.own });
    if (!it) return;
    const w0 = it.w; E.editText(L, { x: it.u, y: it.v }); await t.sleep(200);
    const ta = document.querySelector("#ieStage .pctext");
    t.check("typing on it inside the grid: a box to type in, the grid still open", !!ta && !!E.vanish.state(), { ta: !!ta });
    if (!ta) return;
    ta.value = "HELLO!!"; ta.dispatchEvent(new Event("input", { bubbles: true })); await t.sleep(300);
    V = E.vanish.state(); it = V && V.items[V.active];
    t.check("…the grid's picture of it follows the words", L.text.str === "HELLO!!" && !!it && it.w > w0, { w0, w: it && it.w });
    await t.shot("typing inside the grid", "editor");
    ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await t.sleep(150);
    E.vanish.leave(true); await t.sleep(400);
    const r = vpRed(E, L);
    t.check("Enter: HELLO!! live on the plane", L.text.str === "HELLO!!" && !!(L.vp && L.vp.item) && r.at > 0.95, r);
  } });
  ST.register({ version: "3.373.0", id: "ie-vp-ai", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.vanish || !E.vanish.onPlane || !E.api || typeof E.api.aiedit !== "function" || typeof window.generateFrom !== "function") t.skip("the image editor's AI or ⊞ Vanishing Point 3.373.0 is not here");
    const gm = $("genModeSel"), gm0 = gm ? gm.value : null, op0 = E.imgOp ? E.imgOp.get() : null, real = E.api.aiedit, mine = E.pending ? E.pending.items.slice() : [];
    let req = null;
    E.api.aiedit = async (r) => { req = r; return { mode: "edit", jobs: [] }; };
    t.after(() => { E.api.aiedit = real; try { if (gm && gm0 != null) { gm.value = gm0; gm.dispatchEvent(new Event("change")); } if (E.imgOp && op0) E.imgOp.set(op0); if (E.pending) for (const it of E.pending.items.slice()) if (!mine.includes(it)) E.pending.remove(it, true); } catch (e) { /* fine */ } });
    const L = await vpSign(t, E, "selftest-vpai.png"), vp0 = JSON.stringify(L.vp);
    E.setActive(E.S.layers.indexOf(L)); E.renderLayersPanel();
    if (gm && gm.value !== "image") { gm.value = "image"; gm.dispatchEvent(new Event("change")); }
    if (E.imgOp) E.imgOp.set("edit");
    await t.sleep(300);
    t.log("✏ Edit \"make the text look like gold bars\" on the HELLO on the plane (the request caught, nothing rendered)");
    window.generateFrom("image", "make the text look like gold bars");
    await t.waitFor(() => req, 15000, "the edit request");
    const im = await createImageBitmap(req.crop), c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let op = 0, white = 0, red = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; const n = d.length / 4;
    for (let i = 0; i < n; i++) { const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; if (d[i * 4 + 3] > 250) op++; if (R > 230 && G > 230 && B > 230) white++; if ((R > 150 && G < 90 && B < 90) || (R < 90 && G < 90 && B < 90)) { red++; const x = i % c.width, y = (i / c.width) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    const k = { op: +(op / n).toFixed(3), white: +(white / n).toFixed(3), red: +(red / n).toFixed(3), aspect: +((x1 - x0 + 1) / Math.max(1, y1 - y0 + 1)).toFixed(2) };
    t.check("the edit model gets the words FLAT, front-on, on a white page the size of the whole canvas (3.374.1: as a line drawing - black outlines)", k.op > 0.99 && k.white > 0.4 && k.red > 0.001 && k.aspect > 3 && Math.abs(c.width / c.height - 1.5) < 0.05, Object.assign({ w: c.width, h: c.height }, k));
    t.check("…the type layer itself untouched (the same words, the same place on the plane)", L.type === "text" && L.text.str === "HELLO" && JSON.stringify(L.vp) === vp0);
    await t.shot("what the edit model is sent", c);
    // what comes back: a gold band on white over the words' place, put through the same steps (white keyed out, onto the plane)
    const flat = E.vanish.flatOf(L), b = document.createElement("canvas"); b.width = flat.width; b.height = flat.height;
    const bg = b.getContext("2d"); bg.fillStyle = "#ffffff"; bg.fillRect(0, 0, b.width, b.height); bg.fillStyle = "#d4af37"; bg.fillRect(40, 110, 260, 70);
    const bd = bg.getImageData(0, 0, b.width, b.height); window.PCPromptLink.keyWhiteData(bd.data); bg.putImageData(bd, 0, 0);
    const out = E.vanish.onPlane(L.vp, b, flat), od = out.getContext("2d").getImageData(0, 0, out.width, out.height).data, P = window.PCVanish, qs = E.vanish.planes().map((x) => x.q);
    let gold = 0, inside = 0, whiteOp = 0;
    for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) { const i = (y * out.width + x) * 4; if (od[i + 3] > 100 && od[i] > 150 && od[i + 2] < 90) { gold++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; } if (od[i + 3] > 200 && od[i] > 240 && od[i + 1] > 240 && od[i + 2] > 240) whiteOp++; }
    t.check("a gold result comes back ON the plane: every gold pixel inside the planes, the white page gone", gold > 300 && inside / gold > 0.98 && whiteOp < 20, { gold, inside, whiteOp });
    await t.shot("a gold result put back on the plane", out);
  } });
  /** 3.374.0: wait for the editor's layer watch (a few times a second) */
  const tick = (t) => t.sleep(450);
  ST.register({ version: "3.374.0", id: "ie-vp-pick", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.vanish || !E.vanish.attach || !E.vanish.liveOf) t.skip("⊞ Vanishing Point (pcvanish.js 3.374.0) is not loaded");
    const L = await vpSign(t, E, "selftest-vppick.png"), bg = () => E.S.layers.findIndex((x) => x.name !== "Sign");
    t.check("set up: on the plane, the grid shut after Enter (not opened again by itself)", !E.vanish.state() && !!(L.vp && L.vp.item));
    E.setActive(bg()); await tick(t); E.setActive(E.S.layers.indexOf(L)); await tick(t);
    const V = E.vanish.state(), it = V && V.items.find((x) => x.own === L.id);
    t.check("the text picked: the grid opens with it on it, picked (its handles are the grid's)", !!V && V.attached === L.id && !!it && V.mode === "place", { open: !!V, attached: V && V.attached });
    await t.shot("the text picked - the grid with it", "editor");
    const u0 = E.S.undo.length;
    E.setActive(bg()); await tick(t);
    const r = vpRed(E, L);
    t.check("another layer picked: the grid goes, the words stay on the plane", !E.vanish.state() && !!(L.vp && L.vp.item) && r.at > 0.95 && L.visible !== false, r);
    t.check("…nothing changed - no undo step (opening / closing it by picking does not fill the History)", E.S.undo.length === u0, { before: u0, after: E.S.undo.length });
    t.check("…and the other layer was not put on the grid (3.86.0's \"click a layer = place it\" is off while the grid belongs to the text)", !E.S.layers.some((x) => /^Vanishing Point/.test(x.name)) && E.S.layers.every((x) => x === L || !x.vp));
  } });
  ST.register({ version: "3.374.0", id: "ie-vp-other-tool", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.vanish || !E.vanish.attach) t.skip("⊞ Vanishing Point (pcvanish.js 3.374.0) is not loaded");
    const L = await vpSign(t, E, "selftest-vptool.png"), tool0 = E.S.tool;
    t.after(() => { try { E.setTool(tool0 || "move"); } catch (e) { /* fine */ } });
    E.vanish.attach(L); await t.sleep(200);
    t.check("the grid open with the text on it", !!E.vanish.state() && !L.vp);
    E.setTool("brush"); await t.sleep(300);
    const r = vpRed(E, L);
    t.check("another tool (🖌) picked: the grid goes, the words stay ON the plane - not flat at their old place (3.373.0 dropped them there)", !E.vanish.state() && !!(L.vp && L.vp.item) && r.at > 0.95 && L.visible !== false, r);
    await t.shot("after picking the brush", "editor");
  } });
  ST.register({ version: "3.374.0", id: "ie-vp-ai-grid", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.vanish || !E.vanish.liveOf || !E.api || typeof E.api.aiedit !== "function" || typeof window.generateFrom !== "function") t.skip("the image editor's AI or ⊞ Vanishing Point 3.374.0 is not here");
    const gm = $("genModeSel"), gm0 = gm ? gm.value : null, op0 = E.imgOp ? E.imgOp.get() : null, real = E.api.aiedit, mine = E.pending ? E.pending.items.slice() : [];
    let req = null;
    E.api.aiedit = async (r) => { req = r; return { mode: "edit", jobs: [] }; };
    t.after(() => { E.api.aiedit = real; try { if (gm && gm0 != null) { gm.value = gm0; gm.dispatchEvent(new Event("change")); } if (E.imgOp && op0) E.imgOp.set(op0); if (E.pending) for (const it of E.pending.items.slice()) if (!mine.includes(it)) E.pending.remove(it, true); } catch (e) { /* fine */ } });
    const L = await vpSign(t, E, "selftest-vpaigrid.png");
    E.setActive(E.S.layers.indexOf(L)); E.vanish.attach(L); await t.sleep(200);
    if (gm && gm.value !== "image") { gm.value = "image"; gm.dispatchEvent(new Event("change")); }
    if (E.imgOp) E.imgOp.set("edit");
    await t.sleep(300);
    t.check("the grid open on the text (its L.vp lifted off meanwhile - what made 3.373.0 send it flat to its old place)", !!E.vanish.state() && !L.vp);
    const lv = E.vanish.liveOf(L);
    t.check("…it is still known to be on its plane (E.vanish.liveOf: where it sits + its flat picture)", !!(lv && lv.vp && lv.vp.item && lv.flat));
    window.generateFrom("image", "make the text into gold bars");
    await t.waitFor(() => req, 15000, "the edit request");
    const im = await createImageBitmap(req.crop), c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let white = 0, red = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; const n = d.length / 4;
    for (let i = 0; i < n; i++) { const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; if (R > 230 && G > 230 && B > 230) white++; if ((R > 150 && G < 90 && B < 90) || (R < 90 && G < 90 && B < 90)) { red++; const x = i % c.width, y = (i / c.width) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    const k = { white: +(white / n).toFixed(3), red: +(red / n).toFixed(3), aspect: +((x1 - x0 + 1) / Math.max(1, y1 - y0 + 1)).toFixed(2) };
    t.check("✏ Edit with the grid open: sent as the plane edit - the words flat, front-on, on white (the result then goes back onto the plane)", req.mode === "edit" && k.white > 0.4 && k.red > 0.001 && k.aspect > 3, k);
    await t.shot("what the edit model is sent (grid open)", c);
  } });
  /** 3.374.1: a blue picture layer put on the cube's planes (applied) - live */
  async function vpLogo(t, E, name) {
    E.openDoc(600, 400, name, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
    const P = E.makeLayer("Logo", 600, 400); const g = P.canvas.getContext("2d"); g.fillStyle = "#1040e0"; g.fillRect(80, 150, 120, 60); P.ver = (P.ver || 0) + 1; E.addLayer(P, "logo", false);
    E.renderLayersPanel();
    t.after(() => { try { if (E.vanish.state()) E.vanish.leave(false); } catch (e) { /* fine */ } });
    E.ui.run("flt.vanish"); await t.waitFor(() => $("vpPre"), 5000, "the Vanishing Point grid");
    $("vpPre").value = "cube"; $("vpPreAdd").click(); await t.sleep(300);
    E.vanish.leave(true); await t.sleep(400);
    return E.S.layers.find((x) => x.name === "Logo") || P;
  }
  function vpBlue(E, L) {
    const P = window.PCVanish, c = L.canvas, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, qs = E.vanish.planes().map((x) => x.q);
    let n = 0, inside = 0, flat = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i + 3] > 128 && d[i + 2] > 150 && d[i] < 90) { n++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; if (x >= 80 && x < 200 && y >= 150 && y < 210) flat++; } }
    return { n, inside, at: n ? inside / n : 0, flat };
  }
  ST.register({ version: "3.374.1", id: "ie-vp-picture-live", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.vanish || !E.vanish.drawPix) t.skip("⊞ Vanishing Point (pcvanish.js 3.374.1) is not loaded");
    const L = await vpLogo(t, E, "selftest-vppic.png"), b0 = vpBlue(E, L);
    t.log("a blue picture layer put on the cube's planes (Enter)");
    t.check("on the planes and kept live (its flat pixels kept) - not baked into a new layer", !!(L.vp && L.vp.item) && !!L.vpPic && b0.at > 0.95 && b0.n > 300 && !E.S.layers.some((x) => /^Vanishing Point/.test(x.name)), b0);
    E.setActive(E.S.layers.findIndex((x) => x !== L)); await t.sleep(400); E.setActive(E.S.layers.indexOf(L)); await t.sleep(450);
    const V = E.vanish.state(), it = V && V.items.find((x) => x.own === L.id);
    t.check("picked again: the grid with it on it (its size / turn handles)", !!it && V.attached === L.id);
    if (!it) return;
    it.k *= 1.6; it.rot = 25; V.dirty = true; E.drawOverlay();
    E.setActive(E.S.layers.findIndex((x) => x !== L)); await t.sleep(450);
    const b1 = vpBlue(E, L);
    t.check("sized ×1.6, turned 25°, another layer picked: redrawn bigger on the plane", !E.vanish.state() && b1.n > b0.n * 1.8 && b1.at > 0.95, { b0: b0.n, b1 });
    await t.shot("the picture sized and turned on the plane", "editor");
    E.undo(); await t.sleep(450);
    const b2 = vpBlue(E, L);
    t.check("Ctrl+Z: its size before - back where it was on the plane, not flat (the undo step kept its old place)", !!(L.vp && L.vp.item) && Math.abs(b2.n - b0.n) < b0.n * 0.08 && b2.at > 0.95, { b0: b0.n, b2 });
  } });
  ST.register({ version: "3.374.1", id: "ie-vp-undo-place", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.vanish || !E.vanish.attach) t.skip("⊞ Vanishing Point (pcvanish.js 3.374.1) is not loaded");
    const L = await vpSign(t, E, "selftest-vpundo.png"), r0 = vpRed(E, L), u0 = JSON.stringify(L.vp.item);
    E.vanish.attach(L); await t.sleep(200);
    const V = E.vanish.state(), it = V && V.items.find((x) => x.own === L.id);
    if (!it) { t.check("the grid with the text", false); return; }
    it.u += 30; it.v += 10; V.dirty = true;
    E.vanish.leave(true); await t.sleep(400);
    t.check("the text moved on the grid and the grid closed: it sits at the new place", JSON.stringify(L.vp.item) !== u0);
    E.undo(); await t.sleep(400);
    const r1 = vpRed(E, L);
    t.check("Ctrl+Z: the text back at its old place ON the plane - not flat (3.374.0 took it flat: the undo step was made with its place lifted off)", !!(L.vp && L.vp.item) && JSON.stringify(L.vp.item) === u0 && r1.at > 0.95 && Math.abs(r1.n - r0.n) < r0.n * 0.08, { vp: L.vp && L.vp.item, r1 });
  } });
  ST.register({ version: "3.374.1", id: "ie-vp-ai-lines", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.vanish || !E.vanish.adopt || !E.api || typeof E.api.aiedit !== "function" || typeof window.generateFrom !== "function") t.skip("the image editor's AI or ⊞ Vanishing Point 3.374.1 is not here");
    const gm = $("genModeSel"), gm0 = gm ? gm.value : null, op0 = E.imgOp ? E.imgOp.get() : null, real = E.api.aiedit, lines0 = E.store.get("vp.aiLines", true);
    let req = null;
    E.api.aiedit = async (r) => { req = r; return { mode: "edit", jobs: [] }; };
    t.after(() => { E.api.aiedit = real; E.store.set("vp.aiLines", lines0); try { if (gm && gm0 != null) { gm.value = gm0; gm.dispatchEvent(new Event("change")); } if (E.imgOp && op0) E.imgOp.set(op0); } catch (e) { /* fine */ } });
    E.store.set("vp.aiLines", true);
    const L = await vpSign(t, E, "selftest-vplines.png");
    E.setActive(E.S.layers.indexOf(L)); await t.sleep(450); if (E.vanish.state()) E.vanish.leave(true);
    if (gm && gm.value !== "image") { gm.value = "image"; gm.dispatchEvent(new Event("change")); }
    if (E.imgOp) E.imgOp.set("edit");
    await t.sleep(300);
    window.generateFrom("image", "make the text into 3d gold bars");
    await t.waitFor(() => req, 15000, "the edit request");
    const im = await createImageBitmap(req.crop), c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let white = 0, black = 0, red = 0; const n = d.length / 4;
    for (let i = 0; i < n; i++) { const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; if (R > 230 && G > 230 && B > 230) white++; if (R < 80 && G < 80 && B < 80) black++; if (R > 150 && G < 90 && B < 90) red++; }
    const k = { w: c.width, h: c.height, white: +(white / n).toFixed(3), black: +(black / n).toFixed(4), red: +(red / n).toFixed(4) };
    t.check("the AI gets the WHOLE canvas (its 3:2 shape), white, the words as a LINE DRAWING (black outlines, no red)", Math.abs(k.w / k.h - 1.5) < 0.03 && k.white > 0.9 && k.black > 0.002 && k.red < 0.001, k);
    await t.shot("what the edit model is sent", c);
    // what comes back: a gold band on white - keyed, adopted as a live picture on the plane
    const out = document.createElement("canvas"); out.width = 600; out.height = 400; const og = out.getContext("2d"); og.fillStyle = "#fff"; og.fillRect(0, 0, 600, 400); og.fillStyle = "#d4af37"; og.fillRect(60, 160, 200, 50);
    const od = og.getImageData(0, 0, 600, 400); window.PCPromptLink.keyWhiteData(od.data); og.putImageData(od, 0, 0);
    const N = E.makeLayer("Gold", 600, 400), vp = JSON.parse(JSON.stringify(L.vp)), on = E.vanish.onPlane(vp, out, E.vanish.flatOf(L));
    N.canvas.getContext("2d").drawImage(on, 0, 0); E.vanish.adopt(N, { vp, pic: out }); E.addLayer(N, "gold", false);
    t.after(() => { try { const i = E.S.layers.indexOf(N); if (i >= 0) { E.setActive(i); E.deleteLayer(); } } catch (e) { /* fine */ } });
    t.check("…a result adopted that way is a live picture on the plane (pick it: the grid, size / turn it)", !!(N.vp && N.vp.item) && !!N.vpPic && E.vanish.liveOf(N) != null);
  } });
  ST.register({ version: "3.374.2", id: "ie-pick-move", feature: "Vanishing Point", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.pickMove) t.skip("pcpickmove.js (3.374.2) is not loaded");
    const tool0 = E.S.tool, on0 = E.store.get("ui.pickMove", true);
    t.after(() => { try { E.store.set("ui.pickMove", on0); E.setTool(tool0 || "move"); } catch (e) { /* fine */ } });
    E.store.set("ui.pickMove", true);
    E.openDoc(600, 400, "selftest-pickmove.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
    const P = E.makeLayer("Paint", 600, 400); P.canvas.getContext("2d").fillRect(50, 50, 80, 40); P.ver = (P.ver || 0) + 1; E.addLayer(P, "paint", false);
    E.renderLayersPanel(); await t.sleep(200);
    const click = async (name) => {
      const row = [...document.querySelectorAll(".kxlayer")].find((r) => r.textContent.includes(name)), nm = row && row.querySelector(".nm");
      if (!nm) return false;
      nm.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); nm.click(); await t.sleep(250); return true;
    };
    E.setTool("brush"); await t.sleep(100);
    const ok = await click("Background");
    t.check("Brush on, a layer clicked in Layers: picked and the Move tool is on", ok && E.layer().name === "Background" && E.S.tool === "move", { ok, tool: E.S.tool, active: E.layer() && E.layer().name });
    E.setTool("brush"); E.store.set("ui.pickMove", false); await t.sleep(100);
    await click("Paint");
    t.check("View ▸ 🖐 Pick a layer = Move tool off: picked, the Brush kept", E.layer().name === "Paint" && E.S.tool === "brush", { tool: E.S.tool });
    E.store.set("ui.pickMove", true);
    await t.sleep(900);   // past the 800 ms that tie a pick to a Layers click
    E.setTool("brush"); E.setActive(E.S.layers.findIndex((x) => x.name === "Background")); await t.sleep(100);
    t.check("a layer picked by the editor itself (not a Layers click): the tool kept", E.S.tool === "brush", { tool: E.S.tool });
  } });
  const liveCorners = async (t) => {
    const E = await t.editor(), PC = window.PCLiveCorner;
    if (!E.liveCorner || !PC) t.skip("pclivecorner.js (3.376.0) is not loaded");
    const tool0 = E.S.tool; t.after(() => { try { E.setTool(tool0 || "move"); } catch (e) { /* fine */ } });
    E.openDoc(600, 400, "selftest-corners.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
    const L = E.makeLayer("Box", 600, 400, "shape"); L.shape = Object.assign({}, E.D.SHAPE_DEFAULT, { kind: "rect", x: 150, y: 100, w: 300, h: 200, fill: "#d00000", fillOn: true, strokeOn: false, radius: 0 });
    E.D.rasterize(L); E.addLayer(L, "shape", false); E.renderLayersPanel(); E.setTool("move"); await t.sleep(200);
    const cs = E.liveCorner.corners();
    t.check("a rectangle with the Move tool: four ◎ corner widgets", cs.length === 4, cs.length);
    t.log("each corner set the way a drag does it: top left round 30, top right inverted 30, bottom right chamfer 30");
    const at = (x, y) => E.liveCorner.corners().find((c) => Math.abs(c.C[0] - x) < 0.01 && Math.abs(c.C[1] - y) < 0.01);
    const P0 = window.PCPath.fromShape(L.shape);
    let p = PC.setCorner(P0, 0, PC.corners(P0).find((c) => c.C[0] === 150 && c.C[1] === 100).i, 30, "round").path;
    p = PC.setCorner(p, 0, PC.corners(p).find((c) => Math.abs(c.C[0] - 450) < 0.01 && Math.abs(c.C[1] - 100) < 0.01).i, 30, "inverted").path;
    p = PC.setCorner(p, 0, PC.corners(p).find((c) => Math.abs(c.C[0] - 450) < 0.01 && Math.abs(c.C[1] - 300) < 0.01 && !c.rec).i, 30, "chamfer").path;
    E.setLayer(L, "corners", (x) => { x.shape = Object.assign(window.PCPath.toPathShape(x.shape), { kind: "path", path: p }); });
    await t.sleep(200);
    const kinds = E.liveCorner.corners().filter((c) => c.rec).map((c) => c.kind).sort();
    t.check("round, inverted and chamfer corners on one shape - each keeps its ◎ to change it again", JSON.stringify(kinds) === '["chamfer","inverted","round"]', kinds);
    const px = (x, y) => L.canvas.getContext("2d").getImageData(x, y, 1, 1).data[3];
    t.check("the picture: the round corner cut away at its tip, the inverted one bitten, the chamfer cut, the middle filled", px(152, 102) === 0 && px(447, 103) === 0 && px(447, 297) === 0 && px(300, 200) > 200, [px(152, 102), px(447, 103), px(447, 297), px(300, 200)]);
    await t.shot("round, inverted and chamfer corners", "editor");
    t.check("an unchanged corner (bottom left) still has its ◎", !!at(150, 300) && !at(150, 300).rec);
  };
  ST.register({ version: "3.376.0", id: "ie-live-corners", feature: "◎ Live corners: round, inverted round, chamfer", needs: ["the image editor"], run: liveCorners });
  // 3.379.0: the same, now that its maths come from static/cornergeo.js (shared with the Sketcher)
  ST.register({ version: "3.379.0", id: "ie-live-corners-still", feature: "◎ Live corners: round, inverted round, chamfer", needs: ["the image editor"], async run(t) {
    if (!window.CornerGeo) t.skip("static/cornergeo.js (3.379.0) is not loaded");
    await liveCorners(t);
  } });
  ST.register({ version: "3.378.0", id: "ie-explode-keep", feature: "✂ Explode keeps a frame's contents and the gradient", needs: ["the image editor"], async run(t) {
    const E = await t.editor(), D = E.D, S = E.S;
    if (!E.explode || !E.explode.pieceFor || !window.PCFrames) t.skip("pcexplode.js 3.378.0 is not loaded");
    E.openDoc(600, 400, "selftest-explode.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
    const sq = (x0, y0, x1, y1, op) => ({ closed: true, op, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) });
    const L = E.makeLayer("Framed", 600, 400, "shape");
    L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [sq(150, 80, 450, 320, "add"), sq(120, 180, 480, 220, "subtract")] }, fill: "#ff0000", fillOn: true, strokeOn: false, fillGrad: { type: "linear", angle: 0, c1: "#ff0000", c2: "#0000ff" } });
    D.rasterize(L); E.addLayer(L, "shape", false);
    const pic = (name, col, y) => { const P = E.makeLayer(name, 600, 400); const g = P.canvas.getContext("2d"); g.fillStyle = col; g.fillRect(250, y, 60, 40); P.ver = 1; return P; };
    const G = pic("Green", "#00c000", 100), M = pic("Magenta", "#e000e0", 260);
    S.layers.push(G, M); G.parent = L.id; M.parent = L.id; L.frame = { geo: window.PCFrames.geoOf(L.shape), lock: true };
    S.layers = D.normalize(S.layers); E.renderLayersPanel(); E.setActive(S.layers.indexOf(L)); await t.sleep(150);
    t.log("a square with a bar cut through it, a red -> blue gradient across it, made a frame with a green picture in its top half and a magenta one in its bottom half - then ✂ Explode");
    E.explode.explode(); await t.sleep(300);
    const top = S.layers.find((x) => x.name === "Framed 1"), bot = S.layers.find((x) => x.name === "Framed 2");
    t.check("two pieces, both still frames", !!top && !!bot && !!top.frame && !!bot.frame, S.layers.map((x) => x.name));
    t.check("the green picture is inside the top piece, the magenta inside the bottom one", top && bot && G.parent === top.id && M.parent === bot.id, { g: G.parent, m: M.parent });
    const px = (Lr, x, y) => [...Lr.canvas.getContext("2d").getImageData(x, y, 1, 1).data];
    const a = top && px(top, 300, 90), b = bot && px(bot, 300, 310);
    t.check("the gradient carries on across the pieces: the same colour at the same x in both", a && b && Math.abs(a[0] - b[0]) <= 2 && Math.abs(a[2] - b[2]) <= 2, { a, b });
    await t.shot("exploded frame - contents and gradient kept", "editor");
  } });
  ST.manual("3.380.0", "ideo-style", "needs Ideogram 4.6's files (gated, ~18 GB) and ComfyUI 0.48.0 on your graphics card - pick the Ideogram 4.6 style and ask for a poster with the words in quotes; untick the style's ✨ Magic Prompt for your words as written (scripts/test-ideogram380.js checks both graphs against ComfyUI's own input names)");
  ST.manual("3.380.0", "ideo-edit", "renders on your graphics card - a picture in the reference dock with an Ideogram 4.6 style, one change described: only that changes (scripts/test-ideogram380.js checks the edit graph and the slot removal)");
  ST.manual("3.380.0", "ideo-layers", "needs Ideogram 4.6 + Ming-Image's layer files on your graphics card - Layer ▸ 🧩 Ming Layered Design… ▸ Picture by 🖼 Ideogram 4.6 (scripts/test-ideogram380-ui.js checks the dialog, the Download box and the layers with a stand-in job)");
  ST.manual("3.378.0", "ie-explode-menu", "the right-click ✂ Explode on a plain gradient shape and Ctrl+Z afterwards - try them on a shape of your own");
  ST.manual("3.376.0", "ie-live-corners-drag", "the drags themselves (drag a ◎ in, Alt + drag, Alt + double-click + drag, Shift + drag) - try them on a rectangle, a polygon and a pen path with the Move, Shape and Pen tools");
  ST.manual("3.370.0", "quick-edit-style", "renders through your edit model on your graphics card - compare the quick prompt's ✏ Edit with the prompt docker's yourself");
})();
