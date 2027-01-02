// routes/webSearch.js — 2.885.0: 🌐 the LLM's web search (lib/webTools.js, lib/llmAgent.js).
//   GET  /api/websearch/settings              {brave: {on, hasKey, tail}, searxng: {url}, engine} - the key never comes back
//   POST /api/websearch/settings  {braveOn?, braveKey?, searxngUrl?}   saved (the key encrypted - lib/secrets.js)
//   POST /api/websearch/test      {which?: brave | searxng | wikipedia}   one search -> {ok, engine, results, first}
//   2.886.0  GET /api/websearch/searxng {installed, running, url, log, job} · POST /searxng/install | start | stop
//   3.375.0  GET /api/websearch/camoufox {installed, log, job} · POST /camoufox/install - 🦊 the real browser (test: which camoufox)
//   GET  /api/websearch/activity              what the chat's tool loop is doing now {busy, steps: [{tool, args, ok, detail}]}
//   3.379.3  POST /api/websearch/stop          ⏹ the chat's tool loop answers at once with what it found (lib/llmAgent.js o.stopped)
"use strict";
// 3.605.0 (BG-A05): LIVE = what the chat shows; every turn has its own stop (TURNS) - one flag for all let a new question switch off the ⏹ of the
// one before, and the chat's ⏹ stopped a 🎯 goal's step
const LIVE = { busy: false, steps: [], at: 0, get stop() { return [...TURNS].some((t) => t.chat && t.stop); }, set stop(v) { if (v) stopChat(); } }, TURNS = new Set(); let turnN = 0;
function stopChat() { let n = 0; for (const t of TURNS) if (t.chat) { t.stop = true; n++; } return n; }
function mount(app) {
  const T = () => require("../lib/webTools");
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  app.get("/api/websearch/settings", wrap(() => T().view()));
  app.post("/api/websearch/settings", wrap((req) => T().save(req.body || {})));
  app.post("/api/websearch/test", wrap((req) => T().test(String((req.body || {}).which || ""))));
  // 2.886.0: 🔎 bitGen's own SearXNG (lib/searxngLocal.js) - installed from Settings ▸ General, started when a search needs it
  const SX = () => require("../lib/searxngLocal");
  const JOB = { state: "idle", error: "" };
  app.get("/api/websearch/searxng", wrap(async () => Object.assign(await SX().status(), { job: JOB })));
  app.post("/api/websearch/searxng/install", wrap(() => {
    if (JOB.state === "running") return { ok: true, job: JOB };
    Object.assign(JOB, { state: "running", error: "" });
    SX().install().then((r) => Object.assign(JOB, { state: r.ok ? "done" : "error", error: r.error || "" })).catch((e) => Object.assign(JOB, { state: "error", error: String((e && e.message) || e) }));
    return { ok: true, job: JOB };
  }));
  app.post("/api/websearch/searxng/start", wrap(() => SX().start()));
  app.post("/api/websearch/searxng/stop", wrap(() => ({ ok: true, stopped: SX().stop() })));
  // 3.375.0: 🦊 the real browser (lib/camoufoxLocal.js) - installed from Settings ▸ General, used when an engine / a site says 403
  const CX = () => require("../lib/camoufoxLocal");
  const CJOB = { state: "idle", error: "" };
  app.get("/api/websearch/camoufox", wrap(async () => Object.assign(CX().status(), { job: CJOB })));
  app.post("/api/websearch/camoufox/install", wrap(() => {
    if (CJOB.state === "running") return { ok: true, job: CJOB };
    Object.assign(CJOB, { state: "running", error: "" });
    CX().install().then((r) => Object.assign(CJOB, { state: r.ok ? "done" : "error", error: r.error || "" })).catch((e) => Object.assign(CJOB, { state: "error", error: String((e && e.message) || e) }));
    return { ok: true, job: CJOB };
  }));
  app.get("/api/websearch/activity", (_req, res) => res.json({ busy: LIVE.busy, steps: LIVE.steps.slice(-6), at: LIVE.at }));
  // 3.379.3: ⏹ Stop the chat's tool loop (the "…thinking" line's button, ext/promptdock/ptweb.js) - lib/llmAgent.js answers at once
  app.post("/api/websearch/stop", (_req, res) => { const was = stopChat() > 0; res.json({ ok: true, stopping: was }); });
}
/** the chat turn with the tools on (routes/index.js /api/chat calls this when context.web and / or 2.887.0 context.files is on):
 * opts.web / opts.files pick the tools; with files the folder + time limit come from Settings (lib/agentTools.js) and every
 * change / command waits for the user's answer (agentTools.ask - the page shows it) */
async function chatTurn(core, opts) {
  const t = { stop: false, chat: !opts.owner }, owner = opts.owner || { id: "chat" + (++turnN), from: "" }; TURNS.add(t);
  if (t.chat) { LIVE.busy = true; LIVE.steps = []; LIVE.at = Date.now(); }
  const AT = require("../lib/agentTools"), asker = (d, ms) => AT.ask(d, ms, owner);
  const o = Object.assign({}, opts, { stopped: () => t.stop || (typeof opts.stopped === "function" && opts.stopped()), onStep: (s) => { if (t.chat) LIVE.steps.push(s); if (typeof opts.onStep === "function") { try { opts.onStep(s); } catch (e) { /* 3.335.0: 🎯 the goal's step list */ } } } });
  if (o.files) {
    const A = require("../lib/agentTools"), s = A.settings();
    if (!s.folder || !s.exists || A.folderProblem(s.folder)) o.files = false;
    else Object.assign(o, { folder: s.folder, timeout: s.timeout, ask: opts.ask || asker });
  }
  // 2.888.0: 🎛 the app's own actions - done by the page (ptagent.js answers each one with what happened)
  // 3.491.0: 5 minutes of SILENCE, as a 🎯 goal's (lib/goalAgent.js APP_WAIT) - the page says "still working" while it works (it was 60 s
  // flat: Kevin's job gave up on the ✨ Assistant while it was still writing on his 27B model)
  if (o.app) o.appRun = (d) => asker(d, 5 * 60000);
  // 3.154.0: 🎮 Unreal - its ue_python waits for the page's yes like a folder command (agentTools.ask kind "ue_python")
  if (o.ue && !o.ask) o.ask = asker;
  // 3.335.0: the 🖼 editor's hardware commands (printing, a machine) wait for the page's yes too (agentTools.ask kind "hardware")
  if (o.app && !o.ask) o.ask = asker;
  try { return await require("../lib/llmAgent").run(core, o); }
  finally { TURNS.delete(t); LIVE.busy = [...TURNS].some((x) => x.chat); AT.cancelFor(owner.id, "the answer ended"); }   // its own questions only
}
module.exports = { mount, chatTurn, LIVE, stopChat };
