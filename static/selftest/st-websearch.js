/* bitGen Studio — static/selftest/st-websearch.js (3.375.0): 🔬 the self-test's script for 🦊 the real browser in Settings ▸ General ▸
 * 🌐 Web search (Tim: "bitgen keeps getting 403 error, can we add this as an option in the settings-general tab?"). Nothing is installed
 * or searched - the row is read, a choice saved and read back from the server, and the setting put back as it was. The real install
 * and a search an engine refuses are done by hand (ws-cfx-real). Registered with window.H3SelfTest. */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  const $ = (i) => document.getElementById(i);
  const get = () => fetch("/api/websearch/settings").then((r) => r.json());
  const post = (b) => fetch("/api/websearch/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then((r) => r.json());
  ST.register({ version: "3.375.0", id: "ws-cfx-setting", feature: "🌐 Web search for the LLM", needs: [], async run(t) {
    if (!$("s_wsCfx") || !window.H3WebSearchSet) t.skip("Settings ▸ General's web search (websearchset.js 3.375.0) is not loaded");
    const was = await get(), w = was.camoufox || { mode: "off", human: false, show: false };
    t.after(async () => { try { await post({ cfxMode: w.mode, cfxHuman: w.human, cfxShow: w.show }); await window.H3WebSearchSet.fill(); } catch (e) { /* fine */ } });
    const opts = [...document.querySelectorAll("#s_wsCfx option")].map((o) => o.value);
    t.check("Settings ▸ General ▸ 🌐 Web search has 🦊 Real browser: Off / When blocked / Always, type like a person, show it", JSON.stringify(opts) === '["off","blocked","always"]' && !!$("s_wsCfxHuman") && !!$("s_wsCfxShow"), opts);
    $("s_wsCfx").value = "blocked"; $("s_wsCfx").dispatchEvent(new Event("change"));
    $("s_wsCfxHuman").checked = true; $("s_wsCfxHuman").dispatchEvent(new Event("change"));
    await t.sleep(700);
    const v = await get();
    t.check("When blocked + type like a person: saved by the server", v.camoufox && v.camoufox.mode === "blocked" && v.camoufox.human === true, v.camoufox);
    t.log(v.camoufox && v.camoufox.installed ? "the real browser is installed on this computer" : "the real browser is not installed here (⬇ Install the real browser - a few hundred MB)");
    t.check("the status line says what it will do (🦊 when blocked, or picked but not installed yet)", /🦊/.test(($("s_wsStatus") || {}).textContent || ""), ($("s_wsStatus") || {}).textContent);
    await t.shot("Settings ▸ General ▸ 🌐 Web search", "window");
  } });
  ST.register({ version: "3.377.0", id: "ws-media-chat", feature: "🖼 Pictures and videos from the web in the chat", needs: [], async run(t) {
    if (!window.H3ChatMedia || typeof window.chatAdd !== "function" || !$("chatlog")) t.skip("the chat (chatmedia.js 3.377.0) is not here");
    const mine = [];
    t.after(() => { for (const el of mine) try { el.remove(); } catch (e) { /* gone */ } });
    window.chatAdd("assistant", "🔬 self-test: an answer that downloaded three files.\n\nDownloaded to web/downloads (in the Gallery):\n• st377-a.jpg (image, 10 KB)\n• st377-b.mp4 (video, 900 KB)\n• st377-c.mp3 (audio, 40 KB)");
    await t.sleep(400);
    const el = [...document.querySelectorAll("#chatlog .cm.assistant")].pop(); mine.push(el);
    const box = el && el.querySelector(".chatmedia");
    t.check("the answer shows its downloads under it: a picture, a video player, a sound player (served from /outputs/<name>)", !!box && !!box.querySelector('img[src="/outputs/st377-a.jpg"]') && !!box.querySelector("video[controls]") && !!box.querySelector("audio[controls]"));
    t.log("the test's message is taken out of the chat after (it was never saved)");
    t.check("H3ChatMedia.filesIn reads the list (3 files, ../ paths refused)", window.H3ChatMedia.filesIn("x\nDownloaded to web/downloads (in the Gallery):\n• a.png (image, 1 KB)\n• ../b.png (image, 1 KB)").length === 1);
  } });
  ST.manual("3.379.4", "ws-gallery", "needs your LLM and the real web - with 🌐 on, ask \"download the pictures from <a gallery / album page>\" (or \"find red sports cars\" and let it find one): its pictures download in one go (🖼 downloading the gallery at … on the line) and show under the answer; a gallery it cannot read comes back as a link you can click (scripts/test-gallery3794*.js check it with a stand-in site)");
  ST.manual("3.379.4", "chat-links", "web addresses in any chat answer are links - click one: it opens in your browser (scripts/test-gallery3794-ui.js checks it)");
  ST.manual("3.379.3", "ws-stop", "needs a chat turn that is searching - press ⏹ Stop on its \"…thinking\" line: the answer comes at once with what was found (scripts/test-websearch3793-ui.js checks the button with a stand-in turn)");
  ST.manual("3.379.3", "ws-find-thing", "needs your LLM and the real web - with 🌐 on, ask \"find a red sportscar\" (no word picture / photo): up to 4 pictures download and show under the answer; while it works, the \"…thinking\" line has ⏹ Stop - press it once on a longer search: the answer comes at once with what was found (scripts/test-websearch3793*.js check it with stand-ins)");
  ST.manual("3.379.1", "ws-qwen-xml-call", "needs your Qwen model and the real web - with 🌐 on, ask \"find a picture of a red sportscar\": the search runs (a 🌐 step line) and the pictures show under the answer, never a <function=…> block as the answer (lib/llmAgent.js - its own test is scripts/test-toolcall3791.js)");
  ST.manual("3.378.2", "ws-media-browser", "needs your LLM and the real web - with 🌐 on, ask \"find a picture of a red sports car\": the picture shows under the answer; if a site still refuses, a \"Not downloaded\" list under the answer names the address and the reason (send that to Claude)");
  ST.manual("3.378.1", "ws-media-yes", "needs your LLM and the real web - with 🌐 on, ask \"find pictures of red sports cars\"; when it offers to download them, answer just \"yes\": the pictures come under the next answer (it used to say there was no download tool)");
  ST.manual("3.377.0", "ws-media-real", "searches the real web and downloads pictures - with 🌐 on, ask \"show me pictures of red sports cars\": a few pictures appear under the answer and in the Gallery; Safe search Off lets adult results through");
  ST.manual("3.375.0", "ws-cfx-real", "installs a browser (a few hundred MB) and searches the real web - press ⬇ Install the real browser, pick When blocked, then ask the chat (🌐 on) something; when an engine or a site says 403 the answer's sources say 🦊 real browser");
})();
