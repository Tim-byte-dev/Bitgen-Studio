#!/usr/bin/env node
/* 3.476.0 - Tim (20 Dec): "also the user added pics are not being used". Two causes found: (1) a character's pictures go FIRST and a style sends
 * only as many pictures as it has slots (static/index.html startImageJob: refs.slice(0, slots)) - on a 4-picture style (FLUX 3 Klein edit, Fibo,
 * Ideogram) her face, body, clothes and place filled them and YOURS were cut; (2) a picture of yours its LLM never named was sent with nothing
 * said about it. Now the page leaves out her least needed pictures to make room for yours (static/charselfie.js fitYours / slotsNow, index.html
 * window.H3ShotSlots - the style the shot really renders with), and each of yours gets its line (lib/picNumbers.js yoursSaid). */
"use strict";
const path = require("path"), fs = require("fs"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const N = require(path.join(ROOT, "lib", "picNumbers.js"));
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
const NAME = "Yours476 Ava " + process.pid;
(async () => {
  try {
    /* 1 yoursSaid (pure) */
    const ys = [{ name: "mug.png", desc: "a blue mug", role: "object" }, { name: "IMG_2231.jpg", role: "person" }];
    const q = N.yoursSaid("a selfie of a woman", ys);
    check("each of yours the words do not name: \"The blue mug is the one in image ⟦y1⟧. The other person is the one in image ⟦y2⟧.\"", q === "a selfie of a woman. The blue mug is the one in image \u27e6y1\u27e7. The other person is the one in image \u27e6y2\u27e7.", q);
    check("...one its words already name (⟦y1⟧) gets no second line", N.yoursSaid("a woman holding the mug in image \u27e6y1\u27e7", ys.slice(0, 1)) === "a woman holding the mug in image \u27e6y1\u27e7");
    check("...numbered after hers; one not sent: its line goes", N.resolve(q, { y1: 4, y2: 5 }).endsWith("The blue mug is the one in image 4. The other person is the one in image 5.") && N.resolve(q, { y1: 4 }) === "a selfie of a woman. The blue mug is the one in image 4.");
    const src = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8");
    const page = vm.runInNewContext(src.slice(src.indexOf("  function picResolve(prompt, map) {"), src.indexOf("  function numbered(prompt, list, only) {")) + "; picResolve");
    check("the page's picResolve = resolve on those lines", [{ y1: 4, y2: 5 }, { y1: 4 }, {}].every((m) => page(q, m) === N.resolve(q, m)));
    /* 2 a shot: its LLM never names your mug */
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she" }));
    const dd = C.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); for (const f of ["a01.png", "a02.png"]) fs.writeFileSync(path.join(dd, f), PNG);
    const r = await S.prompt(core, { name: NAME, kind: "image", yours: ys.slice(0, 1), turns: [], complete: async () => ({ ok: true, text: "NOW: smiling\nSAY: hi\nPROMPT: a selfie of a young woman on the couch" }) });
    check("a shot whose LLM never named your picture: the line is in its prompt (after hers - the page numbers it)", /The blue mug is the one in image \u27e6y1\u27e7\./.test(r.prompt), r.prompt);
    const r2 = await S.prompt(core, { name: NAME, kind: "image", yours: ys.slice(0, 1), turns: [], complete: async () => ({ ok: true, text: "NOW: smiling\nSAY: hi\nPROMPT: a selfie of a young woman holding the mug from <Picture 1>" }) });
    check("...one it named (<Picture 1>): said where it named it, no extra line", /mug in image \u27e6y1\u27e7/.test(r2.prompt) && !/is the one in image \u27e6y1/.test(r2.prompt), r2.prompt);
    /* 3 the page makes room for yours */
    const fit = vm.runInNewContext(src.slice(src.indexOf("  function fitYours(list, nY, cap) {"), src.indexOf("  function asPictures(t) {")) + "; fitYours");
    const hers = () => [{ role: "person", why: "its face" }, { role: "person", why: "its body" }, { role: "clothing", why: "what it has on - Blue jeans - faded" }, { role: "environment", why: "Kitchen" }, { role: "object", why: "Fridge" }, { role: "object", why: "Dog" }];
    let L = hers(), left = fit(L, 1, 4);
    check("a 4-picture style, 6 of hers + 1 of yours: hers cut to face, body, jeans (the dog, the fridge, the kitchen left out)", L.length === 3 && left.join() === "Dog,Fridge,Kitchen" && L[2].role === "clothing", { L, left });
    L = hers(); left = fit(L, 2, 10);
    check("a 10-picture style (qwen2_1): nothing left out", L.length === 6 && !left.length);
    L = hers(); fit(L, 5, 3);
    check("more of yours than slots: her first picture always stays", L.length === 1 && L[0].why === "its face");
    L = hers(); fit(L, 1, 0);
    check("slots unknown (0): nothing touched", L.length === 6);
    check("the page asks the style the shot renders with (its own 🎨 style, else the docker's) - index.html window.H3ShotSlots; used before the dock shows hers and in the 🪜 yours step",
      /window\.H3ShotSlots = async function \(character, ovr\)/.test(fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8")) && /const cap = await slotsNow\(j\.name\); const left = fitYours\(refs, nY, cap\)/.test(src) && /fitYours\(list, ys\.length, cap\)/.test(src));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove(NAME); } catch (e) { /* left */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
