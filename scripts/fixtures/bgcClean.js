/* scripts/fixtures/bgcClean.js — 3.499.0: the Code docker keeps its answers in the project as .bgc files (lib/codeAnswers.js), so a
 * browser test that hands it code leaves files behind. before(url) = the names there now; after(url, names) = every newer one deleted. */
"use strict";
const list = async (u) => { try { return ((await (await fetch(u.replace(/\/?$/, "/") + "api/codedock/answers")).json()).answers || []).map((a) => a.name); } catch (e) { return []; } };
async function before(u) { return new Set(await list(u)); }
async function after(u, names) {
  for (const n of await list(u)) if (!names.has(n)) { try { await fetch(u.replace(/\/?$/, "/") + "api/codedock/answers/" + encodeURIComponent(n), { method: "DELETE" }); } catch (e) { /* gone */ } }
}
module.exports = { before, after, list };
