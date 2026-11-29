/* bitGen Studio — static/vidtemplates.js (3.36.0, EDITOR-GAP Round 2 item 4): 🎞 WHOLE-VIDEO TEMPLATES WITH CLIP SLOTS
 * (CapCut's "use template": pick a template, drop your clips in, done) - the maths, shared by the page
 * (ext/timelinedock/tlautoedit.js), the server (lib/vidTemplates.js) and the tests (window.H3VidTpl / require).
 *
 * Tim: "ok lets go next" -> "Whole-video templates with clip slots (CapCut-style), and a bigger title / caption template pack".
 * A template is a FIXED ✨ Auto edit plan (static/autoedit.js) whose shots name numbered SLOTS instead of files, and whose
 * words are FIELDS you fill in - so a template cuts on the beats of your song (or its own pace), with its moves, seams,
 * title cards and words, and goes through Auto edit's own clean (a video never asked for more than it has, whole bars …),
 * build (keyframes the preview and ⚙ Compile both draw) and check.
 *   template = { id, name, description, tempo (BPM without a song), feel, fields: [{key, label, value}],
 *                shots: [{slot n | card: true, beats, move, enter, title (rise | lower | card), text ("{key}" = a field)}] }
 *   BUILTIN                 the pack (ten)
 *   slots(t) / beats(t)     how many clips it takes / its length in beats (a whole number of bars when filled)
 *   fill(t, assets, values) -> an Auto edit plan {title, shots, by: "template", template, notes}: slot n = the n-th clip you
 *                           picked (in order; fewer clips than slots = they come round again, said in the notes)
 *   words(text, values, fields) the "{key}"s filled in
 *   capture(plan, assets, o) -> a template from a storyboard (each clip -> the slot of its first use, each line of words -> a
 *                           field) - 💾 Save as template;  o = {name, description, tempo, feel}
 *   clean(t)                -> only what a template may hold (the server stores this)  */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.H3VidTpl = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var MAX_SHOTS = 64, MAX_FIELDS = 12, BAR = 4;
  var TITLE_IDS = ["rise", "lower", "card"];
  function int(v, a, b, d) { v = Math.round(+v); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  function str(v, n) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n); }
  function err(m) { var e = new Error(m); e.status = 400; return e; }
  var S = function (slot, beats, move, enter, text, title) { var o = { slot: slot, beats: beats, move: move, enter: enter }; if (text) { o.text = text; o.title = title || "rise"; } return o; };
  var C = function (beats, text, enter) { return { card: true, beats: beats, text: text, title: "card", enter: enter || "dissolve" }; };
  var F = function (key, label, value) { return { key: key, label: label, value: value }; };

  var BUILTIN = [
    { id: "quick-promo", name: "Quick promo (16 s)", description: "Six shots and a call to action - a held opening with the title, a quick climb, a punchy finish",
      tempo: 120, feel: "promo", fields: [F("title", "Title", "Something new"), F("cta", "Call to action", "Find out more")],
      shots: [S(1, 8, "push", "cut", "{title}"), S(2, 4, "kenburns", "dissolve"), S(3, 4, "panL", "push"), S(4, 4, "rise", "cut"), S(5, 4, "pulse", "flash"), C(8, "{cta}", "whip")] },
    { id: "beat-montage", name: "Beat montage (hype)", description: "Ten clips, a cut every two beats with flashes and whips, an end card - made for a song with a strong beat",
      tempo: 128, feel: "hype", fields: [F("end", "End card", "#highlights")],
      shots: [S(1, 4, "push", "cut"), S(2, 2, "pulse", "flash"), S(3, 2, "panL", "cut"), S(4, 2, "panR", "whip"), S(5, 2, "pull", "cut"), S(6, 2, "pulse", "flash"),
              S(7, 2, "rise", "cut"), S(8, 2, "push", "whip"), S(9, 2, "pulse", "flash"), S(10, 2, "hold", "cut"), C(2, "{end}", "zoom")] },
    { id: "travel-diary", name: "Travel diary (calm)", description: "The place on a title card, six long gentle shots with dissolves, the date at the end",
      tempo: 100, feel: "calm", fields: [F("place", "Where", "Somewhere beautiful"), F("date", "When", "Summer")],
      shots: [C(4, "{place}"), S(1, 8, "kenburns", "dissolve"), S(2, 8, "drift", "dissolve"), S(3, 8, "panL", "dissolve"), S(4, 8, "rise", "dissolve"),
              S(5, 8, "panR", "dissolve"), S(6, 8, "pull", "dissolve"), C(4, "{date}")] },
    { id: "product-showcase", name: "Product showcase", description: "The product, three features with their words along the bottom, a call to action",
      tempo: 120, feel: "promo", fields: [F("product", "Product", "The new one"), F("f1", "Feature 1", "Fast"), F("f2", "Feature 2", "Simple"), F("f3", "Feature 3", "Yours"), F("cta", "Call to action", "Get it today")],
      shots: [S(1, 8, "push", "cut", "{product}"), S(2, 8, "steps", "push", "{f1}", "lower"), S(3, 8, "panR", "push", "{f2}", "lower"), S(4, 8, "crash", "zoom", "{f3}", "lower"), C(8, "{cta}", "flash")] },
    { id: "before-after", name: "Before / After", description: "Before on a card and a held shot, a flash, After on a card and two shots",
      tempo: 110, feel: "promo", fields: [F("before", "Before", "Before"), F("after", "After", "After")],
      shots: [C(4, "{before}", "cut"), S(1, 8, "hold", "dissolve"), C(4, "{after}", "flash"), S(2, 8, "push", "cut"), S(3, 8, "pull", "dissolve")] },
    { id: "event-recap", name: "Event recap", description: "The event's name, eight quick moments, a thank-you card",
      tempo: 124, feel: "promo", fields: [F("event", "Event", "What a night"), F("thanks", "Thank you", "Thanks for coming")],
      shots: [C(4, "{event}", "cut"), S(1, 4, "push", "dissolve"), S(2, 4, "panL", "push"), S(3, 4, "pulse", "cut"), S(4, 4, "panR", "whip"),
              S(5, 4, "kenburns", "dissolve"), S(6, 4, "pulse", "cut"), S(7, 4, "rise", "push"), S(8, 4, "hold", "dissolve"), C(4, "{thanks}")] },
    { id: "photo-slideshow", name: "Photo slideshow", description: "Eight pictures, slow Ken Burns moves and dissolves, the title over the first",
      tempo: 90, feel: "calm", fields: [F("title", "Title", "Memories")],
      shots: [S(1, 8, "kenburns", "cut", "{title}"), S(2, 8, "push", "dissolve"), S(3, 8, "drift", "dissolve"), S(4, 8, "pull", "dissolve"),
              S(5, 8, "kenburns", "dissolve"), S(6, 8, "panL", "dissolve"), S(7, 8, "rise", "dissolve"), S(8, 8, "hold", "dissolve")] },
    { id: "tutorial-intro", name: "Tutorial intro", description: "The title on a card, three steps with their words along the bottom, what to do next",
      tempo: 110, feel: "promo", fields: [F("title", "Title", "How to do it"), F("s1", "Step 1", "Step one"), F("s2", "Step 2", "Step two"), F("s3", "Step 3", "Step three"), F("next", "Next", "Try it yourself")],
      shots: [C(8, "{title}", "cut"), S(1, 8, "push", "dissolve", "{s1}", "lower"), S(2, 8, "panL", "push", "{s2}", "lower"), S(3, 8, "panR", "push", "{s3}", "lower"), C(8, "{next}")] },
    { id: "story-hook", name: "Story hook (short)", description: "A hook in the first second, a fast middle, a freeze, the payoff - for a short vertical story",
      tempo: 120, feel: "hype", fields: [F("hook", "Hook", "Wait for it…"), F("payoff", "Payoff", "Worth it")],
      shots: [S(1, 4, "push", "cut", "{hook}"), S(2, 4, "pulse", "flash"), S(3, 8, "freeze", "whip"), S(4, 4, "push", "cut"), S(5, 4, "hold", "zoom", "{payoff}", "card")] },
    { id: "top-three", name: "Top 3 countdown", description: "The title, then number 3, 2 and 1 - each on a card before its shot",
      tempo: 120, feel: "promo", fields: [F("title", "Title", "My top 3"), F("i3", "Number 3", "Number three"), F("i2", "Number 2", "Number two"), F("i1", "Number 1", "Number one")],
      shots: [C(4, "{title}", "cut"), C(4, "3 · {i3}", "push"), S(1, 8, "push", "dissolve"), C(4, "2 · {i2}", "push"), S(2, 8, "panL", "dissolve"),
              C(4, "1 · {i1}", "flash"), S(3, 8, "crash", "zoom")] },
  ];
  BUILTIN.forEach(function (t) { t.builtin = true; });

  function slots(t) { return ((t && t.shots) || []).reduce(function (m, s) { return s && !s.card ? Math.max(m, int(s.slot, 1, 999, 1)) : m; }, 0); }
  function beats(t) { return ((t && t.shots) || []).reduce(function (n, s) { return n + int(s && s.beats, 1, 128, 4); }, 0); }
  /** the beats in whole bars - what the grid is made for when the template is filled */
  function bars(t) { return Math.max(BAR, Math.ceil(beats(t) / BAR) * BAR); }
  function words(text, values, fields) {
    var v = values || {}, d = {};
    (fields || []).forEach(function (f) { d[f.key] = f.value; });
    return String(text || "").replace(/\{([a-z][a-z0-9_]{0,23})\}/gi, function (m, k) { return v[k] != null && String(v[k]).trim() !== "" ? String(v[k]) : d[k] != null ? String(d[k]) : ""; })
      .replace(/\s+/g, " ").trim();
  }
  function fill(t, assets, values) {
    if (!t || !Array.isArray(t.shots) || !t.shots.length) throw err("that template has no shots");
    var A = (assets || []).filter(function (a) { return a && a.name; });
    if (!A.length) throw err("pick the pictures / videos for its slots first");
    var n = slots(t), notes = [];
    if (A.length < n) notes.push(n + " slots and " + A.length + " clip(s) - your clips come round again (pick " + n + " for a different one in each)");
    if (A.length > n) notes.push("the template has " + n + " slots - the first " + n + " of your " + A.length + " clips are used (change any shot in the storyboard)");
    var shots = t.shots.map(function (s) {
      var o = { beats: int(s.beats, 1, 128, 4), enter: s.enter || "cut", move: s.card ? "hold" : (s.move || "push"), text: words(s.text, values, t.fields), title: TITLE_IDS.indexOf(s.title) >= 0 ? s.title : s.card ? "card" : "rise", section: "" };
      if (s.card) { o.card = true; o.asset = ""; } else o.asset = A[(int(s.slot, 1, 999, 1) - 1) % A.length].name;
      if (s.card && !o.text) o.text = " ";
      return o;
    });
    return { title: str(t.name, 120), shots: shots, by: "template", template: t.id || "", notes: notes };
  }
  function capture(plan, assets, o0) {
    var o = o0 || {}, p = plan || {}, map = {}, n = 0, fields = [];
    if (!Array.isArray(p.shots) || !p.shots.length) throw err("plan a storyboard first - its shots become the template");
    var shots = p.shots.slice(0, MAX_SHOTS).map(function (s) {
      var out = { beats: int(s.beats, 1, 128, 4), enter: s.enter || "cut" };
      if (s.card || !s.asset) out.card = true;
      else { if (!map[s.asset]) map[s.asset] = ++n; out.slot = map[s.asset]; out.move = s.move || "push"; }
      var tx = str(s.text, 90);
      if (tx && fields.length < MAX_FIELDS) { var k = "w" + (fields.length + 1); fields.push({ key: k, label: "Words " + (fields.length + 1), value: tx }); out.text = "{" + k + "}"; out.title = TITLE_IDS.indexOf(s.title) >= 0 ? s.title : out.card ? "card" : "rise"; }
      else if (out.card) { out.text = " "; out.title = "card"; }
      return out;
    });
    if (!n) throw err("the storyboard has only title cards - a template needs at least one clip slot");
    return clean({ name: o.name || p.title || "My template", description: o.description || (n + " clip slot(s), " + shots.length + " shots"), tempo: o.tempo || 120, feel: o.feel || "promo", fields: fields, shots: shots });
  }
  function clean(t0) {
    var t = t0 || {};
    var name = str(t.name, 60);
    if (!name) throw err("a template needs a name");
    var fields = (Array.isArray(t.fields) ? t.fields : []).slice(0, MAX_FIELDS).map(function (f) {
      var k = String((f && f.key) || "").toLowerCase();
      if (!/^[a-z][a-z0-9_]{0,23}$/.test(k)) return null;
      return { key: k, label: str(f.label || k, 40), value: str(f.value, 90) };
    }).filter(Boolean);
    var shots = (Array.isArray(t.shots) ? t.shots : []).slice(0, MAX_SHOTS).map(function (s) {
      if (!s) return null;
      var o = { beats: int(s.beats, 1, 128, 4), enter: str(s.enter || "cut", 16) };
      if (s.card) o.card = true; else { o.slot = int(s.slot, 1, 64, 1); o.move = str(s.move || "push", 16); }
      if (s.text) { o.text = str(s.text, 120); o.title = TITLE_IDS.indexOf(s.title) >= 0 ? s.title : o.card ? "card" : "rise"; }
      return o;
    }).filter(Boolean);
    if (!shots.some(function (s) { return !s.card; })) throw err("a template needs at least one clip slot");
    return { name: name, description: str(t.description, 200), tempo: int(t.tempo, 40, 240, 120), feel: ["calm", "promo", "hype"].indexOf(t.feel) >= 0 ? t.feel : "promo", fields: fields, shots: shots };
  }
  /** the list's summary of one template */
  function info(t) { return { id: t.id, name: t.name, description: t.description || "", builtin: !!t.builtin, tempo: t.tempo || 120, feel: t.feel || "promo", slots: slots(t), beats: bars(t), fields: t.fields || [] }; }
  return { BUILTIN: BUILTIN, BAR: BAR, slots: slots, beats: beats, bars: bars, words: words, fill: fill, capture: capture, clean: clean, info: info };
});
