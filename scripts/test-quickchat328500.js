#!/usr/bin/env node
/* bitGen Studio 3.285.0 - the quick prompt's ✏ EDIT in the image editor (Tim: "quick prompt docker doesn't work properly, it doesn't
 * allow me to edit layers as reference images like the prompt docker does"): its kinds, the edit-only style list (editOptions) and the
 * wiring - ✏ Edit / 🔁 Refine / 🖼 New background run the prompt docker's ▾ op (H3ImgOp) + its Generate, no layer references added. */
"use strict";
const fs = require("fs"), path = require("path");
const Q = require("../static/quickchat.js"), src = fs.readFileSync(path.join(__dirname, "..", "static", "quickchat.js"), "utf8"), lib = fs.readFileSync(path.join(__dirname, "..", "lib", "quickChat.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
check("typesFor: the image editor = ✏ Edit, 🔁 Refine, 🖼 New background, 🖼 Image, 💬 LLM (Edit first); the others unchanged", Q.typesFor("imageedit").join() === "edit,refine,background,image,llm" && Q.typesFor("timeline").join() === "video,image,llm" && Q.TYPES.edit === "✏ Edit");
check("IE_OPS: each runs the prompt docker's ▾ op (edit / refine / background); Edit + New background list only edit styles; gmOf = 🖼 Image", Q.IE_OPS.edit.op === "edit" && Q.IE_OPS.refine.op === "refine" && Q.IE_OPS.background.op === "background" && Q.IE_OPS.edit.editOnly && !Q.IE_OPS.refine.editOnly && Q.gmOf("edit") === "image");
const opts = [{ value: "krea", text: "Krea 2" }, { value: "q21", text: "Qwen Image 2.1" }, { value: "q21e", text: "Qwen Image 2.1 edit" }, { value: "fk", text: "FLUX Kontext edit" }];
const a = Q.editOptions(opts, ["q21e", "fk"], "q21"), b = Q.editOptions(opts, ["q21e", "fk"], "fk"), c = Q.editOptions(opts, [], "krea");
check("editOptions: only the edit engines listed; the current one when it can edit, else Qwen Image 2.1 edit; no engines known = the list as it is", a.list.map((o) => o.value).join() === "q21e,fk" && a.pick === "q21e" && b.pick === "fk" && c.list.length === 4 && c.pick === "krea", { a, b, c });
check("wiring: ✏ kinds need H3ImgOp + H3TakeGenerate and an open picture, set the op, then the prompt docker's Generate (generateFrom image) - no layer references, no gallery routing", /root\.H3ImgOp\.set\(IO\.op\)/.test(src) && /await root\.generateFrom\("image", t\)/.test(src) && src.indexOf("root.H3ImgOp.set(IO.op)") < src.indexOf("added = await layerRefs()") && /open a picture in the image editor first/.test(src));
check("…the chat turn tagged with the layers (▦ names); a stored 🖼 Image moves to ✏ Edit once (edit3285); the LLM reads an edit turn as one", /m\.gen\.layers && m\.gen\.layers\.length \? " · ▦ "/.test(src) && /LS\.get\("edit3285", ""\)/.test(src) && /edit: "edited the image editor's layer"/.test(lib));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
