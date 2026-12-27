/* bitGen Studio — ext/pushpulldock/ppviewlook.js (3.194.0): ⚙ THE SKETCHER'S VIEW SETTINGS + A BLENDER-LIKE LOOK. window.PPViewLook.
 *
 * Tim (verbatim): "check sketcher for bugs and add a settings button, for background color/gradient, grid color and color for
 * each axis. make the ui look more like blender"
 *
 *   ⚙ (the Sketcher's top bar, at its right end) opens a small panel:
 *     Look         🟦 Blender (default) - the Sketcher in Blender's greys with its blue for what is on; or bitGen's theme
 *     Background   Theme (the app theme's, as before) · One colour · Gradient (top + bottom)
 *     Grid         its colour (☐ = the theme's)
 *     🔦 Light from you   0 - 100 % (3.557.0): a soft light that goes with the view - a cockpit seen from its seats was dark
 *     Axes         X / Y / Z colours (the lines and the "On Red / Green / Blue Axis" tips)
 *     Presets      Blender · bitGen · Light · Reset
 *   kept in localStorage h3.ppview.look; applied through ppview.js V.look(cfg) (on start, on a change, after a theme change)
 *   The navigation gizmo (top right of the view, like Blender's): X / Y / Z balls in the axis colours, turning with the camera
 *   (the front ones drawn last); a click on a ball looks along it (X = right, -X = left, Y = back, -Y = front, Z = top,
 *   -Z = bottom); the middle ⟲ = the iso view.
 * Pure (Node: scripts/test-3194.js): PRESETS, DEFAULT, clean, gizmoPoints, viewOf.
 */
