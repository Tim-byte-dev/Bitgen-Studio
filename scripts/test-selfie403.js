#!/usr/bin/env node
/* bitGen Studio — 3.403.0 unit tests: 🤳 / 🎥 A SELFIE FROM A SPECIALIST + THE NAME IT GOES BY. Tim (16 Dec, verbatim): "when talking to a
 * specialist, can we add a selfie button and a video selfie button to the prompt chat (icon only buttons) use the styles that are set in the
 * prompt docker. get the llm to generate the pictures or videos. use the characters photo as reference image or their refmod if it exists."
 * and "the name of the specialist is changing to "assistant" in prompt chat , instead of the preferred name".
 * lib/characterSelfie.js (ASK / parse / fallbackPrompt / prompt), routes/characterTalk.js POST /api/characters/selfie, routes/index.js
 * /api/generate `character` -> its RefMod, static/charselfie.js (mediaHtml), the buttons, characterMind.talk's `speaks`, the chat's label.
 * Characters of the test's own, removed after. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const S = require(path.join(ROOT, "lib", "characterSelfie.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const SJ = require(path.join(ROOT, "static", "charselfie.js"));
const NAME = "Selfie403 Jessica Lane", BARE = "Selfie403 Nollm", D = new Date(2026, 11, 16, 18, 30);

// ---------- pure ----------
check("ASK: a photo and a video - SAY + PROMPT, third person, a phone at arm's length, her wardrobe notes",
  /SAY:/.test(S.ASK.image) && /PROMPT:/.test(S.ASK.image) && /THIRD person/.test(S.ASK.image) && /arm's length/.test(S.ASK.image) && /wardrobe/.test(S.ASK.image)
  && /VIDEO SELFIE/.test(S.ASK.video) && /films a selfie video/.test(S.ASK.video));
let w = S.parse("**SAY:** \"Just finished my run!\"\n**PROMPT:** a selfie of a 29-year-old woman in a park at sunset,\nphone at arm's length");
check("parse: bold labels, quotes off, a PROMPT running on to the next line", w.say === "Just finished my run!" && w.prompt === "a selfie of a 29-year-old woman in a park at sunset, phone at arm's length", w);
w = S.parse("- say: hi\n- Video prompt: she waves at the camera");
check("…bullets and \"Video prompt:\" too", w.say === "hi" && w.prompt === "she waves at the camera", w);
w = S.parse("a selfie of a man at his desk");
check("…no labels at all: the whole answer is the prompt", w.say === "" && w.prompt === "a selfie of a man at his desk", w);
const fp = S.fallbackPrompt({ age: 29, type: "person", notes: "long red hair", wardrobe: "a green jumper" }, "image");
check("fallbackPrompt: no LLM answer still makes a selfie - her age, her look, her clothes", /^a selfie of a 29-year-old person, phone held at arm's length/.test(fp) && /long red hair/.test(fp) && /wearing a green jumper/.test(fp), fp);
check("…a video one", /films a short selfie video on a phone held at arm's length/.test(S.fallbackPrompt({ type: "person" }, "video")));
const mh = SJ.mediaHtml(["a b.png", "clip.mp4", "x.webp", "y.png", "z.png"]);
check("charselfie mediaHtml: a picture (opens full size) or a video under the message, the name encoded, at most 4", /<a href="\/outputs\/a%20b\.png"/.test(mh) && /<video class="selfiemedia" src="\/outputs\/clip\.mp4" controls/.test(mh) && (mh.match(/selfiemedia/g) || []).length === 4, mh);

(async () => {
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", age: 29, notes: "long red hair, green eyes", llm_file: "stand-in.gguf", images: ["jess.png"], refmod: "jess_refmod", bitgen: { speaksAs: "Jess" } }));
    Ch.writeProfile(Object.assign(Ch.blank(BARE), { name: BARE, type: "person" }));
    let seen = null;
    const complete = async (y) => { seen = y; return { ok: true, text: "SAY: Here I am at the café!\nPROMPT: a selfie of a 29-year-old woman with long red hair in a café at dusk, phone at arm's length" }; };
    const r = await S.prompt(core, { name: NAME, kind: "image", turns: [{ role: "user", content: "how was your day?" }, { role: "assistant", content: "Busy!" }, { role: "system", content: "x" }], now: D, complete });
    check("prompt(): her own LLM (llm_file) writes it - SAY / PROMPT back, her photo as the reference URL, her RefMod named",
      r.ok && r.say === "Here I am at the café!" && /café at dusk/.test(r.prompt) && r.llm === "stand-in.gguf" && r.byLlm === true
      && r.photo === "/api/characters/" + encodeURIComponent(NAME) + "/file/jess.png" && r.photoName === "jess.png" && r.refmod === "jess_refmod" && r.kind === "image", r);
    check("…the LLM got her persona (system), her look, the talk so far (user / assistant only) and the selfie ask last",
      seen && seen.messages[0].role === "system" && /YOUR LOOK:/.test(seen.messages[0].content) && /long red hair/.test(seen.messages[0].content)
      && seen.messages.length === 4 && seen.messages[1].content === "how was your day?" && seen.messages[3].content.startsWith(S.ASK.image) && /WHERE YOU ARE: at home/.test(seen.messages[3].content) /* 3.461.0 */ && seen.llm_file === "stand-in.gguf", seen && seen.messages.map((m) => m.role));
    const hist = M.historyDays(M.mindDir(NAME)).map((d) => fs.readFileSync(d.file, "utf8")).join("\n") /* 3.431.0: years / months / days */;
    check("…remembered in her history - you asked, she sent one (what it showed)", /\(a selfie, please\)/.test(hist) && /sent a selfie: a selfie of a 29-year-old woman/.test(hist), hist.slice(0, 400));
    const rv = await S.prompt(core, { name: NAME, kind: "video", now: D, complete: async (y) => { seen = y; return { ok: false, error: "down" }; } });
    check("a video selfie whose LLM failed: the fallback prompt + a line of her own anyway", rv.ok && rv.kind === "video" && /films a short selfie video/.test(rv.prompt) && rv.say === "Here you go!" && rv.byLlm === false && seen.messages[seen.messages.length - 1].content.startsWith(S.ASK.video), rv);
    const rn = await S.prompt(core, { name: BARE, kind: "image", now: D, complete });
    check("a character with no LLM: need llm (🧠 beside the name), nothing made", rn.ok === false && rn.need === "llm" && /needs an LLM/.test(rn.error), rn);
    let nf = null; try { await S.prompt(core, { name: "Selfie403 Nobody", complete }); } catch (e) { nf = e; }
    check("an unknown character: 404", nf && nf.status === 404);
    // ---------- the name it goes by ----------
    const tk = await M.talk(core, { name: NAME, text: "hi", turns: [], now: D, complete: async () => ({ ok: true, text: "Hi Tim!" }) }).catch((e) => ({ err: e.message }));
    check("characterMind.talk answers with `speaks` - the name she goes by (Jess), so the chat never says \"assistant\"", tk && tk.speaks === "Jess" && tk.name === NAME, tk);
    // ---------- route ----------
    const H = {}; require(path.join(ROOT, "routes", "characterTalk.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    const out = await new Promise((res) => H["POST /api/characters/selfie"]({ body: { name: BARE, kind: "video" } }, { status(c) { this.c = c; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); } }));
    check("route POST /api/characters/selfie: mounted; a character without an LLM answers need llm", out.code === 200 && out.need === "llm", out);
    const RT = rd("routes", "characterTalk.js");
    check("…both turns kept in the quick prompt's talk with her (🤳 your ask, her line)", /Q\.decide\(r\.name, r\.shot === "photo" \? [^;]*?: r\.kind === "video" \? "🎥 \(a video selfie, please\)" : "🤳 \(a selfie, please\)", "user"\); Q\.decide\(r\.name, r\.say, "assistant"\)/.test(RT));
    const RI = rd("routes", "index.js");
    check("/api/generate: the form's `character` adds her RefMod to the render's refmods (once) with a note - her photo is the first reference either way",
      /if \(f\.character\) \{/.test(RI) && /cp\.refmod && !libMods\.includes\(cp\.refmod\)\) \{ libMods\.push\(cp\.refmod\)/.test(RI) && RI.indexOf("if (f.character) {") < RI.indexOf("const job = core.makeJob({", RI.indexOf("if (f.character) {")));
    // ---------- page ----------
    const IX = rd("static", "index.html"), QC = rd("static", "quickchat.js"), PT = rd("ext", "promptdock", "pttalk.js"), DK = rd("ext", "chatdock", "dock.html"), CS = rd("static", "charselfie.js");
    check("the page: charselfie.js loaded before the quick prompt; runGenerate hands H3GenOnce to its queue item; generateOne puts her photo first while THAT item is sent (then out) and submitJob sends its character",
      IX.indexOf('<script src="/static/charselfie.js">') > 0 && IX.indexOf('<script src="/static/charselfie.js">') < IX.indexOf('<script src="/static/quickchat.js">')
      && /if \(window\.H3GenNow && window\.H3GenNow\.character\) fd\.append\("character", String\(window\.H3GenNow\.character\)\);/.test(IX)
      && /if \(window\.H3GenOnce\) \{ for \(const it of items\) it\.once = window\.H3GenOnce; window\.H3GenOnce = null; \}/.test(IX)
      // 3.416.0: once.refs (several pictures) - once.ref alone still works
      && /const once = \(item && item\.once\) \|\| null;[\s\S]{0,300}?once\.ref \? \[once\.ref\] : \[\][\s\S]{0,2400}?refs\.(?:unshift|push)\(\.\.\.onceRefs\)/.test(IX) && /\} finally \{\n    window\.H3GenNow = null;\n    if \(onceRefs\.length\) \{ for \(const o of onceRefs\) \{ const i = refs\.indexOf\(o\); if \(i >= 0\) refs\.splice\(i, 1\)/.test(IX));
    check("✨ quick prompt: 🤳 and 🎥 icon-only buttons, shown only while a character is picked", /id: "qpSelfie", class: "ghost qpicon"[\s\S]{0,400}?text: "🤳", onclick: \(\) => selfie\("image"\)/.test(QC) && /id: "qpVSelfie"[\s\S]{0,400}?text: "🎥", onclick: \(\) => selfie\("video"\)/.test(QC)
      && /SHOTS\.forEach\(\(id\) => \{ const b = \$\(id\); if \(b\) b\.hidden = !S\.who; \}\)/.test(QC) && /const SHOTS = \["qpSelfie", "qpVSelfie", "qpPhoto", "qpVideo"(?:, "qpImm")?\]/.test(QC));   // 3.417.0: + 📷 📹
    check("prompt docker chat: 🤳 / 🎥 beside 💌 (hidden until you talk with someone), wired in pttalk", /id="chatSelfie"[^>]*style="display:none">🤳</.test(DK) && /id="chatVSelfie"[^>]*style="display:none">🎥</.test(DK)
      && /\[\["chatSelfie", "image"\], \["chatVSelfie", "video"\], \["chatPhoto", "image", "photo"\], \["chatVideo", "video", "photo"\]\]/.test(PT) && /function paintSelfie\(\)/.test(PT));
    check("charselfie take(): her photo as a person reference riding with the render (H3GenOnce), the prompt docker's Generate (generateFrom) - its style for that kind",
      /role: "person"/.test(CS) && /const once = \{ character: j\.name, ref, refs, selfie: k \}/.test(CS) && /root\.H3GenOnce = once; root\.H3GenInto = row;/.test(CS) && /await root\.generateFrom\(k, j\.prompt, \{ queue: true \}\)/.test(CS) && /finally \{ root\.H3GenOnce = null; root\.H3GenInto = null; \}/.test(CS));
    check("the name: chatAdd labels a reply with the name it goes by while you talk with someone; the talk's reply uses speaks; the picker shows \"Jess (Jessica Lane)\"",
      /talkName = H3Talk\.speaks \? H3Talk\.speaks\(H3Talk\.who\(\)\) : H3Talk\.who\(\)/.test(IX) && /chatWho\(w, r\.speaks \|\| r\.who\)/.test(IX) && /speaks: j\.speaks \|\| speaks\(n\)/.test(PT) && /\$\{sp\} \(\$\{c\.name\}\)/.test(PT));
    check("…and a failed character list never drops who you talk with back to \"the assistant\"", /if \(!ok\) \{ if \(cur && !s\.options\.length\)/.test(PT) && !/if \(cur && !L\.some\(\(c\) => c\.name === cur\)\) set\(""\)/.test(PT));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const n of [NAME, BARE]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
