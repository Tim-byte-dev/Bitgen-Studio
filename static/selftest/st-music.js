/* bitGen Studio — static/selftest/st-music.js (3.366.0): 🔬 the self-test's scripts for 🎵 ACE Music V1 Flash on audio.cpp. Generate is
 * pressed for real, but the song request itself is answered here ("not sent") - a self-test never starts a song on your graphics card.
 * Registered with window.H3SelfTest (static/selftest.js). */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  const F = "🎵 ACE Music V1 Flash renders on audio.cpp from the Music docker";
  ST.register({ version: "3.366.0", id: "aceflash-generate", feature: F, needs: ["the Music docker"], async run(t) {
    if (typeof window.startMusicJob !== "function" || !window.H3MuAudiocpp) t.skip("the Music docker is not loaded");
    const styles = ((await t.json("/api/styles?kind=music")).styles || []), ace = styles.find((s) => s.arch === "ace-music-v1-flash");
    if (!ace) t.skip("no ACE Music V1 Flash style in this studio (Settings ▸ Audio ▸ Music styles)");
    const calls = { comfy: 0, preflight: 0, refused: [], sent: [] };
    t.stub(window, "ensureComfyReady", async () => { calls.comfy++; return false; });
    t.stub(window, "comfyPreflight", async () => { calls.preflight++; return null; });
    t.stub(window, "showRefusal", (title, text) => { calls.refused.push(title + " | " + text); });
    t.stub(window, "alert", () => {});
    const realFetch = window.fetch;
    t.stub(window, "fetch", (u, o) => { if (/\/api\/genmusic$/.test(String(u))) { calls.sent.push(JSON.parse((o && o.body) || "{}")); return Promise.resolve(new Response(JSON.stringify({ error: "self-test: not sent" }), { status: 400, headers: { "Content-Type": "application/json" } })); } return realFetch(u, o); });
    const sel = document.getElementById("musicSel"), was = sel ? sel.value : "";
    t.after(() => { if (sel) sel.value = was; });
    if (sel && ![...sel.options].some((o) => o.value === ace.id)) { const o = document.createElement("option"); o.value = ace.id; o.textContent = ace.name; sel.appendChild(o); t.after(() => o.remove()); }
    if (sel) sel.value = ace.id;
    t.log("Generate Music with \"" + ace.name + "\" (its model " + ace.model + ") - the request answered here, not sent");
    await window.startMusicJob("[Verse]\nla la la");
    t.check("ComfyUI is not started for it", calls.comfy === 0, calls.comfy);
    t.check("its GGUF is not checked against ComfyUI's model lists (no \"will be refused by ComfyUI\")", calls.preflight === 0 && calls.refused.length === 0, calls.refused);
    t.check("the song request goes to /api/genmusic with the style and the lyrics", calls.sent.length === 1 && calls.sent[0].style_id === ace.id && /la la la/.test(calls.sent[0].prompt), calls.sent);
    const add = ((await t.json("/api/addons")).addons || []).find((a) => a.id === "acemusic");
    t.log("the add-on: " + (add ? (add.installed ? "ready" : "not ready - " + (add.note || "").slice(0, 160)) : "not listed"));
  } });
  ST.manual("3.379.2", "chat-song-to-music", "needs your LLM - in the Prompt docker chat (💻 on or off) ask \"write a song about rain on a tin roof\": the Music docker opens on its Song tab with the Title, style caption, Lyrics and Length filled, and nothing new appears in the 💻 Code docker (scripts/test-song3792-ui.js checks it with a made-up reply)");
  ST.manual("3.370.1", "aceflash-wait-own", "asks GitHub for the add-on's real releases and depends on whether bitGen's build is out yet - press Install yourself and read the message");
  ST.manual("3.369.0", "audiocpp-own-build", "downloads bitGen's audio.cpp build (about 300 + 550 MB) - press Install yourself");
  ST.manual("3.369.0", "audiocpp-first-song", "renders a song on your graphics card - the self-test never starts GPU work");
  ST.manual("3.369.0", "audiocpp-release", "on GitHub - look at the bitGen repo's Releases");
  ST.manual("3.368.0", "aceflash-ready-made", "downloads audio.cpp's release (about 300 MB, then 550 MB of CUDA DLLs if it carries ACE Music) - press Install yourself");
  ST.manual("3.368.0", "aceflash-checked", "follows an Install that checked audio.cpp's release - look at the add-on's state line after one");
  ST.manual("3.368.0", "aceflash-comfy-gguf", "needs your own GGUF in a ComfyUI models folder - look at Settings ▸ Add-ons yourself");
  ST.manual("3.366.0", "aceflash-comfy-folder", "uses your own downloaded GGUF and the add-on's install (a build + downloads) - do it by hand");
  ST.manual("3.366.0", "aceflash-song", "renders a song on your graphics card - the self-test never starts GPU work; press Generate yourself");
})();
