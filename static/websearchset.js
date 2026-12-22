/* static/websearchset.js — 2.885.0: Settings ▸ General ▸ 🌐 Web search for the LLM (window.H3WebSearchSet).
 * ☐ Brave Search (off until ticked) + its API key (kept encrypted, never sent back to the page - only its last 4 letters),
 * an optional SearXNG server address, ✓ Test; Wikipedia's own search when neither is set. The prompt docker's 🌐 turns it on
 * for the chat (ext/promptdock/ptweb.js). The safety line says what the web tools can and cannot do.
 * Tim (verbatim): "add brave but put in in settings-general tab with a checkbox , it will be off by default and user can
 * select it and enter an api key. can we have security filters in place so no malicious scripts can be run"
 * 3.375.0 (Tim: "bitgen keeps getting 403 error, can we add this as an option in the settings-general tab?"): 🦊 Real browser - Off /
 * When blocked / Always, type like a person, show it, ⬇ Install the real browser (Camoufox), Test */
(function (root) {
  "use strict";
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status); return j; };
  const NAMES = { camoufox: "the 🦊 real browser", brave: "Brave Search", searxng: "SearXNG", wikipedia: "Wikipedia only (built in, no key) - install SearXNG for the whole web" };
  const HTML = `<label class="f" style="margin-top:14px">🌐 Web search for the LLM</label>
    <div class="rowbtns" style="align-items:center"><label class="chk" style="margin:0"><input type="checkbox" id="s_wsBrave"> Use Brave Search</label>
      <span class="hint" style="flex:1">off until you tick it - needs your Brave Search API key</span></div>
    <div class="grid3" style="align-items:end;margin-top:4px" id="s_wsKeyRow">
      <div style="grid-column:1/3"><input type="password" id="s_wsKey" spellcheck="false" autocomplete="off" aria-label="Brave Search API key" placeholder="Brave Search API key (api-dashboard.search.brave.com → API Keys)"></div>
      <div><button class="ghost" id="s_wsTestBrave" type="button" style="width:100%">Test Brave</button></div></div>
    <div class="grid3" style="align-items:end;margin-top:6px">
      <div style="grid-column:1/3"><input id="s_wsSearx" spellcheck="false" autocomplete="off" aria-label="SearXNG server address" placeholder="SearXNG server address (optional), e.g. http://127.0.0.1:8888"></div>
      <div><button class="ghost" id="s_wsTestSearx" type="button" style="width:100%">Test SearXNG</button></div></div>
    <div class="rowbtns" style="margin-top:6px;align-items:center"><button class="ghost" id="s_wsSxInstall" type="button" title="SearXNG asks many search engines at once - free, no key, runs on this computer (127.0.0.1 only). About 100 MB.">⬇ Install SearXNG here (free, no key)</button>
      <button class="ghost" id="s_wsSxStart" type="button" style="display:none">▶ Start</button><span id="s_wsSx" class="hint" style="flex:1"></span></div>
    <pre id="s_wsSxLog" class="mono" style="display:none;max-height:110px;overflow:auto;font-size:11px;margin:4px 0;white-space:pre-wrap"></pre>
    <div class="rowbtns" style="margin-top:8px;align-items:center"><span title="Camoufox - a Firefox build that bitGen drives like a person. Used when a search engine or a site answers bitGen's plain requests with 403 Forbidden or a CAPTCHA.">🦊 Real browser</span>
      <select id="s_wsCfx" style="flex:none;width:auto" title="Off · When blocked: only when a search engine or a page says 403 / too many requests / shows a CAPTCHA · Always: every search and page read goes through it (slower)">
        <option value="off">Off</option><option value="blocked">When blocked (403 / CAPTCHA)</option><option value="always">Always</option></select>
      <label class="chk" style="margin:0" title="Type the search into the engine's own page at 43-51 words a minute and scroll, like a person - slower (about 15 s a search)"><input type="checkbox" id="s_wsCfxHuman"> type like a person</label>
      <label class="chk" style="margin:0" title="Show the browser window while it works (off: hidden)"><input type="checkbox" id="s_wsCfxShow"> show it</label>
      <button class="ghost" id="s_wsCfxInstall" type="button" title="Camoufox from PyPI and its browser - a few hundred MB, once, in bitGen's own folder">⬇ Install the real browser</button>
      <button class="ghost" id="s_wsCfxTest" type="button" style="display:none">Test</button></div>
    <div class="rowbtns" style="align-items:center"><span id="s_wsCfxSt" class="hint" style="flex:1"></span></div>
    <pre id="s_wsCfxLog" class="mono" style="display:none;max-height:110px;overflow:auto;font-size:11px;margin:4px 0;white-space:pre-wrap"></pre>
    <div class="rowbtns" style="margin-top:6px;align-items:center"><span>Safe search</span><select id="s_wsSafe" style="flex:none;width:auto" title="The search engines' own filter on adult results (Brave, SearXNG). The security filters - nothing downloaded to run, never this computer or your network - always stay on.">
      <option value="0">Off</option><option value="1">Moderate</option><option value="2">Strict</option></select><span class="hint" style="flex:1">the engines' adult-content filter - Off: adult pictures and pages can come back too (3.377.0)</span></div>
    <div class="rowbtns" style="margin-top:6px;align-items:center"><span id="s_wsStatus" class="hint" style="flex:1"></span></div>
    <p class="hint help" style="margin-top:4px">With <b>🌐</b> on in the prompt docker the chat's LLM searches the web and reads pages before it answers, with
      its sources listed. It uses Brave Search when ticked here, else your SearXNG server (its settings.yml must allow the json format),
      else bitGen's own SearXNG (⬇ Install SearXNG here - many search engines at once, free, on this computer), else Wikipedia's own search.
      <b>🖼 Pictures and videos</b>: ask "show me pictures / a video of …" - the LLM finds them with SearXNG's picture / video search and
      downloads the best few into web/downloads; they show under its answer in the chat and in the Gallery (a video page such as YouTube
      is given as a link).
      <b>🦊 Real browser</b>: when an engine or a site answers with 403 / a CAPTCHA, the search (DuckDuckGo, Brave, Bing, Google in turn) or the
      page is done again in Camoufox, a real Firefox on this computer - slower, and some engines' terms do not allow automated searching. Brave bills searches after a free monthly allowance - see their site. The key is kept encrypted on
      this computer and sent only to Brave.<br><b>Safety:</b> the web tools only search and read pages as text. Nothing from the web is
      downloaded, installed or run; scripts are stripped from pages; addresses on this computer or your network are never fetched;
      program files and archives are refused; while web pages are in a turn no other tool can act.</p>`;
  function status(t, ok) { const s = $("s_wsStatus"); if (s) { s.textContent = t; s.style.color = ok == null ? "" : ok ? "#7c7" : "#e66"; } }
  async function fill() {
    try {
      const v = await api("/api/websearch/settings");
      if (v.camoufox) { $("s_wsCfx").value = v.camoufox.mode || "off"; $("s_wsCfxHuman").checked = !!v.camoufox.human; $("s_wsCfxShow").checked = !!v.camoufox.show; }
      $("s_wsBrave").checked = !!v.brave.on; $("s_wsSafe").value = String(v.safe == null ? 1 : v.safe); $("s_wsKeyRow").style.opacity = v.brave.on ? "1" : ".55";
      if (doc.activeElement !== $("s_wsKey")) { $("s_wsKey").value = ""; $("s_wsKey").placeholder = v.brave.hasKey ? `key saved (…${v.brave.tail}) - type to replace it` : "Brave Search API key (api-dashboard.search.brave.com → API Keys)"; }
      if (doc.activeElement !== $("s_wsSearx")) $("s_wsSearx").value = v.searxng.url || "";
      status("searching with: " + NAMES[v.engine] + (v.brave.on && !v.brave.hasKey ? " - Brave is ticked but has no key yet" : "") + (v.camoufox && v.camoufox.mode !== "off" ? (v.camoufox.installed ? (v.camoufox.mode === "always" ? " · 🦊 always through the real browser" : " · 🦊 the real browser when blocked") : " · 🦊 picked but not installed yet") : ""));
    } catch (e) { status("✗ " + e.message, false); }
  }
  // 3.375.0: 🦊 the real browser - its mode, install, state
  let cxTimer = null;
  async function cxPaint() {
    try {
      const v = await api("/api/websearch/camoufox"), busy = v.job && v.job.state === "running";
      $("s_wsCfxInstall").style.display = v.installed && !busy ? "none" : ""; $("s_wsCfxInstall").disabled = !!busy;
      $("s_wsCfxInstall").textContent = busy ? "⏳ installing the real browser…" : "⬇ Install the real browser";
      $("s_wsCfxTest").style.display = v.installed && !busy ? "" : "none";
      $("s_wsCfxSt").textContent = busy ? "installing Camoufox and its browser - several minutes" : v.installed ? "✓ the real browser (Camoufox) is installed" : v.job && v.job.state === "error" ? "✗ " + v.job.error : "not installed - ⬇ Install it to use it";
      const lg = $("s_wsCfxLog"); lg.style.display = busy || (v.job && v.job.state === "error") ? "" : "none"; lg.textContent = (window.H3Prog ? H3Prog.fold(v.log || []) : v.log || []).join("\n"); lg.scrollTop = lg.scrollHeight;
      if (busy) { clearTimeout(cxTimer); cxTimer = setTimeout(cxPaint, 1500); } else if (v.job && v.job.state === "done") fill();
    } catch (e) { $("s_wsCfxSt").textContent = "✗ " + e.message; }
  }
  async function save(b) { try { await api("/api/websearch/settings", b); await fill(); } catch (e) { status("✗ " + e.message, false); } }
  async function test(which) {
    status(`asking ${NAMES[which]}…`);
    try { const r = await api("/api/websearch/test", { which }); status(`✓ ${NAMES[r.engine] || NAMES[String(r.engine).split(":")[0]] + " (" + String(r.engine).split(":")[1] + ")"} answered - ${r.results} result(s)${r.first ? ": " + r.first : ""}`, true); }
    catch (e) { status("✗ " + e.message, false); }
  }
  // 2.886.0: 🔎 bitGen's own SearXNG - install, its state, start
  let sxTimer = null;
  async function sxPaint() {
    try {
      const v = await api("/api/websearch/searxng"), busy = v.job && v.job.state === "running";
      $("s_wsSxInstall").style.display = v.installed && !busy ? "none" : "";
      $("s_wsSxInstall").disabled = !!busy; $("s_wsSxInstall").textContent = busy ? "⏳ installing SearXNG…" : "⬇ Install SearXNG here (free, no key)";
      $("s_wsSxStart").style.display = v.installed && !v.running && !busy ? "" : "none";
      $("s_wsSx").textContent = busy ? "installing - a few minutes" : v.installed ? (v.running ? "✓ bitGen's SearXNG is running (" + v.url + ")" : "✓ installed - it starts when the chat searches") : v.job && v.job.state === "error" ? "✗ " + v.job.error : "not installed";
      const lg = $("s_wsSxLog"); lg.style.display = busy || (v.job && v.job.state === "error") ? "" : "none"; lg.textContent = (window.H3Prog ? H3Prog.fold(v.log || []) : v.log || []).join("\n"); lg.scrollTop = lg.scrollHeight;
      if (busy) { clearTimeout(sxTimer); sxTimer = setTimeout(sxPaint, 1500); } else if (v.job && v.job.state === "done") fill();
    } catch (e) { $("s_wsSx").textContent = "✗ " + e.message; }
  }
  function wire() {
    const host = $("s_websearch"); if (!host || host.dataset.wired) return; host.dataset.wired = "1";
    host.innerHTML = HTML;
    $("s_wsBrave").onchange = (e) => save({ braveOn: e.target.checked });
    $("s_wsSafe").onchange = (e) => save({ safe: +e.target.value });
    $("s_wsCfx").onchange = (e) => save({ cfxMode: e.target.value });
    $("s_wsCfxHuman").onchange = (e) => save({ cfxHuman: e.target.checked });
    $("s_wsCfxShow").onchange = (e) => save({ cfxShow: e.target.checked });
    $("s_wsCfxInstall").onclick = async () => { try { await api("/api/websearch/camoufox/install", {}); } catch (e) { status("✗ " + e.message, false); } cxPaint(); };
    $("s_wsCfxTest").onclick = () => test("camoufox");
    let t = null;
    $("s_wsKey").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { const v = $("s_wsKey").value.trim(); if (v) save({ braveKey: v }).then(() => { $("s_wsKey").value = ""; }); }, 700); });
    $("s_wsSearx").addEventListener("change", () => save({ searxngUrl: $("s_wsSearx").value.trim() }));
    $("s_wsTestBrave").onclick = async () => { const v = $("s_wsKey").value.trim(); if (v) await save({ braveKey: v }); $("s_wsKey").value = ""; test("brave"); };
    $("s_wsTestSearx").onclick = async () => { await save({ searxngUrl: $("s_wsSearx").value.trim() }); test("searxng"); };
    $("s_wsSxInstall").onclick = async () => { try { await api("/api/websearch/searxng/install", {}); } catch (e) { status("✗ " + e.message, false); } sxPaint(); };
    $("s_wsSxStart").onclick = async () => { $("s_wsSx").textContent = "starting…"; try { await api("/api/websearch/searxng/start", {}); } catch (e) { status("✗ " + e.message, false); } sxPaint(); fill(); };
    const os = $("openSettings"); if (os) os.addEventListener("click", () => setTimeout(() => { fill(); sxPaint(); cxPaint(); }, 60));
    fill(); sxPaint(); cxPaint();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.H3WebSearchSet = { fill, save, test, sxPaint, cxPaint };
})(typeof window !== "undefined" ? window : globalThis);
