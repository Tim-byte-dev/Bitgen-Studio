/* pclayout.js — 🧭 A PICTURE FROM SHAPES (3.536.0), window.PCLayout: the shapes and texts of the page say where things go in a MOSS-Image picture.
 * Tim (24 Dec, verbatim): "can we use shapes in image editor to tell moss where things are placed?"
 *   Draw a shape where something goes (any closed shape - its box counts), Layer ▸ 🧭 Picture from Shapes… (also in the shape's Properties and the layer's right-click
 *   menu): each one gets its words; a text layer is words IN the picture, or room kept clear for the live text. ✨ writes the short words out (the LLM). The picture
 *   comes into a new layer under the shapes, through the render queue (pcdesign.js queueAll with a ticket), and the shapes that were used hide - 👁 Show / Hide
 *   the Layout Shapes brings them back to move them and go again. The words stay on the shapes (L.say, kept in the .bgi).
 * Pure (Node: scripts/test-layout536.js): kindOf, colourName, textLook, isDefault, rows.
 */
(function (root) {
  "use strict";
  const PERSON = /\b(?:man|men|woman|women|girl|boy|lady|guy|person|people|child(?:ren)?|kid|baby|knight|king|queen|princess|prince|wizard|witch|warrior|dancer|singer|musician|artist|model|couple|family|crowd|player|soldier|angel|character|portrait of (?:a|an|my|the))\b/i;
  const kindOf = (say) => (PERSON.test(String(say || "")) ? "character" : "object");
  const COLS = [["black", 17, 17, 17], ["white", 250, 250, 250], ["grey", 128, 128, 128], ["red", 215, 38, 38], ["dark red", 120, 15, 25], ["orange", 245, 140, 30], ["gold", 212, 160, 23], ["yellow", 250, 215, 50], ["cream", 250, 240, 215], ["brown", 120, 75, 45], ["green", 45, 155, 80], ["dark green", 25, 75, 45], ["lime green", 165, 215, 50], ["teal", 20, 160, 160], ["cyan", 40, 215, 245], ["light blue", 145, 195, 240], ["blue", 40, 105, 220], ["dark blue", 20, 40, 95], ["purple", 120, 60, 220], ["pink", 235, 75, 145], ["light pink", 248, 195, 215]];
  function colourName(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "")); if (!m) return ""; const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255]; return COLS.slice().sort((a, b) => Math.hypot(a[1] - c[0], a[2] - c[1], a[3] - c[2]) - Math.hypot(b[1] - c[0], b[2] - c[1], b[3] - c[2]))[0][0]; }
  /** a text layer's letters in words: t = its text, share = its letter height / the page's (pure) */
  function textLook(t, share) {
    const f = String((t && t.font) || "").toLowerCase(), face = /impact|anton|bebas|condensed|oswald/.test(f) ? "heavy condensed sans-serif" : /courier|mono|consol|typewriter/.test(f) ? "typewriter" : /script|brush|hand|segoe print|comic|pacifico|lobster/.test(f) ? "handwritten script" : /(?:^|[^s])serif|times|georgia|garamond|playfair|roman|baskerville|bodoni/.test(f) && !/sans/.test(f) ? "serif" : "sans-serif";
    const s = String((t && t.str) || ""), caps = /[a-z]/i.test(s) && s === s.toUpperCase(), w = +(t && t.weight) || 400;
    return `${share > 0.09 ? "Very large" : share > 0.05 ? "Large" : share > 0.028 ? "Medium-sized" : "Small"} ${w >= 600 ? "bold " : ""}${t && t.italic ? "italic " : ""}${colourName(t && t.color) || "clear"} ${caps ? "uppercase " : ""}${face} lettering, ${(t && t.align) === "left" ? "aligned left" : (t && t.align) === "right" ? "aligned right" : "centred"}, sharp and easy to read`;
  }
  const DEFAULT = /^(?:layer|shape|rectangle|rounded rectangle|rect|square|ellipse|circle|polygon|triangle|star|path|pen path|custom shape|heart|arrow|text|frame|blob)\s*\d*(?:\s+copy(?:\s*\d+)?)?$/i, isDefault = (n) => !String(n || "").trim() || DEFAULT.test(String(n).trim());
  /** the page's layers -> the rows of the dialog. L = [{id, name, type, kind, visible, picked, say, kindSaid, box {x, y, w, h} px, text, look, fill}], W, H (pure) */
  function rows(L, W, H) {
    const can = (L || []).filter((l) => (l.type === "shape" || l.type === "text") && l.kind !== "line" && l.box && l.box.w >= W * 0.01 && l.box.h >= H * 0.008 && !(l.type === "shape" && !l.say && l.box.w * l.box.h > W * H * 0.92)), picked = can.filter((l) => l.picked), used = can.filter((l) => l.say || l.visible);
    const on = picked.length > 1 ? picked : used; return used.concat(picked.filter((l) => !used.includes(l))).map((l) => ({ id: l.id, name: l.name, type: l.type, text: l.type === "text" ? l.text : "", colour: l.fill || "", on: on.includes(l), kind: l.kindSaid || (l.type === "text" ? "text" : kindOf(l.say || l.name)), say: l.say || (l.type === "text" ? l.look || "" : isDefault(l.name) ? "" : l.name), box: [l.box.x / W, l.box.y / H, l.box.w / W, l.box.h / H] }));
  }
  const pure = { kindOf, colourName, textLook, isDefault, rows };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, say = E.say; if (!E.ui || !E.ui.addCmd) return;
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), D = () => E.D || root.PCDoc, boxOf = (L) => (L.canvas && root.PCProof ? root.PCProof.alphaBox(L.canvas, 2) : null);
    const usable = (L) => !!L && (L.type === "text" || (L.type === "shape" && L.shape && L.shape.kind !== "line"));
    const read = () => { const P = new Set(E.picked ? E.picked().map((l) => (l && l.id != null ? l.id : l)) : []); return rows(S.layers.filter(usable).map((L) => ({ id: L.id, name: L.name, type: L.type, kind: L.shape && L.shape.kind, visible: L.visible !== false, picked: P.has(L.id), say: L.say, kindSaid: L.sayKind, box: boxOf(L), text: L.text ? String(L.text.str || "") : "", look: L.text ? textLook(L.text, L.text.size / S.h) : "", fill: L.shape && L.shape.fillOn !== false && !L.shape.fillGrad ? L.shape.fill : L.text ? L.text.color : "" })), S.w, S.h); };
    /** the MOSS-Image style: the prompt docker's own when it is one, else the first there is */
    function styleOf() { const L = typeof styleList !== "undefined" ? styleList : [], ok = (s) => s && s.arch === "moss" && !/_edit/.test(String(s.workflow || "")), sel = doc.getElementById("styleSel") || root.document.getElementById("styleSel"); return L.find((s) => sel && s.id === sel.value && ok(s)) || L.find((s) => ok(s) && s.name === "MOSS-Image") || L.find(ok) || null; }   // eslint-disable-line no-undef
    let last = "";
    /** where it is on the page, small */
    const map = (r) => { const k = 44 / Math.max(S.w, S.h), w = Math.round(S.w * k), h = Math.round(S.h * k), [x, y, a, c] = r.box; return `<svg class="lyMap" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="flex:none;border:1px solid var(--pc-dim);border-radius:2px;background:rgba(128,128,128,.18)"><title>${esc(r.name)}</title><rect x="${(x * w).toFixed(1)}" y="${(y * h).toFixed(1)}" width="${Math.max(2, a * w).toFixed(1)}" height="${Math.max(2, c * h).toFixed(1)}" fill="#f59e2c"/></svg>`; };
    function dialog() {
      if (!S.w) return say("make a new picture first (File ▸ New), then draw a shape where each thing goes"); const R = read();
      if (!R.length) return say("🧭 draw a shape where each thing goes first (▭ Rectangle, ◯ Ellipse …), or a text where words go");
      const KIND = [["object", "thing"], ["character", "person"], ["text", "words in the picture"], ["clear", "keep it clear"]];
      E.ui.dialog("🧭 Picture from Shapes", `<div class="kxrow" style="color:var(--pc-dim)">Each shape says where something goes. Say what it is; MOSS-Image paints the picture around it.</div>
        <div class="kxrow"><textarea id="lyAll" rows="3" style="width:100%" placeholder="The whole picture: the scene, the light, the mood, the style">${esc(S.layoutSay || last)}</textarea></div>
        <div id="lyRows">${R.map((r, i) => `<div class="kxrow lyrow" data-i="${i}" style="align-items:flex-start;gap:6px;margin-top:6px"><input type="checkbox" class="lyOn"${r.on ? " checked" : ""} title="Use this one">
          ${map(r)}
          <select class="lyKind" style="flex:none;width:152px" title="${r.type === "text" ? "words in the picture = MOSS-Image paints them; keep it clear = your live text stays on top and the place behind it is left empty" : "What it is"}">${KIND.filter(([k]) => (r.type === "text" ? k === "text" || k === "clear" : k !== "text")).map(([k, n]) => `<option value="${k}"${k === r.kind ? " selected" : ""}>${n}</option>`).join("")}</select>
          <div style="flex:1;min-width:0"><div style="font-size:12px;color:var(--pc-dim)">${r.type === "text" ? `“${esc(r.text.replace(/\s+/g, " ").slice(0, 80))}”` : esc(r.name)}</div><textarea class="lySay" rows="2" style="width:100%" placeholder="${r.type === "text" ? "How the letters look" : `What goes in ${esc(r.name)}? e.g. a red vintage car, three-quarter view`}">${esc(r.say)}</textarea></div></div>`).join("")}</div>
        <div class="kxrow" style="margin-top:8px"><label title="The colour of each shape is sent with its words"><input type="checkbox" id="lyCol"> Use the shapes' colours</label><label title="They come back with Layer ▸ 👁 Show / Hide the Layout Shapes"><input type="checkbox" id="lyHide" checked> Hide the shapes when the picture is in</label>
          <button type="button" class="ghost" id="lyLlm" title="Your LLM writes your short words out in full. What is where, and the words in the picture, stay as they are">✨ Write it out</button><span id="lyNote" style="color:var(--pc-dim)"></span></div>`,
      (d) => { const j = take(d, R); if (!j) return false; run(j); return undefined; }, { okLabel: "🧭 Make the picture", width: "640px", scroll: true, init: (d) => {
        d.querySelectorAll("textarea").forEach((t) => t.addEventListener("keydown", (e) => { if (e.key !== "Escape") e.stopPropagation(); }));
        const paint = () => d.querySelectorAll(".lyrow").forEach((r) => { const c = r.querySelector(".lyKind").value === "clear"; r.querySelector(".lySay").style.display = c ? "none" : ""; r.style.opacity = r.querySelector(".lyOn").checked ? "" : ".5"; }); d.addEventListener("change", paint); d.addEventListener("input", () => { d.querySelector("#lyNote").textContent = ""; }); paint();
        d.querySelector("#lyLlm").onclick = async (e) => {
          const b = e.currentTarget, note = d.querySelector("#lyNote"), j = take(d, R, true); if (!j) return; b.disabled = true; note.textContent = "writing…";
          try { const sel = root.document.getElementById("llmSel"), go = async () => { const q = await root.fetch("/api/moss/layout/words", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ layout: j.layout, llm_file: sel && sel.value ? String(sel.value).split(/[\\/]/).pop() : "" }) }), k = await q.json().catch(() => ({})); if (!q.ok || !k.ok) throw new Error(k.error || "HTTP " + q.status); return k; };
            const k = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🧭 The LLM writes the layout's words", go) : await go(); if (!d.isConnected) return;
            if (k.caption) d.querySelector("#lyAll").value = k.caption; j.at.forEach((i, n) => { if (k.items[n]) d.querySelector(`.lyrow[data-i="${i}"] .lySay`).value = k.items[n]; }); note.textContent = "written - change what you like";
          } catch (err) { note.textContent = String((err && err.message) || err); } finally { b.disabled = false; }
        };
      } });
    }
    /** the dialog as it stands -> {layout, ids, at, hide} | null (said why); the words are kept on the shapes */
    function take(d, R, soft) {
      const note = d.querySelector("#lyNote"), colours = d.querySelector("#lyCol").checked, items = [], ids = [], at = []; let empty = null;
      d.querySelectorAll(".lyrow").forEach((el) => { const i = +el.dataset.i, r = R[i], L = S.layers.find((x) => x.id === r.id), on = el.querySelector(".lyOn").checked, kind = el.querySelector(".lyKind").value, t = el.querySelector(".lySay"); if (!L || !on) return; const w = t.value.trim();
        if (r.type !== "text" && kind !== "clear" && !w) { empty = empty || t; return; } if (!soft) { L.say = w; L.sayKind = kind; } items.push({ kind, say: w, text: kind === "text" ? r.text : "", colours: colours && kind !== "clear" && /^#[0-9a-f]{6}$/i.test(r.colour) ? [r.colour] : [], box: r.box }); at.push(i); if (kind !== "clear" || r.type !== "text") ids.push(L.id); });
      if (empty && !(soft && items.length)) { note.textContent = "say what goes in this shape, or untick it"; empty.focus(); return null; } if (!items.length) { note.textContent = "tick at least one"; return null; } if (items.length > 24) { note.textContent = "24 at most - untick some"; return null; }
      const caption = d.querySelector("#lyAll").value.trim(); if (!soft) { S.layoutSay = caption; last = caption; } return { layout: { caption, items }, ids, at, hide: d.querySelector("#lyHide").checked };
    }
    function run(j) {
      const PD = root.PCDesign, st = styleOf(); if (!PD || !PD.queueAll) return say("the render queue is not here");
      if (!st) return say("🧭 this needs the MOSS-Image style - Settings ▸ Add-ons ▸ MOSS-Image ▸ Install, then try again");
      const lows = j.ids.map((id) => S.layers.findIndex((l) => l.id === id)).filter((i) => i >= 0), low = lows.length ? Math.min(...lows) : S.layers.length, L = E.makeLayer("Picture from shapes", S.w, S.h, "pixel"); if (S.layers[low] && S.layers[low].parent != null) L.parent = S.layers[low].parent;
      if (!E.structOp("🧭 picture from shapes", () => { S.layers.splice(low, 0, L); S.active = low; })) return undefined;
      const words = (j.layout.caption || j.layout.items.map((q) => q.say || q.text).filter(Boolean).join(", ")).slice(0, 600) || "a picture from shapes", p = { id: L.id, name: L.name, prompt: words, box: { x: 0, y: 0, w: S.w, h: S.h }, shape: "rect", ticket: { style: st.id, layout: j.layout }, hide: j.hide ? j.ids : [] };
      PD.expect([p], ""); PD.queueAll(E, [p]); say(`🧭 ${j.layout.items.length} place${j.layout.items.length === 1 ? "" : "s"} sent to ${st.name} - the picture comes into "${L.name}"`); if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel(); return p;
    }
    const marked = () => S.layers.filter((L) => usable(L) && L.say != null);
    function toggle() { const M = marked(); if (!M.length) return say("no layout shapes on this page yet - Layer ▸ 🧭 Picture from Shapes…"); const show = M.some((L) => L.visible === false); E.structOp(show ? "show the layout shapes" : "hide the layout shapes", () => { for (const L of M) L.visible = show; }); if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel(); return say(show ? "🧭 the layout shapes are shown - move them and make the picture again" : "🧭 the layout shapes are hidden"); }
    E.ui.addCmd("layer.layoutpic", "🧭 Picture from Shapes (MOSS-Image)…", "", dialog, { enabled: () => !!S.w }, ["Layer", "layer.genmask", true]);
    E.ui.addCmd("layer.layoutshow", "👁 Show / Hide the Layout Shapes", "", toggle, { enabled: () => !!S.w && marked().length > 0 }, ["Layer", "layer.layoutpic"]);
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["layer.layoutpic"]);
    E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => { if (!usable(A)) return; const r = doc.createElement("div"); r.className = "kxrow"; r.style.marginTop = "6px"; r.innerHTML = '<button class="ghost" id="ppLayout" title="The shapes and texts on this page say where things go in a MOSS-Image picture">🧭 picture from shapes</button>'; box.appendChild(r); r.firstChild.onclick = dialog; }]);
    E.layoutPic = { dialog, toggle, run, read, styleOf }; void D;
  }
  root.PCLayout = Object.assign({ install }, pure);
})(typeof window !== "undefined" ? window : globalThis);
