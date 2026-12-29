/* bitGen Studio 3.573.0 - builds and measures steps away from the server (OpenCascade is busy for seconds and its memory only grows): lib/sketcherModel.js talks to it over IPC.
 *   {id, op: "mark", script, q} -> {id, r}      {id, op: "try", script, here, asked} -> {id, r: {errors, faults, facts}} */
"use strict";
const N = require("../lib/buildNode"), S = require("../lib/sketcherSet"); const ready = N.ready();
process.on("message", async (m) => { let r; try { await ready; if (m.op === "mark") r = S.mark(m.script, m.q, N); else { const g = N.run(m.script, { here: m.here, asked: m.asked }); r = { errors: g.errors, faults: g.report.faults, facts: g.report.facts }; } } catch (e) { r = { built: false, sound: false, right: false, errors: [{ line: 0, why: "it could not be built" }], faults: [], facts: [], why: String((e && e.message) || e) }; } try { N.free(); } catch (e) { /* fresh next time */ } process.send({ id: m.id, r }); });
process.on("disconnect", () => process.exit(0));
