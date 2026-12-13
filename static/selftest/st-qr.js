/* bitGen Studio — static/selftest/st-qr.js (3.365.0): 🔬 the self-test's script for ▥ Barcode / QR (3.361.0 qr-vcard): a contact-card
 * QR fitted into a selection with a white box behind, in a document of its own (closed after). Registered with window.H3SelfTest. */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  ST.register({ version: "3.361.0", id: "qr-vcard", feature: "📅 Staff calendar from a spreadsheet", needs: ["the image editor"], async run(t) {
    const E = await t.editor();
    if (!E.barcode) t.skip("▥ Barcode / QR (pcbarcode.js) is not loaded");
    E.openDoc(1000, 700, "selftest-qr.png", (g) => { g.fillStyle = "#103020"; g.fillRect(0, 0, 1000, 700); });
    const S = E.S, m = new Uint8Array(1000 * 700); for (let y = 400; y < 650; y++) for (let x = 700; x < 950; x++) m[y * 1000 + x] = 255; E.changeSel(m, "sel");
    t.log("a 1000 × 700 picture, a 250 × 250 selection at 700, 400");
    E.barcode.dialog();
    const $ = (i) => document.getElementById(i);
    await t.waitFor(() => $("bcKind"), 5000, "the Barcode / QR dialog");
    t.after(() => { const d = $("bcKind") && $("bcKind").closest("dialog,.kxdlg,.pcdlg"); if (d && d.isConnected) d.remove(); });
    $("bcKind").value = "qr"; $("bcKind").dispatchEvent(new Event("change")); $("bcQrType").value = "vcard"; $("bcQrType").dispatchEvent(new Event("change"));
    const set = (k, v) => { const x = document.querySelector(`#bcQrFields [data-qf="${k}"]`); x.value = v; x.dispatchEvent(new Event("input")); };
    set("name", "Tim Paul"); set("org", "Tiger Art"); set("url", "tigerart.com.au"); set("phone", "0412 345 678");
    const bytes = $("bcBytes").textContent; $("bcFit").checked = true; $("bcWhite").checked = true; $("bcGo").click();
    t.log("QR holds 👤 Contact card: Tim Paul, Tiger Art, tigerart.com.au, 0412 345 678 - " + bytes);
    await t.waitFor(() => S.layers.some((l) => l.name === "QR code"), 8000, "the QR code layer");
    const text = (E.store.get("barcode", {}) || {}).text || "";
    t.check("the vCard is written from the fields (https:// added, the phone's digits)", /^BEGIN:VCARD\nVERSION:3\.0\nN:Paul;Tim;;;\nFN:Tim Paul\nORG:Tiger Art\nTEL;TYPE=WORK,VOICE:0412345678/.test(text) && /URL:https:\/\/tigerart\.com\.au/.test(text), text);
    t.check("the byte counter shows how full the QR is", /\d+ ?\/ ?\d+|bytes/.test(bytes), bytes);
    const G = S.layers.find((l) => l.name === "QR code"), kids = S.layers.filter((l) => G && l.parent === G.id), bars = kids.find((l) => / - bars$/.test(l.name)), wh = kids.find((l) => / - white behind$/.test(l.name));
    const bb = bars && bars.shape;
    t.check("fitted INTO the selection (inside 700, 400 - 950, 650)", bb && bb.x >= 699 && bb.y >= 399 && bb.x + bb.w <= 952 && bb.y + bb.h <= 652, bb && { x: Math.round(bb.x), y: Math.round(bb.y), w: Math.round(bb.w), h: Math.round(bb.h) });
    t.check("a white box behind it, in the same group, under the bars", !!wh && kids.indexOf(wh) < kids.indexOf(bars), kids.map((l) => l.name));
    await t.shot("the contact-card QR in its selection", "editor");
  } });
})();
