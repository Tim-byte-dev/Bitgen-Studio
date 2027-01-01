#!/usr/bin/env node
/* bitGen Studio 3.602.0 - PAINTING IN A BIG DOCUMENT (Tim, 2 Jan 2027: "create a poster for bitgen a1 size. use as many image-editor tools as possible"). With 60 to 120 layers every move of the
 * brush drew every layer again (1.7 s a move here). While a stroke / a move lasts, what is under the layer and what is over it are drawn once and kept (pcdoc.js liveRender). Held here: the
 * picture is the same as without it, only the layer itself is drawn again, and where it cannot be kept it is drawn as before. + a slider with "wheel" in its name is not a landing gear. */
"use strict";
const path = require("path"), D = require(path.join(__dirname, "..", "ext", "imageeditdock", "pcdoc.js")), SL = require(path.join(__dirname, "..", "ext", "pushpulldock", "ppslide.js"));
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
/* a canvas of ONE pixel that really mixes (premultiplied): enough to see that the same picture comes out */
let drawn = [];
class C { constructor(p, name) { this.width = this.height = 1; this.p = p || [0, 0, 0, 0]; this.name = name; }
  getContext() { const c = this; if (!c.g) c.g = { globalAlpha: 1, globalCompositeOperation: "source-over", st: [], save() { this.st.push([this.globalAlpha, this.globalCompositeOperation]); }, restore() { [this.globalAlpha, this.globalCompositeOperation] = this.st.pop(); },
    clearRect() { c.p = [0, 0, 0, 0]; }, drawImage(s) { if (s.name) drawn.push(s.name); const a = this.globalAlpha, q = s.p.map((v) => v * a), b = c.p; if (this.globalCompositeOperation === "multiply") { c.p = [0, 1, 2].map((i) => q[i] * b[i] + q[i] * (1 - b[3]) + b[i] * (1 - q[3])).concat(q[3] + b[3] * (1 - q[3])); } else c.p = q.map((v, i) => v + b[i] * (1 - q[3])); } }; return c.g; } }
