#!/usr/bin/env node
/* bitGen Studio 3.493.0 - 🧩 the C++ that NODES write, COMPILED: each graph's sketch through g++ -fsyntax-only against stand-in Arduino /
 * library headers (scripts/fixtures/arduino-stubs - the names and signatures arduino-esp32 3.x and the libraries declare). It proves the
 * generated C++ is well formed and calls what exists; the real ESP32 compile is ✓ Verify in the Code docker. Needs g++ (skips without). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + String(got).slice(0, 1500))); } };
const N = require(path.join(ROOT, "ext", "codedock", "cdnodes.js"));
const P = require(path.join(ROOT, "lib", "boardProfiles.js")).byId("freenove-s3-lite");
const STUBS = path.join(__dirname, "fixtures", "arduino-stubs");
const L = (a, ap, b, bp) => ({ from: { node: a, port: ap }, to: { node: b, port: bp } });
const G = (nodes, links) => ({ version: 1, board: "freenove-s3-lite", nodes: [{ id: "b", type: "board", x: 600, y: 0, props: {} }, ...nodes], links });
function compile(code) {
  const f = path.join(os.tmpdir(), "nodes493-" + process.pid + "-" + Math.random().toString(36).slice(2) + ".cpp");
  fs.writeFileSync(f, code);
  try { execFileSync("g++", ["-std=gnu++17", "-fsyntax-only", "-Wall", "-Wno-unused-variable", "-I", STUBS, "-x", "c++", f], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); return ""; }
  catch (e) { return String(e.stderr || e.message); }
  finally { try { fs.unlinkSync(f); } catch (e) { /* fine */ } }
}
let gpp = true; try { execFileSync("g++", ["--version"], { stdio: "ignore" }); } catch (e) { gpp = false; }
if (!gpp) { console.log("SKIP: no g++ here"); console.log("\nRESULT: 0 passed, 0 failed"); process.exit(0); }
const cases = {
  "the demo graph (most node types)": require(path.join(__dirname, "fixtures", "nodes-demo.js")),
  "a new graph (the starter)": N.starter(P),
  "3.495.0 - every expander (an MCP23017 with its INT, a PCF8574, two chained 74HC595s) and parts on their pins": require(path.join(__dirname, "fixtures", "nodes-expanders.js")),
  "every math / compare / logic option, map, random, time, flash load": G([
    { id: "s", type: "loop", x: 0, y: 0 }, { id: "v", type: "var", x: 0, y: 100, props: { name: "x", type: "decimal", init: "1.5" } },
    ...["+", "-", "×", "÷", "remainder", "min", "max"].map((op, i) => ({ id: "m" + i, type: "math", x: 100, y: i * 50, props: { op, b: 3 } })),
    ...[">", ">=", "<", "<=", "==", "!="].map((op, i) => ({ id: "c" + i, type: "compare", x: 200, y: i * 50, props: { op } })),
    ...["and", "or", "not a"].map((op, i) => ({ id: "g" + i, type: "logic", x: 300, y: i * 50, props: { op } })),
    { id: "mp", type: "map", x: 400, y: 0 }, { id: "r", type: "random", x: 400, y: 100 }, { id: "t", type: "millis", x: 400, y: 200 }, { id: "ld", type: "load", x: 400, y: 300 },
    ...Array.from({ length: 7 }, (_, i) => ({ id: "p" + i, type: "print", x: 500, y: i * 50 })),
  ], [L("s", "then", "p0", "in"), ...Array.from({ length: 6 }, (_, i) => L("p" + i, "then", "p" + (i + 1), "in")),
    ...Array.from({ length: 7 }, (_, i) => L("v", "value", "m" + i, "a")), ...Array.from({ length: 7 }, (_, i) => L("m" + i, "out", "p" + i, "value")),
    ...Array.from({ length: 6 }, (_, i) => L("m" + i, "out", "c" + i, "a")), L("c0", "out", "g0", "a"), L("c1", "out", "g0", "b"), L("g0", "out", "g1", "a"), L("c2", "out", "g1", "b"), L("g1", "out", "g2", "a"),
    L("r", "out", "mp", "value")]),
  "variables of each type, set / add / subtract, an if with yes + no + after, while, a polling button, the touch screen's touch event": G([
    { id: "s", type: "loop", x: 0, y: 0 }, { id: "vt", type: "var", x: 0, y: 100, props: { name: "label", type: "text", init: "hi" } }, { id: "vb", type: "var", x: 0, y: 200, props: { name: "armed", type: "true / false", init: "true" } },
    { id: "vn", type: "var", x: 0, y: 300, props: { name: "n", type: "whole number", init: "5" } },
    { id: "s1", type: "set", x: 100, y: 0, props: { mode: "set to" } }, { id: "s2", type: "set", x: 200, y: 0, props: { mode: "subtract", value: 2 } }, { id: "jn", type: "join", x: 100, y: 200, props: { b: "!" } },
    { id: "if", type: "if", x: 300, y: 0 }, { id: "w", type: "while", x: 400, y: 0 }, { id: "cmp", type: "compare", x: 300, y: 200, props: { op: ">", b: 0 } }, { id: "s3", type: "set", x: 500, y: 0, props: { mode: "subtract", value: 1 } },
    { id: "rgb", type: "rgb", x: 500, y: 100 }, { id: "btn", type: "button", x: 900, y: 0, props: { name: "go" } }, { id: "ch", type: "change", x: 0, y: 400, props: { edge: "both", how: "polling" } },
    { id: "lcd", type: "lcd", x: 900, y: 200, props: { name: "tft" } }, { id: "ct", type: "change", x: 0, y: 500, props: { edge: "pressed" } }, { id: "fill", type: "scrFill", x: 200, y: 500, props: { colour: "red" } },
    { id: "wr", type: "scrText", x: 300, y: 500 }, { id: "pot", type: "pot", x: 900, y: 400, props: { name: "dial" } }, { id: "lvl", type: "level", x: 400, y: 400 }, { id: "led", type: "led", x: 900, y: 500, props: { name: "lamp" } },
    { id: "rel", type: "relay", x: 900, y: 600, props: { name: "fan", low: "HIGH" } }, { id: "oo", type: "onoff", x: 500, y: 400, props: { on: "off" } }, { id: "oo2", type: "onoff", x: 600, y: 400 },
  ], [L("s", "then", "s1", "in"), L("vt", "ref", "s1", "var"), L("jn", "out", "s1", "value"), L("vt", "value", "jn", "a"), L("s1", "then", "s2", "in"), L("vn", "ref", "s2", "var"), L("s2", "then", "if", "in"), L("vb", "value", "if", "cond"),
    L("if", "yes", "w", "in"), L("cmp", "out", "w", "cond"), L("vn", "value", "cmp", "a"), L("w", "each", "s3", "in"), L("vn", "ref", "s3", "var"), L("if", "no", "rgb", "in"), L("pot", "pct", "rgb", "r"),
    L("btn", "dev", "ch", "dev"), L("b", "G4", "btn", "pin"), L("ch", "then", "lvl", "in"), L("led", "dev", "lvl", "dev"), L("pot", "value", "lvl", "level"), L("b", "G1", "pot", "pin"), L("b", "G2", "led", "pin"),
    L("lvl", "then", "oo", "in"), L("rel", "dev", "oo", "dev"), L("b", "G5", "rel", "pin"), L("oo", "then", "oo2", "in"), L("rel", "dev", "oo2", "dev"), L("btn", "pressed", "oo2", "on"),
    L("lcd", "dev", "ct", "dev"), L("ct", "then", "fill", "in"), L("lcd", "dev", "fill", "dev"), L("fill", "then", "wr", "in"), L("lcd", "dev", "wr", "dev"), L("lcd", "tx", "wr", "text"),
    L("b", "spi", "lcd", "bus"), L("b", "G10", "lcd", "cs"), L("b", "G14", "lcd", "dc"), L("b", "G15", "lcd", "tcs")]),
};
for (const [name, g] of Object.entries(cases)) {
  const r = N.generate(g, P), errs = compile(r.code);
  check(`${name}: its sketch compiles (g++ against the stand-in headers)`, !errs, errs + "\n----\n" + r.code);
}
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
