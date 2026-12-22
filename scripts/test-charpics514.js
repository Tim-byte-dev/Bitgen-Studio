"use strict";
/* bitGen Studio 3.514.0: a character's profile pictures can be changed (lib/characterPics.js). Tim (23 Dec): "i tried to change the character
 * profile pictures but it reverts to the old ones too". */
const fs = require("fs"), path = require("path"), os = require("os");
const C = require("../lib/characters"), P = require("../lib/characterPics"), L = require("../lib/characterPortrait"), T = require("../lib/trainSets");
let pass = 0, fail = 0; const check = (n, c, g) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n   got " + JSON.stringify(g)); } };
const N = "t514pics", tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cp514-"));
const src = (n, s) => { const f = path.join(tmp, n); fs.writeFileSync(f, s); return f; };
const add = (n, s) => { const f = src("up", s); return C.addAsset(N, f, P.freeName(N, f, n)).file; };
const first2 = () => L.likenesses(C.readProfile(N), undefined, 2).map((x) => x.photoName).join();
try {
  C.writeProfile({ name: N });
  add("face.png", "old face"); add("body.png", "old body");
  const dir = C.charDir(N), ds = C.datasetDir(N);
  const n1 = add("face.png", "new face"), n2 = add("nbody.png", "new body");
  check("a new picture with an old one's name does not write over it", n1 === "face_2.png" && fs.readFileSync(path.join(dir, "face.png"), "utf8") === "old face", n1);
  check("the same picture again keeps its name", P.freeName(N, src("up", "new body"), "nbody.png") === "nbody.png");
  P.place(N, [n1, n2], "first");
  check("new ones first: they are the face and body used from now on", first2() === "face_2.png,nbody.png" && C.readProfile(N).images.length === 4, first2());
  P.set(N, ["nbody.png", "face_2.png", "face.png", "body.png"]);
  check("⇤ changes which is the face", first2() === "nbody.png,face_2.png", first2());
  fs.writeFileSync(path.join(dir, C.COMPOSITE), "old stitch"); fs.writeFileSync(path.join(ds, "composite.png"), "old stitch"); fs.writeFileSync(path.join(ds, "body.txt"), "cap");
  const r = P.place(N, [n1, n2], "replace"), left = C.readProfile(N).images;
  check("replace: the old ones are out of the profile", left.join() === "face_2.png,nbody.png" && r.removed.length === 2, r);
  check("out of the training dataset too, all kept in .removed", !fs.existsSync(path.join(ds, "face.png")) && !fs.existsSync(path.join(ds, "body.txt")) && fs.existsSync(path.join(dir, ".removed", "face.png")) && fs.existsSync(path.join(ds, ".removed", "body.txt")), fs.readdirSync(ds));
  const st = path.join(dir, C.COMPOSITE);
  check("the old stitched sheet is gone", !fs.existsSync(st) || fs.readFileSync(st, "utf8") !== "old stitch");
  fs.writeFileSync(path.join(ds, "composite.png"), "x");
  check("the stitched sheet is not one of the dataset's pictures", !T.files("char:" + N).some((f) => f.file === "composite.png") && T.files("char:" + N).length === 2, T.files("char:" + N));
  C.writeProfile(Object.assign(C.readProfile(N), { age: "30" }));
  check("saving the character again keeps the new pictures", first2() === "face_2.png,nbody.png", first2());
  let e = ""; try { P.set(N, ["nope.png"]); } catch (x) { e = x.message; }
  check("an unknown file changes nothing", /none of these/.test(e) && C.readProfile(N).images.length === 2, e);
} catch (e) { check("the walk", false, String(e.stack)); } finally { try { C.remove(N); } catch { /* */ } fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
