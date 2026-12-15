/* static/mapsset.js — 3.395.0: Settings ▸ General ▸ 🗺 Maps (window.H3MapsSet, lib/maps.js via routes/maps.js).
 * Tim (15 Dec, verbatim): "can we give same access to google maps and my location from pc or phone when remote to find distance, best
 * route etc. bus timetables etc" - his answers: always a 🗺 Google Maps link; with his Google Routes API key (off by default) the
 * character gives the distance, time and bus legs itself; "my location" = the phone's GPS when he asks from the phone, else these
 * addresses. The key is kept encrypted (settings/keys.json) and never sent back to the page - only its last 4 letters. */
(function (root) {
  "use strict";
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status); return j; };
  const HTML = `<label class="f" style="margin-top:14px">🗺 Maps - routes, distances and buses for characters that may use the internet</label>
    <div class="grid3" style="align-items:end;margin-top:4px">
      <div style="grid-column:1/4"><input id="s_mapHome" spellcheck="false" autocomplete="off" aria-label="Home address" placeholder="Home address - \\"home\\" for Sam (a PC has no GPS), e.g. 12 Example St, Ainslie ACT 2602"></div></div>
    <div class="grid3" style="align-items:end;margin-top:4px">
      <div style="grid-column:1/4"><input id="s_mapWork" spellcheck="false" autocomplete="off" aria-label="Work address" placeholder="Work address - \\"work\\" for Sam"></div></div>
    <div class="rowbtns" style="align-items:center;margin-top:6px"><label class="chk" style="margin:0"><input type="checkbox" id="s_mapGoogle"> Use the Google Routes API</label>
      <span class="hint" style="flex:1">off until you tick it - with your key Sam says the distance, time and bus legs herself; without it she gives a 🗺 Google Maps link</span></div>
    <div class="grid3" style="align-items:end;margin-top:4px" id="s_mapKeyRow">
      <div style="grid-column:1/3"><input type="password" id="s_mapKey" spellcheck="false" autocomplete="off" aria-label="Google Routes API key" placeholder="Google Routes API key (console.cloud.google.com → APIs & Services → Credentials)"></div>
      <div><button class="ghost" id="s_mapTest" type="button" style="width:100%">Test</button></div></div>
    <div class="rowbtns" style="margin-top:6px;align-items:center"><span id="s_mapStatus" class="hint" style="flex:1"></span></div>
    <div class="rowbtns" style="margin-top:6px;align-items:center"><label style="margin:0">Map in bitGen <select id="s_mapEngine"><option value="osm">OpenStreetMap - free, no key</option><option value="google">Google - your key (Maps JavaScript API)</option></select></label>
      <span class="hint" style="flex:1">the 📱 Phone docker's map (3.398.0). Google: turn on the Maps JavaScript API for the same key - 10,000 map loads a month free, then US$7 / 1,000</span></div>
    <div class="rowbtns" style="margin-top:4px;align-items:center"><span id="s_mapUse" class="hint" style="flex:1"></span></div>
    <p class="hint help" style="margin-top:4px">A character with <b>🌐 Can search the web</b> (Sam by default) can work out a route: "how far is the airport from
      home?", "best way to work by bus at 8?", "when's the next bus into Civic?". It always gives a <b>🗺 Open in Google Maps</b> button (the
      Maps app on the phone - no key). With the <b>Google Routes API</b> ticked and your key, it also gets the distance, the time and the bus /
      light rail legs (line, stop, departure time) from Google - Google gives 10,000 route lookups a month free (checked Dec 2026), then
      charges per 1,000; it needs a Google Cloud project with billing and the Routes API enabled - set a budget alert there. Where you are:
      your phone's position when you ask from the bitGen app (📍 on - it goes with that one question and is never saved), else the home
      address above. The addresses and the phone's position go to Google only when a route is looked up; the key goes only to Google.</p>`;
  function status(t, ok) { const s = $("s_mapStatus"); if (s) { s.textContent = t; s.style.color = ok == null ? "" : ok ? "#7c7" : "#e66"; } }
  async function fill() {
    try {
      const v = await api("/api/maps/settings");
      if (doc.activeElement !== $("s_mapHome")) $("s_mapHome").value = v.home || "";
      if (doc.activeElement !== $("s_mapWork")) $("s_mapWork").value = v.work || "";
      if ($("s_mapEngine")) $("s_mapEngine").value = v.engine || "osm";
      usage();
      $("s_mapGoogle").checked = !!v.google.on; $("s_mapKeyRow").style.opacity = v.google.on ? "1" : ".55";
      if (doc.activeElement !== $("s_mapKey")) $("s_mapKey").value = "";   // the placeholder always says what is saved (also while the box has focus)
      $("s_mapKey").placeholder = v.google.hasKey ? `key saved (…${v.google.tail}) - type to replace it` : "Google Routes API key (console.cloud.google.com → APIs & Services → Credentials)";
      status(v.google.on && v.google.hasKey ? "routes: Google Routes API (distance, time, bus legs) + a Google Maps link" : v.google.on ? "the Google Routes API is ticked but has no key yet - links only" : "routes: a Google Maps link only (no key)");
    } catch (e) { status("✗ " + e.message, false); }
  }
  /** 3.398.0: what Google cost this month (lib/googleUsage.js - bitGen's own count; 💲 Costs has the details) */
  async function usage() {
    try {
      const u = await api("/api/maps/usage"), s = {}; u.skus.forEach((x) => { s[x.sku] = x; });
      $("s_mapUse").textContent = `Google this month (${u.month}): ${s.routes.calls} route lookup${s.routes.calls === 1 ? "" : "s"} (${s.routes.freeLeft.toLocaleString("en-AU")} free left) · ${s.dynmap.calls} map load${s.dynmap.calls === 1 ? "" : "s"} (${s.dynmap.freeLeft.toLocaleString("en-AU")} free left) · US$${u.usd.toFixed(2)} - 💲 Costs ▸ Google Maps Platform lists every call`;
    } catch (e) { /* fine */ }
  }
  async function save(b) { try { await api("/api/maps/settings", b); await fill(); } catch (e) { status("✗ " + e.message, false); } }
  async function test() {
    const v = $("s_mapKey").value.trim(); if (v) { await save({ googleKey: v }); $("s_mapKey").value = ""; }
    status("asking Google…");
    try { const r = await api("/api/maps/test", {}); status("✓ " + r.summary, true); } catch (e) { status("✗ " + e.message, false); }
  }
  function wire() {
    const host = $("s_maps"); if (!host || host.dataset.wired) return; host.dataset.wired = "1";
    host.innerHTML = HTML;
    $("s_mapHome").addEventListener("change", () => save({ home: $("s_mapHome").value.trim() }));
    $("s_mapWork").addEventListener("change", () => save({ work: $("s_mapWork").value.trim() }));
    $("s_mapGoogle").onchange = (e) => save({ googleOn: e.target.checked });
    $("s_mapEngine").onchange = (e) => save({ engine: e.target.value });
    let t = null;
    $("s_mapKey").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { const v = $("s_mapKey").value.trim(); if (v) save({ googleKey: v }).then(() => { $("s_mapKey").value = ""; }); }, 700); });
    $("s_mapTest").onclick = test;
    const os = $("openSettings"); if (os) os.addEventListener("click", () => setTimeout(fill, 60));
    fill();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.H3MapsSet = { fill, save, test, usage };
})(typeof window !== "undefined" ? window : globalThis);
