#!/usr/bin/env node
/* bitGen Studio 3.456.0 - 🛡 THE CORE PATHS, end to end through the real code (a stand-in model and a stand-in render queue). Tim (18 Dec):
 * "yes please" - to: "a check that runs the six paths that must never break before every release". The week before, character videos broke
 * three times and the talks once, each time found on his machine. These six run in every release's ci-units; their browser half is
 * scripts/core-check.js (the app + a real browser).
 *   1 💬 a character talk streams in and ENDS (talkSse start / tokens / done; the reply remembered and recalled next time)
 *   2 🤳 a selfie wears what was asked and has its things (the 👗 / 🎒 pictures as references, the prompt names them)
 *   3 🎥 a character video: only the described pictures beside its RefMod; the length asked; Override's ticks decide its model
 *   4 🎨 Kevin's job: a dodge -> the design starts; the layout never fails (bitGen's own); the print PDF lands in Documents
 *   5 🗂 Sam's calendar: she sees the week; her SUGGEST lines become event cards
 *   6 🎬 a plain render: POST /api/generate queues a job with the prompt and Basic Settings' length */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), http = require("http");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const L = (f) => require(path.join(ROOT, "lib", f));
const core = L("core.js"), C = L("characters.js"), M = L("characterMind.js"), S = L("characterSelfie.js"), CP = L("characterPictures.js");
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
const ID = process.pid, made = [], chars = [];
const THEMES = L("designTheme.js").snapshot(core);   // 3.457.0: Kevin's design here leaves no house style behind
const person = (name, extra) => { C.writeProfile(Object.assign(C.blank(name), { name, type: "person", llm_file: "stand-in.gguf" }, extra || {})); chars.push(name); return name; };
const picture = (name, note, item, file, line) => { const dir = M.mindDir(name); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, note); fs.appendFileSync(f, (line || item) + "\n"); const t = path.join(os.tmpdir(), `core456-${ID}.png`); fs.writeFileSync(t, PNG); CP.add(dir, note, item, t, file, Date.now()); };

