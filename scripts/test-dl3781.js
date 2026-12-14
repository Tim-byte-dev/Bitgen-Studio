#!/usr/bin/env node
/* bitGen Studio 3.378.1: THE CHAT CAN DOWNLOAD AFTER A "YES" (lib/llmAgent.js asksMedia, userWords, refuse) - Tim: "Downloads aren't
 * available in this build — the web_search finds addresses but there's no download tool, from the prompt chat". web_download was allowed
 * only when the LAST message said download / save / "show me pictures of …" - a "yes" to the LLM's own "shall I download them?" was
 * refused and the LLM told the user there was no download tool. Now: a short yes after an offer, a short follow-up after the user's ask,
 * the PC clock line ignored; other chats still refused; the refusal says the tool IS there; the tool notes say never to claim otherwise;
 * a whole turn (a fake model) - the yes reaches the download. */
"use strict";
const fs = require("fs"), path = require("path");
const A = require(path.join(__dirname, "..", "lib", "llmAgent.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const u = (c) => ({ role: "user", content: c }), a = (c) => ({ role: "assistant", content: c });
const CLOCK = "\n\n[My computer's clock: Monday 14 December 2026, 6:27 am, time zone UTC (UTC+00:00). The year is 2026.]";
const offer = a("I found these red sports car pictures: [1] https://example.org/a.jpg [2] https://example.org/b.jpg - want me to download them?");
check("the clock line the chat adds is not part of the user's words", A.userWords(u("yes please" + CLOCK)) === "yes please");
check("\"download them\" still counts by itself", A.asksMedia([u("download them" + CLOCK)]) === true);
check("a yes (with the clock line) right after the LLM offered pictures -> allowed", A.asksMedia([u("find red sports cars"), offer, u("yes please" + CLOCK)]) === true);
check("…\"ok\", \"sure\", \"go ahead\", \"the first two\" too", ["ok", "sure", "go ahead", "the first two"].every((t) => A.asksMedia([u("cars?"), offer, u(t + CLOCK)])));
check("a short follow-up right after the user's own ask (\"more of them\" after \"show me pictures of cats\") -> allowed", A.asksMedia([u("show me pictures of cats"), a("Here they are."), u("more of them" + CLOCK)]) === true);
check("a yes after an answer about something else -> refused", A.asksMedia([u("what is a V8?"), a("A V8 is an engine with eight cylinders."), u("yes" + CLOCK)]) === false);
check("a long new question after an offer -> judged on its own words (refused)", A.asksMedia([u("cars?"), offer, u("no thanks, instead explain to me how a turbocharger works and why it makes a small engine feel so much stronger" + CLOCK)]) === false);
check("a plain chat -> refused", A.asksMedia([u("what is the capital of France" + CLOCK)]) === false);
const why = A.refuse(A.TOOLS.web_download, { allowMedia: false, local: false });
check("the refusal says web_download IS available and what the user can say", /only done/.test(why) && /web_download IS available/.test(why) && /download them/.test(why), why);
const note = A.systemNote(A.TOOLS);
check("the tool notes: never say downloads are not available; pictures / videos -> web_media_search (not web_search)", /never tell the user downloads are not available/.test(note) && /web_media_search \(not web_search\)/.test(note));
(async () => {
  let got = null;
  const tools = { web_download: { risk: "media", about: "download", args: { url: "u" }, run: async (args, ctx) => { got = args.url; ctx.files.push({ name: "a.jpg", kind: "image", size: 2048 }); return { n: 1, kind: "image", name: "a.jpg", size: 2048 }; } } };
  let step = 0;
  const complete = async () => (++step === 1 ? { ok: true, text: '<tool>{"name": "web_download", "url": "https://example.org/a.jpg"}</tool>' } : { ok: true, text: "Downloaded it." });
  const out = await A.run(null, { tools, complete, messages: [{ role: "system", content: "chat" }, u("find red sports cars"), offer, u("yes" + CLOCK)] });
  check("a whole turn: the user's yes -> web_download runs, the file listed under the answer", got === "https://example.org/a.jpg" && /Downloaded to web\/downloads/.test(out.text) && /a\.jpg \(image/.test(out.text), { got, text: out.text });
  const src = fs.readFileSync(path.join(__dirname, "..", "lib", "llmAgent.js"), "utf8");
  check("wiring: the turn's allowMedia comes from asksMedia(msgs)", /allowMedia: o\.allowMedia != null \? !!o\.allowMedia : asksMedia\(msgs\)/.test(src));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
