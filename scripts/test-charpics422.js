#!/usr/bin/env node
/* bitGen Studio — 3.422.0 unit tests: 📷 PICTURES OF A CHARACTER'S THINGS. Tim (16 Dec, verbatim): "allow me to add pictures of the
 * characters assets, dwelling, rooms, cars, pets etc."
 * lib/characterPictures.js (about, linesOf, the files, look with a stand-in vision model), routes/characterPictures.js, lib/characterNotes.js
 * (🛋 Rooms), lib/characterMind.js (HOW YOUR THINGS LOOK), lib/characterSelfie.js (the things a shot names: their looks in the words,
 * their pictures as a video's references), static/charmind.js (the 📷 on the lines). Characters of the test's own, removed after. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const P = require(path.join(ROOT, "lib", "characterPictures.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const N = require(path.join(ROOT, "lib", "characterNotes.js"));
const S = require(path.join(ROOT, "lib", "characterSelfie.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const NAME = "Pics422 Jo Baker";

// ---------- pure ----------
const pics = [{ id: "a", note: "assets.info", item: "Ute", looks: "a white dual-cab ute" }, { id: "b", note: "assets.info", item: "my dog Rex", looks: "" }, { id: "c", note: "rooms.info", item: "Kitchen", looks: "a sunny farmhouse kitchen" }, { id: "d", note: "assets.info", item: "Ute", looks: "" }];
const ab = P.about("a selfie of her leaning on her ute in the kitchen, Rex at her feet", pics);
check("about: the things a shot names (its last word - ute, kitchen, rex), one each, the place first (environment), then the things (object)",
  ab.map((x) => x.id + ":" + x.role).join() === "c:environment,a:object,b:object", ab);
check("…nothing named = none", P.about("a selfie at the beach", pics).length === 0);
check("linesOf: how its pictured things look (once each)", P.linesOf(pics).join("|") === "Ute - looks: a white dual-cab ute|Kitchen - looks: a sunny farmhouse kitchen");
check("wordsOf: no small words; plurals one", P.wordsOf("My old Dogs and the Cats").join() === "dog,cat");

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pics422-"));
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", age: 30, pronouns: "she", llm_file: "stand-in.gguf", images: ["jo.png"], bitgen: { speaksAs: "Jo" } }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    const png = path.join(tmp, "ute.png"); fs.writeFileSync(png, Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"));
    const txt = path.join(tmp, "x.png"); fs.writeFileSync(txt, "hello world!!");
    // ---------- the files ----------
    const a1 = P.add(dir, "assets.info", "Ute", png, "ute.png"), a2 = P.add(dir, "rooms.info", "Kitchen", png, "k.JPEG"), a3 = P.add(dir, "assets.info", "Rex", png, "rex.webp");
    check("add: kept in bitgen/pictures/<id>.<ext> with its line (note + thing)", a1.note === "assets.info" && a1.item === "Ute" && /^p[a-z0-9]+\.png$/.test(a1.file) && fs.existsSync(P.filePath(dir, a1.id)) && /\.jpg$/.test(a2.file) && P.list(dir).length === 3, [a1, a2]);
    const bads = [() => P.add(dir, "fantasies.info", "x", png, "a.png"), () => P.add(dir, "assets.info", " ", png, "a.png"), () => P.add(dir, "assets.info", "Ute", txt, "x.png")].map((f) => { try { f(); return 0; } catch (e) { return e.status; } });
    check("…only on Assets / Accommodation / Rooms / Places, a thing named first, a real picture - 400 otherwise", bads.join() === "400,400,400", bads);
    P.rename(dir, "assets.info", "Ute", "White ute");
    check("rename: the line's thing renamed - its pictures go with it", P.list(dir).find((x) => x.id === a1.id).item === "White ute");
    const lk = await P.look(core, dir, a1.id, async (files) => { check("👁 look: the vision model is asked about THAT thing, one sentence", /This is "White ute"/.test(files[0].prompt) && fs.existsSync(files[0].path)); return ["The image shows A white 2019 dual-cab ute with a black roof rack."]; });
    check("…its words kept as looks (\"the image shows\" off)", lk.looks === "a white 2019 dual-cab ute with a black roof rack.", lk);
    P.remove(dir, a3.id);
    check("remove: gone, its file too", P.list(dir).length === 2 && !fs.existsSync(path.join(P.pdir(dir), a3.file)));
    // ---------- the notes ----------
    check("notes: 🏠 Home & places = Accommodation, Rooms, Places", N.notes(NAME).notes.filter((n) => n.tab === "home").map((n) => n.label).join() === "Accommodation,Rooms,Places");
    // ---------- the talk + the shots ----------
    let seen = null;
    await M.talk(core, { name: NAME, text: "how's the ute going?", turns: [], complete: async (y) => { seen = y; return { ok: true, text: "Running well!" }; } });
    check("talk: HOW YOUR THINGS LOOK - the ute as its picture shows it", /HOW YOUR THINGS LOOK \(from their pictures - keep to it\):\nWhite ute - looks: a white 2019 dual-cab ute with a black roof rack\./.test(seen.messages[0].content), seen.messages[0].content.slice(-300));
    const rv = await S.prompt(core, { name: NAME, kind: "video", turns: [], complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Look at her!\nPROMPT: a 30-year-old woman films herself leaning on her white ute in the kitchen" }) });
    check("a video selfie naming the ute and the kitchen: the ute's looks in its FIRST-FRAME photo's words (3.447.0: the video's own prompt is the action + the line); the kitchen (environment) and the ute (object) as references after her picture, another subject",
      /With: Kitchen|With: White ute|With White ute/.test(rv.frame) && /white 2019 dual-cab ute with a black roof rack/.test(rv.frame) && !/roof rack/.test(rv.prompt)
      && rv.refs[0].url.endsWith("/file/jo.png") && rv.refs.some((x) => x.role === "environment" && /pictures\/file\?name=.+&id=/.test(x.url) && x.subject === 2) && rv.refs.some((x) => x.role === "object" && x.why === "White ute"), [rv.prompt, rv.refs]);
    const ri = await S.prompt(core, { name: NAME, kind: "image", shot: "photo", turns: [], complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Snap!\nPROMPT: a photo of a woman beside her white ute" }) });
    // 3.450.0 (Tim: "i say open the fridge and it shows a random fridge, not the ones in the assets"): ONE picture of HER (no blend), then the
    // picture of the thing - another subject, so the model shows HER ute, not one it makes up
    check("a picture naming the ute: its looks in the words; her picture first (one of her - no blend), then the ute's picture", /white 2019 dual-cab ute/.test(ri.prompt) && ri.refs.length === 2 && ri.refs[0].url.endsWith("/file/jo.png") && /\/api\/characters\/pictures\/file\?/.test(ri.refs[1].url) && ri.refs[1].role === "object" && ri.refs.filter((r) => r.role === "person").length === 1, [ri.prompt, ri.refs]);
    // ---------- the routes ----------
    const H = {}; require(path.join(ROOT, "routes", "characterPictures.js")).mount({ get: (pp, ...f) => { H["GET " + pp] = f[f.length - 1]; }, post: (pp, ...f) => { H["POST " + pp] = f[f.length - 1]; } });
    const call = (k, req) => new Promise((res) => { const o = H[k](req, { status(c) { this.c = c; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); }, sendFile(f) { res({ code: 200, file: f }); } }); if (o && o.catch) o.catch(() => {}); });
    const g = await call("GET /api/characters/pictures", { query: { name: NAME } });
    const f = await call("GET /api/characters/pictures/file", { query: { name: NAME, id: a1.id } });
    const d = await call("POST /api/characters/pictures/do", { body: { name: NAME, do: "fly" } });
    const n404 = await call("GET /api/characters/pictures", { query: { name: "Pics422 Nobody" } });
    check("routes: GET the list, GET a picture, a wrong do -> 400, an unknown character -> 404", g.ok && g.pictures.length === 2 && f.file === P.filePath(dir, a1.id) && d.code === 400 && n404.code === 404, [g.pictures && g.pictures.length, d.code]);
    // ---------- the page (source) ----------
    const CJ = rd("static", "charmind.js"), RI = rd("routes", "index.js"), SV = rd("misc", "server.js");
    check("the editor: 📷 on each line of Assets / Accommodation / Rooms / Places, the pictures under it (👁, ✕ Sure?), ＋ Add gets one too, a rename carries them",
      /const PIC_NOTES = \["assets\.info", "accommodation\.info", "rooms\.info", "places\.info"(, "wardrobe\.info")?(, "actions\.info")?\]/.test(CJ) && /add\.textContent = "📷"/.test(CJ) && /mindpiclook/.test(CJ) && /✕ Sure\?/.test(CJ)
      && /if \(PIC_NOTES\.includes\(note\.file\) && last\) picRow\(box, last\)/.test(CJ) && /do: "rename", note, from, to/.test(CJ));
    check("routes/characterPictures.js mounted from routes/index.js - never server.js", /require\("\.\/characterPictures"\)\.mount\(app\)/.test(RI) && !/characterPictures/.test(SV));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
