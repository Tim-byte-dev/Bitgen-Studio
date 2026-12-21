// bitGen Studio — 🧩 a sketch's NODES (3.493.0): nodes.json in the sketch's own folder (arduino-cli leaves .json files alone), read and
// written for the node editor (ext/codedock/cdnodesui.js). The graph itself (node types, checks, the C++ it makes) is
// ext/codedock/cdnodes.js - pure, shared with the page. Mounted by routes/arduino.js.
//   read(name)          -> {name, nodes: {version, board, style, nodes, links} | null}
//   write(name, graph)  -> {name, saved: true, nodes} (null / "" = the file removed)
//   clean(graph)        -> the graph with only known fields (pure) - throws on one that is not a graph
"use strict";
const fs = require("fs");
const path = require("path");
const N = require("../ext/codedock/cdnodes.js");
const A = () => require("./arduino");
const bad = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });
const FILE = "nodes.json";
const MAX = 2 * 1024 * 1024;

function clean(g) {
  if (typeof g === "string") { try { g = JSON.parse(g); } catch (e) { throw bad("the nodes are not JSON: " + e.message); } }
  if (!g || typeof g !== "object" || !Array.isArray(g.nodes) || !Array.isArray(g.links)) throw bad("not a node graph (it needs nodes and links)");
  const ids = new Set(), nodes = [];
  for (const n of g.nodes) {
    if (!n || typeof n.id !== "string" || !n.id || ids.has(n.id) || !N.TYPES[n.type]) continue;
    ids.add(n.id);
    const props = {}; for (const [k, v] of Object.entries(n.props || {})) if (/^[A-Za-z0-9_]{1,24}$/.test(k) && (typeof v === "string" || typeof v === "number" || typeof v === "boolean")) props[k] = typeof v === "string" ? v.slice(0, 500) : v;
    nodes.push({ id: n.id.slice(0, 40), type: n.type, x: Math.round(+n.x || 0), y: Math.round(+n.y || 0), props });
  }
  const links = [];
  for (const l of g.links) {
    if (!l || !l.from || !l.to || !ids.has(l.from.node) || !ids.has(l.to.node)) continue;
    links.push({ from: { node: String(l.from.node), port: String(l.from.port || "").slice(0, 24) }, to: { node: String(l.to.node), port: String(l.to.port || "").slice(0, 24) } });
  }
  return { version: 1, board: String(g.board || "").slice(0, 60), style: g.style === "curves" ? "curves" : "pcb", title: String(g.title || "").slice(0, 120), nodes, links };
}
function read(name) {
  const p = A().sketchPath(name), f = path.join(p, FILE);
  if (!fs.existsSync(f)) return { name, nodes: null };
  try { return { name, nodes: clean(fs.readFileSync(f, "utf8")) }; } catch (e) { return { name, nodes: null, error: e.message }; }
}
function write(name, graph) {
  const p = A().sketchPath(name); if (!fs.existsSync(path.join(p, name + ".ino"))) throw bad(`no sketch called ${name}`, 404);
  const f = path.join(p, FILE);
  if (graph == null || graph === "") { try { fs.unlinkSync(f); } catch (e) { /* none */ } return { name, saved: true, nodes: null }; }
  const g = clean(graph), text = JSON.stringify(g, null, 1);
  if (text.length > MAX) throw bad("the graph is too big (2 MB at most)");
  fs.writeFileSync(f, text);
  return { name, saved: true, nodes: g };
}
module.exports = { FILE, clean, read, write };
