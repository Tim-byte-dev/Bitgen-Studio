/* bitGen Studio — static/photoprep.js (3.420.0): 🖼 PHOTOS FOR A WEBSITE, PREPARED BY THE DESIGNER (window.H3PhotoPrep).
 * Tim (16 Dec, verbatim): "i would like to ask my graphic designer to prepare photos for a website, the select dialog comes up and the
 * specialist edits the file, removes the background and adds a watermark if user asks for watermark. resize for thumbnails and product page"
 *   The designer's PHOTOS line (lib/photoPrep.js parse) -> open(opts, {who, onDone}): this window comes up - what he will do (the background,
 *   the watermark, the two sizes, the format - all changeable), 📁 Pick the photos… (the file picker opens by itself when the click that
 *   asked is still fresh). Each photo: the AI matte's mask (POST /api/subject/matte - the AI cut-out installed on demand: H3NeedInstall
 *   "matte") -> cut out, trimmed to the product, centred with a margin on the background at the thumbnail and product sizes (a photo whose
 *   background is kept is cropped to fill), the watermark on the product size (and the thumbnails when asked) -> saved in the project's
 *   web-photos/<batch>/ (POST /api/photoprep/save). The results show as thumbnails; ⬇ all as one .zip; onDone(line) tells the chat.
 *   Pure (scripts/test-photoprep420.js): fitIn, coverIn, alphaBox, wmLayout, wmInk, outName, uniqueNames, mime, summary.
 */
