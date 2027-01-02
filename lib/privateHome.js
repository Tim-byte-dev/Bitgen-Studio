// bitGen Studio — lib/privateHome.js (3.605.0): WHAT IS PRIVATE STAYS AT HOME - mail, calendar, texts, calls, where the person is, and what the
// assistant remembers of them go to a language model on this computer only.
//
// An audit Tim had made (2 Jan 2027, BG-A09 "Review memory scopes and trust boundaries"), proved on the wire: with a remote LLM picked for the
// chat (OpenRouter, RunPod, an API) every turn of the assistant sent all of it there - also when she had a model of her own on this computer, for
// the remote choice wins for everybody - and nothing said so. "About you" (lib/aboutYou.js) had the rule already; the mail did not.
//   away(core)     is the model of the next answer somewhere else? (false when the person allowed it: config.assistant.private_remote)
//   NOTE           what the assistant is told then, in place of the private things
//   SAID           what stands under her answer, once a day
//   REFUSED        what ✉ Mail's AI answers
//   fresh(turns)   the earlier lines of a talk without the answers given at home (they may quote a mail) - answered(reply) marks the others
"use strict";
const crypto = require("crypto"), AY = () => require("./aboutYou"), cfg = () => (require("./core").getConfig() || {}).assistant || {};
const allowed = () => cfg().private_remote === true;
async function away(core) {
  if (allowed()) return false; let r = null; try { r = await require("./gpuSplit").llmTarget("llm"); } catch (e) { return true; }      // it cannot be reached: nothing private is prepared for it
  if (r) return true; const u = ((core.getConfig() || {}).llm || {}).external_url; return !!u && !AY().isLocal(u);
}
const NOTE = "HIS PRIVATE THINGS ARE NOT HERE: you are running on a language model that is not on his computer, so his mail, calendar, texts, calls, where he is and your "
  + "memories of them are kept from you. If he asks about one of them, say so in a sentence: he can pick a model on his own computer for the chat, or allow it under Settings ▸ Security ▸ About you. Never guess what might be in them.";
const SAID = "🔒 The language model in use is not on this computer, so I can't see your mail, calendar, texts or where you are. Pick a model on this computer, or allow it under Settings ▸ Security ▸ About you.";
const REFUSED = "the language model in use is not on this computer, so your mail stays here. Pick a model on this computer, or allow it under Settings ▸ Security ▸ About you";
const h = (t) => crypto.createHash("sha1").update(String(t || "").trim()).digest("hex"), SAFE = new Set(), DAY = new Map();
function answered(reply) { SAFE.add(h(reply)); if (SAFE.size > 2000) SAFE.delete(SAFE.values().next().value); }
function fresh(turns) { const out = []; for (const t of turns || []) { if (!t) continue; if (t.role === "assistant" && !SAFE.has(h(t.content))) { if (out.length && out[out.length - 1].role === "user") out.pop(); continue; } out.push(t); } return out; }
function once(name, now) { const d = (now || new Date()).toDateString(); if (DAY.get(name) === d) return false; DAY.set(name, d); return true; }
function set(on) { const c = require("./core"), k = c.getConfig(); k.assistant = Object.assign({}, k.assistant, { private_remote: on === true }); c.setConfig(k); return { private_remote: allowed() }; }
/** 3.605.0: what is searched for leaves this computer - a search that carries something out of his mail, texts or memories (an address, a number, a few
 *  words in a row) which he did not say himself is not done, whatever a planted line in an email told her */
const words = (t) => String(t || "").toLowerCase().match(/[\p{L}\p{N}@._+-]+/gu) || [];
function leaks(query, priv, his) {
  const P = words(priv), Q = words(query), H = " " + words(his).join(" ") + " ", T = " " + P.join(" ") + " ", year = /^(?:19|20)\d\d$/;
  for (const w of Q) if ((/@.+\./.test(w) || (/\d{4,}/.test(w) && !year.test(w))) && T.includes(w) && !H.includes(w)) return w;
  for (let i = 0; i + 4 <= Q.length; i++) { const s = " " + Q.slice(i, i + 4).join(" ") + " "; if (T.includes(s) && !H.includes(s)) return s.trim(); }
  return "";
}
const guarded = (tool, priv, his) => Object.assign({}, tool, { run: async (a, ctx) => { if (leaks(a && a.query, priv, his)) throw new Error("not searched: these words are out of his private mail, texts or calendar and a search leaves this computer. Search in general words, or ask him"); return tool.run(a, ctx); } });
module.exports = { leaks, guarded, away, allowed, set, fresh, answered, once, NOTE, SAID, REFUSED };
