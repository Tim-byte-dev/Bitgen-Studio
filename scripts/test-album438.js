#!/usr/bin/env node
/* bitGen Studio - 3.438.0 📔 a character's album + the time on a talk's messages. Tim (17 Dec, verbatim): "the pictures and videos that are taken
 * with the character are saved in the characters media/pictures or media/videos folder. if i say lets look at you album or photos, bring up a
 * dialog with photos displayed like a photo album, all pictures can be make full screen onclick and return on click. add the time to the
 * conversation if it is today, say yesterday at 12:50 : Sam   if yesterday. otherwide use date and time, use date format dd mmm yyyy".
 * static/chatwhen.js, lib/characterAlbum.js, routes/characterAlbum.js, lib/characterMind.js talk(), static/charselfie.js, static/charalbum.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const W = require(path.join(ROOT, "static", "chatwhen.js"));
const NOW = new Date(2026, 11, 17, 15, 5).getTime();
check("when(): today '12:50', yesterday 'yesterday at 12:50', before that '15 Dec 2026 12:50' (dd mmm yyyy, 24-hour)",
  W.when(new Date(2026, 11, 17, 12, 50), NOW) === "12:50" && W.when(new Date(2026, 11, 16, 12, 50), NOW) === "yesterday at 12:50" && W.when(new Date(2026, 11, 15, 12, 50), NOW) === "15 Dec 2026 12:50");
check("…'yesterday at 23:58' from just before midnight; '05 Jan 2025 09:07' (two-digit day); label 'yesterday at 12:50 : Sam'",
  W.when(new Date(2026, 11, 16, 23, 58), NOW) === "yesterday at 23:58" && W.when(new Date(2025, 0, 5, 9, 7), NOW) === "05 Jan 2025 09:07" && W.label(new Date(2026, 11, 16, 12, 50), "Sam", NOW) === "yesterday at 12:50 : Sam");
check("…no time known (0): the name alone", W.label(0, "Sam", NOW) === "Sam" && W.day(new Date(2026, 11, 17)) === "17 Dec 2026");
const A = require(path.join(ROOT, "lib", "characterAlbum.js"));
check("wants(): Tim's own words ('lets look at you album or photos'), 'show me your photos', 'can I see your pictures?' - not 'take a photo', 'show me a selfie', 'look at the sunset'",
  ["lets look at you album or photos", "let's look at your album", "show me your photos", "can I see your pictures?", "show me ya pics"].every(A.wants) && !["take a photo of you", "show me a selfie", "look at the sunset", "how was the photo shoot"].some(A.wants));
(async () => {
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const NAME = "T438 Wren Album", PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
  const outs = ["t438_a_" + process.pid + ".png", "t438_b_" + process.pid + ".mp4"].map((n) => path.join(core.pDir("output"), n));
  try {
    try { C.remove(NAME); } catch (e) { /* none */ }
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A bookbinder.", bitgen: { speaksAs: "Wren" } }));
    fs.writeFileSync(outs[0], PNG); fs.writeFileSync(outs[1], Buffer.from("not really a video"));
    const e0 = A.list(NAME);
    check("list(): an empty album at first", e0.ok && e0.items.length === 0 && e0.speaks === "Wren");
    check("block(): empty - it says so (and that he can ask for a selfie)", /it is empty/.test(A.block(NAME)));
    const a1 = A.add(NAME, path.basename(outs[0]), { shot: "selfie", say: "At the bindery!", prompt: "a selfie at a workbench", at: new Date(2026, 11, 16, 12, 50) });
    const a2 = A.add(NAME, path.basename(outs[1]), { shot: "video-selfie", say: "Watch this fold", at: new Date(2026, 11, 17, 9, 5) });
    const md = A.mediaDir(NAME);
    check("add(): the picture into media/pictures, the video into media/videos - named by when and what (2026-12-16_125000_selfie.png)",
      a1.item.file === "2026-12-16_125000_selfie.png" && fs.existsSync(path.join(md, "pictures", a1.item.file)) && a2.item.kind === "video" && fs.existsSync(path.join(md, "videos", "2026-12-17_090500_video-selfie.mp4")), [a1, a2]);
    check("…the same render twice = once (album.json keeps where it came from)", A.add(NAME, path.basename(outs[0]), { shot: "selfie" }).already === true && JSON.parse(fs.readFileSync(path.join(md, "album.json"), "utf8")).items.length === 2);
    fs.writeFileSync(path.join(md, "pictures", "my_own_scan.png"), PNG);
    const L = A.list(NAME);
    check("list(): newest first, labels, what was said, urls; a picture put in the folder by hand is shown too", L.items.length === 3 && L.pictures === 2 && L.videos === 1
      && L.items.some((i) => i.file === "my_own_scan.png") && L.items.find((i) => i.kind === "video").label === "🎥 video selfie" && L.items.find((i) => i.say === "At the bindery!").url === "/api/characters/album/" + encodeURIComponent(NAME) + "/file/pictures/2026-12-16_125000_selfie.png", L.items);
    check("filePath(): only pictures / videos, only its own files", A.filePath(NAME, "pictures", a1.item.file) && !A.filePath(NAME, "..", "album.json") && !A.filePath(NAME, "pictures", "../album.json"));
    M.setLlm(NAME, "/models/wren.gguf");
    let sys = "";
    const r = await M.talk(core, { name: NAME, text: "lets look at you album or photos", complete: async (o) => { sys = o.messages[0].content; return { ok: true, text: "Oh, these bring back memories!" }; } });
    check("talk(): 'lets look at you album or photos' -> album {name, pictures, videos} for the page; she is told he is looking (counts + what she said)",
      r.ok && r.album && r.album.name === NAME && r.album.pictures === 2 && r.album.videos === 1 && /ALBUM: Tim is looking through your photo album right now/.test(sys) && /you said "At the bindery!"/.test(sys), [r.album, sys.slice(sys.indexOf("ALBUM"), sys.indexOf("ALBUM") + 300)]);
    const r2 = await M.talk(core, { name: NAME, text: "how was your day?", complete: async () => ({ ok: true, text: "Busy!" }) });
    check("…an ordinary line: no album", r2.ok && !r2.album);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } for (const f of outs) { try { fs.unlinkSync(f); } catch (e) { /* fine */ } } }
  const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
  const CS = rd("static", "charselfie.js"), IX = rd("static", "index.html"), CT = rd("ext", "chatdock", "chattabs.js"), PT = rd("ext", "promptdock", "pttalk.js"), QC = rd("static", "quickchat.js");
  check("routes/characterAlbum.js mounted from routes/index.js (not server.js): add, list, file", /require\("\.\/characterAlbum"\)\.mount\(app\)/.test(rd("routes", "index.js")) && /app\.post\("\/api\/characters\/album\/add"/.test(rd("routes", "characterAlbum.js")) && !/characterAlbum/.test(rd("misc", "server.js")));
  check("every finished 🤳 🎥 📷 📹 goes into its album (charselfie: POST /api/characters/album/add with the shot and its words)",
    /"\/api\/characters\/album\/add"[\s\S]{0,200}shot: p\.shot \|\| "", say: p\.say \|\| ""/.test(CS) && /const shotOf = \(k, shot\) => \(shot === "photo" \? \(k === "video" \? "video" : "photo"\) : k === "video" \? "video-selfie" : "selfie"\)/.test(CS) && /shot: "frame"/.test(CS));
  check("the album opens on its answer in both chats (pttalk, quick prompt)", /if \(j\.album && root\.H3CharAlbum\) root\.setTimeout\(\(\) => \{ root\.H3CharAlbum\.open\(j\.album\.name \|\| n\)/.test(PT) && /j\.album && root\.H3CharAlbum\) root\.setTimeout\(\(\) => \{ root\.H3CharAlbum\.open\(j\.album\.name \|\| name\)/.test(QC));
  check("the prompt chat: chatAdd(…, at) labels a talk's bubbles with H3ChatWhen; tabs keep each message's time (a) and an old one without stays without",
    /function chatAdd\(role, text, day, by, at\)/.test(IX) && /who\.textContent = H3ChatWhen\.label\(t, who\.dataset\.who\)/.test(IX) && /e\._at \? \{ a: e\._at \} : \{\}/.test(CT) && /addIn\(t\.id, m\.r, m\.t, m\.n, m\.a \? \+m\.a : 0\)/.test(CT)
    && JSON.stringify(require(path.join(ROOT, "ext", "chatdock", "chattabs.js")).keepMsgs ? require(path.join(ROOT, "ext", "chatdock", "chattabs.js")).keepMsgs([{ r: "assistant", t: "hi", n: "Sam", a: 5 }]) : [{ a: 5 }]).includes('"a":5'));
  check("the ✨ quick prompt: '🎭 12:50 : Sam' and '12:50 : you'", /W\.label\(at, nm\)/.test(QC) && /W\.label\(at, "you"\)/.test(QC));
  const AL = require(path.join(ROOT, "static", "charalbum.js"));
  const h = AL.cardsHtml([{ at: new Date(2026, 11, 17, 14, 5).getTime(), kind: "picture", url: "/a.png", say: "Hi!", label: "🤳 selfie" }, { at: new Date(2026, 11, 16, 9, 0).getTime(), kind: "video", url: "/b.mp4", label: "🎥 video selfie" }]);
  check("charalbum cardsHtml(): a page per day ('17 Dec 2026'), each a print with its time, what it is and what was said; a video with ▶",
    /<h4 class="alday">17 Dec 2026<\/h4><div class="alpage"><figure class="alprint" data-i="0" data-kind="picture"[^>]*><img class="alpic" src="\/a\.png"[\s\S]*<b>14:05<\/b> · 🤳 selfie<i>“Hi!”<\/i>/.test(h) && /<h4 class="alday">16 Dec 2026<\/h4>[\s\S]*<video class="alpic"[\s\S]*▶/.test(h), h);
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
