// routes/characterTalk.js — 3.338.0: 🗣 talk to a character with its own LLM and its own memory (lib/characterMind.js). Mounted from
// routes/index.js. Tim: "assign an llm to them so they can become real and learn and interact with each other and me".
//   POST /api/characters/talk   {name, text, turns?, project?} -> {ok, name, reply, llm, recalled, knowledge}
//                               | {ok:false, need:"llm", error} when the character has no LLM of its own yet
//   POST /api/characters/llm    {name, llm_file} -> {ok, character} (its own model; "" = none; 3.352.0 "@prompt" = the prompt docker's LLM)
//   GET  /api/characters/mind?name=  -> {name, id, llm_file, files, days, last, knowledge, voice}
// 3.340.0 🌱 learning (lib/characterLearn.js) - nothing is believed until Tim says ✓:
//   POST /api/characters/learn            {name, turns? | lines? + room? (3.341.0: a room's lines, the seated names)} -> {ok, items (new proposals), skipped, pending} | {ok:false, need:"llm"}
//   GET  /api/characters/learning?name=   -> {ok, name, items (pending)}; no name -> {ok, counts: {name: n}} (the cards' 🌱 badges)
//   POST /api/characters/learning/decide  {name, id, ok, text?} -> {ok, item, wrote}
// 3.344.0 💌 a character may message first (lib/characterInitiative.js) - off until Tim turns it on per character:
//   GET  /api/characters/initiative?name=  -> {ok, name, on, llm_file, sent}     POST /api/characters/initiative {name, on}
//   GET  /api/characters/initiative/shots  -> {ok, due: [names]} (3.439.0: may send a selfie of its own now)
//   GET  /api/characters/initiative/due    -> {ok, due: [names]}                  POST /api/characters/initiative/compose {name} -> {ok, name, text}
"use strict";
/** the talk's arguments from a request body (POST /api/characters/talk and …/talk/stream) - 3.395.0 📍 loc, 3.407.0 🤝 from, 3.421.0 🎭 immersive */
function talkArgs(b) {
  return { name: String(b.name || ""), text: String(b.text || ""), turns: Array.isArray(b.turns) ? b.turns : [], project: b.project || undefined, llm_file: b.llm_file ? String(b.llm_file) : "",
    loc: (b.loc && typeof b.loc === "object" ? { lat: +b.loc.lat, lng: +b.loc.lng, acc: +b.loc.acc || 0 } : null), from: b.from ? String(b.from).slice(0, 60) : "", immersive: !!b.immersive, open: b.open || null };
}
function mount(app) {
  // 3.490.0: what every character sees of the reference docker now (lib/refDocker.js - the looks from the cache only, never a model run here)
  app.get("/api/characters/refdocker", async (req, res) => { try { const RD = require("../lib/refDocker"); const L = await RD.looks(null, RD.list(null, req.query.project || undefined), { describeNone: true }); res.json({ ok: true, pictures: L.map((r) => ({ n: r.n, file: r.file, look: r.look || "", role: r.role })), block: RD.talkBlock(L) }); } catch (e) { res.status(500).json({ ok: false, error: e.message }); } });
  const M = () => require("../lib/characterMind");
  const core = () => require("../lib/core");
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  // 3.382.0: 🗂 make (or find) the Assistant character - its own LLM is picked on it like any character's (lib/assistantCal.js)
  // 3.384.0: who the assistant is (the first character with assistant: true) - "" when there is none; makes nothing
  app.get("/api/assistant", (req, res) => { try { const n = require("../lib/assistantCal").find(req.query.project || undefined); const p = n ? require("../lib/characters").readProfile(n) : null;
    res.json({ name: n, speaksAs: p ? require("../lib/characterMind").speaker(p) : "" }); } catch (e) { res.status(500).json({ error: String(e.message || e) }); } });
  app.post("/api/assistant/ensure", (req, res) => {
    try { const b = req.body || {}; const r = require("../lib/assistantCal").ensure(b.project || undefined, b.name ? String(b.name).slice(0, 80) : undefined, { speaksAs: b.speaksAs });
      res.json({ ok: true, name: r.profile.name, made: r.made, llm_file: r.profile.llm_file || "", speaksAs: (r.profile.bitgen || {}).speaksAs || "", pack: r.pack }); }
    catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); }
  });
  // 3.407.0: 🎨 Kevin Smith, the graphic designer (lib/designerKevin.js) - made (or an existing character marked as the designer), his pack
  // refreshed; GET /api/designer = who he is ("" = not made yet)
  app.get("/api/designer", (req, res) => { try { const n = require("../lib/designerKevin").find(req.query.project || undefined); const p = n ? require("../lib/characters").readProfile(n, req.query.project || undefined) : null;
    res.json({ name: n, speaksAs: p ? require("../lib/characterMind").speaker(p) : "" }); } catch (e) { res.status(500).json({ error: String(e.message || e) }); } });
  app.post("/api/designer/done", (req, res) => { const b = req.body || {}; try { res.json(require("../lib/quickChat").designed(String(b.name || ""), String(b.brief || ""), String(b.summary || ""))); } catch (e) { res.status(500).json({ ok: false, error: e.message }); } });   // 3.528.0
  app.post("/api/designer/ensure", (req, res) => {
    try { const b = req.body || {}; const r = require("../lib/designerKevin").ensure(b.project || undefined, b.name ? String(b.name).slice(0, 80) : undefined, { speaksAs: b.speaksAs });
      let guide = null; try { guide = require("../lib/toolGuide").counts(); } catch (e) { guide = null; }   // 3.408.0: how much of the guide he knows
      res.json({ ok: true, name: r.profile.name, made: r.made, llm_file: r.profile.llm_file || "", speaksAs: (r.profile.bitgen || {}).speaksAs || "", pack: r.pack, guide }); }
    catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); }
  });
  // 3.389.0 📱 the phone app's 🗂 Sam: a card decided there - the event (ok / move), her words, her turn (lib/assistantDecide.js)
  app.post("/api/assistant/decide", (req, res) => {
    try { res.json(require("../lib/assistantDecide").decide(req.body || {})); } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); }
  });
  // 3.399.0: 📄 a card decided on the PC (ext/promptdock/ptassistant.js) -> her actions log (lib/assistantLog.js); kind = the card's
  // decision (ok / move / no / draft / mailno)
  // 3.527.0: was this card decided already, on the PC or the phone? {name, id} -> {done: "" | "✓ in your calendar …"}
  app.post("/api/assistant/card", (req, res) => { const b = req.body || {}; try { res.json({ ok: true, done: require("../lib/quickChat").settled(String(b.name || ""), String(b.id || "")) }); } catch (e) { send(res, e); } });
  app.post("/api/assistant/log", (req, res) => {
    try { const b = req.body || {}, L = require("../lib/assistantLog"), kind = L.fromDecision(String(b.kind || "")); if (kind && b.line) require("../lib/assistantDecide").remember(String(b.name || ""), String(b.line).slice(0, 600), undefined, b.project || undefined); if (kind && b.id) try { require("../lib/quickChat").settle(String(b.name || ""), String(b.id), String(b.done || "✓")); } catch (e) { /* only the mark */ }   // 3.527.0: her words -> her memory
     
      if (!kind || !String(b.name || "").trim() || !String(b.title || "").trim()) { res.status(400).json({ error: "name, kind (ok / move / no / draft / mailno) and title" }); return; }
      res.json({ ok: !!L.log(String(b.name), { kind, title: String(b.title), when: String(b.when || ""), via: "pc" }, { project: b.project || undefined }) }); }
    catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); }
  });
  // 3.399.0: 📄 her report without the words (a button / the phone) - {name?, text? ("this week"), llm_file?} -> {ok, line, report};
  // her line is kept as her turn in the quick prompt's talk (one conversation on the PC and the phone)
  app.post("/api/assistant/report", async (req, res) => {
    try {
      const b = req.body || {}, Ch = require("../lib/characters"), name = String(b.name || "") || require("../lib/assistantCal").find(b.project || undefined) || "";
      const p = name ? Ch.readProfile(name, b.project || undefined) : null;
      if (!p || !p.assistant) { res.status(404).json({ error: name ? name + " is not your assistant" : "no assistant yet - add Sam first (🎭 ▸ 🗂 Add your assistant)" }); return; }
      const llm = p.llm_prompt ? String(b.llm_file || "").split(/[\\/]/).pop() : String(p.llm_file || "");
      const r = await require("../lib/assistantReport").make(core(), { name: p.name, text: String(b.text || ""), project: b.project || undefined, llm });
      try { require("../lib/quickChat").decide(p.name, r.line, "assistant"); } catch (e) { /* the report is made */ }
      res.json(r);
    } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); }
  });
  // 3.403.0: 🤳 / 🎥 a selfie from a specialist - its own LLM writes the shot (lib/characterSelfie.js); the page renders it with the prompt
  // docker's style, its photo as the reference (+ its RefMod - /api/generate `character`); both turns kept in the quick prompt's talk
  app.post("/api/characters/selfie", async (req, res) => {
    const b = req.body || {};
    try {
      const r = await require("../lib/characterSelfie").prompt(core(), { video_style: b.video_style ? String(b.video_style).slice(0, 120) : "", override: !!b.override, yours: Array.isArray(b.yours) ? b.yours.slice(0, 6) : [], name: String(b.name || ""), kind: b.kind === "video" ? "video" : "image", shot: b.shot === "photo" ? "photo" : "selfie", turns: Array.isArray(b.turns) ? b.turns : [], project: b.project || undefined, llm_file: b.llm_file ? String(b.llm_file) : "", own: b.own === true,
        // 3.482.0: 🪜 steps (3.472.0 - the page sent it, this route dropped it) and noDress (the picture style takes no pictures - no dressed picture first)
        steps: b.steps === true, noDress: b.noDress === true });   // 3.439.0: own = its own choice
      if (r.ok) { try { const Q = require("../lib/quickChat"); Q.decide(r.name, r.shot === "photo" ? (r.kind === "video" ? "📹 (you film them)" : "📷 (you take their photo)") : r.kind === "video" ? "🎥 (a video selfie, please)" : "🤳 (a selfie, please)", "user"); Q.decide(r.name, r.say, "assistant"); } catch (e) { /* the selfie still goes */ } }
      res.json(r);
    } catch (e) { send(res, e); }
  });
  // 3.416.0: 👗💧 its look between selfies (lib/characterLook.js via lib/characterSelfie.js):
  //   POST /api/characters/look/kept {name, output, prompt} -> {selfie}   the selfie that was made = the next one's reference
  //   GET  /api/characters/look/:name                     -> {line, outfit, hair, wardrobe, selfie}   its look now
  //   POST /api/characters/look/:name {event, outfit}     -> the same, after a change (brush | dry | shower | dress | reset …)
  //   GET  /api/characters/look/:name/selfie              the last selfie (the reference dock loads it)
  app.post("/api/characters/look/kept", (req, res) => { const b = req.body || {}; try { res.json(require("../lib/characterSelfie").keep(String(b.name || ""), String(b.output || ""), String(b.prompt || ""), b.project || undefined)); } catch (e) { send(res, e); } });
  app.get("/api/characters/look/:name", (req, res) => { try { res.json(require("../lib/characterSelfie").lookOf(req.params.name, (req.query || {}).project || undefined)); } catch (e) { send(res, e); } });
  app.post("/api/characters/look/:name", (req, res) => { const b = req.body || {}; try { res.json(require("../lib/characterSelfie").lookOf(req.params.name, b.project || undefined, { event: String(b.event || ""), outfit: String(b.outfit || "") })); } catch (e) { send(res, e); } });
  app.get("/api/characters/look/:name/selfie", (req, res) => {
    const f = require("../lib/characterSelfie").selfiePath(req.params.name, (req.query || {}).project || undefined);
    if (!f) return res.status(404).json({ error: "no selfie yet" });
    res.set("Cache-Control", "no-store").sendFile(f);
  });
  // 3.408.3: 📸 a character with no picture (and no dataset) - its portrait made from its description (lib/characterPortrait.js):
  //   POST /api/characters/portrait/plan {name, style_id} -> {needed, prompt, style_id, style, likeness}  (the page renders it - /api/genimage)
  //   POST /api/characters/portrait/adopt {name, output}  -> {photo, photoName}  (the render becomes the character's picture)
  app.post("/api/characters/portrait/plan", (req, res) => { const b = req.body || {}; try { res.json(require("../lib/characterPortrait").plan(String(b.name || ""), b.project || undefined, String(b.style_id || ""))); } catch (e) { send(res, e); } });
  app.post("/api/characters/portrait/adopt", (req, res) => { const b = req.body || {}; try { res.json(require("../lib/characterPortrait").adopt(String(b.name || ""), String(b.output || ""), b.project || undefined)); } catch (e) { send(res, e); } });
  app.post("/api/characters/talk", async (req, res) => {
    const b = req.body || {};
    const SS = require("../lib/talkSse");   // 3.447.0: 💬 as it is written (Accept: text/event-stream - static/talkstream.js)
    if (SS.wants(req)) return SS.sse(req, res, (onToken, onEvent) => M().talk(core(), Object.assign(talkArgs(b), { onToken, onEvent })));
    try { res.json(await M().talk(core(), talkArgs(b))); }   // 3.395.0: 📍   // 3.407.0: 🤝 from = who sent Tim here   // 3.421.0: 🎭
    catch (e) { send(res, e); }
  });
  app.post("/api/characters/llm", (req, res) => {
    const b = req.body || {};
    try { res.json({ ok: true, character: M().setLlm(String(b.name || ""), String(b.llm_file || ""), b.project || undefined) }); } catch (e) { send(res, e); }
  });
  const L = () => require("../lib/characterLearn");
  app.post("/api/characters/learn", async (req, res) => {
    const b = req.body || {};
    try { res.json(await L().learn(core(), { name: String(b.name || ""), turns: Array.isArray(b.turns) ? b.turns : [], lines: Array.isArray(b.lines) ? b.lines : undefined, room: Array.isArray(b.room) ? b.room : undefined, project: b.project || undefined })); } catch (e) { send(res, e); }
  });
  app.get("/api/characters/learning", (req, res) => {
    try { res.json(req.query.name ? Object.assign({ ok: true }, L().pending(String(req.query.name), req.query.project || undefined)) : { ok: true, counts: L().pendingAll(req.query.project || undefined) }); } catch (e) { send(res, e); }
  });
  app.post("/api/characters/learning/decide", (req, res) => {
    const b = req.body || {};
    try { res.json(L().decide(String(b.name || ""), String(b.id || ""), !!b.ok, b.text == null ? null : String(b.text), b.project || undefined)); } catch (e) { send(res, e); }
  });
  const I = () => require("../lib/characterInitiative");
  // 3.439.0 🤳 the characters that may send a selfie / video of their own now (💌 on, 3 an hour since Tim's last word - lib/characterShots.js)
  // 3.451.4 (Tim: "only allow messages from characters that are loaded"): only those whose LLM is the one up (lib/llmLoaded.js)
  app.get("/api/characters/initiative/shots", async (req, res) => { try { res.json({ ok: true, due: await require("../lib/llmLoaded").filter(require("../lib/characterShots").due(req.query.project || undefined), req.query.project || undefined) }); } catch (e) { send(res, e); } });
  app.get("/api/characters/initiative/due", async (req, res) => { try { res.json({ ok: true, due: await require("../lib/llmLoaded").filter(I().due(req.query.project || undefined), req.query.project || undefined) }); } catch (e) { send(res, e); } });
  app.get("/api/characters/initiative", (req, res) => { try { res.json(Object.assign({ ok: true }, I().stateOf(String(req.query.name || ""), req.query.project || undefined))); } catch (e) { send(res, e); } });
  app.post("/api/characters/initiative", (req, res) => { const b = req.body || {}; try { res.json(Object.assign({ ok: true }, I().setOn(String(b.name || ""), !!b.on, b.project || undefined))); } catch (e) { send(res, e); } });
  app.post("/api/characters/initiative/compose", async (req, res) => { const b = req.body || {}; try { res.json(await I().compose(core(), { name: String(b.name || ""), project: b.project || undefined })); } catch (e) { send(res, e); } });
  app.get("/api/characters/mind", (req, res) => {
    try { res.json(Object.assign({ ok: true }, M().mindOf(String(req.query.name || ""), req.query.project || undefined))); } catch (e) { send(res, e); }
  });
}
module.exports = { mount, talkArgs };
