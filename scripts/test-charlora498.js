#!/usr/bin/env node
/* bitGen Studio 3.498.0 - 👤 a character LoRA in place of their face / body pictures (lib/characterLoraFace.js). Tim (22 Dec): "add a character lora
 * input to character editor-models/loras, if a lora is chosen then there will be no need to use reference pictures for the character face or
 * body". Pure: the model fields, decide (when it replaces the pictures), strip, entryOf, refsFor with the LoRA on (pictures and videos). */
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const CM = require(path.join(ROOT, "lib", "characterModel.js"));
const LF = require(path.join(ROOT, "lib", "characterLoraFace.js"));
const CL = require(path.join(ROOT, "lib", "characterLoras.js"));
const SF = require(path.join(ROOT, "lib", "characterSelfie.js"));
try {
  const m = CM.clean({ char_lora: "people\\riley_zimage.safetensors", char_lora_weight: "1.15", char_lora_trigger: "r1ly" });
  check("their model keeps the character LoRA: its path (forward slashes), weight, trigger; \"no face / body pictures\" on by default", m.char_lora === "people/riley_zimage.safetensors" && m.char_lora_weight === 1.15 && m.char_lora_trigger === "r1ly" && m.char_lora_no_refs === true && CM.FIELDS.includes("char_lora_no_refs"));
  check("…not a LoRA file / outside the folder: dropped; a blank weight = 0.9", CM.clean({ char_lora: "../x.safetensors" }).char_lora === "" && CM.clean({ char_lora: "x.txt" }).char_lora === "" && CM.clean({ char_lora: "a.safetensors" }).char_lora_weight === 0.9);
  const D = (o) => LF.decide(Object.assign({ model: m, kind: "image", theirLoras: true, fits: true }, o));
  check("decide: a LoRA that rides this shot = no face / body pictures", D({}).on === true && /who they are/.test(D({}).why));
  check("decide: no LoRA / ☐ no-pictures / Override leaves their LoRAs out / another model family = their pictures as before (each says why)",
    !D({ model: CM.clean({}) }).on && !D({ model: CM.clean(Object.assign({}, m, { char_lora_no_refs: false })) }).on && /off/.test(D({ model: CM.clean(Object.assign({}, m, { char_lora_no_refs: false })) }).why)
    && !D({ theirLoras: false }).on && /Override/.test(D({ theirLoras: false }).why) && !D({ fits: false, kind: "video" }).on && /video model's family/.test(D({ fits: false, kind: "video" }).why) && D({ fits: null }).on);
  check("strip: \"(her face, body, hair and head exactly as in the reference pictures)\" out of the prompt (no pictures to point at)",
    LF.strip("A selfie of Riley, the same 27-year-old woman every time (her face, body, hair and head exactly as in the reference pictures), on a beach.") === "A selfie of Riley, the same 27-year-old woman every time, on a beach.");
  const e = LF.entryOf(m);
  const fs1 = CL.forShot([e, { id: "x", for: "assets.info", item: "red car", path: "car.safetensors", weight: 0.6, kind: "both", keywords: ["car"], trigger: "" }], "driving her car", "image", {});
  check("entryOf: their own LoRA - it rides EVERY shot first, its trigger into the prompt (lib/characterLoras.js forShot)",
    e.for === "self" && fs1.loras[0].path === "people/riley_zimage.safetensors" && fs1.loras[0].weight === 1.15 && fs1.triggers.includes("r1ly") && fs1.used[0].why === "their own");
  const CLS = require("fs").readFileSync(path.join(ROOT, "lib", "characterLoras.js"), "utf8");
  check("ofShot puts their character LoRA (🎨 Their model) in front of the 🧬 list", /require\("\.\/characterLoraFace"\)\.entryOf\(require\("\.\/characterModel"\)\.read\(dir\)\)/.test(CLS));

  /* ---- refsFor with the LoRA on */
  const P = require(path.join(ROOT, "lib", "characterPortrait.js"));
  const likes0 = P.likenesses;
  P.likenesses = () => [{ photo: "/face.png", photoName: "face.png" }, { photo: "/body.png", photoName: "body.png" }];
  const p = { name: "Riley", age: 27 }, st = { outfit: null, events: [] }, lk = { photo: "/face.png", photoName: "face.png" };
  const env = { id: "e1", item: "the beach", role: "environment", file: "b.png" }, car = { id: "o1", item: "red car", role: "object", file: "c.png" };
  const img0 = SF.refsFor(p, st, lk, undefined, Date.now(), { kind: "image", things: [env, car] }), img1 = SF.refsFor(p, st, lk, undefined, Date.now(), { kind: "image", things: [env, car], lora: true });
  check("a picture: without the LoRA her face (image 1) + body (image 2) + the place + the car; WITH it only the place + the car",
    img0.filter((r) => r.role === "person").length === 2 && img1.filter((r) => r.role === "person").length === 0 && img1.length === 2 && img1[0].role === "environment", { img0: img0.map((r) => r.role), img1: img1.map((r) => r.role) });
  const v1 = SF.refsFor(p, st, lk, undefined, Date.now(), { kind: "video", things: [env], lora: true, prompt: "" });
  const v2 = SF.refsFor(p, st, lk, undefined, Date.now(), { kind: "video", things: [], lora: true, prompt: "" });
  check("a reference-model video: WITH the LoRA no face / body when anything else goes (the place); nothing else at all = her face (ref2va takes at least one picture)",
    v1.length === 1 && v1[0].role === "environment" && v2.length === 1 && v2[0].part === "face", { v1: v1.map((r) => r.role), v2: v2.map((r) => r.part || r.role) });
  P.likenesses = likes0;
  const SFS = require("fs").readFileSync(path.join(ROOT, "lib", "characterSelfie.js"), "utf8"), CS = require("fs").readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8");
  check("the shot decides per kind (the picture style their shot really uses - characterModel.effective; the video style) and tells the page (loraFace)",
    /LF\.forShot\(p\.name, "image", imgStyleId, x\.override, x\.project\)/.test(SFS) && /loraFace: loraImg\.on \|\| loraVid\.on/.test(SFS) && /lora: kind === "video" \? loraVid\.on : loraImg\.on/.test(SFS));
  check("the page sends its picture style and adds no photo / portrait of them while the LoRA is who they are", /image_style: isNow\(\)/.test(CS) && /if \(!photo && !loraOn\)/.test(CS) && /\(!refs\.length && !loraOn\)/.test(CS));
} catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
