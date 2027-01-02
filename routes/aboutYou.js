// routes/aboutYou.js — 3.565.0: 🙋 ABOUT YOU (lib/aboutYou.js): the interview, the notes a person looked over, who is told. Mounted from routes/index.js.
//   GET  /api/aboutyou                                       -> where it stands, the notes, what the models are told word for word
//   POST /api/aboutyou/set     {on, chars, remote, name}     POST /api/aboutyou/answer {id, a | skip, llm}      POST /api/aboutyou/back {}
//   POST /api/aboutyou/more    {llm}   three more questions  POST /api/aboutyou/notes  {llm}                    POST /api/aboutyou/chats {llm}   notes from what one wrote
//   POST /api/aboutyou/decide  {id | "*", yes, t, k}         POST /api/aboutyou/put    {id?, t, k}              POST /api/aboutyou/forget {}
"use strict";
function mount(app, o) {
  const A = () => require("../lib/aboutYou"), core = () => require("../lib/core"), project = (o && o.project) || (() => { return core().getProject() || "default"; });
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req.body || {})); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  const PH = () => require("../lib/privateHome"), here = (s) => Object.assign(s, { personal: PH().allowed() });   // 3.605.0: personal = may mail, calendar and texts go to a model that is not on this computer
  app.get("/api/aboutyou", wrap(() => here(A().state())));
  app.post("/api/aboutyou/set", wrap((b) => { if (b.personal != null) PH().set(b.personal === true); return here(A().set(b)); }));
  app.post("/api/aboutyou/answer", wrap((b) => A().answer(core(), { id: b.id, a: b.a, skip: !!b.skip, llm: b.llm })));
  app.post("/api/aboutyou/back", wrap(() => A().back()));
  app.post("/api/aboutyou/more", wrap((b) => A().more(core(), { llm: b.llm })));
  app.post("/api/aboutyou/notes", wrap((b) => A().notes(core(), { llm: b.llm })));
  app.post("/api/aboutyou/chats", wrap((b) => A().fromChats(core(), { llm: b.llm }, project())));
  app.post("/api/aboutyou/decide", wrap((b) => A().decide(b)));
  app.post("/api/aboutyou/put", wrap((b) => A().put(b)));
  app.post("/api/aboutyou/forget", wrap(() => A().forget()));
}
module.exports = { mount };
