/* pcwww.js — THE IMAGE EDITOR'S 🌐 WEB VIEW ON THE PROJECT'S www FOLDER (3.240.0), window.PCWww.
 *
 * Tim (verbatim): "can we simplify the web editor add a prompt input to the bottom of the web editor. we have it in image-editor and
 * web editor docker, the problem is the image editor doesn't use the same folder to store the files and the output is not dynamic"
 * -> "both - it is handy to edit images in image editor and code in web docker. but both should work the same, with the same
 * files/folders etc".
 *   THE BAR      in 🌐 Web View, along the foot of the canvas: 🌐 the www page (every .html / .php page of projects/<p>/www),
 *                👁 Show (the live page in the preview - its scripts run), 🖼 Edit a picture… (any png / jpg / webp of www), and
 *                the ✨ prompt - static/webprompt.js's, the SAME as the 🌐 Web editor docker's (✎ Change this page · ＋ New page ·
 *                🌐 New site, 🎙, ⌚, ↶ Undo): every change is saved into www and the live preview opens / reloads; the docker
 *                follows ("h3www") and so does this bar when the docker changes a file.
 *   PICTURES     🖼 Edit a picture (or the docker's 🖼 Edit in the image editor) opens www/<file> as a document that REMEMBERS it
 *                (S.wwwPath, a per-document key in pcdocs.js): 💾 / Ctrl+S saves it back to that same file in its own format
 *                (E.wwwSave, first in imageedit.js saveToImages) - the docker's and this preview show it.
 *   THE PREVIEW  pcviews.js's: previewUrl = the picked www page when the project has a website (the old picture-built site otherwise),
 *                the frame runs the page's scripts (sandbox allow-scripts, never same-origin - TM-002).
 *   Build Me a Website (File, the Web ribbon, ✨ Create With the AI ▸ Website) = this bar's 🌐 New site with the words; the picture-
 *                layer builder stays as File ▸ 🎨 Design a Website as Pages… (pcwebai.js).
 * Pure (Node: scripts/test-324000.js): pagesOf, picsOf, fmtOf.
 */
