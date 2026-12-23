/* bitGen Studio — static/trainbar.js (3.523.0): THE TRAINING AND THE CAPTIONING IN THE STATUS BAR.
 * Tim (23 Dec): "when a lora is being created, or dataset is being captioned, please report progress in the status bar".
 *   #sbTrain  🎓 riley 240/3000 · 8% · 1 h 52 min left    (before its first step: what it is doing - "downloading the model 43%")
 *   #sbCap    ✨ riley 12/40 captioned · 3 min left
 * Each with its own little bar, seen from every docker; a click opens it (Run & samples / the dataset). At the end it says how it went, until
 * it is clicked or 10 minutes later (lib/trainProgress.js, through GET /api/stats `trainer`, every 3 s with the rest of the bar).
 * Pure: words(seconds) · train(t) · caption(c) -> {text, title, pct, cls, key} | null. H3TrainBar.paint(stats) from refreshStats. */
(function (root) {
  "use strict";
  function words(s) {
    if (s == null || !isFinite(s)) return "";
    if (s < 60) return "under a minute";
    var m = Math.round(s / 60); if (m < 60) return m + " min";
    var h = Math.floor(m / 60); m = m % 60; return h + " h" + (m ? " " + m + " min" : "");
  }
  function train(t) {
    if (!t) return null;
    var nm = t.name || "training", k = t.kind || "LoRA";
    if (t.status !== "running") {
      if (t.status === "done") return { text: "✔ " + nm + " is trained" + (t.step ? " · " + t.step + " steps" : "") + (t.seconds ? " in " + words(t.seconds) : ""), title: "The " + k + " is ready - click: see it in the trainer", pct: 100, cls: "ok", key: t.job + ":" + t.ended };
      if (t.status === "failed") return { text: "✗ " + nm + " stopped" + (t.step ? " at step " + t.step : "") + " - see why", title: "The training of the " + k + " ended with an error - click: its log", pct: t.pct || 0, cls: "bad", key: t.job + ":" + t.ended };
      return null;                                         // stopped by the user: nothing to tell
    }
    var cnt = t.of ? (t.of === 100 && /download/.test(t.phase) ? " " + t.n + "%" : " " + t.n + "/" + t.of) : "", busy = t.phase ? t.phase + cnt : "";
    var st = t.step != null && t.total ? t.step + "/" + t.total + " · " + t.pct + "%" : "", left = t.left != null && !t.phase ? words(t.left) + " left" : "";
    return { text: "🎓 " + nm + " " + [st, busy ? busy + "…" : left].filter(Boolean).join(" · "),
      title: "Training the " + k + " " + nm + (st ? "\nstep " + t.step + " of " + t.total + " (" + t.pct + "%)" : "") + (busy ? "\n" + busy + "…" : "") + (t.left != null ? "\nabout " + words(t.left) + " left" : "")
        + (t.loss != null ? "\nloss " + (+t.loss).toPrecision(3) : "") + (t.seconds ? "\nrunning for " + words(t.seconds) : "") + (t.orphan ? "\nit went on while bitGen was restarted" : "") + "\nclick: Run & samples",
      pct: t.step != null ? t.pct : 0, cls: "", key: "" };
  }
  function caption(c) {
    if (!c || !c.total) return null;
    var set = c.set || String(c.ref || "").replace(/^\w+:/, ""), n = c.done - (c.failed || 0);
    if (!c.busy) return { text: (c.failed ? "⚠ " : c.stopped ? "⏹ " : "✔ ") + set + " " + n + "/" + c.total + " captioned" + (c.failed ? " · " + c.failed + " failed" : ""), title: (c.error ? c.error + "\n" : "") + "click: see the captions", pct: c.pct, cls: c.failed ? "bad" : "ok", key: c.ref + ":" + c.ended };
    return { text: "✨ " + set + " " + c.done + "/" + c.total + " captioned · " + (c.stopping ? "stopping…" : c.left != null ? words(c.left) + " left" : "starting…"),
      title: "Captioning " + set + "\n" + c.done + " of " + c.total + " pictures (" + c.pct + "%)" + (c.by ? "\nby " + c.by : "") + (c.current ? "\nnow: " + c.current : "") + (c.failed ? "\n" + c.failed + " failed: " + c.error : "") + "\nclick: the dataset", pct: c.pct, cls: c.failed ? "bad" : "", key: "" };
  }
  var pure = { words: words, train: train, caption: caption };
  if (typeof module === "object" && module.exports) { module.exports = pure; return; }

  var CSS = "#statusbar .sbprog{position:relative;flex:0 0 auto;max-width:min(64ch,45vw);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text);padding:1px 8px 3px}"
    // on a full bar the readouts beside it give way (their words are in their tooltips), never the bar's own end
    + "#statusbar:has(.sbprog:not([hidden])) :is(#sbllm,#sbvis,#sbcomfy,#sbaddr){white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto}#statusbar #tR{flex-shrink:0}"
    + "#statusbar .sbprog>i{position:absolute;left:0;bottom:0;height:2px;background:var(--tiger);width:0;transition:width .4s}"
    + "#statusbar .sbprog.ok>i{background:var(--ok)}#statusbar .sbprog.bad{color:var(--bad)}#statusbar .sbprog.bad>i{background:var(--bad)}";
  var gone = {}, last = {};
  function chip(id, m, click) {
    var b = document.getElementById(id);
    if (m && m.key && gone[m.key]) m = null;
    if (!m) { if (b) b.hidden = true; return; }
    if (!b) {
      var after = document.getElementById("sbjobs"); if (!after) return;
      if (!document.getElementById("sbProgCss")) { var st = document.createElement("style"); st.id = "sbProgCss"; st.textContent = CSS; document.head.appendChild(st); }
      b = document.createElement("button"); b.type = "button"; b.id = id; b.innerHTML = "<span></span><i></i>";
      var cap = id === "sbTrain" && document.getElementById("sbCap"); after.parentNode.insertBefore(b, cap || after.nextSibling);
    }
    b.hidden = false; b.className = "sbprog " + m.cls;
    if (b.firstChild.textContent !== m.text) b.firstChild.textContent = m.text;
    if (b.title !== m.title) b.title = m.title;
    b.lastChild.style.width = Math.max(0, Math.min(100, m.pct || 0)) + "%";
    b.onclick = function () { if (m.key) { gone[m.key] = 1; b.hidden = true; } click(); };
  }
  function paint(s) {
    var t = (s && s.trainer) || {}, T = t.train, C = t.caption; last = t;
    chip("sbTrain", train(T), function () { if (root.H3LoraTrain && H3LoraTrain.openRun) H3LoraTrain.openRun(last.train ? last.train.name : T.name, last.train ? last.train.job : T.job); });
    chip("sbCap", caption(C), function () { if (root.H3LoraTrain && H3LoraTrain.openData) H3LoraTrain.openData(C.ref); });
    // the run's raw line and its job number say nothing more
    if (T && T.status === "running" && !T.orphan) {
      var j = document.getElementById("sbjobs"), l = document.getElementById("sblog");
      if (j) j.textContent = s.queue ? s.queue + " queued" : ""; if (l) l.textContent = "";
    }
  }
  root.H3TrainBar = Object.assign({ paint: paint, running: function () { return last.train && last.train.status === "running" ? last.train : null; } }, pure);
})(typeof window !== "undefined" ? window : globalThis);
