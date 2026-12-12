#!/usr/bin/env node
/* bitGen Studio 3.339.0: holes that show the picture, 🪟 a mosaic of a picture, 💥 shattered glass, 🔫 bullet holes, the FX group
 * (ext/imageeditdock/pcpuzzle.js, pcui.js). Tim: "with the stained glass in image-editor, when a piece is removed show the layer behind
 * it, same with stone wall. could we add a button to input image or vector to stained glass properties, and the stained glass will become
 * a mosaic of that picture, still showing whatever layer is under it ... can we do shattered glass with hole(adjustable) and add bullet
 * holes common items for movie making, we add them to a dropdown in puzzles (change the group to FX". The values, the 💥 cut's geometry,
 * and the wiring. The real run (pixels): scripts/test-fx339-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
check("two new looks, 💥 Shattered glass and 🔫 Bullet holes - the FX ones (the bar's FX dropdown); what a hole shows: the picture / see-through / dark",
  P.FX.shatter && P.FX.bullets && !P.LOOKS.shatter && P.FXLOOKS.join() === "shatter,cobweb,bullets" /* 3.345.0: + 🕸 */ && Object.keys(P.HOLES).join() === "picture,clear,dark");
const hl = (look, hole) => P.norm({ look, hole }).hole;
check("a hole shows the PICTURE by default for glass, stone and 💥 (Tim: \"when it is saved it just looks white\"); 🔫 dark; 🧩 pieces see-through as before",
  hl("glass") === "picture" && hl("stone") === "picture" && hl("shatter") === "picture" && hl("bullets") === "dark" && hl("pieces") === "clear", [hl("glass"), hl("stone"), hl("shatter"), hl("bullets"), hl("pieces")]);
check("...see-through can be chosen everywhere; dark only for bullet holes, the picture not for them; pieces always see-through",
  hl("glass", "clear") === "clear" && hl("stone", "clear") === "clear" && hl("glass", "dark") === "picture" && hl("bullets", "picture") === "dark" && hl("bullets", "clear") === "clear" && hl("pieces", "picture") === "clear");
const n = P.norm({ look: "bullets", holes: [[10, 20, 7, 5], ["x"], [1, 2], [3, 4, 999, 2]], impact: [2, -1], holeSize: 500, bullet: 1, mosaicLayer: "7", mosaicName: "Saint" });
check("the values are kept tidy: holes [x, y, r, seed] (bad ones dropped, r 2..150), the impact 0..1 in the box, the hole 0..80 %, a bullet 3..120 px, the mosaic layer",
  n.holes.length === 2 && n.holes[0].join() === "10,20,7,5" && n.holes[1][2] === 150 && n.impact.join() === "1,0" && n.holeSize === 80 && n.bullet === 3 && n.mosaicLayer === 7 && n.mosaicName === "Saint", n);
