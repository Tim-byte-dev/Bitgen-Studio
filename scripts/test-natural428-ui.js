#!/usr/bin/env node
/* bitGen Studio 3.428.0 against the RUNNING app: 🙂 a character's render looks natural. Tim (17 Dec, verbatim): "can we have the characters
 * look natural for the videos and pictures, no blushing , or flush face. they are starting to look like santa."
 * The real /api/genimage, sent as 🤳 sends it (with the character), with a prompt that asks for rosy, blushing cheeks: the queued job's
 * prompt has none of it and asks for natural skin; its negative carries the blush words. The same prompt WITHOUT a character is left as
 * it is. Jobs cancelled at the end. */
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
const URL_ = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, "");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (p, b) => (await fetch(URL_ + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })).json();
const getj = async (p) => (await fetch(URL_ + p)).json();
(async () => {
  try { const r = await fetch(URL_ + "/"); if (!r.ok) throw 0; } catch { console.log("FAIL: no studio at " + URL_); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), CM = require(path.join(ROOT, "lib", "characterModel.js"));
  const NAME = "UI428 Ann", ids = [];
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  try {
    const st = CM.styleLists().image.find((x) => !x.remote);
    if (!st) throw new Error("no local picture style here");
    const P = "a selfie of a 30-year-old woman at the beach, smiling, rosy cheeks, blushing slightly, golden hour";
    const r = await post("/api/genimage", { prompt: P, style_id: st.id, character: NAME, batch: 1, negative: "blurry" });
    if (r.id) ids.push(r.id);
    const j = r.id ? await getj("/api/jobs/" + encodeURIComponent(r.id)) : {}, pr = String((j.params || j).prompt || ""), ng = String((j.params || j).negative || "");
    check("a render for her: no rosy cheeks, no blushing in the prompt that is queued; natural skin asked for", !!r.id && !/rosy|blush/i.test(pr) && /natural even skin tone/.test(pr) && /smiling/.test(pr), [r, pr]);
    check("…its negative: what was there + the blush words", /^blurry, blush, blushing, flushed face, red cheeks, rosy cheeks, red nose/.test(ng), ng);
    const r2 = await post("/api/genimage", { prompt: P, style_id: st.id, batch: 1 });
    if (r2.id) ids.push(r2.id);
    const j2 = r2.id ? await getj("/api/jobs/" + encodeURIComponent(r2.id)) : {}, pr2 = String((j2.params || j2).prompt || "");
    check("the same prompt with no character in it is left as it is", !!r2.id && /rosy cheeks, blushing slightly/.test(pr2) && !/natural even skin tone/.test(pr2), pr2);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const id of ids) { try { await post("/api/jobs/" + encodeURIComponent(id) + "/cancel"); } catch (e) { /* fine */ } }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
