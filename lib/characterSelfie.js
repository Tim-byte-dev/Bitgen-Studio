// bitGen Studio — lib/characterSelfie.js (3.403.0): 🤳 A SELFIE FROM A SPECIALIST - a photo (or a short video) of themselves, right now.
// Tim (16 Dec, verbatim): "when talking to a specialist, can we add a selfie button and a video selfie button to the prompt chat (icon only
// buttons) use the styles that are set in the prompt docker. get the llm to generate the pictures or videos. use the characters photo as
// reference image or their refmod if it exists."
//   THE WORDS   the character's OWN LLM (its persona, notes - 👗 wardrobe, places - the time of day, the last turns of the talk) writes
//               SAY: <the line it sends with it>  and  PROMPT: <the picture / video prompt, third person, a phone selfie at arm's length>
//   THE LIKENESS  its first picture (profile.images[0]) goes to the render as the first reference (the page puts it in the reference dock
//               for that one render) and its RefMod (profile.refmod - 🧬 Extract RefMod) rides too: routes/index.js /api/generate's
//               `character` field -> refmods (an H3 graph splices it; any other graph says it has no place for it and uses the photo)
//   THE RENDER  the page: the prompt docker's style for that kind (static/quickchat.js selfie() -> generateFrom), the result back in the talk
//   It knows only what any character knows - never Tim's location (that is Sam's alone, and only for routes) - so "where" is its own life.
//   prompt(core, {name, kind: image | video, turns, project, llm_file, now, complete}) -> {ok, say, prompt, kind, photo, refmod} | {ok:false, need}
// Pure (scripts/test-selfie403.js): ASK, parse, fallbackPrompt.
"use strict";
const fs = require("fs");
const path = require("path");

const ASK = {
  image: "Tim asked you for a SELFIE - a photo you take of yourself right now, with your phone at arm's length. You are where WHERE YOU ARE says (below). Think "
    + "about what you are wearing (your wardrobe notes), what you are doing and how you feel. Answer in exactly this shape, nothing else:\n"
    + "NOW: <what you did since your last photo that changes how you look - a swim, a shower, brushed your hair, changed into …, or nothing>\n"
    + "SAY: <one short line you send with the photo, as you, to Tim>\n"
    + "PROMPT: <the picture, in English, 2-4 sentences, THIRD person: \"a selfie of a <age> <man/woman> …\" - your look as your notes say it, the clothes, "
    + "the place and its light, the expression, a phone camera held at arm's length, natural, photographic; natural matte skin with real texture (pores, fine lines) - never blushing, flushed or red-cheeked (3.428.0)>",
  video: "Tim asked you for a VIDEO SELFIE - a few seconds filmed on your phone, held at arm's length, right now. You are where WHERE YOU ARE says (below). Think "
    + "about what you are wearing (your wardrobe notes) and what you would do or say to him in those seconds. Answer in exactly this "
    + "shape, nothing else:\nNOW: <what you did since your last photo that changes how you look - a swim, a shower, brushed your hair, changed into …, or nothing>\n"
    + "SAY: <one short line you send with the video, as you, to Tim>\n"
    + "FRAME: <the video's FIRST FRAME as a still photo, in English, 2-4 sentences, THIRD person: \"a selfie of a <age> <man/woman> …\" - your look, the clothes, "
    + "the place and its light, the phone held at arm's length, the moment just before you start; natural matte skin with real texture (pores, fine lines) - never blushing, flushed or red-cheeked>\n"
    + "PROMPT: <the video that starts from that photo, in English, 2-4 sentences, present tense, THIRD person: \"a <age> <man/woman> films a selfie video …\" - "
    + "what you do and say (in quotes) and how you and the phone move; the same place, clothes and light as the FRAME; natural matte skin with real texture (pores, fine lines) - never blushing, flushed or red-cheeked (3.428.0)>",
  // 3.417.0: 📷 / 📹 TIM takes it (Tim, 16 Dec: "allow user to take the photo or video, add the buttons to the prompt chat")
  photo: "Tim is taking a PHOTO OF YOU right now with his camera - he holds it, you do not. You are where WHERE YOU ARE says (below). Think about "
    + "what you are wearing (only your wardrobe), what you are doing and how you pose or react. Answer in exactly this shape, nothing else:\n"
    + "NOW: <what you did since your last photo that changes how you look - a swim, a shower, brushed your hair, changed into …, or nothing>\n"
    + "SAY: <one short line you say to Tim as he takes it>\n"
    + "PROMPT: <the picture, in English, 2-4 sentences, THIRD person: \"a photo of a <age> <man/woman> …\" - your look as your notes say it, the clothes, "
    + "the place and its light, the pose and expression, taken by a friend from a few metres away (not a selfie - no phone in your hand), natural, photographic; natural matte skin with real texture (pores, fine lines) - never blushing, flushed or red-cheeked (3.428.0)>",
  film: "Tim is FILMING YOU right now with his camera for a few seconds - he holds it, you do not. You are where WHERE YOU ARE says (below). Think about "
    + "what you are wearing (only your wardrobe) and what you do or say in those seconds. Answer in exactly this shape, nothing else:\n"
    + "NOW: <what you did since your last photo that changes how you look - a swim, a shower, brushed your hair, changed into …, or nothing>\n"
    + "SAY: <one short line you say to Tim while he films>\n"
    + "FRAME: <the video's FIRST FRAME as a still photo, in English, 2-4 sentences, THIRD person: \"a photo of a <age> <man/woman> …\" - your look, the clothes, "
    + "the place and its light, the pose, taken by a friend from a few metres away (not a selfie), the moment just before you start; natural matte skin with real texture (pores, fine lines) - never blushing, flushed or red-cheeked>\n"
    + "PROMPT: <the video that starts from that photo, in English, 2-4 sentences, present tense, THIRD person: \"a <age> <man/woman> is filmed by a friend …\" - "
    + "what you do and say (in quotes), the camera a few metres away, steady, not a selfie; the same place, clothes and light as the FRAME; natural matte skin with real texture (pores, fine lines) - never blushing, flushed or red-cheeked (3.428.0)>",
};
/** the ASK for a kind (image | video) and who holds the camera (selfie = them, photo = Tim) */
const askKey = (kind, shot) => (shot === "photo" ? (kind === "video" ? "film" : "photo") : kind === "video" ? "video" : "image");
/** 3.417.0: the person is always the same - "the same 27-year-old woman every time: <how they look> (her face, body, hair and head exactly
 *  as in the reference pictures)" (Tim: "make sure the characters face,body,hair and head is always the same") */
function sameLine(p) {
  const P = require("./characterPortrait"), g = P.genderWord(p), her = g === "woman" ? "her" : g === "man" ? "his" : "their";
  const who = [p.age ? p.age + "-year-old" : "", g].filter(Boolean).join(" ");
  return `the same ${who} every time${p.notes ? ": " + String(p.notes).replace(/\s+/g, " ").trim().slice(0, 260) : ""} (${her} face, body, hair and head exactly as in the reference pictures)`;
}
/** the LLM's answer -> {say, prompt} (SAY / PROMPT lines - bold, bullets and a stray label tolerated; no PROMPT = the whole answer) */
/** 3.439.0: nobody asked - it may send Tim one of its own (lib/characterShots.js), or SKIP */
const OWN_ASK = "Nobody asked you - but you MAY send Tim a selfie (a photo of yourself, phone at arm's length) or a short video selfie RIGHT NOW, if you have "
  + "something you want to show him (where you are, what you are doing, something you made or saw). If you would rather not right now, answer with "
  + "only the word SKIP. Otherwise answer in exactly this shape, nothing else:\n"
  + "KIND: <photo or video>\n"
  + "NOW: <what you did since your last photo that changes how you look - a swim, a shower, brushed your hair, changed into …, or nothing>\n"
  + "SAY: <one short line you send with it, as you, to Tim - it is your idea, so say why>\n"
  + "FRAME: <only for a video: its FIRST FRAME as a still photo, 2-4 sentences, THIRD person: \"a selfie of a <age> <man/woman> …\">\n"
  + "PROMPT: <the photo (\"a selfie of a <age> <man/woman> …\") or the video that starts from that frame (\"a <age> <man/woman> films a selfie video …\"), in English, "
  + "2-4 sentences, THIRD person - your look, the clothes, the place and its light; natural matte skin with real texture (pores, fine lines) - never blushing, flushed or red-cheeked>";