const d = P.norm({});
check("...and their defaults: no holes, the impact in the middle, a 12 % hole, a 14 px bullet, no mosaic picture", d.holes.length === 0 && d.impact.join() === "0.5,0.5" && d.holeSize === 12 && d.bullet === 14 && d.mosaicLayer === 0);
const g = P.generate({ look: "shatter", rows: 5, cols: 12, holeSize: 20, box: [0, 0, 400, 300] });
check("💥 the cut: a hole in the middle (piece 0) + rings x cracks of shards (5 rings, 12 cracks = 61 pieces)", g.pieces.length === 61 && g.pieces[0].hole === true && g.pieces.slice(1).every((p) => !p.hole), g.pieces.length);
const area = g.pieces[0].area, r0 = 0.2 * 300 * 0.5;
check("...the hole's size follows Hole % (20 % of the smaller side across = about pi r^2, a jagged circle)", area > Math.PI * r0 * r0 * 0.6 && area < Math.PI * r0 * r0 * 1.3, [area, Math.PI * r0 * r0]);
const cx = g.pieces[0].cx, cy = g.pieces[0].cy;
check("...round the impact point (the middle by default)", Math.abs(cx - 200) < 8 && Math.abs(cy - 150) < 8, [cx, cy]);
const g2 = P.generate({ look: "shatter", rows: 5, cols: 12, holeSize: 20, impact: [0.25, 0.25], box: [0, 0, 400, 300] });
check("...a new impact point moves the break (a new cut)", g2.key !== g.key && Math.abs(g2.pieces[0].cx - 100) < 8 && Math.abs(g2.pieces[0].cy - 75) < 8, [g2.pieces[0].cx, g2.pieces[0].cy]);
check("...every crack is shared by the two shards either side of it (the far ring runs past the layer, cut to it later)", g.edges.every((e) => e.p.length === 2 || (e.p.length === 1 && g.pieces[e.p[0]].r === 5)));
check("...the cracks are crooked (kinks), the same kinks for both shards", g.edges.every((e) => e.segs.length === 4));
const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const tiles = (gg) => { let bad = 0; for (let y = 3; y < 300; y += 9) for (let x = 2; x < 400; x += 9) { const k = gg.pieces.filter((pc) => inPoly(x + 0.31, y + 0.17, pc.poly)).length; if (k !== 1) bad++; } return bad; };
const g5 = P.generate({ look: "shatter", rows: 3, cols: 5, holeSize: 30, impact: [0, 1], box: [0, 0, 400, 300] });
check("...the shards tile the whole layer, no gaps or overlaps (every spot in exactly one), even 5 cracks from a corner", tiles(g) === 0 && tiles(g5) === 0, [tiles(g), tiles(g5)]);
check("...and a click finds a shard (pieceAt)", P.pieceAt(g, 200, 150) === 0 && P.pieceAt(g, 350, 40) > 0);
check("🔫 bullet holes have no pieces (each hole is placed by a click)", P.generate({ look: "bullets", box: [0, 0, 400, 300] }).pieces.length === 0);
const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8"), UI = fs.readFileSync(path.join(IE, "pcui.js"), "utf8");
check("the holes show the picture: glass (its picture layer, else the layer), stone and 💥 fill their holes with it - at full strength (the glass's own Glass % alpha reset)",
  /if \(o\.hole === "picture"\) \{\n      const t = env\.newCanvas\(W, H\), tg = t\.getContext\("2d"\);\n      tg\.drawImage\(pic \|\| content, 0, 0\);/.test(SRC) /* 3.342.0: glass sits on the picture */ && /return fillHoles\(env, stoneContent\(env, gen, o, content, W, H\), gen, o, content, W, H\);/.test(SRC) && /return fillHoles\(env, c, gen, o, content, W, H\);/.test(SRC) && /g\.save\(\); g\.setTransform\(1, 0, 0, 1, 0, 0\); g\.globalAlpha = 1;/.test(SRC));
check("...no light and shade over a hole, the lead stays round it (kept apart from the shading)", /const out = \{ c, x0, y0, lead \};/.test(SRC) && /if \(o\.look !== "pieces" && o\.removed\.length\) \{ tg\.globalCompositeOperation = "destination-out";/.test(SRC) && /if \(r\.lead\)/.test(SRC));
check("🪟 the mosaic: each pane the average colour of the picture laid over the glass (cover-fit, the picture's own bounds), the glass still see-through by Glass %",
  /function mosaicColors\(env, gen, pic\)/.test(SRC) && /const pb = boxOfCanvas\(pic, pic\.width, pic\.height\)/.test(SRC) && /if \(mos\) \{ const cols = mosaicColors\(env, gen, mos\);/.test(SRC) && /image\/svg\+xml,\.svg/.test(SRC) && /btn\("mosaic"/.test(SRC) && /btn\("mosaicoff"/.test(SRC));
check("the bar: the FX dropdown (💥 / 🔫), Hole (what it shows), 💥 Rings / Cracks / Hole % / ◎ Impact point, 🔫 Size + ↺ Clear holes; the 3 look buttons unchanged",
  /data-pzfx="1"/.test(SRC) && /data-pzh="1"/.test(SRC) && /num\("rows", "Rings"/.test(SRC) && /rng\("holeSize", "Hole"/.test(SRC) && /btn\("impact"/.test(SRC) && /rng\("bullet", "Size"/.test(SRC) && /btn\("clearholes"/.test(SRC) && /let h = Object\.entries\(LOOKS\)\.map\(/.test(SRC));
check("clicks: 🔫 a click = a hole (on a hole = take it away), 💥 ◎ then a click = the impact, a click on the hole itself does nothing; busy pills for each",
  /busy\("Making a bullet hole", \(\) => bulletAt\(cur, fx, fy\)\)/.test(SRC) && /busy\("Shattering the glass", \(\) => impactAt\(cur, fx, fy\)\)/.test(SRC) && /function bulletAt\(L, x, y\)/.test(SRC));
check("the holes / impact are the layer's own (not carried to the next layer); E.puzzle has mosaicFromImage / bulletAt / impactAt",
  /delete x\.holes; delete x\.impact;/.test(SRC) && /E\.puzzle = \{ busy, refit, inSelection, textureFromImage, mosaicFromImage, bulletAt, impactAt,/.test(SRC));
check("the G tool group is named FX (Tim: \"change the group to FX\") - the tooltip, the flyout's heading, the shortcuts list; the key stays G",
  /\{ k: "g", name: "FX", tools: \[\["gradient"/.test(UI) && /b\.dataset\.groupName = g\.name/.test(UI) && /hd\.textContent = g\.name/.test(UI) && /\(g\.name \? g\.name \+ ": " : ""\)/.test(UI));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
