// 3.193.0 "show preview" = the preview dialog: the voice agent offers "preview" again, voicechat's DOCKS.preview opens the
// dialog through index.html's H3ShowPreview, and the retired Preview button's click does the same. Pure - no server.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log("FAIL", m); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const A = require("../lib/voiceAgent.js");
t(A.DOCKERS.includes("preview") && /preview = the preview dialog/.test(A.ACTIONS.show.about), "the voice agent offers show ▸ preview (the dialog)");
t(A.clean({ do: "show", docker: "Preview" }).docker === "preview", "'Preview' cleaned to preview");
const V = rd("static", "voicechat.js");
t(/preview: \{ lb: true \}/.test(V) && /root\.H3ShowPreview\(\)/.test(V) && !/previewdock/.test(V), "voicechat: show ▸ preview opens the dialog, never the docker");
const IX = rd("static", "index.html");
t(/function H3ShowPreview\(\) \{[\s\S]{0,400}#rdock \[data-lb-url\][\s\S]{0,300}lbOpen\(items/.test(IX) && /window\.H3ShowPreview = H3ShowPreview;/.test(IX), "index.html: H3ShowPreview - the Gallery's newest into the dialog");
t(/\$\("tPv"\)\.onclick = \(\) => \{ try \{ H3ShowPreview\(\); \}/.test(IX) && !/toggleDockGone\("previewdock", "tPv"\)/.test(IX), "the retired button opens the dialog");
const items = JSON.parse(rd("misc", "test-items.json")).versions["3.193.0"] || [];
t(items.length >= 1, "3.193.0 has checklist items");
console.log(`test-3193: ${ok} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
