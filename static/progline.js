/* bitGen Studio — static/progline.js (3.506.0): PROGRESS STAYS ON ONE LINE.
 * Tim (22 Dec): "could we have the progress bar on one line please? same with downloads?" - a training run, a download and pip each print
 * a new line for every step. In every log box a progress line now takes the place of the one before it, like in a terminal.
 *   keyOf(line)            what this progress line is about (its text without the moving numbers and the bar); "" = not a progress line
 *   fold(lines)            -> the lines, each progress kept once, at its newest (files that download side by side keep one line each);
 *                          of = where a line's words are, when the lines are objects
 *   add(el, lines)         new lines onto a log box's text (an element with textContent)
 * Only what is SHOWN: the job's log and the log files keep every line. Also required by lib/trainRoom.js. */
(function (root) {
  "use strict";
  var BACK = 12;                                    // how far back a progress line looks for its older self
  var IS = /\d\s?%|\b(?:step|steps|frame|epoch)\s+\d+\s*(?:\/|of)\s*\d+|\d+\/\d+ \[|^(?:\d\d:\d\d:\d\d )?\[memory\] free:/i;
  var UNIT = /^(?:[kKMGT]?i?B|[kKMGT]|it|e|s|ms|h|m)*$/;
  function moving(t) {                              // a number that moves (12%, 1.06s/it, 4.5G/10.0G, 01:58<16:05) or a piece of the bar
    if (/^[^A-Za-z0-9]*[\u2580-\u259f\u2500-\u257f#=>|]+[^A-Za-z0-9]*$/.test(t)) return true;
    if (!/^[^A-Za-z0-9]*[\d?]/.test(t)) return false;
    return UNIT.test(t.replace(/[^A-Za-z]/g, ""));
  }
  function keyOf(line) {
    var s = String(line == null ? "" : line);
    if (s.length > 600 || !IS.test(s)) return "";
    var words = s.replace(/\|[^|]*\|/g, " | ").split(/\s+/).filter(function (t) { return t && !moving(t); });
    return words.join(" ") || "%";
  }
  function fold(lines, of) {
    var out = [], keys = [];
    (lines || []).forEach(function (l) {
      var k = keyOf(of ? of(l) : l);
      if (k) for (var i = out.length - 1; i >= 0 && i >= out.length - BACK && keys[i]; i--) if (keys[i] === k) { out.splice(i, 1); keys.splice(i, 1); break; }
      out.push(l); keys.push(k);
    });
    return out;
  }
  function add(el, lines) {
    if (!el || !lines || !lines.length) return;
    var t = el.textContent, cut = t.length;
    for (var n = 0; n <= BACK && cut > 0; n++) cut = t.lastIndexOf("\n", cut - 1);
    cut = cut < 0 ? 0 : cut + (cut > 0 ? 1 : 0);
    var tail = t.slice(cut), open = tail && tail.charAt(tail.length - 1) !== "\n", old = tail ? tail.split("\n") : [];
    if (!open) old.pop();
    el.textContent = t.slice(0, cut) + fold(old.concat(lines)).join("\n") + "\n";
  }
  var api = { keyOf: keyOf, fold: fold, add: add };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.H3Prog = api;
})(typeof window !== "undefined" ? window : globalThis);
