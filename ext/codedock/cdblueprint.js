/* ext/codedock/cdblueprint.js — 3.154.0: BLUEPRINT GRAPHS for the 💻 Code docker (window.H3Blueprint; pure - Node-testable).
 * Tim: "… show blueprints for unreal engine" (picked: "Draw + copy-paste text" - Unreal's Python cannot wire graph nodes).
 * The LLM writes a ```blueprint block (lib/codeNote.js): {name, graph, nodes: [{id, type, title, event, function, variable, x?, y?,
 * inputs / outputs: [{name, type, value}]}], links: [["from.pin", "to.pin"]]}.
 *   parse(text)  -> {graph, errors}  (loose JSON forgiven: trailing commas, // comments; unknown pins on links reported)
 *   layout(g)    nodes without x / y placed left to right by their exec flow (then data links), stacked per column
 *   svg(g)       the graph drawn like the Blueprint editor (coloured headers, pins by type, curved wires) - an SVG string
 *   t3d(g)       Unreal's clipboard text (Begin Object ... End Object per node, pins + LinkedTo) - Ctrl+V in a Blueprint graph.
 *                Events / function calls / branch / sequence / variable get + set become their K2Node classes; anything else a
 *                comment box with its title. Untested against a real editor here (written from UE 5.x's paste format).
 */
