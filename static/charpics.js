/* bitGen Studio — static/charpics.js (3.514.0): the character editor's PICTURES as a row - ⇤ first (the face), ✕ out - and where new ones go.
 * Tim: "i tried to change the character profile pictures but it reverts to the old ones too" - they could only be added, at the end, and the
 * first two (1 face, 2 body) are the ones used. H3CharPics.show(name, images) · added(name, files) after an upload. */
(function (root) {
  "use strict";
  var $ = function (i) { return document.getElementById(i); }, E = encodeURIComponent, S = { name: "", images: [], where: "first" };
  var post = function (b) { return fetch("/api/characters/profilepics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }).then(function (d) { if (d.error) throw new Error(d.error); return d; }); };
  function say(t) { var m = $("chDlgMsg"); if (m) m.textContent = t; }
  function note(d) { return d.refmod ? " · their RefMod " + d.refmod + " was made from the old pictures: videos still use it until you extract it again (🧬 Dataset)" : ""; }
  function host() {
    var h = $("chPicRow"); if (h) return h;
    var inp = $("chSheet"); if (!inp || !inp.parentNode) return null;
    h = document.createElement("div"); h.id = "chPicRow"; h.style.cssText = "grid-column:1/-1;display:none;flex-wrap:wrap;gap:8px;align-items:flex-start";
    inp.parentNode.insertBefore(h, inp.nextSibling); return h;
  }
  function change(files, what) {
    post({ name: S.name, files: files }).then(function (d) {
      S.images = d.images; paint(); thumb(); say(what + note(d));
      root.dispatchEvent(new CustomEvent("h3:charpics", { detail: { name: S.name } }));   // the character list reads them again
    }).catch(function (e) { say("✗ " + e.message); });
  }
  function url(f) { return "/api/characters/" + E(S.name) + "/file/" + E(f); }
  function thumb() { var t = $("chDlgThumb"); if (t) { if (S.images.length) t.src = url(S.images[0]); else t.removeAttribute("src"); } }
  function paint() {
    var h = host(); if (!h) return; h.textContent = ""; h.style.display = S.name && S.images.length ? "flex" : "none";
    S.images.forEach(function (f, i) {
      var d = document.createElement("div"), im = document.createElement("img"), l = document.createElement("div"), b = document.createElement("div");
      d.className = "chpic"; d.dataset.file = f; d.style.cssText = "width:78px;text-align:center;font-size:11px";
      im.src = url(f); im.alt = f; im.title = f; im.style.cssText = "width:78px;height:78px;object-fit:cover;border-radius:6px;border:" + (i < 2 ? "2px solid var(--accent,#f59e2b)" : "1px solid var(--line,#444)");
      l.textContent = i === 0 ? "1 · face" : i === 1 ? "2 · body" : String(i + 1);
      [["⇤", "Make it the first - the face used in pictures and videos", function () { change([f].concat(S.images.filter(function (x) { return x !== f; })), f + " is the first now (the face)"); }],
        ["✕", "Take it out - kept in the character's folder under .removed", function () { change(S.images.filter(function (x) { return x !== f; }), f + " is out (kept in the character's .removed folder)"); }]].forEach(function (a, k) {
        if (!k && !i) return;
        var x = document.createElement("button"); x.type = "button"; x.className = "ghost"; x.textContent = a[0]; x.title = a[1]; x.setAttribute("aria-label", a[1] + ": " + f); x.style.cssText = "padding:1px 7px;margin:0 2px"; x.onclick = a[2]; b.appendChild(x);
      });
      d.appendChild(im); d.appendChild(l); d.appendChild(b); h.appendChild(d);
    });
    var w = document.createElement("label"); w.style.cssText = "font-size:12px;display:flex;flex-direction:column;gap:4px;align-items:flex-start";
    w.innerHTML = 'New pictures<select id="chPicWhere" title="Where the pictures you add now go when you press Save - the first two are the ones used"><option value="first">go first (they are used)</option><option value="replace">replace all the old ones</option><option value="last">are added at the end</option></select>';
    h.appendChild(w); var s = $("chPicWhere"); s.value = S.where; s.onchange = function () { S.where = s.value; };
  }
  root.H3CharPics = {
    show: function (name, images) { S = { name: name || "", images: (images || []).slice(), where: "first" }; paint(); },
    added: function (name, files) { files = files.filter(Boolean); return files.length ? post({ name: name, added: files, where: S.name === name ? S.where : "last" }).then(note) : Promise.resolve(""); },
  };
})(window);
