// bitGen Studio — lib/shotSteps.js (3.472.0): A CHARACTER'S PICTURE MADE IN STEPS, each step an edit of the one before.
// Tim (20 Dec, verbatim): "the location still doesn't work, but now that we know that the assets and wardrobe work, we could do loops to make
// more refinements, first save the list of user added reference images then add wearing up to 8 items of clothing, then generate, use the
// generated pic, then load the assets, generate pic using first pic as image1 (for qwen2.1), add up to 9 assets, then do the location using the
// second pic as reference with up to 9 reference images then do the user added reference images using the last generated pic as image1 ...
// if assets or location or user added doesn't exist skip the render of the round without images". Agreed ("yes, build it your way"): the
// LOCATION before the assets (moving her somewhere new replaces the background - things put in first would be wiped), and her own first
// picture in every step after the first (each re-edit of a generated picture drifts - the face, shiny skin).
//   1 clothes   her two pictures + the action's pose + every piece she has on (10 at most) - the full shot, as before
//   2 location  the picture so far (image 1) + her first picture (image 2, the face) + the place's pictures (8 at most)
//   3 assets    the picture so far + her face + her things in the shot (8 at most)
//   4 yours     the picture so far + her face + your reference pictures (saved at the click - the page adds them: ⟦yN⟧)
// A step with no pictures of its own is skipped (step 1 always runs). ⟦k⟧ = the k-th of that step's refs; {from: "prev"} = the step before's
// picture (the page fills it in).
//   plan(o) -> [{key, label, refs, prompt}] (pure)
"use strict";
const PN = require("./picNumbers");
const MAX = 10;
const tok = (k) => `in image \u27e6${k}\u27e7`;
const list = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1] : xs[0] || "");
const low = (t) => String(t || "").split(/\s+-\s+/).pop().trim().toLowerCase();
// 3.475.0: a 🌍 library place by its location too - "Ocean Grill - Entrance" -> "the entrance of Ocean Grill"; "Kitchen" -> "the kitchen"
const placeWords = (t) => { const parts = String(t || "").split(/\s+-\s+/).map((x) => x.trim()).filter(Boolean); return parts.length > 1 ? `the ${parts[parts.length - 1].toLowerCase()} of ${parts[0]}` : `the ${low(t) || "place"}`; };
/** o = {prompt (the full shot, its LLM's words), two (her pictures), clothes, pose (a ref | null), locs, objs, yours (how many of yours),
 *  noun ("woman"), her ("her"), outfit (its name, for numbering), use ("She holds her fridge open." …)} */
function plan(o) {
  const x = o || {}, her = x.her || "her", noun = x.noun || "person", two = (x.two || []).slice(0, 2), anchor = two[0];
  const pose = x.pose ? [x.pose] : [], clothes = (x.clothes || []).slice(0, MAX - two.length - pose.length);
  // 3.473.0 (Tim: "image1 will be the face, image2 will be the body, try to keep both the same"): after the first step, the picture so far is
  // image 1, her face image 2 and her body image 3
  const prev = { from: "prev", role: "person", subject: 1, why: "the picture so far", desc: "the picture so far" };
  const face = anchor ? Object.assign({}, anchor, { role: "face", subject: 1, desc: her + " face", why: her + " face" }) : null;
  const body = face && two[1] ? Object.assign({}, two[1], { role: "body", subject: 1, desc: her + " body", why: her + " body" }) : null;
  const head = [prev].concat(face ? [face] : [], body ? [body] : []);
  const keepFace = face ? `, and ${her} face exactly as ${tok(2)}` + (body ? ` and ${her} body exactly as ${tok(3)} - keep both the same` : "") : "";
  const steps = [];
  const r1 = two.concat(clothes, pose);
  steps.push({ key: "clothes", label: "her pictures and clothes", refs: r1, prompt: PN.number(String(x.prompt || ""), r1, { outfit: x.outfit || "" }) });
  const locs = (x.locs || []).slice(0, MAX - head.length);
  if (locs.length) {
    const n0 = head.length, names = locs.map((r, i) => `${placeWords(r.why)} ${tok(n0 + i + 1)}`);
    const r2 = head.concat(locs.map((r) => Object.assign({}, r, { role: "environment", subject: 2 })));
    steps.push({ key: "location", label: "the place", refs: r2,
      prompt: `Put the ${noun} ${tok(1)} into ${list(names)}. Keep ${her} clothes, pose and expression exactly as ${tok(1)}${keepFace}. The light and colours of the place on ${her}; a real photo.` });
  }
  const objs = (x.objs || []).slice(0, MAX - head.length);
  if (objs.length) {
    const n0 = head.length, names = objs.map((r, i) => `${her} ${low(r.why)} ${tok(n0 + i + 1)}`);
    const r3 = head.concat(objs.map((r, i) => Object.assign({}, r, { role: r.role === "person" ? "person" : "object", subject: 3 + i })));
    steps.push({ key: "assets", label: "her things", refs: r3,
      prompt: `The ${noun} ${tok(1)} in the same place, now with ${list(names)} in the picture with ${her}.${x.use ? " " + String(x.use).trim() : ""} Keep ${her} clothes, pose and the place exactly as ${tok(1)}${keepFace}. A real photo.` });
  }
  const ny = Math.max(0, Math.min(MAX - head.length, x.yours | 0));
  if (ny) {
    const P = String(x.prompt || ""), missing = []; for (let i = 1; i <= ny; i++) if (!P.includes(`\u27e6y${i}\u27e7`)) missing.push(`what is in image \u27e6y${i}\u27e7`);
    const said = P.replace(/[.\s]*$/, ".");
    steps.push({ key: "yours", label: "your pictures", refs: head.slice(), yours: ny,
      prompt: `Edit the picture ${tok(1)}: keep the ${noun}, ${x.yoursWorn ? "" : her + " clothes, "}the place and ${her} things as they are${keepFace}.${x.yoursWorn ? ` Dress the ${noun} in the clothes from the added picture${ny > 1 ? "s" : ""}.` : ""} ${said}${missing.length ? " Also in the picture: " + list(missing) + "." : ""}` });
  }
  return steps;
}
module.exports = { plan, MAX };
