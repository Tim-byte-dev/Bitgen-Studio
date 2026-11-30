/* pcraw.js — 3.57.0: 📷 CAMERA RAW FILES (IMAGE-EDITOR-GAP Round 3 item 11), window.PCRaw, E.raw.
 *
 * Tim (verbatim): "continue please" (the Photoshop catch-up, Round 3: RAW files - white balance from the RAW data).
 *
 * File ▸ Open… (and Place as Layer…, File ▸ Open Camera RAW…, or a RAW file dropped on the picture) takes camera RAW
 * files - CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2, PEF and the rest LibRaw reads - and opens 📷 Camera Raw: the camera's own
 * preview at once, then the picture developed from the RAW data as you move the settings:
 *   White balance   As shot (the camera's), Auto, Daylight, Cloudy, Shade, Tungsten, Fluorescent, Flash, or Custom - a
 *                   Temperature (2000 - 12000 K) + Tint; 🎯 click something that should be grey in the preview
 *   Exposure        -5 … +5 EV on top of ☑ Auto brightness (the brightest 1 % at white, as LibRaw's own)
 *   Highlights      recovery: Clip, Blend, Rebuild, Rebuild strongly; ☑ Soft highlights (they roll off instead of clipping)
 *   Noise           Off / Light / Full (LibRaw's FBDD); Detail = the demosaic (AHD, DCB, DHT, AAHD, VNG, PPG, Linear)
 *   Colour space    the working space (Edit ▸ Color Settings) by default - the document gets that profile
 * Open develops the whole file with the preview's own brightness (what you saw is what opens) - ☑ 16 bits/channel (3.58.0,
 * the default) opens a 16-bit document (pc16.js); unticked, 8 bits. Placed as a layer: 16 bits when the document is. The work is LibRaw's, on this computer, in the 📷 RAW files add-on (lib/rawAddon.js) - it
 * downloads the first time (the Download / Cancel box), nothing before. The waiting pill shows while it reads / develops.
 * Pure (Node: scripts/test-ie35700.js): RAW_EXT, isRaw, WB_PRESETS, DEFAULTS, optsFor(o, preview), presetOf(kelvin, tint),
 * shutterText(s), metaLine(info).
 */
