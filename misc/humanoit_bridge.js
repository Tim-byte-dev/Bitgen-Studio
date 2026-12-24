// bitGen Studio — misc/humanoit_bridge.js (3.531.0): in Humanoit's editor page (put there by misc/humanoit_serve.mjs). A .glb the editor saves goes to bitGen's
// Sketcher instead of the Downloads folder (one click still saves the file too); a small badge says so. Nothing else of the page is touched.
(function () {
  "use strict";
  var real = HTMLElement.prototype.click, badge = null, last = null;
  function show(text, file) {
    if (!badge) { badge = document.createElement("div"); badge.id = "bitgenBadge"; badge.setAttribute("role", "status"); badge.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:2147483000;max-width:380px;padding:6px 10px;border-radius:8px;background:#1b1915ee;color:#e8e2d4;border:1px solid #a8601a;font:12px/1.4 system-ui,sans-serif;display:flex;gap:8px;align-items:center"; document.body.appendChild(badge); }
    badge.textContent = ""; var s = document.createElement("span"); s.textContent = text; badge.appendChild(s);
    var mk = function (t, title, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = t; b.title = title; b.style.cssText = "font:inherit;color:inherit;background:#0006;border:1px solid #555;border-radius:5px;padding:2px 7px;cursor:pointer;white-space:nowrap;width:auto;height:auto;min-width:max-content;flex:none"; b.onclick = fn; badge.appendChild(b); };
    if (file) mk("⤓ Save the file too", "The .glb into your Downloads folder", function () { var a = document.createElement("a"), u = URL.createObjectURL(file.blob); a.href = u; a.download = file.name; real.call(a); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); });
    mk("✕", "Hide this", function () { badge.remove(); badge = null; });
  }
  HTMLAnchorElement.prototype.click = function () {
    var a = this; if (!/\.glb$/i.test(a.download || "") || !/^blob:/.test(a.href || "")) return real.call(a);
    var name = a.download; show("🧍 " + name + " - on its way to bitGen's Sketcher…");
    fetch(a.href).then(function (r) { return r.blob(); }).then(function (b) { last = { name: name, blob: b }; return fetch("/bitgen/export?name=" + encodeURIComponent(name), { method: "POST", body: b }); }).then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || "it was refused"); show("✓ " + name + " is in bitGen - look in the Sketcher" + (/-game\.glb$/i.test(name) ? "" : ". To pose it there, use Export ▸ Game-ready GLB"), last); })
      .catch(function (e) { show("⚠ bitGen did not get it (" + (e.message || e) + ") - saved as a file instead"); if (last) { var x = document.createElement("a"); x.href = URL.createObjectURL(last.blob); x.download = last.name; real.call(x); } });
  };
  var hello = function () { show("🧍 Export ▸ Game-ready GLB brings this character into bitGen's Sketcher"); };
  if (document.body) hello(); else addEventListener("DOMContentLoaded", hello);
})();
