/* bitGen Studio — static/trainnew.js (3.515.0): ＋ New job - its name, WHAT IT LEARNS (lib/trainSubjects.js) and its pictures.
 * Tim (23 Dec): "other loras should be able to be made too, not just character loras, save datasets for non character models in
 * root/datasets/data set name". H3TrainNew.ask({subjects, sets, open}) -> Promise<{name, subject, dataset (ref), fresh} | null> */
(function (root) {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var clean = function (n) { return String(n || "").trim().replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60); };
  /** the pictures a job starts with: the dataset open - but not a character's for a LoRA of something else (pure) */
  function start(open, subject) { return open && !(/^char:/.test(open) && subject && subject !== "character" && subject !== "clothing") ? open : ""; }
  function ask(o) {
    return new Promise(function (done) {
      var d = document.createElement("dialog"), hand = false, out = null, $ = function (i) { return d.querySelector("#" + i); };
      d.id = "tnDlg"; d.style.cssText = "background:var(--panel,#1d1a14);color:var(--text,#ddd);border:1px solid var(--line,#444);border-radius:10px;padding:16px;width:min(520px,92vw)";
      d.innerHTML = '<h3 style="margin:0 0 10px;font-size:15px">New training job</h3><div style="display:grid;grid-template-columns:auto 1fr;gap:8px 10px;align-items:center;font-size:13px">'
        + '<label for="tnName">Name</label><input type="text" id="tnName" placeholder="my_style" autocomplete="off" title="Letters, digits, _ and - - the LoRA file gets this name">'
        + '<label for="tnWhat">It learns</label><select id="tnWhat"><option value="">- pick one -</option>' + (o.subjects || []).map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.label) + "</option>"; }).join("") + '<option value="other">Something else (or an assistant / vision model)</option></select>'
        + '<span></span><span id="tnTip" class="lnote" style="min-height:2.6em"></span>'
        + '<label for="tnSet">Pictures</label><select id="tnSet"></select></div>'
        + '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button type="button" class="ghost" id="tnNo">Cancel</button><button type="button" id="tnGo" disabled>＋ Create</button></div>';
      document.body.appendChild(d);
      var paint = function () {
        var n = clean($("tnName").value), w = $("tnWhat").value, s = (o.subjects || []).find(function (x) { return x.id === w; }), had = $("tnSet").value;
        var v = hand ? had : start(o.open, w), old = (o.sets || []).find(function (x) { return x.kind === "ds" && x.name.toLowerCase() === n.toLowerCase(); });
        $("tnTip").textContent = s ? s.tip : "";
        $("tnSet").innerHTML = '<option value="">📁 datasets/' + esc(old ? old.name : n || "…") + (old ? " (" + old.count + " there already)" : " (new)") + "</option>"
          + (o.sets || []).filter(function (x) { return x !== old; }).map(function (x) { return '<option value="' + esc(x.ref) + '">' + esc(x.label) + " (" + (x.count || 0) + ")</option>"; }).join("");
        $("tnSet").value = v; if ($("tnSet").selectedIndex < 0) $("tnSet").value = "";
        $("tnGo").disabled = !(n && w);
        return { name: n, subject: w === "other" ? "" : w, dataset: $("tnSet").value || "ds:" + (old ? old.name : n), fresh: !$("tnSet").value && w !== "other" };
      };
      $("tnName").oninput = paint; $("tnWhat").onchange = paint; $("tnSet").onchange = function () { hand = true; paint(); };
      if (/^char:/.test(o.open || "")) $("tnWhat").value = "character"; else if (/^env:/.test(o.open || "")) $("tnWhat").value = "place";
      $("tnGo").onclick = function () { out = paint(); d.close(); };
      $("tnNo").onclick = function () { d.close(); };
      d.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter" && e.target.id === "tnName" && !$("tnGo").disabled) { e.preventDefault(); $("tnGo").click(); } });
      d.addEventListener("close", function () { d.remove(); done(out); });
      d.showModal(); paint(); $("tnName").focus();
    });
  }
  root.H3TrainNew = { ask: ask, start: start };
})(typeof window !== "undefined" ? window : module.exports);
