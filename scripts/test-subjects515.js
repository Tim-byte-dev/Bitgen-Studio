"use strict";
/* bitGen Studio 3.515.0: LoRAs of anything, not only characters; their pictures in datasets/<name> (lib/trainSubjects.js). Tim (23 Dec): "other
 * loras should be able to be made too, not just character loras, save datasets for non character models in root/datasets/data set name". */
const fs = require("fs"), path = require("path");
const SU = require("../lib/trainSubjects"), LT = require("../lib/loraTrain"), T = require("../lib/trainSets"), CT = require("../lib/characterTrain"), N = {};
let pass = 0, fail = 0; const check = (n, c, g) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n   got " + JSON.stringify(g)); } };
new Function("module", "window", fs.readFileSync(path.join(__dirname, "../static/trainnew.js"), "utf8"))({ exports: N }, undefined);
check("eight kinds, each with its captions, samples and tip", SU.LIST.length === 8 && SU.LIST.every((s) => s.caption && s.tip && s.samples.length >= 3 && s.samples.every((x) => x.includes("[trigger]"))));
check("a style's caption does not name the style", /Do not mention the art style/.test(SU.ask("style")) && SU.ask("") === "" && SU.ask("nope") === "");
const n = LT.normalize({ name: "x", subject: "style" });
check("a new style job starts with a style's sample prompts, not portraits", n.subject === "style" && n.sample_prompts.join() === SU.samples("style").join(), n.sample_prompts);
check("your own prompts stay; an old job is as it was", LT.normalize({ name: "x", subject: "style", sample_prompts: ["mine"] }).sample_prompts.join() === "mine" && LT.normalize({ name: "x" }).subject === "" && /portrait/.test(LT.normalize({ name: "x" }).sample_prompts[0]));
check("the character editor's things say what they are", SU.ofNote("self") === "character" && SU.ofNote("wardrobe") === "clothing" && SU.ofNote("home") === "place" && SU.ofNote("assets") === "object");
check("＋ New job: a character's pictures are not offered for a style; another dataset open is", N.H3TrainNew.start("char:Riley", "style") === "" && N.H3TrainNew.start("char:Riley", "character") === "char:Riley" && N.H3TrainNew.start("ds:neon", "style") === "ds:neon");
const A = "t515_a", B = "t515_b", DS = "t515_ds"; const wipe = (r) => { try { fs.rmSync(T.dirOf(r), { recursive: true, force: true }); } catch { /* */ } };
(async () => {
  try {
    T.create(DS); LT.save({ name: B, subject: "object", trigger: "zmug", dataset: "ds:" + DS }); LT.addImage(B, "p.png", Buffer.from("pic"));
    check("its pictures are in <app>/datasets/<name>", fs.existsSync(path.join(T.R.dsRoot(), DS, "p.png")) && path.basename(T.R.dsRoot()) === "datasets", T.dirOf("ds:" + DS));
    LT.save({ name: A, subject: "style" }); LT.addImage(A, "own.png", Buffer.from("own")); LT.save({ name: B, subject: "object", dataset: "job:" + A });
    const ref = LT.toShared(A);
    check("📁 Move: a job's own pictures go to datasets/<job>, both jobs follow", ref === "ds:" + A && LT.refOf(A) === ref && LT.refOf(B) === ref && LT.dataset(A).length === 1 && LT.dataset(B).length === 1 && fs.existsSync(path.join(T.R.dsRoot(), A, "own.png")), [ref, LT.refOf(A), LT.refOf(B)]);
    LT.remove(A); check("the job deleted: its dataset stays", fs.existsSync(path.join(T.R.dsRoot(), A, "own.png")));
    let asked = ""; T.autoCaption("ds:" + A, { prompt: SU.ask("object"), trigger: "zmug" }, async (_f, o) => { asked = o.prompt; return "a mug on a desk, morning light"; });
    for (let i = 0; i < 50 && T.state().busy; i++) await new Promise((r) => setTimeout(r, 20));
    check("✨ asks for an object's caption, the trigger in front", asked === SU.ask("object") && T.files("ds:" + A)[0].caption === "zmug, a mug on a desk, morning light", [asked, T.files("ds:" + A)]);
    let e = null; try { LT.toShared("t515_none"); } catch (x) { e = x; } check("no such job: said", e && e.status === 404);
  } catch (e) { check("the walk", false, String(e.stack)); } finally { for (const j of [A, B]) try { LT.remove(j); } catch { /* */ } wipe("ds:" + A); wipe("ds:" + DS); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
