#!/usr/bin/env node
/* 3.466.0 - Tim (19 Dec, the aim): "build a full movie with a self writing story with a little guidance". Picked 19 Dec: StoryBoard scenes pick
 * a 🌍 library location / part, and the screenplay writer is told the parts and what is in them.
 *   lib/scenePlace.js safePlace / choices / bestPic / pick / writerNote / sceneNote / forProject / forScene; lib/scenes.js keeps row.place
 *   (safe, fromPlan - like refs); routes/scenePlace.js GET /api/scenes/places + POST /api/scenes/:n/place; routes/characters.js tells the
 *   writer (the screenplay, an added scene, one scene's rewrite); ext/videodock/characters.js the 🌍 dropdown on each scene card. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const L = (f) => require(path.join(ROOT, "lib", f));
const SP = L("scenePlace.js"), E = L("envLibrary.js"), S = L("scenes.js"), core = L("core.js");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "place466-")); E.useBase(TMP); E.resetMigrate();
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a3c10000000049454e44ae426082", "hex"), png = path.join(TMP, "x.png"); fs.writeFileSync(png, PNG);
const P = "t_place466_" + process.pid;
(async () => {
  try {
    // ---- 1. the pure parts
    check("safePlace: {loc, sub, label, file} kept clean; nothing / no loc = none", JSON.stringify(SP.safePlace({ loc: "l1x", sub: "s2", label: "Kevins house - Kitchen", file: "../place_k.png", junk: 1 })) === '{"loc":"l1x","sub":"s2","label":"Kevins house - Kitchen","file":"place_k.png"}'
      && SP.safePlace(null) === undefined && SP.safePlace({ sub: "s2" }) === undefined && SP.safePlace({ loc: "a/../b" }).loc === "ab");
    const A = [{ id: "a1", name: "Fridge" }, { id: "a2", name: "Kettle" }, { id: "a3", name: "Lounge suite" }];
    const kevL = { id: "L1", name: "Kevins house", kind: "house", description: "a weatherboard house in the hills", subs: [
      { id: "S1", name: "Kitchen", description: "white tiles, a window over the sink", assets: ["a1", "a2"], media: [] },
      { id: "S2", name: "Lounge", description: "", assets: ["a3"], media: [] }] };
    const grill = { id: "L2", name: "Ocean Grill", kind: "restaurant", description: "", subs: [{ id: "S3", name: "Dining room", assets: [], media: [] }] };
    const rows = [{ n: 1, place: { loc: "L1", sub: "S1" } }, { n: 2 }, { n: 3, place: { loc: "L1", sub: "S2" } }, { n: 4, place: { loc: "gone" } }];
    const w = SP.writerNote(rows, [kevL, grill], A);
    check("writerNote: the places the scenes are set in - each part with its description and the things in it", /THE PLACES - from the user's 🌍 library; these scenes are SET there/.test(w)
      && /- Kevins house \(house\): a weatherboard house in the hills\n  · Kitchen: white tiles, a window over the sink \(things there: Fridge, Kettle\)\n  · Lounge \(things there: Lounge suite\)/.test(w)
      && /name one only|put one in a scene only\s+when it is in view/.test(w.replace(/\n/g, " ")) && !/Ocean Grill/.test(w.split("WHERE EACH SCENE IS SET")[0]) /* 3.501.0: his other places are named after, for the scenes not set */, w);
    check("…and where each scene is set (a place no longer in the library is left out)", /WHERE EACH SCENE IS SET:\n- scene 1: Kevins house - Kitchen\n- scene 3: Kevins house - Lounge(\n|$)/.test(w) && !/scene 4:/.test(w), w);
    const w2 = SP.writerNote([{ n: 1 }, { n: 2 }], [kevL, grill], A);
    check("writerNote: no scene set anywhere yet - the library's places the writer may use", /^\n\nPLACES YOU MAY SET SCENES IN - the user's 🌍 library/.test(w2) && /Kevins house/.test(w2) && /- Ocean Grill \(restaurant\)\n  · Dining room/.test(w2), w2);
    check("writerNote: no library places = nothing added", SP.writerNote([{ n: 1 }], [], A) === "");
    const sn = SP.sceneNote({ n: 1, place: { loc: "L1", sub: "S1" } }, [kevL], A);
    check("sceneNote (a rewrite of that scene): THIS SCENE IS SET IN Kevins house - Kitchen, its words and things; keep it there", sn === "\n\nTHIS SCENE IS SET IN: Kevins house - Kitchen: white tiles, a window over the sink (things there: Fridge, Kettle). Keep it there unless the instruction moves it; describe it with those words.", sn);
    // ---- 2. the library (a throwaway app folder) + a throwaway project's board
    const kev = E.saveLocation({ name: "Kevins house", kind: "house", description: "a weatherboard house in the hills" });
    const kit = kev.subs.find((s) => s.name === "Kitchen"), lng = kev.subs.find((s) => s.name === "Lounge"), bed = kev.subs.find((s) => s.name === "Bedroom");
    const fridge = E.saveAsset({ name: "Fridge", cls: "kitchen" });
    E.saveSub(kev.id, { id: kit.id, assets: [fridge.id], description: "white tiles, a window over the sink" });
    E.addMedia({ loc: kev.id, sub: kit.id }, png, "kitchen.png", "empty kitchen, white tiles");
    E.addMedia({ loc: kev.id, sub: kit.id }, png, "kitchen night.png", "kitchen at night, the fridge door open");
    E.addMedia({ loc: kev.id, sub: lng.id }, png, "lounge.png", "the lounge, a grey suite");
    const ch = SP.choices().find((l) => l.id === kev.id);
    check("choices(): each location with its parts, how many pictures each has and its things", ch && ch.kind === "house" && ch.subs.find((s) => s.id === kit.id).pics === 2 && ch.subs.find((s) => s.id === kit.id).things.join() === "Fridge" && ch.subs.find((s) => s.id === bed.id).pics === 0, ch);
    const bp = SP.bestPic(E.locById(kev.id), E.locById(kev.id).subs.find((s) => s.id === kit.id), "he opens the fridge at night");
    check("bestPic: the part's picture whose description fits the scene's words (the night one with the fridge open)", bp && bp.file === "kitchen night.png" && fs.existsSync(bp.path), bp);
    const st = { list: [], plan: { shots: [{ id: "clip_01", prompt: ["[Shot 1] @kevin opens the fridge at night."] }, { id: "clip_02", prompt: ["@kevin sits on the lounge."] }] } };
    S.save(S.fromPlan(st.plan, S.blank()), P);
    let r = SP.pick(P, 1, kev.id, kit.id);
    let b1 = S.load(P), r1 = S.at(b1, 1);
    check("pick(): scene 1 set in Kevins house - Kitchen; its best picture joins the scene's pictures as \"🌍 Kevins house - Kitchen\"",
      r1.place && r1.place.loc === kev.id && r1.place.sub === kit.id && r1.place.label === "Kevins house - Kitchen" && (r1.refs || []).length === 1 && r1.refs[0].label === "🌍 Kevins house - Kitchen" && r1.refs[0].file === r1.place.file
      && /scene 1 is set in Kevins house - Kitchen - its picture rides this scene \(kitchen at night, the fridge door open\)/.test(r.note), { place: r1.place, refs: r1.refs, note: r.note });
    check("…the picture is in the scene's own folder (lib/sceneRefs.js - it rides a native-audio render)", (L("sceneRefs.js").forRender(P, r1).refs || []).length === 1);
    r = SP.pick(P, 1, kev.id, lng.id); b1 = S.load(P); r1 = S.at(b1, 1);
    check("changed to the Lounge: the kitchen's picture goes, the lounge's comes - one place picture at a time", r1.place.sub === lng.id && (r1.refs || []).length === 1 && r1.refs[0].label === "🌍 Kevins house - Lounge", r1.refs);
    r = SP.pick(P, 2, kev.id, bed.id); const r2 = S.at(S.load(P), 2);
    check("a part with no picture yet: the place is set, the note says to add a picture in 🌍 Environments", r2.place && r2.place.sub === bed.id && !(r2.refs || []).length && /Bedroom has no picture yet \(add one in 🌍 Environments/.test(r.note), { place: r2.place, note: r.note });
    r = SP.pick(P, 1, "", ""); r1 = S.at(S.load(P), 1);
    check("loc \"\" = no place: the place and its picture go", !r1.place && !(r1.refs || []).length && /no 🌍 place/.test(r.note), r1);
    let e1 = ""; try { SP.pick(P, 1, "nope", ""); } catch (e) { e1 = e.message; } let e2 = ""; try { SP.pick(P, 9, kev.id, ""); } catch (e) { e2 = e.message; }
    check("an unknown place / scene is refused in words", /no such location/.test(e1) && /no scene 9/.test(e2), [e1, e2]);
    SP.pick(P, 1, kev.id, kit.id);
    const kept = S.fromPlan({ shots: [{ id: "clip_01", prompt: ["[Shot 1] @kevin opens the fridge, slower."] }, { id: "clip_02", prompt: ["@kevin sits on the lounge."] }] }, S.load(P));
    check("a rewrite of the plan (the writer, an edit) keeps the scene's place - it is the user's, like its pictures", kept.list[0].place && kept.list[0].place.sub === kit.id && (kept.list[0].refs || []).length === 1, kept.list[0]);
    const fp = SP.forProject(P);
    check("forProject: the writer's lines from the board on disk - scene 1 in the kitchen (Fridge there), scene 2 in the bedroom", /- scene 1: Kevins house - Kitchen\n- scene 2: Kevins house - Bedroom/.test(fp) && /Kitchen: white tiles, a window over the sink \(things there: Fridge\)/.test(fp), fp);
    check("forScene: one scene's place", /THIS SCENE IS SET IN: Kevins house - Kitchen/.test(SP.forScene(P, 1)) && SP.forScene(P, 9) === "");
    // ---- 3. wired in: the writer, the routes, the card
    const RC = fs.readFileSync(path.join(ROOT, "routes", "characters.js"), "utf8"), RI = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("the screenplay writer and an added scene are told the board's places; a rewrite its scene's place", (RC.match(/require\("\.\.\/lib\/scenePlace"\)\.forProject\(b\.project\)/g) || []).length === 3 /* 3.525.0: + the film's plan */ && /require\("\.\.\/lib\/scenePlace"\)\.forScene\(b\.project, r\.n\)/.test(RC));
    check("routes/scenePlace.js is mounted from routes/index.js, before the board's own routes", RI.indexOf('require("./scenePlace").mount(app)') > 0 && RI.indexOf('require("./scenePlace").mount(app)') < RI.indexOf('require("./characters").mount(app)'));
    const V = fs.readFileSync(path.join(ROOT, "ext", "videodock", "characters.js"), "utf8");
    check("the scene card: a 🌍 dropdown (each location, \"anywhere in it\", each part) that posts to /api/scenes/:n/place", /function scPlaceSel\(r\)/.test(V) && /\+ scPlaceSel\(r\)/.test(V) && /\/api\/scenes\/" \+ sel\.dataset\.scplace \+ "\/place"/.test(V) && /\(anywhere in it\)/.test(V) && /fetch\("\/api\/scenes\/places"\)/.test(V));
    // the routes through a real server
    const express = require("express"), app = express(); require(path.join(ROOT, "routes", "scenePlace.js")).mount(app);
    const host = ["127", "0", "0", "1"].join("."), srv = app.listen(0, host); await new Promise((ok) => srv.once("listening", ok));
    const url = `http://${host}:${srv.address().port}`;
    try {
      const g = await (await fetch(url + "/api/scenes/places")).json();
      check("GET /api/scenes/places: the library's places", g.ok && g.places.some((l) => l.id === kev.id && l.subs.length === kev.subs.length), g);
      const pr = await (await fetch(url + "/api/scenes/2/place", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project: P, loc: kev.id, sub: kit.id }) })).json();
      check("POST /api/scenes/2/place: scene 2 now in the kitchen, its picture among the scene's", pr.ok && pr.n === 2 && pr.place.sub === kit.id && pr.refs.length === 1 && /scene 2 is set in Kevins house - Kitchen/.test(pr.note), pr);
      const bad = await fetch(url + "/api/scenes/2/place", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project: P, loc: "nope" }) });
      check("…an unknown place: 404 in words", bad.status === 404 && /no such location/.test((await bad.json()).error || ""));
    } finally { srv.close(); }
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally {
    E.useBase(""); E.resetMigrate(); fs.rmSync(TMP, { recursive: true, force: true });
    try { fs.rmSync(core.projDir(P), { recursive: true, force: true }); } catch (e) { /* gone */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
