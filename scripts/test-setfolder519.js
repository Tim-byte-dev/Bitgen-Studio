#!/usr/bin/env node
/* bitGen Studio 3.519.0 - 📂 a folder on this PC as a training dataset (lib/trainSets.js addFolder). Tim (23 Dec): "please add folder select to
 * dataset choice in lora creator so i can use a dataset from previously installed ai-toolkit". Pure files in a temp folder. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const T = require(path.join(ROOT, "lib", "trainSets.js")), D = require(path.join(ROOT, "lib", "trainData.js")), LT = require(path.join(ROOT, "lib", "loraTrain.js"));
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const W = fs.mkdtempSync(path.join(os.tmpdir(), "setfolder519-"));
const mk = (d, n, cap) => { fs.mkdirSync(d, { recursive: true }); for (let i = 0; i < n; i++) { fs.writeFileSync(path.join(d, `p${i}.png`), PNG); if (cap) fs.writeFileSync(path.join(d, `p${i}.txt`), cap + " " + i); } };
const bad = (p) => { try { T.addFolder(p); return ""; } catch (e) { return e.message; } };
try {
  const kit = path.join(W, "old ai-toolkit"), mine = path.join(W, "kit in use"), app = path.join(W, "app datasets");
  mk(path.join(kit, "datasets", "cats"), 3, "a cat"); mk(path.join(kit, "datasets", "dogs"), 2); mk(path.join(kit, "datasets", "cats", "_latent_cache"), 1); mk(path.join(kit, "assets"), 1); fs.writeFileSync(path.join(kit, "run.py"), "");
  mk(path.join(mine, "datasets", "birds"), 1); mk(path.join(app, "own"), 1); mk(path.join(W, "some pics"), 4); mk(path.join(W, "empty kit", "datasets"), 0); fs.writeFileSync(path.join(W, "empty kit", "run.py"), "");
  let cfg = []; Object.assign(T.R, { folders: () => cfg, saveFolders: (l) => { cfg = l; }, aitkSets: () => path.join(mine, "datasets"), dsRoot: () => app, charList: () => [], envList: () => [], jobList: () => [] });
  const r = T.addFolder(kit), S = () => T.sets();
  check("an ai-toolkit's own folder picked: each dataset in it (not its assets, nor _latent_cache), nothing copied", r.length === 2 && cfg.map((x) => x.name).join() === "cats,dogs" && T.dirOf(r[0]) === path.join(kit, "datasets", "cats") && fs.readdirSync(app).join() === "own", [r, cfg]);
  check("they are in the list with their counts and captions, where they are; the ai-toolkit bitGen uses is listed by itself", S().some((x) => x.label === "📂 cats" && x.count === 3 && x.captioned === 3 && x.path === path.join(kit, "datasets", "cats")) && S().some((x) => x.ref === "aitk:birds" && x.count === 1), S());
  check("its files read, and a caption edited goes into that folder", T.files(r[0])[1].caption === "a cat 1" && T.setCaption(r[0], "p1.png", "a black cat") && fs.readFileSync(path.join(kit, "datasets", "cats", "p1.txt"), "utf8") === "a black cat");
  check("its datasets folder, or one dataset, picked again = the same ones", T.addFolder(path.join(kit, "datasets")).join() === r.join() && T.addFolder('"' + path.join(kit, "datasets", "dogs") + path.sep + '"').join() === r[1] && cfg.length === 2);
  check("any folder of pictures; one that bitGen has already is that one", T.addFolder(path.join(W, "some pics")).length === 1 && T.addFolder(path.join(app, "own"))[0] === "ds:own" && T.addFolder(path.join(mine, "datasets", "birds"))[0] === "aitk:birds" && cfg.length === 3, cfg);
  check("said why not: no pictures there, an ai-toolkit with none, no such folder, not a whole path", /has no pictures in its datasets folder/.test(bad(path.join(W, "empty kit"))) && /no pictures or clips/.test(bad(path.join(W, "empty kit", "datasets"))) && /no such folder/.test(bad(path.join(W, "nope"))) && /whole path/.test(bad("x/y")), [bad(path.join(W, "empty kit")), bad("x/y")]);
  T.drop(r[0]); check("🗑 only takes it off the list; its folder stays, and adding it again gives jobs the same dataset back", !S().some((x) => x.ref === r[0]) && fs.existsSync(path.join(kit, "datasets", "cats", "p0.png")) && T.addFolder(path.join(kit, "datasets", "cats"))[0] === r[0]);
  fs.renameSync(path.join(W, "some pics"), path.join(W, "moved")); check("a folder that is away stays in the list and says so", S().some((x) => /not there now/.test(x.label) && x.count === 0));
  check("a job keeps such a dataset; a path is not one", LT.dsOf({ dataset: r[0] }) === r[0] && LT.dsOf({ dataset: "aitk:birds" }) === "aitk:birds" && LT.dsOf({ dataset: "dir" }) === "" && T.parseRef("dir:../x") === null && T.parseRef("dir:/etc") === null);
  const job = path.join(W, "job"), src = path.join(kit, "datasets", "cats"); const q = D.ready(src, job, "cats", ["p0.png", "p1.png", "p2.png"], (c) => LT.withTrigger(c, "c4t"));
  check("a model that needs the trigger word in the captions gets its own copies - the folder's are as they were", q.dir === path.join(job, "dataset_run") && /c4t/.test(fs.readFileSync(path.join(q.dir, "p0.txt"), "utf8")) && fs.readFileSync(path.join(src, "p0.txt"), "utf8") === "a cat 0" && fs.existsSync(path.join(q.dir, "p2.png")), q);
} catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
fs.rmSync(W, { recursive: true, force: true });
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
