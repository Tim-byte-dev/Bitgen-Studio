/* ext/envdock/envdock.js — 3.462.0 / 3.463.0: 🌍 ENVIRONMENTS (window.H3Env). Tim (19 Dec, verbatim): "add an environment docker, put the
 * button in the menu icon only docker ..." + "we will keep images and videos for each location in their own location folder in
 * root/environments/location name. the assets will go into a folder called root/assets/asset class ... kevins house will have sub
 * locations, lounge, bedroom, office, kitchen, backyard, front yard, front of house, rear of house etc, add those as fields to add pictures
 * easily - then add a create dataset button from the images, each field can add more pictures with description (kevins house - kitchen -
 * fridge doors open)" + "it would be good if bitgen could compose them from the reference images".
 *  - 📍 Locations · 🎒 Assets (by class) - routes/envLibrary.js -> lib/envLibrary.js (environments/<Location>/<Sub>/, assets/<Class>/<Asset>/).
 *  - A location: name, kind (its sub-locations come ready), description, 🏠 Home of (a character's home IS this location), then a FIELD per
 *    sub-location: its pictures / videos, each with a description ("fridge doors open"; 👁 the vision model writes one), its fixed
 *    assets, ✨ Build picture (the empty room + its fixed assets -> a new picture by the prompt docker's picture style, saved here),
 *    ＋ Add a sub-location, 🗂 Create dataset (a folder of the pictures + videos with a caption .txt each - for ai-toolkit).
 *  - An asset: name, class (movable classes - animals, vehicles, people, consumables - are never built in), description, pictures.
 *  - window.H3Env = {refresh, state, build(loc, sub)} · pure (Node: scripts/test-env463.js): filterOf, subOf, mediaHtml.
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cap = (t) => String(t || "").charAt(0).toUpperCase() + String(t || "").slice(1);
  /** the list for a tab, the class filter and the find box (pure) */
  function filterOf(S, tab, find, cls) {
    const f = String(find || "").toLowerCase().trim(), L = tab === "npc" ? S.npcs || [] : tab === "asset" ? (S.assets || []).filter((a) => !cls || a.cls === cls) : S.locations || [];
    return L.filter((e) => !f || (e.name + " " + (e.description || "") + " " + (e.cls || "")).toLowerCase().includes(f));
  }
  /** a card's line (pure): a location's parts and pictures; an asset's class and where it is */
  function subOf(e, S) {
    if (e.met) { const owns = (S.locations || []).filter((l) => l.owner === "npc:" + e.id).map((l) => l.name); return (owns.length ? "owns " + owns.join(", ") : "NPC") + (e.met.length ? " · met by " + [...new Set(e.met.map((m) => m.by).filter(Boolean))].join(", ") : ""); }   // 3.485.0
    if (!e.subs) {
      const at = []; for (const l of S.locations || []) for (const s of l.subs) if ((s.assets || []).includes(e.id)) at.push(l.name + " ▸ " + s.name);
      return cap(e.cls) + (S.movable && S.movable.includes(e.cls) ? " (movable)" : "") + " · " + (at.length ? at.slice(0, 2).join(", ") + (at.length > 2 ? " +" + (at.length - 2) : "") : "not placed yet");
    }
    const n = e.subs.reduce((k, s) => k + (s.media || []).length, 0);
    return `${cap(e.kind)} · ${e.subs.length} part${e.subs.length === 1 ? "" : "s"} · ${n} picture${n === 1 ? "" : "s"}`;
  }
  /** a strip of pictures / videos with their descriptions (pure) */
  function mediaHtml(list, q) {
    return (list || []).map((m) => {
      const u = "/api/env/file?" + q + "&file=" + encodeURIComponent(m.file);
      return `<div class="evdm" data-file="${esc(m.file)}">` + (m.type === "video" ? `<video src="${u}" muted preload="metadata"></video>` : `<img src="${u}" alt="">`)
        + (m.built ? `<span class="evdb" title="✨ built by bitGen from the room and its assets">✨</span>` : "")
        + (m.type === "image" ? `<button class="ghost pbtn evdlook" type="button" title="👁 Let the vision model describe it" style="left:2px">👁</button>` : "")
        + `<button class="ghost pbtn evdun" type="button" title="Remove this ${m.type === "video" ? "video" : "picture"}" style="right:2px">✕</button>`
        + `<input class="evddesc" type="text" value="${esc(m.desc || "")}" placeholder="what it shows - fridge doors open…" title="Its description - a character's shot picks the picture whose words fit"></div>`;
    }).join("");
  }
  const pure = { filterOf, subOf, mediaHtml };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  const st = { tab: "location", find: "", cls: "", sel: "", S: { locations: [], assets: [], kinds: [], classes: [], movable: [], homes: [] } };
  const pending = [];
  const note = (t) => { const n = $("evdNote"); if (n) n.textContent = t || ""; };
  async function api(url, body, form) {
    const r = await root.fetch(url, body || form ? { method: "POST", headers: form ? undefined : { "Content-Type": "application/json" }, body: form || JSON.stringify(body) } : undefined);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false) throw new Error(j.error || j.why || "HTTP " + r.status);
    if (j.locations) st.S = j;
    if (j.assigned && j.assigned.length) st.assigned = j.assigned;   // 3.484.0: named for a character -> theirs
    return j;
  }
  const loc = (id) => (st.S.locations || []).find((e) => e.id === id) || null, asset = (id) => (st.S.assets || []).find((e) => e.id === id) || null, npc = (id) => (st.S.npcs || []).find((e) => e.id === id) || null;
  async function refresh() { try { await api("/api/env"); } catch (e) { note("⚠ " + e.message); } paint(); }
  const run = async (fn, ok) => { st.assigned = null; try { await fn(); if (ok) note(ok + (st.assigned ? " · 🏠 " + st.assigned.join(", ") + " now (by its name - Belongs to changes it)" : "")); } catch (e) { note("⚠ " + e.message); } paint(); };

  /** 3.485.0 (Tim: "a dropdown of characters to the top of the location being added or edited, with list of names belongs to, add "public"
   *  for all character ownership, "unknown" for an unknown character"): 🌐 Public · ❓ Unknown · the characters · 👥 the NPCs · ＋ a new NPC */
  function ownerRow(l, homes, mine, byName) {
    const o = l.owner || "", N = st.S.npcs || [], isHome = ["house", "apartment"].includes(l.kind);
    const opt = (v, t) => `<option value="${esc(v)}"${v === o ? " selected" : ""}>${esc(t)}</option>`;
    let info = "";
    if (o === "public") info = "anyone can be there";
    else if (o === "unknown") info = "a character who meets the owner there names them - they join 👥 NPCs";
    else if (/^char:/.test(o)) info = isHome && mine.some((h) => "char:" + h.name === o) ? `🏠 ${o.slice(5)}'s home - "home" and its rooms in their shots` : isHome ? "" : `${o.slice(5)}'s ${l.kind}`;
    else if (/^npc:/.test(o)) { const n = N.find((x) => "npc:" + x.id === o); info = n ? `👥 ${n.name}${n.description ? " - " + n.description : ""}` : ""; }
    else if (byName.length) info = `🏠 ${byName.map((h) => h.name).join(", ")}'s by its name - pick them to make it sure`;
    else if (mine.length) info = `🏠 ${mine.map((h) => h.name).join(", ")}'s home`;
    return `<div class="evdrow evdowner" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:4px"><b>👤 Belongs to</b> <select id="evdOwner" aria-label="Belongs to" title="Who this place belongs to">`
      + opt("", "— not said") + opt("public", "🌐 Public - everyone's") + opt("unknown", "❓ Unknown - someone not met yet")
      + (homes.length ? `<optgroup label="Characters">${homes.map((h) => opt("char:" + h.name, h.name)).join("")}</optgroup>` : "")
      + (N.length ? `<optgroup label="👥 NPCs">${N.map((n) => opt("npc:" + n.id, n.name)).join("")}</optgroup>` : "")
      + `<option value="__newnpc">＋ a new NPC…</option></select> <span class="dim" style="font-size:11px">${esc(info)}</span></div>`;
  }
  async function setOwner(v) {
    const l = loc(st.sel); if (!l) return;
    if (v === "__newnpc") {
      const name = await root.H3Ask.text("＋ A new NPC", "Their name (the owner of " + l.name + "):", ""); if (!name || !String(name).trim()) { paint(); return; }
      const desc = await root.H3Ask.text("＋ A new NPC", "Who they are, how they look (one line - optional):", "");
      return run(async () => { const j = await api("/api/env/npc", { name: String(name).trim(), description: desc || "" }); await api("/api/env/do", { do: "owner", loc: l.id, owner: "npc:" + j.npc.id }); }, `👥 ${String(name).trim()} owns ${l.name}`);
    }
    const who = v === "public" ? "public" : v === "unknown" ? "the owner unknown" : /^char:/.test(v) ? v.slice(5) + "'s" : /^npc:/.test(v) ? ((npc(v.slice(4)) || {}).name || "an NPC") + "'s" : "not said";
    return run(() => api("/api/env/do", { do: "owner", loc: l.id, owner: v }), `👤 ${l.name}: ${who}`);
  }
  /** 👥 an NPC: name, who they are, the places they own, who has met them */
  function paintNpc(E, n) {
    if (!n) { E.innerHTML = `<div class="dim" style="padding:8px">👥 The people your characters meet - a location's owner when it was ❓ Unknown (its character names them when they meet), or ＋ New. Pick one on the left.</div>`; return; }
    const owns = (st.S.locations || []).filter((l) => l.owner === "npc:" + n.id);
    E.innerHTML = `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span style="font-size:20px">👥</span><input id="evdName" type="text" value="${esc(n.name)}" style="flex:1;min-width:140px;font-weight:600" aria-label="Name">`
      + `<button class="ghost gbtn" id="evdSave" type="button" title="Save the name and who they are">💾 Save</button><button class="ghost gbtn" id="evdPromote" type="button" title="↗ Make ${esc(n.name)} a full character - their own profile (who they are), these pictures as theirs, the places they own theirs; they leave the NPC list">↗ Full character</button><button class="ghost gbtn" id="evdDel" type="button" title="Delete the NPC - the places they own go back to ❓ Unknown">🗑</button></div>`
      + `<textarea id="evdNotes" rows="2" placeholder="who they are, how they look - a cheerful woman in her fifties, grey bob, green apron…" aria-label="Who they are">${esc(n.description || "")}</textarea>`
      + `<div class="evdpics" data-npc="${esc(n.id)}">${mediaHtml(n.media, "npc=" + encodeURIComponent(n.id))}<label class="ghost gbtn evdadd" title="Add pictures of them (PNG, JPEG, WebP) - the first rides a character's shot at their place when the shot names them">📷 Add…<input class="evdin" type="file" accept="image/png,image/jpeg,image/webp" multiple style="display:none"></label></div>`   // 3.486.0
      + `<div class="evdrow"><b>Owns</b> ${owns.length ? owns.map((l) => `<span class="envchip">📍 ${esc(l.name)}</span>`).join(" ") : '<span class="dim">nothing - 👤 Belongs to on a location</span>'}</div>`
      + `<div class="evdrow"><b>Met</b> ${(n.met || []).length ? n.met.map((m) => `<span class="envchip">${esc(m.by)}${m.where ? " at " + esc(m.where) : ""} <span class="dim">${esc(String(m.at || "").slice(0, 10))}</span></span>`).join(" ") : '<span class="dim">not yet</span>'}</div>`;
  }
  function paint() {
    for (const b of doc.querySelectorAll("#evdTabs [data-tab]")) b.classList.toggle("on", b.dataset.tab === st.tab);
    const cs = $("evdCls"); if (cs) { cs.style.display = st.tab === "asset" ? "" : "none"; const used = [...new Set((st.S.classes || []).concat((st.S.assets || []).map((a) => a.cls)))]; cs.innerHTML = `<option value="">every class</option>` + used.map((c) => `<option value="${esc(c)}"${c === st.cls ? " selected" : ""}>${esc(cap(c))}</option>`).join(""); }
    const L = $("evdList"); if (!L) return;
    const items = filterOf(st.S, st.tab, st.find, st.cls);
    L.innerHTML = items.length ? items.map((e) => {
      const m = e.subs ? e.subs.flatMap((s) => (s.media || []).filter((x) => x.type === "image").map((x) => ({ x, q: `loc=${encodeURIComponent(e.id)}&sub=${encodeURIComponent(s.id)}` })))[0] : (e.media || []).filter((x) => x.type === "image").map((x) => ({ x, q: `${e.met ? "npc" : "asset"}=${encodeURIComponent(e.id)}` }))[0];   // 3.486.0: an NPC's picture
      return `<div class="envcard${e.id === st.sel ? " on" : ""}" data-id="${esc(e.id)}" title="${esc(e.description || e.name)}">`
        + (m ? `<img src="/api/env/file?${m.q}&file=${encodeURIComponent(m.x.file)}" alt="">` : `<span class="noimg">${e.subs ? "📍" : e.met ? "👥" : "🎒"}</span>`)
        + `<div style="min-width:0"><div class="nm">${esc(e.name)}</div><div class="sub">${esc(subOf(e, st.S))}</div></div></div>`;
    }).join("") : `<div class="dim" style="padding:6px">No ${st.tab === "asset" ? "assets" : st.tab === "npc" ? "NPCs - a character adds the owner it meets at a place whose owner is ❓ Unknown, or ＋ New" : "locations"} yet${st.tab === "npc" ? "" : " - ＋ New"}.</div>`;
    paintEdit();
  }
  function assetOpts(skip) {
    const can = (st.S.assets || []).filter((a) => !skip.includes(a.id)), cls = [...new Set(can.map((a) => a.cls))];
    return cls.map((c) => `<optgroup label="${esc(cap(c))}${(st.S.movable || []).includes(c) ? " (movable - joins a shot when in view)" : ""}">${can.filter((a) => a.cls === c).map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join("")}</optgroup>`).join("");
  }
  function paintEdit() {
    const E = $("evdEdit"); if (!E) return;
    if (st.tab === "asset") return paintAsset(E, asset(st.sel));
    if (st.tab === "npc") return paintNpc(E, npc(st.sel));   // 3.485.0
    const l = loc(st.sel);
    if (!l) { E.innerHTML = `<div class="dim" style="padding:8px">Pick a location on the left, or ＋ New. Each location has its parts (kitchen, backyard …) - add their pictures with a description each, put the fixed assets in them and ✨ Build pictures with the assets in. A character there is shot with the picture that fits.</div>`; return; }
    const homes = (st.S.homes || []), mine = homes.filter((h) => h.home_location === l.id), byName = homes.filter((h) => h.named_home === l.id);   // 3.484.0
    E.innerHTML = ownerRow(l, homes, mine, byName) + `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span style="font-size:20px">📍</span>`
      + `<input id="evdName" type="text" value="${esc(l.name)}" style="flex:1;min-width:140px;font-weight:600" aria-label="Name">`
      + `<select id="evdKind" aria-label="Kind" title="What kind of place">${(st.S.kinds || []).map((k) => `<option value="${k}"${k === l.kind ? " selected" : ""}>${esc(cap(k))}</option>`).join("")}</select>`
      + `<button class="ghost gbtn" id="evdSave" type="button" title="Save the name, kind and description">💾 Save</button>`
      + `<button class="ghost gbtn" id="evdDel" type="button" title="Delete the location - its folder, pictures and videos">🗑</button></div>`
      + `<textarea id="evdNotes" rows="2" placeholder="what it is like - a weatherboard house in the hills, big windows, timber floors…" aria-label="Description">${esc(l.description || "")}</textarea>`
      + loraHtml(l)
      + l.subs.map((s) => {
        const q = `loc=${encodeURIComponent(l.id)}&sub=${encodeURIComponent(s.id)}`, th = (s.assets || []).map(asset).filter(Boolean);
        return `<div class="evdsub" data-sub="${esc(s.id)}"><div class="evdsubhd"><input class="evdsubname" type="text" value="${esc(s.name)}" aria-label="Part name">`
          + `<input class="evdsubdesc" type="text" value="${esc(s.description || "")}" placeholder="what this part is like…" aria-label="Part description" style="flex:1">`
          + `<button class="ghost gbtn evdbuild" type="button" title="✨ Build a picture: this part's empty picture + its fixed assets (not movable ones) -> a new picture by the prompt docker's picture style (an edit style that takes reference pictures works best), saved here">✨ Build</button>`
          + `<button class="ghost gbtn evdsubdel" type="button" title="Remove this part (its folder too)">🗑</button></div>`
          + `<div class="evdpics">${mediaHtml(s.media, q)}<label class="ghost gbtn evdadd" title="Add pictures or videos (PNG, JPEG, WebP, MP4, WebM, MOV)">📷 Add…<input class="evdin" type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime" multiple style="display:none"></label></div>`
          + panoHtml(s, q)
          + `<div class="envchips">${th.map((a) => `<span class="envchip${(st.S.movable || []).includes(a.cls) ? " mov" : ""}" data-id="${esc(a.id)}" title="${esc(cap(a.cls))}${(st.S.movable || []).includes(a.cls) ? " - movable: joins a shot when in view, never built in" : ""}">${esc(a.name)} <button class="ghost evdout" type="button" title="Take it out of this part (it stays in the library)" style="padding:0 4px">✕</button></span>`).join("")}`
          + `<select class="evdaddasset" aria-label="Put an asset here"><option value="">＋ asset…</option>${assetOpts(s.assets || [])}</select></div></div>`;
      }).join("")
      + `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="ghost gbtn" id="evdAddSub" type="button" title="Another part of this place">＋ Add a sub-location</button>`
      + `<button class="ghost gbtn" id="evdDataset" type="button" title="A folder with every picture and video of this location and a caption .txt for each - point ai-toolkit at it to train a LoRA of the place">🗂 Create dataset</button></div>`;
  }
  /** 3.502.0 (Tim: "give user option for 360 pic"): 🌐 this part's 360° picture - a scene set here takes the VIEW through its camera
   *  (lib/placePano.js; ↔ yaw / ↕ pitch / fov in degrees, 🌐 Look around = drag in the 360 viewer, ⤓ Use this view), ☑ use */
  function panoHtml(s, q) {
    const p = s.pano;
    if (!p) return `<div class="evdpano" style="display:flex;gap:6px;align-items:center;margin:4px 0"><button class="ghost gbtn evdpanoset" type="button" title="A 360° picture of this part (an equirectangular pano - PNG, JPG, WebP, or EXR / HDR converted once). A scene set here then gets the view through its camera instead of its other pictures">🌐 360° picture…</button>`
      + `<label class="ghost gbtn" style="display:none"><input class="evdpanoin" type="file" accept="image/png,image/jpeg,image/webp,.exr,.hdr" style="display:none"></label><span class="dim" style="font-size:11px">none - a scene here uses its pictures</span></div>`;
    const v = `/api/env/pano/file?${q}&what=view&w=320&h=180&t=${encodeURIComponent(String(p.yaw) + "_" + p.pitch + "_" + p.fov + "_" + (p.added || ""))}`;
    const n = (cls, val, min, max, lab, tip) => `<label title="${tip}" style="display:inline-flex;gap:3px;align-items:center;font-size:11px">${lab}<input class="${cls}" type="number" min="${min}" max="${max}" step="1" value="${esc(val)}" style="width:58px"></label>`;
    return `<div class="evdpano" style="margin:4px 0;padding:6px;border:1px dashed var(--line,#3a342a);border-radius:6px">`
      + `<div style="display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap"><div class="evdpanobox" style="position:relative;width:320px;height:180px;background:#000;border-radius:4px;overflow:hidden">`
      + `<img class="evdpanoview" src="${v}" alt="the view through its camera" title="What a scene here sees - the view through the camera" style="width:100%;height:100%;object-fit:cover">`
      + `<img class="evdpanoimg" src="/api/env/pano/file?${q}&what=pano&t=${encodeURIComponent(p.added || "")}" alt="" style="display:none;width:100%;height:100%;object-fit:cover"></div>`
      + `<div style="display:flex;flex-direction:column;gap:4px"><b style="font-size:12px">🌐 360° picture${p.converted ? " (from HDR)" : ""}</b>`
      + `<div style="display:flex;gap:6px;flex-wrap:wrap">${n("evdpyaw", p.yaw, -180, 180, "↔", "Turn: degrees right (+) or left (-) of the middle of the picture")}${n("evdppitch", p.pitch, -90, 90, "↕", "Tilt: degrees up (+) or down (-)")}${n("evdpfov", p.fov, 30, 140, "◫", "How wide the view is, in degrees")}</div>`
      + `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="ghost gbtn evdplook" type="button" title="Look around in the 360° picture (drag, wheel to zoom), then ⤓ Use this view">🌐 Look around</button>`
      + `<button class="ghost gbtn evdpuse" type="button" style="display:none" title="The camera looks where the viewer looks now">⤓ Use this view</button>`
      + `<button class="ghost gbtn evdpanoset" type="button" title="Another 360° picture (the camera is kept)">🔁</button><button class="ghost gbtn evdpanorm" type="button" title="Remove the 360° picture (a scene here uses its pictures again)">✕</button>`
      + `<label class="ghost gbtn" style="display:none"><input class="evdpanoin" type="file" accept="image/png,image/jpeg,image/webp,.exr,.hdr" style="display:none"></label></div>`
      + `<label style="font-size:11px" title="Off: the scenes set here use this part's ordinary pictures"><input class="evdpanoon" type="checkbox"${p.use !== false ? " checked" : ""}> scenes here use this view</label></div></div></div>`;
  }
  const panoOf = (sd) => ({ loc: st.sel, sub: sd.dataset.sub });
  const panoSaid = async (j) => { await refresh(); note("🌐 saved" + ((j && j.scenes && j.scenes.length) ? " · " + j.scenes.length + " scene(s) on the board updated" : "")); };   // (the 🌐 routes do not send the list - read it again)
  async function panoPick(sd) {
    // the app's own Open dialog (any 360 file on this PC, the gallery's pictures too); without it the browser's file input
    if (root.FileDialog && root.FileDialog.open) {
      const r = await root.FileDialog.open({ mode: "file", key: "pano360", title: "A 360° picture (equirectangular)", filters: [{ label: "360° pictures", exts: [".png", ".jpg", ".jpeg", ".webp", ".exr", ".hdr"] }, { label: "All files", exts: [] }] });
      const pth = r && ((r.paths || [])[0] || r.path); if (!pth) return;
      note("🌐 " + pth + " …");
      try { await panoSaid(await api("/api/env/pano/from", Object.assign(panoOf(sd), { path: pth }))); } catch (er) { note("⚠ " + er.message); }
      return;
    }
    const inp = sd.querySelector(".evdpanoin"); if (inp) inp.click();
  }
  /** 3.464.0 🧬 the location's LoRAs - every character shot here gets them (the whole place, or one part); a character's own home keeps
   *  its LoRAs in the character editor. The file from ComfyUI's loras list when the page has it. */
  function loraHtml(l) {
    let files = []; try { files = typeof root.cmFiles === "function" ? root.cmFiles(["loras"]) || [] : []; } catch (e) { files = []; }
    const list = `<datalist id="evdLoraList">${files.slice(0, 2000).map((f) => `<option value="${esc(typeof f === "string" ? f : f.name || f.path || "")}">`).join("")}</datalist>`;
    return `<div class="evdrow" style="flex-direction:column;align-items:stretch"><div><b>🧬 LoRAs of this place</b> <span class="dim" style="font-size:11px">- ride with every character shot here (their own LoRA always + up to 3 more: 4 at most)</span></div>`
      + list + (l.loras || []).map((r) => loraRow(r, l)).join("") + `<div><button class="ghost gbtn" id="evdLoraAdd" type="button" title="A LoRA trained on this place (🗂 Create dataset → ai-toolkit)">＋ Add a LoRA</button></div></div>`;
  }
  function loraRow(r, l) {
    return `<div class="evdlora" data-id="${esc(r.id || "")}"><input class="evdlpath" type="text" list="evdLoraList" value="${esc(r.path || "")}" placeholder="the LoRA file - kevins_house.safetensors" aria-label="LoRA file" style="flex:1;min-width:180px">`
      + `<label style="font-size:11px">weight <input class="evdlw" type="number" step="0.05" min="-4" max="4" value="${esc(r.weight == null ? 0.7 : r.weight)}" style="width:58px"></label>`
      + `<select class="evdlkind" aria-label="For">${[["both", "pictures + videos"], ["image", "pictures"], ["video", "videos"]].map(([k, t]) => `<option value="${k}"${(r.kind || "both") === k ? " selected" : ""}>${t}</option>`).join("")}</select>`
      + `<select class="evdlsub" aria-label="Which part"><option value="">the whole place</option>${l.subs.map((sb) => `<option value="${esc(sb.id)}"${r.sub === sb.id ? " selected" : ""}>${esc(sb.name)} only</option>`).join("")}</select>`
      + `<input class="evdlkeys" type="text" value="${esc((r.keywords || []).join(", "))}" placeholder="keywords (optional) - night, rain" title="Extra words that make it a better fit - it rides at this place anyway" style="width:150px">`
      + `<input class="evdltrig" type="text" value="${esc(r.trigger || "")}" placeholder="trigger words" title="The words it was trained on - added to the prompt when it rides" style="width:120px">`
      + `<button class="ghost gbtn evdlrm" type="button" title="Remove this LoRA">✕</button></div>`;
  }
  function paintAsset(E, a) {
    if (!a) { E.innerHTML = `<div class="dim" style="padding:8px">Pick an asset on the left, or ＋ New. Put assets into a location's parts from the 📍 Locations tab. Fixed ones (furniture, kitchen …) get built into the location's pictures; movable ones (animals, vehicles, people, consumables) join a shot when a character sees them.</div>`; return; }
    const at = []; for (const l of st.S.locations || []) for (const s of l.subs) if ((s.assets || []).includes(a.id)) at.push(l.name + " ▸ " + s.name);
    const cls = [...new Set((st.S.classes || []).concat((st.S.assets || []).map((x) => x.cls)))];
    E.innerHTML = `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span style="font-size:20px">🎒</span>`
      + `<input id="evdName" type="text" value="${esc(a.name)}" style="flex:1;min-width:140px;font-weight:600" aria-label="Name">`
      + `<select id="evdCls2" aria-label="Class">${cls.map((c) => `<option value="${esc(c)}"${c === a.cls ? " selected" : ""}>${esc(cap(c))}</option>`).join("")}<option value="__new">＋ another class…</option></select>`
      + `<button class="ghost gbtn" id="evdSave" type="button" title="Save the name, class and description">💾 Save</button>`
      + `<button class="ghost gbtn" id="evdDel" type="button" title="Delete the asset - its folder and pictures; it leaves every location">🗑</button></div>`
      + `<textarea id="evdNotes" rows="2" placeholder="what it is - a tall silver double-door fridge…" aria-label="Description">${esc(a.description || "")}</textarea>`
      + `<div class="evdpics" data-asset="${esc(a.id)}">${mediaHtml(a.media, "asset=" + encodeURIComponent(a.id))}<label class="ghost gbtn evdadd" title="Add pictures (PNG, JPEG, WebP)">📷 Add…<input class="evdin" type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime" multiple style="display:none"></label></div>`
      + `<div class="dim" style="font-size:11px">${(st.S.movable || []).includes(a.cls) ? "Movable - never built into a location picture; it joins a character's shot when in view. " : "Fixed - built into the location pictures of the parts it is in. "}${at.length ? "In " + esc(at.join(", ")) : "Not in a location yet - put it in a part from the 📍 Locations tab."}</div>`;
  }
  /** where a strip / control belongs: {loc, sub} | {asset} */
  function whose(el) { const sd = el.closest(".evdsub"); if (sd) return { loc: st.sel, sub: sd.dataset.sub }; const pn = el.closest("[data-npc]"); if (pn) return { npc: pn.dataset.npc }; const pa = el.closest("[data-asset]"); return pa ? { asset: pa.dataset.asset } : null; }   // 3.486.0: an NPC's

  /* ✨ build: the plan from the server (the empty part + its fixed assets), the pictures into the next render as its only references */
  async function fileOf(url, name) {
    const r = await root.fetch(url); if (!r.ok) throw new Error("a picture would not load: " + name);
    const blob = await r.blob();
    return new File([blob], String(name || "picture.png").replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 60), { type: blob.type || "image/png" });
  }
  async function build(locId, subId) {
    const plan = await (await root.fetch(`/api/env/plan?loc=${encodeURIComponent(locId)}&sub=${encodeURIComponent(subId)}`)).json();
    if (!plan.ok) throw new Error(plan.why || plan.error || "nothing to build");
    if (typeof root.generateFrom !== "function") throw new Error("the prompt docker is not loaded");
    const refs = [];
    for (let i = 0; i < plan.refs.length; i++) { const r = plan.refs[i], file = await fileOf(r.url, r.name); refs.push({ file, url: URL.createObjectURL(file), subject: i + 1, role: r.role, roleOther: "", why: r.why, fromSelfie: true }); }
    pending.push({ text: plan.prompt, loc: locId, sub: subId, from: plan.from, desc: "✨ built - with " + plan.why.split(": picture 1 + ").pop(), at: Date.now() }); if (pending.length > 8) pending.shift();
    root.H3GenOnce = { ref: refs[0], refs, only: true, envBuild: true };
    try { await root.generateFrom("image", plan.prompt, { queue: true }); } finally { root.H3GenOnce = null; }
    return plan;
  }
  doc.addEventListener("h3:generated", async (e) => {
    const d = e.detail || {}; if (d.status !== "done" || d.mode !== "image") return;
    const t = String(d.text || "").trim(), i = pending.findIndex((p) => t && (p.text === t || p.text.includes(t) || t.includes(p.text))); if (i < 0) return;
    const p = pending.splice(i, 1)[0];
    let outs = []; try { const jj = await (await root.fetch("/api/jobs/" + encodeURIComponent(d.job))).json(); outs = ((jj.outputs && jj.outputs.length ? jj.outputs : [jj.output]) || []).filter(Boolean).map(String); } catch (er) { outs = []; }
    const pic = outs.find((n) => /\.(png|jpe?g|webp)$/i.test(n)); if (!pic) return;
    try { await api("/api/env/adopt", { loc: p.loc, sub: p.sub, output: String(pic).split(/[\\/]/).pop(), desc: p.desc, from: p.from }); note("✨ built picture saved"); } catch (er) { note("⚠ " + er.message); }
    paint();
  });

  function wire() {
    const T = $("evdTabs"); if (!T || T.dataset.wired) return; T.dataset.wired = "1";
    T.addEventListener("click", (ev) => { const b = ev.target.closest("[data-tab]"); if (!b) return; st.tab = b.dataset.tab; st.sel = ""; paint(); });
    $("evdFind").addEventListener("input", (ev) => { st.find = ev.target.value; paint(); });
    $("evdCls").addEventListener("change", (ev) => { st.cls = ev.target.value; paint(); });
    $("evdNew").addEventListener("click", async () => {
      if (st.tab === "npc") { const nm = await root.H3Ask.text("＋ New NPC", "Their name", ""); if (!nm || !String(nm).trim()) return; return run(async () => { const j = await api("/api/env/npc", { name: String(nm).trim() }); st.sel = j.npc.id; }, "＋ added"); }   // 3.485.0
      const name = await root.H3Ask.text(st.tab === "asset" ? "＋ New asset" : "＋ New location", "Its name", ""); if (!name || !String(name).trim()) return;
      await run(async () => { const j = st.tab === "asset" ? await api("/api/env/asset", { name: String(name).trim(), cls: st.cls || "furniture" }) : await api("/api/env/location", { name: String(name).trim(), kind: "house" }); st.sel = (j.asset || j.location).id; }, "＋ added");
    });
    $("evdList").addEventListener("click", (ev) => { const c = ev.target.closest(".envcard"); if (!c) return; st.sel = c.dataset.id; paint(); });
    const E = $("evdEdit");
    E.addEventListener("click", async (ev) => {
      const tg = ev.target, isA = st.tab === "asset", isN = st.tab === "npc";
      if (isN && tg.id === "evdSave") return run(() => api("/api/env/npc", { id: st.sel, name: $("evdName").value, description: $("evdNotes").value }), "💾 saved");   // 3.485.0
      if (isN && tg.id === "evdPromote") { const nm = (npc(st.sel) || {}).name; if (!(await root.H3Ask.ok(`Make ${nm} a full character? They get their own profile, these pictures and the places they own, and leave the NPC list.`, "↗ Full character"))) return;
        return run(async () => { const j = await api("/api/env/do", { do: "promote-npc", id: st.sel }); st.sel = ""; st.promoted = j.promoted; if (root.refreshCharacters) try { root.refreshCharacters(); } catch (e) { /* fine */ } }, `↗ ${nm} is a character now - ✏ edit them in the character editor`); }   // 3.486.0
      if (isN && tg.id === "evdDel") { const nm = (npc(st.sel) || {}).name; if (!(await root.H3Ask.ok(`Delete ${nm}? The places they own go back to ❓ Unknown.`, "🗑 Delete"))) return; return run(async () => { await api("/api/env/do", { do: "remove-npc", id: st.sel }); st.sel = ""; }, "🗑 deleted"); }
      if (tg.id === "evdSave") return run(() => isA ? api("/api/env/asset", { id: st.sel, name: $("evdName").value, cls: $("evdCls2").value, description: $("evdNotes").value }) : api("/api/env/location", { id: st.sel, name: $("evdName").value, kind: $("evdKind").value, description: $("evdNotes").value }), "💾 saved");
      if (tg.id === "evdDel") {
        const nm = ((isA ? asset(st.sel) : loc(st.sel)) || {}).name;
        if (!(await root.H3Ask.ok(isA ? `Delete ${nm} and its pictures? It leaves every location it is in.` : `Delete ${nm} - its folder, pictures and videos?`, "🗑 Delete"))) return;
        return run(async () => { await api("/api/env/do", { do: isA ? "remove-asset" : "remove-location", id: st.sel }); st.sel = ""; }, "🗑 deleted");
      }
      if (tg.id === "evdLoraAdd") { tg.parentElement.insertAdjacentHTML("beforebegin", loraRow({}, loc(st.sel))); return; }
      if (tg.classList.contains("evdlrm")) { const r = tg.closest(".evdlora"); if (!r.dataset.id) { r.remove(); return; } return run(() => api("/api/env/lora", { loc: st.sel, id: r.dataset.id, do: "remove" }), "🧬 removed"); }
      if (tg.id === "evdAddSub") { const n = await root.H3Ask.text("＋ Add a sub-location", "Its name (garage, pool, wine cellar…)", ""); if (n && String(n).trim()) return run(() => api("/api/env/sub", { loc: st.sel, name: String(n).trim() }), "＋ added"); return; }
      if (tg.id === "evdDataset") return run(async () => { const j = await api("/api/env/dataset", { loc: st.sel }); note(`🗂 ${j.count} files with captions in ${j.dir} - point ai-toolkit at that folder`); });
      const sd = tg.closest(".evdsub");
      if (sd && tg.classList.contains("evdsubdel")) { const s = loc(st.sel).subs.find((x) => x.id === sd.dataset.sub); if (!(await root.H3Ask.ok(`Remove ${s.name} - its folder, pictures and videos?`, "🗑 Remove"))) return; return run(() => api("/api/env/sub", { loc: st.sel, id: s.id, do: "remove" }), "🗑 removed"); }
      // 3.502.0 🌐 the part's 360° picture
      if (sd && tg.classList.contains("evdpanoset")) return panoPick(sd);
      if (sd && tg.classList.contains("evdpanorm")) { if (!(await root.H3Ask.ok("Remove this part's 360° picture? Scenes set here use its pictures again.", "✕ Remove"))) return; return run(async () => panoSaid(await api("/api/env/pano/remove", panoOf(sd)))); }
      if (sd && tg.classList.contains("evdplook")) {
        const box = sd.querySelector(".evdpanobox"), im = sd.querySelector(".evdpanoimg");
        if (sd._vr) { sd._vr.destroy(); sd._vr = null; sd.querySelector(".evdpanoview").style.display = ""; sd.querySelector(".evdpuse").style.display = "none"; tg.textContent = "🌐 Look around"; return; }
        if (!root.VR360) { note("the 360° viewer is not loaded"); return; }
        const go = () => { const c = root.VR360.attach(im, box); if (!c) { note("the 360° viewer needs WebGL"); return; }
          const p = (loc(st.sel).subs.find((x) => x.id === sd.dataset.sub) || {}).pano || {}, asp = 320 / 180;
          c.set({ yaw: p.yaw || 0, pitch: p.pitch || 0, vfov: (p.fov || 90) / asp });
          sd._vr = c; sd.querySelector(".evdpanoview").style.display = "none"; sd.querySelector(".evdpuse").style.display = ""; tg.textContent = "🌐 Close the viewer"; };
        if (im.complete && im.naturalWidth) go(); else { im.onload = go; im.src = im.src; }
        return;
      }
      if (sd && tg.classList.contains("evdpuse") && sd._vr) {
        const g = sd._vr.get(), asp = 320 / 180;
        sd._vr.destroy(); sd._vr = null;
        return run(async () => panoSaid(await api("/api/env/pano/camera", Object.assign(panoOf(sd), { yaw: Math.round(g.yaw), pitch: Math.round(g.pitch), fov: Math.round(Math.max(30, Math.min(140, g.vfov * asp))) }))));
      }
      if (sd && tg.classList.contains("evdbuild")) { note("✨ building…"); try { const p = await build(st.sel, sd.dataset.sub); note("✨ " + p.why + " - queued; the picture lands here when it is done"); } catch (er) { note("⚠ " + er.message); } return; }
      if (sd && tg.classList.contains("evdout")) { const s = loc(st.sel).subs.find((x) => x.id === sd.dataset.sub), id = tg.closest(".envchip").dataset.id; return run(() => api("/api/env/sub", { loc: st.sel, id: s.id, assets: (s.assets || []).filter((x) => x !== id) })); }
      const m = tg.closest(".evdm"), w = m && whose(m);
      if (m && w && tg.classList.contains("evdun")) return run(() => api("/api/env/do", Object.assign({ do: "unmedia", file: m.dataset.file }, w)));
      if (m && w && tg.classList.contains("evdlook")) { note("👁 looking…"); return run(() => api("/api/env/do", Object.assign({ do: "look", file: m.dataset.file }, w)), "👁 described"); }
    });
    E.addEventListener("change", async (ev) => {
      if (ev.target.id === "evdOwner") return setOwner(ev.target.value);   // 3.485.0
      const tg = ev.target, sd = tg.closest(".evdsub");
      const lr = tg.closest(".evdlora");
      if (lr) {
        const body = { loc: st.sel, id: lr.dataset.id || "", path: lr.querySelector(".evdlpath").value.trim(), weight: parseFloat(lr.querySelector(".evdlw").value), kind: lr.querySelector(".evdlkind").value,
          sub: lr.querySelector(".evdlsub").value, keywords: lr.querySelector(".evdlkeys").value, trigger: lr.querySelector(".evdltrig").value };
        if (!body.path) { note("pick the LoRA file"); return; }
        return run(() => api("/api/env/lora", body), "🧬 saved");
      }
      if (tg.id === "evdCls2" && tg.value === "__new") { const c = await root.H3Ask.text("＋ Another class", "The class (garage, toys, art…)", ""); if (c && String(c).trim()) return run(() => api("/api/env/asset", { id: st.sel, cls: String(c).trim() }), "💾 saved"); paint(); return; }
      if (sd && (tg.classList.contains("evdpyaw") || tg.classList.contains("evdppitch") || tg.classList.contains("evdpfov") || tg.classList.contains("evdpanoon")))   // 3.502.0 🌐
        return run(async () => panoSaid(await api("/api/env/pano/camera", Object.assign(panoOf(sd), { yaw: sd.querySelector(".evdpyaw").value, pitch: sd.querySelector(".evdppitch").value, fov: sd.querySelector(".evdpfov").value, use: sd.querySelector(".evdpanoon").checked }))));
      if (sd && tg.classList.contains("evdpanoin") && tg.files && tg.files[0]) {
        const fd = new root.FormData(); fd.append("loc", st.sel); fd.append("sub", sd.dataset.sub); fd.append("file", tg.files[0], tg.files[0].name);
        note("🌐 " + tg.files[0].name + " …");
        try { await panoSaid(await api("/api/env/pano", null, fd)); } catch (er) { note("⚠ " + er.message); }
        return;
      }
      if (sd && tg.classList.contains("evdaddasset") && tg.value) { const s = loc(st.sel).subs.find((x) => x.id === sd.dataset.sub); return run(() => api("/api/env/sub", { loc: st.sel, id: s.id, assets: (s.assets || []).concat(tg.value) })); }
      if (sd && (tg.classList.contains("evdsubname") || tg.classList.contains("evdsubdesc"))) return run(() => api("/api/env/sub", { loc: st.sel, id: sd.dataset.sub, name: sd.querySelector(".evdsubname").value, description: sd.querySelector(".evdsubdesc").value }), "💾 saved");
      const m = tg.closest(".evdm"), w = m && whose(m);
      if (m && w && tg.classList.contains("evddesc")) return run(() => api("/api/env/do", Object.assign({ do: "desc", file: m.dataset.file, desc: tg.value }, w)), "💾 description saved");
      if (tg.classList.contains("evdin")) {
        const w2 = whose(tg), files = [...(tg.files || [])]; if (!w2) return;
        for (const f of files) {
          note("📷 " + f.name + " …");
          const fd = new root.FormData(); for (const k of Object.keys(w2)) fd.append(k, w2[k]); fd.append("file", f, f.name);
          try { await api("/api/env/media", null, fd); } catch (er) { note("⚠ " + er.message); paint(); return; }
        }
        note(files.length ? "📷 added - write what each shows under it (or 👁)" : ""); paint();
      }
    });
  }
  async function boot() { wire(); await refresh(); }
  root.H3Env = Object.assign({ refresh, state: st, build }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
