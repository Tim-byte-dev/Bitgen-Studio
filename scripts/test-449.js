#!/usr/bin/env node
// 3.449.0 - Kevin's built-in layouts (lib/designBrief.js) and pictures of a thing's STATES with tags (lib/characterPictures.js)
// Tim: "okay do number 1, but can we have sub items for assets, like fridge ->open, ->closed, ->inventory + all with pictures that can
// be used as reference pictures ... each picture will be given an id, so the character can reference it themselves when that is in the scene"
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m); } };
const D = require(path.join(ROOT, "lib/designBrief"));
const CP = require(path.join(ROOT, "lib/characterPictures"));
const CS = require(path.join(ROOT, "lib/characterSelfie"));
const names = (s) => (s.layers || []).map((l) => l.name);

// ---- layouts
ok(D.LAYOUTS.join() === "bold,split,framed,band,minimal" && D.CARD_LAYOUTS.join() === "classic,centred", "five poster layouts, two card layouts");
ok(D.layoutOf("a minimal elegant poster for \"Quiet Hours\"", "poster") === "minimal", "minimal / elegant -> minimal");
ok(D.layoutOf("vintage framed poster \"Jazz Night\"", "poster") === "framed", "vintage / frame -> framed");
ok(D.layoutOf("a split poster \"Fresh Bread\"", "poster") === "split", "split -> split");
ok(D.layoutOf("\"SUMMER SALE\" poster, everything $20", "poster") === "band", "sale -> band");
ok(D.layoutOf("a bold poster \"bitGen Studio\"", "poster") === "bold", "bold -> bold");
const anyL = D.layoutOf("a poster \"Garden Party\"", "poster"); ok(D.LAYOUTS.includes(anyL) && D.layoutOf("a poster \"Garden Party\"", "poster") === anyL, "no keyword: one of the five, the same every time");
ok(D.CARD_LAYOUTS.includes(D.layoutOf("business card \"Tim Paul\"", "card")), "a card: classic or centred");

const P1 = D.partsOf("a poster for \"Jazz Night\" vintage gold, $20 entry, jazz.example.com", "poster");
ok(P1.title === "Jazz Night" && P1.price === "$20" && P1.web.join() === "jazz.example.com", "parts: quoted title, price, web address");
const P2 = D.partsOf("business card \"Tim Paul\" tim@tigerart.com.au 0412 345 678 tigerart.com.au orange", "card");
ok(P2.title === "Tim Paul" && P2.web.join() === "tigerart.com.au", "an email's domain is not taken twice as the web address");
ok(P2.lines.some((l) => /0412/.test(l)), "a phone number is a contact line");
ok(!P2.lines.some((l) => /^orange$/i.test(l)), "colour words are not text on it");

