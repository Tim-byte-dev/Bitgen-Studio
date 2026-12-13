/* pcbarcode.js — BARCODES AND QR CODES AS VECTORS (3.103.0), window.PCBarcode.
 *
 * Tim (verbatim): "go with next" - docs/CORELDRAW-GAP.md Round C item 3 (barcodes / QR codes as vectors).
 *
 *   INSERT ▸ BARCODE / QR CODE… (the Layer menu): EAN-13, UPC-A, Code 128 or a QR code, its size (mm), colour, the
 *   numbers under the bars - a vector shape layer (the bars / squares as one path: sharp at any size, real paths in the
 *   PDF) + a type layer for the human-readable digits, in a group named after the code. EAN-13 / UPC-A take 12 / 11
 *   digits and add the check digit (or check the one you typed); Code 128 takes any text (digits in pairs - code set C -
 *   when that is shorter); QR: up to 213 bytes, level M (the server's encoder, routes/barcode.js).
 * 3.361.0 (Tim: "can we put a barcode and qr code generator into image editor" - it was here, under Layer ▸; now easier to find and
 *   more useful): ▥ on the icon bar; a QR code HOLDS a website, a contact card (vCard - 🏢 filled from your saved business details),
 *   Wi-Fi, an email, a phone number or an SMS - the text written for you, its size against the QR's 213 bytes shown as you type;
 *   ⬚ Into the selection (the code fitted into the selected area - e.g. a box's [Barcode] area); □ White behind (a white box under it
 *   so it scans on a dark or busy background).
 * Pure (Node: scripts/test-ie310300.js, test-roster361.js): eanCheck, ean13, upcA, CODE128, code128, runs, QR_TYPES, qrPayload, qrBytes.
 */
