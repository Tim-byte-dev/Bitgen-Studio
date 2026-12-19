#!/usr/bin/env node
/* 3.463.0 - Tim (19 Dec): "we will keep images and videos for each location in their own location folder in root/environments/location
 * name. the assets will go into a folder called root/assets/asset class ... kevins house will have sub locations, lounge, bedroom, office,
 * kitchen, backyard, front yard, front of house, rear of house etc ... add a create dataset button from the images, each field can add more
 * pictures with description (kevins house - kitchen - fridge doors open)" + "it would be good if bitgen could compose them from the
 * reference images. creating the dataset will just be a folder with the relevant pictures/videos" + (3.462) "assets only have to be added
 * as refs when they are in the fov of the character".
 *  1. lib/envLibrary.js in a scratch app folder: environments/<Location>/<Sub>/, assets/<Class>/<Asset>/; a house's parts ready; renames move
 *     folders; pictures + videos with descriptions; Windows-safe names.
 *  2. ✨ buildPlan (the empty kitchen + its FIXED assets, never movable ones); adopt marks a built picture; 🗂 dataset (+ .txt captions).
 *  3. picsFor: the part the words name, the picture whose description fits ("fridge doors open"), built first; a thing already in a built
 *     picture is not sent again; a movable one only in view. A character whose home IS the location: "home" / "kitchen" there.
 *  4. 3.462.0's library moved into the folders once. The docker's pure parts. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const E = require(path.join(ROOT, "lib", "envLibrary.js"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "env463-")); E.useBase(TMP); E.resetMigrate();
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex"), png = path.join(TMP, "x.png"); fs.writeFileSync(png, PNG);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypmp42"), Buffer.alloc(16)]), mp4 = path.join(TMP, "x.mp4"); fs.writeFileSync(mp4, MP4);
(async () => {
  try {
    // ---- 1. the folders
    const kev = E.saveLocation({ name: "Kevins house", kind: "house", description: "a weatherboard house in the hills" });
    check("a house comes with its parts ready (front of house … kitchen … rear of house) in environments/Kevins house/",
      kev.subs.map((s) => s.name).join() === "Front of house,Front yard,Lounge,Kitchen,Bedroom,Bathroom,Office,Backyard,Rear of house" && fs.existsSync(path.join(TMP, "environments", "Kevins house", "location.json")));
    const kit = kev.subs.find((s) => s.name === "Kitchen");
    const fridge = E.saveAsset({ name: "Fridge", cls: "kitchen", description: "a tall silver double-door fridge" });
    const table = E.saveAsset({ name: "Dining table", cls: "furniture" });
    const dog = E.saveAsset({ name: "Dog", cls: "animals", description: "a golden retriever" });
    check("assets in assets/<Class>/<Asset>/ - movable by class (animals yes, kitchen no)", fs.existsSync(path.join(TMP, "assets", "kitchen", "Fridge", "asset.json")) && fs.existsSync(path.join(TMP, "assets", "animals", "Dog")) && dog.movable === true && fridge.movable === false);
    E.addMedia({ asset: fridge.id }, png, "fridge.png", "silver fridge"); E.addMedia({ asset: table.id }, png, "table.jpg"); E.addMedia({ asset: dog.id }, png, "dog.png");
    E.saveSub(kev.id, { id: kit.id, assets: [fridge.id, table.id, dog.id, "nope"], description: "white tiles, a window over the sink" });
    E.addMedia({ loc: kev.id, sub: kit.id }, png, "kitchen.png", "empty kitchen, white tiles");
    E.addMedia({ loc: kev.id, sub: kit.id }, mp4, "walk.mp4", "a walk through");
    const k1 = E.locById(kev.id).subs.find((s) => s.id === kit.id);
    check("a part keeps its assets (never an unknown id), pictures and videos with their descriptions, in its own folder",
      k1.assets.join() === [fridge.id, table.id, dog.id].join() && k1.media.map((m) => m.type + ":" + m.desc).join() === "image:empty kitchen, white tiles,video:a walk through"
      && fs.existsSync(path.join(TMP, "environments", "Kevins house", "Kitchen", "kitchen.png")) && fs.existsSync(path.join(TMP, "environments", "Kevins house", "Kitchen", "walk.mp4")));
    E.addMedia({ loc: kev.id, sub: kit.id }, png, "kitchen.png", "kitchen at night");
    check("the same file name twice -> kitchen (2).png, nothing overwritten", E.locById(kev.id).subs.find((s) => s.id === kit.id).media.some((m) => m.file === "kitchen (2).png"));
    let bad = ""; try { const t = path.join(TMP, "t.txt"); fs.writeFileSync(t, "not a picture at all"); E.addMedia({ loc: kev.id, sub: kit.id }, t, "t.png"); } catch (e) { bad = e.message; }
    check("a file that is not a picture or a video is refused", /not a picture/.test(bad), bad);
    E.saveLocation({ id: kev.id, name: "Kevin's house: hills?" });
    const kev2 = E.locById(kev.id);
    check("renamed: the folder moves (Windows-safe name), the id and the pictures stay", kev2.name === "Kevin's house: hills?" && path.basename(kev2.dir) === "Kevin's house hills" && fs.existsSync(path.join(kev2.dir, "Kitchen", "kitchen.png")));
    E.saveSub(kev.id, { name: "Garage" }); E.saveSub(kev.id, { id: kit.id, name: "Kitchen and dining" });
    const kev3 = E.locById(kev.id);
    check("＋ a part of its own; a part renamed moves its folder", kev3.subs.some((s) => s.name === "Garage") && fs.existsSync(path.join(kev3.dir, "Kitchen and dining", "kitchen.png")));
    E.saveSub(kev.id, { id: kit.id, name: "Kitchen" });
    check("safe(): reserved names and bad characters", E.safe("con") === "_con" && E.safe('a<b>:c|d?') === "a b c d" && E.safe("trailing dots...") === "trailing dots");
    // ---- 2. ✨ build + 🗂 dataset
    const plan = E.buildPlan(E.locById(kev.id), kit.id, E.assets());
    check("✨ buildPlan: picture 1 = the EMPTY kitchen, then its fixed assets (fridge, table) - the dog (movable) is never built in",
      plan.ok && plan.refs.length === 3 && plan.refs[0].name === "kitchen.png" && plan.refs[0].role === "environment" && plan.refs.slice(1).map((r) => r.why).join() === "Fridge,Dining table"
      && !plan.refs.some((r) => r.why === "Dog") && /exactly as in picture 1/.test(plan.prompt) && /the fridge from picture 2/.test(plan.prompt) && /over the sink\. Photographic/.test(plan.prompt) && plan.from.length === 2, plan);
    const bed = E.locById(kev.id).subs.find((s) => s.name === "Bedroom");
    check("✨ with no picture of the part / no fixed asset: says what to add first", /add a picture of the bedroom first/.test(E.buildPlan(E.locById(kev.id), bed.id, E.assets()).why));
    // a finished build lands in the part (adopt finds it in the project's output)
    const fakeCore = { getProject: () => "p", pDir: () => TMP, projDir: () => TMP, OUTPUT_DIR: TMP };
    fs.copyFileSync(png, path.join(TMP, "out_1.png"));
    const m = E.adopt({ loc: kev.id, sub: kit.id }, "out_1.png", "✨ built - with Dining table, Fridge", plan.from, fakeCore);
    check("a finished build is saved in the part, marked ✨ built with the assets it holds", m.built === true && m.from.join() === plan.from.join() && fs.existsSync(path.join(E.locById(kev.id).dir, "Kitchen", "out_1.png")));
    const ds = E.dataset(kev.id);
    const dfiles = fs.readdirSync(ds.dir).sort();
    check("🗂 dataset: every picture / video copied with a caption .txt (\"Kevin's house…, kitchen - empty kitchen, white tiles\")",
      ds.count === 4 && dfiles.filter((f) => /\.txt$/.test(f)).length === 4 && dfiles.some((f) => /\.mp4$/.test(f))
      && /, kitchen - empty kitchen, white tiles\. a weatherboard house/.test(fs.readFileSync(path.join(ds.dir, "Kitchen - kitchen.txt"), "utf8")), dfiles);
    // ---- 3. shots
    const L = E.locById(kev.id), A = E.assets();
    const p1 = E.picsFor(L, "she opens the fridge in the kitchen", A);
    check("picsFor: the kitchen's BUILT picture (the fridge is in it - not sent again)", p1.length === 1 && p1[0].file === "out_1.png" && p1[0].role === "environment", p1);
    E.setMedia({ loc: kev.id, sub: kit.id }, "kitchen (2).png", { desc: "kitchen at night, fridge doors open" });
    const p2 = E.picsFor(E.locById(kev.id), "the fridge doors open in the kitchen at night", A);
    check("the picture whose description fits wins (\"fridge doors open\"); a fixed thing not in it rides when named", p2[0].file === "kitchen (2).png" && p2.some((x) => x.item === "Fridge"), p2);
    const p3 = E.picsFor(E.locById(kev.id), "she pets the dog in the kitchen", A), p4 = E.picsFor(E.locById(kev.id), "she cooks in the kitchen", A);
    check("a movable thing (the dog) rides only when in view", p3.some((x) => x.item === "Dog" && x.kind === "animal") && !p4.some((x) => x.item === "Dog"), [p3, p4]);
    const blk = E.block(L, A, L.subs.find((s) => s.id === kit.id));
    check("its LLM's lines: the place, which part it is in, the parts and what is in them", /THE PLACE - Kevin's house: hills\?: a weatherboard house/.test(blk) && /You are in the kitchen/.test(blk) && /- Kitchen: white tiles, a window over the sink \(Fridge, Dining table, Dog\)/.test(blk), blk);
    check("locationFor: by name; a character whose home IS it - \"home\" and \"kitchen\" are there", E.locationFor("kevin's house: hills?", {}).loc.id === kev.id
      && E.locationFor("home", { home_location: kev.id }).home === true && E.locationFor("kitchen", { home_location: kev.id }).sub.name === "Kitchen" && E.locationFor("kitchen", {}) === null);
    // removing
    E.removeAsset(table.id);
    check("an asset deleted leaves every part it was in", !E.locById(kev.id).subs.some((s) => s.assets.includes(table.id)) && !fs.existsSync(path.join(TMP, "assets", "furniture", "Dining table")));
    E.saveSub(kev.id, { id: bed.id, do: "remove" }); check("a part removed - its folder too", !E.locById(kev.id).subs.some((s) => s.id === bed.id));
    // ---- 4. 3.462.0's library moves in once
    const T2 = fs.mkdtempSync(path.join(os.tmpdir(), "env463m-")); fs.mkdirSync(path.join(T2, "envlibrary", "pictures"), { recursive: true }); fs.copyFileSync(png, path.join(T2, "envlibrary", "pictures", "q1.png"));
    fs.writeFileSync(path.join(T2, "envlibrary", "environments.json"), JSON.stringify({ entries: [{ id: "l1", kind: "location", name: "Ocean Grill", notes: "seafood", here: ["a1"], pictures: [{ id: "q1", file: "q1.png", looks: "dim" }] }, { id: "a1", kind: "animal", name: "Octopus", notes: "red", pictures: [] }] }));
    E.useBase(T2); E.resetMigrate();
    const og = E.locations()[0], oc = E.assets()[0];
    check("3.462.0's library moved once: a location with an Overview part (its picture), its things as assets by class",
      og.name === "Ocean Grill" && og.subs[0].name === "Overview" && og.subs[0].media[0].desc === "dim" && oc.cls === "animals" && og.subs[0].assets[0] === oc.id && fs.existsSync(path.join(T2, "envlibrary.moved")));
    E.useBase(TMP); fs.rmSync(T2, { recursive: true, force: true });
    // ---- the docker
    const ED = require(path.join(ROOT, "ext", "envdock", "envdock.js")), S = { locations: E.locations(), assets: E.assets(), movable: [...E.MOVABLE] };
    check("the docker: lists by tab / class / find; a card's line; a strip of pictures with their descriptions",
      ED.filterOf(S, "asset", "", "animals").map((a) => a.name).join() === "Dog" && /^House · 9 parts · 4 pictures$/.test(ED.subOf(S.locations[0], S)) && /^Animals \(movable\) · Kevin's house: hills\? ▸ Kitchen$/.test(ED.subOf(S.assets.find((a) => a.name === "Dog"), S))
      && /class="evddesc" type="text" value="empty kitchen, white tiles"/.test(ED.mediaHtml(S.locations[0].subs.find((s) => s.name === "Kitchen").media, "loc=x&sub=y")), [ED.subOf(S.locations[0], S)]);
    const H = fs.readFileSync(path.join(ROOT, "ext", "envdock", "dock.html"), "utf8"), RI = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("the docker's two tabs + class filter; the routes mounted from routes/index.js", /data-tab="location"/.test(H) && /data-tab="asset"/.test(H) && /id="evdCls"/.test(H) && /require\("\.\/envLibrary"\)\.mount\(app\)/.test(RI));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { E.useBase(""); E.resetMigrate(); fs.rmSync(TMP, { recursive: true, force: true }); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
