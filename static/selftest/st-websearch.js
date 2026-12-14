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
  ST.manual("3.375.0", "ws-cfx-real", "installs a browser (a few hundred MB) and searches the real web - press ⬇ Install the real browser, pick When blocked, then ask the chat (🌐 on) something; when an engine or a site says 403 the answer's sources say 🦊 real browser");
})();
