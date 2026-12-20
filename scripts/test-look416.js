#!/usr/bin/env node
/* bitGen Studio — 3.416.0 unit tests: 👗💧 A SPECIALIST'S LOOK, KEPT BETWEEN SELFIES. Tim (16 Dec, verbatim): "can the character use it's
 * dataset to create photos that look the same as the specialist, wearing the clothes they have in their wardrobe , change clothes after shower,
 * use the last selfie as reference for the next selfie, like if the specialist went to the beach and their hair was wet, and they went
 * somewhere else without changing or taking a shower, their hair would still be wet after an hour , but slowly dry leave his/her messy if they
 * don't brush it".
 * lib/characterLook.js (pure), lib/characterSelfie.js (prompt - the look told to its LLM and carried in the shot, refsFor, keep, lookOf),
 * routes/characterTalk.js (the look routes), static/qplook.js (rowsHtml / tipOf), static/charselfie.js + index.html (several references).
 * Characters of the test's own, removed after. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const L = require(path.join(ROOT, "lib", "characterLook.js"));
const S = require(path.join(ROOT, "lib", "characterSelfie.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const QL = require(path.join(ROOT, "static", "qplook.js")) || globalThis.H3QpLook;
const QLook = globalThis.H3QpLook;
const NAME = "Look416 Mia Torres", T0 = Date.UTC(2026, 11, 16, 2, 0), MIN = 60000;
const W = L.wardrobeItems([{ text: "red bikini" }, { text: "white linen sundress", detail: "summer days" }, { text: "black evening dress" }, { text: "grey hoodie and jeans" }]);
const first = () => 0;

// ---------- the words ----------
check("events: a swim in the waves at the beach = the sea (salt water) + the beach (sand), not a pool swim", JSON.stringify(L.events("We went to the beach and I had a swim in the waves!")) === '["sea","beach"]', L.events("We went to the beach and I had a swim in the waves!"));
check("…a shower, a brush, a blow-dry, getting changed, sleep", JSON.stringify(L.events("Took a shower. Then brushed my hair and blow-dried it, changed into my black evening dress")) === '["shower","dry","brush","dress"]'
  && JSON.stringify(L.events("just woke up")) === '["sleep"]', L.events("Took a shower. Then brushed my hair and blow-dried it, changed into my black evening dress"));
check("…what is still to come does not count (\"going to the beach later\"), nor NOW: nothing", L.events("I'm going to the beach later!").length === 0 && L.events("nothing").length === 0 && L.events("I will take a shower tonight").length === 0);
check("…\"showered after the beach\" - the sand went with the shower; a pool swim is a swim", JSON.stringify(L.events("Just had a shower after the beach, off to dinner later")) === '["shower"]' && JSON.stringify(L.events("swam in the pool")) === '["swim"]');
check("placeOf: the last place named wins", L.placeOf("after the beach I went to dinner") === "night" && L.placeOf("lazy day at home") === "home" && L.placeOf("") === "");
check("wardrobeItems: the 👗 lines (text - detail), else the profile's words, + the clothing pictures (<color> <type> - <notes>)",
  W.join("|") === "red bikini|white linen sundress - summer days|black evening dress|grey hoodie and jeans"
  && L.wardrobeItems([], "jeans, a white shirt; trainers").join("|") === "jeans|a white shirt|trainers"
  && L.wardrobeItems([], "", [{ file: "c1.png", type: "jacket", color: "brown leather", notes: "worn" }]).join("|") === "brown leather jacket - worn", W);
check("namedIn: \"my sundress\" = the white linen sundress, not the evening dress", L.namedIn(W, "changed into my sundress") === "white linen sundress - summer days" && L.namedIn(W, "a jacket") === null);
check("pickOutfit: one the words name; one that suits the place; dry = no swimwear after a shower",
  L.pickOutfit(W, "changed into my black evening dress", "red bikini", first) === "black evening dress"
  && L.pickOutfit(W, "dinner date", "", first) === "black evening dress"
  && !/bikini/.test(L.pickOutfit(W, "", "", first, true)));

// ---------- Tim's day: the beach, a café without changing, the hair drying messy ----------
let s = L.apply(L.fresh(T0), L.events("We went to the beach and I had a swim in the waves!"), W, T0, "the beach", first);
let d = L.describe(s, T0);
check("the sea: soaking wet hair, salt, sand on the skin - and the bikini from the wardrobe for the swim", s.hair.wet === 1 && s.hair.salt && s.sandy && s.outfit.text === "red bikini" && /soaking wet from the sea/.test(d.line) && /sand/.test(d.line), d.line);
const at = (m) => L.describe(L.advance(s, T0 + m * MIN), T0 + m * MIN);
check("30 minutes on: still wet, stringy with salt", /hair still wet from the sea \(30 minutes ago\), stringy with salt/.test(at(30).line), at(30).line);
check("an hour on, somewhere else, not changed: STILL damp (about an hour ago), drying wavy and stiff - messy, not brushed - and still in the bikini",
  /hair still damp from the sea \(about an hour ago\)/.test(at(60).line) && /tangled - not brushed/.test(at(60).line) && /wearing red bikini/.test(at(60).line), at(60).line);
check("4 hours on: dry, but very messy and tangled, stiff from the salt", /hair dry but very messy and tangled - not brushed, wavy and stiff from the salt water/.test(at(240).line), at(240).line);
check("the drying is slow: the wetness halves every HALF_LIFE minutes", L.HALF_LIFE === 45 && Math.abs(L.advance(s, T0 + 45 * MIN).hair.wet - 0.5) < 1e-9);
const café = L.apply(L.advance(s, T0 + 70 * MIN), L.events("Grabbed lunch at a café"), W, T0 + 70 * MIN, "café", first);
check("a café without a shower: nothing changed it - the same bikini, the hair still drying", café.outfit.text === "red bikini" && café.hair.wet > 0.2 && café.hair.wet < 0.5);
const br = L.apply(café, ["brush"], W, T0 + 75 * MIN, "", first);
check("🪮 brushed: tidy (the wet stays until it dries)", br.hair.messy < 0.1 && br.hair.wet > 0.2 && !/messy/.test(L.describe(br, T0 + 75 * MIN).hair));
const sh = L.apply(café, L.events("Just had a shower after the beach, off to dinner later"), W, T0 + 120 * MIN, "Just had a shower after the beach, off to dinner later", first);
const shd = L.describe(sh, T0 + 120 * MIN);
check("🚿 after the shower: clean, no salt, no sand, wet from the shower - and CHANGED into something from the wardrobe for where she goes next (not swimwear)",
  sh.clean && !sh.hair.salt && !sh.sandy && sh.hair.wet === 1 && sh.outfit.text === "black evening dress" && sh.outfit.why === "after the shower" && /from the shower \(just now\)/.test(shd.line) && /freshly showered/.test(shd.line), [sh.outfit, shd.line]);
const gym = L.apply(L.fresh(T0), ["gym"], W, T0, "gym", first);
check("the gym: sweaty, damp, messier; the sweat fades", gym.sweaty === 1 && gym.hair.wet >= 0.35 && /sweaty/.test(L.describe(gym, T0).body) && L.advance(gym, T0 + 120 * MIN).sweaty < 0.3);

// ---------- the last selfie as the next one's reference ----------
const withSf = Object.assign(L.advance(s, T0 + 5 * MIN), { selfie: { file: "last_selfie.png", at: T0 + 5 * MIN, outfit: "red bikini", hair: { wet: 0.93, messy: 0.45 } } });
check("lastSelfieRole: the same outfit, the hair much as it was = person (the same look)", L.lastSelfieRole(withSf, T0 + 20 * MIN) === "person");
check("…the hair changed a lot since (dried 3 hours) = clothing only", L.lastSelfieRole(withSf, T0 + 185 * MIN) === "clothing" && L.lastSelfieRole(withSf, T0 + 65 * MIN) === "person");
check("…a new outfit (after a shower), or over 12 hours = none", L.lastSelfieRole(Object.assign({}, withSf, { outfit: { text: "black evening dress" } }), T0 + 20 * MIN) === "" && L.lastSelfieRole(withSf, T0 + 13 * 60 * MIN) === "");

// ---------- the page side (pure) ----------
const rows = QLook.rowsHtml({ line: "wearing red bikini; hair still damp", outfit: "red bikini", wardrobe: W });
check("qplook rowsHtml: the look, 🪮 / 💨 / 🚿 / ↺, the wardrobe to change into (✓ what is on)", /👗 wearing red bikini; hair still damp/.test(rows) && QLook.ACTS.every(([k]) => rows.includes(`data-look="${k}"`))
  && /data-wear="black evening dress"/.test(rows) && /✓ red bikini/.test(rows) && QLook.tipOf({ line: "x" }) === "Right now: x" && QLook.tipOf(null) === "", rows.slice(0, 300));
check("…no wardrobe: where to add it", /nothing in their 👗 wardrobe yet/.test(QLook.rowsHtml({ line: "", wardrobe: [] })));

(async () => {
  const outName = "look416_test_selfie.png", outDir = core.pDir("output"), outFile = path.join(outDir, outName);
  try {
    // a character with a picture, a dataset of two, a wardrobe and a clothing picture
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", age: 27, pronouns: "she/her", notes: "long dark curly hair", llm_file: "stand-in.gguf", images: ["mia.png"], bitgen: { speaksAs: "Mia" },
      clothing: [{ file: "bikini.png", type: "bikini", color: "red", notes: "" }] }));
    const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true });
    const png = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
    for (const f of ["a01.png", "a02.png"]) fs.writeFileSync(path.join(dd, f), png);
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "wardrobe.info"), "# what I wear\nwhite linen sundress | summer days\nblack evening dress\n");
    const wd = S.wardrobeOf(Ch.readProfile(NAME), dir);
    check("wardrobeOf: 👗 wardrobe.info + the clothing pictures (3.430.0: things with ids)", wd.map((w) => w.label).join("|") === "white linen sundress - summer days|black evening dress|red bikini" && /^w[0-9a-z]{6}$/.test(wd[0].id) && wd[2].id === "c:bikini.png", wd);

    let seen = null;
    const beach = async (y) => { seen = y; return { ok: true, text: "NOW: I went to the beach and had a swim in the sea\nSAY: Still salty!\nPROMPT: a selfie of a 27-year-old woman on a beach, phone at arm's length" }; };
    const r = await S.prompt(core, { name: NAME, kind: "image", turns: [{ role: "user", content: "what are you up to?" }], now: new Date(T0), complete: beach });
    check("the ask has a NOW: line (what changed her look) before SAY / PROMPT; parse reads it", /NOW: <what you did since your last photo/.test(S.ASK.image) && /NOW:/.test(S.ASK.video) && S.parse("NOW: a swim\nSAY: hi\nPROMPT: x").now === "a swim");
    check("…her LLM is told her wardrobe", seen && /YOUR WARDROBE: white linen sundress - summer days; black evening dress; red bikini/.test(seen.messages[0].content), seen && seen.messages[0].content.slice(-600));
    check("NOW: a swim in the sea -> wet hair; the shot carries her look (\"Right now: wearing red bikini; hair soaking wet from the sea\") - the clothing picture rides",
      r.ok && r.now === "I went to the beach and had a swim in the sea" && /Right now: wearing the red bikini(?: in image \u27e6\d\u27e7)?; hair soaking wet from the sea \(just now\)/.test(r.prompt) /* 3.464.3: the wardrobe's words */ && r.look.outfit === "red bikini" && /soaking/.test(r.look.hair), r);
    // 3.420.1: a picture gets ONE reference (an edit style blends every one it is given - Tim: "mixes 2 photos"); a video all of them
    // 3.468.0 (Tim: "put the first 2 pics of the character in the reference docker. Then find her clothes in the wardrobe by id … girl in image1
    // wearing clothes in image3"): a picture = her first TWO pictures (her own picture, then her dataset's), then what she has on
    check("3.468.0 refs (a picture): her first two pictures (image 1, 2), then the picture of what she has on (image 3)", r.refs.length === 3 && r.refs[0].url === "/api/characters/" + encodeURIComponent(NAME) + "/file/mia.png" && r.refs[0].role === "person" && r.refs[1].role === "person" && /a01\.png/.test(r.refs[1].url) && r.refs[2].role === "clothing" && /bikini\.png/.test(r.refs[2].url)
      && /the 27-year-old woman \(face in image \u27e61\u27e7, body in image \u27e62\u27e7\)/.test(r.prompt) && /red bikini in image \u27e63\u27e7/.test(r.prompt), r.refs);
    const rv0 = S.refsFor(Ch.readProfile(NAME), L.load(dir, T0), { photo: "/api/characters/" + encodeURIComponent(NAME) + "/file/mia.png", photoName: "mia.png", from: "photo" }, undefined, T0, { kind: "video", shot: "selfie" });
    check("refs (a video): her picture, one more of her dataset, the clothing picture of what she has on - all subject 1",
      rv0.length === 3 && rv0[0].url === "/api/characters/" + encodeURIComponent(NAME) + "/file/mia.png" && rv0[0].role === "person"
      && /\?from=dataset$/.test(rv0[1].url) && /a0[12]\.png/.test(rv0[1].name) && rv0[2].role === "clothing" && /\/clothing\/bikini\.png$/.test(rv0[2].url), rv0);

    // the selfie it made is kept
    fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(outFile, png);
    const k = S.keep(NAME, "outputs/" + outName, r.prompt, undefined, { now: T0 + 2 * MIN });
    check("keep(): the render copied in as last_selfie.png, with the outfit and hair it showed", k.ok && k.selfie.file === "last_selfie.png" && fs.existsSync(path.join(dir, "last_selfie.png")) && k.selfie.outfit === "red bikini" && k.selfie.hair.wet > 0.9, k);
    let bad = null; try { S.keep(NAME, "x.mp4", "", undefined, {}); } catch (e) { bad = e; }
    check("…not a picture: 400; not in the output: 404", bad && bad.status === 400 && (() => { try { S.keep(NAME, "nope416.png", ""); } catch (e) { return e.status === 404; } return false; })());

    // an hour later, at a café - nothing changed it
    const café2 = async (y) => { seen = y; return { ok: true, text: "NOW: nothing, just grabbed a coffee\nSAY: Coffee time\nPROMPT: a selfie of a woman at a café" }; };
    const r2 = await S.prompt(core, { name: NAME, kind: "image", turns: [], now: new Date(T0 + 60 * MIN), complete: café2 });
    check("an hour later, a café: her LLM is told RIGHT NOW (still damp from the sea, about an hour ago, the bikini)", /RIGHT NOW \(from your day so far/.test(seen.messages[0].content) && /hair still damp from the sea \(about an hour ago\)/.test(seen.messages[0].content) && /wearing red bikini/.test(seen.messages[0].content), seen.messages[0].content.slice(-500));
    check("…the shot: still damp, tangled, unbrushed - the same bikini", /Right now: wearing the red bikini(?: in image \u27e6\d\u27e7)?; hair still damp from the sea \(about an hour ago\), drying wavy and stiff with salt, very messy and tangled - not brushed/.test(r2.prompt), r2.prompt);
    check("3.468.0 …a selfie picture after a selfie: still her two pictures + the bikini - never the last selfie (a wrong one was the next one's reference)", r2.refs.length === 3 && r2.refs.every((x) => !/\/selfie\?at=/.test(x.url)) && r2.refs[2].role === "clothing", r2.refs);
    const r2v = S.refsFor(Ch.readProfile(NAME), L.load(dir, T0 + 60 * MIN), { photo: "/api/characters/" + encodeURIComponent(NAME) + "/file/mia.png", photoName: "mia.png", from: "photo" }, undefined, T0 + 60 * MIN, { kind: "video", shot: "selfie" });
    // 3.481.0 (Tim: "the video selfie is only showing the face, not the clothes or location"): a video like a picture - her face, her body, what she has on; never the last selfie
    check("3.481.0 …a video selfie: her face (her photo), her body, the bikini she has on - never the last selfie", r2v[0].role === "person" && r2v[0].url.endsWith("/file/mia.png") && r2v[1].role === "person" && r2v[2].role === "clothing" && r2v.every((x) => !/\/selfie\?at=/.test(x.url)), r2v);
    const r2p = S.refsFor(Ch.readProfile(NAME), L.load(dir, T0 + 60 * MIN), { photo: "/api/characters/" + encodeURIComponent(NAME) + "/file/mia.png", photoName: "mia.png", from: "photo" }, undefined, T0 + 60 * MIN, { kind: "image", shot: "photo" });
    const r2f = S.refsFor(Ch.readProfile(NAME), L.load(dir, T0 + 60 * MIN), { photo: "/api/characters/" + encodeURIComponent(NAME) + "/file/mia.png", photoName: "mia.png", from: "photo" }, undefined, T0 + 60 * MIN, { kind: "video", shot: "photo" });
    check("…Tim's 📷: her own pictures (3.468.0: two) - never a selfie's framing; Tim's 📹 (3.481.0): her pictures + the piece she has on, never a selfie", r2p.filter((x) => x.role === "person").length === 2 && r2p[0].url.endsWith("/file/mia.png") && r2p.every((x) => !/\/selfie\?at=/.test(x.url)) && r2f.some((x) => x.role === "clothing") && r2f.every((x) => !/\/selfie\?at=/.test(x.url)), [r2p, r2f]);   // 3.481.0: 📹 = her pictures + what she has on too
    check("…the selfie file is served from her mind folder", S.selfiePath(NAME) === path.join(dir, "last_selfie.png"));

    // she showers - fresh clothes, the last selfie no longer leads
    const r3 = await S.prompt(core, { name: NAME, kind: "image", turns: [], now: new Date(T0 + 90 * MIN), complete: async () => ({ ok: true, text: "NOW: had a shower and changed into my sundress\nSAY: Fresh!\nPROMPT: a selfie of a woman at home" }) });
    check("NOW: a shower + changed into the sundress -> the sundress, wet from the shower, no salt; the old selfie (the bikini) is not a reference",
      /wearing the white linen sundress(?: from picture \u27e6\d\u27e7)?, summer days; hair soaking wet from the shower \(just now\)/.test(r3.prompt) && !r3.refs.some((x) => /look\//.test(x.url)) && !r3.refs.some((x) => x.role === "clothing"), [r3.prompt, r3.refs]);
    // the past in her talk is read once
    const st0 = L.load(dir, T0 + 91 * MIN), lines = st0.seen.length;
    await S.prompt(core, { name: NAME, kind: "image", turns: [], now: new Date(T0 + 92 * MIN), complete: async () => ({ ok: true, text: "NOW: had a shower and changed into my sundress\nSAY: Fresh!\nPROMPT: x" }) });
    check("…a line already read is not read again (seen)", L.load(dir, T0 + 92 * MIN).seen.length === lines && L.load(dir, T0 + 92 * MIN).events.length === 0);

    // what Tim changes himself
    const lb = S.lookOf(NAME, undefined, { now: T0 + 95 * MIN, event: "dress", outfit: "black evening dress" });
    check("lookOf: 👗 dress + an outfit from her wardrobe -> wearing it", lb.ok && lb.outfit === "black evening dress" && /wearing black evening dress/.test(lb.line) && lb.wardrobe.length === 3, lb);
    const ld = S.lookOf(NAME, undefined, { now: T0 + 96 * MIN, event: "dry" });
    check("…💨 dry: no longer wet", ld.wet === 0 && !/wet|damp/.test(ld.hair), ld);
    let nb = null; try { S.lookOf(NAME, undefined, { event: "explode" }); } catch (e) { nb = e; }
    check("…an unknown change: 400", nb && nb.status === 400);

    // ---------- routes ----------
    const H = {}; require(path.join(ROOT, "routes", "characterTalk.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    const call = (k, req) => new Promise((res) => H[k](req, { status(c) { this.c = c; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); }, set() { return this; }, sendFile(f) { res({ code: this.c || 200, file: f }); } }));
    const g = await call("GET /api/characters/look/:name", { params: { name: NAME }, query: {} });
    check("routes: GET look -> her look now", g.code === 200 && g.ok && g.outfit === "black evening dress", g);
    const pp = await call("POST /api/characters/look/:name", { params: { name: NAME }, body: { event: "brush" } });
    check("…POST look {event: brush}", pp.code === 200 && pp.ok && pp.messy < 0.1, pp);
    const sf = await call("GET /api/characters/look/:name/selfie", { params: { name: NAME }, query: {} });
    check("…GET the last selfie (the file)", sf.file === path.join(dir, "last_selfie.png"), sf);
    const kp = await call("POST /api/characters/look/kept", { body: { name: NAME, output: "nope416.png" } });
    check("…POST look/kept with a render that is not there: 404", kp.code === 404, kp);
    const nob = await call("GET /api/characters/look/:name", { params: { name: "Look416 Nobody" }, query: {} });
    check("…an unknown character: 404", nob.code === 404, nob);

    // ---------- the page (source) ----------
    const CS = rd("static", "charselfie.js"), IX = rd("static", "index.html"), QC = rd("static", "quickchat.js"), QW = rd("static", "qpwho.js"), RT = rd("routes", "characterTalk.js"), SV = rd("misc", "server.js");
    check("charselfie take(): every reference the server sent (its role kept), H3GenOnce {ref, refs}; the finished photo POSTed to look/kept",
      /for \(const \[ri, r\] of \(chain && Array\.isArray\(j\.frameRefs\) \? j\.frameRefs : Array\.isArray\(j\.refs\) \? j\.refs : \[\]\)\.slice\(0, 8\)\.entries\(\)\)/.test(CS) /* 3.464.3: + its number */ /* 3.437.0: a video's photo takes frameRefs */ && /one\.role = r\.role \|\| "person"/.test(CS) && /const once = \{ character: j\.name, ref, refs, selfie: k \}/.test(CS) && /root\.H3GenOnce = once;/.test(CS)
      && /"\/api\/characters\/look\/kept"/.test(CS) && /name: j\.name, shot: shotOf\(k, x\.shot\), say: j\.say \}\); if \(pending\.length > 12\)/.test(CS) /* 3.438.0: + the album's shot and words */);
    check("index.html: the queue item's once.refs go into the reference dock in order and out again after", /const onceRefs = once \? \(Array\.isArray\(once\.refs\) && once\.refs\.length \? once\.refs : once\.ref \? \[once\.ref\] : \[\]\) : \[\];/.test(IX)
      && /refs\.(?:unshift|push)\(\.\.\.onceRefs\)/.test(IX) /* 3.431.0: yours first */ && /for \(const o of onceRefs\) \{ const i = refs\.indexOf\(o\); if \(i >= 0\) refs\.splice\(i, 1\); \}/.test(IX) && /<script src="\/static\/qplook\.js"><\/script>/.test(IX));
    check("quick prompt: right-click the name ▸ 👗 Their look… (qplook); the selfie buttons' tips say the look", /data-act="look"[^>]*><span>👗 Their look…/.test(QW) && /root\.H3QpLook\.open\(name, e\.clientX, e\.clientY/.test(QW)
      && /function tipFor\(look\)/.test(QC) && /onLook: \(look\) => tipFor\(look\)/.test(QC) && /root\.H3QpLook\.get\(S\.who\)\.then\(tipFor/.test(QC));
    check("the routes live in routes/characterTalk.js - never server.js", /app\.get\("\/api\/characters\/look\/:name\/selfie"/.test(RT) && /app\.post\("\/api\/characters\/look\/kept"/.test(RT) && !/characters\/look/.test(SV));
    check("never the browser's own prompt / confirm in the new page code", !/\b(window|root|w)\.(prompt|confirm)\(/.test(rd("static", "qplook.js")));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.unlinkSync(outFile); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
