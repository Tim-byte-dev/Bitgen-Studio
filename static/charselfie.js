/* bitGen Studio — static/charselfie.js (3.403.0): 🤳 / 🎥 A SELFIE FROM A SPECIALIST (window.H3Selfie) - shared by the ✨ quick prompt
 * (static/quickchat.js) and the prompt docker's chat (ext/promptdock/pttalk.js).
 * Tim (16 Dec, verbatim): "when talking to a specialist, can we add a selfie button and a video selfie button to the prompt chat (icon only
 * buttons) use the styles that are set in the prompt docker. get the llm to generate the pictures or videos. use the characters photo as
 * reference image or their refmod if it exists."
 *   take(name, kind, o)   1. POST /api/characters/selfie - the character's own LLM writes what it says + the prompt (lib/characterSelfie.js)
 *                         2. o.onSay(line) - its words in the chat at once
 *                         3. the prompt docker's Generate makes it with the style picked there for pictures / videos (generateFrom - the
 *                            same path as ✨ Generate); window.H3GenOnce rides with that render's queue item: while IT is sent, her first
 *                            picture is first in the reference dock (then out again - index.html generateOne) and `character` goes with a
 *                            video (/api/generate -> her RefMod spliced into an H3 graph). A picture style that takes references uses
 *                            her photo; a text-only picture style has only the words (and its own LoRAs) to go on.
 *                         4. o.onMedia([output names]) when the render is done (the page's h3:generated event)
 *   mediaHtml(names)      the picture / video under the message (pure)
 * 3.437.0: 🎥 / 📹 = the PHOTO first (the LLM's FRAME, with the picture references), then the video fl2va from that photo (chainVideo) -
 *   two held queue rows from the click; o.onMedia is called twice (the photo, then the video).
 * 3.408.3 (Tim: "selfie is not working, if no photo is set for a character or no dataset is available then just generate one based on the
 *   characters description, then use that picture if none is set for video reference"): a character with no likeness (no picture, nothing
 *   in its dataset - lib/characterPortrait.js) first gets a PORTRAIT from its description: POST /api/characters/portrait/plan (the prompt
 *   docker's picture style, or the first that makes pictures from words) -> /api/genimage -> its job polled -> POST …/portrait/adopt = the
 *   character's own picture (and dataset) - the reference of this selfie, its video selfies and its other videos from now on.
 *   o.onNote(line) says what is happening ("📸 … has no picture yet …"). A failed portrait still lets the selfie go (words only).
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function mediaHtml(names) {
    return (names || []).slice(0, 4).map((n) => { const u = "/outputs/" + encodeURIComponent(String(n)); return /\.(mp4|webm|mov|mkv)$/i.test(n)
      ? `<video class="selfiemedia" src="${esc(u)}" controls playsinline preload="metadata" style="display:block;max-width:100%;max-height:320px;border-radius:8px;margin-top:6px"></video>`
      : `<a href="${esc(u)}" target="_blank" rel="noopener" class="selfielink"><img class="selfiemedia" src="${esc(u)}" alt="selfie" style="display:block;max-width:100%;max-height:320px;border-radius:8px;margin-top:6px"></a>`; }).join("");
  }
  const pure = { mediaHtml };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, pending = [];
  /* her photo as a reference-dock entry - NOT put in the dock here: it rides with the render's queue item and generateOne (index.html)
     puts it first while THAT item is sent, then takes it out (a queue busy with other renders never sees it) */
  async function photoRef(url, name) {
    if (!url) return null;
    try {
      const r = await root.fetch(url); if (!r.ok) return null;
      const blob = await r.blob(), file = new File([blob], String(name || "photo.png").replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 60) || "photo.png", { type: blob.type || "image/png" });
      return { file, url: URL.createObjectURL(file), subject: 1, role: "person", roleOther: "", fromSelfie: true };
    } catch (e) { return null; }
  }
  const sleep = (ms) => new Promise((ok) => root.setTimeout(ok, ms));
  const post = async (u, b) => { const r = await root.fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
  /** 3.408.3: its portrait from its description -> {photo, photoName} | null (said through o.onNote) */
  async function portrait(name, speaks, o) {
    const note = (t) => { try { if (o && o.onNote) o.onNote(t); } catch (e) { /* fine */ } };
    try {
      const sel = doc.getElementById("styleSel");
      const pl = await post("/api/characters/portrait/plan", { name, style_id: sel ? sel.value : "" });
      if (!pl.needed) return pl.likeness && pl.likeness.photo ? pl.likeness : null;
      note(`📸 ${speaks} has no picture yet - making one from the description first (${pl.style}), then it is ${speaks}'s picture for selfies and videos`);
      const work = async () => {
        const q = await post("/api/genimage", { prompt: pl.prompt, style_id: pl.style_id, batch: 1, character: name });   // 3.426.0: their 🎨 checkpoint + 🧬 LoRAs
        const t0 = Date.now();
        for (;;) {
          await sleep(1500);
          let jj = null; try { jj = await (await root.fetch("/api/jobs/" + encodeURIComponent(q.id))).json(); } catch (e) { jj = null; }
          if (jj && jj.status === "done") return ((jj.outputs && jj.outputs.length ? jj.outputs : [jj.output]) || []).filter(Boolean).map(String).find((n) => /\.(png|jpe?g|webp)$/i.test(n)) || "";
          if (jj && (jj.status === "error" || jj.status === "failed" || jj.status === "cancelled")) throw new Error("the portrait render " + jj.status + (jj.error ? ": " + jj.error : ""));
          if (Date.now() - t0 > 20 * 60000) throw new Error("the portrait took too long");
        }
      };
      const out = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task(`📸 a picture of ${speaks}`, work) : await work();
      if (!out) throw new Error("the portrait render gave no picture");
      const a = await post("/api/characters/portrait/adopt", { name, output: out });
      note(`📸 kept as ${speaks}'s picture (${a.photoName}) - change it any time in the character editor`);
      return a;
    } catch (e) { note(`📸 no portrait: ${e.message || e} - the ${"selfie"} goes on the words alone`); return null; }
  }
  /** 3.438.0: the album's name for a shot (lib/characterAlbum.js SHOTS) */
  const shotOf = (k, shot) => (shot === "photo" ? (k === "video" ? "video" : "photo") : k === "video" ? "video-selfie" : "selfie");
  async function take(name, kind, o) {
    const x = o || {};
    if (typeof root.generateFrom !== "function") throw new Error("the prompt docker is not here - its Generate makes the selfie");
    // 3.439.0: x.own = nobody asked - it chooses (a photo, a video, or nothing): asked first, the queue rows held once it knows what it sends
    let pre = null;
    if (x.own) {
      const r0 = await root.fetch("/api/characters/selfie", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, own: true, turns: x.turns || [], llm_file: x.llm_file || "" }) });
      pre = await r0.json().catch(() => ({}));
      if (!pre || !pre.ok) return Object.assign({ ok: false, skip: true }, pre || {});
      kind = pre.kind;
    }
    const k = kind === "video" ? "video" : "image";
    // 3.422.1: its place in the queue at the click (a held row), filled with the prompt when it comes (index.html H3QueueHold)
    const icon = x.shot === "photo" ? (k === "video" ? "📹" : "📷") : k === "video" ? "🎥" : "🤳";
    const H = root.H3QueueHold;
    // 3.437.0: a video holds TWO places - its photo (the first frame) and then the video made from that photo (fl2va)
    const photoRow = H && k === "video" ? H.add("image", `${icon} ${x.speaks || name} - the photo first (the video's first frame) - writing the prompt…`) : null;
    const row = H ? H.add(k, k === "video" ? `${icon} ${x.speaks || name} - the video, from that photo (fl2va) - waiting for the photo…` : `${icon} ${x.speaks || name} - writing the prompt…`) : null;
    const dropAll = (why) => { if (photoRow) H.drop(photoRow, why); if (row) H.drop(row, why); };
    let j = pre;
    if (!j) try {
      const r = await root.fetch("/api/characters/selfie", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, kind: k, shot: x.shot === "photo" ? "photo" : "selfie", turns: x.turns || [], llm_file: x.llm_file || "", video_style: vsNow(), image_style: isNow(), override: ovrNow(), yours: yoursNow(), steps: stepsOn(), noDress: k === "video" && (await slotsNow(name)) < 1 }) });   // 3.482.0: a picture style that takes no pictures can not dress her - the video straight from her pictures
      j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { const e = new Error(j.error || "HTTP " + r.status); e.need = j.need; throw e; }
    } catch (e) { dropAll(e.message || String(e)); throw e; }
    if (x.onSay) x.onSay(j.say, j);
    if (j.dressNote && x.onNote) { try { x.onNote(j.dressNote); } catch (e) { /* fine */ } }   // 3.517.0
    let photo = j.photo, photoName = j.photoName;
    // 3.498.0: their 👤 character LoRA is who they are - no portrait made, no photo of them added (lib/characterLoraFace.js)
    const loraOn = !!(j.loraFace && (k === "video" && !(!!j.frame && j.chain !== false) ? j.loraFace.video : j.loraFace.image));
    if (!photo && !loraOn) { let pt = null; try { pt = await portrait(j.name || name, j.speaks || x.speaks || name, x); } catch (e) { dropAll(e.message || String(e)); throw e; } if (pt) { photo = pt.photo; photoName = pt.photoName; } }   // 3.408.3
    // 3.416.0: 👗💧 the pictures that keep it looking like itself (lib/characterSelfie.js refsFor): the last selfie, its photo, one more
    // of its dataset, the clothing picture of what it has on - all subject 1; its photo leads when the server sent none
    const refs = [];
    // 3.437.0: the photo first, then fl2va from it - 3.450.0: only for a style that starts from a picture (j.chain false = a reference model
    // like FastH3 Omni: its pictures straight in as references, ref2va, no photo first - Tim: "i think it is just making another picture")
    const chain = k === "video" && !!j.frame && j.chain !== false;
    if (k === "video" && !chain && photoRow) { if (H.forget) H.forget(photoRow); else H.drop(photoRow, "no photo first - this video model works from the reference pictures"); }   // 3.450.2: gone, not "failed"
    // 3.469.0: up to 8 of hers (yours, after them, are 9 and 10)
    for (const [ri, r] of (chain && Array.isArray(j.frameRefs) ? j.frameRefs : Array.isArray(j.refs) ? j.refs : []).slice(0, 8).entries()) { const one = await photoRef(r.url, r.name); if (one) { one.role = r.role || "person"; one.why = r.why || ""; one.srvIdx = ri + 1;   /* 3.464.3: its ⟦k⟧ in the words */ if (r.subject) one.subject = r.subject;   /* 3.422.0: a thing / a place = another subject */ refs.push(one); } }
    // 3.454.3: a video riding its RefMod takes only the pictures its prompt describes - no photo of it added (the RefMod is who it is); YOUR
    // own photo of it (📹) still leads
    // 3.480.0: a RefMod video with no picture at all still gets its photo - ref2va needs one (Tim: "it says ref2v needs at least 1 picture")
    if ((!refs.length && !loraOn) || (photo && photo !== j.photo)) { const one = await photoRef(photo, photoName); if (one) refs.unshift(one); }
    // 3.475.0 (Tim: "also the user added pics are not being used"): YOUR pictures go after hers, and a style sends only as many as it has
    // slots - on a 4-picture style hers filled them and yours were cut. Hers that are least needed (from the end - the pose, the things, the
    // place, a second clothing picture) are left out to make room for yours; her first picture always stays. Their words go with them.
    const steps0 = k === "image" && Array.isArray(j.steps) && j.steps.length > 1;
    if ((!steps0 && k === "image") || chain) { const nY = yoursNow().length; if (nY && refs.length > 1) { const cap = await slotsNow(j.name); const left = fitYours(refs, nY, cap); if (left.length && x.onNote) { try { x.onNote(`🖼 ${j.speaks || x.speaks || j.name}: this style takes ${cap} pictures - made room for your ${nY} (left out: ${left.join(", ")})`); } catch (e) { /* fine */ } } } }
    const ref = refs[0] || null;
    showInDock(j.name, refs);   // 3.468.0: you see what goes - her two pictures, then what she has on (image 1, 2, 3 …)
    if (chain) return chainVideo(j, x, { refs, row, photoRow, H, icon });
    // 3.472.0 🪜 the picture in steps (lib/shotSteps.js) - more than one step: each an edit of the one before, the last one is the shot
    if (k === "image" && Array.isArray(j.steps) && j.steps.length > 1) { const yoursSnap = yoursCopies(); showInDock(j.name, refs);
      try { await runSteps(j, x, j.steps, { first: row, H, icon, yoursSnap, kind: "image" }); } catch (e) { if (x.onNote) { try { x.onNote(`${icon} ${j.speaks || x.speaks || j.name}: ${e.message || e}`); } catch (er) { /* fine */ } } }
      return j; }
    const once = { character: j.name, ref, refs, selfie: k };
    j.prompt = numbered(j.prompt, refs, false);   // 3.464.3: ⟦k⟧ -> the picture number it will be
    if (k === "video" && j.chain === false && refs.length) once.mode = "ref2va";   // 3.450.0: its pictures as the references (yours first, 3.431.0)
    if (k === "video" && j.speech) { once.seconds = j.speech.seconds; if (j.speech.asked) once.asked = true; }   // 3.446.0: as long as its line needs (3.454.4: or as Tim asked)
    if (x.onLook && j.look) x.onLook(j.look);
    pending.push({ text: j.prompt, gm: k, onMedia: x.onMedia, at: Date.now(), name: j.name, shot: shotOf(k, x.shot), say: j.say }); if (pending.length > 12) pending.shift();
    // the prompt docker's Generate makes it (queued even mid-render - 3.405.0); 3.422.1: INTO its held row (window.H3GenInto - runGenerate
    // puts the item where the row is; a row taken out meanwhile = nothing made)
    if (row && !H.alive(row)) { pending.pop(); j.dropped = true; return j; }
    root.H3GenOnce = once; root.H3GenInto = row;   // runGenerate hands them to the queue item(s) it makes
    try { await root.generateFrom(k, j.prompt, { queue: true }); } finally { root.H3GenOnce = null; root.H3GenInto = null; }
    return j;
  }
  /* 3.437.0 (Tim: "when doing a selfie video for the character, do a selfie photo first then do fl2va video using the selfie photo, same with
     taking a video, take the photo first the do fl2va for the photo just taken"): 🎥 / 📹 = 1. its FRAME as a photo (the picture references,
     into its held photo row) - shown in the chat when it is done; 2. the video, fl2va from THAT photo alone (its first frame - your other
     reference pictures are already in the photo), into the held video row. No photo = no video (the row says why). */
  /** 3.450.0: the video style the prompt docker would use, and Basic Settings' ☑ Override (then the docker's style, not theirs) */
  /** 3.451.0: your pictures in the reference images (they go first) - their names, your words for them and their type, for its LLM */
  function yoursNow() {
    try { const R = typeof refs !== "undefined" && Array.isArray(refs) ? refs : []; // eslint-disable-line no-undef
      return R.filter((r) => r && !r.fromSelfie && !r.charShot && !(root.RefRoles && root.RefRoles.isFrame && root.RefRoles.isFrame(r))).slice(0, 6).map((r, i) => ({ n: i + 1, name: String((r.file && r.file.name) || r.name || "").slice(0, 80), desc: String(r.desc || "").slice(0, 160), role: String(r.role === "other" ? (r.roleOther || "") : (r.role || "")).slice(0, 40) })); } catch (e) { return []; }
  }
  /* 3.464.3 (Tim: "it should match the picture id ... the girl from picture 1 wearing dress in image(n) sitting on lounge in image(x)"):
   * the server's ⟦k⟧ (the k-th of ITS references - lib/picNumbers.js) -> the number the picture will have when Generate sends it.
   * 3.468.0 (Tim: "put the first 2 pics of the character in the reference docker … the prompt should read girl in image1 wearing clothes in
   * image3"): the character's pictures go FIRST (image 1, 2 = her, then what she has on), your own reference pictures after them (⟦yN⟧);
   * one that did not load = its "in image ⟦k⟧" taken out. The same rules as lib/picNumbers.js resolve() (scripts/test-dockrefs468.js). */
  function picResolve(prompt, map) {
    const M = map || {};
    return String(prompt || "")
      .replace(/\s*The location is [^.\u27e6]{0,240}? in image \u27e6(\d+)\u27e7 - the ([^.:]{1,30}) is there: the same place, background and light as in image \u27e6\1\u27e7\./g, (s, k) => (M[k] ? s.split("\u27e6" + k + "\u27e7").join(String(M[k])) : ""))
      .replace(/\s*The (person|[^.]{1,60}) is the one in image \u27e6(y?\d+)\u27e7(?: and image \u27e6(\d+)\u27e7)?\./g, (s, w, k, k2) => (M[k] ? s : k2 && M[k2] ? ` The ${w} is the one in image \u27e6${k2}\u27e7.` : ""))
      .replace(/\s*The [a-z]+ is really wearing the clothes in image \u27e6(\d+)\u27e7 - [^.]*\./g, (s, k) => (M[k] ? s : ""))
      .replace(/ and image \u27e6(\d+)\u27e7/g, (s, k) => (M[k] ? " and image " + M[k] : ""))
      .replace(/\s*The (face|body) exactly as in image \u27e6(\d+)\u27e7( - keep both the same)?\./g, (x, w, k, kb) => (M[k] ? ` The ${w} exactly as in image ${M[k]}${kb || ""}.` : ""))
      .replace(/\(face in image \u27e6(\d+)\u27e7, body in image \u27e6(\d+)\u27e7\)/g, (x, a, b) => (M[a] && M[b] ? `(face in image ${M[a]}, body in image ${M[b]})` : M[a] ? `in image ${M[a]}` : M[b] ? `in image ${M[b]}` : "\u0000"))
      .replace(/\s*\(image \u27e6(y?\d+)\u27e7 is the same ([^)]{1,30})\)/g, (s, k, w) => (M[k] ? ` (image ${M[k]} is the same ${w})` : ""))
      .replace(/in image \u27e6(y?\d+)\u27e7/g, (s, k) => (M[k] ? "in image " + M[k] : "\u0000"))
      .replace(/(?:\s*the one)?\s*\u0000/g, "").replace(/\s{2,}/g, " ").trim();
  }
  function numbered(prompt, list, only) {
    if (!/\u27e6y?\d+\u27e7/.test(String(prompt || ""))) return prompt;
    const L = list || [], map = {}; L.forEach((r, i) => { if (r && r.srvIdx) map[r.srvIdx] = i + 1; });
    if (!only) yoursNow().forEach((y, i) => { map["y" + (i + 1)] = L.length + i + 1; });   // 3.468.0: yours after hers
    return picResolve(prompt, map);
  }
  /** 3.471.0: an H3 video's words name the pictures the way its definitions do - "in image 3" -> "in <Picture 3>" (pure) */
  /** 3.475.0: the picture slots of the style this shot renders with (index.html H3ShotSlots) - 0 = unknown / none */
  async function slotsNow(name) { try { return root.H3ShotSlots ? (await root.H3ShotSlots(name, ovrNow())) || 0 : 0; } catch (e) { return 0; } }
  /** 3.475.0: hers trimmed from the end so hers + yours fit the style's slots (her first picture always stays) -> what was left out (pure on the list) */
  function fitYours(list, nY, cap) {
    const out = []; if (!cap || !nY) return out;
    while (list.length > 1 && list.length + nY > cap) { const r = list.pop(); out.push(String((r && (r.why || r.role)) || "a picture").split(",")[0].replace(/^what it has on - /, "").slice(0, 40)); }
    return out;
  }
  function asPictures(t) { return String(t || "").replace(/\bimage (\d+)\b/g, "<Picture $1>"); }
  /** 3.472.0: 🪜 Refine in steps - on unless turned off (the character's right-click menu) */
  function stepsOn() { try { return root.localStorage.getItem("h3.selfie.steps") !== "0"; } catch (e) { return true; } }
  /** 3.472.0: YOUR reference pictures as they are at the click (copies - the dock may change while the steps run) */
  function yoursCopies() {
    try { const R = typeof refs !== "undefined" && Array.isArray(refs) ? refs : []; // eslint-disable-line no-undef
      return R.filter((r) => r && r.file && !r.fromSelfie && !r.charShot && !(root.RefRoles && root.RefRoles.isFrame && root.RefRoles.isFrame(r))).slice(0, 8)
        .map((r) => ({ file: r.file, url: URL.createObjectURL(r.file), subject: 3, role: r.role || "object", roleOther: r.roleOther || "", desc: r.desc || "", fromSelfie: true })); } catch (e) { return []; }
  }
  /** 3.489.0 (Tim: "don't show the step pictures in the gallery o chat, only show the final image in the gallery"): a picture that is only a
   *  way to the shot (a 🪜 step before the last, a video's picture first) - out of the Gallery (lib/outputSteps.js), never to the chat */
  function asStep(names) {
    const L = (Array.isArray(names) ? names : [names]).filter(Boolean).map((n) => String(n).split(/[\\/]/).pop()); if (!L.length) return;
    try { root.fetch("/api/outputs/steps", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ names: L }) }).then(() => { try { if (typeof root.refreshGallery === "function") root.refreshGallery(); } catch (e) { /* fine */ } }).catch(() => {}); } catch (e) { /* fine */ }
  }
  /** 3.472.0: one step's picture -> its output name (the queue item into `into`, a held row, or a new place in the queue) */
  function renderStep(j, x, text, list, into, last, kind) {
    return new Promise((ok, no) => {
      const done = (outs) => { const pic = (outs || []).find((n) => /\.(png|jpe?g|webp)$/i.test(n)); if (!pic) return no(new Error("the step gave no picture")); if (last && kind === "image" && x.onMedia) x.onMedia([pic]); else asStep(pic); ok(pic); };   // 3.489.0
      pending.push({ text, gm: "image", at: Date.now(), name: last && kind === "image" ? j.name : undefined, shot: last && kind === "image" ? shotOf("image", x.shot) : "", say: j.say, onMedia: done, onFail: (why) => no(new Error(why || "failed")) });
      if (pending.length > 12) pending.shift();
      root.H3GenOnce = { character: j.name, ref: list[0] || null, refs: list, selfie: "image", only: true, step: true, frameOf: kind === "frame" ? "video" : undefined };
      root.H3GenInto = into || null;
      Promise.resolve(root.generateFrom("image", text, { queue: true })).catch(no).finally(() => { root.H3GenOnce = null; root.H3GenInto = null; });
    });
  }
  /** 3.472.0: the steps in turn - clothes, the place, her things, yours (lib/shotSteps.js); each step's pictures shown in the dock -> the last picture */
  async function runSteps(j, x, steps, c) {
    const who = j.speaks || x.speaks || j.name, H = c.H, n = steps.length;
    const rows = steps.map((s, i) => (i === 0 ? c.first : H ? H.add("image", `${c.icon} ${who} - step ${i + 1} of ${n}: ${s.label} (after step ${i})`) : null));
    let prev = "";
    for (const [i, s] of steps.entries()) {
      if (i > 0 && rows[i] && H && !H.alive(rows[i])) throw new Error("step " + (i + 1) + " was taken out of the queue");
      const list = [], map = {};
      for (const [ri, r] of (s.refs || []).entries()) {
        const one = r.from === "prev" ? await photoRef("/outputs/" + encodeURIComponent(prev), String(prev).split(/[\\/]/).pop()) : await photoRef(r.url, r.name);
        if (!one) continue; one.role = r.role || "person"; one.subject = r.subject || 1; one.desc = r.desc || r.why || ""; one.why = r.why || ""; one.srvIdx = ri + 1;
        list.push(one); map[ri + 1] = list.length;
      }
      if (s.yours) { const ys = (c.yoursSnap || []).slice(0, s.yours), cap = await slotsNow(j.name);
        fitYours(list, ys.length, cap); for (const k0 of Object.keys(map)) if (map[k0] > list.length) delete map[k0];   // 3.475.0: room for yours (the picture so far stays)
        ys.forEach((y, yi) => { list.push(y); map["y" + (yi + 1)] = list.length; }); }
      showInDock(j.name, list);
      const text = picResolve(s.prompt, map);
      if (x.onNote && i > 0) { try { x.onNote(`🪜 ${who}: step ${i + 1} of ${n} - ${s.label}`); } catch (e) { /* fine */ } }
      prev = await renderStep(j, x, text, list, rows[i], i === n - 1, c.kind);
    }
    return prev;
  }
  /* 3.468.0: her pictures shown in the reference docker (they stay - the next shot of a character swaps them; ✕ takes one out) */
  function showInDock(name, list) { try { if (root.H3Refs && root.H3Refs.putShot) root.H3Refs.putShot(name, list); } catch (e) { /* the shot still goes */ } }
  function isNow() { try { const e = doc.getElementById("styleSel"); return e ? String(e.value || "") : ""; } catch (e) { return ""; } }   // 3.498.0: the picture style (their own wins - the server knows)
  function vsNow() { try { const e = doc.getElementById("videoStyleSel"); return e ? String(e.value || "") : ""; } catch (e) { return ""; } }
  function ovrNow() { try { return !!(root.H3Basic && root.H3Basic.collect && root.H3Basic.collect().override); } catch (e) { return false; } }
  async function chainVideo(j, x, c) {
    const { refs, row, photoRow, H, icon } = c, who = j.speaks || x.speaks || j.name;
    if (photoRow && !H.alive(photoRow)) { if (row) H.drop(row, "the photo was taken out - no video"); j.dropped = true; return j; }
    /* 3.471.0 (Tim: "remove the character and clothes from the reference docker after generating the image to use as reference put the new
       image into the reference docker, use <subject1> is the person <picture1>, the location is in <picture(2)> the pose is in <picture3>,
       <picture4> will be the users picture + refmod + voice .. for minimax h3 video"): the photo (subject 1, the person), the place (subject 2),
       the pose (subject 1's) - shown in the dock in place of her pictures and clothes; yours after them; ref2va with its RefMod and voice */
    const refVideo = async (first, pic) => {
      first.role = "person"; first.subject = 1; first.desc = "the person - the photo just taken"; first.srvIdx = 1; first.why = "the photo just taken";
      const vr = [first];
      for (const [i, r] of (Array.isArray(j.videoRefs) ? j.videoRefs : []).slice(1).entries()) { const one = await photoRef(r.url, r.name); if (one) { one.role = r.role; one.subject = r.subject || 2; one.desc = r.desc || ""; one.why = r.why || ""; one.srvIdx = i + 2; vr.push(one); } }
      showInDock(j.name, vr);
      const vp = asPictures(numbered(j.prompt, vr, false));
      pending.push({ text: vp, gm: "video", onMedia: x.onMedia, at: Date.now(), name: j.name, shot: shotOf("video", x.shot), say: j.say }); if (pending.length > 12) pending.shift();
      root.H3GenOnce = { character: j.name, ref: first, refs: vr, selfie: "video", mode: "ref2va", charVoice: true, only: j.onePicture ? true : undefined, from: pic, seconds: j.speech ? j.speech.seconds : undefined, asked: !!(j.speech && j.speech.asked) };
      root.H3GenInto = row;
      try { await root.generateFrom("video", vp, { queue: true }); } finally { root.H3GenOnce = null; root.H3GenInto = null; }
      if (x.onNote) { try { x.onNote(j.onePicture ? `${icon} ${who}: the video now, from that photo - ${who} talks in it (Realita, with ${who}'s voice clip if there is one)` : j.dressFirst ? `${icon} ${who}: the video now - her picture in her clothes as the person, the place, her things and the pose (ref2va, its RefMod and voice)` : `${icon} ${who}: the video now - the photo as the person, the place and the pose (ref2va, its RefMod and voice)`); } catch (e) { /* fine */ } }   // 3.482.0
    };
    const step2 = async (pic) => {
      if (row && !H.alive(row)) return;
      const first = pic ? await photoRef("/outputs/" + encodeURIComponent(pic), String(pic).split(/[\\/]/).pop()) : null;
      if (!first) { if (row) H.drop(row, "the photo did not come out - no video"); return; }
      if (j.refAfter) return refVideo(first, pic);   // 3.471.0: MiniMax H3 - the photo as the person, ref2va
      first.role = "first frame"; first.why = "the photo just taken - the video starts on it";
      pending.push({ text: j.prompt, gm: "video", onMedia: x.onMedia, at: Date.now(), name: j.name, shot: shotOf("video", x.shot), say: j.say }); if (pending.length > 12) pending.shift();
      root.H3GenOnce = { character: j.name, ref: first, refs: [first], selfie: "video", only: true, mode: "fl2va", from: pic, seconds: j.speech ? j.speech.seconds : undefined, asked: !!(j.speech && j.speech.asked) };   // 3.446.0
      root.H3GenInto = row;
      try { await root.generateFrom("video", j.prompt, { queue: true }); } finally { root.H3GenOnce = null; root.H3GenInto = null; }
      if (x.onNote) { try { x.onNote(`${icon} ${who}: the video now, from that photo (fl2va)`); } catch (e) { /* fine */ } }
    };
    // 3.472.0 🪜 the video's photo made in steps, then the video from the last one
    if (Array.isArray(j.steps) && j.steps.length > 1) {
      const yoursSnap = yoursCopies(); j.chained = true;
      runSteps(j, x, j.steps, { first: photoRow, H, icon, yoursSnap, kind: "frame" }).then((pic) => { asStep(pic); step2(pic); })   // 3.489.0: the video's picture - not in the chat / Gallery
        .catch((e) => { if (row) H.drop(row, "the photo " + (e.message || "failed") + " - no video"); });
      return j;
    }
    j.frame = numbered(j.frame, refs, false);   // 3.464.3: its photo's pictures by number
    pending.push({ text: j.frame, gm: "image", at: Date.now(), name: j.name, shot: "frame", say: j.say,
      onMedia: (outs) => { const pics = (outs || []).filter((n) => /\.(png|jpe?g|webp)$/i.test(n)); asStep(pics); step2(pics[0] || ""); },   // 3.489.0: the video's picture first (or her picture dressed) - only the video goes to the chat / Gallery
      onFail: (why) => { if (row) H.drop(row, "the photo " + (why || "failed") + " - no video"); } });
    if (pending.length > 12) pending.shift();
    root.H3GenOnce = { character: j.name, ref: refs[0] || null, refs, selfie: "image", frameOf: "video" }; root.H3GenInto = photoRow;
    try { await root.generateFrom("image", j.frame, { queue: true }); } finally { root.H3GenOnce = null; root.H3GenInto = null; }
    j.chained = true;
    return j;
  }
  doc.addEventListener("h3:generated", async (e) => {
    const d = e.detail || {};
    if (d.status !== "done") {   // 3.437.0: a video's photo that failed - its video row says so
      const tf = String(d.text || "").trim(), k = pending.findIndex((p) => p.onFail && p.gm === d.mode && tf && (p.text === tf || p.text.includes(tf) || tf.includes(p.text)));
      if (k >= 0 && /fail|error|cancel/i.test(String(d.status || ""))) pending.splice(k, 1)[0].onFail(String(d.status));
      return;
    }
    const t = String(d.text || "").trim(), i = pending.findIndex((p) => p.gm === d.mode && t && (p.text === t || p.text.includes(t) || t.includes(p.text)));
    if (i < 0) return;
    const p = pending.splice(i, 1)[0];
    let outs = []; try { const jj = await (await root.fetch("/api/jobs/" + encodeURIComponent(d.job))).json(); outs = ((jj.outputs && jj.outputs.length ? jj.outputs : [jj.output]) || []).filter(Boolean).map(String); } catch (er) { outs = []; }
    if (p.onMedia) p.onMedia(outs.filter((n) => /\.(png|jpe?g|webp|mp4|webm|mov|mkv)$/i.test(n)));
    // 3.438.0 📔 into its album: media/pictures | media/videos (lib/characterAlbum.js)
    if (p.name) for (const o of outs.filter((n) => /\.(png|jpe?g|webp|mp4|webm|mov|mkv)$/i.test(n)).slice(0, 4))
      root.fetch("/api/characters/album/add", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: p.name, output: String(o).split(/[\\/]/).pop(), shot: p.shot || "", say: p.say || "", prompt: p.text }) }).catch(() => {});
    // 3.416.0: the photo it sent is kept - the next selfie starts from it (the same clothes, the same wet hair …)
    const pic = p.name && outs.find((n) => /\.(png|jpe?g|webp)$/i.test(n));
    if (pic) root.fetch("/api/characters/look/kept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: p.name, output: String(pic).split(/[\\/]/).pop(), prompt: p.text }) }).catch(() => {});
  });
  root.H3Selfie = Object.assign({ take, portrait, stepsOn, setSteps: (on) => { try { root.localStorage.setItem("h3.selfie.steps", on ? "1" : "0"); } catch (e) { /* fine */ } } }, pure);   // 3.408.3: portrait
})(typeof window !== "undefined" ? window : globalThis);
