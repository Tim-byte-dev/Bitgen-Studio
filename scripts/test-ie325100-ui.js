#!/usr/bin/env node
/* bitGen Studio 3.251.0 in a REAL browser: 💡 the lights tool (pclights.js) - the F9 group, the sun by its marker, a downlight placed and
 * aimed, the top bar, right-click Glow / Fixture / Invisible, Apply = a "💡 Lighting" layer that keeps its lights, Image ▸ ✨ Relight opens it.
 * 3.255.0: Rim Strength / Width / Feather, a distance + ✨ shape per layer in front, the PSD bake.
 * 3.254.0: lights LIVE on a light layer (all layers / layers below, a house in front lit + hiding a light behind it, the Move tool).
 * 3.253.0: + the 🌐 HDRI (a built-in, a .hdr file, Gloss on the selection, kept on Apply). Screenshots /tmp/ie3251.png, /tmp/ie3253.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await ev(() => { try { localStorage.setItem("h3.ie.lights.opts", JSON.stringify({ diffuse: 0, reflect: 0 })); } catch (e) { /* fine */ } });   // 3.272.0: these legs measure rims / hiding - without the room's diffusion fill
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(640, 400, "ie3251.png", (g) => { g.fillStyle = "#8a8a8a"; g.fillRect(0, 0, 640, 400); g.fillStyle = "#b0b0b0"; g.beginPath(); g.arc(320, 230, 110, 0, Math.PI * 2); g.fill(); }); if (E.fitView) E.fitView(); });
    await p.waitForTimeout(400);
    const n0 = await ev(() => window.imageEditorInstance.E.S.layers.length);
    const scr = (q) => ev((q) => { const s = window.imageEditorInstance.state, r = document.getElementById("ieStage").getBoundingClientRect(); return [r.left + s.panX + q[0] * s.zoom, r.top + s.panY + q[1] * s.zoom]; }, q);
    const col = await ev(() => { const btn = document.querySelector('#kxTools .ietool[data-group="f9"]'); return btn ? { tools: btn.dataset.tools.split(","), title: btn.title } : null; });
    check("the tool column: 💡 F9 with Sun, Streetlight, Lamp post, Stadium, Hanging, Downlight, Wall, Tube, Bulb", !!col && col.tools.length === 10 && col.tools[0] === "light_sun" && col.tools[9] === "light_sign" && /F9/.test(col.title), col);
    // the sun: a click puts its marker - left of the middle = from the left, near the top = high
    await ev(() => window.imageEditorInstance.E.setTool("light_sun")); await p.waitForTimeout(300);
    const [sx, sy] = await scr([140, 40]); await p.mouse.click(sx, sy); await p.waitForTimeout(600);
    const s1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return s && s.sun ? { h: s.sun.height, z: s.sun.horizon, bar: !!document.querySelector('#kxOpts [data-lt="time"]') } : null; });
    check("☀ Sun: a click top-left = the sun high and from the left; the top bar has Height / Horizon / Time / by time", !!s1 && s1.h > 50 && s1.z < -20 && s1.bar, s1);
    await ev(() => { const i = document.querySelector('#kxOpts [data-lt="byTime"]'); i.checked = true; i.dispatchEvent(new Event("change")); const t = document.querySelector('#kxOpts [data-lt="time"]'); t.value = "7"; t.dispatchEvent(new Event("change")); });
    const s2 = await ev(() => { const L = window.PCLights, s = window.imageEditorInstance.E.lights.state().sun, q = L.sunState(s); return { el: q.el, k: q.kelvin, byTime: s.byTime }; });
    check("…by time, 7 am: low and warm", s2.byTime && s2.el < 25 && s2.k < 3500, s2);
    // a downlight: click, then drag its round aim handle to the right
    await ev(() => window.imageEditorInstance.E.setTool("light_down")); await p.waitForTimeout(300);
    const [dx, dy] = await scr([450, 120]); await p.mouse.click(dx, dy); await p.waitForTimeout(400);
    const aim = await ev(() => { const E = window.imageEditorInstance.E, s = E.lights.state(), L = s.lights[s.sel]; return { xy: E.lights.aimXY(L), type: L.type, kind: L.kind, k: L.kelvin }; });
    const [ax, ay] = await scr(aim.xy); await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move(ax + 60, ay - 50, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
    const d1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(), L = s.lights[s.sel]; return { aim: L.aim, n: s.lights.length, cone: !!document.querySelector('#kxOpts [data-lt="cone"]'), lm: (document.querySelector('#kxOpts [data-lt="lumens"]') || {}).value }; });
    check("Downlight: placed (a spot, 3000 K), its aim handle (3.271.0: its target) dragged up-right = aimed that way; the top bar: K, lm, Cone", aim.type === "spot" && aim.kind === "down" && aim.k === 3000 && d1.aim[0] > 0.3 && d1.aim[1] < 0.8 && d1.n === 1 && d1.cone && d1.lm === "700", { aim, d1 });
    // right-click it: how it shows
    await p.mouse.click(dx, dy, { button: "right" }); await p.waitForTimeout(200);
    const menu = await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].map((x) => x.textContent));
    await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].find((x) => /Invisible/.test(x.textContent)).click()); await p.waitForTimeout(200);
    const shown = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return s.lights[0].show; });
    check("right-click the light: Glow / Draw the fixture / Invisible / Delete - Invisible picked", menu.length === 4 && /Glow/.test(menu[0]) && /fixture/.test(menu[1]) && shown === "invisible", { menu, shown });
    // 3.252.0: move it in 3D with its gizmo (Z = height toward you, X = across only), then Draw the fixture
    const g0 = await ev(() => { const E = window.imageEditorInstance.E, s = E.lights.state(), L = s.lights[s.sel], z = 40 / E.S.zoom, G = window.PCLights.gizmo(L.x * E.S.w, L.y * E.S.h, z); return { G, x: L.x, y: L.y, h: L.height }; });
    const [zx, zy] = await scr(g0.G.z); await p.mouse.move(zx, zy); await p.mouse.down(); await p.mouse.move(zx - 30, zy + 30, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
    const g1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(), L = s.lights[s.sel]; return { x: L.x, y: L.y, h: L.height }; });
    const g0b = await ev(() => { const E = window.imageEditorInstance.E, s = E.lights.state(), L = s.lights[s.sel]; return window.PCLights.gizmo(L.x * E.S.w, L.y * E.S.h, 40 / E.S.zoom); });
    const [gx, gy] = await scr(g0b.x); await p.mouse.move(gx, gy); await p.mouse.down(); await p.mouse.move(gx + 50, gy + 40, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
    const g2 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(), L = s.lights[s.sel]; return { x: L.x, y: L.y, h: L.height, zbar: (document.querySelector('#kxOpts [data-lt="height"]') || {}).value }; });
    check("the 3D gizmo: its blue Z arrow dragged toward you = higher (nearer), X / Y kept; its red X arrow = across only", g1.h > g0.h + 5 && Math.abs(g1.x - g0.x) < 1e-9 && Math.abs(g1.y - g0.y) < 1e-9 && g2.x > g1.x + 0.03 && Math.abs(g2.y - g1.y) < 1e-9 && g2.h === g1.h, { g0, g1, g2 });
    await p.mouse.click(...(await scr([g2.x * 640, g2.y * 400])), { button: "right" }); await p.waitForTimeout(200);
    await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].find((x) => /fixture/.test(x.textContent)).click()); await p.waitForTimeout(700);
    const fx = await ev(() => { const E = window.imageEditorInstance.E, s = E.lights.state(), pv = E.flatten(), g = pv.getContext("2d"), L = s.lights[s.sel]; const d = g.getImageData(Math.round(L.x * pv.width) - 20, Math.round(L.y * pv.height) - 20, 40, 40).data; let dark = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 120 && Math.abs(d[i] - d[i + 1]) < 20 && d[i + 2] >= d[i]) dark++; return { show: L.show, dark }; });
    check("right-click ▸ Draw the fixture: the downlight's housing is drawn (dark pixels round it in the picture - the live light layer)", fx.show === "fixture" && fx.dark > 15, fx);
    await p.screenshot({ path: "/tmp/ie3251.png" });
    // 3.254.0: the first light made a LIVE 💡 light layer; Enter = Done; picking it with a light tool brings them back
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Enter"); await p.waitForTimeout(800);
    const a1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); const P = L.adj && L.adj.params; return { n: E.S.layers.length, name: L.name, type: L.type, kind: L.adj && L.adj.kind, lights: P && P.lights.length, sun: !!(P && P.sun), st: E.lights.state() && E.lights.state().sel }; });
    check("the lights live on ONE \"💡 Lighting\" light layer (made by the first light, kept up to date), Enter = Done", a1.n === n0 + 1 && a1.name === "💡 Lighting" && a1.type === "adjust" && a1.kind === "lights" && a1.lights === 1 && a1.sun && a1.st === -1, a1);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.setTool("light_bulb"); }); await p.waitForTimeout(500);
    const back = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return s ? { n: s.lights.length, own: !!s.L, sun: !!s.sun } : null; });
    check("…the 💡 Lighting layer picked + a light tool: its lights and sun come back to change", !!back && back.n === 1 && back.own && back.sun, back);
    await ev(() => window.imageEditorInstance.E.lights.discard());
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.ui.run("image.relight"); }); await p.waitForTimeout(300);
    check("Image ▸ ✨ Relight opens the 💡 tool (the Bulb)", (await ev(() => window.imageEditorInstance.E.S.tool)) === "light_bulb");
    // 3.253.0 (L3): an HDRI - a built-in, then a .hdr file; Gloss on ▸ the selection; Apply keeps it
    await ev(() => { const E = window.imageEditorInstance.E; E.lights.discard(); E.setTool("move"); E.S.active = 0; const m = new Uint8Array(640 * 400); for (let y = 0; y < 400; y++) for (let x = 0; x < 320; x++) m[y * 640 + x] = 255; E.setSel(m); E.setTool("light_bulb"); }); await p.waitForTimeout(500);
    const envOpts = await ev(() => [...document.querySelectorAll('#kxOpts [data-lt="env"] option')].map((o) => o.value));
    await ev(() => { const s = document.querySelector('#kxOpts [data-lt="env"]'); s.value = "studio"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(600);
    const e1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return { env: s.env && s.env.name, turn: !!document.querySelector('#kxOpts [data-lt="envRot"]'), gloss: !!document.querySelector('#kxOpts [data-lt="glossFrom"]') }; });
    check("🌐 on the top bar: no HDRI / Studio / Sunset / Overcast / Night / a file; Studio picked = Turn°, Exp, Amount, Gloss, Gloss on", envOpts.join() === ",studio,sunset,overcast,night,file" && /Studio/.test(e1.env) && e1.turn && e1.gloss, { envOpts, e1 });
    const head = Buffer.from("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 4 +X 8\n", "latin1"), px = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) px.push(...(x < 4 ? [200, 120, 60, 131] : [20, 20, 40, 128]));
    await ev(() => { const C = HTMLInputElement.prototype.click; window.__picked = null; HTMLInputElement.prototype.click = function () { if (this.type === "file") { window.__picked = this.accept; HTMLInputElement.prototype.click = C; return; } return C.call(this); }; });
    await p.selectOption('#kxOpts [data-lt="env"]', "file"); await p.waitForTimeout(300);   /* a real pick: it opens the file picker (caught here) */
    const picked = await ev(() => window.__picked);
    await ev((bytes) => window.imageEditorInstance.E.lights.loadEnvFile(new File([new Uint8Array(bytes)], "warmleft.hdr")), [...Buffer.concat([head, Buffer.from(px)])]); await p.waitForTimeout(900);
    await ev(() => { const s = document.querySelector('#kxOpts [data-lt="glossFrom"]'); s.value = "sel"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(600);
    const e2 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return { name: s.env && s.env.name, from: s.env && s.env.from, mask: s.env && s.env.mask && [s.env.mask.w, s.env.mask.h, s.env.mask.data[0], s.env.mask.data[s.env.mask.w - 1]], cur: (document.querySelector('#kxOpts [data-lt="env"]') || {}).value, prev: !!s.L }; });
    check("…📂 a file… opens the picker (.hdr + pictures); a .hdr file loaded, Gloss on ▸ the selection = the left half kept as the mask", picked === ".hdr,image/*" && e2.name === "📂 warmleft.hdr" && e2.cur === "cur" && e2.from === "sel" && e2.mask[2] === 255 && e2.mask[3] === 0 && e2.prev, e2);
    await p.screenshot({ path: "/tmp/ie3253.png" });
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Enter"); await p.waitForTimeout(900);
    const e3 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.filter((x) => x.adj && x.adj.kind === "lights").pop(), V = L && L.adj.params.env; return { name: L && L.name, env: V && V.name, from: V && V.from }; });
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.setTool("light_bulb"); }); await p.waitForTimeout(500);
    const e4 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return s && s.env ? { name: s.env.name, from: s.env.from, irr: !!s.env.irr, mask: !!s.env.mask } : null; });
    check("the HDRI goes on the light layer (with its lights); picked again, picked again, the HDRI, its gloss mask and light come back", e3.name === "💡 Lighting" && e3.env === "📂 warmleft.hdr" && e3.from === "sel" && !!e4 && e4.name === e3.env && e4.from === "sel" && e4.irr && e4.mask, { e3, e4 });
    await ev(() => { const E = window.imageEditorInstance.E; E.lights.discard(); E.setTool("move"); });
    // 3.254.0 (Tim: "relight all layers or just layers below the light, keep lights on a light layer so they can be edited and moved. if a
    // layer in front say a house obstructs the view of the sun still light the house to match")
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(800, 500, "front.png", (g) => { g.fillStyle = "#707070"; g.fillRect(0, 0, 800, 500); });
      const H = E.makeLayer("house", 800, 500), hg = H.canvas.getContext("2d"); hg.fillStyle = "#808080"; hg.fillRect(300, 150, 200, 250); E.addLayer(H, "house"); E.setActive(0); E.setTool("light_bulb"); });
    await p.waitForTimeout(500);
    const [bx, by] = await ev(() => { const s = window.imageEditorInstance.state, r = document.getElementById("ieStage").getBoundingClientRect(); return [r.left + s.panX + 400 * s.zoom, r.top + s.panY + 270 * s.zoom]; });
    await p.mouse.click(bx, by); await p.waitForTimeout(600);
    const lum = `(c, x, y) => { const d = c.getContext("2d").getImageData(x - 2, y - 2, 5, 5).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 75); }`;
    const f1 = await ev((lum) => { const E = window.imageEditorInstance.E, lu = eval(lum), order = E.S.layers.map((x) => x.name), set = (h) => { const s = E.lights.state(); s.lights[0].height = h; s.lights[0].lumens = 3000; s.lights[0].reach = 120; const el = document.querySelector('#kxOpts [data-lt="height"]'); el.value = h; el.dispatchEvent(new Event("change")); };
      set(60); let f = E.flatten(); const front = { glow: lu(f, 400, 270), wall: lu(f, 330, 380) };
      set(25); f = E.flatten(); const behind = { glow: lu(f, 400, 270), wall: lu(f, 330, 380), rim: lu(f, 302, 270), around: lu(f, 250, 270) };
      return { order, front, behind }; }, lum);
    check("a bulb on the scene under a house layer: the light layer goes between them; in FRONT (Z 60) it lights the house and its glow shows",
      f1.order.join() === "Background,💡 Lighting,house" && f1.front.glow > 200 && f1.front.wall > 150, f1);
    check("…BEHIND the house (Z 25): the house hides it (no glow on it, its face not lit), a rim on the house's edge, the wall round the house lit",
      f1.behind.glow < 120 && f1.behind.wall < 120 && f1.behind.rim > 180 && f1.behind.around > 150, f1.behind);
    await ev(() => { const s = document.querySelector('#kxOpts [data-lt="scope"]'); s.value = "below"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(400);
    const f2 = await ev((lum) => { const E = window.imageEditorInstance.E, lu = eval(lum), f = E.flatten(), L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); return { house: lu(f, 330, 380), scope: L.adj.params.scope }; }, lum);
    check("Light ▸ layers below: the house above is left as it is", f2.scope === "below" && Math.abs(f2.house - 128) <= 2, f2);
    await ev(() => { const s = document.querySelector('#kxOpts [data-lt="scope"]'); s.value = "all"; s.dispatchEvent(new Event("change")); });
    // the sun behind the house (from behind the subject): the house's face is not sunlit, its edge is - it matches the scene
    const f3 = await ev((lum) => { const E = window.imageEditorInstance.E, lu = eval(lum); E.lights.state().lights.splice(0, 1); E.setTool("light_sun"); const T = E.tools.light_sun; T.down({}, 400, 40); T.up();
      const s = E.lights.state(); s.sun.horizon = 180; s.sun.height = 25; const el = document.querySelector('#kxOpts [data-lt="height"]'); el.value = 25; el.dispatchEvent(new Event("change"));
      const f = E.flatten(); return { face: lu(f, 400, 300), edge: lu(f, 302, 300), ground: lu(f, 150, 450) }; }, lum);
    check("the sun behind a house in front: its edge lit (a rim), its face darker than its edge - backlit to match", f3.edge > f3.face + 30, f3);
    // the Move tool moves the light layer's lights; one undo step puts them back
    await ev(() => { const E = window.imageEditorInstance.E; E.lights.done(); const s = E.S, L = s.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(s.layers.indexOf(L)); E.setTool("light_bulb"); const T = E.tools.light_bulb; T.down({}, 200, 250); T.up(); E.lights.done(); E.setTool("move"); E.S.autoSelect = false; });
    const m0 = await ev(() => { const E = window.imageEditorInstance.E; return E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params.lights[0].x; });
    const [mx, my] = await ev(() => { const s = window.imageEditorInstance.state, r = document.getElementById("ieStage").getBoundingClientRect(); return [r.left + s.panX + 600 * s.zoom, r.top + s.panY + 100 * s.zoom]; });
    await p.mouse.move(mx, my); await p.mouse.down(); await p.mouse.move(mx + 80, my, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400);
    const m1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); return { x: L.adj.params.lights[0].x, kind: L.adj.kind, active: E.layer().name }; });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(300);
    const m2 = await ev(() => { const E = window.imageEditorInstance.E, l = E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params.lights; return l[0] ? l[0].x : null; });
    check("the Move tool on the light layer moves its lights (a drag right = further right); Ctrl+Z puts them back", m1.kind === "lights" && m1.x > m0 + 0.05 && Math.abs(m2 - m0) < 1e-6, { m0, m1, m2 });
    const pr = await ev(() => { const box = document.getElementById("ppLights"); return box ? { scope: !!box.querySelector('[data-ltp="scope"]'), edit: !!box.querySelector('[data-ltp="edit"]'), text: box.textContent.slice(0, 60) } : null; });
    check("⚙ Properties for the light layer: how many lights, Light all / below, ✏ Edit the lights", !!pr && pr.scope && pr.edit && /light/.test(pr.text), pr);
    await p.screenshot({ path: "/tmp/ie3254.png" });
    // 3.255.0 (Tim: "can we have sliders in the lights properties for the rim strength or width and feather, fix the limits if possible")
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_bulb"); const s = E.lights.state(); s.lights.splice(0); E.tools.light_bulb.down({}, 400, 270); E.tools.light_bulb.up(); const q = E.lights.state().lights[0]; q.height = 25; q.lumens = 3000; q.reach = 120; const el = document.querySelector('#kxOpts [data-lt="height"]'); el.value = 25; el.dispatchEvent(new Event("change")); E.lights.done(); E.setTool("move"); E.ui.showTab && E.ui.showTab("pcProps"); E.refresh(); });
    await p.waitForTimeout(500);
    const sl0 = await ev(() => { const b = document.getElementById("ppLights"); return b ? { rim: !!b.querySelector('[data-ltp-o="rim"]'), w: !!b.querySelector('[data-ltp-o="rimWidth"]'), f: !!b.querySelector('[data-ltp-o="rimFeather"]'), fronts: [...b.querySelectorAll("[data-ltp-z]")].length, ai: [...b.querySelectorAll("[data-ltp-ai]")].length } : null; });
    const rimRead = (lum) => ev((lum) => { const E = window.imageEditorInstance.E, lu = eval(lum), f = E.flatten(); return lu(f, 302, 270); }, lum);
    const setRange = (sel, v) => ev(([sel, v]) => { const el = document.querySelector(sel); el.value = v; el.dispatchEvent(new Event("input")); el.dispatchEvent(new Event("change")); }, [sel, v]);
    const rimA = await rimRead(lum); await setRange('#ppLights [data-ltp-o="rim"]', 0); await p.waitForTimeout(300); const rimB = await rimRead(lum);
    await setRange('#ppLights [data-ltp-o="rim"]', 250); await p.waitForTimeout(300); const rimC = await rimRead(lum);
    await setRange('#ppLights [data-ltp-o="rimWidth"]', 90); await setRange('#ppLights [data-ltp-o="rimFeather"]', 60); await p.waitForTimeout(300);
    const opts = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); return L.adj.params.opts; });
    check("⚙ Properties ▸ Rim: Strength / Width / Feather sliders (+ a Distance and ✨ per layer in front); Strength 0 = no rim, 250 = brighter; kept on the layer",
      !!sl0 && sl0.rim && sl0.w && sl0.f && sl0.fronts === 1 && sl0.ai === 1 && rimB < rimA - 20 && rimC >= rimA && opts.rim === 250 && opts.rimWidth === 90 && opts.rimFeather === 60, { sl0, rimA, rimB, rimC, opts });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(200);
    const undone = await ev(() => window.imageEditorInstance.E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params.opts.rimFeather);
    check("…each slider let go = one undo step (Ctrl+Z: the Feather back)", undone == null || undone === 0, undone);
    // the house's distance: pushed back to 10, the bulb (Z 25) is now IN FRONT of it - its face lit, its glow seen
    const zA = await ev((lum) => { const E = window.imageEditorInstance.E, lu = eval(lum), f = E.flatten(); return { face: lu(f, 400, 300), glow: lu(f, 400, 270) }; }, lum);
    await setRange("#ppLights [data-ltp-z]", 10); await p.waitForTimeout(300);
    const zB = await ev((lum) => { const E = window.imageEditorInstance.E, lu = eval(lum), f = E.flatten(), L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), H = E.S.layers.find((x) => x.name === "house"); return { face: lu(f, 400, 300), glow: lu(f, 400, 270), z: (L.adj.params.front || {})[H.id] }; }, lum);
    check("In front ▸ the house's distance 50 -> 10: the bulb at Z 25 is now in front of it - its face lit and the glow seen", zB.z === 10 && zB.face > zA.face + 40 && zB.glow > zA.glow + 40, { zA, zB });
    // ✨ its own shape (the AI faked here - no model in the test)
    await ev(() => { const E = window.imageEditorInstance.E; E.__depth = E.depth; E.depth = Object.assign({}, E.depth || {}, { ai: async (c) => { const w = 64, h = 40, D = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) D[y * w + x] = 1 - Math.abs(x / (w - 1) - 0.5) * 2; return { D, w, h }; } }); });
    await ev(() => document.querySelector("#ppLights [data-ltp-ai]").click()); await p.waitForTimeout(800);
    const ai1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), H = E.S.layers.find((x) => x.name === "house"), b = document.querySelector("#ppLights [data-ltp-ai]"); E.depth = E.__depth; return { kept: !!(L.adj.params.frontAi || {})[H.id], btn: b && b.textContent }; });
    check("In front ▸ ✨ the house's own AI shape is found (rendered alone) and kept on the light layer; the button shows ✨✓", ai1.kept && ai1.btn === "✨✓", ai1);
    await ev(() => { const c = document.getElementById("communitydock") || document.querySelector("[id*=ommunity]"); if (c && c.style) c.style.display = "none"; }); await p.screenshot({ path: "/tmp/ie3255.png" });
    // a PSD: the light layer baked into pixels, on top (All layers)
    const psd = await ev(async () => { const E = window.imageEditorInstance.E, r = await E.psdToBuffer(), A = await E.agPsd(), P = A.readPsd(new Uint8Array(r.buf), { skipCompositeImageData: true, skipThumbnail: true }); return { names: P.children.map((c) => c.name), lights: r.notes.lights }; });
    check("a PSD has no light layer: it goes as \"💡 Lighting (baked)\" pixels - on top for All layers; the save says so", psd.lights === 1 && psd.names[psd.names.length - 1] === "💡 Lighting (baked)" && psd.names.includes("house"), psd);

    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