const env = (live) => ({ newCanvas: () => new C(), srcFor: (L) => L.canvas, maskSrc: () => null, compositeOf: (b) => (b === "multiply" ? "multiply" : "source-over"), adjust: () => null, live });
const px = (r, g, b, a) => [r * a, g * a, b * a, a], L = (id, c, o) => Object.assign({ id, name: id, type: "pixel", visible: true, opacity: 1, blend: "normal", parent: null, canvas: new C(c, id) }, o || {});
const doc = (o) => ({ w: 1, h: 1, layers: [L("back", px(0.1, 0.2, 0.3, 1)), L("a", px(0.9, 0.1, 0.2, 0.5)), L("b", px(0.2, 0.8, 0.1, 0.4), o && o.b), L("c", px(0.3, 0.3, 0.9, 0.6), { opacity: 0.5 }), L("d", px(1, 1, 0, 0.3), o && o.d), L("e", px(0, 0.5, 0.5, 0.25))] });
const same = (x, y) => x.p.every((v, i) => Math.abs(v - y.p[i]) < 1e-9), run = (d, live) => { drawn = []; const c = D.render(d, env(live)); return { c, n: drawn.slice() }; };
{ const d = doc(), full = run(d), key = {}, one = run(d, { key, id: "b" }), two = run(d, { key, id: "b" });
  check("the first move of a stroke: the same picture", same(full.c, one.c), [full.c.p, one.c.p]); check("the next moves: the same picture, and only the painted layer is drawn again", same(full.c, two.c) && two.n.join() === "b", two.n);
  d.layers[2].canvas.p = px(0.9, 0.9, 0.9, 0.9); check("the painted layer changes: it shows at once", same(run(d).c, run(d, { key, id: "b" }).c)); d.layers[4].visible = false; check("another layer hidden meanwhile: drawn anew", same(run(d).c, run(d, { key, id: "b" }).c));
  const other = run(d, { key: {}, id: "b" }); check("another stroke starts from scratch", other.n.length > 1 && same(run(d).c, other.c), other.n); }
{ const d = doc({ d: { blend: "multiply" } }), key = {}; run(d, { key, id: "b" }); const t = run(d, { key, id: "b" }); check("a layer over it that mixes (multiply): drawn every time, the same picture", same(run(d).c, t.c) && t.n.includes("d") && !t.n.includes("a"), t.n); }
{ const d = doc({ b: { blend: "multiply" } }), key = {}; run(d, { key, id: "b" }); const t = run(d, { key, id: "b" }); check("the painted layer mixes itself: the same picture", same(run(d).c, t.c) && t.n.join() === "b", t.n); }
{ const d = doc(); d.layers.splice(3, 0, L("g", [0, 0, 0, 0], { type: "group", blend: "pass-through" })); d.layers[1].parent = "g"; d.layers[2].parent = "g"; const key = {}; run(d, { key, id: "a" }); const t = run(d, { key, id: "a" });
  check("inside a group: the group is drawn, the rest is kept, the same picture", same(run(d).c, t.c) && !t.n.includes("back") && !t.n.includes("e") && t.n.includes("a"), t.n); }
{ const d = doc({ b: { clip: true } }), key = {}; run(d, { key, id: "b" }); const t = run(d, { key, id: "b" }); check("a clipped layer goes with the one under it", same(run(d).c, t.c) && !t.n.includes("back"), t.n); }
check("🎚 a landing gear is one, a bicycle's wheel, a gear lever and a gearbox are not", ["Landing gear", "Nose gear", "Gear", "Wheels up", "Undercarriage"].every(SL.isGear) && !["Front wheel", "Rear wheel", "Steering wheel", "Gear lever", "Gearbox", "", null].some(SL.isGear));
/* THE PDF / SVG OF A DOCUMENT WITH FRAMES ("keep it in layers and give me the pdf"): what lies in a frame is cut by it, blend modes stay live */
(async () => {
  const X = require(path.join(__dirname, "..", "ext", "imageeditdock", "pcdtpout.js")), PL = require("../static/vendor/pdf-lib.min.js"), zlib = require("zlib"), fs = require("fs");
  const sq = (x, y, w) => [["M", x, y], ["L", x + w, y], ["L", x + w, y + w], ["L", x, y + w], ["Z"]], clip = [{ segs: sq(10, 10, 50), rule: "nonzero" }, { segs: sq(20, 20, 20), rule: "evenodd" }];
  check("clipOps: each frame's path, W / W*, n; y goes up", JSON.stringify(X.clipOps(clip, 1, 100).filter((o) => o[0][0] === "W" || o[0] === "n")) === '[["W"],["n"],["W*"],["n"]]' && X.clipOps(clip, 1, 100)[0].join() === "m,10,90", X.clipOps(clip, 1, 100));
  const vec = (o) => Object.assign({ t: "vec", items: [{ t: "fill", segs: sq(0, 0, 90), color: "#ff0000", alpha: 1, rule: "nonzero" }] }, o), pg = { w: 100, h: 100, k: 1, name: "P", layers: [{ name: "plain", items: [vec()] }, { name: "framed", items: [vec({ clip })] }, { name: "light", items: [vec({ bm: "screen" })] }] };
  const r = await X.buildPdf(PL, [pg], {}), raw = Buffer.from(r.bytes).toString("latin1"), back = await PL.PDFDocument.load(r.bytes);
  const st = [...raw.matchAll(/stream\r?\n([\s\S]*?)endstream/g)].map((m) => { try { return zlib.inflateSync(Buffer.from(m[1], "latin1")).toString("latin1"); } catch { return m[1]; } }).join("\n"), part = st.split("BDC");
  check("PDF: only the framed layer is cut, and every q has its Q", !/\bW\b/.test(part[1]) && /\bW\s+n[\s\S]*W\*\s+n/.test(part[2]) && !/\bW\b/.test(part[3]) && (st.match(/(^|\n)q\b/g) || []).length === (st.match(/(^|\n)Q\b/g) || []).length, part.map((p) => p.slice(0, 200)));
  check("PDF: the blend mode is the layer's own (/BM /Screen) and the page mixes in RGB", /\/BM \/Screen/.test(st + raw) && !!back.getPage(0).node.get(PL.PDFName.of("Group")));
  const svg = X.buildSvg(pg); check("SVG: clip paths and the blend mode, the groups closed", (svg.match(/<clipPath /g) || []).length === 2 && /mix-blend-mode:screen/.test(svg) && (svg.match(/<g[ >]/g) || []).length === (svg.match(/<\/g>/g) || []).length, svg.slice(0, 900));
  const j = X.joinSpread([{ w: 100, h: 100, k: 1, name: "A", layers: [] }, pg]); check("a spread: the frames move with their contents, a spot ink stays", j.layers[1].items[0].clip[0].segs[0][1] === 110 && j.layers[1].items[0].items[0].segs[0][1] === 100 && X.joinSpread([{ w: 1, h: 1, k: 1, name: "A", layers: [] }, { w: 1, h: 1, k: 1, name: "B", layers: [{ name: "s", items: [vec({ spot: { name: "X" } })] }] }]).layers[0].items[0].spot.name === "X");
  const src = fs.readFileSync(path.join(__dirname, "..", "ext", "imageeditdock", "pcdtpout.js"), "utf8"), las = fs.readFileSync(path.join(__dirname, "..", "ext", "imageeditdock", "pclaser.js"), "utf8");
  check("the export walks the layer tree, a gradient goes as colours cut by its path; the laser still gets a gradient shape's outline", /walk\(D\.toTree\(layers\), \[\], \[\]\)/.test(src) && /g\.kind === "grad"/.test(src) && /E\.dtpOut\.vectorOf\(L, S\.w, S\.h\);/.test(las));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
