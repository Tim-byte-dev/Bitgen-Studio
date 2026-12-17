/* bitGen Studio — lib/videoStyleKind.js (3.450.0): DOES A VIDEO STYLE START FROM A PICTURE, OR WORK FROM REFERENCE PICTURES?
 * Tim (17 Dec): "the character videos are not being made, i set the character video model to fast omni … i think it is just making another
 * picture". 3.437.0 made every character video a PHOTO first and then the video fl2va from that photo - right for a first / last FRAME model
 * (H3's MiniMaxH3ImageToVideo: first_frame / last_frame), wrong for a REFERENCE model (FastH3 Omni, H3_Video_Ref: MiniMaxH3ReferenceToVideo
 * ref_images.* - no first frame): the photo was the "another picture", and the video then had that one photo as its only reference.
 *   firstFrame(styleId, kind?) -> true | false   (the workflow the style uses for fl2va - its own, else its one workflow; none / unreadable /
 *                                                  not an H3 graph = true, the 3.437.0 way)
 *   graphTakesFirstFrame(g) -> true | false | null  (pure: null = no H3 video node in it) */
"use strict";
const fs = require("fs"), path = require("path");
function graphTakesFirstFrame(g) {
  let h3 = false, first = false, ref = false;
  for (const v of Object.values(g || {})) {
    if (!v || typeof v !== "object" || !/MiniMaxH3/.test(String(v.class_type || ""))) continue;
    const ins = v.inputs || {};
    if ("first_frame" in ins || "last_frame" in ins) first = true;
    if (Object.keys(ins).some((k) => /^ref_images\./.test(k))) ref = true;
    if (/ImageToVideo|ReferenceToVideo/.test(String(v.class_type))) h3 = true;
  }
  if (!h3 && !first && !ref) return null;
  return first || !ref;
}
function firstFrame(styleId, o) {
  const x = o || {};
  if (!styleId) return true;
  try {
    const core = x.core || require("./core"), ST = require("./styles");
    const s = ST.byId(core.STYLES_DIR, String(styleId));
    if (!s || s.kind !== "video") return true;
    const rel = String(((s.workflows || {}).fl2va) || s.workflow || "").trim();
    if (!rel) return true;
    const p = path.isAbsolute(rel) ? rel : path.join(x.appDir || path.join(__dirname, ".."), rel);
    const g = JSON.parse(fs.readFileSync(p, "utf8"));
    const r = graphTakesFirstFrame(g);
    return r === null ? true : r;
  } catch (e) { return true; }
}
module.exports = { firstFrame, graphTakesFirstFrame };
