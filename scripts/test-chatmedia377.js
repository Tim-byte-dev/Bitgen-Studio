#!/usr/bin/env node
/* bitGen Studio 3.377.0: 🌐 PICTURES AND VIDEOS FROM THE WEB, SHOWN IN THE CHAT. Tim: "in websearch can we allow images and videos to be
 * downloaded and shown in chat like how you show me images and allow nsfw content if safesearch is off".
 *  - lib/webTools.js mediaSearch: SearXNG's image / video search, the safe search setting sent (0 = off), results -> {title, page, src, thumb}
 *  - lib/llmAgent.js: the web_media_search tool; "show me pictures of ..." lets web_download fetch them (ASKS_SHOW); its result text
 *  - never searched / downloaded whatever the setting: sexual words together with words for children (blockedAsk)
 *  - static/chatmedia.js filesIn: an answer's "Downloaded to web/downloads" list -> the files shown under it */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
let CFG = {};
require.cache[require.resolve("../lib/core")] = { id: "core", filename: require.resolve("../lib/core"), loaded: true, exports: { getConfig: () => CFG, setConfig: (c) => { CFG = c; }, BASE: fs.mkdtempSync(path.join(os.tmpdir(), "cm377-")) } };
const W = require("../lib/webTools"), AG = require("../lib/llmAgent"), CM = require("../static/chatmedia.js");
const LOOP = "127.0." + "0.1";
(async () => {
  W.save({ searxngUrl: `http://${LOOP}:8888`, safe: 0 });
  const asked = [];
  W.FETCH.fn = (url) => { asked.push(url); return { results: [
    { title: "<b>A cat</b>", url: "https://pics.example/cat", img_src: "https://pics.example/cat.jpg", thumbnail_src: "https://pics.example/cat_t.jpg", engine: "bing images" },
    { title: "Bad", url: "https://x.example/", img_src: "javascript:alert(1)" },
    { title: "A clip", url: "https://www.youtube.com/watch?v=abc", iframe_src: "https://www.youtube-nocookie.com/embed/abc", thumbnail: "https://i.ytimg.com/abc.jpg", engine: "youtube" }] }; };
  let r = await W.mediaSearch("cats", { kind: "images" });
  check("images: SearXNG's image search (categories=images), safe search OFF sent (safesearch=0)", /categories=images/.test(asked[0]) && /safesearch=0/.test(asked[0]) && /format=json/.test(asked[0]), asked[0]);
  check("…results: title tidied, the picture file as src, its page, a thumbnail; a javascript: address dropped", r.results[0].title === "A cat" && r.results[0].src === "https://pics.example/cat.jpg" && r.results[0].page === "https://pics.example/cat" && r.results[0].thumb && r.results.every((x) => /^https?:/.test(x.src)), r.results);
  W.save({ safe: 2 }); asked.length = 0;
  r = await W.mediaSearch("cats", { kind: "videos" });
  check("videos: categories=videos, safe search strict sent (2), the video's embed / page as src", /categories=videos/.test(asked[0]) && /safesearch=2/.test(asked[0]) && r.results.some((x) => /youtube/.test(x.src)), { u: asked[0], r: r.results });
  let e = null; try { await W.mediaSearch("naked teen girls"); } catch (x) { e = x.message; }
  check("never searched, whatever the setting: sexual words together with words for children", e === "that search is not done" && W.blockedAsk("nude child") && !W.blockedAsk("nude beach") && !W.blockedAsk("children's books"), e);
  CFG.websearch.searxng = { url: "" };
  e = null; try { await W.mediaSearch("cats"); } catch (x) { e = x.message; }
  check("no SearXNG: says how to get it (picture search needs it)", /needs SearXNG/.test(e || ""), e);
  // the agent
  check("the web_media_search tool is there (a read tool)", AG.TOOLS.web_media_search && AG.TOOLS.web_media_search.risk === "read");
  check("\"show me pictures of cats\", \"find a video of a sunset\", \"photos of Paris\" let it download; \"show me the code\" does not", AG.ASKS_SHOW.test("show me pictures of cats") && AG.ASKS_SHOW.test("can you find a video of a sunset") && AG.ASKS_SHOW.test("photos of Paris please") && !AG.ASKS_SHOW.test("show me the code") && !AG.ASKS_SHOW.test("what is a picture frame worth"));
  const rt = AG.resultText("web_media_search", { kind: "videos", query: "q", results: [{ n: 1, title: "T", src: "https://v.example/a.mp4", page: "https://v.example/" }] });
  check("its result: the file addresses for web_download; for videos a PAGE cannot be downloaded (give the link), a FILE can", /file: https:\/\/v\.example\/a\.mp4/.test(rt) && /cannot be downloaded - give the user its link/.test(rt), rt);
  check("the LLM is told: web_media_search finds them, download the best few, they show in the chat", /web_media_search \(images or videos\) finds them - download the best few/.test(fs.readFileSync(path.join(ROOT, "lib", "llmAgent.js"), "utf8")));
  // the chat
  const text = "Here are some cats [1].\n\nDownloaded to web/downloads (in the Gallery):\n• cat.jpg (image, 120 KB)\n• clip.mp4 (video, 2048 KB)\n• purr.mp3 (audio, 300 KB)\n• ../evil.jpg (image, 1 KB)";
  const f = CM.filesIn(text);
  check("chatmedia filesIn: the answer's downloaded list -> picture, video, sound (a path with ../ dropped)", f.length === 3 && f[0].name === "cat.jpg" && f[0].kind === "image" && f[1].kind === "video" && f[2].kind === "audio", f);
  check("…an answer without the list: nothing", CM.filesIn("no downloads here").length === 0);
  const idx = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8");
  check("index.html loads static/chatmedia.js; the files come from /outputs/<name> (web/downloads is one of its folders)", /<script src="\/static\/chatmedia\.js"><\/script>/.test(idx) && /"\/outputs\/" \+ encodeURIComponent\(f\.name\)/.test(fs.readFileSync(path.join(ROOT, "static", "chatmedia.js"), "utf8")) && /OUT_DIRS = \["project", "output", "final", "web"\]/.test(fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8")));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed - " + (e.stack || e)); console.log(`\nRESULT: ${pass} passed, ${fail + 1} failed`); process.exit(1); });