(function (root) {
  "use strict";
  const doc = root.document;
  const $ = (id) => doc && doc.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const DEF = { background: "#ffffff", watermark: "", wmWhere: "corner", wmThumbs: false, thumb: [400, 400], product: [1200, 1200], format: "webp", pad: 0.06 };

  /* ---------------- pure ---------------- */
  /** a picture sw × sh fitted inside W × H with a margin (pad = a share of each side) -> {x, y, w, h} (centred) */
  function fitIn(sw, sh, W, H, pad) {
    const p = Math.max(0, Math.min(0.3, +pad || 0)), iw = W * (1 - 2 * p), ih = H * (1 - 2 * p), k = Math.min(iw / sw, ih / sh);
    const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    return { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w, h };
  }
  /** a picture filling W × H (cropped, centred) -> the source rect {sx, sy, sw, sh} */
  function coverIn(sw, sh, W, H) {
    const k = Math.max(W / sw, H / sh), cw = W / k, ch = H / k;
    return { sx: Math.round((sw - cw) / 2), sy: Math.round((sh - ch) / 2), sw: Math.round(cw), sh: Math.round(ch) };
  }
  /** the box of what is not see-through (alpha > thr) in RGBA data -> {x, y, w, h} | null */
  function alphaBox(data, w, h, thr) {
    const t = thr == null ? 16 : thr; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) { const row = y * w * 4; for (let x = 0; x < w; x++) if (data[row + x * 4 + 3] > t) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  /** where the watermark goes on W × H -> {size, x, y, align, angle, alpha} */
  function wmLayout(W, H, where) {
    const m = Math.min(W, H);
    if (where === "center") return { size: Math.max(14, Math.round(m * 0.11)), x: W / 2, y: H / 2, align: "center", angle: -Math.PI / 8, alpha: 0.28 };
    return { size: Math.max(11, Math.round(m * 0.045)), x: W - Math.round(m * 0.03), y: H - Math.round(m * 0.03), align: "right", angle: 0, alpha: 0.55 };
  }
  const safe = (n) => String(n || "photo").replace(/\.[a-z0-9]{2,5}$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "photo";
  /** the file it is saved as ("Red Mug.JPG", product, webp -> red-mug_product.webp) */
  function outName(name, kind, format) { return `${safe(name)}_${kind}.${format === "jpg" ? "jpg" : format === "png" ? "png" : "webp"}`; }
  /** 3.528.0: two photos of one name ("IMG_1.jpg" from two folders, names in another script = "photo") each keep their files: photo, photo-2 …
   *  (before, the second was written over the first) */
  function uniqueNames(names) { const seen = new Map(); return (names || []).map((n) => { const s = safe(n), k = (seen.get(s) || 0) + 1; seen.set(s, k); if (k === 1) return s; let t = s.slice(0, 55) + "-" + k; while (seen.has(t)) t += "x"; seen.set(t, 1); return t; }); }
  function mime(format) { return format === "jpg" ? "image/jpeg" : format === "png" ? "image/png" : "image/webp"; }
  /** what was done, in a line for the chat */
  function summary(o, n) {
    const bg = o.background === "transparent" ? "see-through background" : o.background === "keep" ? "background kept" : o.background === "#ffffff" ? "white background" : "background " + o.background;
    return `✓ ${n} photo${n === 1 ? "" : "s"} ready - ${n} thumbnail${n === 1 ? "" : "s"} (${o.thumb.join(" × ")}) and ${n} product photo${n === 1 ? "" : "s"} (${o.product.join(" × ")}), ${bg}`
      + (o.watermark ? `, watermark "${o.watermark}"${o.wmThumbs ? " on every size" : " on the product photos"}` : ", no watermark") + `, .${o.format}`;
  }

  /* ---------------- the work (the page) ---------------- */
  const canvas = (w, h) => { const c = doc.createElement("canvas"); c.width = w; c.height = h; return c; };
  const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("the picture could not be made"))), type, q));
  /** high-quality downscale: halved step by step, then drawn */
  function drawHQ(g, src, sx, sy, sw, sh, dx, dy, dw, dh) {
    let s = src, x = sx, y = sy, w = sw, h = sh;
    while (w / 2 > dw && h / 2 > dh) { const t = canvas(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2))), tg = t.getContext("2d"); tg.imageSmoothingQuality = "high"; tg.drawImage(s, x, y, w, h, 0, 0, t.width, t.height); s = t; x = 0; y = 0; w = t.width; h = t.height; }
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(s, x, y, w, h, dx, dy, dw, dh);
  }
  async function cutOut(src) {
    const k = Math.min(1, 1536 / Math.max(src.width, src.height)), small = canvas(Math.round(src.width * k), Math.round(src.height * k));
    small.getContext("2d").drawImage(src, 0, 0, small.width, small.height);
    const r = await root.fetch("/api/subject/matte", { method: "POST", headers: { "Content-Type": "image/png" }, body: await toBlob(small, "image/png") });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || "the cut-out failed (HTTP " + r.status + ")"); }
    const mask = await root.createImageBitmap(await r.blob()), mc = canvas(src.width, src.height), mg = mc.getContext("2d");
    mg.imageSmoothingQuality = "high"; mg.drawImage(mask, 0, 0, src.width, src.height);
    const g = src.getContext("2d"), px = g.getImageData(0, 0, src.width, src.height), m = mg.getImageData(0, 0, src.width, src.height).data, d = px.data;
    for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.round(d[i + 3] * m[i] / 255);
    g.putImageData(px, 0, 0);
    const b = alphaBox(d, src.width, src.height, 16); if (!b) throw new Error("no product was found in it");
    const out = canvas(b.w, b.h); out.getContext("2d").drawImage(src, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
    return out;
  }
  /** the watermark's ink for what is under it: dark words on a light picture, light ones on a dark one (luma 0 - 255) */
  function wmInk(luma) { return luma > 140 ? { fill: "#000000", stroke: "rgba(255,255,255,.85)" } : { fill: "#ffffff", stroke: "rgba(0,0,0,.6)" }; }
  function watermark(g, W, H, text, where) {
    const L = wmLayout(W, H, where);
    g.save(); g.font = `600 ${L.size}px "Segoe UI", Helvetica, Arial, sans-serif`;
    const tw = Math.min(W, g.measureText(text).width), bx = Math.max(0, Math.round(L.align === "right" ? L.x - tw : L.x - tw / 2)), by = Math.max(0, Math.round(L.align === "right" ? L.y - L.size : L.y - L.size / 2));
    let luma = 255; try { const d = g.getImageData(bx, by, Math.max(1, Math.min(W - bx, Math.round(tw))), Math.max(1, Math.min(H - by, L.size))).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 16) { if (d[i + 3] < 20) continue; s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; } if (n) luma = s / n; } catch (e) { /* light */ }
    const ink = wmInk(luma);
    g.globalAlpha = L.alpha; g.translate(L.x, L.y); g.rotate(L.angle);
    g.textAlign = L.align; g.textBaseline = where === "center" ? "middle" : "alphabetic";
    g.lineWidth = Math.max(1, L.size / 16); g.strokeStyle = ink.stroke; g.strokeText(text, 0, 0); g.fillStyle = ink.fill; g.fillText(text, 0, 0);
    g.restore();
  }
  /** one photo -> its files [{kind, name, url, bytes}] */
  async function prepare(file, o, batch, name0) {
    const bmp = await root.createImageBitmap(file);
    const k = Math.min(1, 4096 / Math.max(bmp.width, bmp.height)), src0 = canvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
    src0.getContext("2d").drawImage(bmp, 0, 0, src0.width, src0.height);
    const keep = o.background === "keep", src = keep ? src0 : await cutOut(src0), out = [];
    for (const kind of ["thumb", "product"]) {
      const [W, H] = o[kind], c = canvas(W, H), g = c.getContext("2d");
      const see = o.background === "transparent" && o.format !== "jpg";
      if (!see) { g.fillStyle = keep || o.background === "transparent" ? "#ffffff" : o.background; g.fillRect(0, 0, W, H); }
      if (keep) { const r = coverIn(src.width, src.height, W, H); drawHQ(g, src, r.sx, r.sy, r.sw, r.sh, 0, 0, W, H); }
      else { const r = fitIn(src.width, src.height, W, H, o.pad); drawHQ(g, src, 0, 0, src.width, src.height, r.x, r.y, r.w, r.h); }
      if (o.watermark && (kind === "product" || o.wmThumbs)) watermark(g, W, H, o.watermark, o.wmWhere);
      const blob = await toBlob(c, mime(o.format), 0.9), name = outName(name0 || file.name, kind, o.format);
      const r = await root.fetch(`/api/photoprep/save?batch=${encodeURIComponent(batch)}&name=${encodeURIComponent(name)}`, { method: "POST", headers: { "Content-Type": blob.type || "application/octet-stream" }, body: blob });
      const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "could not save " + name);
      out.push(Object.assign({ kind }, j));
    }
    return out;
  }
  const batchId = () => { const d = new Date(), p = (v) => String(v).padStart(2, "0"); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };

  /* ---------------- the window ---------------- */
  function css() {
    if ($("wphCss")) return;
    const s = doc.createElement("style"); s.id = "wphCss";
    s.textContent = "#wphDlg{max-width:760px;width:94vw;background:var(--panel,#1d1a15);color:var(--text,#e8e2d6);border:1px solid var(--line,#3a342a);border-radius:10px;padding:14px}"
      + "#wphDlg .wphrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}#wphDlg label{display:flex;gap:4px;align-items:center;font-size:12px}"
      + "#wphDlg input[type=number]{width:62px}#wphDlg .wphgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;max-height:46vh;overflow:auto;margin-top:8px}"
      + "#wphDlg .wphcell{font-size:11px;text-align:center}#wphDlg .wphcell img{width:100%;aspect-ratio:1;object-fit:contain;background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/14px 14px;border-radius:6px}"
      + "#wphDlg .wphlog{font-size:12px;max-height:120px;overflow:auto}";
    doc.head.appendChild(s);
  }
  function optsFrom(d) {
    const v = (id) => d.querySelector("#" + id).value, n = (id, a) => Math.max(64, Math.min(4000, parseInt(v(id), 10) || a));
    const bgSel = v("wphBg"), o = Object.assign({}, DEF, {
      background: bgSel === "colour" ? v("wphBgCol") : bgSel, watermark: v("wphWm").trim().slice(0, 60), wmWhere: v("wphWmWhere"), wmThumbs: d.querySelector("#wphWmThumbs").checked,
      thumb: [n("wphTw", 400), n("wphTh", 400)], product: [n("wphPw", 1200), n("wphPh", 1200)], format: v("wphFmt"), pad: Math.max(0, Math.min(30, parseFloat(v("wphPad")) || 0)) / 100 });
    if (o.background === "transparent" && o.format === "jpg") o.format = "png";
    return o;
  }
  /** the window: opts from the designer's PHOTOS line; c = {who, onDone(line, result)} */
  function open(opts, c) {
    css(); const old = $("wphDlg"); if (old) old.remove();
    const o = Object.assign({}, DEF, opts || {}), x = c || {}, who = x.who || "The designer";
    const named = ["#ffffff", "transparent", "keep"].includes(o.background);
    const d = doc.createElement("dialog"); d.id = "wphDlg"; d.setAttribute("aria-label", "Photos for the website");
    d.innerHTML = `<h3 style="margin:0 0 4px">🖼 ${esc(who)} prepares photos for the website</h3>`
      + `<div class="hint dim" style="font-size:12px">Pick the product photos - each one gets its background taken away, is centred on a clean background and made at both sizes.</div>`
      + `<div class="wphrow"><label>Background <select id="wphBg"><option value="#ffffff"${o.background === "#ffffff" ? " selected" : ""}>white</option><option value="transparent"${o.background === "transparent" ? " selected" : ""}>see-through</option><option value="keep"${o.background === "keep" ? " selected" : ""}>keep it (no cut-out)</option><option value="colour"${named ? "" : " selected"}>a colour</option></select></label>`
      + `<input id="wphBgCol" type="color" value="${esc(named ? "#f2f2f2" : o.background)}" title="The background colour" aria-label="Background colour"${named ? ' style="display:none"' : ""}>`
      + `<label>Margin <input id="wphPad" type="number" min="0" max="30" value="${Math.round(o.pad * 100)}"> %</label></div>`
      + `<div class="wphrow"><label>Watermark <input id="wphWm" type="text" value="${esc(o.watermark)}" placeholder="none - type the words for one" style="width:200px"></label>`
      + `<select id="wphWmWhere" aria-label="Where the watermark goes"><option value="corner"${o.wmWhere === "center" ? "" : " selected"}>bottom right</option><option value="center"${o.wmWhere === "center" ? " selected" : ""}>across the middle</option></select>`
      + `<label><input id="wphWmThumbs" type="checkbox"${o.wmThumbs ? " checked" : ""}> on the thumbnails too</label></div>`
      + `<div class="wphrow"><label>Thumbnail <input id="wphTw" type="number" value="${o.thumb[0]}"> × <input id="wphTh" type="number" value="${o.thumb[1]}"></label>`
      + `<label>Product page <input id="wphPw" type="number" value="${o.product[0]}"> × <input id="wphPh" type="number" value="${o.product[1]}"></label>`
      + `<label>As <select id="wphFmt"><option value="webp"${o.format === "webp" ? " selected" : ""}>.webp</option><option value="jpg"${o.format === "jpg" ? " selected" : ""}>.jpg</option><option value="png"${o.format === "png" ? " selected" : ""}>.png</option></select></label></div>`
      + `<div class="wphrow"><button type="button" id="wphPick" class="gbtn">📁 Pick the photos…</button><input id="wphFiles" type="file" accept="image/png,image/jpeg,image/webp" multiple style="display:none">`
      + `<span id="wphMsg" class="dim" style="font-size:12px;flex:1"></span><a id="wphZip" class="gbtn ghost" style="display:none" download>⬇ All as a .zip</a><button type="button" id="wphClose" class="ghost gbtn">Close</button></div>`
      + `<div id="wphLog" class="wphlog"></div><div id="wphGrid" class="wphgrid"></div>`;
    doc.body.appendChild(d);
    const bg = d.querySelector("#wphBg"); bg.onchange = () => { d.querySelector("#wphBgCol").style.display = bg.value === "colour" ? "" : "none"; };
    const msg = (t, badT) => { const m = d.querySelector("#wphMsg"); m.textContent = t; m.style.color = badT ? "#ff8a80" : ""; };
    const files = d.querySelector("#wphFiles");
    d.querySelector("#wphPick").onclick = () => files.click();
    d.querySelector("#wphClose").onclick = () => { d.close(); d.remove(); };
    d.addEventListener("cancel", () => d.remove());
    files.onchange = () => { const F = [...(files.files || [])]; files.value = ""; if (F.length) run(F); };
    let busyRun = false;
    async function run(F) {
      if (busyRun) return; busyRun = true;
      const o2 = optsFrom(d), batch = batchId(), grid = d.querySelector("#wphGrid"), log = d.querySelector("#wphLog"), zip = d.querySelector("#wphZip");
      const B = root.H3Busy && root.H3Busy.begin ? root.H3Busy : null, nm = `🖼 ${who} is preparing ${F.length} photo${F.length === 1 ? "" : "s"}`, bid = B ? B.begin(nm, { now: true }) : 0;
      let done = 0, failed = 0;
      try {
        if (o2.background !== "keep" && root.H3NeedInstall) {
          const ok = await root.H3NeedInstall.ensure("matte", `🖼 ${who} takes the photos' backgrounds away with it.`);
          if (!ok) { msg("the AI cut-out is not installed - pick \"keep it\" for the background, or install it", true); return; }
        }
        grid.innerHTML = ""; log.innerHTML = ""; zip.style.display = "none";
        const names = uniqueNames(F.map((f) => f.name));
        for (let i = 0; i < F.length; i++) {
          const f = F[i]; msg(`${i + 1} of ${F.length}: ${f.name} …`); if (B) B.update(bid, `${nm} - ${i + 1} of ${F.length}`);
          try {
            const out = await prepare(f, o2, batch, names[i]); done++;
            for (const r of out) grid.insertAdjacentHTML("beforeend", `<div class="wphcell"><a href="${esc(r.url)}" target="_blank"><img src="${esc(r.url)}" alt="${esc(r.name)}"></a><div>${esc(r.name)}</div><div class="dim">${r.kind === "thumb" ? o2.thumb.join("×") : o2.product.join("×")} · ${Math.max(1, Math.round(r.bytes / 1024))} KB</div></div>`);
          } catch (e) { failed++; log.insertAdjacentHTML("beforeend", `<div style="color:#ff8a80">⚠ ${esc(f.name)}: ${esc(e.message || e)}</div>`); }
        }
        if (done) { zip.href = `/api/photoprep/zip/${batch}`; zip.style.display = ""; }
        const line = done ? summary(o2, done) + ` - in the project's web-photos/${batch}` + (failed ? ` (${failed} could not be done)` : "") : `⚠ none of the photos could be done`;
        msg(line, !done);
        if (x.onDone) x.onDone(line, { batch, done, failed, opts: o2, zip: done ? `/api/photoprep/zip/${batch}` : "" });
      } finally { busyRun = false; if (B) B.end(bid, done > 0); }
    }
    d.showModal();
    // the picker comes up by itself: bitGen's own Open dialog (static/filedialog.js - its upload shim takes every file input's click) always;
    // the browser's own only while the click that asked is still fresh (a browser allows it only then) - else 📁 does it
    try { const own = root.FileDialog && root.FileDialog.enabled !== false, fresh = root.navigator && root.navigator.userActivation && root.navigator.userActivation.isActive; if (own || fresh) setTimeout(() => files.click(), 60); } catch (e) { /* 📁 */ }
    return d;
  }
  root.H3PhotoPrep = { DEF, fitIn, coverIn, alphaBox, wmLayout, wmInk, outName, uniqueNames, mime, summary, open, prepare };
})(typeof window !== "undefined" ? window : globalThis);
