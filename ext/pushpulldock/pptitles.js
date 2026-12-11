/* bitGen Studio — ext/pushpulldock/pptitles.js (3.323.0): 📐 TITLE SHEETS + THE SHEET'S BACKGROUND for the Sketcher's drawings
 * (window.PPTitles / require()). Tim (11 Dec, two pictures): "can you add titlesheets in this format as templates to drawings please.
 * and allow user to change bckground to either color,gradient or texture map with tiling option".
 *
 *   TEMPLATES  strip  - the strip along the bottom (as before 3.323.0; the default)
 *              column - an architect's title column down the right: NOTES, CONSULTANTS, KEY PLAN (a north arrow), REVISIONS (No / Date /
 *                       Description), PROJECT, CLIENT / OWNER, LOCATION, DRAWING NAME, DRAWING NO., then DRAWN BY / CHECKED BY / DATE /
 *                       SCALE / UNITS / SHEET
 *              frame  - an engineering frame: a double border, the block at the bottom right (TITLE, DRAWING NAME, DRAWING NO. | SCALE,
 *                       DRAWN BY | DATE, CHECKED BY | SHEET), the company above it
 *   layout(k, SW, SH) -> {area: {x0, y0, x1, y1}} where the views may go (sheet mm, y down)
 *   draw(k, SW, SH, f) -> the frame + block's svg (f = fields: name, scale, units, projection, date, sheetNo, project, client, location,
 *                       drawingNo, drawnBy, checkedBy, company, notes, consultants, revisions [{no, date, desc}] | "A | date | text" lines)
 *   BACKGROUND bg = {kind: "none" | "color" | "gradient" | "texture", color, c1, c2, angle (0 = left → right, 90 = top → bottom),
 *                    src (a picture's data URL), pw / ph (its pixels), tile (true = repeated), size (a tile's width, mm)}
 *   cleanBg(bg)  bgSvg(bg, SW, SH) -> {defs, body}  gradLine(angle, SW, SH) -> [x0, y0, x1, y1]  tiles(bg, SW, SH) -> [[x, y, w, h]]
 *   With a background (f.panels) the block's cells are white panels (rect.tbp) so the title reads over a background; the .pdf draws the background natively
 *   (ppdrawout.js pdf opt.bg: a colour, an axial shading, the picture as a JPEG tiled or covering), the .dxf and 📄 Plans leave it out.
 * Pure (Node: scripts/test-pp332300.js). The browser part: dialog() - ⚙ Title sheet & background (the 📐 Drawing menu), prefs().
 */