(function (root) {
  "use strict";
  const HEX = /^#[0-9a-f]{6}$/i;
  const PRESETS = {
    blender: { ui: "blender", bg: "gradient", top: "#4b4b4b", bottom: "#2e2e2e", color: "#3d3d3d", grid: "#5c5c5c", axes: ["#ff3352", "#8bdc00", "#2890ff"] },
    bitgen: { ui: "theme", bg: "theme", color: "#14120f", top: "#2a2620", bottom: "#14120f", grid: "", axes: ["#e0302c", "#2ca02c", "#2c6ce0"] },
    light: { ui: "blender", bg: "gradient", top: "#e9edf2", bottom: "#c3cad3", color: "#dfe3e8", grid: "#9aa3ad", axes: ["#d81b3c", "#3f9d00", "#1f6fd6"] },
  };
  const DEFAULT = PRESETS.blender;
  /** a stored / typed look made safe (missing = the default's) */
  function clean(o) {
    const x = o || {}, d = DEFAULT;
    const hx = (v, dv) => (HEX.test(String(v || "")) ? String(v).toLowerCase() : dv);
    const ax = Array.isArray(x.axes) ? x.axes : [];
    return { ui: x.ui === "theme" ? "theme" : "blender", bg: ["theme", "color", "gradient"].includes(x.bg) ? x.bg : d.bg,
      color: hx(x.color, d.color), top: hx(x.top, d.top), bottom: hx(x.bottom, d.bottom), grid: x.grid === "" ? "" : hx(x.grid, d.grid),
      axes: [0, 1, 2].map((i) => hx(ax[i], d.axes[i])), lamp: Math.max(0, Math.min(100, Math.round(+x.lamp) || 0)) };   // 3.557.0: lamp = 🔦 % light from where you look
  }
  /** the gizmo: each axis end (+ and -) on screen from the camera's rotation (a quaternion {x,y,z,w}) - [{k, x, y, z}],
      x / y in -1..1 (y up), z = towards the viewer (bigger = in front), sorted back to front */
  function gizmoPoints(q) {
    // v rotated by the inverse of q (world -> camera): t = 2 (u x v), v' = v + w t + u x t, with u = -q.xyz
    const ux = -q.x, uy = -q.y, uz = -q.z, w = q.w;
    const rot = (v) => {
      const tx = 2 * (uy * v[2] - uz * v[1]), ty = 2 * (uz * v[0] - ux * v[2]), tz = 2 * (ux * v[1] - uy * v[0]);
      return [v[0] + w * tx + (uy * tz - uz * ty), v[1] + w * ty + (uz * tx - ux * tz), v[2] + w * tz + (ux * ty - uy * tx)];
    };
    const out = [];
    [["x", [1, 0, 0]], ["y", [0, 1, 0]], ["z", [0, 0, 1]]].forEach(([k, d]) => {
      const p = rot(d); out.push({ k, x: p[0], y: p[1], z: p[2] }); out.push({ k: "-" + k, x: -p[0], y: -p[1], z: -p[2] });
    });
    return out.sort((a, b) => a.z - b.z);
  }
  function viewOf(k) { return { x: "right", "-x": "left", y: "back", "-y": "front", z: "top", "-z": "bottom" }[k] || "iso"; }
  const pure = { PRESETS, DEFAULT, clean, gizmoPoints, viewOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  /* ---------------- the page ---------------- */
  const doc = root.document, $ = (id) => doc.getElementById(id), KEY = "h3.ppview.look";
  let cfg = (() => { try { return clean(JSON.parse(root.localStorage.getItem(KEY) || "null") || DEFAULT); } catch (e) { return clean(DEFAULT); } })();
  const V = () => { const S = root.H3PushPull && root.H3PushPull.state; return S && S.V; };
  function save() { try { root.localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* fine */ } }
  function apply() {
    const d = $("pushpulldock"); if (d) d.classList.toggle("ppblend", cfg.ui === "blender");
    const v = V(); if (v && v.look) v.look({ bg: cfg.bg, color: cfg.color, top: cfg.top, bottom: cfg.bottom, grid: cfg.grid, axes: cfg.axes, lamp: cfg.lamp });
    paintGizmo(true);
  }
  function set(patch) { cfg = clean(Object.assign({}, cfg, patch)); save(); apply(); }

  /* the ⚙ panel */
  function closePanel() { const p = $("ppLookPanel"); if (p) p.remove(); }
  function openPanel() {
    if ($("ppLookPanel")) return closePanel();
    const b = $("ppLookBtn"), p = doc.createElement("div"); p.id = "ppLookPanel"; p.setAttribute("role", "dialog");
    const col = (id, v, tip) => `<input type="color" id="${id}" value="${v}" title="${tip}">`;
    p.innerHTML = `<div class="pplh">⚙ View <button type="button" class="ghost" id="ppLookX" title="Close">✕</button></div>
      <div class="pplr"><span>Look</span><select id="ppLookUi"><option value="blender">Blender</option><option value="theme">bitGen theme</option></select></div>
      <div class="pplr"><span>Background</span><select id="ppLookBg"><option value="theme">Theme</option><option value="color">One colour</option><option value="gradient">Gradient</option></select></div>
      <div class="pplr" id="ppLookBgC" ${cfg.bg === "color" ? "" : "hidden"}><span>Colour</span>${col("ppLookColor", cfg.color, "The background")}</div>
      <div class="pplr" id="ppLookBgG" ${cfg.bg === "gradient" ? "" : "hidden"}><span>Top / bottom</span>${col("ppLookTop", cfg.top, "The top of the view")}${col("ppLookBottom", cfg.bottom, "The bottom of the view")}</div>
      <div class="pplr"><span>Grid</span><label title="Off = the theme's grid colours"><input type="checkbox" id="ppLookGridOn" ${cfg.grid ? "checked" : ""}></label>${col("ppLookGrid", cfg.grid || "#5c5c5c", "The ground grid")}</div>
      <div class="pplr" title="A soft light that comes from where you look - the inside of a room, a cabin or a cockpit is dark without it"><span>🔦 Light from you</span><input type="range" id="ppLookLamp" min="0" max="100" step="5" value="${cfg.lamp}" style="flex:1;min-width:0"><span id="ppLookLampN" style="min-width:32px;text-align:right">${cfg.lamp}%</span></div>
      <div class="pplr"><span>Axes X Y Z</span>${col("ppLookAx0", cfg.axes[0], "X (red) axis")}${col("ppLookAx1", cfg.axes[1], "Y (green) axis")}${col("ppLookAx2", cfg.axes[2], "Z (blue) axis")}</div>
      <div class="pplr ppbtns"><button type="button" class="ghost" data-pre="blender">Blender</button><button type="button" class="ghost" data-pre="bitgen">bitGen</button><button type="button" class="ghost" data-pre="light">Light</button></div>`;
    (doc.getElementById("pushpulldock") || doc.body).appendChild(p);
    const r = b ? b.getBoundingClientRect() : { right: 300, bottom: 60 }, host = $("pushpulldock").getBoundingClientRect();
    p.style.left = Math.max(4, Math.min(host.width - 250, r.right - host.left - 240)) + "px"; p.style.top = (r.bottom - host.top + 4) + "px";
    $("ppLookUi").value = cfg.ui; $("ppLookBg").value = cfg.bg;
    const g = (id) => $(id);
    g("ppLookX").onclick = closePanel;
    g("ppLookUi").onchange = (e) => set({ ui: e.target.value });
    g("ppLookBg").onchange = (e) => { set({ bg: e.target.value }); g("ppLookBgC").hidden = cfg.bg !== "color"; g("ppLookBgG").hidden = cfg.bg !== "gradient"; };
    g("ppLookColor").oninput = (e) => set({ color: e.target.value });
    g("ppLookTop").oninput = (e) => set({ top: e.target.value });
    g("ppLookBottom").oninput = (e) => set({ bottom: e.target.value });
    g("ppLookLamp").oninput = (e) => { g("ppLookLampN").textContent = e.target.value + "%"; set({ lamp: +e.target.value }); };
    g("ppLookGridOn").onchange = (e) => set({ grid: e.target.checked ? g("ppLookGrid").value : "" });
    g("ppLookGrid").oninput = (e) => { g("ppLookGridOn").checked = true; set({ grid: e.target.value }); };
    [0, 1, 2].forEach((i) => { g("ppLookAx" + i).oninput = (e) => { const a = cfg.axes.slice(); a[i] = e.target.value; set({ axes: a }); }; });
    p.querySelectorAll("[data-pre]").forEach((x) => { x.onclick = () => { cfg = clean(PRESETS[x.dataset.pre]); save(); apply(); closePanel(); openPanel(); }; });
    p.addEventListener("keydown", (e) => e.stopPropagation());
    p.addEventListener("pointerdown", (e) => e.stopPropagation());
  }

  /* the navigation gizmo */
  let lastQ = "";
  function paintGizmo(force) {
    const v = V(), c = $("ppGizmo"); if (!v || !c) return;
    const cam = v.cam(), q = cam.quaternion, sig = [q.x, q.y, q.z, q.w].map((n) => n.toFixed(4)).join() + cfg.axes.join();
    if (!force && sig === lastQ) return; lastQ = sig;
    const g = c.getContext("2d"), W = c.width, H = c.height, R0 = W / 2 - 13, cx = W / 2, cy = H / 2;
    g.clearRect(0, 0, W, H);
    g.fillStyle = c.matches(":hover") ? "rgba(255,255,255,.08)" : "rgba(0,0,0,0)"; g.beginPath(); g.arc(cx, cy, W / 2 - 1, 0, Math.PI * 2); g.fill();
    const colOf = (k) => cfg.axes["xyz".indexOf(k.replace("-", ""))];
    c._pts = [];
    gizmoPoints(q).forEach((p) => {
      const x = cx + p.x * R0, y = cy - p.y * R0, pos = p.k[0] !== "-", col = colOf(p.k);
      if (pos) { g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke(); }
      g.beginPath(); g.arc(x, y, pos ? 9 : 7, 0, Math.PI * 2);
      if (pos) { g.fillStyle = col; g.fill(); g.fillStyle = "#111"; g.font = "bold 11px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(p.k.toUpperCase(), x, y + 0.5); }
      else { g.fillStyle = col + "55"; g.fill(); g.strokeStyle = col; g.lineWidth = 1.5; g.stroke(); }
      c._pts.push({ k: p.k, x, y, r: pos ? 9 : 7, z: p.z });
    });
  }
  function gizmo() {
    const host = $("ppView"); if (!host || $("ppGizmo")) return;
    const c = doc.createElement("canvas"); c.id = "ppGizmo"; c.width = 96; c.height = 96; c.title = "Click an axis to look along it (Z = top, -Y = front …)";
    c.style.cssText = "position:absolute;right:8px;top:8px;width:96px;height:96px;z-index:5;cursor:pointer";
    host.appendChild(c);
    c.addEventListener("pointerdown", (e) => e.stopPropagation());
    c.addEventListener("click", (e) => {
      e.stopPropagation();
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * c.width / r.width, y = (e.clientY - r.top) * c.height / r.height;
      const hit = (c._pts || []).slice().sort((a, b) => b.z - a.z).find((p) => Math.hypot(p.x - x, p.y - y) <= p.r + 3);
      const v = V(); if (!v) return;
      v.view(hit ? viewOf(hit.k) : "iso"); paintGizmo(true);
    });
    c.addEventListener("pointerenter", () => paintGizmo(true)); c.addEventListener("pointerleave", () => paintGizmo(true));
    const v = V(); if (v && v.controls) v.controls.addEventListener("change", () => paintGizmo());
    setInterval(() => { if (c.offsetParent) paintGizmo(); }, 250);
    paintGizmo(true);
  }
  function button() {
    const bar = $("ppBar"); if (!bar || $("ppLookBtn")) return;
    const b = doc.createElement("button"); b.type = "button"; b.id = "ppLookBtn"; b.className = "ghost"; b.textContent = "⚙";
    b.title = "View settings: Blender look, background colour / gradient, grid and axis colours";
    b.onclick = (e) => { e.stopPropagation(); openPanel(); };
    bar.appendChild(b);
    doc.addEventListener("pointerdown", (e) => { const p = $("ppLookPanel"); if (p && !p.contains(e.target) && e.target !== b) closePanel(); });
  }
  function css() {
    if ($("ppLookCss")) return;
    const s = doc.createElement("style"); s.id = "ppLookCss";
    s.textContent = [
      "#ppLookPanel{position:absolute;z-index:30;width:236px;padding:8px;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;box-shadow:0 8px 24px #0008;font-size:11px}",
      "#ppLookPanel .pplh{display:flex;align-items:center;justify-content:space-between;font-weight:600;margin-bottom:6px}",
      "#ppLookPanel .pplr{display:flex;align-items:center;gap:5px;margin:5px 0}#ppLookPanel .pplr>span{flex:1;color:var(--dim,#999)}",
      "#ppLookPanel .pplr[hidden]{display:none}#ppLookPanel input[type=color]{width:30px;height:20px;padding:0;border:0;background:none}",
      "#ppLookPanel select{font-size:11px;width:118px}#ppLookPanel .ppbtns{gap:4px}#ppLookPanel .ppbtns button{flex:1;font-size:11px;padding:2px 4px}",
      // the Blender look: its greys, its rounded widgets, its blue for what is on - only inside the Sketcher
      "#pushpulldock.ppblend{--panel:#303030;--panel-2:#3a3a3a;--bg:#2b2b2b;--ink:#232323;--line:#1d1d1d;--dim:#9b9b9b;--text:#e6e6e6;--tiger:#4772b3;background:#303030;color:#e6e6e6}",
      "#pushpulldock.ppblend .bhead{background:#2a2a2a;color:#e6e6e6;border-bottom:1px solid #1d1d1d}",
      "#pushpulldock.ppblend #ppBar{background:#393939;border-bottom:1px solid #1d1d1d;padding:3px 4px}",
      "#pushpulldock.ppblend button{background:#545454;color:#e6e6e6;border:1px solid #3d3d3d;border-radius:4px;box-shadow:inset 0 1px 0 #ffffff12}",
      "#pushpulldock.ppblend button:hover:not(:disabled){background:#656565}",
      "#pushpulldock.ppblend button.ghost{background:#3d3d3d}",
      "#pushpulldock.ppblend button.on,#pushpulldock.ppblend #ppBar button.on,#pushpulldock.ppblend #ppTools button.on{background:#4772b3;border-color:#4772b3;color:#fff}",
      "#pushpulldock.ppblend select,#pushpulldock.ppblend input[type=text],#pushpulldock.ppblend input[type=number]{background:#1d1d1d;color:#e6e6e6;border:1px solid #3d3d3d;border-radius:4px}",
      "#pushpulldock.ppblend #ppTools{background:#2a2a2a;border-radius:6px;padding:3px}",
      "#pushpulldock.ppblend #ppTools button{background:#3d3d3d;border-color:#2a2a2a}",
      "#pushpulldock.ppblend #ppTools .pptsep{color:#8a8a8a;border-bottom-color:#3d3d3d}",
      "#pushpulldock.ppblend #ppProps{background:#303030;border-left:1px solid #1d1d1d}",
      "#pushpulldock.ppblend #ppProps .pph{color:#e6e6e6;background:#3a3a3a;border-radius:4px;padding:2px 6px}",
      "#pushpulldock.ppblend #ppFoot{background:#393939;border-top:1px solid #1d1d1d;padding:2px 4px}",
      "#pushpulldock.ppblend #ppLookPanel{background:#303030;border-color:#1d1d1d}",
    ].join("\n");
    doc.head.appendChild(s);
  }
  function start() {
    const v = V();
    if (!v || !$("ppView")) { setTimeout(start, 500); return; }
    css(); button(); gizmo(); apply();
  }
  root.PPViewLook = Object.assign({ get: () => cfg, set, apply, open: openPanel, close: closePanel, paintGizmo }, pure);
  css();
  const d0 = () => { const d = $("pushpulldock"); if (d) d.classList.toggle("ppblend", cfg.ui === "blender"); };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", () => { d0(); start(); }); else { d0(); start(); }
})(typeof window !== "undefined" ? window : globalThis);
