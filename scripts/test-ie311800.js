#!/usr/bin/env node
/* bitGen Studio 3.118.0: Recolor Artwork (pcrecolor.js) + ✨ palettes from words (lib/paletteAi.js, routes/paletteAi.js).
 * Tim: "then move on to next" (docs/ILLUSTRATOR-GAP.md Round E item 4). */
"use strict";
const fs = require("fs"), path = require("path");
const R = require("../ext/imageeditdock/pcrecolor.js"), P = require("../lib/paletteAi.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
(async () => {
  // colour
  const rt = ["#ff0000", "#3060ff", "#7f7f7f", "#12ab34", "#ffd000"].every((h) => R.hslHex(...R.hexHsl(h)) === h && R.rgbHex(...R.labRgb(...R.rgbLab(...R.hexRgb(h)))) === h);
  check("colour: hex <-> HSL and RGB <-> Lab round-trip exactly", rt);
  check("labDist: black-white ≈ 100, a colour with itself 0", Math.abs(R.labDist(R.rgbLab(0, 0, 0), R.rgbLab(255, 255, 255)) - 100) < 0.5 && R.labDist(R.rgbLab(9, 9, 9), R.rgbLab(9, 9, 9)) === 0);
  // collect
  const layers = [
    { id: 1, type: "shape", shape: { kind: "rect", fill: "#FF0000", fillOn: true, stroke: "#000000", strokeOn: true, fillGrad: { stops: [{ t: 0, c: "#ff0000" }, { t: 1, c: "#0000ff" }] }, appear: [{ k: "base-fill" }, { k: "stroke", c: "#00ff00", g: null }] } },
    { id: 2, type: "shape", shape: { kind: "rect", fill: "#ff0000", fillOn: false, stroke: "#333333", strokeOn: false } },
    { id: 3, type: "text", text: { color: "#000000", appear: [{ k: "fill", c: "#ffd000", g: { c1: "#ffd000", c2: "#ffffff" } }] } },
    { id: 4, type: "shape", shape: { kind: "path", fillOn: false, strokeOn: false }, lpaint: { fills: [{ c: "#123456" }, { c: "#654321", off: true }], edges: [{ c: "#ff0000" }, { c: null }] } },
    { id: 5, type: "fill", fill: { kind: "solid", color: "#abcdef" } }, { id: 6, type: "pixel" }];
  const C = R.collect(layers), get = (h) => C.find((c) => c.hex === h);
  check("collect: fills, outlines, gradient stops, appearance items, type, Live Paint fills / edges, fill layers - grouped, most used first; hidden fills / outlines and dormant fills left out",
    C[0].hex === "#ff0000" && get("#ff0000").count === 3 && get("#000000").count === 2 && get("#00ff00") && get("#ffd000").count === 2 && get("#ffffff") && get("#123456") && !get("#654321") && !get("#333333") && get("#abcdef") && get("#0000ff"), C.map((c) => c.hex + "×" + c.count));
  const refs = get("#ff0000").refs.map((r) => r.id + ":" + r.path.join(".")).sort().join();
  check("…each with where it lives (layer + path)", refs === "1:shape.fill,1:shape.fillGrad.stops.0.c,4:lpaint.edges.0.c", refs);
  const sh3 = R.collect([{ id: 9, type: "shape", shape: { kind: "rect", fill: "#F00", fillOn: true, stroke: "#000", strokeOn: true } }]);
  check("collect: short colours (#f00, #000) count as their long selves", sh3.map((c) => c.hex).sort().join() === "#000000,#ff0000", sh3);
  const L1 = layers[0], old = L1.shape;
  check("setAt: a colour put in place; the layer's top object is a copy (the undo snapshot keeps the old one)", R.setAt(L1, ["shape", "fillGrad", "stops", 1, "c"], "#00ffff") && L1.shape.fillGrad.stops[1].c === "#00ffff" && old.fillGrad.stops[1].c === "#0000ff" && L1.shape !== old);
  // the mapping
  check("adjust: hue +120 turns red to green; lightness -50 = black; nothing = the same colour", R.adjust("#ff0000", { h: 120 }) === "#00ff00" && R.adjust("#ff0000", { l: -50 }) === "#000000" && R.adjust("#ff0000", {}) === "#ff0000");
  const cols = [{ hex: "#ff0000", count: 5 }, { hex: "#ee1111", count: 1 }, { hex: "#0000ff", count: 3 }, { hex: "#1010ee", count: 1 }, { hex: "#00ff00", count: 2 }];
  const r2 = R.reduce(cols, 2), r3 = R.reduce(cols, 3), outs = (m) => new Set([...m.values()]).size;
  check("reduce: 5 colours to 2 / 3 (k-means in Lab, by use): the reds merge, the blues merge; the same answer every time", outs(r2) === 2 && outs(r3) === 3 && r3.get("#ff0000") === r3.get("#ee1111") && r3.get("#0000ff") === r3.get("#1010ee") && JSON.stringify([...R.reduce(cols, 3)]) === JSON.stringify([...r3]), [...r3]);
  check("harmonyHues: complementary 0/180, triad 0/120/240, analogous ±30 from the base", R.harmonyHues(10, "complementary").join() === "10,190" && R.harmonyHues(0, "triad").join() === "0,120,240" && R.harmonyHues(0, "analogous").join() === "330,0,30");
  const hm = R.applyHarmony([{ hex: "#ff0000", count: 3 }, { hex: "#cc4400", count: 1 }, { hex: "#808080", count: 1 }], "complementary");
  check("applyHarmony: the most used colour keeps its hue, the next takes the complement - each keeps its saturation / lightness; grey stays grey", hm.get("#ff0000") === "#ff0000" && Math.round(R.hexHsl(hm.get("#cc4400"))[0]) === 180 && Math.abs(R.hexHsl(hm.get("#cc4400"))[2] - R.hexHsl("#cc4400")[2]) < 0.5 && hm.get("#808080") === "#808080", [...hm]);
  const bl = R.byLightness([{ hex: "#000000" }, { hex: "#ffffff" }, { hex: "#777777" }], ["#ffe0b0", "#200010", "#c04020"]);
  check("byLightness: darkest -> the palette's darkest, lightest -> its lightest, the middle in between", bl.get("#000000") === "#200010" && bl.get("#ffffff") === "#ffe0b0" && bl.get("#777777") === "#c04020", [...bl]);
  check("byLightness: more colours than the palette has = spread over it; one colour = the palette's middle", R.byLightness([{ hex: "#111111" }, { hex: "#222222" }, { hex: "#eeeeee" }], ["#000000", "#ffffff"]).get("#eeeeee") === "#ffffff" && R.byLightness([{ hex: "#123456" }], ["#000000", "#808080", "#ffffff"]).get("#123456") === "#808080");
  const sn = R.snap([{ hex: "#fe0101" }, { hex: "#0a0aff" }], ["#ff0000", "#0000ff", "#00ff00"]);
  check("snap: each colour to the nearest swatch (Lab)", sn.get("#fe0101") === "#ff0000" && sn.get("#0a0aff") === "#0000ff");
  // ✨ palettes from words
  check("cleanHex: #abc, ABCDEF, rgb(), named colours -> #rrggbb; junk -> null", P.cleanHex("#abc") === "#aabbcc" && P.cleanHex("ABCDEF") === "#abcdef" && P.cleanHex("rgb(255, 0, 10)") === "#ff000a" && P.cleanHex("navy") === "#000080" && P.cleanHex("sunset") === null);
  const cp = P.cleanPalettes({ palettes: [{ name: "Dusk", colors: ["#111", "#ff8800", "#ff8800", "rgb(10,20,30)", "#fff"] }, { name: "Bad", colors: ["x"] }, ["#000000", "#ffffff", "#808080"]] }, 3, 4);
  check("cleanPalettes: each cut to n distinct colours; a palette without colours dropped; a bare list taken too", cp.length === 2 && cp[0].colors.join() === "#111111,#ff8800,#0a141e" && cp[1].colors.length === 3 && cp[1].name === "Palette 2", cp);
  let sent = null;
  P.setComplete(async (o) => { sent = o; return { ok: true, text: "Here you go!\n```json\n{\"palettes\": [{\"name\": \"Sea sunset\", \"colors\": [\"#1b1f3b\", \"#5c2a4d\", \"#d1495b\", \"#f79256\", \"#fbd1a2\"]}, {\"name\": \"Calm\", \"colors\": [\"#0b3c5d\", \"#328cc1\", \"#d9b310\", \"#f4e8c1\", \"#ffffff\"]}]}\n```" }; });
  const w = await P.wordsToPalettes({ words: "sunset over the sea", n: 5, count: 4 });
  check("wordsToPalettes: asks the LLM (system + the words, n, count), reads the JSON out of its answer (even in a code fence)", w.palettes.length === 2 && w.palettes[0].name === "Sea sunset" && w.palettes[0].colors.length === 5 && /Make 4 palettes of exactly 5 colours each for: sunset over the sea/.test(sent.messages[1].content) && /ONE JSON object/.test(sent.messages[0].content), w);
  let e1 = null, e2 = null;
  try { await P.wordsToPalettes({ words: " " }); } catch (e) { e1 = e; }
  P.setComplete(async () => ({ ok: true, text: "I like blue." }));
  try { await P.wordsToPalettes({ words: "blue" }); } catch (e) { e2 = e; }
  P.setComplete(async () => ({ ok: false, error: "no model" })); let e3 = null; try { await P.wordsToPalettes({ words: "blue" }); } catch (e) { e3 = e; }
  check("wordsToPalettes: no words = 400 with what to say; an answer without palettes = 502; no LLM = 502 saying why", e1 && e1.status === 400 && e2 && e2.status === 502 && e3 && e3.status === 502 && /no model/.test(e3.message));
  P.setComplete(null);
  check("llmReady: answers {installed} (here: nothing installed)", typeof P.llmReady().installed === "boolean");
  // the wiring
  const rd = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  check("routes: POST /api/palette/words + GET /api/palette/llm, mounted from routes/index.js (server.js untouched)", /app\.post\("\/api\/palette\/words"/.test(rd("routes/paletteAi.js")) && /app\.get\("\/api\/palette\/llm"/.test(rd("routes/paletteAi.js")) && /require\("\.\/paletteAi"\)\.mount\(app\);/.test(rd("routes/index.js")) && !/paletteAi/.test(rd("misc/server.js")));
  check("the Download / Cancel box knows the LLM (static/needinstall.js: llm = the LLM add-on, choose one)", /llm: \{ name: "LLM \(the local language model\)"[\s\S]{0,400}status: "\/api\/palette\/llm", addon: "llm", choose: true \}/.test(rd("static/needinstall.js")));
  const src = rd("ext/imageeditdock/pcrecolor.js");
  check("editor: Edit ▸ 🎨 Recolor Artwork…; ✨ Ask = H3NeedInstall.ensure(\"llm\") + the busy pill; ✔ Apply one undo step", /"edit\.recolor", "🎨 Recolor Artwork…"/.test(src) && /NI\.ensure\("llm"/.test(src) && /H3Busy\.task\("✨ The LLM is making palettes"/.test(src) && /E\.structOp\("recolor artwork"/.test(src));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
