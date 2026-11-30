#!/usr/bin/env node
/* bitGen Studio — 3.45.0: LIGHT / CLARITY / DEHAZE / FILM GRAIN / ADJUST COLORS AS ADJUSTMENT LAYERS + 🎯 ADJUST COLORS
 * ON CANVAS (ext/imageeditdock/filters6.js) - IMAGE-EDITOR-GAP Round 1 item 2.
 * Tim (verbatim): "please do what u can for the ps catchup" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const FX = require(path.join(X, "filters.js")), F5 = require(path.join(X, "filters5.js")), F6 = require(path.join(X, "filters6.js"));
const PD = require(path.join(X, "pcdoc.js"));
F5.register(FX); F6.register(FX, PD); F6.register(FX, PD);
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const img = (w, h, f) => { const s = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y); s.set(v.length === 3 ? [...v, 255] : v, (y * w + x) * 4); } return s; };
const at = (s, w, x, y) => Array.from(s.slice((y * w + x) * 4, (y * w + x) * 4 + 4));
const lum = (p) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// the lists
const ids = ["light", "clarity", "dehaze", "adjustcolors", "filmgrain"];
check("registered once each, in Image ▸ Adjustments (group Adjustments)", ids.every((id) => FX.FILTERS.filter((f) => f.id === id).length === 1 && FX.byId(id).group === "Adjustments"));
const fi = (id) => FX.FILTERS.findIndex((f) => f.id === id);
check("Photoshop-ish order: Light after Exposure, Clarity + Dehaze after Vibrance, Adjust Colors after Hue/Saturation", fi("light") === fi("exposure") + 1 && fi("clarity") === fi("vibrance") + 1 && fi("dehaze") === fi("clarity") + 1 && fi("adjustcolors") === fi("huesat") + 1);
const K = PD.ADJ_KINDS.map((x) => x[0]);
check("adjustment layer kinds: all five, once each, beside their neighbours", ids.every((id) => K.filter((k) => k === id).length === 1) && K.indexOf("light") === K.indexOf("exposure") + 1 && K.indexOf("clarity") === K.indexOf("vibrance") + 1 && K.indexOf("filmgrain") === K.indexOf("threshold") + 1, K);
check("the Develop filter's own Grain (Filter Gallery) is not replaced: Film Grain has its own id", !!FX.byId("filmgrain") && FX.byId("filmgrain").name === "Film Grain");

// neutral = the picture
const W = 48, H = 32, base = img(W, H, (x, y) => [40 + x * 4, 30 + y * 6, 120]);
check("every one at its defaults (grain at 0) = exactly the picture", ["light", "clarity", "dehaze", "adjustcolors"].every((id) => FX.run(id, base, W, H, {}).join() === base.join()) && FX.run("filmgrain", base, W, H, { grain: 0 }).join() === base.join());

// Light = the Develop maths
const ramp = img(64, 1, (x) => [x * 4, x * 4, x * 4]);
const same = (id, p, d) => FX.run(id, ramp, 64, 1, p).join() === F5.develop(ramp, 64, 1, Object.assign(F5.DEV_DEFAULT(), d), { x: 0, y: 0, W: 64, H: 1 }).join();
check("Light = the Develop filter's exposure / contrast / highlights / shadows / whites / blacks", same("light", { exposure: 0.5, contrast: 30, highlights: -40, shadows: 30, whites: 10, blacks: -10 }, { exposure: 0.5, contrast: 30, highlights: -40, shadows: 30, whites: 10, blacks: -10 }));
const lt = FX.run("light", ramp, 64, 1, { exposure: 1 });
check("Light: exposure +1 brightens", at(lt, 64, 20, 0)[0] > at(ramp, 64, 20, 0)[0] + 20, at(lt, 64, 20, 0));
// Clarity: local contrast on an edge
const edge = img(64, 64, (x) => (x < 32 ? [100, 100, 100] : [150, 150, 150]));
const cl = FX.run("clarity", edge, 64, 64, { clarity: 80 });
check("Clarity +: the dark side of an edge darker, the light side lighter (local contrast)", at(cl, 64, 30, 32)[0] < 100 && at(cl, 64, 33, 32)[0] > 150, [at(cl, 64, 30, 32), at(cl, 64, 33, 32)]);
check("Clarity = the Develop maths", FX.run("clarity", edge, 64, 64, { clarity: 40, texture: 20 }).join() === F5.develop(edge, 64, 64, Object.assign(F5.DEV_DEFAULT(), { clarity: 40, texture: 20 }), { x: 0, y: 0, W: 64, H: 64 }).join());
// Dehaze
const haze = img(32, 32, (x, y) => [150 + (x % 8), 160 + (y % 8), 170]);
const dz = FX.run("dehaze", haze, 32, 32, { dehaze: 80 }), dzm = FX.run("dehaze", haze, 32, 32, { dehaze: -60 });
check("Dehaze + darkens a hazy flat picture (the floor lifted away); − adds haze (lighter)", lum(at(dz, 32, 16, 16)) < lum(at(haze, 32, 16, 16)) - 3 && lum(at(dzm, 32, 16, 16)) > lum(at(haze, 32, 16, 16)), [at(dz, 32, 16, 16), at(dzm, 32, 16, 16)]);
// Film Grain
const flat = img(40, 40, () => [128, 128, 128]), gr = FX.run("filmgrain", flat, 40, 40, { grain: 60 });
let dif = 0; for (let i = 0; i < gr.length; i += 4) if (gr[i] !== 128) dif++;
check("Film Grain: noise on a flat grey (most pixels changed), the same every time (no flicker between renders)", dif > 1000 && gr.join() === FX.run("filmgrain", flat, 40, 40, { grain: 60 }).join(), dif);

// Adjust Colors
check("hueWeight: inside the range 1, falls over the feather, 0 beyond; wraps around 0°/360°", F6.hueWeight(10, 0, 60, 30) === 1 && Math.abs(F6.hueWeight(45, 0, 60, 30) - 0.5) < 1e-9 && F6.hueWeight(90, 0, 60, 30) === 0 && F6.hueWeight(350, 0, 60, 30) === 1 && F6.hueWeight(40, 0, 60, 0) === 0);
const mix = img(3, 1, (x) => [[220, 40, 30], [40, 80, 220], [128, 128, 128]][x]);
const desat = FX.run("adjustcolors", mix, 3, 1, { color: "#dd2211", saturation: -100 });
check("Adjust Colors on red, saturation −100: the red goes grey, the blue and the grey are untouched", Math.max(...at(desat, 3, 0, 0).slice(0, 3)) - Math.min(...at(desat, 3, 0, 0).slice(0, 3)) <= 2 && at(desat, 3, 1, 0).join() === at(mix, 3, 1, 0).join() && at(desat, 3, 2, 0).join() === at(mix, 3, 2, 0).join(), [at(desat, 3, 0, 0), at(desat, 3, 1, 0)]);
const hs = FX.run("adjustcolors", mix, 3, 1, { color: "#dd2211", hue: 60 });
check("Adjust Colors hue +60 on red: red turns yellow-ish (more green), alpha kept", at(hs, 3, 0, 0)[1] > 150 && at(hs, 3, 0, 0)[3] === 255, at(hs, 3, 0, 0));
const lit = FX.run("adjustcolors", mix, 3, 1, { color: "#2255dd", lightness: 50 });
check("Adjust Colors lightness +50 on blue: only the blue lightens", lum(at(lit, 3, 1, 0)) > lum(at(mix, 3, 1, 0)) + 20 && at(lit, 3, 0, 0).join() === at(mix, 3, 0, 0).join());
check("dragValue: half a unit per screen pixel, clamped", F6.dragValue(0, 40, -100, 100) === 20 && F6.dragValue(90, 80, -100, 100) === 100 && F6.dragValue(-10, -300, -180, 180) === -160);

// the page wiring
const src = read("ext/imageeditdock/filters6.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
check("ext.json: filters6.js after filters5.js (and pcmeasure.js), before imageedit.js", ext.indexOf("filters6.js") > ext.indexOf("filters5.js") && ext.indexOf("filters6.js") < ext.indexOf("imageedit.js"));
check("installed by the editor; registers into PCDoc's adjustment kinds on load", /IEFilters6\.install\(E\)/.test(ie) && /register\(root\.IEFilters, root\.PCDoc\)/.test(src));
check("🎯 Adjust Colors on Canvas: Image menu command, samples the picture WITHOUT its own layer, drag = saturation / Ctrl hue / Shift lightness, one History step on release, Esc ends",
  /addCmd\("image\.adjcolors"/.test(src) && /L\.visible = false/.test(src) && /ctrlKey \|\| ev\.metaKey \? "hue" : ev\.shiftKey \? "lightness" : "saturation"/.test(src) && /commitLive\("Adjust Colors on canvas"\)/.test(src) && /Escape/.test(src));
check("an Adjust Colors layer active = that one is retargeted; otherwise a new one (newAdjust)", /if \(!isAC\(L\)\) \{ L = E\.newAdjust\("adjustcolors"\)/.test(src));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
