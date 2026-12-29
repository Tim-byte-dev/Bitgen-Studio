/* bitGen Studio - static/head3dui.js (3.574.0): 🗿 3D HEAD, a tab of the Character creator (window.H3HeadUI.show(name)).
 * Shape it with named sliders, give it an expression, turn it, read it from a picture, then ✨ a real picture from it (any picture style: with
 * picture slots the head itself goes along, without them its words), 📷 pictures, a .glb with its expressions, or into the 📏 Sketcher. */
(function (root) {
  "use strict";
  var $ = function (i) { return document.getElementById(i); }, H = function () { return root.H3Head; }, V = function () { return root.H3HeadView; };
  var U = { name: "", S: null, D: null, V: null, tab: "shape", undo: [], redo: [], kept: "", info: {}, pic: null, styles: null, busy: false, group: { face: 1 } };
  var GROUPS = [["head", "Head"], ["face", "Cheeks, jaw and chin"], ["eyes", "Eyes"], ["brow", "Brows"], ["nose", "Nose"], ["mouth", "Mouth"], ["ears", "Ears"]];
  var FROM = [["af", "African"], ["as", "Asian"], ["eu", "European"], ["me", "Middle Eastern"]];
  var FACES = [["happy", "Happy"], ["smile_wide", "Wide smile"], ["surprise", "Surprised"], ["corners_down", "Sad mouth"], ["disgust", "Disgust"], ["snarl", "Snarl"], ["squint", "Squint"], ["wink_left", "Wink left"], ["wink_right", "Wink right"], ["pucker", "Kiss"], ["funnel", "Lips in an O"], ["blow", "Blow"], ["suck", "Cheeks in"], ["lips_in", "Lips in"], ["mouth_left", "Mouth left"], ["mouth_right", "Mouth right"], ["platysma", "Tense neck"], ["compress", "Screwed up"], ["stretch", "Stretched"], ["tongue", "Tongue out"]];
  var FINE = [["jaw_open", "Mouth open", 0, 1.2], ["smile", "Corners of the mouth", -1, 1.2], ["mouth_w", "Mouth wider", -1, 1.2], ["lips_out", "Lips forward", -1, 1.2], ["blink_l", "Left eye shut", -0.4, 1], ["blink_r", "Right eye shut", -0.4, 1], ["brow_in", "Inner brows up", -1, 1.2], ["brow_out_l", "Left brow up", -1, 1.2], ["brow_out_r", "Right brow up", -1, 1.2], ["frown", "Frown", -0.6, 1.2]];
  var css = "#cspane-head .hdTabs{display:flex;flex-wrap:wrap;gap:4px}#cspane-head .hdTabs button{padding:3px 9px;font-size:.76rem}#cspane-head .hdTabs button[aria-pressed=true]{border-color:var(--tiger);color:var(--tiger)}" +
    "#cspane-head .hdRow{display:grid;grid-template-columns:128px minmax(0,1fr) 58px;gap:6px;align-items:center;font-size:.74rem}#cspane-head .hdRow span{color:var(--dim)}#cspane-head .hdRow output{text-align:right;font-size:.7rem;color:var(--dim);cursor:pointer}#cspane-head .hdRow input[type=range]{width:100%;min-width:0}" +
    "#cspane-head details{border:1px solid var(--line);border-radius:7px;padding:4px 8px}#cspane-head details[open]{padding-bottom:7px}#cspane-head summary{cursor:pointer}#cspane-head .hdBar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#cspane-head .hdBar button{padding:3px 9px;font-size:.76rem}#cspane-head .hdBar button[aria-pressed=true]{border-color:var(--tiger);color:var(--tiger)}" +
    "#cspane-head canvas{touch-action:none;cursor:grab}#cspane-head .hdStage{display:flex;gap:2px}#hdView,#hdPicBox{flex:1 1 0;min-width:0;position:relative;overflow:hidden}#hdView canvas{position:absolute;inset:0}#hdPicBox{cursor:move;touch-action:none;background:#14120f}#hdPicImg{position:absolute;left:0;top:0;max-width:none;max-height:none;transform-origin:0 0;pointer-events:none;user-select:none}" +
    "#hdDots .hdDot{position:absolute;width:13px;height:13px;margin:-7px 0 0 -7px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #000,inset 0 0 0 1px #000;background:rgba(255,255,255,.08);cursor:grab;touch-action:none}#hdDots .hdDot.mine{border-color:var(--tiger,#f59e2b)}#hdDots .hdDot:hover,#hdDots .hdDot:focus-visible{background:rgba(245,158,43,.55);outline:none}#cspane-head .hdSide{display:flex;flex-direction:column;gap:7px}#hdNote{min-height:1.2em;font-size:.74rem;color:var(--dim)}#hdOut{max-width:100%;max-height:260px;border-radius:7px;display:block}#cspane-head textarea{width:100%;box-sizing:border-box}";
  function note(t, bad) { var n = $("hdNote"); if (n) { n.textContent = t || ""; n.style.color = bad ? "var(--bad,#e66)" : ""; } }
  function el(t, a, kids) { var e = document.createElement(t), k; for (k in a || {}) if (k === "text") e.textContent = a[k]; else if (k.slice(0, 2) === "on") e[k] = a[k]; else if (a[k] != null && a[k] !== false) e.setAttribute(k, a[k]); (kids || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; }
  var btn = function (id, text, title, fn, o) { return el("button", Object.assign({ type: "button", class: "ghost gbtn", id: id, title: title, "aria-label": title, text: text, onclick: fn }, o || {})); };
  var json = function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "refused (" + r.status + ")"); return j; }); };
  var post = function (u, b) { return fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(json); };

  // ---- the head and its steps back
  var snap = function () { return JSON.stringify(U.S); };
  var both = function (S, P) { return { S: S || snap(), P: P || (U.pic ? JSON.stringify(U.pic.P) : ""), of: U.pic }; };
  function step(before, P) { if (before && before !== snap()) { U.undo.push(both(before, P)); if (U.undo.length > 80) U.undo.shift(); U.redo = []; } steps(); }
  function steps() { var a = $("hdUndo"), b = $("hdRedo"), k = $("hdKeep"); if (a) a.disabled = !U.undo.length; if (b) b.disabled = !U.redo.length; if (k) { k.disabled = !U.info.character; k.textContent = snap() === U.kept ? "✓ Kept with " + U.info.character : U.info.character ? "💾 Keep with " + U.info.character : "💾 Keep"; k.title = U.info.character ? "The head stays with this character and is here again next time" : "Save the character first (its name), then the head can be kept with it"; } }
  function change(fn) { var b = snap(); fn(U.S); U.S = H().clean(U.S, U.D); step(b); paint(); see(); }
  function back(from, to) { if (!from.length) return; to.push(both()); var b = from.pop(); U.S = JSON.parse(b.S); if (b.P && U.pic && b.of === U.pic) U.pic.P = JSON.parse(b.P); steps(); paint(); see(); }
  function see() { if (U.V) U.V.set(U.S); }
  function reset() { U.undo = []; U.redo = []; }

  function slider(o) { // {id, label, min, max, step, get, set, say, zero}
    var r = el("input", { type: "range", id: o.id, min: o.min, max: o.max, step: o.step || 0.01, "aria-label": o.label }), out = el("output", { title: "Click: back to " + (o.zero ? o.say(o.zero) : "0") }), b = null;
    var show = function () { var v = o.get(); r.value = v; out.textContent = o.say(v); };
    r.oninput = function () { if (b === null) b = snap(); o.set(Number(r.value)); out.textContent = o.say(o.get()); see(); }; r.onchange = function () { U.S = H().clean(U.S, U.D); if (b !== null) step(b); b = null; };
    out.onclick = r.ondblclick = function () { change(function () { o.set(o.zero || 0); }); }; show();
    return el("label", { class: "hdRow" }, [el("span", { text: o.label }), r, out]);
  }
  var pct = function (v) { return Math.round(v * 100) + " %"; }, deg = function (v) { return Math.round(v) + "°"; };
  // a measure's slider says how far the face is from the usual one, the start included
  function measure(m) {
    var k = m[0], mm = m[3], base = function () { var b = U.base || (U.base = {}), key = JSON.stringify([U.S.g, U.S.from, U.S.seed, U.S.vary, U.S.own]); if (U.bk !== key) { U.bk = key; var c = JSON.parse(snap()); c.m = {}; U.base = b = H().measures(U.D, c); } return b[k]; };
    return slider({ id: "hdm_" + k, label: m[2], min: -4, max: 4, step: 0.05, zero: 0, get: function () { return U.S.m[k] || 0; }, set: function (v) { if (v) U.S.m[k] = v; else delete U.S.m[k]; }, say: function (v) { var t = (base() + v) * mm; return (t > 0 ? "+" : "") + t.toFixed(1) + " mm"; } });
  }

  var PAGES = {
    shape: function (b) {
      b.appendChild(el("div", { class: "hdBar" }, [
        btn("hdRandom", "🎲 A new head", "Another person altogether", function () { change(function (S) { Object.assign(S, H().random(S)); }); }),
        btn("hdLittle", "🎲 A little different", "The same person, some features moved a little", function () { change(function (S) { Object.assign(S, H().random(S, "little")); }); }),
        btn("hdPlain", "⟲ Plain", "The plain head the sliders start from", function () { change(function (S) { var f = H().fresh(); S.m = {}; S.own = null; S.seed = 0; S.vary = 0; S.g = f.g; S.from = f.from; }); })]));
      var own = !!U.S.own; if (own) b.appendChild(el("div", { class: "hint", text: "This head was read from a picture - the sliders below change it from there. Start it from ⟲ Plain or 🎲 to use man / woman and the features again." }));
      if (!own) {
        b.appendChild(slider({ id: "hdG", label: "Man ↔ woman", min: 0, max: 1, zero: 0.5, get: function () { return U.S.g; }, set: function (v) { U.S.g = v; }, say: pct }));
        b.appendChild(el("details", { id: "hdFrom", ontoggle: function () { U.group.from = this.open; }, open: U.group.from ? "" : null }, [el("summary", { class: "hint", text: "Features from" })].concat(FROM.map(function (f) { return slider({ id: "hdf_" + f[0], label: f[1], min: 0, max: 1, zero: 0.25, get: function () { return U.S.from[f[0]]; }, set: function (v) { U.S.from[f[0]] = v; }, say: function () { var t = 0; FROM.forEach(function (q) { t += U.S.from[q[0]]; }); return pct(t ? U.S.from[f[0]] / t : 0.25); } }); }))));
        if (U.S.vary) b.appendChild(slider({ id: "hdVary", label: "How special", min: 0.05, max: 1.5, zero: 1, get: function () { return U.S.vary; }, set: function (v) { U.S.vary = v; }, say: pct }));
      }
      GROUPS.forEach(function (g) { b.appendChild(el("details", { id: "hdg_" + g[0], open: U.group[g[0]] ? "" : null, ontoggle: function () { U.group[g[0]] = this.open; } }, [el("summary", { class: "hint", text: g[1] })].concat(U.D.measures.filter(function (m) { return m[1] === g[0]; }).map(measure)))); });
    },
    face: function (b) {
      b.appendChild(el("div", { class: "hdBar", id: "hdFaces" }, [btn("hdf_none", "🙂 Neutral", "No expression, looking straight ahead", function () { change(function (S) { S.e = {}; S.pose.eyes = [0, 0]; }); })].concat(FACES.map(function (f) { return btn("hde_" + f[0], f[1], f[1], function () { change(function (S) { if (S.e[f[0]]) delete S.e[f[0]]; else { FACES.forEach(function (q) { delete S.e[q[0]]; }); S.e[f[0]] = 1; } }); }, { "aria-pressed": U.S.e[f[0]] ? "true" : "false" }); }))));
      FACES.forEach(function (f) { if (U.S.e[f[0]]) b.appendChild(slider({ id: "hds_" + f[0], label: f[1], min: 0, max: 1.5, zero: 1, get: function () { return U.S.e[f[0]] || 0; }, set: function (v) { U.S.e[f[0]] = v; }, say: pct })); });
      b.appendChild(el("details", { open: "", id: "hdTurn" }, [el("summary", { class: "hint", text: "Head and eyes" })].concat([["head", 1, "Turn the head", 60], ["head", 0, "Nod", 40], ["head", 2, "Tilt", 40], ["neck", 1, "Turn the neck", 40], ["neck", 0, "Neck forward", 30], ["eyes", 1, "Look sideways", 40], ["eyes", 0, "Look up", 30]].map(function (p) { return slider({ id: "hdp_" + p[0] + p[1], label: p[2], min: -p[3], max: p[3], step: 0.5, get: function () { return U.S.pose[p[0]][p[1]]; }, set: function (v) { U.S.pose[p[0]][p[1]] = v; }, say: deg }); }))));
      b.appendChild(el("details", { id: "hdFine", open: U.group.fine ? "" : null, ontoggle: function () { U.group.fine = this.open; } }, [el("summary", { class: "hint", text: "One muscle at a time" })].concat(FINE.map(function (f) { return slider({ id: "hdx_" + f[0], label: f[1], min: f[2], max: f[3], get: function () { return U.S.e[f[0]] || 0; }, set: function (v) { if (v) U.S.e[f[0]] = v; else delete U.S.e[f[0]]; }, say: pct }); }))));
    },
    look: function (b) {
      var col = function (k, l) { var i = el("input", { type: "color", id: "hdc_" + k, value: U.S.look[k], "aria-label": l }), was = null; i.oninput = function () { if (was === null) was = snap(); U.S.look[k] = i.value; see(); }; i.onchange = function () { U.S.look[k] = i.value; step(was || ""); was = null; see(); }; return el("label", { class: "hdRow" }, [el("span", { text: l }), i]); };
      b.appendChild(el("div", { class: "hdBar" }, [["#f0cdb6", "Fair"], ["#e3b79c", "Light"], ["#c98f72", "Tan"], ["#a06a4c", "Olive"], ["#7a4e38", "Brown"], ["#4d3022", "Dark"]].map(function (s) { var q = btn("hdsk_" + s[1], s[1], "Skin: " + s[1], function () { change(function (S) { S.look.skin = s[0]; }); }); q.style.borderLeft = "12px solid " + s[0]; return q; })));
      [["skin", "Skin"], ["lips", "Lips"], ["brows", "Brows and hair"], ["eyes", "Eyes"]].forEach(function (c) { b.appendChild(col(c[0], c[1])); });
      var ck = function (k, l) { var i = el("input", { type: "checkbox", id: "hdl_" + k }); i.checked = !!U.S.look[k]; i.onchange = function () { change(function (S) { S.look[k] = i.checked; }); }; return el("label", { class: "hdBar hint" }, [i, document.createTextNode(l)]); };
      b.appendChild(ck("hair", "Short hair shaded on the head")); b.appendChild(ck("clay", "Clay: one grey, only the shape"));
      b.appendChild(el("div", { class: "hint help", text: "The head has no hair of its own. ✨ Real picture gives it the hair your words ask for." }));
    },
    pic: function (b) {
      b.appendChild(el("div", { class: "hint help", text: "Take a picture from the front. bitGen finds the face and puts 32 points on it, on this computer. Drag the ones that are not quite right: the head follows at once. The points you place yourself count most - with all of them in the right place the head comes close. A picture shows width and height, not depth: look from the side and finish the nose and chin with the sliders. Use a picture of a character, or of a person who agreed." }));
      b.appendChild(el("div", { class: "hdBar" }, [U.info.picture ? btn("hdFromChar", "👤 " + U.info.character + "'s picture", "Their first picture", function () { read("/api/characters/" + encodeURIComponent(U.info.character) + "/file/" + encodeURIComponent(U.info.picture), U.info.picture); }) : null,
        btn("hdFromFile", "📂 A picture…", "A picture from this computer", function () { $("hdFile").click(); }), root.H3CharCreate && root.H3CharCreate.picked() ? btn("hdFromGen", "🎨 The one picked in Create images", "The picture selected in 🎨 Create images", function () { read(root.H3CharCreate.picked(), "generated.png"); }) : null]));
      var f = el("input", { type: "file", id: "hdFile", accept: "image/*", style: "display:none" }); f.onchange = function () { if (f.files[0]) read(URL.createObjectURL(f.files[0]), f.files[0].name); f.value = ""; }; b.appendChild(f);
      if (!U.pic) return; var again = function () { U.S = H().clean(U.S, U.D); refit(); };
      b.appendChild(slider({ id: "hdPg", label: "Man ↔ woman", min: 0, max: 1, zero: 0.5, get: function () { return U.S.g; }, set: function (v) { U.S.g = v; again(); }, say: pct }));
      b.appendChild(slider({ id: "hdFar", label: "The camera was", min: 0.3, max: 3, step: 0.05, zero: 1, get: function () { return U.pic.far; }, set: function (v) { U.pic.far = v; again(); }, say: function (v) { return v.toFixed(2) + " m off"; } }));
      b.appendChild(el("div", { class: "hint", id: "hdFit" })); fitNote();
      b.appendChild(el("div", { class: "hdBar" }, [btn("hdPicFace", "⊡ The face", "The whole face in the picture's window", function () { frame(); })]));
    },
    make: function (b) {
      var w = H().words(U.D, U.S), who = el("textarea", { id: "hdWho", rows: 2, spellcheck: "false", "aria-label": "Who they are" }), extra = el("textarea", { id: "hdExtra", rows: 2, spellcheck: "false", placeholder: "Hair, clothes, light … e.g. long wavy auburn hair, a green jumper", "aria-label": "Hair, clothes, light" }), st = el("select", { id: "hdStyle", "aria-label": "Picture style" });
      who.value = U.who != null ? U.who : U.info.look || "a person"; extra.value = U.extra || ""; who.oninput = function () { U.who = who.value; }; extra.oninput = function () { U.extra = extra.value; };
      b.appendChild(el("div", { class: "chLbl", text: "Who" })); b.appendChild(who); b.appendChild(el("div", { class: "chLbl", text: "Hair, clothes, light" })); b.appendChild(extra);
      b.appendChild(el("div", { class: "hint", id: "hdWords", text: "In words: " + w.shape.concat(w.face).join(", ") + "." }));
      b.appendChild(el("div", { class: "chForm" }, [el("label", { for: "hdStyle", text: "Style" }), st])); styles(st);
      var fr = el("input", { type: "checkbox", id: "hdFaceToo" }); fr.checked = !!U.faceToo && !!U.info.picture; fr.disabled = !U.info.picture; fr.onchange = function () { U.faceToo = fr.checked; styleNote(); };
      b.appendChild(el("label", { class: "hdBar hint", style: "flex-wrap:nowrap", title: "Two pictures go along: theirs for who they are, the head for angle and expression" }, [fr, el("span", { style: "flex:1", text: "Keep the face of their own picture, take only the angle and the expression from the head" })]));
      b.appendChild(el("div", { class: "hint", id: "hdStyleNote" }));
      b.appendChild(btn("hdReal", "✨ Real picture", "A photo of this person, made by the picture style above from the head as you see it", real, { class: "ghost gbtn chGo" }));
      b.appendChild(el("img", { id: "hdOut", alt: "The picture made from the head", style: U.out ? "" : "display:none", src: U.out || null }));
      b.appendChild(el("div", { class: "chLbl", text: "The head itself" }));
      b.appendChild(el("div", { class: "hdBar" }, [btn("hdPhoto", "📷 This view", "A picture of the head as you see it, in the Gallery and the Assets", function () { photo(false); }), btn("hdSheet", "📷 Five sides", "Front, three quarters, both sides and the back on one picture", function () { photo(true); }),
        btn("hdGlb", "⤓ .glb", "A 3D model with all its expressions, a neck and eyes that turn - in the project's 3D models and on this computer", glb), btn("hdSketch", "📏 Into the Sketcher", "The head as it stands, in the model that is open there, in real size", sketch)]));
    },
  };
  var TABS = [["shape", "🗿 Shape"], ["face", "🙂 Expression"], ["look", "🎨 Colours"], ["pic", "📷 From a picture"], ["make", "✨ Make"]];
  function paint() {
    var b = $("hdPage"); if (!b || !U.S) return; var y = b.parentNode.scrollTop; b.textContent = ""; TABS.forEach(function (t) { var q = $("hdt_" + t[0]); if (q) q.setAttribute("aria-pressed", String(U.tab === t[0])); }); PAGES[U.tab](b); b.parentNode.scrollTop = y; steps(); dots();
  }

  // ---- from a picture: the picture on the left with its points, the head on the right, following
  function picture(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error("that picture could not be read")); }; i.src = src; }); }
  function read(src, name) {
    if (U.busy) return; U.busy = true; note("Looking for the face… (the first time takes a few seconds)");
    return picture(src).then(function (img) { return root.H3HeadFace.find(img).catch(function (e) { return { none: e.message, n: 0 }; }).then(function (f) {
      var W = img.naturalWidth, h = img.naturalHeight, m = Math.min(W, h) * 0.6, box = f.none ? [(W - m) / 2, (h - m) / 2, m, m] : f.box, was = snap();
      U.pic = { img: img, name: name, box: box, P: H().startKeys(U.D, f.none ? null : f.keys, box), far: 1, mm: 0, v: null }; U.S.pose = { neck: [0, 0, 0], head: [0, 0, 0], eyes: [0, 0] }; if (!f.none) colour(f); refit(); step(was); paint(); frame();
      note(f.none ? "No face found by itself in " + name + " - drag the points onto it by hand, the chin and the eyes first." : (f.n > 1 ? "There are " + f.n + " faces in it - the largest was taken. " : "") + "The points are on " + name + ". Drag the ones that are not quite right."); }); })
      .catch(function (e) { note("✗ " + e.message, true); }).then(function () { U.busy = false; });
  }
  function refit(mark) {
    var p = U.pic, was = mark ? snap() : "", r = H().fit(U.D, p.P, { trust: 60 + 3 * p.P.filter(function (q) { return q.w === 1; }).length, err: 1.5, far: p.far, g: U.S.g, from: U.S.from }); p.mm = r.mm;
    U.S.own = r.own; U.S.m = {}; U.S.e = r.e; U.S.pose.head = r.turn.map(function (q) { return Math.round(q * 10) / 10; }); U.S.pose.eyes = [U.S.pose.head[0] * 0.6, -U.S.pose.head[1]];   /* into the camera */ U.S = H().clean(U.S, U.D); if (mark) step(was); if (U.V) { U.V.cam = { yaw: 0, pitch: 0, dist: 0.95 }; } see(); fitNote();
  }
  function fitNote() { var n = $("hdFit"), p = U.pic; if (n && p) { var k = p.P.filter(function (q) { return q.w === 1; }).length; n.textContent = "The head's points lie " + p.mm.toFixed(1) + " mm from the picture's on average · " + k + " of 32 placed by you."; } }
  function frame() { var p = U.pic, b = $("hdPicBox"); if (!p || !b) return; var r = b.getBoundingClientRect(), xs = p.P.map(function (q) { return q.x; }), ys = p.P.map(function (q) { return q.y; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys), s = Math.min(r.width / (x1 - x0), r.height / (y1 - y0)) * 0.72; p.v = { s: s, x: r.width / 2 - s * (x0 + x1) / 2, y: r.height / 2 - s * (y0 + y1) / 2 }; dots(); }
  function dots() {
    var p = U.pic, b = $("hdPicBox"); if (!b) return; var on = U.tab === "pic" && !!p; if ((b.style.display !== "none") !== on) { b.style.display = on ? "block" : "none"; if (U.V) U.V.draw(); } if (!on) return; if (!p.v) return frame();
    var i = $("hdPicImg"); if (i.src !== p.img.src) i.src = p.img.src; i.style.width = p.img.naturalWidth + "px"; i.style.transform = "translate(" + p.v.x + "px," + p.v.y + "px) scale(" + p.v.s + ")";
    var o = $("hdDots"); while (o.children.length < p.P.length) { o.appendChild(el("div", { class: "hdDot", "data-k": o.children.length, title: H().KEYS[o.children.length][1], role: "button", tabindex: "0", "aria-label": H().KEYS[o.children.length][1] })); }
    p.P.forEach(function (q, k) { var d = o.children[k]; d.style.left = p.v.x + q.x * p.v.s + "px"; d.style.top = p.v.y + q.y * p.v.s + "px"; d.classList.toggle("mine", q.w === 1); });
  }
  function picMouse(b) {
    var g = null, w = 0, at = function (e) { var r = b.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, later = function () { if (!w) w = requestAnimationFrame(function () { w = 0; refit(); }); };
    b.addEventListener("pointerdown", function (e) { if (e.button || !U.pic) return; var k = e.target.dataset && e.target.dataset.k, a = at(e); g = k != null ? { k: +k, was: snap(), P: JSON.stringify(U.pic.P), dx: 0, dy: 0 } : { x: a[0] - U.pic.v.x, y: a[1] - U.pic.v.y }; if (g.was) { var q = U.pic.P[g.k]; g.dx = U.pic.v.x + q.x * U.pic.v.s - a[0]; g.dy = U.pic.v.y + q.y * U.pic.v.s - a[1]; note(H().KEYS[g.k][1]); } b.setPointerCapture(e.pointerId); e.preventDefault(); });
    b.addEventListener("pointermove", function (e) { if (!g) return; var a = at(e), v = U.pic.v; if (g.was) { var q = U.pic.P[g.k]; q.x = (a[0] + g.dx - v.x) / v.s; q.y = (a[1] + g.dy - v.y) / v.s; q.w = 1; g.moved = true; later(); } else { v.x = a[0] - g.x; v.y = a[1] - g.y; } dots(); });
    var up = function () { if (g && g.moved) { refit(); step(g.was, g.P); } g = null; }; b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
    b.addEventListener("wheel", function (e) { if (!U.pic) return; e.preventDefault(); var a = at(e), v = U.pic.v, k = Math.pow(1.0015, -e.deltaY); k = Math.max(0.02, Math.min(12, v.s * k)) / v.s; v.x = a[0] - (a[0] - v.x) * k; v.y = a[1] - (a[1] - v.y) * k; v.s *= k; dots(); }, { passive: false });
    b.addEventListener("keydown", function (e) { var k = e.target.dataset && e.target.dataset.k, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k == null || !d || !U.pic) return; e.preventDefault(); e.stopPropagation(); var was = snap(), P = JSON.stringify(U.pic.P), q = U.pic.P[k], s = (e.shiftKey ? 5 : 1) / U.pic.v.s; q.x += d[0] * s; q.y += d[1] * s; q.w = 1; refit(); step(was, P); dots(); });
  }
  // skin, lips and eyes from the picture: the middle value of its pixels at those points
  function colour(f) {
    try { var p = U.pic, D = U.D, c = document.createElement("canvas"), k = Math.min(1, 700 / Math.max(p.img.width, p.img.height)); c.width = Math.round(p.img.width * k); c.height = Math.round(p.img.height * k); var x = c.getContext("2d"); x.drawImage(p.img, 0, 0, c.width, c.height); var d = x.getImageData(0, 0, c.width, c.height).data, take = { skin: [], lips: [], brows: [] }, get = function (w, X, Y) { X = Math.round(X * k); Y = Math.round(Y * k); var o = 4 * (Y * c.width + X); if (X >= 0 && Y >= 0 && X < c.width && Y < c.height) take[w].push([d[o], d[o + 1], d[o + 2]]); };
      f.points.forEach(function (q) { var a = D.part[q.i], w = D.g_left_cheek_region[q.i] || D.g_right_cheek_region[q.i] || D.g_forehead_region[q.i] ? "skin" : a === 1 || a === 2 ? "lips" : ""; if (w) get(w, q.x, q.y); }); f.brow.forEach(function (q) { get("brows", q[0], q[1]); });
      Object.keys(take).forEach(function (w) { var t = take[w]; if (t.length < 5) return; U.S.look[w] = "#" + [0, 1, 2].map(function (j) { var v = t.map(function (q) { return q[j]; }).sort(function (a, b) { return a - b; })[Math.floor(t.length * (w === "skin" ? 0.8 : w === "brows" ? 0.25 : 0.5))]; return ("0" + v.toString(16)).slice(-2); }).join(""); }); } catch (e) { /* a picture from elsewhere: its colours stay unread */ }
  }
  // ---- ✨ 📷 ⤓
  function styles(sel) {
    var fill = function () { sel.textContent = ""; U.styles.styles.forEach(function (s) { sel.appendChild(el("option", { value: s.id, text: s.name + (U.styles.image_slots[s.id] ? "" : U.styles.swap[s.id] ? "" : "  (words only)") })); }); var pd = $("styleSel"), want = U.style || (pd && pd.value); if (want) sel.value = want; if (!sel.value && sel.options.length) sel.selectedIndex = 0; U.style = sel.value; styleNote(); };
    sel.onchange = function () { U.style = sel.value; styleNote(); };
    if (U.styles) fill(); fetch("/api/styles?kind=image").then(json).then(function (j) { U.styles = { styles: j.styles || [], image_slots: j.image_slots || {}, swap: j.ref_capable || {} }; if (document.contains(sel)) fill(); }).catch(function (e) { note("✗ " + e.message, true); });
  }
  function takes() { var s = U.styles, id = U.style; return s ? s.image_slots[id] || (s.swap[id] ? 3 : 0) : 0; }
  function styleNote() { var n = $("hdStyleNote"), t = takes(); if (n) n.textContent = !t ? "This style takes no pictures: the head goes in as words only, so the likeness is loose. A style with picture slots follows the head itself." : U.faceToo && t < 2 ? "This style takes one picture - only the head goes along." : ""; }
  var cam = function () { return { view: { yaw: U.V.cam.yaw, pitch: U.V.cam.pitch }, dist: U.V.cam.dist }; };
  var png = function (c) { return new Promise(function (ok) { c.toBlob(ok, "image/png"); }); };
  function real() {
    var C = root.H3CharCreate; if (!C || U.busy) return; if (!U.style) return note("✗ pick a picture style first", true);
    var t = takes(), two = U.faceToo && t >= 2 && U.info.picture, imgs = [], n = U.name || "head"; U.busy = true; note("Queuing…");
    var go = t ? V().picture(U.S, Object.assign({ w: 1024, h: 1024, bg: "#c9c9c9" }, cam())).then(png).then(function (b) { return fetch("/api/head3d/guide?what=view&name=" + encodeURIComponent(n), { method: "POST", body: b }).then(json); }).then(function (g) { imgs.push(g.name); if (two) return post("/api/head3d/face", { name: U.info.character }).then(function (f) { imgs.unshift(f.name); }); }) : Promise.resolve();
    go.then(function () { var body = { prompt: H().prompt(U.D, U.S, { who: $("hdWho") ? $("hdWho").value : U.who, extra: U.extra, pictures: imgs.length }), style_id: U.style }; if (imgs.length) { body.images = imgs; body.refs_offered = imgs.length; }
      return C.make(body, function (s) { note(s); }, function (urls) { U.out = urls[0]; var o = $("hdOut"); if (o) { o.src = U.out; o.style.display = "block"; } note("✓ Done - it is in 🎨 Create images too, ready for 🪪 a character sheet."); }); })
      .catch(function (e) { note("✗ " + e.message, true); }).then(function () { U.busy = false; });
  }
  function photo(five) {
    var n = (U.name || "head") + (five ? "_head_five_sides" : "_head");
    return (five ? V().sheet(U.S, ["front", "three", "left", "right", "back"], { bg: "#c9c9c9" }) : V().picture(U.S, Object.assign({ w: 1536, h: 1536, bg: "#c9c9c9" }, cam()))).then(png).then(function (b) { return fetch("/api/imagesave?ext=png&name=" + encodeURIComponent(n), { method: "POST", body: b }).then(json); }).then(function (j) { note("✓ " + j.name + " is in the Gallery and the Assets."); }).catch(function (e) { note("✗ " + e.message, true); });
  }
  var stem = function () { return (U.name || "head").replace(/[^\w-]+/g, "_").replace(/^_+|_+$/g, "") || "head"; };
  function store(bytes, file) { return fetch("/api/tlcanvas/model?name=" + encodeURIComponent(file), { method: "POST", body: new Blob([bytes], { type: "model/gltf-binary" }) }).then(json); }
  function glb() {
    var b = H().glb(U.D, U.S, { name: stem() }), f = stem() + "_head.glb"; return store(b, f).then(function (j) { var a = el("a", { href: URL.createObjectURL(new Blob([b], { type: "model/gltf-binary" })), download: f }); document.body.appendChild(a); a.click(); a.remove(); note("✓ " + (j.name || f) + " is in the project's 3D models, and downloaded."); }).catch(function (e) { note("✗ " + e.message, true); });
  }
  function sketch() {
    var b = H().glb(U.D, U.S, { name: stem(), baked: true }), f = stem() + "_head_still.glb"; note("Opening the Sketcher…");
    return store(b, f).then(function (j) { $("chMaskDlg").close(); return root.H3BuildCard.ready().then(function () { return root.H3PushPull.importModel(j.name || f); }).then(function () { var m = $("chDlgMsg"), d = $("chDlg"); if (m && d && d.open) m.textContent = "✓ The head is in the 📏 Sketcher - Save or Cancel here to see it."; }); }).catch(function (e) { note("✗ " + e.message, true); });
  }
  function keep() { if (!U.info.character) return; post("/api/head3d", { name: U.info.character, head: U.S }).then(function () { U.kept = snap(); steps(); note("✓ Kept with " + U.info.character + "."); }).catch(function (e) { note("✗ " + e.message, true); }); }

  function build() {
    var p = $("cspane-head"); if (p.firstChild) return; if (!$("hdCss")) document.head.appendChild(el("style", { id: "hdCss", text: css }));
    var box = el("div", { id: "hdPicBox", style: "display:none", "aria-label": "The picture with its points" }, [el("img", { id: "hdPicImg", alt: "", draggable: "false" }), el("div", { id: "hdDots" })]); picMouse(box);
    var stage = el("div", { class: "chStage hdStage" }, [box, el("div", { id: "hdView" }, [el("canvas", { id: "hdCanvas", "aria-label": "The 3D head - drag to look round it, Shift and drag to turn the head itself, wheel to come nearer" })])]);
    p.appendChild(el("div", { class: "chMain" }, [stage, el("div", { class: "hdBar chBar" }, [["front", "Front"], ["three", "¾"], ["left", "Left"], ["right", "Right"], ["back", "Back"]].map(function (v) { return btn("hdv_" + v[0], v[1], "Look at it: " + v[1], function () { U.V.look(v[0]); }); }).concat([el("span", { style: "flex:1" }), btn("hdUndo", "↶", "Undo", function () { back(U.undo, U.redo); }), btn("hdRedo", "↷", "Redo", function () { back(U.redo, U.undo); }), btn("hdKeep", "💾 Keep", "", keep)])), el("div", { class: "hint help", text: "Drag to look round it, wheel to come nearer, Shift and drag to turn the head itself. Click a slider's number to put it back." }), el("div", { id: "hdNote", role: "status" })]));
    p.appendChild(el("div", { class: "chSide" }, [el("div", { class: "hdSide" }, [el("div", { class: "hdTabs" }, TABS.map(function (t) { return btn("hdt_" + t[0], t[1], t[1], function () { U.tab = t[0]; paint(); }); })), el("div", { id: "hdPage", class: "hdSide" })])]));
    p.addEventListener("keydown", function (e) { if (!(e.ctrlKey || e.metaKey) || /^(TEXTAREA)$/.test(e.target.tagName)) return; var k = e.key.toLowerCase(); if (k === "z" && !e.shiftKey) { back(U.undo, U.redo); e.preventDefault(); e.stopPropagation(); } else if (k === "y" || k === "z") { back(U.redo, U.undo); e.preventDefault(); e.stopPropagation(); } });
    if (root.ResizeObserver) new ResizeObserver(function () { if (U.V) U.V.draw(); }).observe(stage);
  }
  function show(name) {
    build(); name = name && name !== "unnamed" ? name : "";
    if (!U.V) { var was = null; note("Loading the head…"); U.V = V().open($("hdCanvas"), { bg: "#33302c", onturn: function (a) { if (was === null) was = snap(); U.S.pose.head = a.map(function (x) { return Math.max(-60, Math.min(60, x)); }); see(); }, onturned: function () { step(was || ""); was = null; paint(); } }); U.V.ready.catch(function (e) { U.V = null; note("✗ " + e.message, true); }); }
    var v = U.V; return v.ready.then(function () { U.D = v.D; if (U.S && name === U.name) { paint(); see(); return; }
      return fetch("/api/head3d?name=" + encodeURIComponent(name)).then(json).then(function (j) { U.name = name; U.info = j; U.S = H().clean(j.head || Object.assign(H().fresh(), { g: / woman\b/.test(j.look || "") ? 1 : / man\b/.test(j.look || "") ? 0 : 0.5 }), U.D); U.kept = j.head ? snap() : ""; U.who = null; U.extra = ""; U.pic = null; U.out = ""; U.faceToo = false; reset(); note(j.head ? "" : ""); paint(); see(); }); }).catch(function (e) { note("✗ " + e.message, true); });
  }
  // ✏ the character editor: 🗿 beside its picture buttons
  function editorButton() { var a = $("chAddPic"); if (!a || $("chHead3d")) return; var b = el("button", { type: "button", id: "chHead3d", class: a.className, style: "flex:none;align-self:flex-end", title: "3D head: shape their face, give it an expression and an angle, make pictures from it", "aria-label": "3D head", text: "🗿", onclick: function () { if (root.H3CharCreate) root.H3CharCreate.open("head"); } }); a.parentNode.insertBefore(b, a.nextSibling); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", editorButton); else editorButton();
  root.H3HeadUI = { show: show, state: U, paint: paint, change: change, read: read };
})(window);
