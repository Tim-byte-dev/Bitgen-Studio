// bitGen Studio — lib/refDrop.js (3.465.0): ⚠ WHEN A STYLE DROPS REFERENCE PICTURES, THE QUEUE ROW SAYS SO.
//
// Tim (19 Dec): "the wardrobe still doesn't add to refs, i am using krea2" - the Krea 2 styles are text-to-image only (no LoadImage node in
// their graph), so every reference picture was left out without a word: the character's photo, its outfit, its things. Offered that day and
// picked: a warning on the Queue row when a style drops reference pictures ("Krea 2 takes no reference pictures - 3 left out").
//   usedOf({takes, slots, swapSlots, sent, max})   how many of the pictures sent the graph really loads: none when the style takes none,
//                                                  else as many as its LoadImage slots (a Klein swap: the swapped graph's slots; capped at max)
//   note(name, offered, used, takes)                "⚠ Krea 2 takes no reference pictures - 3 left out (…)" / "⚠ … takes 4 - 2 left out (…)" | ""
// offered = the pictures that were in the reference dock for this render (the page sends refs_offered - it leaves them out itself for a
// style with no slots, so the server would never see them), at least the ones sent. Pure. Used by routes/index.js /api/genimage
// (job.params.ref_warning + the worker log) and shown by static/queuerun.js warnLine() on the Queue card and the job row.
"use strict";

const int = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : 0; };
const pics = (k) => (k === 1 ? "1 reference picture" : `${k} reference pictures`);

/** how many of the `sent` pictures the style's graph loads (pure) */
function usedOf(o) {
  const x = o || {}, sent = int(x.sent);
  if (!x.takes || !sent) return 0;
  const slots = int(x.swapSlots) || int(x.slots) || sent;
  return Math.min(sent, slots, int(x.max) || Infinity);
}

/** the Queue row's warning, or "" when nothing is left out (pure). ovrSkipped = the character HAS its own 🎨 picture style, but Basic Settings'
 *  ☑ Override with ☑ Use model put the prompt docker's in its place - the warning says so (else it would point at 🎨 Their model for nothing) */
function note(name, offered, used, takes, ovrSkipped) {
  const n = int(offered), u = Math.min(n, int(used)), left = n - u, nm = String(name || "").trim() || "this style";
  if (!n || left <= 0) return "";
  if (!takes || !u) return `⚠ ${nm} takes no reference pictures - ${n === 1 ? "1" : n} left out (only the words reach it; `
    + (ovrSkipped ? "Basic Settings' ☑ Override with ☑ Use model is on, so the character's own 🎨 picture style is not used - untick Use model to use it)"
      : "a style with picture slots uses them - for a character, set one in its 🎨 Their model)");
  return `⚠ ${nm} takes ${pics(u)} - ${left} left out (the last ${left === 1 ? "one" : left} in the reference dock)`;
}

module.exports = { usedOf, note };
