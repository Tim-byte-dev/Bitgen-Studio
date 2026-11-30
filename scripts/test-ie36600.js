#!/usr/bin/env node
/* bitGen Studio — 3.66.0: VARIABLE FONTS (IMAGE-EDITOR-GAP Round 3 item 13). The pure parts: lib/fontFiles.js reading a
 * font's fvar (axes with their names, named instances, the table past the bytes read), pick() preferring the variable
 * file; pcvfont.js - a text's axis values (clamped, wght = t.weight, ital from italic), the alias face's descriptors
 * (weight / stretch pinned, variationSettings for what the text sets; none when the browser cannot), the alias name,
 * setAxis / applyInstance / instanceOf; and the wiring (pcdoc's fontCss, pcotype's fontkit variation, the Character
 * panel, the font lists, the exports, the routes, ext.json). Tim: "great, please continue" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const F = require(path.join(ROOT, "lib", "fontFiles.js"));
const V = require(path.join(X, "pcvfont.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/* ---- a tiny sfnt: a name table + an fvar table (wght 100-400-900 "Weight", wdth 75-100-125, a hidden XOPQ, 2 instances) */
function sfnt(tables) {
  // the directory sorted by tag, the tables' bytes in the order given (a real font's fvar can lie anywhere)
  const tags = Object.keys(tables).sort(), n = tags.length, head = Buffer.alloc(12 + 16 * n);
  head.writeUInt32BE(0x00010000, 0); head.writeUInt16BE(n, 4);
  let off = head.length; const parts = [head], at = {};
  for (const t of Object.keys(tables)) { const b = tables[t], pad = Buffer.alloc((4 - (b.length % 4)) % 4); at[t] = off; parts.push(b, pad); off += b.length + pad.length; }
  tags.forEach((t, i) => { const o = 12 + 16 * i; head.write(t, o, "latin1"); head.writeUInt32BE(at[t], o + 8); head.writeUInt32BE(tables[t].length, o + 12); });
  return Buffer.concat(parts);
}
function nameTable(names) {           // {id: string} - Windows Unicode English
  const ids = Object.keys(names).map(Number), recs = Buffer.alloc(12 * ids.length), strs = [];
  let so = 0;
  ids.forEach((id, i) => { const s = Buffer.from(names[id], "utf16le").swap16(); recs.writeUInt16BE(3, i * 12); recs.writeUInt16BE(1, i * 12 + 2); recs.writeUInt16BE(0x409, i * 12 + 4); recs.writeUInt16BE(id, i * 12 + 6); recs.writeUInt16BE(s.length, i * 12 + 8); recs.writeUInt16BE(so, i * 12 + 10); strs.push(s); so += s.length; });
  const h = Buffer.alloc(6); h.writeUInt16BE(0, 0); h.writeUInt16BE(ids.length, 2); h.writeUInt16BE(6 + recs.length, 4);
  return Buffer.concat([h, recs, ...strs]);
}
function fvar(axes, inst) {
  const aSize = 20, iSize = 4 + 4 * axes.length, h = Buffer.alloc(16);
  h.writeUInt16BE(1, 0); h.writeUInt16BE(0, 2); h.writeUInt16BE(16, 4); h.writeUInt16BE(2, 6); h.writeUInt16BE(axes.length, 8); h.writeUInt16BE(aSize, 10); h.writeUInt16BE(inst.length, 12); h.writeUInt16BE(iSize, 14);
  const A = Buffer.alloc(aSize * axes.length);
  axes.forEach((a, i) => { const o = i * aSize; A.write(a.tag, o, "latin1"); A.writeInt32BE(Math.round(a.min * 65536), o + 4); A.writeInt32BE(Math.round(a.def * 65536), o + 8); A.writeInt32BE(Math.round(a.max * 65536), o + 12); A.writeUInt16BE(a.hidden ? 1 : 0, o + 16); A.writeUInt16BE(a.nid, o + 18); });
  const I = Buffer.alloc(iSize * inst.length);
  inst.forEach((s, i) => { const o = i * iSize; I.writeUInt16BE(s.nid, o); s.c.forEach((v, k) => I.writeInt32BE(Math.round(v * 65536), o + 4 + 4 * k)); });
  return Buffer.concat([h, A, I]);
}
const AX = [{ tag: "wght", min: 100, def: 400, max: 900, nid: 256 }, { tag: "wdth", min: 75, def: 100, max: 125, nid: 999 }, { tag: "XOPQ", min: 20, def: 90, max: 175.5, nid: 258, hidden: true }];
const font = sfnt({ name: nameTable({ 1: "Testa", 2: "Regular", 256: "Weight", 258: "Thick stroke", 260: "Condensed Black", 261: "Light" }), fvar: fvar(AX, [{ nid: 260, c: [900, 75, 90] }, { nid: 261, c: [300, 100, 90] }]) });

