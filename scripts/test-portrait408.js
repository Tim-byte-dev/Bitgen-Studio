#!/usr/bin/env node
/* bitGen Studio — 3.408.3 unit tests: 📸 a character with no picture gets a portrait made from its description (lib/characterPortrait.js).
 * Tim (16 Dec, verbatim): "selfie is not working, if no photo is set for a character or no dataset is available then just generate one based
 * on the characters description, then use that picture if none is set for video reference".
 * Characters of the test's own (unique names) and a fake render output, removed at the end. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const P = require(path.join(ROOT, "lib", "characterPortrait.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");

// ---- describe (pure)
const d1 = P.describe({ name: "Kev", type: "person", age: "41", pronouns: "he", height: "182 cm", notes: "short sandy hair, a beard, freckles", wardrobe: "a navy linen shirt" });
check("describe: a head-and-shoulders portrait of a 41-year-old man, his look, height and clothes, front on, plain background (a good reference)",
  /^a head-and-shoulders portrait photo of a 41-year-old man, short sandy hair, a beard, freckles, 182 cm tall, wearing a navy linen shirt, looking at the camera/.test(d1) && /plain neutral background/.test(d1) && /face clearly visible/.test(d1), d1);
check("describe: she -> woman, they -> person; no look written -> the persona's first sentence (without \"You are\")",
  /a woman/.test(P.describe({ pronouns: "she", notes: "x" })) && /a person/.test(P.describe({ pronouns: "they", notes: "x" }))
  && /\(Samantha Guy - everyone calls you Sam\.\)/.test(P.describe({ pronouns: "she", persona: "You are Samantha Guy - everyone calls you Sam. You're 44, born in Wagga Wagga." })));
check("describe: an animal / a vehicle - the whole of it, its colour / breed / model", /^a clear photo of brown kelpie dog/.test(P.describe({ type: "animal", color: "brown", breed: "kelpie", subtype: "dog" })) && /red Holden ute 1972/.test(P.describe({ type: "vehicle", color: "red", model: "Holden", subtype: "ute", year: "1972" })));
check("describe: an imported character's appearance (bitgen.appearance) when there are no notes", /tall and wiry/.test(P.describe({ pronouns: "he", bitgen: { appearance: "tall and wiry" } })));
// ---- pictureStyle (pure)
const S = [{ id: "e", name: "FLUX.1 Kontext edit", arch: "flux" }, { id: "ch", name: "Chain", arch: "sdxl", chain: true }, { id: "r", name: "R_SDXL", arch: "sdxl", runs_on: "remote" }, { id: "a", name: "Anima", arch: "anima" }, { id: "s", name: "SDXL", arch: "sdxl" }];
check("pictureStyle: the prompt docker's style when it makes pictures from words; an edit / chain one -> the first on this computer that does",
  P.pictureStyle(S, "s").id === "s" && P.pictureStyle(S, "e").id === "a" && P.pictureStyle(S, "ch").id === "a" && P.pictureStyle(S, "").id === "a" && P.pictureStyle(S, "r").id === "r" && P.pictureStyle([S[0], S[1]], "e") === null);

// ---- the files: likeness, plan, adopt; the selfie's answer
const N1 = "Portrait Testone408", N2 = "Portrait Testtwo408";
const out = "portrait408_" + process.pid + ".png", outPath = path.join(core.pDir("output"), out);
(async () => {
  try {
    for (const n of [N1, N2]) { try { Ch.remove(n); } catch (e) { /* none */ } }
    Ch.writeProfile(Object.assign(Ch.blank(N1), { name: N1, pronouns: "she", age: "30", notes: "long black hair, green eyes" }));
    Ch.writeProfile(Object.assign(Ch.blank(N2), { name: N2 }));
    const ds = Ch.datasetDir(N2); fs.mkdirSync(path.join(ds, "clothing"), { recursive: true }); fs.writeFileSync(path.join(ds, "clothing", "aaa.png"), PNG); fs.writeFileSync(path.join(ds, "face_b.png"), PNG);
    const p1 = Ch.readProfile(N1), p2 = Ch.readProfile(N2);
    check("likeness: no picture, no dataset -> none", JSON.stringify(P.likeness(p1)) === JSON.stringify({ photo: "", photoName: "", from: "" }));
    const l2 = P.likeness(p2);
    check("likeness: no picture but a dataset picture -> that one (not the clothing folder's), served with ?from=dataset", l2.from === "dataset" && l2.photoName === "face_b.png" && /\/file\/face_b\.png\?from=dataset$/.test(l2.photo), l2);
    const pl = P.plan(N1, undefined, "");
    check("plan: needed - the prompt from her description and a picture style", pl.ok && pl.needed && /30-year-old woman, long black hair, green eyes/.test(pl.prompt) && pl.style_id && pl.style, pl);
    check("plan: a character with a dataset picture needs none", P.plan(N2).needed === false);
    fs.mkdirSync(path.dirname(outPath), { recursive: true }); fs.writeFileSync(outPath, PNG);
    const a = P.adopt(N1, out);
    const q1 = Ch.readProfile(N1);
    check("adopt: the render becomes her picture (portrait_<date>.png - images[0], in her folder and her dataset)",
      a.ok && /^portrait_\d{8}\.png$/.test(a.photoName) && q1.images[0] === a.photoName && fs.existsSync(path.join(Ch.charDir(N1), a.photoName)) && fs.existsSync(path.join(Ch.datasetDir(N1), a.photoName)), { a, images: q1.images });
    check("…from then on her likeness is that picture (a selfie's and a video's reference) - no second portrait", P.likeness(q1).from === "photo" && P.plan(N1).needed === false);
    let e1 = ""; try { P.adopt(N1, "nothere408.png"); } catch (e) { e1 = e.message; }
    let e2 = ""; try { P.adopt(N1, "../../etc/passwd"); } catch (e) { e2 = e.message; }
    check("adopt: a file not in the output / not a picture is refused (never a path out of the folder)", /not in the project's output/.test(e1) && /not a picture/.test(e2), [e1, e2]);
    // the selfie's answer carries the likeness
    const SF = require(path.join(ROOT, "lib", "characterSelfie.js"));
    require(path.join(ROOT, "lib", "characterMind.js")).setLlm(N2, "stand-in.gguf");
    const r = await SF.prompt({ BASE: ROOT }, { name: N2, kind: "video", turns: [], complete: async () => ({ ok: true, text: "SAY: Hi!\nPROMPT: a person films a selfie" }) });
    check("the selfie's answer: its likeness (the dataset picture here) as the photo, and where it came from", r.ok && r.likeness === "dataset" && /face_b\.png\?from=dataset/.test(r.photo), r);
  } catch (e) { check("no exception: " + (e && e.stack), false); }
  finally { for (const n of [N1, N2]) { try { Ch.remove(n); } catch (e) { /* gone */ } } try { fs.rmSync(outPath, { force: true }); } catch (e) { /* gone */ } }
  // ---- the routes and the page (as written)
  const RT = rd("routes", "characterTalk.js"), RC = rd("routes", "characters.js"), CS = rd("static", "charselfie.js");
  check("routes: POST /api/characters/portrait/plan and /adopt; the file route serves a dataset picture with ?from=dataset (basename only)",
    /app\.post\("\/api\/characters\/portrait\/plan"/.test(RT) && /app\.post\("\/api\/characters\/portrait\/adopt"/.test(RT) && /req\.query\.from === "dataset" \? chars\.datasetDir/.test(RC) && /path\.basename\(req\.params\.file\)/.test(RC));
  check("the page: no photo -> portrait (plan -> /api/genimage -> the job polled -> adopt) -> it is the reference of THIS selfie (photoRef), said with onNote",
    /if \(!photo( && !loraOn)?\) \{ let pt = null; try \{ pt = await portrait\(/.test(CS) && /post\("\/api\/characters\/portrait\/plan"/.test(CS) && /post\("\/api\/genimage", \{ prompt: pl\.prompt, style_id: pl\.style_id, batch: 1(, character: name)? \}\)/.test(CS)
    && /post\("\/api\/characters\/portrait\/adopt"/.test(CS) && /if \(\(?!refs\.length( && !j\.refmodOnly\))?( && !loraOn\))? \|\| \(photo && photo !== j\.photo\)\) \{ const one = await photoRef\(photo, photoName\); if \(one\) refs\.unshift\(one\); \}/.test(CS)   /* 3.454.3: not for a RefMod video */ && /onNote/.test(rd("ext", "promptdock", "pttalk.js")) && /onNote/.test(rd("static", "quickchat.js")));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
