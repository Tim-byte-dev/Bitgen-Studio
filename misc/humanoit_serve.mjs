// bitGen Studio — misc/humanoit_serve.mjs (3.531.0): 🧍 HUMANOIT'S OWN LOCAL EDITOR, with a door to bitGen. lib/humanoitAddon.js starts it:
//   node misc/humanoit_serve.mjs <the humanoit code> <its character data> <the inbox folder> <port>
// The editor is Humanoit's, unchanged (scripts/start-editor.mjs localEditor() - its web build + the character data on this computer, 127.0.0.1 only). Two
// things are added in front of it: misc/humanoit_bridge.js in the editor's page, and POST /bitgen/export - an exported .glb lands in the inbox, from where the
// Sketcher takes it. It ends when bitGen does (its stdin closes).
import {createServer} from "node:http";
import {createWriteStream, readFileSync, renameSync, mkdirSync, rmSync} from "node:fs";
import {pipeline} from "node:stream/promises";
import {join, resolve, dirname} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const [code, home, inbox, portS] = process.argv.slice(2), port = Number(portS) || 5850, here = dirname(fileURLToPath(import.meta.url)), MAX = 800e6;
process.chdir(code); process.env.HUMANOIT_HOME = resolve(home); process.env.HUMANOIT_EDITOR_ORIGIN = ""; mkdirSync(inbox, {recursive: true});
const {localEditor} = await import(pathToFileURL(join(code, "scripts", "start-editor.mjs")).href);
const theirs = (await localEditor()).listeners("request")[0], bridge = readFileSync(join(here, "humanoit_bridge.js"));
const ours = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
const say = (res, status, o) => { const b = JSON.stringify(o); res.writeHead(status, {"Content-Type": "application/json", "Content-Length": Buffer.byteLength(b), "Cache-Control": "no-store"}).end(b); };
let n = 0;

const server = createServer(async (req, res) => {
  try {
    if (!ours.has(String(req.headers.host || ""))) return res.writeHead(403).end();          // only this computer's own page
    const u = new URL(req.url, "http://localhost");
    if (u.pathname === "/bitgen/state") return say(res, 200, {ok: true, app: "humanoit"});
    if (u.pathname === "/bitgen/bridge.js") return res.writeHead(200, {"Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache"}).end(bridge);
    if (u.pathname === "/bitgen/export") {
      const from = String(req.headers.origin || ""); if (req.method !== "POST" || !ours.has(from.replace(/^http:\/\//, ""))) return say(res, 403, {ok: false, error: "not from the editor"});
      if (!(Number(req.headers["content-length"]) > 20) || Number(req.headers["content-length"]) > MAX) return say(res, 413, {ok: false, error: "that file is empty or too big"});
      const name = String(u.searchParams.get("name") || "character.glb").replace(/\.glb$/i, "").replace(/[^\p{L}\p{N} _-]+/gu, " ").trim().slice(0, 60) || "character", f = join(inbox, `${Date.now()}-${++n}-${name}.glb`);
      try { await pipeline(req, createWriteStream(f + ".part")); } catch (e) { rmSync(f + ".part", {force: true}); throw e; }
      renameSync(f + ".part", f); return say(res, 200, {ok: true, name});
    }
    if (req.method === "GET" && (u.pathname === "/editor" || u.pathname === "/editor.html")) {
      // their page as they serve it (its headers too), our one script in it
      const w = res.writeHead.bind(res), end = res.end.bind(res), parts = []; let st = 200, hd = {};
      res.writeHead = (s, h) => { st = s; hd = Object.assign({}, h); return res; };
      res.write = (c) => { parts.push(Buffer.from(c)); return true; };
      res.end = (c) => { if (c) parts.push(Buffer.from(c)); let b = Buffer.concat(parts); if (st === 200) b = Buffer.from(b.toString("utf8").replace(/<\/head>/i, '<script src="/bitgen/bridge.js"></script></head>')); hd["Content-Length"] = b.length; w(st, hd); return end(b); };
    }
    return await theirs(req, res);
  } catch (e) { if (!res.headersSent) say(res, 500, {ok: false, error: String((e && e.message) || e)}); else res.destroy(); }
});
server.on("error", (e) => { console.error(e.code === "EADDRINUSE" ? `port ${port} is taken by another program` : String(e.message || e)); process.exit(1); });
server.listen(port, "127.0.0.1", () => console.log(`ready http://127.0.0.1:${port}/editor`));
process.stdin.on("end", () => process.exit(0)); process.stdin.on("error", () => process.exit(0)); process.stdin.resume();