/* ---- lib/fontFiles.js */
const T = F.tableDir(font);
check("tableDir: the name and fvar tables", T && T.name && T.fvar && T.fvar.len === 16 + 60 + 2 * 16, T);
check("nameOf: a name-table string by its id (Windows English)", F.nameOf(font, 1) === "Testa" && F.nameOf(font, 258) === "Thick stroke" && F.nameOf(font, 777) === "");
const fv = F.readFvar(font);
check("readFvar: three axes with min / default / max, names from the name table (a missing name = the registered one), the hidden flag",
  fv && JSON.stringify(fv.axes) === JSON.stringify([{ tag: "wght", name: "Weight", min: 100, def: 400, max: 900, hidden: false }, { tag: "wdth", name: "Width", min: 75, def: 100, max: 125, hidden: false }, { tag: "XOPQ", name: "Thick stroke", min: 20, def: 90, max: 175.5, hidden: true }]), fv);
check("readFvar: the named instances with their coordinates", fv && JSON.stringify(fv.instances) === JSON.stringify([{ name: "Condensed Black", coords: { wght: 900, wdth: 75, XOPQ: 90 } }, { name: "Light", coords: { wght: 300, wdth: 100, XOPQ: 90 } }]), fv && fv.instances);
const cut = font.subarray(0, T.fvar.off + 8), nd = F.readFvar(cut);
check("readFvar: the fvar table past the bytes read -> {need: {off, len}}; given that table, the same answer", nd && nd.need && nd.need.off === T.fvar.off
  && JSON.stringify(F.readFvar(cut, font.subarray(T.fvar.off, T.fvar.off + T.fvar.len))) === JSON.stringify(fv), nd);
check("readFvar: a font without fvar = null; not a font = null", F.readFvar(sfnt({ name: nameTable({ 1: "Plain" }) })) === null && F.readFvar(Buffer.from("hello world, not a font")) === null);
const list = [{ file: "a/Testa-Bold.ttf", family: "Testa", bold: true, italic: false, weight: 700 }, { file: "a/Testa[wght].ttf", family: "Testa", bold: false, italic: false, weight: 400, axes: [{ tag: "wght" }] }, { file: "a/Testa-Regular.ttf", family: "Testa", bold: false, italic: false, weight: 400 }];
check("pick(..., variable): the variable file of the family (without: the closest static style, as before)", F.pick(list, "Testa", true, false, true).file === "a/Testa[wght].ttf" && F.pick(list, "Testa", true, false).file === "a/Testa-Bold.ttf" && F.pick(list, "Other", false, false, true) === null);

/* ---- pcvfont.js (pure) */
const axes = fv.axes;
check("coordsOf: the defaults; wght from t.weight; an axis clamped to its range", JSON.stringify(V.coordsOf({}, axes)) === JSON.stringify({ wght: 400, wdth: 100, XOPQ: 90 })
  && JSON.stringify(V.coordsOf({ weight: 350, axes: { wdth: 60, XOPQ: 150 } }, axes)) === JSON.stringify({ wght: 350, wdth: 75, XOPQ: 150 }) && V.coordsOf({ weight: 1000 }, axes).wght === 900);
const ital = [{ tag: "wght", min: 100, def: 400, max: 900 }, { tag: "ital", min: 0, def: 0, max: 1 }];
check("coordsOf: italic asked of an upright file with an ital axis -> ital 1 (an italic file: 0)", V.coordsOf({ italic: true }, ital).ital === 1 && V.coordsOf({ italic: true }, ital, true).ital === 0);
const info = { file: "Testa[wght].ttf", italic: false, axes, instances: fv.instances };
const d1 = V.descriptors({ weight: 350, axes: { wdth: 87.5 } }, info, true);
check("descriptors: weight / stretch pin wght / wdth; variationSettings = wght, wdth + the axes the text set (XOPQ left to the font)",
  d1.weight === "350" && d1.stretch === "87.5%" && d1.style === "normal" && d1.variationSettings === '"wght" 350, "wdth" 87.5', d1);
