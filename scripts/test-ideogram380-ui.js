#!/usr/bin/env node
/* bitGen Studio 3.380.0 against the RUNNING app (+ a real browser): 🖼 IDEOGRAM 4.6 - the 🧩 Ming dialog's "Picture by" (Ideogram draws,
 * Ming splits; its ✨ Magic Prompt; Ideogram's files missing -> the Download box, then on), the style editor's ✨ Magic Prompt switch,
 * GET /api/ideogram and the add-on. /api/ming and its job are answered here (page.route); the graphs + worker: test-ideogram380.js.
 * Tim: "https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy can we add this , i think we should also be able to make layered
 * pictures with this?" */
"use strict";
const path = require("path");
const zlib = require("zlib");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
function png(w, h, rgba) {
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 4).fill(Buffer.from(rgba))]), raw = Buffer.concat(Array.from({ length: h }, () => row));
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  await p.addInitScript(() => { window.__H3_PENDING_AUTO = true; });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const run = (id) => ev((i) => window.imageEditorInstance.E.ui.run(i), id);
  const dlg = () => p.locator(".kxdlg.pcd");
  const posts = []; let polls = 0;
  const PICS = { "Sale_ming.png": png(64, 48, [250, 140, 60, 255]), "Sale_ming_L01_Sale.png": png(64, 48, [255, 255, 255, 150]), "Sale_ming_L02_Background.png": png(64, 48, [250, 120, 160, 255]) };
  await p.route("**/api/ming", async (rt) => {
    if (rt.request().method() !== "POST") return rt.continue();
    const body = JSON.parse(rt.request().postData() || "{}"); posts.push(body); polls = 0;
    if (posts.length === 1) return rt.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "🖼 Ideogram 4.6's files are not downloaded", needs: "ideogram46" }) });
    rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ job: { id: "ideo380", status: "queued" }, rows: body.rows }) });
  });
  const outs = ["Sale_ming.png", "Sale_ming_L01_Sale.png", "Sale_ming_L02_Background.png"];
  await p.route("**/api/jobs/ideo380*", (rt) => { polls++; rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(polls < 2 ? { id: "ideo380", status: "running" } : { id: "ideo380", status: "done", outputs: outs, output: outs[2] }) }); });
  await p.route("**/outputs/*", (rt) => { const n = decodeURIComponent(rt.request().url().split("/outputs/")[1].split("?")[0]); if (!PICS[n]) return rt.continue(); rt.fulfill({ status: 200, contentType: "image/png", body: PICS[n] }); });
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.ming, null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { document.querySelectorAll(".h3fp.dfm-float, .secfloat.dfm-float, #promptdock").forEach((d) => { d.style.display = "none"; }); const d = document.getElementById("imageeditdock"); d.style.cssText += ";position:fixed;left:10px;top:40px;width:1660px;height:960px;z-index:50"; });
    await ev(() => { const E = window.imageEditorInstance.E; ["ming.rows", "ming.mode", "ming.engine", "ming.maker", "ming.magic"].forEach((k) => E.store.set(k, null)); });

    const st = await ev(async () => (await fetch("/api/ideogram")).json());
    check("GET /api/ideogram: not downloaded here; its five ticks (int8, bf16, encoder, Magic Prompt LoRA, VAE); the licence", st.installed === false && st.items.map((i) => i.id).join() === "int8,bf16,te,magic,vae" && /US\$1M/.test(st.licence), st);
    const addons = await ev(async () => { const j = await (await fetch("/api/addons")).json(); const L = Array.isArray(j) ? j : j.addons || j.list || []; const a = L.find((x) => x.id === "ideogram46"); return a ? { label: a.label, items: (a.items || (a.status || {}).items || []).length } : null; });
    check("Settings ▸ Add-ons lists 🖼 Ideogram 4.6", addons && /Ideogram 4\.6/.test(addons.label), addons);

    // ---- the Ming dialog: Picture by Ideogram 4.6
    await run("layer.ming"); await dlg().waitFor({ timeout: 5000 });
    const d0 = await ev(() => { const d = document.querySelector(".kxdlg.pcd"), s = d.querySelector("#pmMaker"); return { opts: [...s.options].map((o) => o.value + "=" + o.textContent), val: s.value, magic: getComputedStyle(d.querySelector(".pmIdeo")).display }; });
    check("✨ Make: \"Picture by\" offers 🧩 Ming-Image Design (the default) and 🖼 Ideogram 4.6; the ✨ Magic Prompt tick hidden for Ming",
      d0.opts.length === 2 && /^ming=/.test(d0.opts[0]) && /^ideogram46=🖼 Ideogram 4\.6/.test(d0.opts[1]) && d0.val === "ming" && d0.magic === "none", d0);
    await p.selectOption("#pmMaker", "ideogram46");
    check("…Ideogram picked: the ✨ Magic Prompt tick shows (on)", await ev(() => getComputedStyle(document.querySelector(".kxdlg.pcd .pmIdeo")).display !== "none" && document.querySelector("#pmMagic").checked));
    for (let i = 0; i < 3; i++) await p.locator(".kxdlg.pcd .pmrow").first().locator(".pmX").click();
    await p.click("#pmAdd"); await p.click("#pmAdd");
    await p.locator(".kxdlg.pcd .pmrow").nth(0).locator(".pmName").fill("Sale");
    await p.locator(".kxdlg.pcd .pmrow").nth(0).locator(".pmDesc").fill('The words "SUMMER SALE" in bold #FFFFFF');
    await p.locator(".kxdlg.pcd .pmrow").nth(1).locator(".pmName").fill("Background");
    await p.locator('.kxdlg.pcd input[name="pmEng"][value="openrouter"]').check();
    await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(300);
    const m1 = await ev(() => ({ open: !!document.querySelector(".kxdlg.pcd"), msg: (document.querySelector("#pmMsg") || {}).textContent }));
    check("Ideogram with ☁ OpenRouter: caught in the box (it draws in ComfyUI on this computer), nothing sent", m1.open && /ComfyUI on this computer/.test(m1.msg) && posts.length === 0, m1);
    await p.locator('.kxdlg.pcd input[name="pmEng"][value="comfy"]').check();
    await p.uncheck("#pmMagic");
    await ev(() => { window.__ni = []; window.H3NeedInstall = Object.assign({}, window.H3NeedInstall || {}, { ensure: async (which, why) => { window.__ni.push([which, why]); return true; } }); });
    await p.click(".kxdlg.pcd .ok");
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((L) => L.type === "group" && /^🧩/.test(L.name)), null, { timeout: 20000 });
    const ni = await ev(() => window.__ni);
    check("Ideogram's files missing (409 needs ideogram46): the Download / Cancel box for ideogram46 opens, then the design is sent again by itself",
      ni.length === 1 && ni[0][0] === "ideogram46" && /Ideogram 4\.6 draws the design/.test(ni[0][1]) && posts.length === 2, { ni, n: posts.length });
    const pb = posts[1];
    check("what it sends: maker ideogram46, ✨ Magic Prompt off (unticked), ComfyUI, make + split, the rows front first", pb.maker === "ideogram46" && pb.magic_prompt === false && pb.engine === "comfy" && pb.split === true && !pb.image
      && pb.rows.map((r) => r.name).join() === "Sale,Background" && pb.rows[0].desc.includes('"SUMMER SALE"'), pb);
    const L = await ev(() => { const S = window.imageEditorInstance.E.S, G = S.layers.find((x) => x.type === "group"); return { group: G.name, kids: S.layers.filter((x) => x.parent === G.id).map((x) => x.name), flat: S.layers.filter((x) => /\(flat\)$/.test(x.name)).length }; });
    check("…the layers come in as before: a 🧩 group named after the front layer, Background then Sale, the flat picture kept", L.group === "🧩 Sale" && L.kids.join() === "Background,Sale" && L.flat === 1, L);
    await run("layer.ming"); await dlg().waitFor({ timeout: 5000 });
    const kept = await ev(() => ({ maker: document.querySelector("#pmMaker").value, magic: document.querySelector("#pmMagic").checked }));
    check("the dialog remembers Ideogram and the Magic Prompt choice", kept.maker === "ideogram46" && kept.magic === false, kept);
    await p.locator('.kxdlg.pcd input[name="pmMode"][value="split"]').check();
    check("✂ Split modes hide Picture by (nothing is drawn)", await ev(() => getComputedStyle(document.querySelector("#pmMaker").closest("label")).display === "none" && getComputedStyle(document.querySelector(".pmIdeo")).display === "none"));
    await ev(() => { const d = document.querySelector(".kxdlg.pcd"); const c = d.querySelector(".cancel") || [...d.querySelectorAll("button")].find((x) => /Cancel/.test(x.textContent)); if (c) c.click(); });

    // ---- the style editor's ✨ Magic Prompt switch
    const se = await ev(() => {
      const archs = (imgCat.archs || []).map((a) => a.id);
      paintStyleForm({ name: "Ideo", arch: "ideogram46", engine: "comfy", magic_prompt: false, workflow: "comfy_workflows/img_ideogram46_t2i.json" });
      const a = { shown: document.getElementById("s_stmagicwrap").style.display !== "none", on: document.getElementById("s_stmagic").checked, read: readStyleForm().magic_prompt, neg: document.getElementById("s_stnegwrap").style.display };
      paintStyleForm({ name: "Ideo", arch: "ideogram46", engine: "comfy" });
      const b2 = { on: document.getElementById("s_stmagic").checked };
      paintStyleForm({ name: "X", arch: "sdxl", engine: "comfy" });
      return { archs: archs.includes("ideogram46"), a, b: b2, hidden: document.getElementById("s_stmagicwrap").style.display === "none" };
    });
    check("style editor: Ideogram 4.6 is an architecture; ✨ Magic Prompt shown for it (off as stored, read back as false), no negative prompt; on by default; hidden on SDXL",
      se.archs && se.a.shown && se.a.on === false && se.a.read === false && se.a.neg === "none" && se.b.on === true && se.hidden, se);
    const starters = await ev(async () => { const j = await (await fetch("/api/styles?kind=image")).json().catch(() => ({})); const L = Array.isArray(j) ? j : j.styles || []; return L.filter((s) => /^Ideogram 4\.6/.test(s.name)).map((s) => s.name + ":" + s.magic_prompt); });
    check("the two Ideogram styles are in the image styles (Magic Prompt on)", starters.length === 2 && starters.every((s) => /:true$/.test(s)), starters);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
