#!/usr/bin/env node
/* bitGen Studio 3.517.0 - 👗 dressed when their LoRA stands in for their pictures. Tim (23 Dec): "qwen lora worked from prompt docker with a
 * reference image, but the character wasn't dressed for the selfie shot". The real shot (lib/characterSelfie.js) with a stand-in LLM answer. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1500))); } };
const R = (n) => require(path.join(ROOT, "lib", n));
const C = R("characters"), CM = R("characterModel"), M = R("characterMind"), core = R("core"), S = R("characterSelfie"), CP = R("characterPictures"), CI = R("characterItems"), L = R("characterLook"), PN = R("picNumbers");
const N = "dressed517", PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const TMP = path.join(require("os").tmpdir(), "dressed517.png");
async function shot(o) {
  try { C.remove(N); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(N), { name: N, type: "person", age: 27, gender: "female", notes: "long red hair", llm_file: "x.gguf" }));
  const ds = C.datasetDir(N); fs.mkdirSync(ds, { recursive: true }); fs.writeFileSync(path.join(ds, "a.png"), PNG); fs.writeFileSync(path.join(ds, "b.png"), PNG);
  const dir = M.mindDir(N); fs.mkdirSync(dir, { recursive: true });
  if (o.wardrobe) { fs.writeFileSync(path.join(dir, "wardrobe.info"), o.wardrobe + "\n"); const it = CI.sync(dir, "wardrobe.info"); if (o.pic) { fs.writeFileSync(TMP, PNG); CP.add(dir, "wardrobe.info", it[0].label || it[0].text, TMP, "d.png", undefined, it[0].id); } }
  if (o.lora) fs.writeFileSync(path.join(dir, "model.json"), JSON.stringify(CM.clean({ char_lora: "trained/x.safetensors", char_lora_trigger: "r1ly" })));
  const text = "SAY: hi!\nPROMPT: " + (o.words || "a selfie of a 27-year-old woman with long red hair in her kitchen, morning light, phone at arm's length");
  return S.prompt(core, { name: N, kind: "image", shot: "selfie", turns: [], complete: async () => ({ ok: true, text }), steps: !!o.steps, yours: o.yours, image_style: "x" });
}
(async () => {
  try {
    const a = await shot({ lora: true, wardrobe: "Red dress - satin, long", pic: true });
    check("LoRA on, her red dress has a picture: only the dress's picture goes, and the woman is WEARING it in the first sentence", a.refs.length === 1 && a.refs[0].role === "clothing" && /^[^.]*woman wearing the red dress in image \u27e61\u27e7/.test(a.prompt), a.prompt);
    check("…and only the clothes come from that picture (not a mannequin)", /The woman is really wearing the clothes in image \u27e61\u27e7 - only the clothes[^.]*not a mannequin/.test(a.prompt) && !a.dressNote, a.prompt);
    check("the dress's picture did not load: she still wears the red dress, no words about a picture", /wearing the red dress with/.test(PN.resolve(a.prompt, {})) && !/mannequin|\u27e6|in image/.test(PN.resolve(a.prompt, {})), PN.resolve(a.prompt, {}));
    const src = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8"), i0 = src.indexOf("function picResolve"), page = new Function(src.slice(i0, src.indexOf("function numbered")) + "; return picResolve;")();
    check("the page numbers it the same way", [{ 1: 1 }, {}, { 1: 3 }].every((m) => page(a.prompt, m) === PN.resolve(a.prompt, m)) && /wearing the red dress in image 1 /.test(page(a.prompt, { 1: 1 })));
    const st = await shot({ lora: true, wardrobe: "Red dress - satin, long", pic: true, steps: true });
    check("in steps: the first step already has her in it", /woman wearing the red dress in image \u27e61\u27e7/.test(((st.steps || [])[0] || {}).prompt || ""), st.steps && st.steps[0]);
    const b = await shot({ lora: true, wardrobe: "Red dress - satin, long" });
    check("the dress has no picture: said in words", /wearing the red dress/i.test(b.prompt) && !/everyday/.test(b.prompt), b.prompt);
    const c = await shot({ lora: true });
    check("LoRA on, nothing in the wardrobe: everyday clothes, and it is said why", /woman wearing everyday clothes/.test(c.prompt) && /Wardrobe/.test(c.dressNote || ""), { p: c.prompt, n: c.dressNote });
    const d = await shot({ lora: true, words: "a selfie of a 27-year-old woman in a black leather jacket, city street" });
    check("…her LLM already said what she wears: left alone", !/everyday/.test(d.prompt) && /leather jacket/.test(d.prompt) && !d.dressNote, d.prompt);
    const e = await shot({});
    check("no LoRA: as before (her pictures dress her)", e.refs.length === 2 && !/everyday/.test(e.prompt) && !e.dressNote, e.prompt);
    const f = await shot({ lora: true, yours: [{ name: "IMG_1.png", desc: "red dress", role: "clothing" }] });
    check("your own picture of a dress in the reference images: she wears it (no everyday clothes)", /The woman is wearing the red dress in image \u27e6y1\u27e7\./.test(f.prompt) && !/everyday/.test(f.prompt), f.prompt);
    const fs1 = await shot({ lora: true, steps: true, yours: [{ name: "IMG_1.png", desc: "red dress", role: "clothing" }] }), ys = (fs1.steps || []).find((z) => z.key === "yours");
    check("…in steps, that step puts it on her instead of keeping the clothes she had", !!ys && /Dress the woman in the clothes/.test(ys.prompt) && !/keep the woman, her clothes/.test(ys.prompt), ys);
    const g = await shot({ wardrobe: "Red dress - satin, long", pic: true });
    check("no LoRA, her dress with a picture: the words as they were", /body in image \u27e62\u27e7\) wearing the red dress in image \u27e63\u27e7/.test(g.prompt) && !/mannequin/.test(g.prompt), g.prompt);
    const two = PN.number("A photo of a man at the beach.", [{ role: "clothing", item: "Blue jeans", why: "what it has on - Blue jeans" }, { role: "clothing", item: "White shirt", why: "what it has on - White shirt" }], {});
    check("two pieces: both worn", /man wearing the blue jeans in image \u27e61\u27e7 and the white shirt in image \u27e62\u27e7/.test(two), two);
    check("a mug of yours is still a thing", /The blue mug is the one in image \u27e6y1\u27e7\./.test(PN.yoursSaid("a woman in a cafe", [{ desc: "blue mug", role: "object" }])) && L.everyday("a robot in a field").includes("Fully dressed"));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  try { C.remove(N); } catch (e) { /* gone */ }
  try { fs.unlinkSync(TMP); } catch (e) { /* gone */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