const d2 = V.descriptors({ axes: { XOPQ: 30 } }, info, true), d3 = V.descriptors({ axes: { XOPQ: 30 } }, info, false);
check("descriptors: a font's own axis in variationSettings; a browser that cannot (vsOK false) - weight / stretch only", /"XOPQ" 30/.test(d2.variationSettings) && d3.variationSettings === undefined && d3.weight === "400" && d3.stretch === "100%", { d2, d3 });
check("descriptors: an italic file = style italic", V.descriptors({ italic: true }, Object.assign({}, info, { italic: true })).style === "italic");
check("aliasOf: \"bgvf-\" + 8 hex, the same key = the same alias, another = another", /^bgvf-[0-9a-f]{8}$/.test(V.aliasOf("a")) && V.aliasOf("a|b") === V.aliasOf("a|b") && V.aliasOf("a|b") !== V.aliasOf("a|c"));
const t = { weight: 400 };
V.setAxis(t, "wght", 612.4, axes); V.setAxis(t, "wdth", 80, axes); V.setAxis(t, "XOPQ", 500, axes);
check("setAxis: wght -> t.weight (whole); another axis -> t.axes, clamped", t.weight === 612 && t.axes.wdth === 80 && t.axes.XOPQ === 175.5, t);
V.setAxis(t, "wdth", 100, axes); V.setAxis(t, "XOPQ", 90, axes);
check("setAxis: an axis back at its default leaves t.axes (none left = no t.axes)", !("axes" in t), t);
const u = { weight: 400, axes: { XOPQ: 33 } };
V.applyInstance(u, fv.instances[0], axes);
check("applyInstance: the instance's coordinates (weight 900, wdth 75; XOPQ at its default = not kept)", u.weight === 900 && JSON.stringify(u.axes) === JSON.stringify({ wdth: 75 }), u);
check("instanceOf: the named instance the text is on, \"\" when none", V.instanceOf(u, info) === "Condensed Black" && V.instanceOf({ weight: 300 }, info) === "Light" && V.instanceOf({ weight: 310 }, info) === "");
check("KNOWN_GENERIC: generic families are never asked about", V.KNOWN_GENERIC.has("sans-serif") && V.KNOWN_GENERIC.has("serif") && !V.KNOWN_GENERIC.has("Roboto"));

/* ---- the wiring */
const doc = read("ext/imageeditdock/pcdoc.js"), ot = read("ext/imageeditdock/pcotype.js"), ty = read("ext/imageeditdock/pctype.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json"));
check("pcdoc fontCss: the alias family first when PCVFont has one for the text", /const V = root\.PCVFont, a = V && V\.alias \? V\.alias\(t\) : null;/.test(doc) && /\$\{a \? `"\$\{a\}", ` : ""\}/.test(doc));
check("pcotype: fontFor gives fontkit's variation (PCVFont.instance); the variable file asked for", /root\.PCVFont\.instance\(f, t\)/.test(ot) && /&variable=1`/.test(ot));
check("pctype: Character ▸ Variable (varRow / bindVar - one undo step per drag), styles carry axes", /function varRow\(t\)/.test(ty) && /function bindVar\(box0\)/.test(ty) && /"ot", "axes"\]/.test(ty) && /varDrag = null;/.test(ty));
check("ext.json: pcvfont.js after pc16.js (before imageedit.js); imageedit.js installs it", ext.scripts.indexOf("pcvfont.js") === ext.scripts.indexOf("pc16.js") + 1 && ext.scripts.indexOf("pcvfont.js") < ext.scripts.indexOf("imageedit.js") && /win\.PCVFont\.install\(E\)/.test(ie));
check("fontlist.js: variable families marked \"(variable)\" (value kept), isVariable", /function isVariable\(f\)/.test(read("static/fontlist.js")) && /o\.setAttribute\("value", o\.value\)/.test(read("static/fontlist.js")));
check("routes/fonts.js: GET /api/fonts says variable, GET /api/fonts/axes, file?variable=1", /variable: fontFiles\.variableFamilies\(\)/.test(read("routes/fonts.js")) && /\/api\/fonts\/axes/.test(read("routes/fonts.js")) && /variable: q\.variable === "1"/.test(read("routes/fonts.js")));
check("PDF / SVG exports: a variable font off its default goes out as a picture", /PCVFont\.varied\(L\.text\)/.test(read("ext/imageeditdock/pcpdf.js")) && /PCVFont\.varied\(L\.text\)/.test(read("ext/imageeditdock/pcdtpout.js")));
check("server.js untouched by this release (no fonts route in it)", !/fonts\/axes/.test(read("misc/server.js")));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