(function (root) {
  "use strict";
  /** the www pages (html / php, the home page first) from /api/web/tree's files */
  function pagesOf(files) {
    const l = (files || []).filter((f) => !f.dir && /\.(html?|php)$/i.test(f.path) && !/^(admin|inc|data|uploads)\//i.test(f.path)).map((f) => f.path);
    return l.sort((a, b) => (/^index\./i.test(a) ? -1 : /^index\./i.test(b) ? 1 : a.split("/").length - b.split("/").length || a.localeCompare(b)));
  }
  /** the pictures the image editor can edit and save back (png / jpg / webp) */
  const picsOf = (files) => (files || []).filter((f) => !f.dir && /\.(png|jpe?g|webp)$/i.test(f.path)).map((f) => f.path).sort();
  /** a file name -> [mime, quality] for saving it back in its own format (null = not one the canvas writes) */
  function fmtOf(p) { const e = (String(p).match(/\.([a-z0-9]+)$/i) || [0, ""])[1].toLowerCase(); return e === "png" ? ["image/png"] : e === "jpg" || e === "jpeg" ? ["image/jpeg", 0.92] : e === "webp" ? ["image/webp", 0.92] : null; }
  const pure = { pagesOf, picsOf, fmtOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  function install(E) {
    const { S, doc, win, store } = E, say = E.say || (() => {});
    if (!E.ui || !E.views || !E.stage) return;
    const kx = E.kx || E.stage.closest(".kx") || E.stage.parentNode;
    const enc = (p) => String(p).split("/").map(encodeURIComponent).join("/");
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const W = { has: false, pages: [], pics: [], page: store.get("www.page", "index.html"), at: 0 };
    async function api(u, body) {
      const r = await win.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
      const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status); return j;
    }
    async function load() {
      try { W.has = !!(await api("/api/web")).has; } catch (e) { W.has = false; }
      if (W.has) { try { const fl = (await api("/api/web/tree")).files; W.pages = pagesOf(fl); W.pics = picsOf(fl); } catch (e) { W.pages = []; W.pics = []; } }
      else { W.pages = []; W.pics = []; }
      if (W.pages.length && !W.pages.includes(W.page)) W.page = W.pages[0];
      W.at = Date.now(); paint();
    }
    const url = (p) => "/web-preview/" + enc(p || W.page || "index.html");
    const show = (p) => { if (p) { W.page = p; store.set("www.page", p); } if (W.has) E.views.preview(null, url()); };

    /* ---- the bar along the foot of the canvas (Web View only) */
    const barEl = doc.createElement("div"); barEl.id = "pcWebBar"; barEl.className = "pcwebbar"; barEl.style.display = "none";
    barEl.innerHTML = `<div class="pcwbrow"><b>🌐 www</b><select id="pcWbPage" title="The page of the project's www folder the ✨ prompt changes and 👁 shows"></select>`
      + `<button class="ghost" type="button" id="pcWbShow" title="The live page (its scripts run) - the same files as the 🌐 Web editor docker">👁 Show</button>`
      + `<select id="pcWbPic" title="Open a picture of the site here - 💾 / Ctrl+S saves it back into www"><option value="">🖼 Edit a picture…</option></select>`
      + `<button class="ghost" type="button" id="pcWbDock" title="The same site in the 🌐 Web editor docker (its code)">&lt;/&gt; Code</button>`
      + `<span class="pcwbnote" id="pcWbNote"></span><button class="ghost" type="button" id="pcWbFold" title="Fold / unfold the ✨ prompt" style="margin-left:auto">▾</button></div><div id="pcWbPrompt"></div>`;
    kx.appendChild(barEl);
    const css = doc.createElement("style");
    css.textContent = ".pcwebbar{position:absolute;z-index:41;display:flex;flex-direction:column;gap:3px;padding:5px 6px;background:var(--pc-panel,#222);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 -4px 16px rgba(0,0,0,.35);font-size:12px}"
      + ".pcwebbar .pcwbrow{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.pcwebbar .pcwbnote{font-size:11px;color:var(--pc-dim,#999)}.pcwebbar.fold #pcWbPrompt{display:none}"
      + ".pcwebbar .wbbar{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.pcwebbar select{max-width:200px}";
    doc.head.appendChild(css);
    const $ = (id) => doc.getElementById(id);
    let folded = store.get("www.fold", false) === true;
    barEl.classList.toggle("fold", folded);
    const host = {
      prefix: "wvAi",
      path: () => (W.has ? W.page : null),
      noPage: "this project has no website yet - pick 🌐 New site and say what it is for",
      scope: () => (W.has ? "www/" + W.page + " (saved, then shown)" : "no website yet - 🌐 New site makes one"),
      async opened(p) { await load(); if (p) show(p); },
    };
    const bar = win.H3WebPrompt ? win.H3WebPrompt.mount($("pcWbPrompt"), host) : null;
    function paint() {
      const sel = $("pcWbPage"), pic = $("pcWbPic");
      sel.innerHTML = W.has ? W.pages.map((p) => `<option${p === W.page ? " selected" : ""}>${esc(p)}</option>`).join("") : '<option value="">no website yet</option>';
      sel.disabled = !W.has; $("pcWbShow").disabled = !W.has;
      pic.innerHTML = '<option value="">🖼 Edit a picture…</option>' + W.pics.map((p) => `<option>${esc(p)}</option>`).join(""); pic.disabled = !W.pics.length;
      $("pcWbNote").textContent = W.has ? `${W.pages.length} page(s), ${W.pics.length} picture(s) - the same files as the 🌐 Web editor` : "the project has no www folder yet - ✨ 🌐 New site makes the website";
      if (bar) bar.paintScope();
    }
    $("pcWbPage").onchange = (e) => { W.page = e.target.value; store.set("www.page", W.page); if (bar) bar.paintScope(); if (pvOpen()) show(); };
    $("pcWbShow").onclick = () => show();
    $("pcWbPic").onchange = (e) => { const p = e.target.value; e.target.value = ""; if (p) openPicture(p).catch((err) => say("🖼 " + err.message)); };
    $("pcWbDock").onclick = () => { const d = doc.getElementById("webdock"); if (d && d.classList.contains("dockgone") && typeof win.toggleDockGone === "function") win.toggleDockGone("webdock", doc.getElementById("tX_webdock")); if (win.H3Web && W.page) win.H3Web.open(W.page); };
    $("pcWbFold").onclick = () => { folded = !folded; store.set("www.fold", folded); barEl.classList.toggle("fold", folded); $("pcWbFold").textContent = folded ? "▴" : "▾"; place(); };
    $("pcWbFold").textContent = folded ? "▴" : "▾";
    for (const el of barEl.querySelectorAll("select, input")) el.addEventListener("keydown", (e) => e.stopPropagation());
    const pvOpen = () => { const pv = doc.getElementById("pcWebPreview"); return !!(pv && pv.style.display !== "none"); };
    const inWeb = () => E.views.current() === "web";
    function place() {
      if (barEl.style.display === "none") return;
      const st = E.stage.getBoundingClientRect(), k = kx.getBoundingClientRect();
      Object.assign(barEl.style, { left: st.left - k.left + 6 + "px", width: Math.max(200, st.width - 12) + "px", top: "auto", bottom: Math.max(0, k.bottom - st.bottom + 6) + "px" });
    }
    function sync() {
      const on = inWeb() && !!E.stage.offsetParent;
      const was = barEl.style.display !== "none";
      barEl.style.display = on ? "" : "none";
      if (on) { place(); if (!was || Date.now() - W.at > 15000) load(); if (!was && E.views.placePreview) E.views.placePreview(); }
    }
    setInterval(sync, 400); win.addEventListener("resize", () => { place(); });
    /* the other editor (or this one) changed www: the lists, the live page */
    win.addEventListener("h3www", async (e) => {
      const d = e.detail || {};
      await load();
      if (d.open && W.pages.includes(d.open)) { W.page = d.open; store.set("www.page", W.page); paint(); }
      if (inWeb() && (pvOpen() || (d.paths || []).some((p) => /\.(html?|php|css|js)$/i.test(p)))) show();
    });

    /* ---- a www picture in the editor; 💾 / Ctrl+S puts it back */
    async function openPicture(p) {
      if (!fmtOf(p)) throw new Error(p + ": the image editor saves png, jpg and webp back - open this one in the 🌐 Web editor");
      const img = await new Promise((res, rej) => { const i = new win.Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("could not load www/" + p)); i.src = url(p) + "?v=" + Date.now(); });
      E.openImage(img, p.split("/").pop());
      S.wwwPath = p;
      say(`🖼 www/${p} - edit it; 💾 / Ctrl+S saves it back into the site (the 🌐 Web editor and the preview show it)`);
      if (E.renderOptions) E.renderOptions();
      return p;
    }
    E.wwwSave = async function () {
      const p = S.wwwPath; if (!p || !S.w) return null;
      const f = fmtOf(p); if (!f) return null;
      if (E.endText) E.endText();
      let c = E.flatten();
      if (f[0] === "image/jpeg") { const o = E.newCanvas(S.w, S.h), g = o.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(0, 0, S.w, S.h); g.drawImage(c, 0, 0); c = o; }
      const b64 = c.toDataURL(f[0], f[1]).split(",")[1];
      try { await api("/api/web/upload", { path: p, b64 }); }
      catch (e) { say("💾 www/" + p + ": " + e.message); return null; }
      say(`💾 saved back into the site: www/${p}`);
      if (win.H3WebPrompt) win.H3WebPrompt.announce([p], null);
      return p;
    };
    /* Build Me a Website = this bar's 🌐 New site (the words, started) */
    async function siteAsk(words) {
      if (!inWeb()) E.views.apply("web");
      await new Promise((r) => setTimeout(r, 450));
      if (folded) $("pcWbFold").click();
      if (bar) return bar.ask(words || "", "site", !!(words && String(words).trim()));
    }
    E.www = { load, show, page: () => W.page, has: () => W.has, previewUrl: () => (W.has ? url() : null), openPicture, siteAsk, bar: () => bar, barH: () => (barEl.style.display === "none" ? 0 : barEl.offsetHeight + 8), state: () => Object.assign({}, W) };
    load();
  }
  const api = Object.assign({ install }, pure);
  if (root && root.document) root.PCWww = api;
})(typeof window !== "undefined" ? window : globalThis);
