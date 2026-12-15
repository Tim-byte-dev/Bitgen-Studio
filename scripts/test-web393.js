#!/usr/bin/env node
/* bitGen Studio 3.393.0 units: 🌐 SAM SEARCHES THE WEB (lib/characterMind.js talk through lib/llmAgent.js run with web_search + web_read
 * only) + the sites bitGen never reads (lib/webTools.js NO_ROBOTS: Coles, Woolworths, Grocerize - their terms forbid automated reading).
 * Tim (15 Dec, verbatim): "give sam the ability to search the web". The search engine and the page reads are stand-ins here (no network). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const W = require(path.join(ROOT, "lib", "webTools.js"));
const AG = require(path.join(ROOT, "lib", "llmAgent.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

// ---- the sites bitGen never reads
check("NO_ROBOTS: coles.com.au, woolworths.com.au, grocerize.com.au and their sub-domains; not a look-alike, not another site",
  W.noRobots("https://www.coles.com.au/on-special") === "Coles" && W.noRobots("https://shop.woolworths.com.au/x") === "Woolworths" && W.noRobots("https://grocerize.com.au/browse?s=milk") === "Grocerize"
  && W.noRobots("https://notcoles.com.au/") === "" && W.noRobots("https://www.aldi.com.au/") === "" && W.noRobots("not a url") === "");
let why = ""; try { W.checkUrl("https://www.coles.com.au/search/products?q=milk"); } catch (e) { why = e.message + " " + e.status; }
check("checkUrl refuses them (400 - so the 🦊 real browser is never tried either) and says to open it yourself", /Coles's terms do not allow automated reading/.test(why) && /open it yourself: https:\/\/www\.coles\.com\.au\/search\/products\?q=milk/.test(why) && / 400$/.test(why), why);
(async () => {
  let fetched = 0; W.HOOK.get = async () => { fetched++; return { status: 200, type: "text/html", body: Buffer.from("<title>x</title>hi"), url: "https://x" }; };
  let rr = ""; try { await W.read("https://www.woolworths.com.au/shop/productdetails/1"); } catch (e) { rr = e.message; }
  check("read() of a Woolworths page: refused before anything is fetched", /Woolworths's terms/.test(rr) && fetched === 0, { rr, fetched });
  let dl = ""; try { await W.download("https://www.grocerize.com.au/pic.jpg", require("os").tmpdir()); } catch (e) { dl = e.message; }
  check("…and no download from them either", /Grocerize's terms/.test(dl), dl);
  delete W.HOOK.get;
  // 3.393.1 (Tim: "we also have real browser on top of the searxng and brave"): with no Brave / SearXNG the hint names all three ways
  W.FETCH.fn = async () => ({ query: { search: [{ title: "Canberra Day", snippet: "x" }] } });
  const wk = await W.searchPlain("canberra day", { settings: { safe: 1, brave: { on: false, key: "" }, searxng: { url: "", local: false }, camoufox: { mode: "off", installed: false } } });
  W.FETCH.fn = null;
  check("Wikipedia only (no Brave / SearXNG): the hint names SearXNG, Brave AND the 🦊 real browser set to Always", wk.engine === "wikipedia" && /Install SearXNG/.test(wk.hint) && /tick Brave/.test(wk.hint) && /🦊 real browser to Always/.test(wk.hint), wk.hint);

  // ---- who searches
  check("webOn: an assistant (Sam) yes unless web: false; any other character only with web: true; a turn can turn it off",
    M.webOn({ assistant: true }, {}) && !M.webOn({ assistant: true, web: false }, {}) && !M.webOn({}, {}) && M.webOn({ web: true }, {}) && !M.webOn({ assistant: true }, { web: false }));
  const note = AG.systemNote({ web_search: AG.TOOLS.web_search, web_read: AG.TOOLS.web_read });
  check("the tool note for search + read alone never mentions downloads (the prompt docker's full set still does)", /web_search/.test(note) && /web_read/.test(note) && !/You CAN download|web_download|web_gallery/.test(note) && /never tell the user to run, download or install/.test(note) && /You CAN download/.test(AG.systemNote(AG.TOOLS)), note.slice(-400));

  // ---- Sam's turn through the tool loop (real llmAgent.run, stand-in model + stand-in search)
  const SAM = "Web393 Sam", PIR = "Web393 Pirate";
  const realSearch = W.search;
  try {
    Ch.writeProfile(Object.assign(Ch.blank(SAM), { name: SAM, persona: "You are Web393 Sam, Tim's assistant.", assistant: true, llm_file: "stand-in.gguf", bitgen: { speaksAs: "Sam" } }));
    Ch.writeProfile(Object.assign(Ch.blank(PIR), { name: PIR, persona: "a pirate", llm_file: "stand-in.gguf" }));
    const queries = []; W.search = async (q) => { queries.push(q); return { engine: "stand-in", query: q, results: [{ title: "ACT public holidays 2027", url: "https://www.cmtedd.act.gov.au/holidays", snippet: "Canberra Day is Monday 8 March 2027." }, { title: "Other", url: "https://example.com/o", snippet: "x" }] }; };
    const seen = []; let step = 0;
    const complete = async (o) => { seen.push(o); step++; return step === 1 ? { ok: true, text: '<tool>{"name": "web_search", "query": "Canberra Day 2027"}</tool>' } : { ok: true, text: "It's Monday 8 March next year (found on [1]) - want it in the calendar?" }; };
    const r = await M.talk({ BASE: ROOT }, { name: SAM, text: "when is canberra day next year?", now: new Date(2026, 11, 15, 10), complete, mailInbox: () => [] });
    const sys = seen[0].messages[0].content;
    check("Sam's turn: her system prompt says she can look things up (and that Coles / Woolworths / Grocerize pages cannot be read), with the tools - search + read only",
      /YOU CAN LOOK THINGS UP ON THE WEB/.test(sys) && /Coles', Woolworths' and Grocerize's pages cannot be read/.test(sys) && /"web_search"/.test(sys) && /"web_read"/.test(sys) && !/web_download|web_media_search|web_gallery|file_|app_/.test(sys), sys.slice(-900));
    check("…she searched (the model's own query) and answered from it, thinking off on every call", queries.join() === "Canberra Day 2027" && r.ok && r.reply === "It's Monday 8 March next year (found on [1]) - want it in the calendar?" && seen.every((o) => o.think === "low"), { queries, r });
    check("…her sources go back on their own ([1] the page she cited) - never pasted into her words", r.sources.length === 1 && r.sources[0].n === 1 && r.sources[0].url === "https://www.cmtedd.act.gov.au/holidays" && !/Sources:/.test(r.reply) && r.searched.length === 1 && r.searched[0].tool === "web_search", r);
    const day = fs.readdirSync(path.join(M.mindDir(SAM), "history")).map((f) => fs.readFileSync(path.join(M.mindDir(SAM), "history", f), "utf8")).join("\n");
    check("…and she remembers where it came from", /looked up on the web: \[1\] ACT public holidays 2027 https:\/\/www\.cmtedd\.act\.gov\.au\/holidays/.test(day));
    // a plain answer: no search, no sources
    step = 1; queries.length = 0;
    const r2 = await M.talk({ BASE: ROOT }, { name: SAM, text: "thanks!", now: new Date(2026, 11, 15, 10), complete, mailInbox: () => [] });
    check("a turn she needs no search for: no sources, no searched", r2.ok && !r2.sources.length && !r2.searched.length && queries.length === 0, r2);
    // a turn with web off
    seen.length = 0; step = 1;
    await M.talk({ BASE: ROOT }, { name: SAM, text: "hi", web: false, complete, mailInbox: () => [] });
    check("web: false for a turn - no tools in her prompt", !/YOU CAN LOOK THINGS UP/.test(seen[0].messages[0].content) && !/web_search/.test(seen[0].messages[0].content));
    // an ordinary character: no web
    seen.length = 0; step = 1;
    await M.talk({ BASE: ROOT }, { name: PIR, text: "ahoy", complete });
    check("an ordinary character is not given the web", !/web_search/.test(seen[0].messages[0].content));
    // only her thinking -> still the plain message (the loop keeps fromReasoning)
    const r3 = await M.talk({ BASE: ROOT }, { name: SAM, text: "you there?", complete: async () => ({ ok: true, text: "Tim asks, I should answer.", fromReasoning: true }), mailInbox: () => [] });
    check("only her thinking through the loop -> 'did not get to an answer', never shown as her words", !r3.ok && /did not get to an answer/.test(r3.error), r3);
    // she tries to read Coles: refused, she answers anyway
    step = 0; const res = [];
    const r4 = await M.talk({ BASE: ROOT }, { name: SAM, text: "is coffee on special at coles?", mailInbox: () => [], complete: async (o) => { step++; res.push(o.messages[o.messages.length - 1].content);
      return step === 1 ? { ok: true, text: '<tool>{"name": "web_read", "url": "https://www.coles.com.au/on-special"}</tool>' } : { ok: true, text: "I can't open Coles' site for you - tap 🔍 C on your list and it'll pop up in your browser." }; } });
    check("she tries to read a Coles page: the tool says Coles' terms do not allow it; she tells Tim to use 🔍", r4.ok && /Coles's terms do not allow automated reading/.test(res[1]) && /🔍/.test(r4.reply) && !r4.sources.length, { r4, said: res[1] });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  W.search = realSearch;
  for (const n of [SAM, PIR]) { try { Ch.remove(n); } catch (e) { /* gone */ } }

  // ---- the pages: sources under her answer
  const PA = require(path.join(ROOT, "ext", "promptdock", "ptassistant.js"));
  const h = PA.sourcesHtml([{ n: 1, title: "A <b>", url: "https://a.example/x" }, { n: 2, title: "bad", url: "javascript:alert(1)" }]);
  check("PC: sourcesHtml - 🌐 [1] Title links (escaped, open in the browser); a non-web address dropped; none = nothing",
    /🌐 <a href="https:\/\/a\.example\/x" target="_blank" rel="noopener" data-src="1"[^>]*>\[1\] A &lt;b&gt;<\/a><\/div>$/.test(h) && !/javascript/.test(h) && PA.sourcesHtml([]) === "", h);
  const QJ = rd("static", "quickchat.js"), IX = rd("static", "index.html"), PT = rd("ext", "promptdock", "pttalk.js"), SJ = rd("mobile", "www", "lib", "sam.js");
  check("wired: ✨ quick prompt (me.sources -> H3Assistant.sources), the chat docker's talk (pttalk passes sources, index.html shows them), the phone (me.sources -> sourcesEl, window.open)",
    /me\.sources = j\.sources/.test(QJ) && /root\.H3Assistant\.sources\(el, m\.sources\)/.test(QJ) && /sources: j\.sources \|\| \[\]/.test(PT) && /H3Assistant\.sources\(el, r\.sources\)/.test(IX)
    && /me\.sources = j\.sources \|\| \[\]/.test(SJ) && /sourcesEl\(m\.sources\)/.test(SJ) && /window\.open\(x\.url, "_blank"\)/.test(SJ));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
