/* pcsite.js — 🌐 BUILD A WEBSITE FROM THE IMAGE EDITOR'S PAGES (2.843.0), window.PCSite.
 *
 * Tim (verbatim): "now everything is is place for an ai website builder, we can build the website in image editor and make it in
 * the language the user needs like php/mysql …" - his picks: static or PHP + MySQL per site, "AI makes it responsive".
 *   File ▸ 🌐 Build Website…: every page of the document is a web page (its name = the page's title in the menu); each page's
 *   visible layers become the site's elements - text layers (their words, size, colour, weight, alignment), WP layers (their
 *   rich text; their figures as <figure> pictures), every other layer as a picture (its pixels, cropped) - with their boxes on a
 *   1200 px wide design; a plain background layer = the page's colour. lib/siteBuild.js has the LLM write each page's
 *   responsive HTML + CSS (bitGen's own layout when it cannot), static or PHP + MySQL; 👁 the preview opens; ⤓ .zip.
 * Pure (Node: scripts/test-843.js): alphaBox, plainColour, figHtml.
 */
(function (root) {
  "use strict";
  /* ================================ pure ================================ */
  /** the box of the pixels with alpha in an RGBA array w x h (step 2) -> {x, y, w, h} | null */
  function alphaBox(d, w, h) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, w: Math.min(w, x1 + 2) - x0, h: Math.min(h, y1 + 2) - y0 };
  }
  /** a background that is one colour (every sampled pixel the same, opaque) -> "#rrggbb" | null */
  function plainColour(d, w, h) {
    const at = (x, y) => { const i = (Math.min(h - 1, y) * w + Math.min(w - 1, x)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
    const pts = [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2], [w >> 1, h >> 1], [w >> 2, h >> 2], [(3 * w) >> 2, (3 * h) >> 2]].map(([x, y]) => at(x, y));
    const f = pts[0]; if (f[3] < 250 || !pts.every((p) => Math.abs(p[0] - f[0]) + Math.abs(p[1] - f[1]) + Math.abs(p[2] - f[2]) < 6 && p[3] >= 250)) return null;
    return "#" + f.slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  /** a WP layer's html with its figures' places -> <figure><img src><figcaption> (files by fig id; a place with none dropped) */
  function figHtml(html, files, document) {
    const d = document || root.document, box = d.createElement("div"); box.innerHTML = String(html || "");
    for (const p of [...box.querySelectorAll("p[data-fig]")]) {
      const f = files[p.getAttribute("data-fig")];
      if (!f) { if (p.textContent.trim()) { p.removeAttribute("data-fig"); p.removeAttribute("style"); } else p.remove(); continue; }
      const fig = d.createElement("figure"), img = d.createElement("img"); img.setAttribute("src", "assets/" + f); img.setAttribute("alt", p.textContent.trim());
      fig.appendChild(img); if (p.textContent.trim()) { const c = d.createElement("figcaption"); c.textContent = p.textContent.trim(); fig.appendChild(c); }
      p.parentNode.replaceChild(fig, p);
    }
    return box.innerHTML;
  }
  const pure = { alphaBox, plainColour, figHtml };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  function install(E) {
    const { S, D, doc, win, store } = E, say = E.say || (() => {});
    if (!E.ui || !E.ui.addCmd) return;
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const api = async (u, body) => { const r = await win.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status); return j; };
    const crop = (c, b, type) => { const o = E.newCanvas(b.w, b.h); o.getContext("2d").drawImage(c, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h); return o.toDataURL(type || "image/png").split(",")[1]; };
    /** this page's elements (S is the page in front - E.pages.eachPage swaps it) -> {w, h, bg, els, assets} */
    function pageSpec(pi) {
      const W = S.w, H = S.h, k = 1200 / W, sc = (b) => ({ x: Math.round(b.x * k), y: Math.round(b.y * k), w: Math.round(b.w * k), h: Math.round(b.h * k) });
      const all = S.layers, leaves = all.filter((L) => L.type !== "group" && L.visible !== false && (!D.shown || D.shown(all, L)));
      const els = [], assets = []; let bg = "#ffffff";
      const anchored = leaves.filter((L) => L.anchor && L.anchor.box && L.anchor.drawn);
      leaves.forEach((L, i) => {
        if (L.anchor && L.anchor.fig) return;                                      // in its WP layer's text
        if (L.type === "doc" && L.doc) {
          const files = {};
          for (const A of anchored.filter((x) => x.anchor.flow === (L.doc.flow && L.doc.flow.id))) { const n = `p${pi}-f${A.id}.png`; assets.push({ name: n, b64: crop(A.canvas, A.anchor.box) }); files[A.anchor.fig] = n; }
          els.push({ kind: "rich", html: figHtml(L.doc.html, files, doc), box: sc(L.doc) }); return;
        }
        const c = L.canvas; if (!c) return;
        let d = null; try { d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; } catch (e) { return; }
        if (i === 0 && L.type === "pixel") { const pc = plainColour(d, c.width, c.height); if (pc) { bg = pc; return; } }
        const b = alphaBox(d, c.width, c.height); if (!b || b.w < 2 || b.h < 2) return;
        if (L.cal && L.cal.mode !== "print") { els.push({ kind: "calendar", cal: L.cal, box: sc(b) }); return; }
        // 2.853.0: a layer carrying a film (🌐 Build Me a Website's hero video) = the film, its picture the poster
        if (L.webVideo && /^[\w.-]{1,80}\.(mp4|webm)$/i.test(L.webVideo)) { const n = `p${pi}-l${L.id}-poster.jpg`; assets.push({ name: n, b64: crop(c, b, "image/jpeg") }); els.push({ kind: "image", src: L.webVideo, poster: n, alt: L.name || "", box: sc(b) }); return; }
        // 2.852.0: a plain filled rectangle is a coloured BOX (a full-width one = a band the site's sections sit on; one as big
        // as the page = the page's colour), not a picture; an empty photo box (🌐 Build Me a Website's placeholder) is left out
        const sh = L.type === "shape" && L.shape, styled = !!(L.styles && Object.values(L.styles).some((x) => (Array.isArray(x) ? x.some((y) => y && y.on) : x && x.on)));
        if (sh && sh.kind === "rect" && /^🖼 /.test(L.name || "") && (L.opacity == null ? 1 : L.opacity) < 0.5) return;
        if (sh && sh.kind === "rect" && sh.fillOn !== false && !sh.strokeOn && !sh.fillGrad && !styled && !L.mask && (L.opacity == null || L.opacity >= 0.99) && /^#[0-9a-f]{3,8}$/i.test(sh.fill || "")) {
          if (b.w >= W * 0.97 && b.h >= H * 0.97 && !els.length) { bg = sh.fill; return; }
          els.push({ kind: "box", color: sh.fill, radius: Math.round((sh.radius || 0) * k), box: sc(b) }); return;
        }   // 2.846.0: 📅 a booking calendar (pccalendar.js); 2.847.0 a printed one = a picture
        if (L.type === "text" && L.text && String(L.text.str || "").trim()) {
          const t = L.text;
          els.push({ kind: "text", text: String(t.str), size: Math.round((t.size || 16) * k), color: t.color || "#222222", bold: (t.weight || 400) >= 600 || !!t.bold, italic: !!t.italic, align: t.align || "left", font: t.font || "", box: sc(b) }); return;
        }
        const opaque = d[((b.y + (b.h >> 1)) * c.width + b.x + (b.w >> 1)) * 4 + 3] === 255 && b.w * b.h > 250000, n = `p${pi}-l${L.id}.${opaque ? "jpg" : "png"}`;
        assets.push({ name: n, b64: crop(c, b, opaque ? "image/jpeg" : "image/png") });
        els.push({ kind: "image", src: n, alt: L.name || "", box: sc(b) });
      });
      return { w: 1200, h: Math.round(H * k), bg, els, assets };
    }
    async function collect() {
      if (!S.w) throw new Error("open or make a document first");
      const pages = [], assets = [];
      const one = async (pg, i) => { const s = pageSpec(i); pages.push({ title: (pg && pg.name) || (i === 0 ? "Home" : "Page " + (i + 1)), w: s.w, h: s.h, bg: s.bg, els: s.els }); assets.push(...s.assets); };
      if (E.pages && E.pages.list().length && E.pages.eachPage) await E.pages.eachPage(one); else await one(null, 0);
      return { pages, assets };
    }
    async function build(o) {
      const a = o || {};
      say("🌐 gathering the pages…");
      const c = await collect();
      await api("/api/sites/save", Object.assign({ name: a.name, title: a.title, stack: a.stack, lang: a.lang, admin: !!a.admin, shop: !!a.shop, pages: c.pages, assets: c.assets.concat(Array.isArray(a.assets) ? a.assets : []) }, a.seed ? { seed: a.seed } : {}));   // 2.852.0: + the shop's first products and their pictures (🌐 Build Me a Website)
      say(`🌐 building ${c.pages.length} page(s)` + (a.ai !== false ? " - ✨ the LLM writes each one" : "") + "…");
      const toWww = true;   // 2.858.0: ☑ into this project's www folder; 3.240.0: ALWAYS - both web editors work on the same www files (pcwww.js)
      const r = await api("/api/sites/build", { name: a.name, ai: a.ai !== false, toWww });
      store.set("site.last", JSON.stringify({ name: a.name, title: a.title, stack: a.stack, lang: a.lang, ai: a.ai !== false, admin: !!a.admin, shop: !!a.shop }));
      const by = r.pages.filter((p) => p.by === "ai").length;
      const told = []; const tell = (t) => { told.push(t); say(told.join("  ·  ")); };   // 3.513.0: one line with all of it - each took the place of the one before (the admin's setup key was never seen)
      tell(`🌐 "${a.name}" built - ${r.pages.length} page(s), ${by} by the AI${r.pages.length - by ? `, ${r.pages.length - by} laid out by bitGen` : ""} (${r.stack === "php" ? "PHP + MySQL" : "static"}) · 👁 the preview opened · ⤓ .zip from File ▸ 🌐 Build Website…`);
      if (r.admin) tell(`🔐 the admin area: /admin/ - its database "${r.admin.db}" (admin-schema.sql), the first owner login made with the setup key ${r.admin.key} (in README.txt and inc/config.php)`);
      if (r.www) { tell(`🌐 ${r.www.copied} file(s) put into this project's www folder - open them in the 🌐 Web editor${r.www.configMerged ? ` (inc/config.php kept, ${r.www.configMerged} setting(s) added)` : ""}`); if (root.H3Web && root.H3Web.refresh) { try { root.H3Web.refresh(); } catch (e) { /* the editor reads it when shown */ } } }
      if (r.shop) tell("🛒 the shop: shop.php, product.php, cart.php, checkout.php, order.php - its products, coupons, shipping and orders in /admin/ (README.txt)");
      if (a.open !== false && win.open) win.open(r.preview, "_blank");
      return r;
    }
    function dialog() {
      if (!S.w) return say("open or make a document first - each page of it becomes a web page");
      let last = {}; try { last = JSON.parse(store.get("site.last", "{}")) || {}; } catch (e) { /* none */ }
      const n = E.pages && E.pages.list().length ? E.pages.list().length : 1;
      E.ui.dialog("🌐 Build Website", `<div class="rw"><span>Name</span><input id="siteName" value="${esc(last.name || S.name || "My website")}" style="flex:1"></div>
        <div class="rw"><span>Site title</span><input id="siteTitle" value="${esc(last.title || last.name || "My website")}" style="flex:1"></div>
        <div class="rw"><span>Built with</span><select id="siteStack"><option value="static" ${last.stack !== "php" ? "selected" : ""}>Static HTML / CSS</option><option value="php" ${last.stack === "php" ? "selected" : ""}>PHP + MySQL</option></select><span>Language</span><input id="siteLang" value="${esc(last.lang || "en")}" style="width:60px"></div>
        <div class="rw"><label><input type="checkbox" id="siteAi" ${last.ai === false ? "" : "checked"}> ✨ The AI makes each page responsive (else bitGen lays it out)</label></div>
        <div class="rw"><label title="A login page at /admin/ and its own database (myadmin): logins + their history, clients, pets, records, staff, bookings, products, orders, invoices - always there when a page has a 📅 booking calendar"><input type="checkbox" id="siteAdmin" ${last.admin ? "checked" : ""}> 🔐 Admin area (/admin/) + its database myadmin - PHP + MySQL; always with a 📅 booking calendar</label></div>
        <div class="rw"><label title="A catalogue (shop.php: categories, search), product pages, a cart (a code, shipping, the tax), checkout (bank transfer / pay on pick-up) and each order's own page - the products and orders in the admin area"><input type="checkbox" id="siteShop" ${last.shop ? "checked" : ""}> 🛒 Shop - catalogue, cart and checkout (PHP + MySQL; brings the admin area)</label></div>
        <div class="rw"><label title="The built site's files are also put into this project's www folder - edit them in the 🌐 Web editor and ⤴ publish them from there (your own files in www stay)"><input type="checkbox" id="siteWww" checked disabled> 🌐 Into this project's www folder (the Web editor)</label></div>
        <div style="color:var(--pc-dim);margin-top:6px">${n} page(s) → ${n} web page(s); each page's name is its title in the menu. Text layers stay text, WP layers keep their formatting and figures, everything else goes in as a picture.</div>
        <div class="rw" style="margin-top:6px"><button class="ghost" id="siteZip" type="button">⤓ .zip of the last build</button><button class="ghost" id="sitePrev" type="button">👁 Preview the last build</button><button class="ghost" id="sitePub" type="button">⤴ Publish to GitHub…</button></div>`, (dlg) => {
        const v = (id) => dlg.querySelector("#" + id).value.trim();
        store.set("site.toWww", dlg.querySelector("#siteWww").checked ? "1" : "0");
        build({ name: v("siteName"), title: v("siteTitle"), stack: v("siteStack"), lang: v("siteLang"), ai: dlg.querySelector("#siteAi").checked, admin: dlg.querySelector("#siteAdmin").checked || dlg.querySelector("#siteShop").checked, shop: dlg.querySelector("#siteShop").checked }).catch((e) => say("🌐 " + e.message));
      }, { okLabel: "🌐 Build", init: (dlg) => {
        const nm = () => dlg.querySelector("#siteName").value.trim();
        const shopT = dlg.querySelector("#siteShop"); shopT.onchange = () => { if (shopT.checked) { dlg.querySelector("#siteStack").value = "php"; dlg.querySelector("#siteAdmin").checked = true; } };
        dlg.querySelector("#siteZip").onclick = () => { win.location.href = "/api/sites/zip?name=" + encodeURIComponent(nm()); };
        dlg.querySelector("#sitePrev").onclick = () => win.open("/sites-preview/" + encodeURIComponent(nm()) + "/index.html", "_blank");
        dlg.querySelector("#sitePub").onclick = () => publishDialog(nm());
      } });
    }
    /* ---- 2.854.0 (Tim: "then do the publish to github"): ⤴ Publish to GitHub - the last build into a repository (made when
       missing, private unless unticked), only what changed sent; the token kept encrypted on this computer; the host deploys
       it (Plesk ▸ Git, or the FTP workflow); inc/config.php + README.txt never leave this computer (lib/sitePublish.js) */
    async function publishDialog(name0) {
      let last = {}; try { last = JSON.parse(store.get("site.last", "{}")) || {}; } catch (e) { /* none */ }
      const name = name0 || last.name; if (!name) return say("build a website first (🌐 Build Website)");
      let st; try { st = await api("/api/sites/publish?name=" + encodeURIComponent(name)); } catch (e) { return say("⤴ " + e.message); }
      if (!st.built) return say(`⤴ "${name}" is not built yet - 🌐 Build Website first`);
      const p = st.publish;
      E.ui.dialog("⤴ Publish to GitHub - " + name, `<div class="rw"><span>Token</span><input id="spTok" type="password" autocomplete="off" placeholder="${st.token ? "kept on this computer (encrypted) - type a new one to change it" : "a GitHub token with the repo scope"}" style="flex:1"><button type="button" class="ghost" id="spForget"${st.token ? "" : " disabled"} title="Forget the kept token">✕</button></div>
        <div class="rw"><span>Owner</span><input id="spOwner" value="${esc(p.owner)}" placeholder="you (the token's user) or an organisation" style="flex:1"></div>
        <div class="rw"><span>Repository</span><input id="spRepo" value="${esc(p.repo)}" style="flex:1"><span>Branch</span><input id="spBranch" value="${esc(p.branch)}" style="width:90px"></div>
        <div class="rw"><label title="A new repository is made private - only you see it (a host pulls it with a deploy key)"><input type="checkbox" id="spPriv"${p.private !== false ? " checked" : ""}> 🔒 Private repository (when it is made)</label></div>
        <div class="rw"><label title="Adds .github/workflows/deploy.yml: GitHub sends the website to your host by FTP on every publish - its login in the repository's secrets"><input type="checkbox" id="spFtp"${p.ftp ? " checked" : ""}> 📤 Send it to my host by FTP on every publish (GitHub Actions)</label></div>
        <div class="rw"><span>Message</span><input id="spMsg" placeholder="what changed (optional)" style="flex:1"></div>
        <div style="color:var(--pc-dim);margin-top:6px">The last build goes up - only the files that changed. inc/config.php (the database password, the admin's setup key) and README.txt stay on this computer: the repository gets inc/config.sample.php and DEPLOY.md (how Plesk ▸ Git or FTP puts it on your host).${st.last ? `<br>Last published ${esc(new Date(st.last.at).toLocaleString())}: <a href="${esc(st.last.url)}" target="_blank" rel="noopener">${esc(st.last.url)}</a>` : ""}</div>
        <div id="spOut" style="margin-top:6px"></div>`, () => false, { okLabel: "⤴ Publish", init: (d) => {
          const v = (id) => d.querySelector("#" + id);
          d.querySelectorAll("input").forEach((i) => i.addEventListener("keydown", (e) => e.stopPropagation()));
          v("spForget").onclick = async () => { try { await api("/api/sites/publish/token", { token: "" }); v("spForget").disabled = true; v("spTok").placeholder = "a GitHub token with the repo scope"; v("spOut").textContent = "the token is forgotten"; } catch (e) { v("spOut").textContent = "✗ " + e.message; } };
          const ok = d.querySelector(".ok");
          ok.onclick = async (ev) => {
            ev.preventDefault(); ev.stopPropagation(); ok.disabled = true; v("spOut").textContent = "⤴ publishing…";
            try {
              const r = await api("/api/sites/publish", { name, token: v("spTok").value.trim() || undefined, owner: v("spOwner").value.trim(), repo: v("spRepo").value.trim(), branch: v("spBranch").value.trim(), private: v("spPriv").checked, ftp: v("spFtp").checked, message: v("spMsg").value.trim() });
              v("spTok").value = ""; v("spForget").disabled = false;
              v("spOut").innerHTML = (r.nothing ? "✓ nothing changed since the last publish - " : `✓ ${r.created ? "the repository made, " : ""}${r.sent} file(s) sent, ${r.kept} the same${r.removed ? `, ${r.removed} taken out` : ""} - `) + `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.owner + "/" + r.repo)}</a> (${esc(r.branch)})`;
              say(`⤴ "${name}" published to GitHub - ${r.owner}/${r.repo}${r.nothing ? " (nothing changed)" : ` (${r.sent} file(s))`}`);
              if (root.H3TestEvent) { try { root.H3TestEvent("site_publish", r.repo); } catch (e) { /* the 🧪 list */ } }
            } catch (e) { v("spOut").textContent = "✗ " + e.message; }
            ok.disabled = false;
          };
        } });
    }
    E.ui.addCmd("file.website", "🌐 Build Website…", "", dialog, { enabled: () => !!S.w }, ["File", "file.tplsave"]);
    E.ui.addCmd("file.sitepub", "⤴ Publish Website to GitHub…", "", () => publishDialog(), {}, ["File", "file.website"]);
    E.site = { collect, build, dialog, pageSpec, publishDialog };
  }
  const PCSite = Object.assign({ install }, pure);
  root.PCSite = PCSite;
})(typeof window !== "undefined" ? window : globalThis);
