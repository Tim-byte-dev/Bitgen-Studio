/* bitGen Studio — ext/timelinedock/tlclipkeys.js (3.524.0): THE PICKED CLIP - removed, copied, pasted, doubled with the keys; window.TlClipKeys.
 *
 * Tim (23 Dec 2026): "do an audit of timeline". Over the layers Delete did nothing (it worked over the preview only, and never on V1), and a
 * clip could not be copied. With the pointer over the timeline's layers, not while typing (the keys are read in tlkeys.js):
 *   Del / ⌫        the picked clip goes (V1 too); its place stays empty. Shift+Del: what comes after it on its layer moves up
 *   Ctrl+C / X / V copy / cut / paste at the position marker: on the picked layer of its kind when there is room, else on a new layer
 *   Ctrl+D         a copy right after it, the same way
 * A copy is a clip of its own: a text layer's gets its own picture, a clip's ◆ keys, look and speed come along. */
(function () {
  "use strict";
  var held = null;
  function say(t) { try { TlCanvas.say(t); } catch (e) { /* fine */ } var b = document.getElementById("sblog"); if (b) b.textContent = t; }
  function sel() { try { return TlCanvas.selClip(); } catch (e) { return null; } }
  function lkOf(s) { return s.Ly.lk || "v1"; }
  function save() { tlSave(); renderTimeline(); try { TlCanvas.paintLayers(); TlCanvas.paintProps(); TlCanvas.mark(); } catch (e) { /* no canvas */ } }
  var base = function (n) { return String(n || "clip").split(/[\\/]/).pop(); };
  function del(close) {
    var s = sel(); if (!s) { say("🗑 Click a clip first - then Del removes it"); return false; }
    var lk = lkOf(s), kind = lkKind(lk), list = lkClips(lk), i = list.indexOf(s.c); if (i < 0) return false;
    var end = (+s.c.start || 0) + H3TlDrag.lenOf(s.c, kind), gap = end - (+s.c.start || 0), L = lkLayer(lk);
    list.splice(i, 1);
    if (close) list.forEach(function (c) { if ((+c.start || 0) > end - 1e-4) c.start = Math.max(0, Math.round((c.start - gap) * 1e6) / 1e6); });
    if (/^vl:/.test(lk) && !list.length && !L.path) { tl.vlayers.splice(tl.vlayers.indexOf(L), 1); tl.selLayer = null; }       // as its ✕ does
    tlSelClip = null; save();
    say("🗑 " + base(s.c.name) + " removed" + (close ? ", what came after it moved up" : "") + " · Ctrl+Z brings it back");
    return true;
  }
  function fresh(c) {
    var o = JSON.parse(JSON.stringify(c)); delete o._tlj; delete o.mbake; delete o.id;
    if (o.text) { delete o.tid; o._newText = 1; }
    return o;
  }
  function copy(cut) {
    var s = sel(); if (!s) { say("Click a clip first - then Ctrl+C copies it"); return false; }
    var lk = lkOf(s); held = { kind: lkKind(lk), lk: lk, c: JSON.parse(JSON.stringify(s.c)), name: (lkLayer(lk) || {}).name || "" };
    if (cut) { del(false); say("✂ " + base(held.c.name) + " cut - Ctrl+V puts it at the position marker"); }
    else say("⧉ " + base(held.c.name) + " copied - Ctrl+V puts it at the position marker");
    return true;
  }
  function lay(h, t, want) {
    var c = fresh(h.c), len = H3TlDrag.lenOf(c, h.kind); c.start = Math.max(0, fsnap(t));
    var ok = function (lk) { var L = lkLayer(lk); return !!(lk && lkExists(lk) && lkKind(lk) === h.kind && !(L && (L.path || L.karaoke)) && !(lk === "v1" && H3TlDrag.onlyLayer(c)) && H3TlDrag.free(lkClips(lk), c.start, c.start + len, h.kind)); };
    var lk = want.filter(ok)[0];
    if (!lk) {
      var arr = h.kind === "audio" ? tl.audio : h.kind === "image" ? tl.images : tl.vlayers, from = lkLayer(h.lk), L = mkLayer((h.kind === "audio" ? "A" : h.kind === "image" ? "I" : "V") + (arr.length + (h.kind === "video" ? 2 : 1)), []);
      if (from && lkKind(h.lk) === h.kind && h.lk !== "v1") ["opacity", "volume", "blend", "text"].forEach(function (k) { if (from[k] !== undefined) L[k] = from[k]; });
      arr.push(L); if (h.kind === "video" && typeof tlKaraokeOnTop === "function") tlKaraokeOnTop();
      lk = (h.kind === "audio" ? "a:" : h.kind === "image" ? "i:" : "vl:") + arr.indexOf(L);
    }
    lkClips(lk).push(c); lkClips(lk).sort(function (a, b) { return (+a.start || 0) - (+b.start || 0); });
    if (lk === "v1") resolveOverlaps();
    tl.selLayer = lk; tlSelClip = c;
    if (c._newText) { delete c._newText; try { TlCanvas.saveTextPng(c); } catch (e) { /* made at the compile */ } }
    save(); return { c: c, lk: lk };
  }
  function paste() {
    if (!held) { say("Nothing copied yet - click a clip, Ctrl+C"); return false; }
    var t = typeof playhead === "number" ? playhead : 0, r = lay(held, t, [tl.selLayer, held.lk]);
    say("⧉ " + base(r.c.name) + " at " + r.c.start.toFixed(2) + " s on " + lkLabel(r.lk)); return true;
  }
  function dup() {
    var s = sel(); if (!s) { say("Click a clip first - then Ctrl+D doubles it"); return false; }
    var lk = lkOf(s), kind = lkKind(lk), r = lay({ kind: kind, lk: lk, c: s.c }, (+s.c.start || 0) + H3TlDrag.lenOf(s.c, kind), [lk]);
    say("⧉ " + base(r.c.name) + " again at " + r.c.start.toFixed(2) + " s on " + lkLabel(r.lk)); return true;
  }
  window.TlClipKeys = { del: del, copy: copy, paste: paste, dup: dup, held: function () { return held; } };
})();
