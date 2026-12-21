#!/usr/bin/env node
/* bitGen Studio 3.492.0 - 🔀 the sketch as a FLOW CHART (ext/codedock/cdflow.js, pure). Tim (21 Dec): "go with the code dockers flow
 * chart" (picked in 3.483.0: "Code as a flow chart"). The C++ read into functions / decisions / loops / switches with their lines; the
 * drawing checked as a drawing: no two boxes overlap and no line runs through a box (an if with no else once ran its "no" line through
 * the yes branch's boxes) - on every sketch template bitGen ships and on a sketch with every construct. */
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const F = require(path.join(ROOT, "ext", "codedock", "cdflow.js"));

const SAMPLE = [
  "#include <Arduino.h>",                                  // 1
  "#define LED 2   // { not a block }",                    // 2
  "const char* msg = \"if (x) { while }\";",               // 3
  "/* void fake() { if (a) {} } */",                       // 4
  "class Blinker {",                                       // 5
  " public:",                                              // 6
  "  void tick() { n++; }",                                // 7
  "  int n = 0;",                                          // 8
  "};",                                                    // 9
  "namespace hw {",                                        // 10
  "int readKnob(int pin) {",                               // 11
  "  return analogRead(pin) / 4;",                         // 12
  "}",                                                     // 13
  "}",                                                     // 14
  "void blink(int times) {",                               // 15
  "  for (int i = 0; i < times; i++) {",                   // 16
  "    digitalWrite(LED, HIGH);",                          // 17
  "    delay(100);",                                       // 18
  "  }",                                                   // 19
  "}",                                                     // 20
  "void setup() {",                                        // 21
  "  Serial.begin(115200);",                               // 22
  "  pinMode(LED, OUTPUT);",                               // 23
  "  auto f = [](int a) { return a * 2; };",               // 24
  "  blink(3);",                                           // 25
  "}",                                                     // 26
  "void loop() {",                                         // 27
  "  int v = hw::readKnob(4);",                            // 28
  "  if (v > 200) {",                                      // 29
  "    blink(1);",                                         // 30
  "  } else if (v > 100) {",                               // 31
  "    delay(5);",                                         // 32
  "  } else if (v > 50) {",                                // 33
  "    delay(10);",                                        // 34
  "  } else {",                                            // 35
  "    Serial.println(\"low\");",                          // 36
  "  }",                                                   // 37
  "  switch (v % 3) {",                                    // 38
  "    case 0: Serial.println(\"zero\"); break;",          // 39
  "    case 1: { delay(1); break; }",                      // 40
  "    default: delay(2);",                                // 41
  "  }",                                                   // 42
  "  int k = 0;",                                          // 43
  "  do {",                                                // 44
  "    k++;",                                              // 45
  "  } while (k < 3);",                                    // 46
  "  while (Serial.available()) Serial.read();",           // 47
  "  if (v == 0) return;",                                 // 48
  "  delay(20);",                                          // 49
  "}",                                                     // 50
].join("\n");

/* ---- the drawing as geometry: the boxes (rects + diamonds) and the line segments, then overlaps and lines through boxes ---- */
function geometry(svg) {
  const boxes = [], segs = [];
  for (const g of svg.matchAll(/<g class="fnode ([\w ]+)"[^>]*data-l1="(\d+)" data-l2="(\d+)"[^>]*>([\s\S]*?)<\/g>/g)) {
    if (/fcase/.test(g[1])) continue;
    const inner = g[4], r = /<rect x="([-\d.]+)" y="([-\d.]+)" width="([-\d.]+)" height="([-\d.]+)"/.exec(inner);
    if (r) { boxes.push({ x: +r[1], y: +r[2], w: +r[3], h: +r[4], what: g[1] + " " + g[2] }); continue; }
    const d = /<path d="M([-\d.]+) ([-\d.]+) L([-\d.]+) ([-\d.]+) L([-\d.]+) ([-\d.]+) L([-\d.]+) ([-\d.]+) Z"/.exec(inner);
    if (d) { const xs = [+d[1], +d[3], +d[5], +d[7]], ys = [+d[2], +d[4], +d[6], +d[8]]; boxes.push({ x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), what: g[1] + " " + g[2], diamond: true }); }
  }
  for (const p of svg.matchAll(/<path class="fa" d="M([^"]+)"/g)) {
    const pts = p[1].split(" L").map((s) => s.trim().split(/\s+/).map(Number));
    for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i]]);
  }
  return { boxes, segs };
}
const inside = (x, y, b, m) => x > b.x + m && x < b.x + b.w - m && y > b.y + m && y < b.y + b.h - m;
/** does an axis-aligned segment pass through the inside of a box? (a diamond: through its inner square, the part a line would cover) */
function cuts(s, b) {
  const [[x1, y1], [x2, y2]] = s, m = 2;
  const B = b.diamond ? { x: b.x + b.w / 4, y: b.y + b.h / 4, w: b.w / 2, h: b.h / 2 } : b;
  const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2));
  for (let i = 1; i < n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t; if (inside(x, y, B, m)) return true; }
  return false;
}
function drawingProblems(svg) {
  const { boxes, segs } = geometry(svg), out = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1) out.push("overlap: " + a.what + " / " + b.what);
  }
  for (const s of segs) for (const b of boxes) if (cuts(s, b)) out.push("line through " + b.what + ": " + JSON.stringify(s));
  return { problems: out, boxes: boxes.length, segs: segs.length };
}
const kinds = (list) => list.map((n) => n.type);

