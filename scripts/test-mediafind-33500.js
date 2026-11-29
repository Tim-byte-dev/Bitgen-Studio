#!/usr/bin/env node
// bitGen Studio 3.35.0 - EDITOR-GAP Round 2 item 3: 🔎 AI SEARCH OF ALL MEDIA + ★ ratings / 🏷 tags / smart bins.
// lib/mediaSearch.js (the query, pure), lib/mediaIndex.js (the index + the ✨ job - the vision model, the prompts and
// Whisper stood in for by deps with real files), lib/smartBins.js, static/mediafind.js (pure part). The page is checked by
// scripts/test-mediafind-ui.js.
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const ROOT = path.join(__dirname, "..");
const Q = require(path.join(ROOT, "lib", "mediaSearch.js"));
const I = require(path.join(ROOT, "lib", "mediaIndex.js"));
const B = require(path.join(ROOT, "lib", "smartBins.js"));
const F = require(path.join(ROOT, "static", "mediafind.js"));
let P = 0, Fl = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { Fl++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "mf335_"));

(async () => {
  /* ---- the query */
  check("stem: plurals, -ing, -ed, -ies agree", Q.stem("cars") === "car" && Q.stem("running") === "run" && Q.stem("parked") === "park" && Q.stem("cities") === "city" && Q.stem("glass") === "glass");
  const p = Q.parse('the shot with the RED car at night ★3 #Golden-Hour -#blurry type:video in:gallery "wet street" -apple days:7 is:pick');
  check("parse: the words (no filler), stars, tags, kind, where, phrase, not, days, flag",
    JSON.stringify(p.words) === '["red","car","night"]' && p.min === 3 && p.tags[0] === "golden-hour" && p.notTags[0] === "blurry" && p.kind === "video"
    && p.where === "gallery" && p.phrases[0] === "wet street" && p.not[0] === "apple" && p.days === 7 && p.flag === "pick", p);
  check("parse: rating:0 / unrated, -type:sound, not:described", Q.parse("rating:0").unrated && Q.parse("-type:sound").notKind === "sound" && Q.parse("not:described").described === false);
  const now = Date.parse("2026-11-29T00:00:00Z");
  const items = [
    { key: "images/a.png", kind: "images", src: "images", name: "a.png", desc: "A crimson sedan parked on a wet street at night under neon signs.", auto: ["car", "night"], rating: 4, mtime: now / 1000 - 3600 },
    { key: "images/b.png", kind: "images", src: "images", name: "b.png", desc: "A red apple on a kitchen table in daylight.", mtime: now / 1000 - 86400 * 30 },
    { key: "video/red_car_day.mp4", kind: "video", src: "video", name: "red_car_day.mp4", desc: "A blue car on a sunny road.", tags: ["broll"], rating: 2, flag: "pick", mtime: now / 1000 - 86400 * 2 },
    { key: "sound/d.wav", kind: "sound", src: "sound", name: "d.wav", words: "We drove the cars all night long.", mtime: now / 1000 },
    { key: "output/render_17.png", kind: "images", src: "output", name: "render_17.png", prompt: "a lighthouse in a storm, cinematic", mtime: now / 1000 - 60 },
  ];
  const r1 = Q.search(items, "the shot with the red car at night", { now });
  check("\"the shot with the red car at night\": the crimson sedan at night first (all three meanings: crimson = red, sedan = car)",
    r1[0] && r1[0].key === "images/a.png" && r1[0].cover === 1 && r1[0].hits.includes("crimson") && /crimson sedan/.test(r1[0].snippet), r1);
  check("...files with only some of the words come after, the apple (red only) last; the lighthouse not at all",
    r1.length === 4 && r1[3].key === "images/b.png" && !r1.some((r) => r.key === "output/render_17.png"), r1.map((r) => [r.key, r.cover]));
  check("...the words said count (🗣 snippet)", r1.some((r) => r.key === "sound/d.wav" && /^🗣/.test(r.snippet)));
  check("the prompt it was made with counts (in:gallery, ✎ snippet)", (() => { const r = Q.search(items, "lighthouse storm in:gallery", { now }); return r.length === 1 && /^✎/.test(r[0].snippet); })());
  check("filters alone: ★2 -> rated 2+, best first", JSON.stringify(Q.search(items, "★2", { now }).map((r) => r.key)) === '["images/a.png","video/red_car_day.mp4"]');
  check("#broll, is:pick, type:sound, days:7, unrated", Q.search(items, "#broll", { now }).length === 1 && Q.search(items, "is:pick", { now })[0].key === "video/red_car_day.mp4"
    && Q.search(items, "type:sound", { now }).length === 1 && Q.search(items, "days:7", { now }).length === 4 && Q.search(items, "unrated", { now }).length === 3);
  check("-word drops a file; a phrase must be there together", !Q.search(items, "red -apple", { now }).some((r) => r.key === "images/b.png")
    && Q.search(items, '"wet street"', { now }).length === 1 && Q.search(items, '"street wet"', { now }).length === 0);
  check("the vision model's tags count (#night)", Q.search(items, "#night", { now })[0].key === "images/a.png");

  /* ---- the index */
  const pd = I.parseDesc("**A red car** on a street at night.\nIt is raining.\nTAGS: car, Night, rain, city street, wet");
  check("parseDesc: the TAGS: line becomes tags, the rest the description", pd.desc === "A red car on a street at night. It is raining." && JSON.stringify(pd.tags) === '["car","night","rain","city-street","wet"]', pd);
  check("framesAt: 15 / 50 / 85 %, one frame for a blip", JSON.stringify(I.framesAt(10)) === "[1.5,5,8.5]" && JSON.stringify(I.framesAt(0.4)) === "[0]");
  // real files: two pictures, a video, a sound
  const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000154a24f5f0000000049454e44ae426082", "hex");
  const mk = (n, b) => { const f = path.join(T, n); fs.writeFileSync(f, b || PNG); return f; };
  const files = [
    { key: "images/car.png", src: "images", kind: "images", name: "car.png", path: mk("car.png") },
    { key: "output/sky.png", src: "output", kind: "images", name: "sky.png", path: mk("sky.png") },
    { key: "video/clip.mp4", src: "video", kind: "video", name: "clip.mp4", path: mk("clip.mp4", Buffer.from("not really a movie")) },
    { key: "sound/talk.wav", src: "sound", kind: "sound", name: "talk.wav", path: mk("talk.wav", Buffer.from("RIFF")) },
  ].map((f) => { const st = fs.statSync(f.path); return Object.assign(f, { sig: I.sigOf(st), mtime: st.mtimeMs / 1000, size: st.size }); });
  const asked = [];
  const deps = {
    file: path.join(T, "media_index.json"),
    gather: () => files.slice(),
    visionReady: async () => true,
    asrReady: async () => true,
    prompt: (f) => (f.name === "sky.png" ? "a blue sky over hills" : ""),
    duration: () => 10,
    frame: (src, at, out) => { fs.writeFileSync(out, PNG); return out; },
    describe: async (shots) => { asked.push(shots.map((s) => s.originalname + "@" + path.basename(s.path).slice(-4))); return shots.map((s) => (s.originalname === "car.png" ? "A red car at night.\nTAGS: car, night" : s.originalname === "clip.mp4" ? "Two people talking in a kitchen.\nTAGS: kitchen, people" : "Clouds.\nTAGS: sky")); },
    words: async (f) => (f.name === "talk.wav" ? "hello there" : "welcome to the kitchen"),
  };
  const wait = async (id) => { for (let i = 0; i < 200; i++) { const j = I.job(id); if (j.state !== "running") return j; await new Promise((r) => setTimeout(r, 10)); } return I.job(id); };
  const j1 = await wait(I.start({}, deps).id);
  check("the ✨ job: done - 3 described (a video by 3 frames), 1 prompt, 2 heard", j1.state === "done" && j1.result.described === 3 && j1.result.prompts === 1 && j1.result.words === 2 && j1.done === j1.total, j1);
  check("...one batch to the vision model: the pictures as they are, the video as 3 frames, the search question every time",
    asked.length === 1 && asked[0].length === 5 && asked[0].filter((x) => /^clip\.mp4@\.jpg$/.test(x)).length === 3, asked);
  const st1 = I.load(deps);
  check("...the index holds desc, auto tags, prompt, words and the file's sig", st1.items["images/car.png"].desc === "A red car at night." && st1.items["images/car.png"].auto.join() === "car,night"
    && st1.items["output/sky.png"].prompt === "a blue sky over hills" && st1.items["sound/talk.wav"].words === "hello there" && st1.items["video/clip.mp4"].words === "welcome to the kitchen"
    && /^At the start: Two people talking/.test(st1.items["video/clip.mp4"].desc) && st1.items["images/car.png"].descSig === files[0].sig, st1);
  asked.length = 0;
  const j2 = await wait(I.start({}, deps).id);
  check("a second run has nothing to do (nothing changed)", j2.state === "done" && j2.total === 0 && asked.length === 0, j2);
  fs.writeFileSync(files[0].path, Buffer.concat([PNG, Buffer.from("x")])); { const s2 = fs.statSync(files[0].path); files[0].sig = I.sigOf(s2); }
  const j3 = await wait(I.start({}, deps).id);
  check("a changed file is looked at again (only that one)", j3.total === 1 && asked.length === 1 && asked[0].length === 1 && asked[0][0].startsWith("car.png"), [j3, asked]);
  const j4 = await wait(I.start({ keys: ["output/sky.png"], force: true, words: false }, deps).id);
  check("✨ Describe on one file: just that one, again", j4.total === 1 && j4.result.described === 1 && j4.result.words === 0, j4);
  const noVis = Object.assign({}, deps, { visionReady: async () => false });
  fs.writeFileSync(files[1].path, Buffer.concat([PNG, Buffer.from("yy")])); { const s3 = fs.statSync(files[1].path); files[1].sig = I.sigOf(s3); }
  const j5 = await wait(I.start({}, noVis).id);
  check("no vision model: prompts still read, the picture stays to do (and the log says where to get one)", j5.state === "done" && j5.result.described === 0
    && j5.log.some((l) => /WeVisOne-VL/.test(l)) && I.pending(files, I.load(deps), {}).map((f) => f.key).join() === "output/sky.png", j5);
  // a stuck vision model can be stopped
  const slow = Object.assign({}, deps, { describe: async (s) => { await new Promise((r) => setTimeout(r, 120)); return s.map(() => "x"); } });
  const id6 = I.start({ force: true }, slow).id;
  let refused = false; try { I.start({}, slow); } catch (e) { refused = e.status === 409; }
  I.cancel(id6);
  const j6 = await wait(id6);
  check("one run at a time (409); ⏹ cancels", refused && j6.state === "cancelled", [refused, j6.state]);
  // stars, flags, tags
  I.setMeta(["images/car.png", "video/clip.mp4"], { rating: 5, add: "B-Roll, night" }, deps);
  I.setMeta(["video/clip.mp4"], { flag: "pick", remove: "night" }, deps);
  const E = I.entries(deps);
  const car = E.find((e) => e.key === "images/car.png"), clip = E.find((e) => e.key === "video/clip.mp4");
  check("setMeta: stars + tags on two, a flag and a tag off on one", car.rating === 5 && car.tags.join() === "b-roll,night" && clip.flag === "pick" && clip.tags.join() === "b-roll", [car, clip]);
  let badR = false; try { I.setMeta(["images/car.png"], { rating: 9 }, deps); } catch (e) { badR = e.status === 400; }
  let badK = false; try { I.setMeta(["../../etc/passwd"], { rating: 1 }, deps); } catch (e) { badK = e.status === 400; }
  check("a rating past 5 and a key outside the media are refused", badR && badK);
  I.setMeta(["images/car.png"], { rating: 0, tags: "" }, deps);
  check("rating 0 + no tags: the entry keeps only what is left (desc)", (() => { const e = I.load(deps).items["images/car.png"]; return !e.rating && !e.tags && e.desc; })());
  const s = I.stats(deps);
  check("stats: total, described, rated, the tag list", s.total === 4 && s.described >= 3 && s.rated === 1 && s.tags.includes("b-roll") && s.tags.includes("kitchen"), s);
  check("the search finds what the job wrote: \"kitchen talking\" -> the clip", Q.search(I.entries(deps), "people talking in the kitchen")[0].key === "video/clip.mp4");
  files.splice(3, 1);
  await wait(I.start({}, deps).id);
  check("a file gone from disk is pruned from the index", !I.load(deps).items["sound/talk.wav"]);

  /* ---- smart bins */
  const bd = { binsFile: path.join(T, "smart_bins.json") };
  check("built-in bins are there from the start", B.list(bd).filter((b) => b.builtin).length === 4 && B.list(bd).every((b) => Q.parse(b.q)));
  const nb = B.add({ name: "Night cars", q: "car night ★3" }, bd);
  check("add a bin", /^u:/.test(nb.id) && B.list(bd).length === 5 && B.byId(nb.id, bd).q === "car night ★3");
  let dup = false; try { B.add({ name: "night CARS", q: "x" }, bd); } catch (e) { dup = e.status === 400; }
  let bi = false; try { B.remove("b:best", bd); } catch (e) { bi = e.status === 400; }
  check("a second bin with the same name, deleting a built-in: refused", dup && bi);
  B.update(nb.id, { q: "car night" }, bd); B.remove(nb.id, bd);
  check("update + remove", B.list(bd).length === 4);
  /* ---- the page's pure part */
  check("page: stars / badge / key / url", F.stars(3) === "★★★☆☆" && F.badge({ rating: 4, flag: "pick" }) === "⚑★4" && F.tileKey("output", "images", "a.png") === "output/a.png"
    && F.urlOf({ src: "output", name: "a b.png" }) === "/outputs/a%20b.png" && F.urlOf({ src: "video", kind: "video", name: "c.mp4" }) === "/passets/video/c.mp4");
  /* ---- wiring */
  const html = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8");
  const rt = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
  const srv = fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8");
  check("wiring: index.html loads mediafind.js after assetgroups.js and installs it; routes/index.js mounts the route; nothing in server.js",
    html.indexOf("/static/mediafind.js") > html.indexOf("/static/assetgroups.js") && /H3MediaFind\.install\(/.test(html) && /H3MediaFind\.decorate\(\)/.test(html)
    && /require\("\.\/mediaFind"\)\.mount\(app\)/.test(rt) && !/mediaFind|mediaIndex/.test(srv));
  const ni = fs.readFileSync(path.join(ROOT, "static", "needinstall.js"), "utf8");
  check("the vision model downloads through the Download / Cancel box (one size, picked): needinstall's vision part", /vision: \{[^}]*status: "\/api\/mediafind\/vision", addon: "wevisone", choose: true/.test(ni));

  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\n${P} passed, ${Fl} failed`);
  process.exit(Fl ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed", e && e.stack); process.exit(1); });