const pal = D.paletteOf("orange business card");
ok(pal && /^#/.test(pal.bg) && /^#/.test(pal.ink) && /^#/.test(pal.accent), "palette: bg, ink, accent");
ok(D.paletteOf("tiger poster").accent.toLowerCase() === "#f59e2c" || D.paletteOf("tiger poster").bg.toLowerCase() === "#f59e2c", "tiger = the tiger orange");

for (const L of D.LAYOUTS) {
  const s = D.templateSpec("a poster \"Open Day\" $5 open.example.com", "poster", { layout: L });
  ok(s.layout === L && names(s).includes("Title") && s.background && !/\btext\b/i.test(String(s.background.prompt || "").replace(/no text/i, "")), "layout " + L + ": named layers, a title, a background with no text");
}
ok(names(D.templateSpec("\"SALE\" $20", "poster", { layout: "band" })).some((n) => /badge/i.test(n)), "a price gets its badge");
ok(names(D.templateSpec("\"Jazz Night\"", "poster", { layout: "framed" })).filter((n) => /frame/i.test(n)).length >= 2, "framed: a double frame");
ok(names(D.templateSpec("\"Fresh Bread\"", "poster", { layout: "split" })).some((n) => /image|picture|photo/i.test(n)), "split: an image layer");
const card = D.templateSpec("business card \"Tim Paul\" tim@tigerart.com.au tigerart.com.au", "card");
ok(card.back && (card.back.layers || []).length >= 1 && names(card).includes("Name"), "a card has its front (Name) and its back");

// ---- states and tags
const L0 = [
  { id: "p1", note: "assets.info", item: "Fridge", state: "open", looks: "a tall silver fridge, door open, milk and apples" },
  { id: "p2", note: "assets.info", item: "Fridge", state: "closed" },
  { id: "p3", note: "assets.info", item: "Fridge", state: "inventory" },
  { id: "p4", note: "assets.info", item: "White Ute" },
  { id: "p5", note: "assets.info", item: "White Ute" },
  { id: "p6", note: "rooms.info", item: "Kitchen" },
  { id: "p7", note: "wardrobe.info", item: "Black dress" },
];
const T = CP.tagsOf(L0);
ok(T.get("p1") === "fridge.open" && T.get("p2") === "fridge.closed" && T.get("p3") === "fridge.inventory", "tags: the thing, then its state");
ok(T.get("p4") === "white-ute" && T.get("p5") === "white-ute-2", "a second picture of the same gets -2");
ok(!T.has("p7"), "clothes get no tag (they ride as the outfit worn)");
const TL = CP.tagLines(L0);
ok(TL[0] === "fridge.open - Fridge, open (a tall silver fridge, door open, milk and apples)" && TL.includes("kitchen - Kitchen"), "its prompt lines: tag - thing, state (looks)");
ok(CP.about("she opens the fridge, it is open", L0).find((p) => p.item === "Fridge").id === "p1", "the words say open -> the open picture");
ok(CP.about("standing by the fridge", L0).find((p) => p.item === "Fridge").id === "p2", "no state said -> closed");
ok(CP.about("what is in the fridge inventory", L0).find((p) => p.item === "Fridge").id === "p3", "inventory said -> the inventory picture");
ok(CP.about("she opens the fridge in the kitchen", L0)[0].role === "environment", "rooms still come first");
ok(CP.about("the fridge", L0).filter((p) => p.item === "Fridge").length === 1, "one picture per thing");
const B = CP.byTags("fridge.inventory, [white-ute-2], nothing.here", L0);
ok(B.map((p) => p.id).join() === "p3,p5" && B[0].role === "object", "byTags: the named pictures, in its order, unknown ones dropped");

// on disk
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pics449-"));
const png = path.join(dir, "x.png"); fs.writeFileSync(png, Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex"));
CP.add(dir, "assets.info", "Fridge", png, "x.png"); CP.add(dir, "assets.info", "Fridge", png, "y.png");
const [a, b2] = CP.list(dir);
CP.setState(dir, a.id, "Open "); CP.setState(dir, b2.id, "closed");
ok(CP.list(dir)[0].state === "open" && CP.tagsOf(CP.list(dir)).get(b2.id) === "fridge.closed", "setState saves it, lower case; the tag follows");
CP.setState(dir, a.id, ""); ok(!("state" in CP.list(dir)[0]), "an empty state takes it off");
let threw = false; try { CP.setState(dir, "nope", "x"); } catch (e) { threw = e.status === 404; } ok(threw, "no such picture -> 404");
fs.rmSync(dir, { recursive: true, force: true });

// 3.509.0: two pictures in the same instant never share an id (one wrote over the other - this test failed about once in a few hundred runs)
{ const d = fs.mkdtempSync(path.join(os.tmpdir(), "ids449-")), f = path.join(d, "x.png"), R = Math.random; fs.writeFileSync(f, Buffer.from("89504e470d0a1a0a0000000000", "hex")); let n = 0; Math.random = () => (n++ < 3 ? 0.5 : 0.7);
  try { const a = CP.add(d, "assets.info", "Cup", f, "a.png", 1766400000000), b = CP.add(d, "assets.info", "Cup", f, "b.png", 1766400000000); ok(a.id !== b.id && CP.list(d).length === 2, "two pictures in the same millisecond, the same dice: two ids"); } finally { Math.random = R; fs.rmSync(d, { recursive: true, force: true }); } }

// the selfie's PICS: line
const w = CS.parse("NOW: in the kitchen\nPICS: fridge.open, kitchen\nSAY: look what we have\nPROMPT: she opens the fridge");
ok(w.pics.join() === "fridge.open,kitchen" && /opens the fridge/.test(w.prompt), "PICS: parsed, the prompt kept");
ok(CS.parse("PICS: none\nPROMPT: a beach").pics.length === 0, "PICS: none -> none");
ok(CS.parse("PROMPT: a beach").pics.length === 0, "no PICS line -> none");

// pins: the selfie asks for and uses them; its talk lists them; the route and the editor set the state
const sel = fs.readFileSync(path.join(ROOT, "lib/characterSelfie.js"), "utf8");
ok(/tagLines\(allPics\)/.test(sel) && /PICS: <the tags/.test(sel) && /CP\.byTags\(w\.pics/.test(sel), "the selfie asks for PICS and sends those pictures first");
ok(/PICTURES OF YOUR THINGS/.test(fs.readFileSync(path.join(ROOT, "lib/characterMind.js"), "utf8")), "its talk lists its things' pictures by tag");
const rt = fs.readFileSync(path.join(ROOT, "routes/characterPictures.js"), "utf8");
ok(/b\.do === "state"/.test(rt) && /tag: T\.get/.test(rt), "the route sets a state and lists each tag");
// the route itself, with a fake app
{
  const H = {}; const app = { get(u, ...f) { H["GET " + u] = f.pop(); }, post(u, ...f) { H["POST " + u] = f.pop(); }, use() {} };
  const C = require(path.join(ROOT, "lib/characters")), M = require(path.join(ROOT, "lib/characterMind"));
  let nm = "Pics449 Test " + process.pid, made = false;
  try { nm = C.writeProfile({ name: nm }).name || C.slug(nm); made = true; } catch (e) { try { nm = C.slug(nm); made = !!C.readProfile(nm); } catch (e2) { made = false; } }
  if (made && C.readProfile(nm)) {
    require(path.join(ROOT, "routes/characterPictures.js")).mount(app);
    const md = M.mindDir(nm); fs.mkdirSync(md, { recursive: true });
    const p2 = path.join(os.tmpdir(), "p449-" + process.pid + ".png"); fs.writeFileSync(p2, Buffer.from("89504e470d0a1a0a", "hex"));
    CP.add(md, "assets.info", "Fridge", p2, "f.png");
    const id = CP.list(md)[0].id;
    const res = () => { const r = { code: 200, body: null, status(c) { r.code = c; return r; }, json(j) { r.body = j; return r; } }; return r; };
    const r1 = res(); await_(H["POST /api/characters/pictures/do"]({ body: { name: nm, do: "state", id, state: "open" } }, r1)).then(() => {
      ok(r1.code === 200 && r1.body.pictures[0].state === "open" && r1.body.pictures[0].tag === "fridge.open", "POST do:state -> its state and tag in the list");
      try { C.remove(nm); } catch (e) { /* kept */ } fs.rmSync(md, { recursive: true, force: true }); try { fs.unlinkSync(p2); } catch (e) { /* gone */ }
      done();
    });
  } else { ok(true, "(no character store here - the route is pinned above)"); done(); }
}
function await_(x) { return Promise.resolve(x); }
async function selfieCheck() {
  // a stand-in LLM: it names fridge.open on its PICS line -> the video's references carry that very picture
  const C = require(path.join(ROOT, "lib/characters")), M = require(path.join(ROOT, "lib/characterMind")), core = require(path.join(ROOT, "lib/core"));
  const NM = "Pics449 Selfie " + process.pid;
  try {
    C.writeProfile(Object.assign(C.blank(NM), { name: NM, type: "person", age: 40, llm_file: "stand-in.gguf" }));
    const md = M.mindDir(NM); fs.mkdirSync(md, { recursive: true });
    const f = path.join(os.tmpdir(), "s449-" + process.pid + ".png"); fs.writeFileSync(f, Buffer.from("89504e470d0a1a0a", "hex"));
    for (const st of ["closed", "open", "inventory"]) { CP.add(md, "assets.info", "Fridge", f, st + ".png"); const L = CP.list(md); CP.setState(md, L[L.length - 1].id, st); }
    const openId = CP.list(md).find((x) => x.state === "open").id;
    let seen = null;
    const complete = async (y) => { seen = y; return { ok: true, text: "NOW: at home\nPICS: fridge.open\nSAY: snack time\nPROMPT: a man takes milk out of his fridge" }; };
    const r = await CS.prompt(core, { name: NM, kind: "video", now: new Date(2026, 11, 17, 10, 0), complete });
    const ask = seen && seen.messages ? seen.messages[seen.messages.length - 1].content : "";
    ok(/PICS: <the tags/.test(ask) && /fridge\.open - Fridge, open/.test(ask) && /fridge\.inventory/.test(ask), "the selfie's ASK lists its tagged pictures and asks for PICS");
    ok(r.ok && r.things[0] && r.things[0].id === openId, "the picture it named (fridge.open) is the thing in the shot - not the closed one its words would give");
    ok((r.refs || []).some((x) => x.url && x.url.includes(encodeURIComponent(openId))), "…and a reference picture of the video");
    try { C.remove(NM); } catch (e) { /* gone */ } fs.rmSync(md, { recursive: true, force: true }); try { fs.unlinkSync(f); } catch (e) { /* gone */ }
  } catch (e) { ok(false, "selfie check crashed: " + (e.stack || e)); try { C.remove(NM); } catch (e2) { /* gone */ } }
}
function done() { selfieCheck().then(done2); }
function done2() {
  const ui = fs.readFileSync(path.join(ROOT, "static/charmind.js"), "utf8");
  ok(/mindpicstate/.test(ui) && /do: "state"/.test(ui) && /mindpictag/.test(ui), "the editor: a state box and its 🏷 tag under each picture");
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
}
