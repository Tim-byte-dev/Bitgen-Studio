// bitGen Studio — routes/inventory.js (3.391.0): 📦 the inventory + 🧺 the shopping list of 🏠 Home and each business
// (lib/inventory.js). Mounted from routes/index.js (never server.js). :set = "home" or a business id ("main" = My business).
//   GET    /api/inv/sets                               -> {sets: [{id, name, icon, items, low, open}]}
//   GET    /api/inv/:set                               -> the view {set, home, units, items (+ low, listed), list (open then bought),
//                                                         moves (newest first), lowNotListed, counts}
//   POST   /api/inv/:set/items   {item}                -> {item, listed, view}   add, or change the one with item.id (cost / price in dollars)
//   DELETE /api/inv/:set/items/:id                     -> {ok, view}
//   POST   /api/inv/:set/move    {item, qty, why, note, date, cost}   -> {move, item, listed, view}   why: buy use sell return-in return-out waste count
//   POST   /api/inv/:set/count   {counts: [{item, onHand}]}            -> {counted, view}   a stocktake
//   GET    /api/inv/:set/list                          -> {list, lowNotListed}
//   POST   /api/inv/:set/list    {do: add, name | item, qty, why, note} | {do: tick, id, done, qty, price, store} | {do: edit, id, qty, store, price, note} (3.392.0) | {do: remove, id} | {do: clear}
//                                | {do: addLow}        -> {entry | added | cleared | ok, view}
"use strict";
const I = () => require("../lib/inventory");

function mount(app) {
  const J = require("express").json({ limit: "1mb" });
  const send = (res, fn) => { try { res.json(fn()); } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); } };
  const b = (req) => req.body || {};
  app.get("/api/inv/sets", (_req, res) => send(res, () => ({ sets: I().sets() })));
  app.get("/api/inv/:set", (req, res) => send(res, () => I().get(req.params.set)));
  app.post("/api/inv/:set/items", J, (req, res) => send(res, () => I().item(req.params.set, b(req).item)));
  app.delete("/api/inv/:set/items/:id", (req, res) => send(res, () => I().remove(req.params.set, req.params.id)));
  app.post("/api/inv/:set/move", J, (req, res) => send(res, () => I().moveIt(req.params.set, b(req))));
  app.post("/api/inv/:set/count", J, (req, res) => send(res, () => I().countIt(req.params.set, b(req).counts)));
  app.get("/api/inv/:set/list", (req, res) => send(res, () => { const v = I().get(req.params.set); return { list: v.list, lowNotListed: v.lowNotListed }; }));
  app.post("/api/inv/:set/list", J, (req, res) => send(res, () => I().list(req.params.set, b(req))));
}
module.exports = { mount };
