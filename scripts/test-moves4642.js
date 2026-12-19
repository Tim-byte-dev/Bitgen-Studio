#!/usr/bin/env node
/* 3.464.2 - Tim (19 Dec): "if the character is moving around the same location don't ask if walk, drive or fly, use common sense for
 * distamce travelled". lib/characterPlaces.js step(): "let's go to the kitchen" / "out the back" / a part of the 🌍 location it is at = it just
 * walks over - no "How should we go" and no trip clock; "let's go to the corner shop" (0.6 km in its places.info) = it walks, "to the beach"
 * (12 km) = the car, "to Melbourne" (900 km) = the plane - never a way its places.info says no to; somewhere it does not know = it asks. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const P = require(path.join(ROOT, "lib", "characterPlaces.js"));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "moves4642-"));
try {
  fs.writeFileSync(path.join(dir, "rooms.info"), "# my rooms\nstudio | the converted garage\n");
  fs.writeFileSync(path.join(dir, "places.info"), "# places\ncorner shop | 0.6 km · walk ~7 min\nbeach | 12 km · car ~18 min\nmelbourne | 900 km · car ~10 h\nthe farm | 1.2 km · walk -\n");
  const T0 = Date.parse("2026-12-19T10:00:00Z");
  const go = (t, i, ctx) => { fs.rmSync(path.join(dir, "trip.json"), { force: true }); return P.step(dir, t, T0 + i * 60000, ctx); };
  const k = go("let's go to the kitchen", 0), b = go("lets go out the back", 1), u = go("let's head upstairs", 2), s = go("let's go into the studio", 3);
  check("another part of the same place (kitchen, out the back, its own studio room): it just goes - no question, no trip clock",
    k.moved === "kitchen" && !k.ask && !k.trip && b.moved === "out the back" && !b.ask && s.moved === "studio" && !s.trip && !u.ask, [k, b, u, s]);
  const bar = go("let's go to the bar", 4, { within: ["Entrance", "Dining room", "Bar"] }), deck = go("let's go to the sun deck", 5, { within: ["Sun deck"] });
  check("a part of the 🌍 location it is at (the bar, the sun deck): no question", bar.moved === "bar" && deck.moved === "sun deck" && !deck.ask, [bar, deck]);
  const shop = go("let's go to the corner shop", 6), beach = go("let's go to the beach", 7), mel = go("let's go to melbourne", 8), farm = go("let's go to the farm", 9);
  check("a place it knows: the sensible way - 0.6 km walks, 12 km drives, 900 km flies; the trip clock starts",
    shop.started === "walk" && shop.chose && beach.started === "car" && mel.started === "plane" && shop.trip && shop.trip.mode === "walk", [shop, beach, mel]);
  check("never a way its places.info says no to (the farm: walk - ) -> the car", farm.started === "car", farm);
  const unk = go("let's go to the lighthouse", 10), bare = go("let's go", 11);
  check("somewhere it does not know, or no place at all: it asks how, as before", unk.ask === P.ASK && bare.ask === P.ASK, [unk, bare]);
  const said = go("let's go for a drive to the kitchen", 12);
  check("the way said in the words still wins (a drive)", said.started === "car", said);
  check("destOf: the place after to / into / out to; parts of a sentence cut", P.destOf("let's go into the lounge and watch tv") === "lounge" && P.destOf("let's go to the corner shop for milk") === "corner shop" && P.destOf("hello there") === "");
  const MD = fs.readFileSync(path.join(ROOT, "lib", "characterMind.js"), "utf8");
  check("the mind passes the parts of where it is (a 🌍 location / its home location)", /PL\.step\(dir, text, x\.now, \{ within \}\)/.test(MD));
} catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
