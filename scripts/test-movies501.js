#!/usr/bin/env node
/* bitGen Studio 3.501.0 - THE MOVIE: the writer picks each scene's place, and the place's 🧬 LoRAs ride its scene. Tim (22 Dec), from the
 * open ideas: "the writer picking each scene's place itself" + "a location's LoRA riding its scenes" ("then move onto the movies idea").
 *   lib/scenePlace.js resolve / settle / savePlaced / withPlace + lib/scenes.js place_said, against a REAL 🌍 library in a temp folder and a
 *   throwaway project's board: a plan whose shots name places -> the scenes set there with the place's picture (by: "writer"); the user's own
 *   pick never moved; a name not in the library left as words; a clear by the user drops the writer's choice; the place's LoRAs join the
 *   cast's (6 at most, its part / kind only). */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const L = (f) => require(path.join(ROOT, "lib", f));
const SP = L("scenePlace.js"), E = L("envLibrary.js"), S = L("scenes.js"), core = L("core.js");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "movies501-")); E.useBase(TMP); E.resetMigrate();
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a3c10000000049454e44ae426082", "hex"), png = path.join(TMP, "x.png"); fs.writeFileSync(png, PNG);
const P = "t_movies501_" + process.pid, P2 = P + "b";
let RUN_ROUTE = null;
(async () => {
try {
  // ---- pure
  const Lx = [{ id: "kh", name: "Kevins house", subs: [{ id: "k", name: "Kitchen" }, { id: "g", name: "Garden" }] }, { id: "og", name: "Ocean Grill", subs: [] }];
  const rs = ["Kevins house - Kitchen", "the kitchen at Kevin's house", "Ocean Grill", "a beach at dawn", "KEVINS HOUSE / garden"].map((t) => SP.resolve(t, Lx));
  check("resolve: the writer's words -> the place and its part (any order, case, \"Kevin's\"); a place not in the library = null",
    rs[0].loc === "kh" && rs[0].sub === "k" && rs[1].sub === "k" && rs[2].loc === "og" && !rs[2].sub && rs[3] === null && rs[4].sub === "g", rs);
  check("the writer is told to name every shot's place (\"place\": \"<place> - <part>\") - with places picked or none yet",
    /"place": "Kevins house - Kitchen"/.test(SP.PLACE_FIELD) && SP.writerNote([{ n: 1 }], Lx, []).includes(SP.PLACE_FIELD) && SP.writerNote([{ n: 1, place: { loc: "kh", sub: "k" } }, { n: 2 }], Lx, []).includes(SP.PLACE_FIELD)
      && /OTHER PLACES OF THE USER'S \(for the scenes not listed above\): Ocean Grill/.test(SP.writerNote([{ n: 1, place: { loc: "kh", sub: "k" } }], Lx, [])));
  check("sceneNote (a rewrite): a scene with no place / the writer's place may be (re)placed; the user's own stays fixed",
    /PLACES THIS SCENE MAY BE SET IN/.test(SP.sceneNote({ n: 2 }, Lx, [])) && /it is set in Kevins house - Kitchen now/.test(SP.sceneNote({ n: 2, place: { loc: "kh", sub: "k", label: "Kevins house - Kitchen", by: "writer" } }, Lx, []))
      && /^\n\nTHIS SCENE IS SET IN: Kevins house - Kitchen/.test(SP.sceneNote({ n: 2, place: { loc: "kh", sub: "k" } }, Lx, [])));
  check("safePlace keeps who chose it (by: \"writer\" only)", SP.safePlace({ loc: "kh", by: "writer" }).by === "writer" && SP.safePlace({ loc: "kh", by: "tim" }).by === undefined);

  // ---- the real library + a throwaway board
  const kev = E.saveLocation({ name: "Kevins house", kind: "house", description: "a weatherboard house in the hills" });
  const kit = kev.subs.find((s) => s.name === "Kitchen"), lng = kev.subs.find((s) => s.name === "Lounge");
  E.addMedia({ loc: kev.id, sub: kit.id }, png, "kitchen.png", "the kitchen at night");
  E.addMedia({ loc: kev.id, sub: lng.id }, png, "lounge.png", "the lounge, a grey suite");
  const og = E.saveLocation({ name: "Ocean Grill", kind: "restaurant", description: "a seafood restaurant on the pier" });
  const plan = { shots: [
    { id: "clip_01", prompt: ["@kevin opens the fridge at night."], place: "Kevins house - Kitchen" },
    { id: "clip_02", prompt: ["@kevin and Ann eat oysters."], place: "Ocean Grill" },
    { id: "clip_03", prompt: ["@kevin walks on the sand."], place: "a beach at dawn" },
    { id: "clip_04", prompt: ["@kevin dozes off."], place: "Kevins house - Lounge" }] };
  const st0 = S.fromPlan(plan, S.blank());
  check("fromPlan: each shot's place kept on its row as place_said (the safe board keeps it)", S.safe(st0).list.map((r) => r.place_said).join("|") === "Kevins house - Kitchen|Ocean Grill|a beach at dawn|Kevins house - Lounge");
  S.save(S.fromPlan({ shots: plan.shots.map((x) => ({ id: x.id, prompt: x.prompt })) }, S.blank()), P);
  SP.pick(P, 4, kev.id, kit.id);   // Tim set scene 4 in the kitchen himself, before the writer
  const b = SP.savePlaced(S.fromPlan(plan, S.load(P)), P);
  const at = (n) => S.at(S.load(P), n);
  check("savePlaced: scene 1 set in Kevins house - Kitchen BY THE WRITER, with the kitchen's picture among its pictures",
    at(1).place && at(1).place.loc === kev.id && at(1).place.sub === kit.id && at(1).place.by === "writer" && (at(1).refs || []).some((x) => x.file === at(1).place.file && /🌍 Kevins house - Kitchen/.test(x.label)), at(1));
  check("…scene 2 at Ocean Grill (no picture yet - said); scene 3's beach is not one of his places - left as words, said",
    at(2).place && at(2).place.loc === og.id && at(2).place.by === "writer" && !at(3).place && (b.place_notes || []).some((t) => /scene 3: the writer set it in "a beach at dawn" - not a 🌍 place of yours/.test(t))
      && (b.place_notes || []).some((t) => /scene 2 is set in Ocean Grill.*the writer's choice/.test(t)), b.place_notes);
  check("…scene 4: HIS pick (the kitchen) stays, though the writer named the lounge", at(4).place.sub === kit.id && at(4).place.by === undefined, at(4).place);
  const p2 = plan.shots.map((x) => (x.id === "clip_01" ? { ...x, place: "Kevins house - Lounge" } : x));
  SP.savePlaced(S.fromPlan({ shots: p2 }, S.load(P)), P);
  check("a rewrite that moves scene 1 to the lounge: the writer's own place follows (the kitchen picture goes, the lounge's comes)",
    at(1).place.sub === lng.id && at(1).place.by === "writer" && (at(1).refs || []).filter((x) => /^🌍/.test(x.label)).length === 1 && /Lounge/.test(at(1).refs.find((x) => /^🌍/.test(x.label)).label), at(1).refs);
  SP.pick(P, 2, "");
  SP.savePlaced(S.fromPlan({ shots: plan.shots.map((x) => ({ id: x.id, prompt: x.prompt })) }, S.load(P)), P);
  check("he clears scene 2's place: the writer's choice goes with it (not put back on the next save)", !at(2).place && !at(2).place_said, at(2));
  check("a shot written without a place keeps the place the writer named before", at(1).place_said === "Kevins house - Lounge" && at(1).place.sub === lng.id);

  // ---- the place's LoRAs ride its scene
  E.saveLocLora(kev.id, { path: "places/kevins_house.safetensors", weight: 0.6, kind: "both", trigger: "kvnhouse" });
  E.saveLocLora(kev.id, { path: "places/kevins_lounge.safetensors", weight: 0.5, kind: "video", sub: lng.id });
  E.saveLocLora(kev.id, { path: "places/kevins_kitchen.safetensors", weight: 0.7, kind: "both", sub: kit.id });
  E.saveLocLora(kev.id, { path: "places/kevins_house_stills.safetensors", weight: 0.7, kind: "image" });
  const cast = { loras: [{ path: "chars/kevin.safetensors", weight: 0.8 }], triggers: ["kvn"], notes: ["Kevin: LoRA chars/kevin.safetensors @ 0.8"] };
  const w1 = SP.withPlace(cast, at(1), "video");
  check("withPlace: the scene in the lounge - the cast's LoRA first, then the whole house's and the LOUNGE's (not the kitchen's, not a picture-only one); its trigger; said",
    w1.loras.map((x) => x.path).join() === "chars/kevin.safetensors,places/kevins_house.safetensors,places/kevins_lounge.safetensors" && w1.triggers.join() === "kvn,kvnhouse"
      && w1.notes.some((t) => /^🌍 Kevins house - Lounge: LoRA places\/kevins_lounge\.safetensors @ 0\.5$/.test(t)) && cast.loras.length === 1, w1);
  const six = { loras: [1, 2, 3, 4, 5].map((i) => ({ path: "c" + i + ".safetensors", weight: 0.5 })), triggers: [], notes: [] };
  check("…6 LoRAs at most together; a scene with no place / a place with no LoRAs = the cast's as they were", SP.withPlace(six, at(1), "video").loras.length === 6 && SP.withPlace(cast, at(3), "video") === cast && SP.withPlace(cast, at(2), "video") === cast);
  RUN_ROUTE = { kev, kit, og };
  const RC = fs.readFileSync(path.join(ROOT, "routes", "characters.js"), "utf8");
  check("routes: every scene render path joins the place's LoRAs (3 x withPlace over forCast); the writer's saves settle the places (savePlaced)",
    (RC.match(/require\("\.\.\/lib\/scenePlace"\)\.withPlace\(require\("\.\.\/lib\/characterLoras"\)\.forCast\(/g) || []).length === 3 && (RC.match(/require\("\.\.\/lib\/scenePlace"\)\.savePlaced\(/g) || []).length === 4);
  // ---- ＋ Add scene through the REAL route (routes/characters.js) with a stand-in model: the new scene set where the writer said
  if (RUN_ROUTE) {
    const LC = L("llmChat.js"), c0 = LC.complete; let asked = null;
    LC.complete = async (_core, y) => { asked = y; return { ok: true, text: JSON.stringify({ shots: [{ id: "x", prompt: ["Kevin pours a coffee by the window."], place: "the kitchen at Kevin's house" }] }) }; };
    const express = require("express"), app = express(); app.use(express.json());
    require(path.join(ROOT, "routes", "characters.js")).mount(app);
    const host = ["127", "0", "0", "1"].join("."), srv = app.listen(0, host); await new Promise((ok) => srv.once("listening", ok));
    try {
      const r = await (await fetch(`http://${host}:${srv.address().port}/api/scenes/add`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project: P2, text: "Kevin makes coffee in the morning" }) })).json();
      const last = (S.load(P2).list || []).slice(-1)[0] || {};
      check("＋ Add scene (the real route, a stand-in model): the model is told the places and to name one; the new scene is set in Kevins house - Kitchen by the writer, with its picture",
        r.ok && asked && /Give EVERY shot a "place" field/.test(asked.messages.map((m) => m.content).join("\n")) && last.place && last.place.sub === RUN_ROUTE.kit.id && last.place.by === "writer"
          && (last.refs || []).some((x) => /🌍 Kevins house - Kitchen/.test(x.label)) && (r.place_notes || []).length >= 1, { r: { ok: r.ok, error: r.error, notes: r.place_notes }, last });
    } finally { LC.complete = c0; srv.close(); }
  }
} catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
finally {
  E.useBase(""); E.resetMigrate(); fs.rmSync(TMP, { recursive: true, force: true });
  for (const x of [P, P2]) { try { fs.rmSync(core.projDir(x), { recursive: true, force: true }); } catch (e) { /* gone */ } }
}
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})();