(async () => {
  try {
    // masking
    const mk = F.mask(SAMPLE);
    check("masking: comments, strings and # lines are blanked (same length, same lines) - their braces / ifs never count",
      mk.length === SAMPLE.length && mk.split("\n").length === SAMPLE.split("\n").length && !/while|fake|not a block|include|if/.test(mk.split("\n").slice(0, 4).join("\n")) && /class Blinker/.test(mk), mk.split("\n").slice(0, 4));

    const r = F.parse(SAMPLE), byName = (n) => r.fns.find((f) => f.name === n);
    check("functions: blink, setup, loop at the top level and hw::readKnob inside its namespace - a class's own methods left out",
      r.fns.map((f) => f.name).join() === "readKnob,blink,setup,loop" && byName("setup").line === 21 && byName("setup").end === 26 && byName("loop").line === 27 && byName("loop").end === 50, r.fns.map((f) => [f.name, f.line, f.end]));
    const bl = byName("blink").body;
    check("a for loop: its condition and its body (two statements in one box, lines 17 - 18)",
      bl.length === 1 && bl[0].type === "loop" && bl[0].kind === "for" && bl[0].cond === "int i = 0; i < times; i++" && bl[0].body.length === 1 && bl[0].body[0].type === "do" && bl[0].body[0].l1 === 17 && bl[0].body[0].l2 === 18, bl);
    const su = byName("setup").body;
    check("plain statements run together; a lambda's braces stay inside its statement; blink(3) is a CALL (the sketch's own function)",
      kinds(su).join() === "do,call" && su[0].lines.length === 3 && /auto f = \[\]\(int a\) \{ return a \* 2; \}/.test(su[0].lines[2].text) && su[1].fn === "blink" && su[1].l1 === 25, su);
    const lo = byName("loop").body;
    check("loop(): the statements, the if chain, the switch, the do-while, the while, the early return - in order",
      kinds(lo).join() === "call,if,switch,do,dowhile,loop,if,do", kinds(lo));   // int v = hw::readKnob(4) is the call
    check("hw::readKnob(4) is a call too (a function inside a namespace)", lo[0].type === "call" && lo[0].fn === "readKnob", lo[0]);
    const ch = lo[1];
    check("an else-if chain: if -> else [if -> else [if -> else]] with the lines of each part",
      ch.cond === "v > 200" && ch.l1 === 29 && ch.l2 === 37 && ch.then[0].type === "call" && ch.else.length === 1 && ch.else[0].cond === "v > 100" && ch.else[0].else[0].cond === "v > 50" && ch.else[0].else[0].else[0].lines[0].line === 36, ch);
    const sw = lo[2];
    check("a switch: case 0 (a statement + break), case 1 (a block), default - each with its lines",
      sw.expr === "v % 3" && sw.cases.map((c) => c.label).join() === "0,1,default" && kinds(sw.cases[0].body).join() === "do,end" && sw.cases[0].body[1].kind === "break" && sw.cases[1].l1 === 40 && sw.cases[2].body[0].lines[0].text === "delay(2)", sw.cases);
    check("a do-while (its condition after the body) and a while with no braces",
      lo[4].type === "dowhile" && lo[4].cond === "k < 3" && lo[4].body[0].lines[0].text === "k++" && lo[5].type === "loop" && lo[5].kind === "while" && lo[5].body[0].lines[0].text === "Serial.read()", [lo[4], lo[5]]);
    check("if (v == 0) return; - an if whose yes is an END (return)", lo[6].then[0].type === "end" && lo[6].then[0].kind === "return", lo[6]);

    // the caret's box
    const L = byName("loop");
    check("nodeAt: the smallest box holding the caret's line (line 34 = delay(10) in the third test; 40 = case 1's block; 45 = k++)",
      F.nodeAt(L, 34).lines[0].text === "delay(10)" && F.nodeAt(L, 40).lines[0].text === "delay(1)" && F.nodeAt(L, 45).lines[0].text === "k++" && F.nodeAt(L, 31).cond === "v > 100" && F.fnAt(r, 18).name === "blink", [F.nodeAt(L, 34), F.nodeAt(L, 31) && F.nodeAt(L, 31).cond]);

    // calls into the sketch's other files
    const files = [{ name: "Main.ino", text: "void setup() {\n  startWifi();\n}\nvoid loop() {}\n" }, { name: "net.cpp", text: "#include <WiFi.h>\nvoid startWifi() {\n  WiFi.begin(\"a\", \"b\");\n}\n" }];
    const pi = F.parseIn(files[0].text, files), ix = F.index(files);
    check("parseIn: a call to a function in another file of the sketch is a call; index says where it lives (net.cpp line 2)",
      pi.fns[0].body[0].type === "call" && pi.fns[0].body[0].fn === "startWifi" && ix.find((x) => x.name === "startWifi").file === "net.cpp" && ix.find((x) => x.name === "startWifi").line === 2, { body: pi.fns[0].body, ix });

    // the drawing
    const svg = F.svg(L);
    check("the chart: an <svg>, a box per node with its lines (data-l1 / data-l2), loop() ends in ↺ again, ↗ on calls",
      /^<svg/.test(svg) && /class="fnode fstart" data-l1="27"/.test(svg) && /↺ again/.test(svg) && /data-fn="readKnob"/.test(svg) && (svg.match(/class="fnode /g) || []).length >= F.count(L.body), (svg.match(/class="fnode /g) || []).length);
    const dp = drawingProblems(svg);
    check("the drawing of loop(): no boxes overlap, no line runs through a box", dp.problems.length === 0 && dp.boxes > 10 && dp.segs > 20, dp);
    // an else-if chain draws as a ladder - narrow however long
    const longChain = "void handle(String c) {\n" + Array.from({ length: 9 }, (_, i) => `  ${i ? "else " : ""}if (c == "cmd${i}") { run${i}(); }`).join("\n") + "\n  else { Serial.println(\"?\"); }\n}\n";
    const lc = F.parse(longChain).fns[0], lsvg = F.svg(lc), lw = +/width="(\d+)"/.exec(lsvg)[1], lp = drawingProblems(lsvg);
    check("a 9-test else-if chain draws as a LADDER - under 700 px wide (nested, it would march right), nothing overlapping or crossed",
      lw < 700 && lp.problems.length === 0, { width: lw, problems: lp.problems.slice(0, 4) });
    // an if with no else, its yes branch wide (the 3.492.0 bug found while building it: the "no" line ran through the yes boxes)
    const noElse = "void x() {\n  if (a) {\n    for (int i = 0; i < 3; i++) { if (b) { c(); } else { d(); } }\n    e();\n  }\n  f();\n}\n";
    const ne = drawingProblems(F.svg(F.parse(noElse).fns[0]));
    check("an if with no else and a wide yes branch: its \"no\" line goes round, not through", ne.problems.length === 0, ne.problems.slice(0, 4));

    // every sketch template bitGen ships: parses, every function draws cleanly
    const P = require(path.join(ROOT, "lib", "boardProfiles.js")), A = require(path.join(ROOT, "lib", "arduino.js"));
    const texts = [];
    for (const p of P.PROFILES) for (const [id, t] of Object.entries(p.templates || {})) { texts.push([id, t.text]); for (const x of t.extra || []) if (x && x.text && /\.(ino|cpp|h)$/.test(x.name || "")) texts.push([id + "/" + x.name, x.text]); }
    const T2 = (A.TEMPLATES || (A._test && A._test.TEMPLATES)) || {};
    for (const [id, t] of Object.entries(T2)) if (t && t.text) texts.push([id, t.text]);
    const bad = [], seen = [];
    for (const [id, t] of texts) {
      let m; try { m = F.parse(t); } catch (e) { bad.push(id + ": " + e.message); continue; }
      if (/void\s+setup\s*\(/.test(t) && !m.fns.some((f) => f.name === "setup")) bad.push(id + ": no setup()");
      for (const f of m.fns) { const d = drawingProblems(F.svg(f)); if (d.problems.length) bad.push(id + " " + f.name + ": " + d.problems[0]); seen.push(id + ":" + f.name); }
    }
    check(`every sketch template (${texts.length} files, ${seen.length} functions - the Synthstation Wi-Fi MIDI bridge among them) parses and draws cleanly`,
      texts.length >= 5 && seen.length >= 10 && bad.length === 0 && seen.some((x) => /synthmidi:loop/.test(x)), { bad: bad.slice(0, 6), n: texts.length, fns: seen.length });

    // wiring into the Code docker
    const fs = require("fs"), J = JSON.parse(fs.readFileSync(path.join(ROOT, "ext", "codedock", "ext.json"), "utf8")), CA = fs.readFileSync(path.join(ROOT, "ext", "codedock", "cdarduino.js"), "utf8"), DH = fs.readFileSync(path.join(ROOT, "ext", "codedock", "dock.html"), "utf8");
    check("the Code docker loads cdflow.js + cdflowui.js (after the wiring); 🔀 Flow beside ⚡ Wiring; its pane beside the editor; the gutter asks both",
      J.scripts.indexOf("cdflow.js") > J.scripts.indexOf("cdwiringui.js") && J.scripts.indexOf("cdflowui.js") === J.scripts.indexOf("cdflow.js") + 1 && /id="cdaFlowBtn"/.test(CA) && /id="cdaFlow"/.test(CA) && /\[root\.H3WiringUi, root\.H3FlowUi\]/.test(CA) && /\.cdfsvg/.test(DH));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