(function (root) {
  "use strict";
  const TEMPLATES = [
    { k: "strip", t: "Strip along the bottom (as before)" },
    { k: "column", t: "Architect's title column (right side)" },
    { k: "frame", t: "Engineering frame (block bottom right)" },
  ];
  const M = 10, TB = 16;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const f3 = (x) => (+x).toFixed(3).replace(/\.?0+$/, "");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** text's width (mm) at size s - Helvetica's average */
  const tw = (s, size, bold) => String(s).length * size * (bold ? 0.6 : 0.55);
  /** a text that fits w (shrunk to at least 60 %, then cut with …) */
  function txt(x, y, s, size, o) {
    o = o || {}; let str = String(s == null ? "" : s), sz = size;
    if (o.w && tw(str, sz, o.bold) > o.w) { sz = Math.max(size * 0.6, o.w / (str.length * (o.bold ? 0.6 : 0.55))); while (str.length > 1 && tw(str, sz, o.bold) > o.w) str = str.slice(0, -2) + "…"; }
    if (!str.trim()) return "";
    const st = "font-size:" + f3(sz) + "px" + (o.bold ? ";font-weight:bold" : "") + (o.grey ? ";fill:#555" : "");
    return '<text x="' + f3(x) + '" y="' + f3(y) + '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : "") + ' style="' + st + '">' + esc(str) + "</text>";
  }
  /** words wrapped to w at size -> lines */
  function wrap(s, w, size) {
    const out = [];
    String(s || "").split(/\r?\n/).forEach((para) => {
      let line = ""; para.split(/\s+/).filter(Boolean).forEach((wd) => { const t = line ? line + " " + wd : wd; if (tw(t, size) > w && line) { out.push(line); line = wd; } else line = t; });
      out.push(line);
    });
    while (out.length && !out[out.length - 1]) out.pop();
    return out;
  }
  const line = (x1, y1, x2, y2, cl) => '<line class="' + (cl || "tbt") + '" x1="' + f3(x1) + '" y1="' + f3(y1) + '" x2="' + f3(x2) + '" y2="' + f3(y2) + '"/>';
  const rect = (x, y, w, h, cl) => '<rect class="' + (cl || "tbk") + '" x="' + f3(x) + '" y="' + f3(y) + '" width="' + f3(w) + '" height="' + f3(h) + '"/>';
  const panel = (x, y, w, h) => '<rect class="tbp" x="' + f3(x) + '" y="' + f3(y) + '" width="' + f3(w) + '" height="' + f3(h) + '" style="fill:#fff;stroke:none"/>';
  /** revisions as rows [{no, date, desc}] (from a list or "A | 2026-12-11 | First issue" lines) */
  const revsOf = (r) => (Array.isArray(r) ? r : String(r || "").split(/\r?\n/).filter((l) => l.trim()).map((l) => { const p = l.split("|").map((x) => x.trim()); return p.length >= 3 ? { no: p[0], date: p[1], desc: p.slice(2).join(" | ") } : { no: "", date: "", desc: l.trim() }; }))
    .filter((x) => x && (x.no || x.date || x.desc)).map((x) => ({ no: String(x.no || ""), date: String(x.date || ""), desc: String(x.desc || "") }));
  const colW = (SW) => clamp(SW * 0.16, 58, 110);
  const frameBlock = (SW, SH) => { const IW = SW - 2 * M, bw = clamp(IW * 0.42, 118, 210), rh = clamp(SH * 0.03, 7.5, 12); return { bw, rh, h: rh * 5, x: SW - M - bw, y: SH - M - rh * 5 }; };

  /* 3.324.0 (Tim: "a checkbox to show the north symbol, allow user to rotate and change the north symbol in the dialog so user can
     customize a little and show accurate north when necessary, but sometimes north may not be needed like for parts"):
     north = {show (undefined = shown on the architect's column only), angle (degrees clockwise from up = where true north is), style} */
  const NORTHS = [["arrow", "Arrow in a circle"], ["half", "Half-filled arrow (architect's)"], ["compass", "Compass star"], ["simple", "Simple arrow"]];
  function cleanNorth(n, tpl) {
    const o = n && typeof n === "object" ? n : {}, a = +o.angle;
    return { show: typeof o.show === "boolean" ? o.show : tpl === "column", angle: Number.isFinite(a) ? Math.round((((a + 180) % 360 + 360) % 360 - 180) * 10) / 10 : 0, style: NORTHS.some((x) => x[0] === o.style) ? o.style : "arrow" };
  }
  /** the north symbol at (cx, cy), radius r, turned by angle (degrees clockwise) - plain lines, circles, filled paths (class nfill) and
   *  an upright "N" past the tip, all turned point by point (the .pdf / .dxf have no transforms) */
  function northSvg(cx, cy, r, nn) {
    const n = cleanNorth(nn), a = n.angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const P = (x, y) => [cx + x * ca - y * sa, cy + x * sa + y * ca], pt = (q) => f3(q[0]) + "," + f3(q[1]);
    const path = (cl, pts) => '<path class="' + cl + '" d="M' + pts.map((q) => pt(P(q[0], q[1]))).join("L") + 'Z"/>';
    const out = [], circ = (rr) => out.push('<circle class="tbt" cx="' + f3(cx) + '" cy="' + f3(cy) + '" r="' + f3(rr) + '"/>');
    let tipR = r * 1.25;
    if (n.style === "arrow") { circ(r); out.push(path("tbt", [[0, -r * 1.25], [-r * 0.38, r * 0.55], [0, r * 0.2], [r * 0.38, r * 0.55]])); }
    else if (n.style === "half") { circ(r); out.push(path("tbt", [[0, -r * 1.2], [-r * 0.42, r * 0.7], [0, r * 0.35], [r * 0.42, r * 0.7]]), path("nfill", [[0, -r * 1.2], [0, r * 0.35], [r * 0.42, r * 0.7]])); tipR = r * 1.2; }
    else if (n.style === "compass") {
      circ(r * 0.6); const k = r * 0.26 / Math.SQRT2, star = [[0, -r], [k, -k], [r, 0], [k, k], [0, r], [-k, k], [-r, 0], [-k, -k]];   // a four-point star
      out.push(path("tbt", star)); [[0, -r], [r, 0], [0, r], [-r, 0]].forEach((q) => { const a0 = P(0, 0), b0 = P(q[0], q[1]); out.push(line(a0[0], a0[1], b0[0], b0[1])); });
      out.push(path("nfill", [[0, -r], [0, 0], [k, -k]]));
      tipR = r;
    } else { const w = r * 0.32; out.push(path("nfill", [[0, -r * 1.1], [-w, -r * 0.35], [-w * 0.3, -r * 0.42], [-w * 0.3, r * 0.9], [w * 0.3, r * 0.9], [w * 0.3, -r * 0.42], [w, -r * 0.35]])); tipR = r * 1.1; }
    const t = P(0, -(tipR + r * 0.48)), sz = r * 0.62;
    out.push('<text x="' + f3(t[0]) + '" y="' + f3(t[1] + sz * 0.36) + '" text-anchor="middle" style="font-size:' + f3(sz) + 'px;font-weight:bold">N</text>');
    return '<g class="north">' + out.join("") + "</g>";
  }
  /** where the views may go */
  function layout(k, SW, SH) {
    if (k === "column") return { area: { x0: M, y0: M, x1: SW - M - colW(SW) - 2, y1: SH - M } };
    if (k === "frame") { const B = frameBlock(SW, SH); return { area: { x0: M + 2, y0: M + 2, x1: SW - M - 2, y1: B.y - 8 } }; }
    return { area: { x0: M, y0: M, x1: SW - M, y1: SH - M - TB } };
  }
  /** the frame and the title block */
  function draw(k, SW, SH, f0) {
    const f = f0 || {}, name = f.name || "Solid", scale = f.scale || "", date = f.date || "", units = f.units || "mm", proj = f.projection || "THIRD-ANGLE PROJECTION";
    if (k === "column") return column(SW, SH, f, name, scale, date, units, proj);
    if (k === "frame") return frame(SW, SH, f, name, scale, date, units, proj);
    // the strip (3.317.0's: places by fractions of its width)
    const ty = SH - M - TB, IW = SW - 2 * M;
    return '<rect x="' + (M - 3) + '" y="' + (M - 3) + '" width="' + (SW - 2 * M + 6) + '" height="' + (SH - 2 * M + 6) + '" fill="none" stroke="#000" stroke-width=".7"/>'
      + '<g class="tb">' + (f.panels ? panel(M, ty, IW, TB) : "") + '<rect x="' + M + '" y="' + ty + '" width="' + IW + '" height="' + TB + '"/>'
      + [[M + 4, name, "big"], [M + IW * 0.425, "SCALE " + scale, ""], [M + IW * 0.5375, "UNITS " + units, ""], [M + IW * 0.6375, IW * 0.2125 < 46 ? "3RD ANGLE" : proj, ""], [M + IW * 0.85, date, ""]]
        .map(([x, t, c]) => '<text x="' + (+x).toFixed(2) + '" y="' + (ty + 10.5) + '"' + (c ? ' class="' + c + '"' : "") + ">" + esc(t) + "</text>").join("")
      + (f.sheetNo ? '<text x="' + (SW - M - 3) + '" y="' + (ty + 5.5) + '" text-anchor="end">' + esc(f.sheetNo) + "</text>" : "")
      + '<text x="' + (SW - M - 3) + '" y="' + (ty + 14.5) + '" text-anchor="end" class="sm">bitGen Studio · Sketcher</text>'
      + (cleanNorth(f.north, "strip").show ? northSvg(M + IW * 0.8, ty + TB / 2 + 1.4, 4.2, f.north) : "") + "</g>";   // 3.324.0: in the strip, before the date
  }
  function column(SW, SH, f, name, scale, date, units, proj) {
    const CW = colW(SW), X = SW - M - CW, Y = M, H = SH - 2 * M, pad = 1.6, L = 1.8, V = clamp(CW / 26, 2.2, 3.2), out = [];
    out.push(rect(M, M, SW - 2 * M, H), f.panels ? panel(X, Y, CW, H) : "", line(X, Y, X, Y + H, "tbk"));
    const fr = [["NOTES", 0.13], ["CONSULTANTS", 0.09], ["KEY PLAN", 0.13], ["REVISIONS", 0.15], ["PROJECT", 0.08], ["CLIENT / OWNER", 0.07], ["LOCATION", 0.07], ["DRAWING NAME", 0.08], ["DRAWING NO.", 0.06], ["", 0.14]];
    let y = Y; const cells = {};
    fr.forEach(([lab, h], i) => { const hh = H * h; cells[lab || "grid"] = { y, h: hh }; if (i) out.push(line(X, y, X + CW, y, "tbk")); y += hh; });
    const head = (lab) => { const c = cells[lab]; out.push(txt(X + pad, c.y + pad + L, lab, L, { bold: true })); out.push(line(X + pad, c.y + pad + L + 0.5, X + pad + tw(lab, L, true), c.y + pad + L + 0.5)); return c; };
    const para = (lab, s) => { const c = head(lab), sz = V * 0.8, ls = wrap(s, CW - 2 * pad, sz), room = Math.max(0, Math.floor((c.h - (pad + L + 2.5)) / (sz * 1.35))); ls.slice(0, room).forEach((l, i) => out.push(txt(X + pad, c.y + pad + L + 2.5 + sz + i * sz * 1.35, l, sz, { w: CW - 2 * pad }))); };
    para("NOTES", f.notes == null ? "ALL DIMENSIONS ARE IN MILLIMETRES. DO NOT SCALE FROM THIS DRAWING." : f.notes);
    para("CONSULTANTS", f.consultants || "");
    { const c = head("KEY PLAN"), nn = cleanNorth(f.north, "column"), r = clamp(c.h * 0.17, 3, 7), cx = X + CW - pad - r * 1.9 - 1.5, cy = c.y + c.h - pad - r * 1.3 - 1.5;   // 3.324.0: the north symbol - shown / turned / its style from the dialog
      if (nn.show) out.push(northSvg(cx, cy, r, nn)); }
    { const c = head("REVISIONS"), top = c.y + pad + L + 1.8, rows = 6, rh = (c.y + c.h - top) / (rows + 1), x1 = X + CW * 0.14, x2 = X + CW * 0.36, sz = Math.min(V * 0.75, rh * 0.62);
      for (let i = 0; i <= rows + 1; i++) out.push(line(X, top + i * rh, X + CW, top + i * rh));
      out.push(line(x1, top, x1, top + (rows + 1) * rh), line(x2, top, x2, top + (rows + 1) * rh));
      [["NO", X + 1], ["DATE", x1 + 1], ["DESCRIPTION", x2 + 1]].forEach(([t, x]) => out.push(txt(x, top + rh * 0.72, t, sz, { bold: true })));
      revsOf(f.revisions).slice(-rows).forEach((rv, i) => { const yy = top + (i + 1) * rh + rh * 0.72; out.push(txt(X + 1, yy, rv.no, sz, { w: x1 - X - 2 }), txt(x1 + 1, yy, rv.date, sz, { w: x2 - x1 - 2 }), txt(x2 + 1, yy, rv.desc, sz, { w: X + CW - x2 - 2 })); }); }
    [["PROJECT", f.project], ["CLIENT / OWNER", f.client], ["LOCATION", f.location]].forEach(([lab, v]) => { const c = head(lab); out.push(txt(X + pad, c.y + c.h - pad - 0.6, v || "", V, { w: CW - 2 * pad })); });
    { const c = head("DRAWING NAME"); out.push(txt(X + pad, c.y + c.h - pad - 0.4, name, V * 1.3, { w: CW - 2 * pad, bold: true })); }
    { const c = head("DRAWING NO."); out.push(txt(X + pad, c.y + c.h - pad - 0.4, f.drawingNo || "", V * 1.1, { w: CW / 2 - pad, bold: true }), txt(X + CW - pad, c.y + c.h - pad - 0.4, f.sheetNo || "", V * 0.8, { anchor: "end", w: CW / 2 - pad })); }
    { const c = cells.grid, rh = c.h / 3, xm = X + CW / 2, grid = [["DRAWN BY", f.drawnBy], ["CHECKED BY", f.checkedBy], ["DATE", date], ["SCALE", scale], ["UNITS", units + " · " + (proj.length > 14 ? "3RD ANGLE" : proj)], ["SHEET", f.sheetNo || "1 OF 1"]];
      out.push(line(X, c.y + rh, X + CW, c.y + rh), line(X, c.y + 2 * rh, X + CW, c.y + 2 * rh), line(xm, c.y, xm, c.y + c.h));
      grid.forEach(([lab, v], i) => { const x = X + (i % 2) * CW / 2, yy = c.y + Math.floor(i / 2) * rh; out.push(txt(x + 1, yy + L + 0.8, lab, L * 0.9, { grey: true }), txt(x + 1, yy + rh - 1.2, String(v || "").replace(/^SHEET /, ""), V * 0.85, { w: CW / 2 - 2 })); }); }
    out.push(txt(X + CW - 1, SH - M - 0.6, "bitGen Studio · Sketcher", 1.4, { anchor: "end", grey: true }));
    return '<g class="tb">' + out.join("") + "</g>";
  }
  function frame(SW, SH, f, name, scale, date, units, proj) {
    const B = frameBlock(SW, SH), out = [], pad = 1.4, L = 1.7, V = clamp(B.rh * 0.42, 2.6, 4.2), xm = B.x + B.bw * 0.6;
    out.push(rect(M - 4, M - 4, SW - 2 * M + 8, SH - 2 * M + 8, "tbk"), rect(M, M, SW - 2 * M, SH - 2 * M, "tbk"));
    out.push(f.panels ? panel(B.x, B.y, B.bw, B.h) : "", rect(B.x, B.y, B.bw, B.h, "tbk"));
    for (let i = 1; i < 5; i++) out.push(line(B.x, B.y + i * B.rh, B.x + B.bw, B.y + i * B.rh, "tbk"));
    out.push(line(xm, B.y + 2 * B.rh, xm, B.y + B.h, "tbk"));
    const cell = (x, y, w, lab, v, o) => out.push(txt(x + pad, y + L + 0.6, lab, L, { grey: true }), txt(x + pad, y + B.rh - pad, v || "", (o && o.size) || V, Object.assign({ w: w - 2 * pad }, o)));
    cell(B.x, B.y, B.bw, "TITLE", f.project || "");
    cell(B.x, B.y + B.rh, B.bw, "DRAWING NAME", name, { bold: true, size: V * 1.15 });
    cell(B.x, B.y + 2 * B.rh, xm - B.x, "DRAWING NO.", f.drawingNo || "", { bold: true });
    cell(xm, B.y + 2 * B.rh, B.x + B.bw - xm, "SCALE", scale);
    cell(B.x, B.y + 3 * B.rh, xm - B.x, "DRAWN BY", f.drawnBy || "");
    cell(xm, B.y + 3 * B.rh, B.x + B.bw - xm, "DATE", date);
    cell(B.x, B.y + 4 * B.rh, xm - B.x, "CHECKED BY", f.checkedBy || "");
    cell(xm, B.y + 4 * B.rh, B.x + B.bw - xm, "SHEET", String(f.sheetNo || "1 OF 1").replace(/^SHEET /, ""));
    out.push(txt(B.x, B.y - 1.6, f.company || "", V * 0.85, { bold: true, w: B.bw * 0.55 }), txt(B.x + B.bw, B.y - 1.6, units + " · " + (proj.length > 24 ? "3RD ANGLE" : proj), L * 1.1, { anchor: "end", grey: true, w: B.bw * 0.44 }));
    out.push(txt(SW - M - 1, SH - M + 3, "bitGen Studio · Sketcher", 1.4, { anchor: "end", grey: true }));
    const nn = cleanNorth(f.north, "frame"); if (nn.show) { const r = clamp(B.h * 0.2, 4, 9); out.push(northSvg(B.x - r * 2 - 4, B.y + B.h / 2 + r * 0.3, r, nn)); }   // 3.324.0: left of the block
    return '<g class="tb">' + out.join("") + "</g>";
  }

  /* ---------------- the background */
  const HEX = /^#[0-9a-f]{6}$/i;
  /** a background as it may be used (anything else = none) */
  function cleanBg(b) {
    const o = b && typeof b === "object" ? b : {}, kind = ["color", "gradient", "texture"].includes(o.kind) ? o.kind : "none";
    const out = { kind, color: HEX.test(o.color || "") ? o.color.toLowerCase() : "#f4f1ea", c1: HEX.test(o.c1 || "") ? o.c1.toLowerCase() : "#ffffff", c2: HEX.test(o.c2 || "") ? o.c2.toLowerCase() : "#dfe7ef",
      angle: Number.isFinite(+o.angle) ? ((+o.angle % 360) + 360) % 360 : 90, tile: o.tile !== false, size: clamp(+o.size || 40, 5, 400), src: "", pw: 0, ph: 0, name: String(o.name || "").slice(0, 80) };
    if (typeof o.src === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(o.src) && +o.pw > 0 && +o.ph > 0) { out.src = o.src; out.pw = +o.pw; out.ph = +o.ph; }
    if (kind === "texture" && !out.src) out.kind = "none";
    return out;
  }
  /** the gradient's line across the sheet for an angle (0 = left → right, 90 = top → bottom; y down) - it spans the whole sheet */
  function gradLine(angle, SW, SH) {
    const a = angle * Math.PI / 180, d = [Math.cos(a), Math.sin(a)], L = Math.abs(SW * d[0]) + Math.abs(SH * d[1]), c = [SW / 2, SH / 2];
    return [c[0] - d[0] * L / 2, c[1] - d[1] * L / 2, c[0] + d[0] * L / 2, c[1] + d[1] * L / 2];
  }
  /** where the picture goes: tiled (size mm wide, its own shape) over the sheet, or one covering it (cut to the sheet) */
  function tiles(bg, SW, SH) {
    const ar = bg.ph / bg.pw;
    if (!bg.tile) { const s = Math.max(SW / bg.pw, SH / bg.ph), w = bg.pw * s, h = bg.ph * s; return [[(SW - w) / 2, (SH - h) / 2, w, h]]; }
    const w = bg.size, h = w * ar, out = [];
    for (let y = 0; y < SH; y += h) for (let x = 0; x < SW; x += w) out.push([x, y, w, h]);
    return out;
  }
  /** the background's svg: defs (a gradient / pattern) + body (the group class="bg", left out by the .pdf / .dxf parser) */
  function bgSvg(b, SW, SH) {
    const bg = cleanBg(b), R = '<rect x="0" y="0" width="' + SW + '" height="' + SH + '" fill="';
    if (bg.kind === "color") return { defs: "", body: '<g class="bg">' + R + bg.color + '"/></g>', bg };
    if (bg.kind === "gradient") { const g = gradLine(bg.angle, SW, SH); return { defs: '<linearGradient id="bgGrad" gradientUnits="userSpaceOnUse" x1="' + f3(g[0]) + '" y1="' + f3(g[1]) + '" x2="' + f3(g[2]) + '" y2="' + f3(g[3]) + '"><stop offset="0" stop-color="' + bg.c1 + '"/><stop offset="1" stop-color="' + bg.c2 + '"/></linearGradient>', body: '<g class="bg">' + R + 'url(#bgGrad)"/></g>', bg }; }
    if (bg.kind === "texture") {
      if (bg.tile) { const w = bg.size, h = w * bg.ph / bg.pw; return { defs: '<pattern id="bgTex" patternUnits="userSpaceOnUse" x="0" y="0" width="' + f3(w) + '" height="' + f3(h) + '"><image href="' + bg.src + '" x="0" y="0" width="' + f3(w) + '" height="' + f3(h) + '" preserveAspectRatio="none"/></pattern>', body: '<g class="bg">' + R + 'url(#bgTex)"/></g>', bg }; }
      return { defs: "", body: '<g class="bg"><image href="' + bg.src + '" x="0" y="0" width="' + SW + '" height="' + SH + '" preserveAspectRatio="xMidYMid slice"/></g>', bg };
    }
    return { defs: "", body: "", bg };
  }
  /** the picture's JPEG bytes from its data URL (for the .pdf) | null when it is not a JPEG */
  function jpegOf(bg) {
    const m = /^data:image\/jpeg;base64,(.+)$/.exec(bg && bg.src || ""); if (!m) return null;
    const bin = typeof atob === "function" ? atob(m[1]) : Buffer.from(m[1], "base64").toString("binary"), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  const FIELDS = [["project", "Project / title"], ["client", "Client / owner"], ["location", "Location"], ["drawingNo", "Drawing no."], ["drawnBy", "Drawn by"], ["checkedBy", "Checked by"], ["company", "Company"]];
  const MODEL_FIELDS = ["project", "client", "location", "drawingNo", "revisions", "north"];   // 3.324.0: + north (a site's own)   // kept per model (its name); the rest for every drawing
  const PAPERS = [["A4", [297, 210]], ["A3", [420, 297]], ["A2", [594, 420]], ["A1", [841, 594]]];
  const api = { TEMPLATES, FIELDS, MODEL_FIELDS, PAPERS, NORTHS, cleanNorth, northSvg, layout, draw, wrap, revsOf, cleanBg, gradLine, tiles, bgSvg, jpegOf, colW, frameBlock };

  /* ================================ the browser ================================ */
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }
  const KEY = "h3.pp.titles", MKEY = (m) => "h3.pp.titles.model:" + String(m || "model").slice(0, 80);
  const read = (k) => { try { return JSON.parse(root.localStorage.getItem(k) || "{}") || {}; } catch (e) { return {}; } };
  const write = (k, v) => { try { root.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const modelName = () => (root.H3PushPull && root.H3PushPull.nameNow ? root.H3PushPull.nameNow() : "model");
  /** the settings for a drawing now: {tpl, paper [w, h], fields, bg} */
  function prefs() {
    const g = read(KEY), m = read(MKEY(modelName())), p = PAPERS.find((x) => x[0] === g.paper) || PAPERS[1];
    const fields = Object.assign({}, g.fields || {}); MODEL_FIELDS.forEach((k) => { if (m[k] != null) fields[k] = m[k]; else delete fields[k]; });
    return { tpl: TEMPLATES.some((t) => t.k === g.tpl) ? g.tpl : "strip", paperName: p[0], paper: p[1].slice(), fields, bg: cleanBg(g.bg) };
  }
  function save(o) {
    const fields = Object.assign({}, o.fields || {}), mf = {};
    MODEL_FIELDS.forEach((k) => { mf[k] = k === "north" ? (fields.north ? cleanNorth(fields.north, o.tpl) : undefined) : fields[k] || ""; delete fields[k]; });
    const ok = write(KEY, { tpl: o.tpl, paper: o.paperName, fields, bg: o.bg }) && write(MKEY(modelName()), mf);
    return ok;
  }
  /** a picture file -> {src (JPEG data URL, 1024 px at most), pw, ph, name} */
  function readPicture(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), im = new root.Image();
      im.onload = () => { const k = Math.min(1, 1024 / Math.max(im.width, im.height)), c = doc.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        ok({ src: c.toDataURL("image/jpeg", 0.88), pw: c.width, ph: c.height, name: file.name }); };
      im.onerror = () => { URL.revokeObjectURL(url); no(new Error("that file is not a picture this browser can open")); };
      im.src = url;
    });
  }
  /** a small preview of a template + background (an <img> of its svg) */
  function previewSvg(tpl, paper, bg, fields) {
    const [SW, SH] = paper, B = bgSvg(bg, SW, SH), A = layout(tpl, SW, SH).area;
    const views = '<rect x="' + f3(A.x0 + 6) + '" y="' + f3(A.y0 + 6) + '" width="' + f3(Math.max(4, A.x1 - A.x0 - 12)) + '" height="' + f3(Math.max(4, A.y1 - A.y0 - 12)) + '" fill="none" stroke="#9ab" stroke-width="1" stroke-dasharray="4 3"/>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + SW + " " + SH + '"><defs>' + B.defs + '</defs><style>.tbk{fill:none;stroke:#000;stroke-width:.7}.tbt{fill:none;stroke:#000;stroke-width:.25}.tb rect{fill:none;stroke:#000;stroke-width:.5}.tb text{font:3.5px sans-serif}.tb .big{font:bold 5px sans-serif}.tb .sm{font:2.5px sans-serif;fill:#555}.nfill{fill:#000;stroke:none}</style><rect width="' + SW + '" height="' + SH + '" fill="#fff"/>'
      + B.body + views + draw(tpl, SW, SH, Object.assign({ panels: B.bg.kind !== "none", name: "Drawing name", scale: "1:2", date: new Date().toISOString().slice(0, 10), sheetNo: "SHEET 1 OF 1" }, fields || {})) + "</svg>";
  }
  /** ⚙ the dialog -> Promise (true = saved) */
  function dialog() {
    const old = doc.getElementById("ppTitlesDlg"); if (old) old.remove();
    const P = prefs(), S = { tpl: P.tpl, paperName: P.paperName, fields: Object.assign({}, P.fields), bg: Object.assign({}, P.bg) };
    const wrapEl = doc.createElement("div"); wrapEl.id = "ppTitlesDlg";
    wrapEl.style.cssText = "position:fixed;inset:0;z-index:10060;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center";
    const box = doc.createElement("div"); box.style.cssText = "background:var(--panel,#222);color:var(--fg,#ddd);border:1px solid var(--line,#555);border-radius:8px;padding:12px 14px;width:min(920px,96vw);max-height:92vh;overflow:auto;font-size:12px;box-shadow:0 10px 40px rgba(0,0,0,.5)";
    wrapEl.appendChild(box);
    const el = (t, css, txt0) => { const e = doc.createElement(t); if (css) e.style.cssText = css; if (txt0 != null) e.textContent = txt0; return e; };
    box.appendChild(el("div", "font-weight:bold;font-size:14px;margin-bottom:8px", "📐 Title sheet & background - for 📐 Drawing (.svg / .pdf / .dxf) and 📄 Plans' solid pages"));
    // templates
    const cards = el("div", "display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px");
    const paint = () => {
      cards.innerHTML = "";
      TEMPLATES.forEach((t) => {
        const c = el("button", "display:flex;flex-direction:column;gap:4px;align-items:stretch;padding:6px;border-radius:6px;cursor:pointer;background:var(--bg2,#2a2a2a);color:inherit;border:2px solid " + (S.tpl === t.k ? "var(--accent,#4a8fe7)" : "var(--line,#444)"));
        c.type = "button"; c.dataset.tpl = t.k; c.className = "pptpl" + (S.tpl === t.k ? " on" : "");
        const img = el("img", "width:100%;background:#fff;border-radius:3px"); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(previewSvg(t.k, (PAPERS.find((p) => p[0] === S.paperName) || PAPERS[1])[1], S.bg, S.fields)); img.alt = t.t;
        c.appendChild(img); c.appendChild(el("span", "", t.t)); c.onclick = () => { S.tpl = t.k; paint(); if (typeof nPaint === "function") nPaint(); }; cards.appendChild(c);
      });
    };
    box.appendChild(cards);
    const grid = el("div", "display:grid;grid-template-columns:1fr 1fr;gap:10px 18px");
    box.appendChild(grid);
    const left = el("div", "display:grid;grid-template-columns:auto 1fr;gap:5px 8px;align-items:center"), right = el("div", "display:grid;grid-template-columns:auto 1fr;gap:5px 8px;align-items:start");
    grid.appendChild(left); grid.appendChild(right);
    const row = (host, lab, input) => { host.appendChild(el("label", "opacity:.85", lab)); host.appendChild(input); return input; };
    const inp = (v, id, ph) => { const i = el("input", "width:100%;box-sizing:border-box"); i.type = "text"; i.id = id; i.value = v || ""; i.dataset.ownkeys = "1"; if (ph) i.placeholder = ph; return i; };
    const paper = el("select"); paper.id = "ppTtlPaper"; paper.dataset.ownkeys = "1"; PAPERS.forEach(([n, s]) => { const o = el("option", "", n + " - " + s[0] + " × " + s[1] + " mm"); o.value = n; paper.appendChild(o); }); paper.value = S.paperName;
    paper.onchange = () => { S.paperName = paper.value; paint(); }; row(left, "Paper (📐 Drawing)", paper);
    FIELDS.forEach(([k, t]) => { const i = row(left, t, inp(S.fields[k], "ppTtl_" + k)); i.oninput = () => { S.fields[k] = i.value; }; i.onchange = paint; });
    const ta = (v, id, rows, ph) => { const t = el("textarea", "width:100%;box-sizing:border-box;resize:vertical;font:inherit"); t.rows = rows; t.id = id; t.value = v || ""; t.dataset.ownkeys = "1"; if (ph) t.placeholder = ph; return t; };
    [["notes", "Notes", 3, "ALL DIMENSIONS ARE IN MILLIMETRES. DO NOT SCALE FROM THIS DRAWING."], ["consultants", "Consultants", 2, ""], ["revisions", "Revisions", 3, "A | 2026-12-11 | First issue"]].forEach(([k, t, n, ph]) => {
      const x = row(right, t, ta(typeof S.fields[k] === "string" ? S.fields[k] : k === "revisions" ? revsOf(S.fields[k]).map((r) => r.no + " | " + r.date + " | " + r.desc).join("\n") : "", "ppTtl_" + k, n, ph));
      x.oninput = () => { S.fields[k] = x.value; }; x.onchange = paint;
    });
    right.appendChild(el("span", "grid-column:1/3;opacity:.65;line-height:1.35", "Project, client, location, drawing no., revisions and the north symbol are kept for this model (" + modelName() + "); the rest for every drawing. Notes / consultants / key plan / revisions show on the architect's column."));
    // 3.324.0: the NORTH SYMBOL - shown or not (a part needs none), its style, where true north is (degrees clockwise from up)
    const nBox = el("div", "grid-column:1/3;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;border:1px solid var(--line,#444);border-radius:6px;padding:6px 8px");
    const nShow = el("input"); nShow.type = "checkbox"; nShow.id = "ppTtlNorth";
    const nStyle = el("select", "width:auto"); nStyle.id = "ppTtlNStyle"; nStyle.dataset.ownkeys = "1"; NORTHS.forEach(([v, t]) => { const o = el("option", "", t); o.value = v; nStyle.appendChild(o); });
    const nAng = el("input", "width:62px"); nAng.type = "number"; nAng.id = "ppTtlNAng"; nAng.min = "-180"; nAng.max = "180"; nAng.step = "1"; nAng.dataset.ownkeys = "1";
    const nRange = el("input", "width:120px"); nRange.type = "range"; nRange.id = "ppTtlNRange"; nRange.min = "-180"; nRange.max = "180"; nRange.step = "1";
    const nPrev = el("img", "width:46px;height:46px;background:#fff;border-radius:4px"); nPrev.alt = "north";
    const N = () => cleanNorth(S.fields.north, S.tpl);
    const nPaint = () => { const n = N(); nShow.checked = n.show; nStyle.value = n.style; nAng.value = String(n.angle); nRange.value = String(n.angle); [nStyle, nAng, nRange].forEach((x) => { x.disabled = !n.show; }); nPrev.style.opacity = n.show ? "1" : ".35";
      nPrev.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -12 24 24"><style>.tbt{fill:none;stroke:#000;stroke-width:.4}.nfill{fill:#000}text{font-family:sans-serif}</style>' + northSvg(0, 1, 6.2, n) + "</svg>"); };
    const nSet = (patch) => { S.fields.north = Object.assign(N(), patch); nPaint(); paint(); };
    nShow.onchange = () => nSet({ show: nShow.checked }); nStyle.onchange = () => nSet({ style: nStyle.value });
    nAng.onchange = () => nSet({ angle: +nAng.value || 0 }); nRange.oninput = () => { S.fields.north = Object.assign(N(), { angle: +nRange.value }); nAng.value = nRange.value; nPaint(); }; nRange.onchange = () => paint();
    const lab2 = el("label", "display:inline-flex;gap:5px;align-items:center"); lab2.appendChild(nShow); lab2.appendChild(el("span", "", "Show the north symbol"));
    [lab2, el("span", "opacity:.85", "Style"), nStyle, el("span", "opacity:.85", "True north °"), nAng, nRange, nPrev, el("span", "flex-basis:100%;opacity:.6", "0 = straight up the sheet; turn it to where north really is (clockwise +). Untick it for parts.")].forEach((x) => nBox.appendChild(x));
    grid.appendChild(nBox);
    // background
    const bgBox = el("fieldset", "grid-column:1/3;border:1px solid var(--line,#444);border-radius:6px;padding:6px 10px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center");
    bgBox.appendChild(el("legend", "padding:0 4px", "Background of the sheet"));
    const kind = el("select", "width:auto;min-width:170px"); kind.id = "ppTtlBg"; kind.dataset.ownkeys = "1"; [["none", "White paper"], ["color", "A colour"], ["gradient", "A gradient"], ["texture", "A picture (texture)"]].forEach(([v, t]) => { const o = el("option", "", t); o.value = v; kind.appendChild(o); });
    const col = el("input"); col.type = "color"; col.id = "ppTtlCol"; col.value = S.bg.color;
    const c1 = el("input"); c1.type = "color"; c1.id = "ppTtlC1"; c1.value = S.bg.c1; const c2 = el("input"); c2.type = "color"; c2.id = "ppTtlC2"; c2.value = S.bg.c2;
    const ang = el("input", "width:64px"); ang.type = "number"; ang.id = "ppTtlAng"; ang.min = "0"; ang.max = "359"; ang.step = "15"; ang.value = String(S.bg.angle); ang.dataset.ownkeys = "1";
    const pick = el("button", "", "Choose picture…"); pick.type = "button"; pick.id = "ppTtlPick"; const file = el("input"); file.type = "file"; file.accept = "image/*"; file.style.display = "none"; file.id = "ppTtlFile";
    const pname = el("span", "opacity:.75;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", S.bg.name || (S.bg.src ? "a picture" : "no picture yet"));
    const tile = el("input"); tile.type = "checkbox"; tile.id = "ppTtlTile"; tile.checked = S.bg.tile !== false; const size = el("input", "width:70px"); size.type = "number"; size.id = "ppTtlSize"; size.min = "5"; size.max = "400"; size.value = String(S.bg.size); size.dataset.ownkeys = "1";
    const grp = (items) => { const s = el("span", "display:inline-flex;gap:6px;align-items:center"); items.forEach((x) => s.appendChild(typeof x === "string" ? el("span", "opacity:.85", x) : x)); return s; };
    const gCol = grp(["Colour", col]), gGrad = grp(["From", c1, "to", c2, "angle °", ang]), gTex = grp([pick, file, pname, tile, "Tile it,", "each", size, "mm wide (off = one picture covering the sheet)"]);
    [kind, gCol, gGrad, gTex].forEach((x) => bgBox.appendChild(x));
    const note = el("span", "flex-basis:100%;opacity:.65", "The title block stays white so it reads. The .pdf and .svg carry the background; a .dxf (CAD) and 📄 Plans leave it out.");
    bgBox.appendChild(note); box.appendChild(bgBox);
    const showBg = () => { kind.value = S.bg.kind; gCol.style.display = S.bg.kind === "color" ? "" : "none"; gGrad.style.display = S.bg.kind === "gradient" ? "" : "none"; gTex.style.display = S.bg.kind === "texture" ? "" : "none"; size.disabled = !tile.checked; };
    kind.onchange = () => { S.bg.kind = kind.value; showBg(); paint(); };   // (a picture not chosen yet = white paper when saved)
    col.oninput = () => { S.bg.color = col.value; paint(); }; c1.oninput = () => { S.bg.c1 = c1.value; paint(); }; c2.oninput = () => { S.bg.c2 = c2.value; paint(); }; ang.onchange = () => { S.bg.angle = +ang.value || 0; paint(); };
    tile.onchange = () => { S.bg.tile = tile.checked; showBg(); paint(); }; size.onchange = () => { S.bg.size = +size.value || 40; paint(); };
    pick.onclick = () => file.click();
    file.onchange = () => { const fl = file.files && file.files[0]; if (!fl) return; readPicture(fl).then((p) => { Object.assign(S.bg, p, { kind: "texture" }); pname.textContent = p.name; showBg(); paint(); }).catch((e) => { pname.textContent = e.message || String(e); }); };
    // buttons
    const btns = el("div", "display:flex;gap:8px;justify-content:flex-end;margin-top:10px"), ok = el("button", "", "Save"), cancel = el("button", "", "Cancel"); ok.type = cancel.type = "button"; ok.id = "ppTtlSave"; cancel.className = "ghost";
    btns.appendChild(cancel); btns.appendChild(ok); box.appendChild(btns);
    showBg(); paint(); nPaint(); doc.body.appendChild(wrapEl);
    return new Promise((res) => {
      const close = (v) => { wrapEl.remove(); doc.removeEventListener("keydown", esc, true); res(v); };
      const esc = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); close(false); } };
      doc.addEventListener("keydown", esc, true);
      cancel.onclick = () => close(false);
      wrapEl.addEventListener("pointerdown", (ev) => { if (ev.target === wrapEl) close(false); });
      ok.onclick = () => { S.bg = cleanBg(S.bg); const done = save(S); if (!done && root.H3PushPull && root.H3PushPull.msg) root.H3PushPull.msg("📐 the sheet's settings could not be kept (the browser's storage is full - a smaller picture helps)"); close(done); };
    });
  }
  root.PPTitles = Object.assign({}, api, { prefs, save, dialog, readPicture, previewSvg });
})(typeof window !== "undefined" ? window : globalThis);
