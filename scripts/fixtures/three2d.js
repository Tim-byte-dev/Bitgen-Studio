/* the app's own three.js in Node, for its polygon triangulator only (tests of ppsplit.js / pppanel.js) -> (outer, holes) => [[i, j, k]] */
"use strict";
const vm = require("vm"), fs = require("fs"), path = require("path");
module.exports = function three2d() {
  const w = { console, performance, navigator: { userAgent: "" }, document: { createElementNS: () => ({ style: {} }), createElement: () => ({ getContext: () => null, style: {} }) } }; w.window = w.self = w;
  vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "..", "static", "vendor", "three-m3d.min.js"), "utf8"), w); const T = w.H3THREE;
  return (o, h) => T.ShapeUtils.triangulateShape(o.map((p) => new T.Vector2(p[0], p[1])), h.map((l) => l.map((p) => new T.Vector2(p[0], p[1])))).map((q) => [q[0], q[1], q[2]]);
};
