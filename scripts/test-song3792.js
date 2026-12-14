#!/usr/bin/env node
/* bitGen Studio 3.379.2: "WRITE A SONG" FILLS THE MUSIC DOCKER, NOT THE 💻 CODE DOCKER (lib/songwriter.js, routes/index.js /api/chat,
 * static/index.html chatApplyReply). Tim (14 Dec): "when i ask the llm to write a song, fill in the audio music inputs, right now it sends
 * it to the code docker". Every reply went to H3CodeDock.take (any ``` block = a file - models fence lyrics), the 💻 code note was added
 * after the song shape, and a reply off the exact TITLE / STYLE / LYRICS shape filled nothing. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const S = require(path.join(ROOT, "lib", "songwriter.js"));
check("the ask: write / make / create / compose / generate a song, write lyrics", ["write a song about rain", "can you make me a song", "compose a song for my wife", "generate a song about the sea", "write lyrics about summer", "Create a song"].every(S.asksForSong));
check("…not: talking about songs, a song file", !S.asksForSong("what is your favourite song?") && !S.asksForSong("play the song again") && !S.asksForSong("the lyrics of that one were sad"));
check("the shape asks for LENGTH (seconds) and says never a code block", /LENGTH: <how many seconds/.test(S.FORMAT_NOTE) && /never put any of it in a code block/.test(S.FORMAT_NOTE));
let s = S.parse("TITLE: Rain on Tin\nSTYLE: folk, acoustic guitar, male voice, 92 BPM\nLENGTH: 150\nLYRICS:\n[verse]\nDrops on the roof\n[chorus]\nRain on tin");
check("the plain shape: title, style, length 150, lyrics", s && s.title === "Rain on Tin" && /folk/.test(s.style) && s.length === 150 && /^\[verse\]/.test(s.lyrics) && /Rain on tin$/.test(s.lyrics), s);
s = S.parse("Here is your song!\n\n**Title:** \"Rain on Tin\"\n**Style:** folk\n**Length:** 2:30\n\n**Lyrics**\n```\n[verse]\nDrops on the roof\n[chorus]\nRain on tin\n```\nEnjoy!");
check("bold labels, a quoted title, 2:30 = 150 s, a LYRICS label with no colon, the lyrics fenced: all read, no fence left", s && s.title === "Rain on Tin" && s.length === 150 && !/```/.test(s.lyrics) && /^\[verse\]/.test(s.lyrics), s);
s = S.parse("```\nTITLE: Sea\nSTYLE: ambient\nLYRICS:\n[verse]\nWaves\n```");
check("the whole answer in one fence: still read", s && s.title === "Sea" && s.lyrics === "[verse]\nWaves", s);
s = S.parse("Sure!\n\n[verse]\nMorning light\n[chorus]\nRise up");
check("no labels at all, but section tags: the lyrics from the first tag (no title - the box keeps its own)", s && s.title === "" && /^\[verse\]\nMorning light/.test(s.lyrics), s);
check("3 min = 180 s; a length out of 5 - 600 s is left out", S.parse("TITLE: a\nLENGTH: 3 minutes\nLYRICS:\n[verse]\nx").length === 180 && S.parse("TITLE: a\nLENGTH: 9000\nLYRICS:\n[verse]\nx").length === undefined);
check("a chat reply with no song in it: null", S.parse("I'd love to help! What should the song be about?") === null);
const R = read("routes", "index.js"), H = read("static", "index.html");
check("the route: no 💻 code note on a song ask; the reply says song_ask", /if \(\(codeOn \|\| ueOn\) && !songAsk\) messages\[0\]\.content \+= require\("\.\.\/lib\/codeNote"\)/.test(R) && /song, web, song_ask: true/.test(R) && /web, song_ask: songAsk \|\| undefined/.test(R));
check("the page: a song (or a song ask) never goes to the Code docker; the Music docker shown on its Song tab; Length filled", /H3CodeDock && j\.reply && !j\.song && !j\.song_ask\)/.test(H) && /toggleDockGone\("musicdock", "tMu"\)/.test(H) && /muTabSel\("song"\)/.test(H) && /\$\("muDur"\)\.value = String\(j\.song\.length\)/.test(H));
check("misc/server.js untouched", !/songwriter|song_ask/.test(read("misc", "server.js")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