// each path in its own guard - one that breaks never hides the others
const part = async (n, f) => { try { await f(); } catch (e) { fail++; console.log(`FAIL: ${n} crashed - ${e.stack || e}`); } };
(async () => {
  const BU = L("basicUse.js"), keepUse = BU.get();
  try {
    // ---------- 1 💬 a talk streams in and ends ----------
    await part("1 💬", async () => {
      const N = person(`Core456 Jess ${ID}`), SSE = L("talkSse.js");
      const out = []; let ended = false;
      const res = { writeHead() {}, on() {}, write(s) { out.push(s); }, end() { ended = true; }, writableEnded: false };
      const j = await SSE.sse({ headers: { accept: "text/event-stream" } }, res, (onTok) => M.talk(core, { name: N, text: "remember: my favourite colour is teal", turns: [], onToken: onTok,
        complete: async (o) => { for (const w of ["Teal ", "it ", "is."]) o.onToken({ content: w, reasoning: "" }); return { ok: true, text: "Teal it is." }; } }));
      const ev = out.join("").split("\n\n").filter(Boolean).map((b) => b.split("\n")[0].replace("event: ", ""));
      check("1 💬 a talk streams: start, its words (text, not [object Object]), done - and the stream ENDS", ev[0] === "start" && ev.filter((e) => e === "token").length === 3 && ev[ev.length - 1] === "done" && ended && !/object Object/.test(out.join("")) && j.ok && j.reply === "Teal it is.", { ev, ended });
      const sys = [];
      await M.talk(core, { name: N, text: "what colour do I like? teal or red", turns: [], complete: async (o) => { sys.push(o.messages[0].content); return { ok: true, text: "Teal." }; } });
      check("1 💬 …and the next talk recalls it (its memory works)", /FROM YOUR MEMORY[\s\S]*teal/i.test(sys[0] || ""), (sys[0] || "").slice(-300));
    });
    // ---------- 2 🤳 a selfie wears what was asked, with its things ----------
    await part("2 🤳 + 3 🎥", async () => {
      const N = person(`Core456 Riley ${ID}`);
      picture(N, "wardrobe.info", "Red dress", "dress.png", "Red dress - a long red satin dress");
      picture(N, "assets.info", "Fridge", "fridge.png", "Fridge - a tall silver fridge");
      { const dd = C.datasetDir(N); fs.mkdirSync(dd, { recursive: true }); for (const f of ["front.png", "side.png"]) fs.writeFileSync(path.join(dd, f), PNG); }   // pictures of HER (what the RefMod replaces)
      const j = await S.prompt(core, { name: N, kind: "image", turns: [{ role: "user", content: "put on your red dress and open the fridge, send me a selfie" }],
        complete: async () => ({ ok: true, text: "NOW: in the kitchen at the fridge, in my red dress\nSAY: Snack time!\nPROMPT: a woman in a long red satin dress opens a tall silver fridge, selfie" }) });
      const roles = (j.refs || []).map((r) => r.role);
      check("2 🤳 a selfie: its red dress picture (clothing) and its fridge picture (object) are references; the prompt names both", j.ok !== false && roles.includes("clothing") && roles.includes("object") && /red satin dress/.test(j.prompt) && /silver fridge/.test(j.prompt), { roles, prompt: j.prompt });
      // ---------- 3 🎥 a character video ----------
      const fast = JSON.parse(fs.readFileSync(path.join(ROOT, "styles", "video", "FastH3 Omni.json"), "utf8")).id;
      const CMo = L("characterModel.js"); CMo.save(CMo.dirOf(N).dir, { use: true, video_style: fast });
      C.writeProfile(Object.assign(C.readProfile(N), { refmod: `core456_riley_${ID}_1` }));
      const said = { ok: true, text: "NOW: in the kitchen, in my red dress\nSAY: Look!\nPROMPT: a woman in a long red satin dress opens a tall silver fridge" };
      BU.set({ video_model: true, video_loras: true });
      let v = await S.prompt(core, { name: N, kind: "video", turns: [{ role: "user", content: "send me a 15 second video at the fridge in your red dress" }], complete: async () => said });
      const vr = (v.refs || []).map((r) => r.role);
      // 3.482.0 (Tim: "create a picture of her with her clothes, then add that picture and the location picture and the assets picture"): on their FastH3 Omni (an H3 reference model) the video makes her picture dressed first
      const fr0 = (v.frameRefs || []).map((r) => r.role), vr0 = (v.videoRefs || []).map((r) => r.role);
      check("3 🎥 their FastH3 Omni with their RefMod (3.482.0): her picture DRESSED first (face, body, the dress), then the video from it + her fridge", v.dressFirst === true && v.chain === true && fr0.join() === "person,person,clothing" && vr0[0] === "person" && vr0.includes("object"), { fr0, vr0 });
      check("3 🎥 …15 s as asked (not the line's)", v.speech && v.speech.seconds === 15 && v.speech.asked === true, v.speech);
      v = await S.prompt(core, { name: N, kind: "video", override: true, turns: [{ role: "user", content: "send me a video" }], complete: async () => said });
      const ovrModel = v.chain;
      BU.set({ video_model: false });
      v = await S.prompt(core, { name: N, kind: "video", override: true, turns: [{ role: "user", content: "send me a video" }], complete: async () => said });
      check("3 🎥 Override + ☑ Use model = not their style (photo first); + ☐ Use model = their FastH3 Omni (3.482.0: its dressed picture first)", ovrModel === true && v.chain === true && v.dressFirst === true && v.videoStyle && /fast|omni/i.test(String(require("../lib/styles").byId(core.STYLES_DIR, v.videoStyle).name || "")), { ovrModel, theirs: v.chain, dress: v.dressFirst });
      BU.set({ video_model: true });
    });
    // ---------- 4 🎨 Kevin's job ----------
    await part("4 🎨", async () => {
      const N = person(`Core456 Kev ${ID}`, { designer: true });
      const t = await M.talk(core, { name: N, text: "make an a3 poster, the url is www.tigerart.com.au, use the image editor", turns: [],
        complete: async (o) => /Write the design brief/.test(o.messages[0].content) ? { ok: true, text: 'An A3 poster for print: "www.tigerart.com.au"' } : { ok: true, text: "I can't generate a PDF from here - use Smallpdf." } });
      check("4 🎨 Kevin dodges ('I can't … Smallpdf') -> bitGen starts the design on his model anyway", t.ok && t.design && t.design.net === true && !/Smallpdf/.test(t.reply), { design: t.design, reply: t.reply });
      const T = L("editorAgentTools.js").TOOLS, DB = L("designBrief.js"), sent = [];
      DB.setComplete(async () => ({ ok: false, error: "no first word in 300 s" }));
      const r = await T.editor_design.run({ brief: t.design.brief }, { llm_file: "stand-in.gguf", appDone: [], app: async (d) => { sent.push(d.action);
        return { ok: true, result: JSON.stringify({ did: "designed", size: [3508, 4961], pages: ["Front"], layers: (d.action.spec.layers || []).map((x) => ({ name: x.name })), generating: [{ layer: "Background" }] }) }; } });
      DB.setComplete(null);
      check("4 🎨 his model times out on the layout -> bitGen's own layout is built (layers + the AI background) - the step does not fail", sent.length === 1 && sent[0].spec.layers.length > 2 && /bitGen's own layout/.test(r.layout) && JSON.stringify(sent[0].spec).includes("www.tigerart.com.au"));
      // 3.457.0 🎨 the house style: "a business card, the same as the last poster" keeps that poster's colours (lib/designTheme.js)
      const r2 = await T.editor_design.run({ brief: 'a business card for "Tim Paul", keep the same as the last poster you designed' }, { llm_file: "stand-in.gguf", appDone: [], app: async (d) => { sent.push(d.action);
        return { ok: true, result: JSON.stringify({ did: "designed", pages: ["Front", "Back"], layers: [], generating: [] }) }; } });
      const pal0 = (sent[0].spec.palette || []).map((c) => String(c).toLowerCase()), card = sent[1] && sent[1].spec;
      check("4 🎨 then \"a business card, the same as the last poster\" -> a card with its back in that poster's colours (his house style)",
        card && card.kind === "business card" && card.back && /house style of/.test(r2.theme || "") && pal0.length >= 2 && pal0.every((c) => (card.palette || []).map((x) => x.toLowerCase()).includes(c)), { pal0, card: card && card.palette, theme: r2.theme });
      const dtp = core.pDir("dtp"); fs.mkdirSync(dtp, { recursive: true }); const pdf = path.join(dtp, `Core456 poster ${ID}.pdf`); fs.writeFileSync(pdf, "%PDF-1.4"); made.push(pdf);
      const doc = L("documentsList.js").list().find((f) => f.name === path.basename(pdf));
      check("4 🎨 his print PDF is in Gallery ▸ Documents (a PDF - opens in the viewer)", doc && doc.kind === "pdf" && doc.folder === "dtp", doc);
    });
    // ---------- 5 🗂 Sam's calendar ----------
    await part("5 🗂", async () => {
      const N = person(`Core456 Sam ${ID}`, { assistant: true }), CS = L("calendarStore.js");
      const cal = CS.create(`Core456 ${ID}`), when = new Date(Date.now() + 2 * 86400e3); when.setHours(10, 0, 0, 0);
      const loc = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T10:00`;
      CS.upsert(cal.id, { title: "Dentist core456", start: loc(when), minutes: 60 });
      const sys = [];
      const t = await M.talk(core, { name: N, text: "what's on this week? find me time for a haircut", turns: [],
        complete: async (o) => { sys.push(o.messages[0].content); return { ok: true, text: "You have the dentist. How about Friday?\nSUGGEST: Haircut | friday at 3pm | 30" }; } });
      try { CS.remove(cal.id); } catch (e) { /* the last one stays */ }
      check("5 🗂 Sam sees the week's calendar (the dentist is in her prompt)", /Dentist core456/.test(sys[0] || ""), (sys[0] || "").slice(-500));
      check("5 🗂 …her SUGGEST line becomes an event card (Haircut, Friday 3 pm, 30 min) and leaves her words", t.ok && t.suggestions.length === 1 && t.suggestions[0].title === "Haircut" && !!t.suggestions[0].start && !/SUGGEST:/.test(t.reply), { s: t.suggestions, reply: t.reply });
      // 3.459.0 🗂 a bill's PDF in her mail: asked when it is due, the email is opened and the PDF read into her prompt (lib/mailAttachments.js)
      const MA = L("mailAttachments.js"), PLb = require(path.join(__dirname, "..", "static", "vendor", "pdf-lib.min.js"));
      const bd = await PLb.PDFDocument.create(), bp = bd.addPage([595, 842]); bp.drawText("Due date: 15 January 2027", { x: 50, y: 760, size: 14, font: await bd.embedFont(PLb.StandardFonts.Helvetica) });
      const att = path.join(require("os").tmpdir(), "core456-" + ID + ".att"); fs.mkdirSync(att, { recursive: true }); fs.writeFileSync(path.join(att, "0"), Buffer.from(await bd.save())); made.push(path.join(att, "0"), path.join(att, "0.read.json"));
      const store = { list: () => ({ accounts: [{ id: "c456", name: "Tim" }] }), index: () => ({ msgs: [{ uid: 7, from: { name: "Canberra Power", address: "b@x.example" }, subject: "Your electricity bill", date: new Date().toISOString(), seen: true, snippet: "attached" }] }),
        body: () => ({ uid: 7, text: "See attached.", attachments: [{ i: 0, name: "bill.pdf", type: "application/pdf", size: 1 }] }), attDir: () => att };
      const sys2 = []; const t2 = await M.talk(core, { name: N, text: "when is my electricity bill due?", turns: [], mailLook: (tx, o) => MA.lookFor(core, tx, Object.assign({ store }, o)),
        complete: async (o) => { sys2.push(o.messages[0].content); return { ok: true, text: "It is due on 15 January 2027." }; } });
      check("5 🗂 asked when her bill is due: the email is opened, its PDF read into her prompt, the email opened shown under her answer", /Due date: 15 January 2027/.test(sys2[0] || "") && t2.opened && t2.opened[0] && t2.opened[0].attachments[0].how === "pdf", { opened: t2.opened, sys: (sys2[0] || "").slice(-300) });
    });
    // ---------- 6 🎬 a plain render ----------
    await part("6 🎬", async () => {
      const express = require("express"), app = express();
      require(path.join(ROOT, "routes", "index.js")).mount(app);
      const host = ["127", "0", "0", "1"].join("."), srv = app.listen(0, host); await new Promise((ok) => srv.once("listening", ok));
      const realMake = core.makeJob; let job = null;
      core.makeJob = (params) => { job = { id: "core456", params, log: [], status: "queued" }; return job; };
      try {
        const fd = new FormData(); fd.append("mode", "t2va"); fd.append("prompt", "a red fox runs through snow at dawn"); fd.append("frames", "360");
        const r = await fetch(`http://${host}:${srv.address().port}/api/generate`, { method: "POST", body: fd }), j = await r.json().catch(() => ({}));
        check("6 🎬 POST /api/generate queues a render with the prompt and Basic Settings' length (15 s = 360 frames)", r.ok && job && /red fox runs through snow/.test(job.params.prompt || "") && +job.params.frames === 360, { status: r.status, j, params: job && { prompt: job.params.prompt, frames: job.params.frames, mode: job.params.mode } });
      } finally { core.makeJob = realMake; srv.close(); }
    });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally {
    BU.set(keepUse); THEMES.put();
    for (const n of chars) { try { C.remove(n); } catch (e) { /* gone */ } }
    for (const f of made) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