(function (root) {
  "use strict";
  // the same list as lib/rawImage.js EXT (test-ie35700 pins it)
  const RAW_EXT = ["3fr", "ari", "arw", "bay", "cap", "cr2", "cr3", "crw", "dcr", "dcs", "dng", "drf", "eip", "erf", "fff", "gpr", "iiq", "k25", "kdc",
    "mdc", "mef", "mos", "mrw", "nef", "nrw", "orf", "pef", "ptx", "pxn", "r3d", "raf", "raw", "rw2", "rwl", "rwz", "sr2", "srf", "srw", "x3f"];
  const isRaw = (name) => RAW_EXT.indexOf(String(name || "").toLowerCase().replace(/^.*\./, "")) >= 0;
  // [id, label, kelvin, tint] - the named lights are a temperature + tint
  const WB_PRESETS = [["shot", "As shot"], ["auto", "Auto"], ["daylight", "Daylight", 5500, 10], ["cloudy", "Cloudy", 6500, 10], ["shade", "Shade", 7500, 10],
    ["tungsten", "Tungsten", 2850, 0], ["fluorescent", "Fluorescent", 3800, 21], ["flash", "Flash", 5500, 0], ["custom", "Custom"]];
  const DEFAULTS = { wb: "shot", kelvin: 5500, tint: 0, ev: 0, auto: true, soft: true, highlights: "blend", noise: "off", demosaic: "ahd", space: "", bits16: true };
  const HIGHLIGHTS = [["clip", "Clip"], ["blend", "Blend"], ["rebuild", "Rebuild"], ["strong", "Rebuild strongly"]];
  const NOISE = [["off", "Off"], ["light", "Light"], ["full", "Full"]];
  const DEMOSAIC = [["ahd", "AHD (default)"], ["dcb", "DCB (fine detail)"], ["dht", "DHT"], ["aahd", "AAHD"], ["vng", "VNG"], ["ppg", "PPG (fast)"], ["linear", "Linear (fastest)"]];
  const SPACES = [["srgb", "sRGB"], ["p3", "Display P3"], ["clay", "ClayRGB (1998 wide gamut)"], ["prophoto", "ProPhoto RGB"], ["rec2020", "Rec. 2020"]];
  /** the dialog's settings -> what the server develops with (pure). A named light = Custom with its temperature + tint;
   *  preview = the long side (half-size decoding), else the whole file with the preview's brightness (gain) */
  function optsFor(o, preview, gain) {
    const s = Object.assign({}, DEFAULTS, o || {}), p = WB_PRESETS.find((x) => x[0] === s.wb);
    const out = { wb: s.wb === "shot" || s.wb === "auto" ? s.wb : "custom", kelvin: p && p[2] ? p[2] : Math.round(+s.kelvin || 5500), tint: p && p[2] ? p[3] : Math.round(+s.tint || 0),
      ev: Math.round((+s.ev || 0) * 100) / 100, auto: s.auto !== false, soft: s.soft !== false, highlights: s.highlights, noise: s.noise, demosaic: s.demosaic, space: s.space || "srgb" };
    if (preview) out.max = Math.max(64, Math.round(+preview));
    else if (out.auto && gain > 0) out.gain = gain;
    return out;
  }
  /** a temperature + tint -> the named light it is, else "custom" (pure) */
  function presetOf(kelvin, tint) { const p = WB_PRESETS.find((x) => x[2] === Math.round(+kelvin) && x[3] === Math.round(+tint)); return p ? p[0] : "custom"; }
  function shutterText(s) { const v = +s; if (!(v > 0)) return ""; return v >= 0.3 ? (Math.round(v * 10) / 10) + " s" : "1/" + Math.round(1 / v) + " s"; }
  /** "6000 × 4000 · ISO 200 · 1/250 s · f/2.8 · 35 mm · lens" (pure) */
  function metaLine(info) {
    const i = info || {}, m = i.meta || {}, out = [];
    if (i.w && i.h) out.push(i.w + " × " + i.h);
    if (m.iso > 0) out.push("ISO " + Math.round(m.iso));
    if (m.shutter > 0) out.push(shutterText(m.shutter));
    if (m.aperture > 0) out.push("f/" + (Math.round(m.aperture * 10) / 10));
    if (m.focal > 0) out.push(Math.round(m.focal) + " mm");
    if (m.lens) out.push(m.lens);
    return out.join(" · ");
  }

  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const store = { get: (k, d) => { try { const v = win.localStorage.getItem("h3.ie.raw." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { win.localStorage.setItem("h3.ie.raw." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    const busy = (words, fn) => (win.H3Busy && win.H3Busy.task ? win.H3Busy.task(words, fn) : fn());
    let st = null, seq = 0, timer = null;
    const PREVIEW = 1024;
    const working = () => { try { const w = E.icc && E.icc.settings ? E.icc.settings().working : "srgb"; return SPACES.some((s) => s[0] === w) ? w : "srgb"; } catch (e) { return "srgb"; } };
    const docSpace = () => { const p = E.icc && E.icc.profile ? E.icc.profile() : null; return p && SPACES.some((s) => s[0] === p.id) ? p.id : "srgb"; };

    async function post(url, body, json) {
      const r = await win.fetch(url, json ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body });
      if (r.status === 409) { const j = await r.json().catch(() => ({})); const e = new Error(j.error || "📷 RAW files is not installed"); e.need = j.need || "raw"; throw e; }
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "the RAW developer did not answer");
      return r;
    }
    /** a RAW file -> the dialog (the add-on asked for first when it is missing) */
    async function open(file, asLayer, again) {
      if (!file) return null;
      if (asLayer && !S.w) asLayer = false;
      let j;
      try {
        j = await busy("📷 Reading " + file.name, async () => (await post("/api/imageedit/raw/open?name=" + encodeURIComponent(file.name), file)).json());
      } catch (e) {
        if (e.need && !again && win.H3NeedInstall) {
          const ok = await win.H3NeedInstall.ensure(e.need, "opening " + file.name + " - camera RAW files are developed by LibRaw on this computer");
          return ok ? open(file, asLayer, true) : (say("📷 " + file.name + " was not opened - 📷 RAW files is not installed"), null);
        }
        say("📷 " + e.message); return null;
      }
      close();
      const last = store.get("last", {});
      const o = Object.assign({}, DEFAULTS, last, { wb: last.wb === "custom" || !last.wb ? "shot" : last.wb, ev: 0 });
      o.space = asLayer ? docSpace() : (last.space && SPACES.some((s) => s[0] === last.space) && last.spaceFor === working() ? last.space : working());
      const shot = (j.info && j.info.shot) || {};
      if (o.wb === "shot" || o.wb === "auto") { o.kelvin = shot.kelvin || 5500; o.tint = shot.tint || 0; }
      st = { id: j.id, name: j.name || file.name, info: j.info || {}, asLayer: !!asLayer, o, gain: 0, preview: null, picking: false };
      dialog(j.thumb);
      later(0);
      return st;
    }
    function later(ms) { if (timer) clearTimeout(timer); timer = setTimeout(() => { timer = null; preview(); }, ms == null ? 250 : ms); }
    function toScreen(c, space) {
      if (!space || space === "srgb" || !root.PCIcc) return c;
      const I = root.PCIcc, g = ctx(c), id = g.getImageData(0, 0, c.width, c.height);
      I.transform(I.spaceOf(space), I.spaceOf("srgb"))(id.data); g.putImageData(id, 0, 0); return c;
    }
    async function developTo(opts) {
      const r = await post("/api/imageedit/raw/develop", { id: st.id, opts }, true);
      let meta = {}; try { meta = JSON.parse(r.headers.get("X-Raw-Meta") || "{}"); } catch (e) { meta = {}; }
      if (opts.bits === 16 && E.b16) {                         // 3.58.0: 16 bits kept - read here, the browser would round them
        const d = await E.b16.decodePng(new Uint8Array(await r.arrayBuffer()));
        return { rgba16: d.rgba16, w: d.w, h: d.h, meta };
      }
      const bmp = await win.createImageBitmap(await r.blob(), { colorSpaceConversion: "none" });
      const c = doc.createElement("canvas"); c.width = bmp.width; c.height = bmp.height; ctx(c).drawImage(bmp, 0, 0);
      return { canvas: c, meta };
    }
    /** the preview: half-size, the long side ≤ 1024 - only the newest one is drawn */
    async function preview() {
      if (!st) return null;
      const my = ++seq, s = st, opts = optsFor(s.o, PREVIEW);
      let got;
      try { got = await developTo(opts); } catch (e) { if (st === s) setNote("📷 " + e.message, true); return null; }
      if (my !== seq || st !== s) return null;
      s.gain = got.meta.gain || 0; s.preview = got;
      const cv = doc.getElementById("rawCanvas");
      if (cv) {
        const view = doc.createElement("canvas"); view.width = got.canvas.width; view.height = got.canvas.height;
        ctx(view).drawImage(got.canvas, 0, 0); toScreen(view, opts.space);      // a wide space's numbers shown as sRGB
        fit(cv, view.width, view.height); const g = ctx(cv); g.imageSmoothingQuality = "high"; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(view, 0, 0, cv.width, cv.height);
        cv.dataset.state = "developed"; cv.dataset.seq = String(my);
      }
      setNote("");
      return got;
    }
    function fit(cv, w, h) { const k = Math.min(640 / w, 420 / h); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); }
    function setNote(t, err) { const n = doc.getElementById("rawNote"); if (n) { n.textContent = t || ""; n.style.color = err ? "#e66" : ""; } }
    /** Open: the whole file, with the preview's brightness */
    async function apply() {
      if (!st) return null;
      const s = st, opts = optsFor(s.o, 0, s.gain);
      if (s.o.bits16 !== false && E.b16 && (!s.asLayer || E.b16.on())) opts.bits = 16;      // 3.58.0: a 16-bit document
      let got;
      try { got = await busy("📷 Developing " + s.name, () => developTo(opts)); } catch (e) { setNote("📷 " + e.message, true); say("📷 " + e.message); return null; }
      if (st !== s) return null;
      store.set("last", Object.assign({}, s.o, { spaceFor: working() }));
      const nm = s.name.replace(/\.[a-z0-9]+$/i, ""), space = opts.space;
      if (got.rgba16) {
        E.b16.openHi(got.rgba16, got.w, got.h, s.asLayer ? nm : s.name, s.asLayer);
        if (!s.asLayer && E.icc && E.icc.setProfile && E.icc.spaceOf) E.icc.setProfile(E.icc.spaceOf(space));
        if (E.renderLayers) E.renderLayers();
        say(`📷 ${s.name} developed: ${got.w} × ${got.h}, 16 bits per channel, ${(SPACES.find((x) => x[0] === space) || SPACES[0])[1]}`);
        close();
        return got;
      }
      if (s.asLayer) {
        E.addImageLayer(got.canvas, nm);
        say(`📷 ${s.name} placed as a layer (${got.canvas.width} × ${got.canvas.height})`);
      } else {
        E.openImage(got.canvas, s.name);
        if (E.icc && E.icc.setProfile && E.icc.spaceOf) E.icc.setProfile(E.icc.spaceOf(space));
        if (E.renderLayers) E.renderLayers();
        say(`📷 ${s.name} developed: ${got.canvas.width} × ${got.canvas.height}, ${(SPACES.find((x) => x[0] === space) || SPACES[0])[1]}`);
      }
      close();
      return got;
    }
    function close() {
      if (timer) { clearTimeout(timer); timer = null; }
      const el = doc.getElementById("pcRawDlg"); if (el) el.remove();
      if (st) { const id = st.id; st = null; try { win.fetch("/api/imageedit/raw/close", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => {}); } catch (e) { /* gone */ } }
      seq++;
    }
    async function pickAt(x, y) {
      if (!st) return null;
      const s = st;
      try {
        const r = await (await post("/api/imageedit/raw/wb", { id: s.id, x, y }, true)).json();
        if (st !== s) return null;
        set({ wb: "custom", kelvin: r.kelvin, tint: r.tint });
        say(`📷 white balance from that spot: ${r.kelvin} K, tint ${r.tint > 0 ? "+" : ""}${r.tint}`);
        return r;
      } catch (e) { setNote("📷 " + e.message, true); return null; }
    }
    function set(o) {
      if (!st || !o) return;
      Object.assign(st.o, o);
      if (o.kelvin != null || o.tint != null) { if (o.wb == null || o.wb === "custom") st.o.wb = presetOf(st.o.kelvin, st.o.tint); }
      if (o.wb && o.wb !== "custom") {
        const p = WB_PRESETS.find((x) => x[0] === o.wb);
        if (p && p[2]) { st.o.kelvin = p[2]; st.o.tint = p[3]; }
        if (o.wb === "shot") { const sh = st.info.shot || {}; st.o.kelvin = sh.kelvin || st.o.kelvin; st.o.tint = sh.tint || 0; }
      }
      sync(); later();
    }
    function sync() {
      const el = doc.getElementById("pcRawDlg"); if (!el || !st) return;
      const q = (id) => el.querySelector("#" + id), o = st.o;
      q("rawWb").value = o.wb; q("rawK").value = o.kelvin; q("rawKV").textContent = o.kelvin + " K"; q("rawT").value = o.tint; q("rawTV").textContent = (o.tint > 0 ? "+" : "") + o.tint;
      q("rawEv").value = o.ev; q("rawEvV").textContent = (o.ev > 0 ? "+" : "") + (+o.ev).toFixed(2) + " EV";
      q("rawAuto").checked = o.auto !== false; q("rawSoft").checked = o.soft !== false; q("raw16").checked = o.bits16 !== false && !!E.b16; q("raw16").disabled = !E.b16 || (st.asLayer && !E.b16.on());
      q("rawHi").value = o.highlights; q("rawNr").value = o.noise; q("rawDm").value = o.demosaic; q("rawSp").value = o.space;
      const auto = o.wb === "auto"; q("rawK").disabled = auto; q("rawT").disabled = auto;
      q("rawPick").classList.toggle("on", !!st.picking);
    }
    function dialog(thumbUrl) {
      const el = doc.createElement("div"); el.id = "pcRawDlg";
      el.style.cssText = "position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:9000;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:12px;padding:10px;display:flex;gap:10px;max-width:96vw";
      const sel = (id, list, tip) => `<select id="${id}" title="${tip || ""}">${list.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("")}</select>`;
      const row = (label, inner, tip) => `<label style="display:flex;justify-content:space-between;gap:6px;align-items:center" title="${tip || ""}"><span>${label}</span>${inner}</label>`;
      el.innerHTML = `<div style="display:flex;flex-direction:column;gap:4px;align-items:center">
          <canvas id="rawCanvas" width="640" height="420" data-state="empty" style="background:#111;cursor:default;max-width:60vw;height:auto"></canvas>
          <div id="rawMeta" style="color:var(--pc-dim,#999)">${esc(metaLine(st.info))}</div></div>
        <div style="width:270px;display:flex;flex-direction:column;gap:5px">
          <b>📷 Camera Raw — ${esc(st.name)}</b>
          ${row("White balance", sel("rawWb", WB_PRESETS.map((p) => [p[0], p[1]]), "From the RAW data: the camera's own, LibRaw's auto, a named light or your own temperature + tint"))}
          ${row("Temperature", `<input type="range" id="rawK" min="2000" max="12000" step="50" style="width:110px"><b id="rawKV" style="min-width:52px;text-align:right"></b>`, "The light's colour temperature - lower = the picture is made cooler, higher = warmer")}
          ${row("Tint", `<input type="range" id="rawT" min="-150" max="150" step="1" style="width:110px"><b id="rawTV" style="min-width:52px;text-align:right"></b>`, "- green, + magenta")}
          <button type="button" class="ghost" id="rawPick" title="Then click something in the preview that should be grey or white">🎯 Pick a grey in the picture</button>
          ${row("Exposure", `<input type="range" id="rawEv" min="-5" max="5" step="0.05" style="width:110px"><b id="rawEvV" style="min-width:52px;text-align:right"></b>`)}
          <label><input type="checkbox" id="rawAuto"> Auto brightness (the brightest 1 % at white)</label>
          ${row("Highlight recovery", sel("rawHi", HIGHLIGHTS, "Blown highlights: clipped, blended, or rebuilt from the channels that still have detail"))}
          <label><input type="checkbox" id="rawSoft"> Soft highlights (roll off, do not clip)</label>
          <label title="The document keeps 16 bits per channel (Image ▸ Mode) - grading it hard leaves no steps"><input type="checkbox" id="raw16"> 16 bits/channel</label>
          ${row("Noise reduction", sel("rawNr", NOISE))}
          ${row("Detail (demosaic)", sel("rawDm", DEMOSAIC, "How the camera's colour mosaic becomes full colour"))}
          ${row("Colour space", sel("rawSp", SPACES, "The document's profile - the working space (Edit ▸ Color Settings) unless you pick another"))}
          <div id="rawNote" style="min-height:1.2em;color:var(--pc-dim,#999)">Developing…</div>
          <div style="color:var(--pc-dim,#999)">LibRaw on this computer. Then everything in the editor works on it (Filter ▸ Develop for more).</div>
          <div style="display:flex;gap:6px;justify-content:flex-end;margin-top:4px"><button type="button" id="rawOk">${st.asLayer ? "Place as Layer" : "Open"}</button><button type="button" id="rawX">Cancel</button></div>
        </div>`;
      doc.body.appendChild(el);
      const q = (id) => el.querySelector("#" + id), cv = q("rawCanvas");
      if (thumbUrl) {
        const im = new win.Image();
        im.onload = () => { if (!st || cv.dataset.state !== "empty") return; fit(cv, im.naturalWidth, im.naturalHeight); ctx(cv).drawImage(im, 0, 0, cv.width, cv.height); cv.dataset.state = "thumb"; };
        im.src = thumbUrl;
      }
      q("rawWb").onchange = () => set({ wb: q("rawWb").value });
      q("rawK").oninput = () => { st.o.kelvin = +q("rawK").value; st.o.wb = presetOf(st.o.kelvin, st.o.tint); sync(); later(); };
      q("rawT").oninput = () => { st.o.tint = +q("rawT").value; st.o.wb = presetOf(st.o.kelvin, st.o.tint); sync(); later(); };
      q("rawEv").oninput = () => { st.o.ev = +q("rawEv").value; sync(); later(); };
      q("rawAuto").onchange = () => set({ auto: q("rawAuto").checked });
      q("rawSoft").onchange = () => set({ soft: q("rawSoft").checked });
      q("raw16").onchange = () => { st.o.bits16 = q("raw16").checked; };        // only Open uses it - no new preview
      q("rawHi").onchange = () => set({ highlights: q("rawHi").value });
      q("rawNr").onchange = () => set({ noise: q("rawNr").value });
      q("rawDm").onchange = () => set({ demosaic: q("rawDm").value });
      q("rawSp").onchange = () => set({ space: q("rawSp").value });
      q("rawPick").onclick = () => { st.picking = !st.picking; cv.style.cursor = st.picking ? "crosshair" : "default"; sync(); };
      cv.addEventListener("pointerdown", (ev) => {
        if (!st || !st.picking || cv.dataset.state !== "developed") return;
        const r = cv.getBoundingClientRect(); st.picking = false; cv.style.cursor = "default"; sync();
        pickAt((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
      });
      q("rawOk").onclick = () => { apply(); };
      q("rawX").onclick = () => close();
      el.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") close(); if (e.key === "Enter" && e.target.tagName !== "BUTTON") apply(); });
      sync();
    }

    /* ---- where RAW files come in */
    const input = doc.createElement("input"); input.type = "file"; input.accept = RAW_EXT.map((e) => "." + e).join(","); input.style.display = "none"; input.id = "pcRawFile";
    input.onchange = () => { const f = input.files && input.files[0]; input.value = ""; if (f) open(f, false); };
    (E.kx || doc.body).appendChild(input);
    const ief = doc.getElementById("ieFile");
    if (ief) {
      const acc = String(ief.accept || "image/*").split(",").map((x) => x.trim()).filter(Boolean);
      for (const a of [".jxl"].concat(RAW_EXT.map((e) => "." + e))) if (acc.indexOf(a) < 0) acc.push(a);
      ief.accept = acc.join(",");
      ief.addEventListener("change", (e) => {
        const f = ief.files && ief.files[0];
        if (!f || !isRaw(f.name)) return;
        e.stopImmediatePropagation();
        const asLayer = !!ief.dataset.layer; ief.value = "";
        open(f, asLayer);
      }, true);
    }
    const stage = E.stage;
    if (stage) stage.addEventListener("drop", (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && isRaw(f.name)) { e.preventDefault(); e.stopImmediatePropagation(); open(f, false); }
    }, true);
    if (E.ui && E.ui.addCmd) E.ui.addCmd("file.openraw", "📷 Open Camera RAW…", "", () => input.click(), {}, ["File", "file.openpsdproj"]);
    E.raw = { open, apply, close, set, pickAt, preview, state: () => st, isRaw };
  }

  const api = { RAW_EXT, isRaw, WB_PRESETS, DEFAULTS, optsFor, presetOf, shutterText, metaLine, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCRaw = api;
})(typeof window !== "undefined" ? window : globalThis);
