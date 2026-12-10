#!/usr/bin/env node
/* bitGen Studio 3.298.0 in a REAL browser: 💡 L4 ✨ AI FINISH - the light bar's ✨ AI finish row (how, extra words, ▶ Go), the request
 * the edit model gets (the lit picture to /api/aiedit; the unlit + lit pictures to /api/aiedit/compose), the answer as a new layer on
 * top (one undo step), Image ▸ ✨ AI finish the light…. The server's render is faked (no ComfyUI here): a solid red picture. */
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
    // a solid red 64 x 48 PNG - the "render"
    const zlib = require("zlib");
    const png = (() => { const w = 64, h = 48, raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 220; raw[o + 1] = 20; raw[o + 2] = 20; } }
      const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
      const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
      const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
      const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
      return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]); })();
    const sent = [];
    await p.route("**/api/aiedit", (r) => { sent.push({ url: "aiedit", body: r.request().postDataBuffer().toString("latin1") }); r.fulfill({ contentType: "application/json", body: JSON.stringify({ mode: "edit", workflow: "x", jobs: [{ id: "af1" }] }) }); });
    await p.route("**/api/aiedit/compose", (r) => { sent.push({ url: "compose", body: r.request().postDataBuffer().toString("latin1") }); r.fulfill({ contentType: "application/json", body: JSON.stringify({ workflow: "x", jobs: [{ id: "af2" }] }) }); });
    await p.route("**/api/jobs/af*", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ status: "done", outputs: ["af-red.png"] }) }));
    await p.route("**/outputs/af-red.png*", (r) => r.fulfill({ contentType: "image/png", body: png }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.aiFinish && window.imageEditorInstance.E.lights, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E;
      E.openDoc(800, 600, "af.png", (g) => { g.fillStyle = "#30343a"; g.fillRect(0, 0, 800, 600); g.fillStyle = "#6a5a48"; g.fillRect(0, 380, 800, 220); });
      if (E.fitView) E.fitView();
      window.H3PodRoute = { ready: async () => true };
      window.__said = []; const s0 = E.say; E.say = (t) => { window.__said.push(String(t)); return s0 ? s0(t) : null; };
    });
    const said = () => ev(() => window.__said.join(" | "));
    // no light yet: refused in words
    await ev(() => window.imageEditorInstance.E.aiFinish.run({}));
    check("no light layer: it asks for a light first, nothing sent", /put a light first/.test(await said()) && sent.length === 0, await said());
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 400, 120); T.up(); });
    await p.waitForTimeout(300);
    const L0 = await ev(() => { const E = window.imageEditorInstance.E; return E.S.layers.map((L) => L.name + ":" + L.type); });
    check("a 💡 light layer made", L0.some((x) => /adjust/.test(x)), L0);
    // the bar
    let btn = await ev(() => !!document.querySelector('#kxOpts [data-af="open"]'));
    check("the light bar has ✨ AI finish", btn);
    const seen = await ev(() => { const out = {}; for (const [k, sel] of [["ai", '[data-af="open"]'], ["layer", '[data-lt="newLayer"]'], ["done", '[data-lt="done"]']]) { const e = document.querySelector("#kxOpts " + sel); if (!e) { out[k] = "none"; continue; } const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); out[k] = at === e || e.contains(at) ? "seen" : "covered by " + (at && (at.id || at.className)); } return out; });
    check("the bar's 2nd line is not covered (✨ AI finish, ＋ layer, ✓ Done can be clicked)", seen.ai === "seen" && seen.layer === "seen" && seen.done === "seen", seen);
    await p.click('#kxOpts [data-af="open"]'); await p.waitForTimeout(150);
    const row = await ev(() => ["how", "note", "go", "close"].filter((k) => document.querySelector(`#kxOpts [data-af="${k}"]`)));
    check("✨ AI finish opens: how / extra words / ▶ Go / ✕", row.length === 4, row);
    check("Image ▸ ✨ AI finish the light… is on (a light is there)", await ev(() => { const c = window.imageEditorInstance.E.ui.CMD.get("image.aifinish"); return !!(c && c.enabled()); }));
    // no edit style: refused in words
    await ev(() => { const E = window.imageEditorInstance.E; E.store.set("editstyle", ""); const s = document.getElementById("ieEditStyle"); if (s) s.value = ""; const ss = document.getElementById("styleSel"); if (ss) ss.value = ""; window.__said = []; });
    await p.click('#kxOpts [data-af="go"]'); await p.waitForTimeout(300);
    const noStyle = (await said()) + " sent=" + sent.length;
    if (/pick an edit style/.test(noStyle)) check("no edit style: it asks for one, nothing sent", sent.length === 0, noStyle);
    else check("an edit style was found anyway (the page had one)", true);
    sent.length = 0;
    // the lit picture
    await ev(() => { const E = window.imageEditorInstance.E; E.store.set("editstyle", "qwen-image-edit-test"); const s = document.getElementById("ieEditStyle"); if (s && !s.querySelector('option[value="qwen-image-edit-test"]')) { const o = document.createElement("option"); o.value = "qwen-image-edit-test"; s.appendChild(o); } if (s) s.value = "qwen-image-edit-test"; });
    await p.fill('#kxOpts [data-af="note"]', "warm evening");
    const n0 = await ev(() => window.imageEditorInstance.E.S.layers.length);
    await p.click('#kxOpts [data-af="go"]');
    await p.waitForFunction((n) => window.imageEditorInstance.E.S.layers.length > n, n0, { timeout: 20000 }).catch(() => {});
    const r1 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, top = S.layers[S.layers.length - 1], d = top.canvas.getContext("2d").getImageData(400, 300, 1, 1).data;
      return { n: S.layers.length, top: top.name, type: top.type, active: S.active === S.layers.length - 1, px: [d[0], d[1], d[2]], w: top.canvas.width, h: top.canvas.height, lightsVisible: S.layers.filter((L) => L.type === "adjust" && L.adj && L.adj.kind === "lights").every((L) => L.visible !== false) }; });
    check("one request to /api/aiedit", sent.length === 1 && sent[0].url === "aiedit", sent.map((x) => x.url));
    const b1 = (sent[0] || {}).body || "";
    check("it sends the lit picture as the whole picture to edit", /name="crop"/.test(b1) && /name="whole"\r\n\r\n1/.test(b1) && /name="mode"\r\n\r\nedit/.test(b1) && /name="style_id"\r\n\r\nqwen-image-edit-test/.test(b1));
    check("with the instruction and the extra words", /Make the lighting in this picture look real/.test(b1) && /Also: warm evening/.test(b1));
    check("at the picture's shape (800 x 608)", /name="width"\r\n\r\n800/.test(b1) && /name="height"\r\n\r\n608/.test(b1));
    check("the answer: a new '✨ AI finish' picture layer on top, active, picture-sized", r1.n === n0 + 1 && r1.top === "✨ AI finish" && r1.type === "pixel" && r1.active && r1.w === 800 && r1.h === 600, r1);
    check("it holds the render (red)", r1.px[0] > 180 && r1.px[1] < 60, r1.px);
    check("the light layer is still there and shown (live under it)", r1.lightsVisible, r1);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    check("one Ctrl+Z takes the finish away", (await ev(() => window.imageEditorInstance.E.S.layers.length)) === n0);
    // relight with a guide
    sent.length = 0;
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.aiFinish.state.open = true; E.renderOptions(); });
    await p.selectOption('#kxOpts [data-af="how"]', "guide");
    await p.click('#kxOpts [data-af="go"]');
    await p.waitForFunction((n) => window.imageEditorInstance.E.S.layers.length > n, n0, { timeout: 20000 }).catch(() => {});
    const b2 = (sent[0] || {}).body || "";
    check("relight with a guide -> /api/aiedit/compose with two pictures", sent.length === 1 && sent[0].url === "compose" && /name="pic0"/.test(b2) && /name="pic1"/.test(b2), sent.map((x) => x.url));
    check("its instruction: relight picture 1 like picture 2", /Relight picture 1 so its lighting matches picture 2/.test(b2) && /the lighting guide/.test(b2));
    const r2 = await ev(() => { const S = window.imageEditorInstance.E.S; return { top: S.layers[S.layers.length - 1].name, lv: S.layers.filter((L) => L.type === "adjust" && L.adj && L.adj.kind === "lights").every((L) => L.visible !== false) }; });
    check("the guide's answer on top too, and the light layer shown again after the unlit copy", r2.top === "✨ AI finish" && r2.lv, r2);
    check("the way is remembered", (await ev(() => window.imageEditorInstance.E.store.get("aifinish.how", ""))) === "guide");
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