(function (root) {
  "use strict";
  const TYPES = ["exec", "bool", "int", "float", "string", "name", "text", "vector", "rotator", "object", "struct", "wildcard"];
  const PIN_COLOR = { exec: "#ffffff", bool: "#950000", int: "#1fe3af", float: "#9ef94c", string: "#fb00d1", name: "#c879ff", text: "#e07ec1", vector: "#ffc92e", rotator: "#a0b4ff", object: "#00a8f4", struct: "#0057c8", wildcard: "#9a9a9a" };
  const HEAD = { event: "#7d1616", call: "#1b4a80", pure: "#2a6630", branch: "#4a4a4a", sequence: "#4a4a4a", variable_get: "#3b3b66", variable_set: "#3b3b66", comment: "rgba(255,255,255,.08)" };
  const NODE_TYPES = Object.keys(HEAD);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const W = 210, HH = 24, ROW = 20;

  function loose(t) { return String(t || "").replace(/\/\/[^\n]*/g, "").replace(/,\s*([\]}])/g, "$1"); }
  const pinOf = (p, dir) => {
    const t = String((p && p.type) || "wildcard").toLowerCase(), type = TYPES.includes(t) ? t : t === "double" || t === "real" ? "float" : t === "integer" ? "int" : t === "boolean" ? "bool" : "wildcard";
    return { name: String((p && (p.name || p.id)) || (type === "exec" ? (dir === "in" ? "execute" : "then") : "Value")).slice(0, 60), type, value: p && p.value != null ? String(p.value).slice(0, 200) : "" };
  };
  /** the graph from the block's text */
  function parse(text) {
    const errors = []; let j = null;
    try { j = JSON.parse(text); } catch (e) { try { j = JSON.parse(loose(text)); } catch (e2) { return { graph: null, errors: ["not JSON: " + e.message] }; } }
    if (!j || !Array.isArray(j.nodes)) return { graph: null, errors: ["no nodes list"] };
    const ids = new Set();
    const nodes = j.nodes.slice(0, 200).map((n, i) => {
      let id = String(n.id || "n" + (i + 1)).replace(/[^A-Za-z0-9_-]/g, "_"); while (ids.has(id)) id += "_"; ids.add(id);
      const type = NODE_TYPES.includes(String(n.type || "").toLowerCase()) ? String(n.type).toLowerCase() : n.event ? "event" : n.function ? "call" : "comment";
      const ins = (Array.isArray(n.inputs) ? n.inputs : []).map((p) => pinOf(p, "in")), outs = (Array.isArray(n.outputs) ? n.outputs : []).map((p) => pinOf(p, "out"));
      // the pins Unreal always has, when the LLM left them out
      if (type === "branch") { if (!ins.some((p) => p.type === "exec")) ins.unshift(pinOf({ type: "exec" }, "in")); if (!ins.some((p) => p.name === "Condition")) ins.push(pinOf({ name: "Condition", type: "bool" })); if (!outs.length) outs.push(pinOf({ name: "then", type: "exec" }), pinOf({ name: "else", type: "exec" })); }
      if ((type === "call" || type === "variable_set" || type === "sequence") && !ins.some((p) => p.type === "exec")) ins.unshift(pinOf({ type: "exec" }, "in"));
      if ((type === "call" || type === "variable_set" || type === "event") && !outs.some((p) => p.type === "exec")) outs.unshift(pinOf({ type: "exec" }, "out"));
      if (type === "sequence" && !outs.length) outs.push(pinOf({ name: "then_0", type: "exec" }), pinOf({ name: "then_1", type: "exec" }));
      return { id, type, title: String(n.title || n.event || n.function || n.variable || type).slice(0, 80), event: n.event ? String(n.event) : "", function: n.function ? String(n.function) : "",
        variable: n.variable ? String(n.variable) : "", x: Number.isFinite(+n.x) && n.x !== null && n.x !== "" ? +n.x : null, y: Number.isFinite(+n.y) && n.y !== null && n.y !== "" ? +n.y : null, inputs: ins, outputs: outs };
    });
    const byId = new Map(nodes.map((n) => [n.id, n])), links = [];
    for (const l of Array.isArray(j.links) ? j.links : []) {
      const [a, b] = Array.isArray(l) ? l : [l && l.from, l && l.to]; const sa = String(a || "").split("."), sb = String(b || "").split(".");
      const na = byId.get(sa[0]), nb = byId.get(sb[0]); if (!na || !nb) { errors.push("a link to a node that is not there: " + a + " → " + b); continue; }
      let pa = na.outputs.find((p) => p.name === (sa[1] || "then")) || (sa[1] ? null : na.outputs[0]), pb = nb.inputs.find((p) => p.name === (sb[1] || "execute")) || (sb[1] ? null : nb.inputs[0]);
      if (!pa) { pa = pinOf({ name: sa[1], type: pb ? pb.type : "wildcard" }, "out"); na.outputs.push(pa); }
      if (!pb) { pb = pinOf({ name: sb[1], type: pa.type }, "in"); nb.inputs.push(pb); }
      links.push({ from: na.id, fromPin: pa.name, to: nb.id, toPin: pb.name, type: pa.type });
    }
    const g = { name: String(j.name || "Graph").slice(0, 80), graph: String(j.graph || "EventGraph").slice(0, 60), nodes, links };
    return { graph: layout(g), errors };
  }
  const heightOf = (n) => HH + Math.max(n.inputs.length, n.outputs.length, 1) * ROW + 8;
  /** places the nodes that have no x / y: columns by the longest path (exec links first, then the rest) */
  function layout(g) {
    const rank = new Map(g.nodes.map((n) => [n.id, 0]));
    for (let k = 0; k < g.nodes.length; k++) { let moved = false; for (const l of g.links) { const r = rank.get(l.from) + 1; if (r > rank.get(l.to) && r < 60) { rank.set(l.to, r); moved = true; } } if (!moved) break; }
    // a pure / getter node sits one column before what it feeds
    for (const n of g.nodes) if (!n.inputs.some((p) => p.type === "exec") && !n.outputs.some((p) => p.type === "exec")) { const use = g.links.filter((l) => l.from === n.id).map((l) => rank.get(l.to)); if (use.length) rank.set(n.id, Math.max(0, Math.min(...use) - 1)); }
    const colY = new Map();
    for (const n of g.nodes) {
      if (n.x != null && n.y != null) continue; const r = rank.get(n.id), y = colY.get(r) || 0;
      n.x = r * (W + 70); n.y = y; colY.set(r, y + heightOf(n) + 30);
    }
    return g;
  }
  function pinPos(n, name, out) { const L = out ? n.outputs : n.inputs, i = Math.max(0, L.findIndex((p) => p.name === name)); return [n.x + (out ? W : 0), n.y + HH + 10 + i * ROW]; }
  /** the graph as an SVG string */
  function svg(g) {
    if (!g || !g.nodes.length) return '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="40"><text x="10" y="24" fill="#999" font-size="12">(an empty graph)</text></svg>';
    const minX = Math.min(...g.nodes.map((n) => n.x)) - 20, minY = Math.min(...g.nodes.map((n) => n.y)) - 20, maxX = Math.max(...g.nodes.map((n) => n.x + W)) + 20, maxY = Math.max(...g.nodes.map((n) => n.y + heightOf(n))) + 20;
    const byId = new Map(g.nodes.map((n) => [n.id, n])), parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" class="h3bp" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" width="${maxX - minX}" height="${maxY - minY}" font-family="sans-serif" font-size="11">`);
    parts.push(`<rect x="${minX}" y="${minY}" width="${maxX - minX}" height="${maxY - minY}" fill="#1c1c1c"/>`);
    for (const l of g.links) {
      const a = byId.get(l.from), b = byId.get(l.to); if (!a || !b) continue; const p = pinPos(a, l.fromPin, true), q = pinPos(b, l.toPin, false), dx = Math.max(40, Math.abs(q[0] - p[0]) / 2);
      parts.push(`<path class="bpwire" d="M${p[0]},${p[1]} C${p[0] + dx},${p[1]} ${q[0] - dx},${q[1]} ${q[0]},${q[1]}" fill="none" stroke="${PIN_COLOR[l.type] || "#aaa"}" stroke-width="${l.type === "exec" ? 2.6 : 1.8}"/>`);
    }
    for (const n of g.nodes) {
      const h = heightOf(n);
      parts.push(`<g class="bpnode" data-id="${esc(n.id)}"><rect x="${n.x}" y="${n.y}" width="${W}" height="${h}" rx="6" fill="${n.type === "comment" ? "rgba(255,255,255,.05)" : "#2b2b2b"}" stroke="#000" stroke-opacity=".6"/>`
        + `<rect x="${n.x}" y="${n.y}" width="${W}" height="${HH}" rx="6" fill="${HEAD[n.type]}"/><text x="${n.x + 8}" y="${n.y + 16}" fill="#fff" font-weight="bold">${esc((n.type === "event" ? "◆ " : n.type === "call" ? "ƒ " : "") + n.title)}</text>`);
      n.inputs.forEach((p, i) => { const y = n.y + HH + 10 + i * ROW;
        parts.push(p.type === "exec" ? `<path d="M${n.x + 6},${y - 5} L${n.x + 13},${y} L${n.x + 6},${y + 5} Z" fill="#fff"/>` : `<circle cx="${n.x + 9}" cy="${y}" r="4.5" fill="${PIN_COLOR[p.type]}"/>`);
        parts.push(`<text x="${n.x + 18}" y="${y + 4}" fill="#ddd">${esc(p.type === "exec" && /^exec/.test(p.name) ? "" : p.name)}${p.value ? ` <tspan fill="#999">= ${esc(p.value.slice(0, 24))}</tspan>` : ""}</text>`); });
      n.outputs.forEach((p, i) => { const y = n.y + HH + 10 + i * ROW;
        parts.push(p.type === "exec" ? `<path d="M${n.x + W - 13},${y - 5} L${n.x + W - 6},${y} L${n.x + W - 13},${y + 5} Z" fill="#fff"/>` : `<circle cx="${n.x + W - 9}" cy="${y}" r="4.5" fill="${PIN_COLOR[p.type]}"/>`);
        parts.push(`<text x="${n.x + W - 18}" y="${y + 4}" fill="#ddd" text-anchor="end">${esc(p.type === "exec" && p.name === "then" ? "" : p.name)}</text>`); });
      parts.push("</g>");
    }
    parts.push("</svg>");
    return parts.join("");
  }
  /* ---- Unreal's clipboard text */
  function guid(seed) { let h1 = 0x811c9dc5, h2 = 0x1234567, s = String(seed); for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619) >>> 0; h2 = Math.imul(h2 + s.charCodeAt(i), 2246822519) >>> 0; } const hx = (n) => (n >>> 0).toString(16).toUpperCase().padStart(8, "0"); return hx(h1) + hx(h2) + hx(h1 ^ h2 ^ 0x5bd1e995) + hx(Math.imul(h1, 31) + h2); }
  const MODULE = { KismetSystemLibrary: "Engine", KismetMathLibrary: "Engine", KismetStringLibrary: "Engine", KismetTextLibrary: "Engine", KismetArrayLibrary: "Engine", GameplayStatics: "Engine", Actor: "Engine", Pawn: "Engine", Character: "Engine",
    PrimitiveComponent: "Engine", SceneComponent: "Engine", StaticMeshComponent: "Engine", CharacterMovementComponent: "Engine", PlayerController: "Engine", World: "Engine", EnhancedInputLibrary: "EnhancedInput", NiagaraFunctionLibrary: "Niagara", WidgetBlueprintLibrary: "UMG" };
  const classPath = (lib) => `/Script/CoreUObject.Class'/Script/${MODULE[lib] || "Engine"}.${lib}'`;
  function pinType(t) {
    if (t === "float") return 'PinType.PinCategory="real",PinType.PinSubCategory="double"';
    if (t === "vector" || t === "rotator") return `PinType.PinCategory="struct",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.ScriptStruct'/Script/CoreUObject.${t === "vector" ? "Vector" : "Rotator"}'"`;
    if (t === "object") return `PinType.PinCategory="object",PinType.PinSubCategory="",PinType.PinSubCategoryObject="/Script/CoreUObject.Class'/Script/CoreUObject.Object'"`;
    return `PinType.PinCategory="${t === "wildcard" ? "wildcard" : t}",PinType.PinSubCategory=""`;
  }
  function t3d(g) {
    if (!g) return "";
    const count = {}, names = new Map(), cls = (n) => n.type === "event" ? (n.event ? "K2Node_Event" : "K2Node_CustomEvent") : n.type === "call" || n.type === "pure" ? "K2Node_CallFunction" : n.type === "branch" ? "K2Node_IfThenElse"
      : n.type === "sequence" ? "K2Node_ExecutionSequence" : n.type === "variable_get" ? "K2Node_VariableGet" : n.type === "variable_set" ? "K2Node_VariableSet" : "EdGraphNode_Comment";
    for (const n of g.nodes) { const c = cls(n); count[c] = count[c] || 0; names.set(n.id, c + "_" + count[c]++); }
    const pid = (n, p, out) => guid(g.name + "|" + n.id + "|" + (out ? "o" : "i") + "|" + p.name);
    const out = [];
    for (const n of g.nodes) {
      const c = cls(n), nm = names.get(n.id), pkg = c === "EdGraphNode_Comment" ? "/Script/UnrealEd" : "/Script/BlueprintGraph", L = [];
      L.push(`Begin Object Class=${pkg}.${c} Name="${nm}"`);
      if (c === "K2Node_Event") L.push(`   EventReference=(MemberParent="${classPath("Actor")}",MemberName="${n.event}")`, "   bOverrideFunction=True");
      if (c === "K2Node_CustomEvent") L.push(`   CustomFunctionName="${n.title.replace(/[^A-Za-z0-9_]/g, "")}"`);
      if (c === "K2Node_CallFunction") { const f = n.function || n.title.replace(/\s+/g, ""), dot = f.lastIndexOf("."); L.push(dot > 0 ? `   FunctionReference=(MemberParent="${classPath(f.slice(0, dot))}",MemberName="${f.slice(dot + 1)}")` : `   FunctionReference=(MemberName="${f}",bSelfContext=True)`); }
      if (c === "K2Node_VariableGet" || c === "K2Node_VariableSet") L.push(`   VariableReference=(MemberName="${(n.variable || n.title).replace(/^(Get|Set)\s+/, "")}",bSelfContext=True)`);
      L.push(`   NodePosX=${Math.round(n.x)}`, `   NodePosY=${Math.round(n.y)}`);
      if (c === "EdGraphNode_Comment") L.push(`   NodeWidth=${W}`, `   NodeHeight=${heightOf(n)}`, `   NodeComment="${n.title.replace(/"/g, "'")}"`);
      L.push(`   NodeGuid=${guid(g.name + "|node|" + n.id)}`);
      if (c !== "EdGraphNode_Comment") {
        const pins = n.inputs.map((p) => [p, false]).concat(n.outputs.map((p) => [p, true]));
        for (const [p, isOut] of pins) {
          const linked = g.links.filter((l) => (isOut ? l.from === n.id && l.fromPin === p.name : l.to === n.id && l.toPin === p.name))
            .map((l) => { const other = g.nodes.find((x) => x.id === (isOut ? l.to : l.from)); const op = isOut ? other.inputs.find((x) => x.name === l.toPin) : other.outputs.find((x) => x.name === l.fromPin); return `${names.get(other.id)} ${pid(other, op, !isOut)}`; });
          L.push(`   CustomProperties Pin (PinId=${pid(n, p, isOut)},PinName="${p.name}",${isOut ? 'Direction="EGPD_Output",' : ""}${pinType(p.type)},${p.value ? `DefaultValue="${p.value.replace(/"/g, "'")}",` : ""}${linked.length ? `LinkedTo=(${linked.join(",")},),` : ""})`);
        }
      }
      L.push("End Object");
      out.push(L.join("\n"));
    }
    return out.join("\n");
  }
  const api = { parse, layout, svg, t3d, guid, PIN_COLOR, HEAD, TYPES, NODE_TYPES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.H3Blueprint = api;
})(typeof window !== "undefined" ? window : globalThis);
