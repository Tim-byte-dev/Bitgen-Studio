#!/usr/bin/env node
/* bitGen Studio 3.268.0 - the Edit Booth's 🎛 KEY MAP: ext/synthdock/synthmap.js's rules (MIDI read, what 🎓 learns, which line a message
 * is, press / release, the words, the saved maps cleaned with the two built-in keyboards, the keyboard picked by the input's name,
 * ⇶ samples onto keys, the actions), lib/synthMaps.js (one file, kept whole), routes/synth.js /api/synth/maps, synthdock.js hands
 * every message to it first; the 🎹 sketch passes SysEx / song position / select through and names its session for the booth. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const M = require("../ext/synthdock/synthmap.js"), SM = require("../lib/synthMaps.js"), PR = require("../lib/boardProfiles.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const P = (a) => M.parse(Uint8Array.from(a));
check("parse: note on (ch 10), on with velocity 0 = off, off, CC, program, pitch bend, SysEx (its bytes), Start / Continue / Stop; clock / active sensing = ticks",
  JSON.stringify(P([0x99, 36, 100])) === '{"t":"on","ch":10,"n":36,"v":100}' && P([0x90, 60, 0]).t === "off" && P([0x80, 60, 40]).t === "off" && JSON.stringify(P([0xb0, 20, 127])) === '{"t":"cc","ch":1,"n":20,"v":127}'
  && P([0xc2, 5]).t === "pc" && P([0xc2, 5]).ch === 3 && P([0xe0, 0, 64]).t === "bend" && P([0xe0, 0, 64]).v === 8192 && P([0xf0, 0x47, 0x7f, 0x10, 0xf7]).n === "f0 47 7f 10 f7"
  && P([0xfa]).t === "rt" && P([0xfb]).n === 251 && P([0xfc]).t === "rt" && P([0xf8]).t === "tick" && P([0xfe]).t === "tick" && M.parse([]) === null);
check("🎓 learns a press only: a note on, a CC going up, a program, SysEx, Start / Stop - not a note off, a CC at 0, pitch bend, clock",
  M.srcOf(P([0x90, 60, 90])).t === "note" && M.srcOf(P([0xb0, 20, 127])).t === "cc" && M.srcOf(P([0xc0, 3])).t === "pc" && M.srcOf(P([0xf0, 1, 2, 0xf7])).t === "sx" && M.srcOf(P([0xfc])).n === 252
  && [P([0x80, 60, 0]), P([0xb0, 20, 0]), P([0xe0, 1, 64]), P([0xf8])].every((e) => M.srcOf(e) === null));
const note60 = { t: "note", ch: 0, n: 60 }, cc20 = { t: "cc", ch: 2, n: 20 };
check("matches: a note line takes its on and its off, any channel (ch 0) or only its own; a CC line its CC on its channel; SysEx byte for byte",
  M.matches(note60, P([0x90, 60, 9])) && M.matches(note60, P([0x85, 60, 0])) && !M.matches(note60, P([0x90, 61, 9])) && M.matches({ t: "note", ch: 10, n: 36 }, P([0x99, 36, 9])) && !M.matches({ t: "note", ch: 10, n: 36 }, P([0x90, 36, 9]))
  && M.matches(cc20, P([0xb1, 20, 127])) && !M.matches(cc20, P([0xb0, 20, 127])) && M.matches({ t: "sx", ch: 0, n: "f0 01 f7" }, P([0xf0, 1, 0xf7])) && !M.matches({ t: "sx", ch: 0, n: "f0 01 f7" }, P([0xf0, 2, 0xf7])));
check("edge: a note = press on / release off; a CC = press when it goes up past half, release when it comes down, nothing while it stays; program / SysEx / Start = press",
  M.edge(note60, P([0x90, 60, 9])) === "press" && M.edge(note60, P([0x80, 60, 0])) === "release" && M.edge(cc20, P([0xb1, 20, 127]), 0) === "press" && M.edge(cc20, P([0xb1, 20, 100]), 127) === null
  && M.edge(cc20, P([0xb1, 20, 0]), 127) === "release" && M.edge(cc20, P([0xb1, 20, 10]), 0) === null && M.edge({ t: "rt", ch: 0, n: 250 }, P([0xfa])) === "press");
check("describe: 🎹 C4 (note 60), 🎚 CC 20 · ch 2, 🔢 program 3, ⏯ Stop, 🧾 SysEx; noteName 36 = C2, 61 = C#4",
  M.describe(note60) === "🎹 C4 (note 60)" && M.describe(cc20) === "🎚 CC 20 · ch 2" && M.describe({ t: "pc", ch: 0, n: 3 }) === "🔢 program 3" && M.describe({ t: "rt", ch: 0, n: 252 }) === "⏯ Stop"
  && /^🧾 SysEx f0 47/.test(M.describe({ t: "sx", ch: 0, n: "f0 47 7f f7" })) && M.noteName(36) === "C2" && M.noteName(61) === "C#4");
const all = M.cleanAll({ profiles: [{ id: "u1", name: "My <b>pads</b>", match: ["nanoPAD"], maps: [{ src: { t: "note", ch: 99, n: 300 }, to: { k: "snd", snd: "../../etc/passwd" } }, { id: "keep", src: { t: "cc", ch: 2, n: 20 }, to: { k: "mac", steps: [{ act: "tl.start", wait: 99999 }, { act: "nope" }] }, thru: 1 }] },
  { id: "synthstation49", name: "renamed", match: ["x"], maps: [{ src: { t: "sx", n: "F0 47 7F F7" }, to: { k: "act", act: "pad.3" } }] }, { id: "u1", name: "dup" }], cur: "gone", on: false });
const u1 = all.profiles.find((p) => p.id === "u1"), ss = all.profiles.find((p) => p.id === "synthstation49");
check("cleanAll: the two built-in keyboards always there and first (their names / words kept, their maps too), a duplicate id dropped, a missing pick = auto, ⏸ kept",
  all.profiles.map((p) => p.id).join() === "synthstation49,any,u1" && ss.name === "Akai SynthStation 49" && ss.match.join() === "bitGen-Synth,SynthStation" && ss.maps.length === 1 && all.cur === "auto" && all.on === false);
check("…each line cleaned: a bad note -> no trigger (learn again), a sound outside the booth's -> the clap, a macro's steps kept in range (an unknown action -> ▶), SysEx in lower case, a name without tags",
  u1.maps[0].src === null && u1.maps[0].to.snd === "kit:clap" && u1.maps[1].id === "keep" && u1.maps[1].thru === true && u1.maps[1].to.steps[0].wait === 10000 && u1.maps[1].to.steps[1].act === "tl.play"
  && ss.maps[0].src.n === "f0 47 7f f7" && ss.maps[0].to.act === "pad.3" && u1.name === "My bpads/b" && M.cleanAll(null).profiles.length === 2, { u1, ss });
check("pickProfile: auto = the SynthStation for 'bitGen-Synth' (the Wi-Fi adapter's session) or 'SynthStation 49 MIDI 1' (plugged in), your own by its words, else Any keyboard; a pick wins",
  M.pickProfile(all, "bitGen-Synth", "auto").id === "synthstation49" && M.pickProfile(all, "SynthStation49 MIDI 1", "auto").id === "synthstation49" && M.pickProfile(all, "nanoPAD2", "auto").id === "u1"
  && M.pickProfile(all, "Keystation 61", "auto").id === "any" && M.pickProfile(all, "", "auto").id === "any" && M.pickProfile(all, "bitGen-Synth", "u1").id === "u1");
const sp = M.spread(48, ["my:kick.wav", "bad", "sfx:snare.wav", "snd:hat.mp3"]);
check("⇶ spread: one sound a key up from the first (a bad one skipped), each a one-shot that follows how hard", sp.map((m) => m.src.n + "=" + m.to.snd).join() === "48=my:kick.wav,49=sfx:snare.wav,50=snd:hat.mp3" && sp.every((m) => m.to.mode === "one" && m.to.vel) && M.spread(126, ["my:a", "my:b", "my:c"]).length === 2);
const ids = M.ACTIONS.flatMap((g) => g[1]), DH = read("ext", "synthdock", "dock.html");
check("the actions: every button one clicks is in the Edit Booth (dock.html), octave / stop / 16 pads done by the map itself", ids.filter((a) => a[2]).every((a) => DH.includes('id="' + a[2] + '"')) && ids.filter((a) => /^pad\./.test(a[0])).length === 16 && M.actionOf("oct.up") && M.actionOf("map.stop") && !M.actionOf("nope"),
  ids.filter((a) => a[2] && !DH.includes('id="' + a[2] + '"')));
const T = fs.mkdtempSync(path.join(os.tmpdir(), "map3268-")); SM.setFile(path.join(T, "sub", ".midimaps.json"));
try {
  const e0 = SM.read(), w = SM.write({ v: 1, profiles: [], cur: "auto" }), r = SM.read();
  const bad = [[1, 2], null, "x"].map((x) => { try { SM.write(x); return "ok"; } catch (e) { return e.status; } });
  let big = null; try { SM.write({ x: "y".repeat(SM.MAX + 10) }); } catch (e) { big = e.status; }
  check("lib/synthMaps: nothing yet = {}; written whole (its folder made, no .tmp left) and read back; not an object = 400; over 512 KB = 413",
    JSON.stringify(e0) === "{}" && w.saved && r.cur === "auto" && !fs.existsSync(path.join(T, "sub", ".midimaps.json.tmp")) && bad.join() === "400,400,400" && big === 413);
} finally { SM.setFile(null); fs.rmSync(T, { recursive: true, force: true }); }
check("…by default beside the samples (synth_samples/.midimaps.json - a dotfile, never listed as a sample)", /synth_samples[\\/]\.midimaps\.json$/.test(SM.file()) || path.basename(SM.file()) === ".midimaps.json");
const RS = read("routes", "synth.js"), SD = read("ext", "synthdock", "synthdock.js"), EJ = JSON.parse(read("ext", "synthdock", "ext.json"));
check("routes/synth.js: GET / POST /api/synth/maps (lib/synthMaps.js), never server.js", /app\.get\("\/api\/synth\/maps"/.test(RS) && /app\.post\("\/api\/synth\/maps", express\.json\(\{ limit: "600kb" \}\)/.test(RS) && !/synth\/maps/.test(read("misc", "server.js")));
check("synthdock.js: every message to the map first (with the input's name); 1-byte Start / Stop reach it; SysEx asked for (without when the browser will not); the map plays through the looper's bus; synthmap.js loads before synthdock.js",
  /if \(root\.H3SynthMap && root\.H3SynthMap\.take\(d, from != null \? from : G\.midiName\(\)\)\) return;/.test(SD) && /if \(!d \|\| !d\.length \|\| !shown\(\)\) return;/.test(SD) && /midiMsg\(ev\.data, i\.name \|\| i\.id\)/.test(SD)
  && /requestMIDIAccess\(\{ sysex: true \}\)\.then\(got, function \(\) \{\s*root\.navigator\.requestMIDIAccess\(\{ sysex: false \}\)/.test(SD) && /H3SynthMap\.init\(\{ ctx: ctx, dest: function \(\) \{ return LP\.bus\(\); \}/.test(SD)
  && EJ.scripts.indexOf("synthmap.js") === EJ.scripts.indexOf("synthdock.js") - 1);
check("dock.html: 🎛 Map in the top bar, the panel (keyboard pick, 🎓, ⇶, ⏸, last in, the lines)", ["syMapBtn", "syMap", "syMapProf", "syMapLearn", "syMapSpread", "syMapOn", "syMapLast", "syMapRows", "syMapSnds", "syMapFirst", "syMapSpreadGo", "syMapClose"].every((i) => DH.includes('id="' + i + '"')));
const src = PR.template("fns3-synthmidi").text;
check("the 🎹 sketch passes everything on: SysEx put together from CIN 4-7 (MIDI.sendSysEx with its F0 / F7), song position / select, real-time also as CIN 5",
  /static void sysexBytes\(const uint8_t \*b, int n, bool end\)/.test(src) && /cin == 0x4\) sysexBytes\(k \+ 1, 3, false\)/.test(src) && /cin == 0x7\) sysexBytes\(k \+ 1, 3, true\)/.test(src) && /cin == 0x6\) sysexBytes\(k \+ 1, 2, true\)/.test(src)
  && /cin == 0x5 && st == 0xF7\) sysexBytes\(k \+ 1, 1, true\)/.test(src) && /MIDI\.sendSysEx\(sxLen, sx, true\)/.test(src) && /MIDI\.sendSongPosition/.test(src) && /MIDI\.sendSongSelect\(k\[2\]\)/.test(src) && /\(cin == 0xF \|\| cin == 0x5\) && st >= 0xF8/.test(src));
check("…and says how to meet the Edit Booth: the rtpMIDI session bitGen-Synth = the SynthStation 49 map picked by itself", /call the rtpMIDI session "bitGen-Synth" on the PC and the Edit Booth picks the\n\/\/   SynthStation 49 key map by itself/.test(src) && M.pickProfile(M.cleanAll(null), "bitGen-Synth", "auto").id === "synthstation49");
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
