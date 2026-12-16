#!/usr/bin/env node
/* bitGen Studio — 3.418.0 unit tests: 🏠 ACCOMMODATION, 🗺 PLACES (distance + the time each way) and 🚗 "LET'S GO" TRIPS THAT TIME THEM.
 * Tim (16 Dec, verbatim): "add a new tab to character editor for accommodation. and places - like corner shop, distance and time to get
 * there walking, bus,train,car,plane. as the character is told there is something there while going for a drive or walk from it's house ,
 * it remembers how long it took to that point - the timer starts from when the user says lets go for a drive or get in the car or lets go
 * (if user says lets go, reply how, should we drive or walk, for all types of transportation".
 * lib/characterPlaces.js (pure + files), lib/characterMind.js talk (the ask, the trip block, the place learned), lib/characterNotes.js
 * (the Home & places notes, saveNote fills the places), static/charmind.js (cellsOf / detailFrom), static/index.html (the tab). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const P = require(path.join(ROOT, "lib", "characterPlaces.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const N = require(path.join(ROOT, "lib", "characterNotes.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
require(path.join(ROOT, "static", "charmind.js")); const CM = globalThis.H3CharMind;
const NAME = "Places418 Theo Grant", T0 = new Date(2026, 11, 16, 10, 0).getTime(), MIN = 60000;

// ---------- pure ----------
check("fmtMin / parseMin: 5 min, 1 h 20 min, 2 h", P.fmtMin(5) === "5 min" && P.fmtMin(80) === "1 h 20 min" && P.fmtMin(120) === "2 h" && P.parseMin("1 h 20 min") === 80 && P.parseMin("45 min") === 45 && P.parseMin("2h") === 120 && Number.isNaN(P.parseMin("soon")));
const walk5 = P.detailOf(P.fill({ walk: 5, guess: {}, no: {} }));
check("fill: a 5-minute walk = 0.4 km; the car worked out (~); bus / train / plane make no sense that close (-)", walk5 === "0.4 km · walk 5 min · bus - · train - · car ~1 min · plane -", walk5);
const far = P.detailOf(P.fill(P.parseDetail("12 km · car 20 min")));
check("…12 km, a 20-minute drive (timed): walk ~2 h 24 min, bus / train with a wait, no plane", far === "12 km · walk ~2 h 24 min · bus ~44 min · train ~24 min · car 20 min · plane -", far);
check("…far enough to fly: the plane with its check-in", /plane ~\d h/.test(P.detailOf(P.fill({ km: 900, guess: {}, no: {} }))));
const pd = P.parseDetail("0.4 km · walk 5 min · bus - · car ~1 min · on the corner");
check("parseDetail: km, timed / worked out (~) / no (-), the rest kept as a note", pd.km === 0.4 && pd.walk === 5 && !pd.guess.walk && pd.car === 1 && pd.guess.car && pd.no.bus && Number.isNaN(pd.train) && pd.note === "on the corner", pd);
check("startOf: \"let's go for a drive\" / \"get in the car\" = car; walk / bus / train / fly; \"let's go\" alone = ask how; hello = nothing",
  P.startOf("lets go for a drive").mode === "car" && P.startOf("Get in the car!").mode === "car" && P.startOf("let's go for a walk").mode === "walk" && P.startOf("we'll catch the bus").mode === "bus"
  && P.startOf("take the train?").mode === "train" && P.startOf("let's fly to Sydney").mode === "plane" && P.startOf("ok, let's go!").ask === true && P.startOf("hello") === null);
check("modeOf: the answer to how", P.modeOf("let's drive") === "car" && P.modeOf("walk, it's nice out") === "walk" && P.modeOf("the bus") === "bus" && P.modeOf("train") === "train" && P.modeOf("we fly") === "plane" && P.modeOf("whatever") === "");
check("placeOf: \"there's a corner shop here\", \"this is the beach\", \"we're at the Italian bakery on the corner\"; never \"there's nothing\" / \"that's a good idea\"",
  P.placeOf("Look, there is a corner shop here.") === "corner shop" && P.placeOf("this is the beach") === "beach" && P.placeOf("we're at the Italian bakery on the corner") === "italian bakery"
  && P.placeOf("there is nothing here") === "" && P.placeOf("that's the best idea") === "");
check("endOf: we're home / back home / park the car", P.endOf("ok we're home") && P.endOf("back home now") && P.endOf("park the car there") && !P.endOf("there's a park"));
check("the ask: how - walk, drive, bus, train or fly", P.ASK === "How should we go - walk, drive, catch the bus or the train, or fly?");

(async () => {
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", age: 40, pronouns: "he", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Theo" } }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    // the notes: 🏠 Home & places
    const nt = N.notes(NAME);
    check("notes(): 🏠 home = Accommodation + Rooms (3.422.0) + Places (the places table)", nt.notes.filter((n) => n.tab === "home").map((n) => n.label).join() === "Accommodation,Rooms,Places" && nt.notes.find((n) => n.file === "places.info").places === true);
    N.saveNote(NAME, "accommodation.info", { lines: [{ text: "a weatherboard cottage", detail: "Hawthorn, two bedrooms, with his dog" }] });
    const sv = N.saveNote(NAME, "places.info", { lines: [{ text: "train station", detail: "1.2 km" }, { text: "bakery", detail: "walk 8 min" }] });
    check("saveNote(places): the ways not typed are worked out from the km or the timed way", /^1\.2 km · walk ~14 min · bus ~12 min · train - · car ~2 min · plane -$/.test(sv.lines[0].detail) && /^0\.7 km · walk 8 min · bus - · train - · car ~1 min · plane -$/.test(sv.lines[1].detail), sv.lines);

    let calls = 0, seen = null;
    const llm = async (y) => { calls++; seen = y; return { ok: true, text: "Sounds good!" }; };
    const talk = (text, m) => M.talk(core, { name: NAME, text, turns: [], now: new Date(T0 + m * MIN), complete: llm });
    const a = await talk("ok let's go!", 0);
    check("\"let's go\" (no how): it asks how - walk, drive, bus, train or fly - without its LLM", a.ok && a.reply === P.ASK && calls === 0 && a.trip.ask === true, a);
    const b = await talk("let's drive", 1);
    check("…\"let's drive\": the trip starts by car - its LLM is told (TRIP: … set off from home by car)", b.ok && b.trip.started === "car" && b.trip.on === "car" && /TRIP: you and Tim just set off from home by car/.test(seen.messages[0].content), [b.trip, seen.messages[0].content.slice(-300)]);
    check("…and knows where it lives (accommodation.info, \"where you live\") and its places", /\[accommodation\.info - where you live - your home\][\s\S]*weatherboard cottage/.test(seen.messages[0].content) && /\[places\.info - places you know/.test(seen.messages[0].content));
    const c = await talk("look, there's a corner shop here", 8);
    const PI = fs.readFileSync(path.join(dir, "places.info"), "utf8");
    check("7 minutes into the drive: \"there's a corner shop here\" -> places.info: corner shop, car 7 min (timed), 4.7 km, the other ways worked out",
      c.trip.place && c.trip.place.name === "corner shop" && c.trip.place.minutes === 7 && /corner shop \| 4\.7 km · walk ~56 min · bus ~22 min · train ~14 min · car 7 min · plane - \| 2026-12-16/.test(PI), [c.trip, PI]);
    check("…its LLM is told it just learned it (and the place is in its notes this turn)", /JUST LEARNED: there is a corner shop here - 7 min by car from home \(about 4\.7 km\)/.test(seen.messages[0].content) && /corner shop \| 4\.7 km/.test(seen.messages[0].content));
    const d = await talk("we're home!", 15);
    check("\"we're home\": the trip is over (14 min by car - it started a minute in)", d.trip.ended === true && d.trip.on === "" && /TRIP OVER: you are back - you were out 14 min by car/.test(seen.messages[0].content), d.trip);
    // a walk next day: the same shop timed on foot - the drive stays, the walk is timed
    await talk("let's go for a walk", 60 * 24);
    await talk("here's the corner shop", 60 * 24 + 40);
    const PI2 = fs.readFileSync(path.join(dir, "places.info"), "utf8");
    check("a walk next day: the corner shop timed on foot too (40 min) - one line, the km from the latest timing", (PI2.match(/corner shop/g) || []).length === 1 && /corner shop \| 3\.3 km · walk 40 min · bus ~18 min · train ~12 min · car 7 min · plane -/.test(PI2), PI2);
    check("…a trip left running is forgotten after 6 hours", (await talk("there's a library here", 60 * 24 + 40 + 7 * 60)).trip.place === null);
    const e = await talk("let's go to the shops by bus", 60 * 30);
    check("\"let's go … by bus\": started by bus, no question", e.trip.started === "bus" && e.reply === "Sounds good!");

    // ---------- the page (pure + source) ----------
    const cc = CM.cellsOf("0.4 km · walk 5 min · bus - · car ~1 min · plane -");
    check("charmind cellsOf / detailFrom: the table's cells and back (a bare number = minutes)", cc.km === "0.4" && cc.walk === "5 min" && cc.bus === "-" && cc.car === "~1 min" && cc.train === ""
      && CM.detailFrom(Object.assign({}, cc, { train: "12" })) === "0.4 km · walk 5 min · bus - · train 12 min · car ~1 min · plane -");
    const IX = rd("static", "index.html"), CJ = rd("static", "charmind.js");
    check("the character editor: 🏠 Home & places tab (its pane opens the notes - data-mind=home)", /data-chtab="chTabHome"[^>]*>🏠 Home &amp; places</.test(IX) && /<div id="chTabHome" class="chtab" data-mind="home"/.test(IX)
      && /home: "🏠 Home & places"/.test(CJ) && /x\.places \? placeHead\(\)/.test(CJ) && /＋ Add a place/.test(CJ));
  } catch (er) { fail++; console.log("FAIL: crashed " + (er.stack || er)); }
  try { Ch.remove(NAME); } catch (er) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