(function (root) {
  "use strict";
  /* ---- EAN-13 / UPC-A */
  const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  const R = L.map((p) => p.replace(/./g, (b) => (b === "0" ? "1" : "0"))), G = R.map((p) => p.split("").reverse().join(""));
  const PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
  /** the check digit for the digits before it (EAN / UPC: weights 3 and 1 from the right) */
  function eanCheck(d) { let s = 0; const a = String(d).split("").map(Number); for (let i = a.length - 1, w = 3; i >= 0; i--, w = 4 - w) s += a[i] * w; return (10 - (s % 10)) % 10; }
  /** EAN-13: 12 digits (+ the check digit added) or 13 (the check digit checked) -> {digits, bits (95 modules), guards [[from, to]]} */
  function ean13(text) {
    const t = String(text).replace(/\s/g, "");
    if (!/^\d{12,13}$/.test(t)) throw new Error("EAN-13 takes 12 digits (13 with the check digit)");
    const c = eanCheck(t.slice(0, 12)); if (t.length === 13 && +t[12] !== c) throw new Error(`the check digit should be ${c}`);
    const d = t.slice(0, 12) + c, par = PARITY[+d[0]];
    let bits = "101"; for (let i = 1; i <= 6; i++) bits += (par[i - 1] === "L" ? L : G)[+d[i]];
    bits += "01010"; for (let i = 7; i <= 12; i++) bits += R[+d[i]]; bits += "101";
    return { digits: d, bits, guards: [[0, 3], [45, 50], [92, 95]], kind: "EAN-13" };
  }
  /** UPC-A: 11 digits (+ check) or 12 - an EAN-13 with a leading 0 */
  function upcA(text) {
    const t = String(text).replace(/\s/g, "");
    if (!/^\d{11,12}$/.test(t)) throw new Error("UPC-A takes 11 digits (12 with the check digit)");
    const e = ean13("0" + t); return Object.assign(e, { digits: e.digits.slice(1), kind: "UPC-A", guards: [[0, 10], [45, 50], [85, 95]] });
  }
  /* ---- Code 128 (bar / space widths of the 107 symbols; 106 = stop, 13 modules) */
  const CODE128 = ("212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112").split(" ");
  /** Code 128: text -> {values (start … check, stop), bits} - code set C for all-digit text of even length (4+), else B */
  function code128(text) {
    const t = String(text); if (!t) throw new Error("Code 128 needs some text");
    let vals;
    if (/^\d+$/.test(t) && t.length >= 4 && t.length % 2 === 0) { vals = [105]; for (let i = 0; i < t.length; i += 2) vals.push(+t.slice(i, i + 2)); }
    else { vals = [104]; for (const ch of t) { const c = ch.charCodeAt(0); if (c < 32 || c > 127) throw new Error(`Code 128 can't hold “${ch}”`); vals.push(c - 32); } }
    let sum = vals[0]; for (let i = 1; i < vals.length; i++) sum += vals[i] * i;
    vals.push(sum % 103, 106);
    let bits = "";
    for (const v of vals) CODE128[v].split("").forEach((w, i) => { bits += (i % 2 ? "0" : "1").repeat(+w); });
    return { values: vals, bits, digits: t, kind: "Code 128" };
  }
  /* ---- 3.361.0: what a QR code holds - the standard texts phones understand */
  const QR_TYPES = [["text", "Text / a link as typed"], ["url", "🌐 Website"], ["vcard", "👤 Contact card (vCard)"], ["wifi", "📶 Wi-Fi network"], ["email", "✉ Email"], ["tel", "📞 Phone number"], ["sms", "💬 Text message (SMS)"]];
  const QR_FIELDS = { url: [["url", "Address", "tigerart.com.au"]], vcard: [["name", "Name", "Tim Paul"], ["org", "Company", ""], ["title", "Job title", ""], ["phone", "Phone", ""], ["email", "Email", ""], ["url", "Website", ""], ["address", "Address", ""]],
    wifi: [["ssid", "Network name", ""], ["pass", "Password", ""], ["sec", "Security (WPA / WEP / none)", "WPA"]], email: [["to", "To", ""], ["subject", "Subject", ""], ["body", "Message", ""]], tel: [["phone", "Number", ""]], sms: [["phone", "Number", ""], ["body", "Message", ""]] };
  const vEsc = (v) => String(v || "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
  const wEsc = (v) => String(v || "").replace(/([\\;,:"])/g, "\\$1");
  /** the text a QR code holds for a kind of content (pure) */
  function qrPayload(type, f) {
    const o = f || {}, t = (k) => String(o[k] == null ? "" : o[k]).trim();
    if (type === "url") { const u = t("url"); return !u ? "" : /^[a-z][a-z0-9+.\-]*:/i.test(u) ? u : "https://" + u; }
    if (type === "vcard") {
      const nm = t("name"), parts = nm.split(/\s+/).filter(Boolean), last = parts.length > 1 ? parts.pop() : "", first = parts.join(" ");
      const L = ["BEGIN:VCARD", "VERSION:3.0", `N:${vEsc(last)};${vEsc(first || nm)};;;`, `FN:${vEsc(nm || t("org"))}`];
      if (t("org")) L.push("ORG:" + vEsc(t("org"))); if (t("title")) L.push("TITLE:" + vEsc(t("title"))); if (t("phone")) L.push("TEL;TYPE=WORK,VOICE:" + t("phone").replace(/[^\d+]/g, ""));
      if (t("email")) L.push("EMAIL:" + t("email")); if (t("url")) L.push("URL:" + qrPayload("url", { url: t("url") })); if (t("address")) L.push("ADR;TYPE=WORK:;;" + vEsc(t("address")) + ";;;;");
      L.push("END:VCARD"); return L.join("\n");
    }
    if (type === "wifi") { const sec = /^none|open|nopass$/i.test(t("sec")) ? "nopass" : /^wep$/i.test(t("sec")) ? "WEP" : "WPA"; return t("ssid") ? `WIFI:T:${sec};S:${wEsc(t("ssid"))};${sec === "nopass" ? "" : "P:" + wEsc(t("pass")) + ";"};` : ""; }
    if (type === "email") { const q = [t("subject") && "subject=" + encodeURIComponent(t("subject")), t("body") && "body=" + encodeURIComponent(t("body"))].filter(Boolean).join("&"); return t("to") ? "mailto:" + t("to") + (q ? "?" + q : "") : ""; }
    if (type === "tel") return t("phone") ? "tel:" + t("phone").replace(/[^\d+]/g, "") : "";
    if (type === "sms") return t("phone") ? `SMSTO:${t("phone").replace(/[^\d+]/g, "")}:${t("body")}` : "";
    return t("text");
  }
  /** the bytes a text takes in a QR code (UTF-8) */
  const qrBytes = (s) => (typeof TextEncoder !== "undefined" ? new TextEncoder().encode(String(s || "")).length : Buffer.byteLength(String(s || ""), "utf8"));
  /** the dark runs of a bit string -> [[start, length]] (each bar one rectangle) */
  function runs(bits) { const out = []; let s = -1; for (let i = 0; i <= bits.length; i++) { const on = bits[i] === "1"; if (on && s < 0) s = i; if (!on && s >= 0) { out.push([s, i - s]); s = -1; } } return out; }

  /* ================================ the editor ================================ */
  function install(E) {
    const { S, D, doc, win, say, store } = E;
    const Q = root.PCPath; if (!E.ui || !E.ui.addCmd || !Q || !doc) return;
    const rectSub = (x, y, w, h) => { const s = Q.fromPolygon([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, 0.01, 1); s.op = "add"; return s; };
    /** the code's layers: a vector shape (bars / squares) + the digits as a type layer, grouped; o = {kind, text, mm, color, human} */
    async function make(o) {
      const ppmm = (E.pages && E.pages.current && E.pages.current() && E.pages.current().dpi ? E.pages.current().dpi : 150) / 25.4;
      const W = Math.max(5, +o.mm || 37.3) * ppmm, subs = [];
      let label = "", h, digitsLine = null;
      if (o.kind === "qr") {
        const r = await win.fetch("/api/barcode/qr?text=" + encodeURIComponent(o.text)), j = await r.json();
        if (!r.ok) throw new Error(j.error || "the QR code could not be made");
        const m = W / (j.size + 8);   // 4 modules of quiet zone round it
        j.modules.forEach((row, y) => runs(row).forEach(([x, n]) => subs.push(rectSub((x + 4) * m, (y + 4) * m, n * m, m))));
        h = W; label = "QR code";
      } else {
        const c = o.kind === "upca" ? upcA(o.text) : o.kind === "code128" ? code128(o.text) : ean13(o.text), quiet = c.kind === "Code 128" ? 10 : 11;
        const m = W / (c.bits.length + 2 * quiet), bh = W * (c.kind === "Code 128" ? 0.3 : 0.7), txt = o.human !== false ? 11 * m : 0;
        for (const [x, n] of runs(c.bits)) {
          const guard = c.guards && c.guards.some(([a, b]) => x >= a && x < b);
          subs.push(rectSub((x + quiet) * m, 0, n * m, bh + (guard && txt ? txt * 0.5 : 0)));
        }
        h = bh + txt; label = c.kind + " " + c.digits;
        if (txt) digitsLine = { str: c.kind === "Code 128" ? c.digits : c.digits.replace(/^(\d)(\d{6})(\d{6})$/, "$1  $2  $3").replace(/^(\d)(\d{5})(\d{5})(\d)$/, "$1  $2  $3  $4"), size: Math.max(6, txt * 0.85), y: bh + txt * 0.1, w: W };
      }
      // 3.361.0: into a box (the selection's) - the whole code (quiet zone included) fitted and centred in it; else the page's middle
      const bx = o.box && o.box.w > 4 && o.box.h > 4 ? o.box : null, sc = bx ? Math.min(bx.w / W, bx.h / h) : 1;
      const x0 = bx ? bx.x + (bx.w - W * sc) / 2 : Math.round((S.w - W) / 2), y0 = bx ? bx.y + (bx.h - h * sc) / 2 : Math.round((S.h - h) / 2);
      for (const s of subs) for (const a of s.pts) { a.x = a.x * sc + x0; a.y = a.y * sc + y0; a.ix = a.ix * sc + x0; a.iy = a.iy * sc + y0; a.ox = a.ox * sc + x0; a.oy = a.oy * sc + y0; }
      if (digitsLine && sc !== 1) { digitsLine.size *= sc; digitsLine.y *= sc; digitsLine.w *= sc; }
      const Wd = W * sc;
      let grp = null;
      E.structOp("insert " + label, () => {
        const B = E.makeLayer(label + " - bars", S.w, S.h, "shape");
        B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs }, fill: o.color || "#000000", fillOn: true, strokeOn: false });
        Q.syncShape(B.shape); D.rasterize(B);
        const add = [B];
        if (digitsLine) {
          const T = E.makeLayer(label + " - digits", S.w, S.h, "text");
          T.text = Object.assign({}, D.TEXT_DEFAULT, { str: digitsLine.str, font: "DejaVu Sans Mono, monospace", size: Math.round(digitsLine.size), x: x0 + Wd / 2, y: y0 + digitsLine.y, align: "center", color: o.color || "#000000" });
          D.rasterize(T); add.push(T);
        }
        if (o.white) {   // 3.361.0: a white box under the code (its quiet zone) - it scans on a dark or busy background
          const Wh = E.makeLayer(label + " - white behind", S.w, S.h, "shape");
          Wh.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: Math.round(x0), y: Math.round(y0 - (o.kind === "qr" ? 0 : Wd * 0.04)), w: Math.round(Wd), h: Math.round(h * sc + (o.kind === "qr" ? 0 : Wd * 0.08)), fill: "#ffffff", fillOn: true, strokeOn: false });
          D.rasterize(Wh); add.unshift(Wh);
        }
        S.layers.splice(S.active >= 0 ? S.active + 1 : S.layers.length, 0, ...add);
        grp = E.makeLayer(label, S.w, S.h, "group");
        S.layers = D.group(S.layers, add.map((x) => x.id), grp); S.active = S.layers.indexOf(B);
      });
      E.renderLayersPanel && E.renderLayersPanel();
      say(`${label}: a vector layer (sharp at any size, real paths in the PDF)` + (digitsLine ? " + its digits" : "") + (bx ? " - fitted into the selection" : ""));
      return grp;
    }
    /** the selection's box (sampled every 2 px) | null */
    function selBounds() {
      if (!(S.sel && S.selCount)) return null; let x0 = S.w, y0 = S.h, x1 = -1, y1 = -1;
      for (let y = 0; y < S.h; y += 2) for (let x = 0; x < S.w; x += 2) if (S.sel[y * S.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 2, h: y1 - y0 + 2 };
    }
    function dialog() {
      if (!S.w) return say("open or make a document first");
      const old = doc.getElementById("pcBarDlg"); if (old) old.remove();
      const v = Object.assign({ kind: "ean13", text: "", mm: 37.3, color: "#000000", human: true }, store.get("barcode", {}));
      const d = doc.createElement("div"); d.id = "pcBarDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:9000;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:12px 14px;min-width:320px;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5)";
      const K = [["ean13", "EAN-13 (12 digits)"], ["upca", "UPC-A (11 digits)"], ["code128", "Code 128 (any text)"], ["qr", "QR code (text / a link)"]];
      d.innerHTML = `<div style="font-weight:600;margin-bottom:8px">Barcode / QR code</div>
        <div class="kxrow"><span style="width:60px">Kind</span><select id="bcKind">${K.map(([k, n]) => `<option value="${k}"${k === v.kind ? " selected" : ""}>${n}</option>`).join("")}</select></div>
        <div class="kxrow"><span style="width:60px">Data</span><input id="bcText" value="${String(v.text).replace(/"/g, "&quot;")}" style="flex:1" placeholder="the digits / text / link"></div>
        <div class="kxrow"><span style="width:60px">Width</span><input type="number" id="bcMm" value="${v.mm}" min="5" max="500" step="0.1" style="width:70px"> mm <input type="color" id="bcCol" value="${v.color}" title="The bars' colour (dark on light scans best)"> <label title="The numbers under the bars"><input type="checkbox" id="bcHuman"${v.human ? " checked" : ""}> Digits</label></div>
        <div class="kxrow" id="bcQrRow"><span style="width:60px">QR holds</span><select id="bcQrType">${QR_TYPES.map(([k, n]) => `<option value="${k}"${k === (v.qrType || "text") ? " selected" : ""}>${n}</option>`).join("")}</select> <button type="button" class="ghost" id="bcBiz" title="Fill it from your saved business details (✨ Create ▸ business card / letterhead keeps them)">🏢 My business</button></div>
        <div id="bcQrFields"></div>
        <div class="kxrow"><span id="bcBytes" style="color:#a59c8a"></span></div>
        <div class="kxrow"><label title="Fit the code into the selected area (select the [Barcode] area of a box, a corner of a card …)"><input type="checkbox" id="bcFit"${v.fit === false ? "" : " checked"}> ⬚ Into the selection</label> <label title="A white box under the code - it scans on a dark or busy background"><input type="checkbox" id="bcWhite"${v.white ? " checked" : ""}> □ White behind</label></div>
        <div id="bcErr" style="color:#ff8a8a;min-height:16px"></div>
        <div class="kxrow" style="justify-content:flex-end;gap:6px"><button class="ghost" id="bcCancel">Cancel</button><button id="bcGo">Insert</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => doc.getElementById(id);
      $("bcText").addEventListener("keydown", (e) => e.stopPropagation()); $("bcMm").addEventListener("keydown", (e) => e.stopPropagation());
      const qf = Object.assign({}, v.qrFields || {}); let payload = "";   // the QR's real text (a vCard has line breaks - the one-line box shows ⏎)
      const fields = () => {   // 3.361.0: the QR's fields for what it holds; the text written from them
        const qr = $("bcKind").value === "qr", ty = $("bcQrType").value, F = QR_FIELDS[ty] || [];
        $("bcQrRow").style.display = qr ? "" : "none"; $("bcBiz").style.display = qr && ty !== "text" && ty !== "wifi" ? "" : "none";
        $("bcQrFields").innerHTML = qr ? F.map(([k, n, ph]) => `<div class="kxrow"><span style="width:96px">${n}</span><input data-qf="${k}" style="flex:1" value="${String(qf[ty + "." + k] || "").replace(/"/g, "&quot;")}" placeholder="${ph}"></div>`).join("") : "";
        $("bcQrFields").querySelectorAll("input").forEach((x) => { x.addEventListener("keydown", (e) => e.stopPropagation()); x.addEventListener("input", () => { qf[ty + "." + x.dataset.qf] = x.value; write(); }); });
        $("bcText").readOnly = qr && ty !== "text"; write();
      };
      const write = () => {
        const qr = $("bcKind").value === "qr", ty = $("bcQrType").value;
        if (qr && ty !== "text") { const f = {}; (QR_FIELDS[ty] || []).forEach(([k]) => { f[k] = qf[ty + "." + k] || ""; }); payload = qrPayload(ty, f); $("bcText").value = payload.replace(/\n/g, " ⏎ "); } else payload = $("bcText").value;
        const n = qrBytes(payload); $("bcBytes").textContent = qr ? `${n} / 213 bytes${n > 213 ? " - too much for a QR code here: shorten it" : ""}` : ""; $("bcBytes").style.color = n > 213 ? "#ff8a8a" : "#a59c8a";
      };
      $("bcKind").addEventListener("change", fields); $("bcQrType").addEventListener("change", fields); $("bcText").addEventListener("input", write);
      $("bcBiz").onclick = async () => {
        try { const j = await (await win.fetch("/api/business/profiles")).json(), L = j.profiles || [], p = L.find((x) => x.id === j.last) || L[0]; if (!p) { $("bcErr").textContent = "no saved business details yet (✨ Create ▸ a business card asks for them)"; return; }
          const ty = $("bcQrType").value, map = { name: p.name || p.contact || "", org: p.company || "", title: p.role || p.title || "", phone: p.phone || "", email: p.email || "", url: p.website || p.web || "", address: p.address || "", to: p.email || "" };
          (QR_FIELDS[ty] || []).forEach(([k]) => { if (map[k]) qf[ty + "." + k] = map[k]; }); fields(); $("bcErr").textContent = "";
        } catch (e) { $("bcErr").textContent = "the business details could not be read"; }
      };
      fields();
      const sb = selBounds(); if (!sb) $("bcFit").parentElement.title += " - nothing is selected now: it goes in the middle";
      $("bcCancel").onclick = () => d.remove();
      $("bcGo").onclick = async () => {
        write();
        const o = { kind: $("bcKind").value, text: ($("bcKind").value === "qr" && $("bcQrType").value !== "text" ? payload : $("bcText").value).trim(), mm: +$("bcMm").value || 37.3, color: $("bcCol").value, human: $("bcHuman").checked, qrType: $("bcQrType").value, qrFields: qf, fit: $("bcFit").checked, white: $("bcWhite").checked };
        store.set("barcode", o);
        if (o.kind === "qr" && !o.text) { $("bcErr").textContent = "fill in what the QR code holds"; return; }
        try { await make(Object.assign({}, o, { box: o.fit ? selBounds() : null })); d.remove(); } catch (e) { $("bcErr").textContent = e.message; }
      };
      return d;
    }
    E.ui.addCmd("layer.barcode", "Barcode / QR Code…", "", dialog, { enabled: () => !!S.w });
    const M = E.ui.MENUS.find(([x]) => x === "Layer");
    if (M) M[1].push("layer.barcode");
    E.barcode = { make, dialog, selBounds };
  }

  const api = { eanCheck, ean13, upcA, CODE128, code128, runs, QR_TYPES, QR_FIELDS, qrPayload, qrBytes, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCBarcode = api;
})(typeof window !== "undefined" ? window : globalThis);