function parse(text) {
  const out = { now: "", say: "", prompt: "", frame: "", kind: "", skip: false, pics: [], loras: [], wearing: [] }; let cur = null;
  if (/^\W*skip\b/i.test(String(text || "").trim()) && !/\bprompt\s*:/i.test(String(text || ""))) out.skip = true;   // 3.439.0
  for (const raw of String(text || "").split(/\r?\n/)) {
    const l = raw.replace(/^[\s*_`>•-]+/, "").replace(/[*_`]+\s*$/, "").trim(); if (!l) continue;
    let m;
    if ((m = /^\**now\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = "now"; out.now = m[1].trim(); continue; }
    if ((m = /^\**say\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = "say"; out.say = m[1].replace(/^["“]|["”]$/g, "").trim(); continue; }
    if ((m = /^\**pics?\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = null; out.pics = /^\W*(?:none|no|-)\W*$/i.test(m[1]) ? [] : m[1].split(/[\s,;]+/).map((t) => t.replace(/^[\[#(]+|[\])\].,;:]+$/g, "").toLowerCase()).filter(Boolean).slice(0, 6); continue; }   // 3.449.0
    if ((m = /^\**wearing\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = null; out.wearing = /^\W*(?:none|no|-)\W*$/i.test(m[1]) ? [] : m[1].split(/[\s,;]+/).map((t) => t.replace(/^[\[#(]+|[\])\].,;:]+$/g, "").toLowerCase()).filter(Boolean).slice(0, 6); continue; }   // 3.469.0
    if ((m = /^\**loras?\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = null; out.loras = /^\W*(?:none|no|-)\W*$/i.test(m[1]) ? [] : m[1].split(/[,;]+/).map((t) => t.replace(/^[\s"'\[(]+|[\s"'\])].]+$/g, "").trim()).filter(Boolean).slice(0, 3); continue; }   // 3.464.0
    if ((m = /^\**kind\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = null; out.kind = /video|vid|film/i.test(m[1]) ? "video" : "image"; continue; }   // 3.439.0
    if ((m = /^\**(?:first )?frame\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = "frame"; out.frame = m[1].trim(); continue; }   // 3.437.0: the video's first frame
    if ((m = /^\**(?:image |video )?prompt\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = "prompt"; out.prompt = m[1].trim(); continue; }
    if (cur) out[cur] += " " + l;
  }
  if (!out.prompt) out.prompt = String(text || "").replace(/^\s*(?:say|now|frame)\s*:.*$/gim, "").trim();
  out.frame = out.frame.replace(/\s+/g, " ").slice(0, 1500).trim();
  out.now = out.now.slice(0, 300).trim();
  out.say = out.say.slice(0, 300).trim(); out.prompt = out.prompt.replace(/\s+/g, " ").slice(0, 1500).trim();
  return out;
}
/** no answer from the LLM: a plain prompt from the profile (its age / notes / wardrobe line) */
function fallbackPrompt(p, kind, shot) {
  const who = [p.age ? p.age + "-year-old" : "", p.type === "person" ? "person" : p.subtype || p.type || "person"].filter(Boolean).join(" ");
  const k = askKey(kind, shot);
  return (k === "film" ? `a ${who} is filmed by a friend from a few metres away, smiling and talking to the camera, natural light` : k === "photo" ? `a photo of a ${who} taken by a friend from a few metres away, natural light, candid`
    : kind === "video" ? `a ${who} films a short selfie video on a phone held at arm's length, smiling and talking to the camera` : `a selfie of a ${who}, phone held at arm's length, natural light, candid`)
    + (p.notes ? ", " + String(p.notes).slice(0, 300) : "") + (p.wardrobe ? ", wearing " + String(p.wardrobe).slice(0, 160) : "");
}

async function prompt(core, o) {
  const x = o || {}, M = require("./characterMind"), C = require("./characters");
  let kind = x.kind === "video" ? "video" : "image";
  const shot = x.own ? "selfie" : x.shot === "photo" ? "photo" : "selfie", ask = x.own ? OWN_ASK : ASK[askKey(kind, shot)];
  let what = shot === "photo" ? (kind === "video" ? "a video of them" : "a photo of them") : kind === "video" ? "video selfie" : "selfie";
  // 3.439.0: one of its OWN (nobody asked - lib/characterShots.js): only with 💌 on, inside the hours, within 3 an hour since Tim's last word
  // 3.451.4 (Tim: "only allow messages from characters that are loaded"): a selfie of its own only on the LLM that is up - never loads its own
  if (x.own && !x.complete) { try { const pp = C.readProfile(x.name, x.project); if (pp && !(await require("./llmLoaded").up(pp, { core }))) return { ok: false, skip: true, name: pp.name, why: "its LLM is not the one loaded", notLoaded: true }; } catch (e) { /* as before */ } }
  if (x.own) { const SS = require("./characterShots").stateOf(x.name, x.project, x.now); if (!SS.ok || !SS.gapOk) return { ok: false, skip: true, name: SS.name, why: SS.why || "too soon after its last one" }; }
  const p = C.readProfile(x.name, x.project); if (!p) throw Object.assign(new Error("no character " + x.name), { status: 404 });
  let llm = String(p.llm_file || "");
  if (p.llm_prompt) llm = String(x.llm_file || "").split(/[\\/]/).pop();
  if (!llm) return { ok: false, need: "llm", error: `${p.name} needs an LLM to think up the ${kind === "video" ? "video" : "photo"} (🧠 beside the name)` };
  const dir = M.mindDir(p.name, x.project), now = x.now || new Date(), t = +now;
  // 3.416.0: 👗💧 ITS LOOK RIGHT NOW (lib/characterLook.js) - what it has on from its wardrobe and how its hair is, moved on by the clock
  // and by what it said it did (its last turns) - told to its LLM, which keeps to it unless it says (NOW:) what changed
  const L = require("./characterLook"), wardrobe = wardrobeOf(p, dir);
  const said = (x.turns || []).slice(-6).filter((u) => u && u.role === "assistant").map((u) => String(u.content || "").slice(0, 1500));
  let st; try { st = L.update(dir, said, wardrobe, t); } catch (e) { st = L.apply(L.fresh(t), [], wardrobe, t, "", null); }
  // 3.450.1 (Tim: "i think the wardrobe may also have this issue"): YOU asked for it ("wear your red dress") - it has it on before its
  // LLM writes the shot, so its look line says the red dress and the red dress's picture goes with it
  const lastAsk = [...(x.turns || [])].reverse().find((u) => u && u.role === "user"), askT = lastAsk ? String(lastAsk.content || "").slice(0, 600) : "";
  if (askT && /\b(wear|wearing|put on|change into|changed into|dress up in|in your|in that|try on)\b/i.test(askT)) { try { st = L.wearAll(dir, askT, wardrobe, t) || st; } catch (e) { /* as it was */ } }   // 3.469.0: every piece he names
  const nowLook = L.describe(st, t).line;
  const look = [p.age && `AGE: ${p.age}`, p.height && `HEIGHT: ${p.height}`, p.notes && `HOW YOU LOOK: ${String(p.notes).slice(0, 600)}`, p.wardrobe && `WHAT YOU WEAR: ${String(p.wardrobe).slice(0, 300)}`,
    wardrobe.length && `YOUR WARDROBE: ${[...new Set(wardrobe.map(L.lab))].slice(0, 20).join("; ").slice(0, 700)}`,
    nowLook && `RIGHT NOW (from your day so far - keep to it; it only changes if you did something - say it on the NOW: line): ${nowLook}`,
    "NEVER CHANGES: your face, body, hair (its colour, length and style) and head are always the same - only your clothes and how wet or messy your hair is change. Wear only your wardrobe."].filter(Boolean).join("\n");
  // 3.449.0 🏷 (Tim: "each picture will be given an id, so the character can reference it themselves when that is in the scene"): its things'
  // pictures by tag - it names the ones in this shot on a PICS: line, and those pictures are the references (the model takes only a few)
  let allPics = []; try { allPics = require("./characterPictures").list(dir); } catch (e) { allPics = []; }
  const tagL = require("./characterPictures").tagLines(allPics).slice(0, 40);
  // 3.451.0 (Tim: "the reference docker images are being ignored"): TIM'S own reference pictures go with the shot (first) - its LLM is told
  // what they are, so its prompt puts them in the scene (where it is, what it wears or holds, who is with it) instead of leaving them out
  const yoursAsk = yoursLines(x.yours);
  const picsAsk0 = tagL.length ? "\nPICS: <the tags of the pictures of YOUR THINGS that are in this shot (only those you show) - the place, the things in view and what you are doing (an action's tag), e.g. " + tagL[0].split(" - ")[0] + " - or none>\n"
    + "YOUR THINGS' PICTURES (tag - what it shows):\n" + tagL.join("\n") : "";
  // 3.451.0 📓 its day - where it is, what it has on, what is around it: the shot keeps to it (lib/characterDay.js)
  let dayB = ""; try { dayB = require("./characterDay").block(dir, now); } catch (e) { dayB = ""; }
  const picsAsk = picsAsk0;
  // 3.461.0 📍 (Tim: "the environment/location is still random"): WHERE IT IS - today's place, else its home - is told, not left to its LLM
  // to make up; and its things in the shot are USED (Tim: "still not interacting with their assets") - lib/characterScene.js
  // 3.464.0 🧬 (Tim: "the character should deliberately write what fits + the keywords for the lora it is using"): its situations
  const CLR = require("./characterLoras"); let loraEntries = []; try { loraEntries = CLR.list(dir); } catch (e) { loraEntries = []; }
  const loraAsk = CLR.situationsAsk(loraEntries, kind === "video" ? "video" : "image");
  // 3.464.3: what it has on, word for word - its words were its own ("a short blue dress") and the picture said another dress
  const wornNow = wardrobe.length ? wornOf(dir, st) : "";
  // 3.469.0 (Tim: "if the character is wearing more than 1 item of clothing, dynamically add the rest … all images are referenced by the id the
  // llm describes"): its wardrobe by tag, and a WEARING: line - every piece it has on, by its tag; each piece's picture goes with the shot
  const WT = L.wardrobeTags(wardrobe), onTags = L.wornItems(st).map((x) => (WT.find((y) => L.same(y.item, x)) || {}).tag).filter(Boolean);
  const wornAsk = wornNow ? `\nYOUR WARDROBE (tag - thing): ${WT.slice(0, 24).map((x) => x.tag + " - " + L.lab(x.item)).join("; ")}`
    + `\nWEARING: <the tags of EVERY piece you have on in this shot, from your wardrobe - e.g. ${onTags.join(", ") || WT[0].tag}${WT.length > 1 && onTags.length < 2 ? ", " + WT.find((x) => !onTags.includes(x.tag)).tag : ""}>`
    + `\nYOU ARE WEARING (from your wardrobe): the ${wornNow}${onTags.length ? " (WEARING: " + onTags.join(", ") + ")" : ""}. Describe exactly that in your PROMPT, in those words - nothing else on, no other colour or cut (unless Tim asks you to change - then only into things from your wardrobe, and say their tags on the WEARING: line).` : "";
  const SC = require("./characterScene"), scene = SC.sceneOf(dir, now, p), sceneAsk = SC.whereAsk(scene) + "\n" + SC.USE_ASK + loraAsk + wornAsk;
  const messages = [{ role: "system", content: M.systemPrompt(p, { files: M.readFiles(dir) }, now) + (look ? "\n\nYOUR LOOK:\n" + look : "") + (dayB ? "\n\n" + dayB : "") }]
    .concat((x.turns || []).slice(-6).filter((u) => u && (u.role === "user" || u.role === "assistant")).map((u) => ({ role: u.role, content: String(u.content || "").slice(0, 1500) })))
    .concat([{ role: "user", content: ask + sceneAsk + picsAsk + yoursAsk }]);
  const complete = x.complete || ((y) => require("./llmChat").complete(core, y));
  let r; try { r = await complete({ messages, llm_file: llm, temperature: 0.8, max_tokens: 450, think: "low" }); } catch (e) { r = { ok: false, error: e.message }; }
  let w = r && r.ok && !r.fromReasoning ? parse(M.cleanReply(r.text, p)) : { now: "", say: "", prompt: "" };
  if (x.own) {   // 3.439.0: its own choice - SKIP (or no answer) = nothing; else the kind it chose, written down in its log
    if (w.skip || !(r && r.ok) || !w.prompt) return { ok: false, skip: true, name: p.name, why: w.skip ? "it chose not to" : "no answer from its LLM" };
    kind = w.kind === "video" ? "video" : "image"; what = kind === "video" ? "video selfie" : "selfie";
    try { require("./characterShots").record(p.name, { kind, asked: false, at: now }, x.project); } catch (e) { /* it still goes */ }
  }
  if (!w.prompt) w = { now: w.now, say: w.say, prompt: fallbackPrompt(p, kind, shot), frame: w.frame || "" };
  if (!w.say) w.say = shot === "photo" ? (kind === "video" ? "Okay, rolling!" : "Okay - say cheese!") : kind === "video" ? "Here you go!" : "Here's me right now.";
  // 3.417.0: 🎒 a thing of its own it named that it did not have -> into its assets / wardrobe (lib/characterOwn.js)
  let owned = []; try { const ow = require("./characterOwn").settle(dir, p, w.say, t); w.say = ow.text || w.say; owned = ow.added; } catch (e) { owned = []; }
  // what it said it did (NOW: + its line) moves the look on; the shot carries the look so the picture shows it
  try { st = L.update(dir, [w.now, w.say].filter(Boolean), wardrobe, t, [w.now, w.say].join(" ")); } catch (e) { /* the look as it was */ }
  // 3.450.1: what the SHOT shows it in - its prompt names a wardrobe item ("in a long red satin dress") or its words do ("putting on my red
  // dress" - "putting on" was not a change of clothes) -> that one is on, its picture the clothing reference
  // 3.469.0: what it put on BY TAG (WEARING:) - those pieces, all of them; no tags: the pieces its words name
  const byTag = wardrobe.length && (w.wearing || []).length ? L.byWearTags(w.wearing, wardrobe) : [];
  if (byTag.length) { try { st = L.wearSet(dir, byTag, t, "it said") || L.load(dir, t); } catch (e) { /* as it was */ } }
  else { try { st = L.wearAll(dir, w.prompt, wardrobe, t) || L.wearAll(dir, [w.now, w.say].join(" "), wardrobe, t) || st; } catch (e) { /* as it was */ } }
  const lookNow = L.describe(st && st.outfit && st.outfit.text && wornOf(dir, st) ? Object.assign({}, st, { outfit: Object.assign({}, st.outfit, { text: "the " + wornOf(dir, st) }) }) : st, t), P0 = require("./characterPortrait");
  // 3.461.0 👗 (Tim: "still not wearing whats in the wardrobe only"): clothes its words made up ("in a white t-shirt and jeans") are taken out and
  // what it has on - from its wardrobe - said instead; a photo and a video alike
  // 3.464.3 (Tim: "the prompt is still wrong, it is saying something different from the description in the picture in wardrobe"): the ONE
  // description of what it has on - the wardrobe line + its picture's description - in every clothes phrase and in the look line
  const worn = wornOf(dir, st);
  const wornOnly = (x) => (wardrobe.length && st && st.outfit && st.outfit.text ? L.onlyWardrobe(x, st.outfit, worn) : x);
  w.prompt = wornOnly(w.prompt);
  if (w.frame) w.frame = wornOnly(w.frame);
  // 3.447.0: a VIDEO starts from its photo (fl2va - the FRAME carries the look), so its prompt is the action and the line only - no look
  // lines for the model to read out; a photo keeps them
  if (kind !== "video") w.prompt = withLook(w.prompt, lookNow.line, sameLine(p));
  // 3.422.0: 📷 its pictured things the shot names (its ute, its kitchen …): how they look in the words, their pictures as a video's references
  // 3.449.0: the pictures it NAMED (PICS: fridge.open) first - in its order; then those its words name (one per thing, the state the words say)
  // 3.475.0: what YOU last said in the talk (the place you asked for, the thing you named)
  const asked0 = x.own ? null : [...(x.turns || [])].reverse().find((u) => u && u.role === "user"), askedText0 = asked0 ? String(asked0.content || "").slice(0, 600) : "";
  let things = [], tagged = new Set(); try { const CP = require("./characterPictures"), L0 = CP.list(dir), named = CP.byTags(w.pics || [], L0), got = new Set(named.map((t) => t.note + "|" + t.item));
    tagged = new Set(named.map((t) => t.id));   // 3.454.3: the pictures its LLM picked by tag (PICS:) - described by it
    // 3.450.0: + what YOU just asked ("open the fridge") - the thing you named is in the shot even when its prompt words say it otherwise
    const asked = [...(x.turns || [])].reverse().find((u) => u && u.role === "user"), askedText = asked ? String(asked.content || "").slice(0, 600) : "";
    things = named.concat(CP.about([w.prompt, w.say, w.now, askedText].join(" "), L0).filter((t) => !got.has(t.note + "|" + t.item))).slice(0, 6); } catch (e) { things = []; }   // 3.469.0: 6 - byRole keeps 1 place, 2 things, 1 action
  // 3.461.0 📍 the place: where it said it went (its NOW: line), else where it is - said in the words, its picture an environment reference;
  // its objects in use in the words ("She holds her fridge open.")
  // 3.475.0 (Tim, 20 Dec: "the location should come from environment, but location is not working to generate"): the place YOU asked for
  // ("send me a selfie at the Ocean Grill") first, then where its NOW: line says it went, then a 🌍 library location its words name - only
  // its day before (a selfie asked for at the Ocean Grill went out "At home." with no picture of the place); a part of the 🌍 location it is
  // at ("at the bar" in the Ocean Grill) keeps it there - that part's picture
  let placeNow = scene;
  try {
    const D = require("./characterDay"), E = require("./envLibrary"), known = D.knownOf(dir), libN = E.locations().map((l) => l.name);
    const inPart = (t) => !!(scene.env && (scene.env.subs || []).some((sb) => E.names(t, sb.name)));
    const pick = (askedText0 && !inPart(askedText0) ? SC.placeNamed(askedText0, libN, known.concat(D.GENERIC)) : "")
      || SC.movedTo(w, known) || SC.placeNamed([w.now, w.prompt, w.say].join(" "), libN, known.filter((k) => k !== "home"));
    if (pick && pick.toLowerCase() !== String(scene.place || "").toLowerCase()) placeNow = SC.sceneFor(pick, dir, { p });
  } catch (e) { /* where it was */ }
  let placeP = []; try { placeP = SC.placePics(placeNow.place, require("./characterPictures").list(dir)).filter((x) => !things.some((t) => t.id === x.id)); } catch (e) { placeP = []; }
  // 3.462.0 🌍 at a library location: its picture always; a thing there only when it is IN VIEW - the shot's words or its line name it
  // (Tim: "the picture will take the reference when the character says look at the octopuss, or i see an octopuss, not each time, assets
  // only have to be added as refs when they are in the fov of the character")
  const envP = SC.envPics(placeNow, [w.prompt, w.frame, w.say, askedText0].join(" "), 3);
  if (envP.length) { placeP = envP; things = things.filter((t) => t.role !== "environment"); }
  if (placeP.length && !things.some((t) => t.role === "environment")) { things = placeP.concat(things); for (const x of placeP) tagged.add(x.id); }
  const thingsAll = things.slice();   // 3.472.0: every place / thing picture before byRole (the steps take up to 8 of each)
  things = byRole(things);   // 3.469.0: the place (1), its things (2), the action (1) - in that order
  w.prompt = SC.useLines(SC.inPlace(w.prompt, placeNow), things, p);
  // 3.464.0 🧬 the situations it named (LORAS:) - their keywords into the words when it left them out, so the render loads them
  if (w.loras && w.loras.length) w.prompt = CLR.withNamed(w.prompt, loraEntries, w.loras);
  if (w.frame) w.frame = SC.useLines(SC.inPlace(w.frame, placeNow), things, p);
  const seenLooks = things.filter((t) => t.looks && t.role !== "environment").map((t) => `${t.item} (${t.looks})`);   // 3.475.0: the place has its own sentence (lib/picNumbers.js)
  // 3.451.0 📓 the shot into its day: where (its NOW / prompt), the things in it (their state), what it has on - the next one keeps to it
  try { const tg = require("./characterPictures").tagsOf(require("./characterPictures").list(dir));
    require("./characterDay").fromShot(dir, p, { now: w.now, prompt: w.prompt, kind, shot, place: placeNow !== scene ? placeNow.place : "" }, things.map((y) => ({ item: y.item, state: y.state || "", tag: tg.get(y.id) || "" })), (st && st.outfit && st.outfit.text) || "", t); } catch (e) { /* the shot still goes */ }
  if (seenLooks.length && kind !== "video") w.prompt = (w.prompt.replace(/[.\s]+$/, "") + ". " + (seenLooks.length > 1 ? "With: " : "With ") + seenLooks.join("; ") + ".").slice(0, 2200);
  // 3.446.0 (Tim: "this is kevin, he continues to speak the instructions to minimax after his brief"): the spoken line goes LAST (nothing
  // after it to read out), one line only, then a silent beat; the clip only as long as the line needs (seconds)
  let speech = null;
  if (kind === "video") { const sp = speechLast(w.prompt, w.say, P0.genderWord(p)); w.prompt = sp.prompt; speech = { line: sp.line, seconds: sp.seconds };
    // 3.454.4 (Tim: "always 8 seconds when i ask for 15"): a length YOU ask for in words ("a 15 second video", "make it 20s") beats its line's
    const lastAsk = [...(x.turns || [])].reverse().find((u) => u && u.role === "user"), asked = askedSeconds(lastAsk && lastAsk.content);
    if (asked) speech = { line: sp.line, seconds: asked, asked: true }; }
  // 3.437.0 (Tim: "when doing a selfie video for the character, do a selfie photo first then do fl2va video using the selfie photo, same with
  // taking a video"): a video starts from a PHOTO - its FRAME (the LLM's, else a still of the same shot) is made first with the picture
  // references, then the video is fl2va from that photo (static/charselfie.js)
  // 3.450.0 (Tim: "i set the character video model to fast omni … i think it is just making another picture"): only a style that STARTS
  // from a picture gets the photo first - a reference model (FastH3 Omni, H3_Video_Ref) takes its pictures as references, no photo first
  // (lib/videoStyleKind.js). The style: theirs (🎨 Their model), else the prompt docker's (x.video_style), unless Basic Settings override.
  let vStyle = "", chain = kind === "video";
  if (kind === "video") {
    try { const cm = require("./characterModel").forRequest(p.name, "video", x.project); if (cm.style_id && require("./characterOverride").now(!!x.override, "video").theirModel) vStyle = cm.style_id; } catch (e) { /* none */ }   // 3.455.1: Override + ☐ Use model = theirs (lib/characterOverride.js)
    if (!vStyle) vStyle = String(x.video_style || "");
    chain = require("./videoStyleKind").firstFrame(vStyle, { core });
  }
  // 3.543.0: SenseNova-Realita - the photo just taken is its ONE picture (its framing is the clip's), then it talks
  let onePicture = false;
  if (kind === "video" && vStyle) { try { onePicture = !!require("./realita").kindOf(require("./styles").byId((core || require("./core")).STYLES_DIR, vStyle)); } catch (e) { onePicture = false; } }
  // 3.482.0 (Tim, 21 Dec: "wouldn't it be better if we create a picture of her with her clothes, then add that picture and the location picture
  // and the assets picture?"): on a MiniMax H3 reference model (H3_Video_Ref, FastH3 Omni … - no photo first until now) a video first makes ONE
  // picture of her dressed - her face, her body, every piece she has on, a plain background - and the video is ref2va from THAT picture
  // (the person, dressed), the place, her things and the pose (+ her RefMod and voice - 3.471.0's path). The picture models dress her from
  // a clothing picture far better than the video model combines a face with separate clothes, and the video gets one clear person.
  const dressFirst = kind === "video" && !chain && !x.noDress && require("./videoStyleKind").h3Ref(vStyle, { core });
  if (dressFirst) chain = true;
  // 3.471.0 (Tim: "when generating a video, remove the character and clothes from the reference docker after generating the image to use as
  // reference put the new image into the reference docker, use <subject1> is the person <picture1>, the location is in <picture(2)> the pose
  // is in <picture3>, <picture4> will be the users picture + refmod + voice .. for minimax h3 video"): on MiniMax H3 the video after the photo
  // is ref2va - the photo (the person, its clothes and things already in it), the place, the action's pose; yours after them; its RefMod and
  // voice clip (routes/index.js char_voice)
  const refAfter = kind === "video" && chain && require("./videoStyleKind").h3Ref(vStyle, { core });
  let videoRefs;
  if (refAfter) {
    const enc0 = encodeURIComponent(p.name), env = things.find((t) => t.role === "environment"), pose = things.find((t) => t.role === "pose");
    const one = (t, role, subject, desc) => ({ url: t.url || `/api/characters/pictures/file?name=${enc0}&id=${encodeURIComponent(t.id)}`, name: t.file, role, why: t.item, subject, desc, looks: t.looks || "" });
    // 3.482.0: + her things in the shot (the assets - Tim: "and the assets picture")
    const objs = things.filter((t) => t.role !== "environment" && t.role !== "pose").slice(0, 3);
    videoRefs = [{ role: "person", why: dressFirst ? "her picture, dressed - just made" : "the photo just taken", subject: 1, desc: dressFirst ? "the person - her picture just made, in her clothes" : "the person - the photo just taken" }]
      .concat(onePicture ? [] : env ? [one(env, "environment", 2, "the location - " + env.item)] : [], onePicture ? [] : objs.map((t, i) => one(t, t.role || "object", 3 + i, "her " + String(t.item).toLowerCase())), pose && !onePicture ? [one(pose, "pose", 1, "the pose - " + pose.item)] : []);
  }
  let frame = "";
  if (dressFirst) {
    // 3.482.0: the picture of her dressed - only her and her clothes (the place and her things go to the video as their own pictures)
    const g0 = require("./characterPortrait").genderWord(p) || "person";
    const pieces = require("./characterLook").wornItems(st).map((o) => "the " + String(o.text || "").split(" - ")[0].trim().toLowerCase()).filter((q) => q.length > 4);
    const worn = pieces.length > 1 ? pieces.slice(0, -1).join(", ") + " and " + pieces[pieces.length - 1] : pieces[0] || "";
    frame = `A full-length photo of the ${g0}${worn ? " wearing " + worn : " in the clothes " + (g0 === "man" ? "he has" : g0 === "woman" ? "she has" : "they have") + " on now"}, standing and facing the camera, against a plain light grey studio background, soft even light, sharp focus - the same person, every piece of clothing exactly as in its picture.`;
    frame = withLook(frame, lookNow.line, sameLine(p));
  } else if (kind === "video" && chain) {
    frame = w.frame || fallbackPrompt(p, "image", shot);
    frame = withLook(frame, lookNow.line, sameLine(p));
    if (seenLooks.length) frame = (frame.replace(/[.\s]+$/, "") + ". " + (seenLooks.length > 1 ? "With: " : "With ") + seenLooks.join("; ") + ".").slice(0, 2200);
  }
  try { if (x.own) M.rememberTurns(dir, M.speaker(p), [{ who: M.speaker(p), text: `${w.say}\n(sent a ${what} of my own: ${w.prompt.slice(0, 300)})` }], now); else M.remember(dir, M.speaker(p), shot === "photo" ? `(Tim took ${what})` : kind === "video" ? "(a video selfie, please)" : "(a selfie, please)", `${w.say}\n(${shot === "photo" ? "Tim took " + what : "sent a " + what}: ${w.prompt.slice(0, 300)})`, now); } catch (e) { /* the selfie still goes */ }
  // 3.408.3: its likeness - its first picture, else its dataset's (lib/characterPortrait.js); none = the page makes a portrait from its
  // description first (static/charselfie.js) and it becomes the character's picture
  const P = require("./characterPortrait"), lk = P.likeness(p, x.project);
  // 3.464.3 (Tim: "it should match the picture id ... the girl from picture 1 wearing dress in image(n) sitting on lounge in image(x) in the
  // lounge room in image(x)"): each reference named by its number in the words - ⟦k⟧ = the k-th here; the page makes it the real number
  // (your own reference pictures go first - static/charselfie.js). A video made from its photo has no pictures: no numbers.
  // 3.498.0 (Tim: "if a lora is chosen then there will be no need to use reference pictures for the character face or body"): their 👤
  // character LoRA - does it ride this shot's picture / video model? Then no face / body pictures (lib/characterLoraFace.js)
  const LF = require("./characterLoraFace");
  let imgStyleId = ""; try { imgStyleId = require("./characterModel").effective(p.name, "image", String(x.image_style || ""), !!x.override, x.project).style_id; } catch (e) { imgStyleId = String(x.image_style || ""); }
  const loraImg = LF.forShot(p.name, "image", imgStyleId, x.override, x.project), loraVid = kind === "video" ? LF.forShot(p.name, "video", vStyle, x.override, x.project) : { on: false };
  const refs = refsFor(p, st, lk, x.project, t, { kind, shot, things, mod: kind === "video" && !chain && !!p.refmod, prompt: w.prompt, tagged, lora: kind === "video" ? loraVid.on : loraImg.on });
  const frameRefs = kind === "video" && chain ? refsFor(p, st, lk, x.project, t, { kind: "image", shot, things: dressFirst ? [] : things, lora: loraImg.on }) : undefined;   // 3.482.0: dressed = her + her clothes only
  if (loraImg.on || loraVid.on) { w.prompt = LF.strip(w.prompt); if (frame) frame = LF.strip(frame); }
  // 3.517.0 (Tim: "the character wasn't dressed for the selfie shot"): with their LoRA no body picture goes, and it was what dressed them when the
  // wardrobe is empty - words that say nothing of clothes get everyday ones
  let dressNote; const bare = !(st && st.outfit && st.outfit.text) && (!p.type || p.type === "person")
    && !(Array.isArray(x.yours) && x.yours.some((y) => require("./picNumbers").isClothes(y)));   // clothes of yours in the reference images: those
  if (bare) {
    const was = w.prompt + "|" + (frame || "");
    if (loraImg.on && kind === "image") w.prompt = L.everyday(w.prompt);
    if (loraImg.on && frame) frame = L.everyday(frame.replace(/ in the clothes (?:he|she|they) ha(?:s|ve) on now/, ""));
    if (loraVid.on && kind === "video" && !chain) w.prompt = L.everyday(w.prompt);
    if (was !== w.prompt + "|" + (frame || "")) dressNote = `👗 ${M.speaker(p)} has nothing in the wardrobe - everyday clothes this time. Add clothes (with a 📷) in ✏ ▸ 👗 Wardrobe and they are worn`;
  }
  const PN = require("./picNumbers"), outfitName = (st && st.outfit && st.outfit.text) || "";
  // 3.468.0: YOUR pictures go after the character's now - what its LLM called <Picture 1> … becomes ⟦y1⟧ … (the page gives the number)
  const nYours = Array.isArray(x.yours) ? x.yours.filter((y) => y && (y.name || y.desc)).slice(0, 6).length : 0;
  if (nYours) { w.prompt = PN.yours(w.prompt, nYours); if (frame) frame = PN.yours(frame, nYours); }
  // 3.475.0 (Tim: "also the user added pics are not being used"): one of yours its words never named was sent with nothing said about it -
  // the model left it out; now each gets its line ("The blue mug is the one in image ⟦y1⟧.") - out again when it was not sent
  if (nYours) { const add = (t0) => PN.yoursSaid(t0, x.yours.filter((y) => y && (y.name || y.desc)).slice(0, 6)); w.prompt = add(w.prompt); if (frame) frame = add(frame); }
  // 3.472.0 (Tim: "we could do loops to make more refinements …" - "build it your way"): the picture made in steps - clothes, then the place,
  // then her things, then your pictures - each an edit of the one before (lib/shotSteps.js); x.steps = the page's 🪜 Refine in steps
  let steps;
  if (x.steps && (kind === "image" || (kind === "video" && chain && !dressFirst))) {   // 3.482.0: the dressed picture is one step already
    try {
      const P0 = require("./characterPortrait"), g = P0.genderWord(p), enc1 = encodeURIComponent(p.name);
      const R0 = refsFor(p, st, lk, x.project, t, { kind: "image", shot, things: [], lora: loraImg.on }), two = R0.filter((r) => r.role === "person").slice(0, 2);
      const asRef = (t0) => ({ url: t0.url || `/api/characters/pictures/file?name=${enc1}&id=${encodeURIComponent(t0.id)}`, name: t0.file, role: t0.role, why: t0.item + (t0.state ? ", " + t0.state : ""), subject: t0.subject || 2 });
      const poseT = thingsAll.find((q) => q.role === "pose");
      steps = require("./shotSteps").plan({ prompt: kind === "video" ? (frame || w.prompt) : w.prompt, two, clothes: outfitPics(p, st, x.project, enc1), pose: poseT ? Object.assign(asRef(poseT), { subject: 1 }) : null,
        locs: thingsAll.filter((q) => q.role === "environment").map(asRef), objs: thingsAll.filter((q) => q.role !== "environment" && q.role !== "pose").map(asRef),
        yours: nYours, yoursWorn: nYours ? x.yours.some((y) => PN.isClothes(y)) : false, noun: (/\b(?:woman|man|girl|boy|lady|guy|person)\b/i.exec(w.prompt) || [g || "person"])[0].toLowerCase(), her: g === "woman" ? "her" : g === "man" ? "his" : "their",
        outfit: outfitName, use: (SC.useLines("·", things.filter((q) => q.role !== "environment"), p) || "").replace(/^·[.\s]*/, "").trim() });
    } catch (e) { steps = undefined; }
  }
  const numbered = kind === "image" || (kind === "video" && !chain) ? PN.number(w.prompt, refs, { outfit: outfitName }) : refAfter ? PN.number(w.prompt, videoRefs, {}) : w.prompt;
  if (frame && frameRefs) frame = PN.number(frame, frameRefs, { outfit: outfitName });
  return { ok: true, name: p.name, kind, shot, owned, say: w.say, now: w.now, prompt: numbered, place: placeNow.place, loras: (w.loras || []).length ? w.loras : undefined, speech: speech || undefined, llm, byLlm: !!(r && r.ok), photo: lk.photo, photoName: lk.photoName, likeness: lk.from, refmod: String(p.refmod || ""),
    refs,
    loraFace: loraImg.on || loraVid.on ? { image: !!loraImg.on, video: !!loraVid.on, path: loraImg.path || loraVid.path || "" } : undefined,   // 3.498.0: the page adds no photo of them
    dressNote,
    loraNote: (kind === "video" ? loraVid.why : loraImg.why) || undefined,
    refmodOnly: kind === "video" && !chain && !!p.refmod ? true : undefined,
    refAfter: refAfter || undefined, videoRefs,
    steps,   // 3.472.0: 🪜 the picture in steps (lib/shotSteps.js)   // 3.471.0: the video after the photo - ref2va (the photo, the place, the pose)   // 3.454.3: the page adds no photo of it (the RefMod is who it is)
    things: things.map((x) => ({ id: x.id, item: x.item, role: x.role })),
    // 3.437.0: a video = its first frame (a photo, with the picture references) then fl2va from that photo
    frame: frame || undefined, frameRefs,
    // 3.450.0: chain false = a reference model - its pictures as the references, no photo first
    dressFirst: dressFirst || undefined,   // 3.482.0
    onePicture: onePicture || undefined,   // 3.543.0
    chain: kind === "video" ? chain : undefined, videoStyle: vStyle || undefined, look: { line: lookNow.line, outfit: (st.outfit && st.outfit.text) || "", hair: lookNow.hair, events: st.events || [] } };
}
/** 3.451.0: Tim's reference pictures -> the lines for its ask (pure) - [{n, name, desc, role}] */
function yoursLines(list) {
  const L = (Array.isArray(list) ? list : []).filter((y) => y && (y.name || y.desc)).slice(0, 6);
  if (!L.length) return "";
  const nice = (f) => String(f || "").replace(/\.[a-z0-9]+$/i, "").replace(/[_\-]+/g, " ").replace(/\b\d{3,}\b/g, "").replace(/\s+/g, " ").trim();
  return "\n\nTIM'S OWN PICTURES - he put them in for this shot, they go with it as <Picture 1>" + (L.length > 1 ? ` to <Picture ${L.length}>` : "") + ". Put each in the shot as he means it (where you are, what you wear or hold, who or what is with you) and name it in PROMPT by its picture number:\n"
    + L.map((y, i) => `<Picture ${i + 1}>: ${[y.desc, nice(y.name)].filter(Boolean)[0]}${y.role && !/^(person|subject)$/.test(y.role) ? " (" + y.role + ")" : ""}`).join("\n");
}
/** its wardrobe: 👗 wardrobe.info + the profile's wardrobe words + its clothing pictures */
/** 3.464.3: what it has on, in the words of its wardrobe line + the description under that line's picture (lib/characterLook.js wornText) */
function wornOf(dir, st) {
  const L = require("./characterLook"), items = L.wornItems(st); if (!items.length) return "";
  let all = []; try { all = require("./characterPictures").list(dir); } catch (e) { all = []; }
  const CP = require("./characterPictures");
  // 3.469.0: every piece - "blue jeans (faded) and the red shirt (cotton)"
  // several pieces: each one's detail in brackets - "blue jeans (faded) and the red shirt (cotton)", not "blue jeans, faded and the red shirt, cotton"
  const one = (o) => { const t = L.wornText(o, CP.ofItem(all, o.id, String(o.text).split(" - ")[0], "wardrobe.info")); return items.length > 1 && !/\(/.test(t) ? t.replace(/^([^,]+), (.+)$/, "$1 ($2)") : t; };
  return items.map((o, i) => (i ? "the " : "") + one(o)).join(" and ");
}
/** 3.469.0 (Tim: "… location, image5 and asset, image6 and image7 and action image8"): the things in a shot by kind, in that order - the place
 *  (1), its things / extras (2), the action's pose picture (1) (pure) */
function byRole(things) {
  const T = Array.isArray(things) ? things : [], env = T.filter((t) => t && t.role === "environment").slice(0, 1), act = T.filter((t) => t && t.role === "pose").slice(0, 1);
  const obj = T.filter((t) => t && t.role !== "environment" && t.role !== "pose").slice(0, 2);
  return env.concat(obj, act);
}
function wardrobeOf(p, dir) {
  // 3.430.0: 🏷 each line a thing with its id (lib/characterItems.js) - ten black dresses are ten, the one put on is the one pictured
  let info = []; try { info = require("./characterItems").sync(dir, "wardrobe.info"); } catch (e) { info = []; }
  return require("./characterLook").wardrobeList(info, p.wardrobe, p.clothing);
}
/** 3.446.0: a video's speech moved to the END of its prompt (pure). The LLM writes what is said in quotes anywhere in the prompt; MiniMax H3
 *  (and other models that speak) read on after the line - "Always the same man… Right now…" came out of Kevin's mouth. So: every quoted bit
 *  and its "says" taken out of the action, ONE line spoken (the first real quote, else the SAY line - at most MAX_WORDS words), at the very
 *  end, then he stops and the clip ends in silence; seconds = what the line needs (about 2.6 words a second + the moves around it). */
const MAX_WORDS = 24;
/** 3.447.0: words that DESCRIBE the person (not something said to Tim): the look, "year-old", "exactly as in the reference pictures" (pure) */
function describes(q) {
  const t = String(q || "");
  if (/reference (?:picture|photo|image)|year[- ]old|exactly as|(?:his|her|their) (?:face|hair|body|head|skin)|\bwearing\b|\b(?:mid|late|early)[- ](?:twenties|thirties|forties|fifties|sixties|seventies)\b|selfie (?:video|photo)|arm's length|\bphone\b.*\bheld\b/i.test(t)) return true;
  return /^(?:a|an|the)\s/i.test(t) && !/\b(?:i|i'm|i've|me|my|you|your|we|us|our|tim)\b/i.test(t);
}
function speechLast(prompt, say, gender) {
  const pr = String(prompt || "");
  // 3.447.0 (Tim: "it just said a man in his mid to late fifties exactly as in the reference pictures"): a quote is SPEECH only right after
  // says / asks / tells / ':' and only when it is not a description - else the SAY line (his own words to Tim) is what he says
  const SPOKEN = /(?:says|said|saying|tells(?: him| Tim)?|asks|calls out|shouts|whispers|adds|replies|laughs)(?:\s+(?:to the (?:camera|phone|lens)|to Tim|warmly|cheerfully|quietly|with a (?:grin|smile)))*\s*[:,]?\s*[“"]([^”"]{2,400})[”"]|:\s*[“"]([^”"]{2,400})[”"]/gi;
  const quotes = [...pr.matchAll(SPOKEN)].map((m) => (m[1] || m[2] || "").trim()).filter((q) => q.split(/\s+/).length >= 2 && !describes(q));
  const sayLine = String(say || "").replace(/[“”"]/g, "").trim();
  let line = (quotes[0] || (describes(sayLine) ? "" : sayLine)).replace(/\s+/g, " ");
  const words = line.split(" "); if (words.length > MAX_WORDS) { const cut = words.slice(0, MAX_WORDS).join(" "); const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? ")); line = end > 20 ? cut.slice(0, end + 1) : cut.replace(/[,;:]?$/, "…"); }
  // the action without any speech: '…, and says "…"' / 'saying "…"' / ': "…"' / a bare quote
  let action = pr.replace(/,?\s*(?:and\s+|then\s+)?(?:says|said|saying|tells(?: him| Tim)?|asks|calls out|shouts|whispers|adds)(?:\s+(?:to the (?:camera|phone|lens)|to Tim|warmly|cheerfully|quietly|with a (?:grin|smile)))*\s*[:,]?\s*[“"][^”"]*[”"]/gi, "")
    .replace(/\s*:\s*[“"][^”"]*[”"]\s*/g, ". ").replace(/[“"][^”"]*[”"]/g, "").replace(/\s{2,}/g, " ").replace(/\s+([.,;!?])/g, "$1").replace(/[,;]\s*\./g, ".").replace(/\.\s*\./g, ".").trim();
  const he = gender === "woman" ? "She" : gender === "man" ? "He" : "They", his = he === "She" ? "her" : he === "He" ? "his" : "their";
  if (!line) return { prompt: (action.replace(/[.\s]+$/, "") + ".\n" + `${he} smile${he !== "They" ? "s" : ""} into the lens without a word - silence to the end.`).slice(0, 2400), line: "", seconds: 8 };
  // 3.447.0 (Tim: "video was only 5 seconds"): the line + room to move - 8 to 15 s
  const n = line.split(/\s+/).length, seconds = Math.min(15, Math.max(8, Math.round((n / 2.6 + 4) * 2) / 2));
  const sg = he !== "They", tail = `${he} look${sg ? "s" : ""} into the lens and say${sg ? "s" : ""}, warmly:\n"${line}"\nThen ${he.toLowerCase()} stop${sg ? "s" : ""} talking and smile${sg ? "s" : ""}, ${his} lips closed - silence to the end.`;
  return { prompt: (action.replace(/[.\s]+$/, "") + ".\n" + tail).slice(0, 2400), line, seconds };
}
/** 3.454.4: a video length Tim asked for in words - "a 15 second video", "15s", "15 sec", "make it 20 seconds long", "half a minute" -> s | 0 (pure) */
function askedSeconds(text) {
  const t = String(text || "").toLowerCase();
  if (/\bhalf a minute\b/.test(t)) return 30;
  if (/\b(?:a|one) minute\b/.test(t)) return 60;
  const m = /\b(\d{1,3}(?:\.\d)?)\s*-?\s*(?:s|secs?|seconds?)\b/.exec(t);
  const v = m ? parseFloat(m[1]) : 0;
  return v >= 1 && v <= 240 ? v : 0;
}
/** the shot + "Always <the same person>." + "Right now: <the look>" (each once - not when the LLM already wrote it that way) */
function withLook(prompt, line, same) {
  let pr = String(prompt || "").trim();
  if (same && !pr.toLowerCase().includes(String(same).toLowerCase().slice(0, 40))) pr = pr.replace(/[.\s]+$/, "") + ". Always " + same + ".";
  if (line && !pr.toLowerCase().includes(line.toLowerCase().slice(0, 40))) pr = pr.replace(/[.\s]+$/, "") + ". Right now: " + line + ".";
  return pr.slice(0, 2000);
}
/** the pictures that make the selfie look like it, as the reference dock's pictures - a VIDEO: at most 4, all subject 1 (a picture: one - above):
 *  the last selfie (lastSelfieRole: the same look = person; the same clothes, the hair changed = clothing), its photo (face when the last
 *  selfie leads), one more of its dataset (another angle), the clothing picture of what it has on */
function refsFor(p, st, lk, project, now, o) {
  const L = require("./characterLook"), P = require("./characterPortrait"), C = require("./characters"), out = [], enc = encodeURIComponent(p.name);
  const x = o || {}, role0 = L.lastSelfieRole(st, now);
  // 3.420.1: a PICTURE gets ONE reference - a picture style that edits takes every reference it is given and blends them (Tim: "take photo
  // … mixes 2 photos"): the last selfie for a selfie that carries on the same look, else its own picture (Tim's 📷: never a selfie's framing)
  if (x.kind === "image") {
    // 3.430.0: + the picture of the very outfit it has on (Tim: "use the black dress the character chose to wear as the reference image") -
    // a person picture and a clothing picture are two different things, not two photos of them to blend; the last selfie that carries on
    // the same look already wears it
    // 3.450.0 (Tim: "it is also not using the assets i add, i say open the fridge and it shows a random fridge, not the ones in the assets"):
    // + the pictures of ITS THINGS in the shot (its fridge open, its kitchen - lib/characterPictures.js) - other things, not more photos of
    // the person, so nothing is blended; a photo had only the person and the model made up a fridge
    // 3.468.0 (Tim, 20 Dec: "the wardrobe is still not working, so maybe we do this, put the first 2 pics of the character in the reference
    // docker. Then find her clothes in the wardrobe by id and put that in the reference docker. then the prommpt should read girl in image1
    // wearing clothes in image3"): ALWAYS its first two pictures (image 1, 2), then the picture of the wardrobe line it has on - by its 🏷 id
    // (image 3), then its things in the shot. No more "the last selfie" as the person: a selfie that came out in the wrong clothes was the
    // next one's reference, and the outfit picture was never sent with it.
    // 3.469.0 (Tim: "blue jeans and red shirt, will be image3 and image4 … location, image5 and asset, image6 and image7 and action image8,
    // image9 and image10 will be reserved for user additions"): every piece it has on (by id), then the place, two things and the action -
    // 8 at most, so your own pictures (after these) are 9 and 10
    const th = byRole(x.things || []).map((t) => ({ url: t.url || `/api/characters/pictures/file?name=${enc}&id=${encodeURIComponent(t.id)}`, name: t.file, role: t.role, why: t.item + (t.state ? ", " + t.state : ""), subject: t.subject || 2, looks: t.looks || "" }));
    // 3.473.0 (Tim: "image1 will be the face, image2 will be the body, try to keep both the same"): the first picture is its face, the second its body
    // 3.498.0: their 👤 character LoRA rides = no face / body pictures (lib/characterLoraFace.js)
    const two = x.lora ? [] : P.likenesses(p, project, 2).map((l, i) => ({ url: l.photo, name: l.photoName, role: "person", part: i ? "body" : "face", why: (i ? "its body - its second picture" : "its face - its first picture") + (l.from === "dataset" ? " (dataset)" : "") }));
    if (!x.lora && !two.length && lk && lk.photo) two.push({ url: lk.photo, name: lk.photoName, role: "person", why: "its picture" });
    const cl = outfitPics(p, st, project, enc).slice(0, 3);
    return two.concat(cl).concat(th).slice(0, 8);
  }
  // 3.454.3 (Tim: "it should only use the images the llm describes in the prompt + refmod"): a RefMod video sends only one picture of the
  // person (3.480.0: her face - ref2va refuses none)…
  // 3.481.0 (Tim, 21 Dec: "the video selfie is only showing the face, not the clothes or location"): …but what she HAS ON and WHERE SHE IS
  // always go, described or not - the LLM rarely names its clothes or the room in a video prompt, and "only what it describes" left them out.
  // A reference-model video (MiniMax H3 / FastH3 Omni - no photo first), RefMod or not: her face (+ her body without a RefMod), every piece
  // she has on (by its 🏷 id), the place, then the things it describes or picked by tag (PICS:), then the action's pose - 9 at most (H3's).
  if (x.kind === "video") {
    const L2 = require("./characterLook"), words = String(x.prompt || "").toLowerCase();
    const said = (label) => { const ks = L2.keysOf(label); return ks.length > 0 && ks.some((k) => new RegExp("\\b" + k + "s?\\b").test(words)); };
    const pic = (t) => ({ url: t.url || `/api/characters/pictures/file?name=${enc}&id=${encodeURIComponent(t.id)}`, name: t.file, role: t.role, why: t.item + (t.state ? ", " + t.state : ""), subject: t.subject || 2, looks: t.looks || "" });
    let who = P.likenesses(p, project, x.mod ? 1 : 2).map((l, i) => ({ url: l.photo, name: l.photoName, role: "person", part: i ? "body" : "face", why: (i ? "its body - its second picture" : "its face - its first picture") + (l.from === "dataset" ? " (dataset)" : "") }));
    if (!who.length && lk && lk.photo) who.push({ url: lk.photo, name: lk.photoName, role: "person", part: "face", why: "its picture" });
    const whoAll = who;
    if (x.lora) who = [];   // 3.498.0: their 👤 character LoRA is who they are
    const worn = outfitPics(p, st, project, enc).slice(0, 3);
    const all = x.things || [], env = all.filter((t) => t.role === "environment").slice(0, 1);
    const picked = (t) => (x.tagged && x.tagged.has(t.id)) || said(t.item);
    const objs = all.filter((t) => t.role !== "environment" && t.role !== "pose").filter((t) => (x.mod ? picked(t) : true)).slice(0, 3);
    const pose = all.filter((t) => t.role === "pose" && picked(t)).slice(0, 1);
    const rest = worn.concat(env.map(pic)).concat(objs.map(pic)).concat(pose.map(pic));
    if (x.lora && !rest.length) who = whoAll.slice(0, 1);   // ref2va takes at least one picture: their face then
    return who.concat(rest).slice(0, 9);
  }
  const role = x.shot === "photo" && role0 === "person" ? "clothing" : role0;   // Tim's 📹: the last selfie's clothes, not its framing
  if (role) out.push({ url: `/api/characters/look/${enc}/selfie?at=${st.selfie.at}`, name: st.selfie.file, role, why: role === "person" ? "the last selfie - the same look" : "the last selfie - the same clothes" });
  if (lk.photo) out.push({ url: lk.photo, name: lk.photoName, role: role === "person" ? "face" : "person", why: lk.from === "dataset" ? "its dataset" : "its picture" });
  // 3.422.0: 📷 the pictured things the shot names - where it is (environment) and what it has (object), after the person
  for (const th of (x.things || []).slice(0, 2)) out.push({ url: th.url || `/api/characters/pictures/file?name=${enc}&id=${encodeURIComponent(th.id)}`, name: th.file, role: th.role, why: th.item, subject: th.subject || 2, looks: th.looks || "" });
  try {
    const d = C.datasetDir(p.name, project);
    // 3.462.0 (Tim: "the minimax skin is looking very shiny and plasticy now"): another angle from YOUR pictures only - never its own AI shots
    // (made_*): each picture made from the last AI ones drifted to plastic skin
    const pics = fs.readdirSync(d).filter((n) => P.IMG.test(n) && !/^made_/i.test(n) && n !== lk.photoName && fs.statSync(path.join(d, n)).isFile()).sort();
    if (pics.length) { const f = pics[Math.floor(now / 3600000) % pics.length]; out.push({ url: P.fileUrl(p.name, f, true), name: f, role: "person", why: "its dataset" }); }
  } catch (e) { /* no dataset */ }
  const cl = outfitPic(p, st, project, enc);   // 3.430.0: the very thing it has on (its 🏷 id), else the clothing picture by its words
  if (cl) out.splice(Math.min(out.length, 3), 0, cl);
  return out.slice(0, 4);
}
/** 3.469.0: a picture of EVERY piece it has on (each by its 🏷 id) -> [{url, name, role: "clothing", why: "what it has on - <piece>", own}] */
function outfitPics(p, st, project, enc) {
  const L = require("./characterLook"), out = [];
  for (const o of L.wornItems(st)) { const one = outfitPic(p, { outfit: o }, project, enc); if (one && one.own && !out.some((y) => y.url === one.url)) out.push(Object.assign(one, { why: "what it has on - " + o.text })); }
  return out;
}
/** 3.430.0: the picture of the outfit it has on -> {url, name, role: "clothing", why, own} | null. own = a picture of THAT wardrobe line
 *  (by its 🏷 id - lib/characterItems.js / characterPictures.js) or of that clothing picture; else the clothing picture its words match */
function outfitPic(p, st, project, enc) {
  const o = st && st.outfit; if (!o || !o.text) return null;
  const C = require("./characters"), M = require("./characterMind"), CP = require("./characterPictures"), L = require("./characterLook");
  const id = String(o.id || "");
  if (id.startsWith("c:")) { const f = id.slice(2); if ((p.clothing || []).some((c) => c && c.file === f)) return { url: `/api/characters/${enc}/clothing/${encodeURIComponent(f)}`, name: f, role: "clothing", why: "what it has on - " + o.text, own: true }; }
  try {
    const dir = M.mindDir(p.name, project), mine = CP.ofItem(CP.list(dir), id, o.text.split(" - ")[0], "wardrobe.info");
    if (mine.length) return { url: `/api/characters/pictures/file?name=${enc}&id=${encodeURIComponent(mine[0].id)}`, name: mine[0].file, role: "clothing", why: "what it has on - " + o.text, own: true };
  } catch (e) { /* no pictures */ }
  const cl = L.clothingOf(o.text, p.clothing);
  return cl ? { url: `/api/characters/${enc}/clothing/${encodeURIComponent(cl.file)}`, name: cl.file, role: "clothing", why: "what it has on", own: true } : null;
}
/** 3.416.0: the selfie that was made (its output name) kept in its mind folder as last_selfie.<ext> - the next one's reference */
function keep(name, output, shot, project, o) {
  const x = o || {}, C = require("./characters"), M = require("./characterMind"), L = require("./characterLook"), P = require("./characterPortrait");
  const p = C.readProfile(name, project); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  const base = path.basename(String(output || ""));
  if (!/\.(png|jpe?g|webp)$/i.test(base)) throw Object.assign(new Error("not a picture: " + base), { status: 400 });
  const src = P.findOutput(base, x.core || require("./core"));
  if (!src) throw Object.assign(new Error("the selfie " + base + " is not in the project's output"), { status: 404 });
  const dir = M.mindDir(p.name, project), file = "last_selfie" + path.extname(base).toLowerCase();
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (/^last_selfie\./.test(f) && f !== file) { try { fs.unlinkSync(path.join(dir, f)); } catch (e) { /* fine */ } }
  fs.copyFileSync(src, path.join(dir, file));
  return { ok: true, name: p.name, selfie: L.selfieMade(dir, file, shot, x.now ? +x.now : Date.now()) };
}
/** its look now (the character editor / the selfie button's tip) - and a change Tim makes: event brush | dry | shower | dress (+ outfit) | reset */
function lookOf(name, project, o) {
  const x = o || {}, C = require("./characters"), M = require("./characterMind"), L = require("./characterLook");
  const p = C.readProfile(name, project); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  const dir = M.mindDir(p.name, project), t = x.now ? +x.now : Date.now(), wardrobe = wardrobeOf(p, dir);
  let st = L.advance(L.load(dir, t), t);
  const ev = String(x.event || "");
  if (ev === "reset") { st = L.apply(L.fresh(t), [], wardrobe, t, "", null); L.save(dir, st); }
  else if (["brush", "dry", "shower", "dress", "sea", "swim", "sleep"].includes(ev)) {
    st = L.apply(st, [ev], wardrobe, t, String(x.outfit || ""), null);
    // 3.430.0: Tim picks a wardrobe THING (its id) - or by its words as before
    const pickd = (x.outfit_id && wardrobe.find((w) => w.id === String(x.outfit_id))) || (x.outfit && wardrobe.find((w) => L.lab(w) === String(x.outfit)));
    if (ev === "dress" && pickd) st.outfit = { text: L.lab(pickd), id: pickd.id || "", since: t, why: "Tim picked it" };
    L.save(dir, st);
  } else if (ev) throw Object.assign(new Error("no such change: " + ev), { status: 400 });
  const d = L.describe(st, t);
  let hungry = ""; try { const I = require("./characterInventory"); hungry = I.hungry(I.loadNeeds(dir, t), t); } catch (e) { hungry = ""; }   // 3.419.0
  return { ok: true, name: p.name, hungry, line: d.line, outfit: (st.outfit && st.outfit.text) || "", outfit_id: (st.outfit && st.outfit.id) || "", hair: d.hair, body: d.body,
    wardrobe: [...new Set(wardrobe.map(L.lab))], wardrobe_items: wardrobe.map((w) => ({ id: w.id || "", label: L.lab(w) })), wet: st.hair.wet, messy: st.hair.messy,   // 3.430.0: + the things with their ids
    selfie: st.selfie ? { at: st.selfie.at, role: L.lastSelfieRole(st, t), url: `/api/characters/look/${encodeURIComponent(p.name)}/selfie?at=${st.selfie.at}` } : null };
}
function selfiePath(name, project) {
  const M = require("./characterMind"), C = require("./characters"), L = require("./characterLook");
  const p = C.readProfile(name, project); if (!p) return "";
  const dir = M.mindDir(p.name, project), st = L.load(dir, Date.now()), f = st.selfie && st.selfie.file ? path.join(dir, path.basename(st.selfie.file)) : "";
  return f && fs.existsSync(f) ? f : "";
}
module.exports = { byRole, outfitPics, askedSeconds, yoursLines, ASK, OWN_ASK, askKey, sameLine, parse, fallbackPrompt, prompt, withLook, refsFor, outfitPic, wardrobeOf, keep, lookOf, selfiePath, speechLast, MAX_WORDS, describes };
