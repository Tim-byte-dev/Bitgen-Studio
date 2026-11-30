/* pcrecompose.js — 3.53.0: ✨ RECOMPOSE TO AN ASPECT RATIO (IMAGE-EDITOR-GAP Round 2 item 7), window.PCRecompose.
 *
 * Tim (verbatim): "continue please" (the Photoshop catch-up, Round 2).
 *
 * Image ▸ ✨ Recompose…: the picture made into another shape - square for a post, 9:16 for a phone story, 16:9 for a
 * screen - WITHOUT cutting anything off: the canvas grows to the new shape (the picture kept where you anchor it - the
 * middle, a side, a corner) and the new room is painted in by your image model to continue the scene (✨ outpaint,
 * through ⏳ Pending, the result a new layer). ○ Leave the new room as it is = only the canvas (transparent, or the
 * background colour on a Background layer). The canvas change and the fill are their own undo steps.
 * Pure (Node: scripts/test-ie35300.js): RATIOS, parseRatio(s), recomposeSize(w, h, r), placeOf(w, h, W, H, ax, ay),
 * newRoomMask(w, h, W, H, ax, ay, grow).
 */
(function (root) {
  "use strict";
  const RATIOS = ["1:1", "4:5", "5:4", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16", "21:9"];
  /** "16:9" / "1.5" -> 1.777… (width / height); bad = 0 */
  function parseRatio(s) {
    const m = /^\s*(\d+(?:\.\d+)?)\s*[:x/]\s*(\d+(?:\.\d+)?)\s*$/i.exec(String(s || "")); if (m) return +m[2] > 0 ? +m[1] / +m[2] : 0;
    const v = parseFloat(s); return v > 0 && v < 20 ? v : 0;
  }
  /** the canvas grown (never cut) to width / height = r -> {W, H} (at most 16384 a side) */
  function recomposeSize(w, h, r) {
    if (!(r > 0)) return { W: w, H: h };
    let W = w, H = h;
    if (w / h < r) W = Math.round(h * r); else H = Math.round(w / r);
    return { W: Math.min(16384, W), H: Math.min(16384, H) };
  }
  /** where the old picture sits in the new canvas (as Canvas Size puts it) */
  function placeOf(w, h, W, H, ax, ay) { return { x: Math.round((W - w) * (ax == null ? 0.5 : ax)), y: Math.round((H - h) * (ay == null ? 0.5 : ay)), w, h }; }
  /** the new room (255), reaching `grow` px into the old picture so the fill blends into it */
  function newRoomMask(w, h, W, H, ax, ay, grow) {
    const p = placeOf(w, h, W, H, ax, ay), g = Math.max(0, Math.round(grow || 0)), m = new Uint8Array(W * H).fill(255);
    // the old picture minus the grown edge - but only on the sides where new room was added
    const x0 = p.x + (p.x > 0 ? g : 0), y0 = p.y + (p.y > 0 ? g : 0), x1 = p.x + w - (p.x + w < W ? g : 0), y1 = p.y + h - (p.y + h < H ? g : 0);
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) m.fill(0, y * W + Math.max(0, x0), y * W + Math.min(W, x1));
    return m;
  }

  function install(E) {
    const S = E.S;
    const say = (t) => (E.say ? E.say(t) : null);
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.recompose." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.recompose." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    function run(o) {
      if (!S.w) return say("open a picture first"), null;
      const r = parseRatio(o.ratio); if (!r) return say("✨ Recompose: a ratio like 16:9"), null;
      const w = S.w, h = S.h, { W, H } = recomposeSize(w, h, r), ax = o.ax == null ? 0.5 : +o.ax, ay = o.ay == null ? 0.5 : +o.ay;
      store.set("last", { ratio: o.ratio, ax, ay, fill: o.fill !== false, words: o.words || "" });
      if (W === w && H === h) return say(`✨ Recompose: the picture is already ${o.ratio}`), { W, H, same: true };
      if (!E.img || !E.img.canvas) return say("the canvas tools are not loaded (reload the page)"), null;
      E.img.canvas(W, H, ax, ay);
      if (o.fill === false || !E.runAI) { say(`✨ recomposed to ${o.ratio} (${W}×${H}) - the new room is left as it is`); return { W, H }; }
      const grow = Math.max(8, Math.round(Math.min(w, h) / 48)), mask = newRoomMask(w, h, W, H, ax, ay, grow);
      const prompt = String(o.words || "").trim() || "the same scene continues naturally beyond the edges, seamless, same style and light";
      E.runAI({ mode: "generate", fillKind: "expand", mask, prompt, direct: true, keep: E.layer && E.layer(), label: "✨ recompose " + o.ratio });
      say(`✨ recomposed to ${o.ratio} (${W}×${H}) - the new room is being painted in (⏳ Pending), it comes in as a new layer`);
      return { W, H, mask };
    }
    function dialog() {
      if (!S.w) return say("open a picture first"), null;
      const last = store.get("last", { ratio: "1:1", ax: 0.5, ay: 0.5, fill: true, words: "" });
      let ax = last.ax, ay = last.ay;
      const esc = (t) => String(t).replace(/[<&"]/g, (c) => ({ "<": "&lt;", "&": "&amp;", '"': "&quot;" }[c]));
      return E.ui.dialog("✨ Recompose", `
        <div class="kxrow"><span>Shape</span><select id="rcR">${RATIOS.map((x) => `<option${x === last.ratio ? " selected" : ""}>${x}</option>`).join("")}</select> <b id="rcSz" style="margin-left:8px;color:var(--pc-dim)"></b></div>
        <div class="kxrow"><span>Keep the picture</span><div id="rcAnc" style="display:grid;grid-template-columns:repeat(3,22px);gap:2px">${[0, 0.5, 1].map((y) => [0, 0.5, 1].map((x) => `<button type="button" class="ghost" data-x="${x}" data-y="${y}" style="width:22px;height:22px;padding:0">${x === ax && y === ay ? "●" : "·"}</button>`).join("")).join("")}</div></div>
        <div class="kxrow"><span>New room</span><select id="rcFill"><option value="ai"${last.fill !== false ? " selected" : ""}>✨ Paint it in (your image model)</option><option value="none"${last.fill === false ? " selected" : ""}>Leave it as it is</option></select></div>
        <div class="kxrow"><span>Words</span><input id="rcWords" type="text" value="${esc(last.words || "")}" placeholder="optional - what is out there (empty = the scene continues)" style="flex:1"></div>
        <div class="kxrow" style="color:var(--pc-dim)">Nothing is cut off - the canvas grows to the new shape and the new room is painted in.</div>`,
        (d) => { run({ ratio: d.querySelector("#rcR").value, ax, ay, fill: d.querySelector("#rcFill").value !== "none", words: d.querySelector("#rcWords").value }); },
        { okLabel: "✨ Recompose", init(d) {
          const sz = () => { const s = recomposeSize(S.w, S.h, parseRatio(d.querySelector("#rcR").value)); d.querySelector("#rcSz").textContent = `${S.w}×${S.h} → ${s.W}×${s.H}`; };
          d.querySelector("#rcR").onchange = sz; sz();
          d.querySelectorAll("#rcAnc button").forEach((b) => { b.onclick = () => { ax = +b.dataset.x; ay = +b.dataset.y; d.querySelectorAll("#rcAnc button").forEach((x) => { x.textContent = x === b ? "●" : "·"; }); }; });
        } });
    }
    E.recompose = { run, dialog };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("image.recompose", "✨ Recompose…", "", () => dialog(), { enabled: () => !!S.w }, ["Image", "image.restyle"]);
  }

  const api = { RATIOS, parseRatio, recomposeSize, placeOf, newRoomMask, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCRecompose = api;
})(typeof window !== "undefined" ? window : globalThis);
