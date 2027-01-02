/* ext/codedock/codedock.js — 3.154.0: THE 💻 CODE DOCKER (window.H3CodeDock). Tim: "add a collapsible docker to prompt chat for
 * code. i would like the llm to be able to write apps, and show blueprints for unreal engine" (picked: live preview + save; graphs
 * drawn + copy-paste text). static/index.html chatApplyReply hands every reply to take(): each fenced block is a file -
 *   ```lang name      a file (no name: index.html / style.css / app.js / script.py … by the language)
 *   ```python unreal  Unreal Python - ▶ Run in Unreal (POST /api/codedock/ue-python - the bitGen Bridge's exec_python)
 *   ```blueprint      a graph (cdblueprint.js) - drawn, 🧩 Copy for Unreal = its paste text
 *   ```wiring         3.483.0: an ESP32 / Arduino project's wiring (cdwiring.js) - drawn (🔌 Board / ▦ Diagram), checked against the
 *                     answer's sketch; 📝 Open as a sketch = the .ino / .h / .cpp files + the wiring as a sketch in the 📝 panel
 * ▶ Preview runs a web app (index.html + the style / script files it names, put in) in a sandboxed frame; 💾 Save writes the
 * answer's files into the 🧰 folder (POST /api/codedock/save). The docker opens by itself when a reply has code.
 * filesOf(text) is pure (scripts/test-ue315400.js). */
(function (root) {
  "use strict";
  const doc = root.document, $ = (id) => doc && doc.getElementById(id);
  const SKIP = ["image", "video", "tool", "tool_call", "song", "lyrics", "prompt"];
  const EXT = { html: "html", htm: "html", css: "css", js: "js", javascript: "js", mjs: "js", ts: "ts", typescript: "ts", jsx: "jsx", tsx: "tsx", json: "json", python: "py", py: "py", sh: "sh", bash: "sh",
    powershell: "ps1", ps1: "ps1", bat: "bat", cmd: "bat", c: "c", cpp: "cpp", "c++": "cpp", h: "h", hpp: "h", cs: "cs", csharp: "cs", java: "java", kotlin: "kt", go: "go", rust: "rs", rs: "rs", php: "php",
    sql: "sql", yaml: "yml", yml: "yml", xml: "xml", md: "md", markdown: "md", lua: "lua", glsl: "glsl", hlsl: "hlsl", ini: "ini", toml: "toml", svg: "svg" };
  const FIRST = { html: "index.html", css: "style.css", js: "app.js", py: "script.py" };
  // 3.499.0 (Tim: "code should only load code files (.bgc). it is loading music files on default"): ONLY code becomes a file here -
  // a ```music / ```sfx / ```image … fence (a song, a sound, a picture prompt) was taken as "file1.music" and came back at every start
  const MORE = ["arduino", "ino", "c#", "vb", "vbnet", "vba", "swift", "dart", "r", "ruby", "rb", "perl", "pl", "scss", "sass", "less", "vue", "svelte",
    "dockerfile", "docker", "makefile", "make", "cmake", "jsonc", "json5", "zsh", "fish", "nim", "zig", "scala", "groovy", "gradle", "haskell", "hs",
    "elixir", "ex", "erlang", "clojure", "matlab", "asm", "nasm", "verilog", "vhdl", "gdscript", "wgsl", "shader", "csv", "tsv", "env", "conf", "nginx",
    "graphql", "proto", "protobuf", "regex", "diff", "patch", "latex", "tex", "objc", "objective-c", "fortran", "pascal", "delphi", "ahk", "autohotkey",
    "blueprint", "bp", "t3d-json", "wiring", "unreal", "ue", "console", "shell", "terminal", "cmdline"];
  const CODE_EXT = /\.(html?|css|m?js|cjs|tsx?|jsx|json5?|jsonc|py|pyw|sh|bash|zsh|ps1|psm1|bat|cmd|c|cc|cpp|cxx|h|hh|hpp|ino|cs|java|kt|kts|go|rs|php|sql|ya?ml|xml|md|lua|glsl|hlsl|frag|vert|wgsl|ini|toml|svg|swift|dart|rb|pl|scss|sass|less|vue|svelte|scala|groovy|gradle|hs|ex|exs|erl|clj|m|asm|s|v|vhd|gd|cfg|conf|env|graphql|proto|tex|txt|csv|tsv|cmake|mk|dockerfile|r)$/i;
  const NOT_CODE = /^(music|song|songs|lyrics|lyric|sfx|sound|sounds|audio|speech|voice|tts|image|images|picture|video|videos|prompt|negative|tool|tool_call|tool_result|chord|chords|tab|abc|midi|story|scene|screenplay|poem)$/;
  /** is a fence / a kept file code? its language, else its file name, else (no language) what the text looks like */
  function isCode(lang, name, text) {
    const l = String(lang || "").toLowerCase().trim();
    if (NOT_CODE.test(l)) return false;
    if (l && l !== "text" && l !== "txt" && l !== "plain" && l !== "plaintext") return !!(EXT[l] || MORE.includes(l));
    if (name && CODE_EXT.test(name) && !/\.txt$/i.test(name)) return true;
    const t = String(text || "");
    if (/^\s*\[(verse|chorus|bridge|intro|outro|hook|pre-chorus)\b/im.test(t)) return false;   // lyrics
    return /[{};]\s*$/m.test(t) && /[(=]/.test(t) || /^\s*(#include|import |from \S+ import|def |class |function |const |let |var |public |using |package |<\?php|<!doctype|<html)/im.test(t);
  }
  /** the files in a reply's text: [{name, lang, kind: file | unreal | blueprint, text}] */
  function filesOf(text) {
    const out = [], used = new Set(), re = /```([^\n`]*)\n([\s\S]*?)```/g; let m;
    while ((m = re.exec(String(text || "")))) {
      const info = m[1].trim().split(/\s+/).filter(Boolean), lang = String(info[0] || "").toLowerCase(); if (SKIP.includes(lang)) continue;
      const body = m[2].replace(/\s+$/, "") + "\n"; if (!body.trim()) continue;
      if (!isCode(lang, info.slice(1).find((w) => /[./]/.test(w)) || "", body) && !(/^jsonc?$/.test(lang))) continue;   // 3.499.0: code only
      let kind = "file", name = info.slice(1).find((w) => /[./]/.test(w) && !/^unreal$/i.test(w)) || "";
      if (lang === "blueprint" || lang === "bp" || lang === "t3d-json") kind = "blueprint";
      else if (lang === "wiring" || (/^jsonc?$/.test(lang) && /"wires"\s*:/.test(body) && /"parts"\s*:/.test(body))) kind = "wiring";   // 3.483.0
      else if (/^(python|py)$/.test(lang) && (info.some((w) => /^(unreal|ue|ue5|editor)$/i.test(w)) || /^\s*import unreal\b/m.test(body))) kind = "unreal";
      if (!name) {
        if (kind === "blueprint") { let g = ""; try { g = JSON.parse(body).name || ""; } catch (e) { g = ""; } name = (String(g).replace(/[^A-Za-z0-9_-]/g, "") || "graph") + ".blueprint.json"; }
        else if (kind === "unreal") name = "unreal_script.py";
        else if (kind === "wiring") name = "wiring.json";
        else { const ex = EXT[lang] || (lang ? lang.replace(/[^a-z0-9]/g, "").slice(0, 6) : "txt") || "txt"; name = !used.has(FIRST[ex]) && FIRST[ex] ? FIRST[ex] : "file" + (out.length + 1) + "." + ex; }
      }
      name = name.replace(/\\/g, "/").replace(/^\.?\/+/, "").replace(/\.\.\//g, "").slice(0, 120);
      let n = name, k = 2; while (used.has(n)) n = name.replace(/(\.[^.]+)?$/, (e) => "_" + k++ + (e || "")); used.add(n);
      out.push({ name: n, lang: lang || "text", kind, text: body });
    }
    return out;
  }
  /** a web app's page with its own style / script files put in (for the sandboxed frame) */
  function previewDoc(files) {
    const html = files.find((f) => f.name === "index.html") || files.find((f) => /\.html?$/.test(f.name)); if (!html) return null;
    const by = new Map(files.map((f) => [f.name.replace(/^\.\//, ""), f.text])), clean = (s) => String(s).replace(/^\.\//, "").split(/[?#]/)[0];
    let t = html.text.replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi, (all, href) => /stylesheet/i.test(all) && by.has(clean(href)) ? "<style>\n" + by.get(clean(href)) + "</style>" : all);
    t = t.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (all, a, src, b) => by.has(clean(src)) ? "<script" + ((a + b).trim() ? " " + (a + b).trim() : "") + ">\n" + by.get(clean(src)).replace(/<\/script/gi, "<\\/script") + "</script>" : all);
    return t;
  }
  const api = { filesOf, previewDoc, isCode };
  if (!doc) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  const KEY = "h3.codedock", esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let answers = [], cur = 0, file = 0, mode = "code";
  // 3.499.0: the answers live in the PROJECT as .bgc files (lib/codeAnswers.js, GET / POST /api/codedock/answers) - only code, only this
  // project's. The browser's old list (one for every project) is handed over once - its code only - and then forgotten.
  const keep = () => { /* 3.499.0: kept as .bgc files when they come in (take) */ };
  const codeOnly = (a) => Object.assign({}, a, { files: (a.files || []).filter((f) => isCode(f.lang, f.name, f.text)) });
  async function loadKept() {
    try {
      let old = null; try { old = JSON.parse(root.localStorage.getItem(KEY) || "null"); } catch (e) { old = null; }
      if (Array.isArray(old) && old.length) { await post("/api/codedock/answers/migrate", { answers: old }).catch(() => null); }
      try { root.localStorage.removeItem(KEY); } catch (e) { /* fine */ }
      const r = await root.fetch("/api/codedock/answers"); const j = await r.json();
      const got = (j.answers || []).map(codeOnly).filter((a) => a.files.length);
      const fresh = answers.filter((a) => !a.name);   // anything that came in while this loaded
      answers = fresh.concat(got.filter((g) => !fresh.some((f) => f.at === g.at))).slice(0, 12);
      if (!fresh.length) { cur = 0; file = 0; mode = "code"; }
      render();
    } catch (e) { /* the docker still works with what comes in */ }
  }
  const say = (t, bad) => { const o = $("cdOut"); if (o) { o.textContent = t || ""; o.style.color = bad ? "#ff8a80" : ""; } };
  const post = async (u, body) => { const r = await root.fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({ ok: false, error: "the server answered something that is not JSON" })); if (!r.ok || j.ok === false) throw new Error(j.error || "failed (" + r.status + ")"); return j; };
  const A = () => answers[cur] || null, F = () => { const a = A(); return a ? a.files[file] || null : null; };
  function open() {
    const d = $("codedock"); if (!d) return;
    if (d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone("codedock");
    if (d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse("codedock");
  }
  /** a chat reply: its code (if any) becomes the newest answer here */
  function take(text) {
    const files = filesOf(text); if (!files.length) return 0;
    const title = String(text).replace(/```[\s\S]*?```/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || files.map((f) => f.name).join(", ");
    const ans = { at: Date.now(), title, files };
    answers.unshift(ans); answers = answers.slice(0, 12);
    post("/api/codedock/answers", ans).then((j) => { if (j && j.name) ans.name = j.name; }).catch(() => null);   // 3.499.0: kept as a .bgc
    cur = 0; file = 0; const f0 = files[0];
    const wi = files.findIndex((f) => f.kind === "wiring");
    mode = f0.kind === "blueprint" ? "graph" : wi >= 0 && !previewDoc(files) ? "wiring" : previewDoc(files) && files.some((f) => /\.html?$/.test(f.name)) ? "preview" : "code";
    file = mode === "preview" ? Math.max(0, files.findIndex((f) => f.name === "index.html")) : mode === "wiring" ? wi : 0;
    render(); open(); return files.length;
  }
  function render() {
    const sel = $("cdAnswers"); if (!sel) return;
    sel.innerHTML = answers.length ? answers.map((a, i) => `<option value="${i}">${esc(new Date(a.at).toLocaleTimeString().slice(0, 5) + " · " + a.title)}</option>`).join("") : "<option>(no code yet)</option>";
    sel.value = String(cur);
    const a = A(), f = F();
    $("cdTabs").innerHTML = a ? a.files.map((x, i) => `<button type="button" class="ghost cdtab${i === file ? " on" : ""}" data-i="${i}" title="${esc(x.name)} (${esc(x.lang)})">${x.kind === "blueprint" ? "🧩 " : x.kind === "unreal" ? "🎮 " : x.kind === "wiring" ? "⚡ " : ""}${esc(x.name)}</button>`).join("") : "";
    const hasApp = !!(a && previewDoc(a.files));
    const show = (id, v) => { const b = $(id); if (b) b.style.display = v ? "" : "none"; };
    show("cdPreview", hasApp && mode !== "preview"); show("cdShowCode", !!f && mode !== "code"); show("cdRunUe", !!f && f.kind === "unreal"); show("cdCopyT3d", !!f && f.kind === "blueprint");
    ["cdCopy", "cdSave", "cdClear"].forEach((id) => show(id, !!a));
    show("cdToSketch", !!(a && sketchFiles(a.files).length));   // 3.483.0
    const v = $("cdView");
    if (!a || !f) { v.innerHTML = `<div class="cdempty">Code the chat writes shows here - each fenced block is a file. Turn on 💻 in the Prompt docker so the LLM writes apps as files (they run here with ▶ Preview); 🎮 lets it work in Unreal Engine 5.8 and draw Blueprint graphs.</div>`; return; }
    if (mode === "preview" && hasApp) {
      v.innerHTML = ""; const fr = doc.createElement("iframe"); fr.className = "cdframe"; fr.id = "cdFrame"; fr.setAttribute("sandbox", "allow-scripts allow-forms allow-modals");
      fr.setAttribute("title", "The app, running"); v.appendChild(fr); root.H3Preview.show(fr, previewDoc(a.files)); return;
    }
    if (mode === "graph" && f.kind === "blueprint" && root.H3Blueprint) {
      const r = root.H3Blueprint.parse(f.text);
      if (r.graph) { v.innerHTML = `<div id="cdGraph" style="padding:6px;min-width:max-content">${root.H3Blueprint.svg(r.graph)}</div>`; if (r.errors.length) say("⚠ " + r.errors.join("; "), true); return; }
      say("🧩 the graph could not be read: " + r.errors.join("; "), true);
    }
    if (mode === "wiring" && f.kind === "wiring" && root.H3Wiring) {   // 3.483.0
      const W = root.H3Wiring, r = W.parse(f.text), P = boardP();
      if (r.w) {
        const checks = W.check(r.w, P, sketchFiles(a.files));
        v.innerHTML = `<div class="cdawire" style="display:flex;max-height:none"><div class="cdwbar"><button type="button" class="ghost${wmode === "board" ? " on" : ""}" data-wm="board">🔌 Board</button><button type="button" class="ghost${wmode === "block" ? " on" : ""}" data-wm="block">▦ Diagram</button></div><div class="cdwsvg">${W.svg(r.w, P, { mode: wmode })}</div>${W.checksHtml(checks)}<div class="cdiwcols"><div><b>Parts</b>${W.bomHtml(r.w)}</div><div><b>Connections</b>${W.tableHtml(r.w)}</div></div>${r.w.notes.length ? `<ul class="wnotes">${r.w.notes.map((n) => `<li>📝 ${esc(n)}</li>`).join("")}</ul>` : ""}</div>`;
        return;
      }
      say("⚡ the wiring could not be read: " + r.errors.join("; "), true);
    }
    const lines = f.text.replace(/\n$/, "").split("\n");
    v.innerHTML = `<pre class="cdcode" id="cdCode">${lines.map((l, i) => `<span class="ln">${i + 1}</span>${esc(l)}`).join("\n")}</pre>`;
  }
  async function copy(t, what) { try { await root.navigator.clipboard.writeText(t); say("📋 " + what + " copied"); } catch (e) { const ta = doc.createElement("textarea"); ta.value = t; doc.body.appendChild(ta); ta.select(); try { doc.execCommand("copy"); say("📋 " + what + " copied"); } catch (e2) { say("could not copy - select the text and press Ctrl+C", true); } ta.remove(); } }
  /* 3.483.0: an answer's sketch files (.ino / .h / .cpp, or a C++ block with setup / loop) + the board picked in 📝 */
  let wmode = "board";
  const boardP = () => { try { return (root.H3Arduino && root.H3Arduino.target && root.H3Arduino.target().P) || null; } catch (e) { return null; } };
  function sketchFiles(files) {
    const out = (files || []).filter((f) => /\.(ino|h|hpp|cpp|c)$/i.test(f.name));
    if (!out.some((f) => /\.ino$/i.test(f.name))) { const m = out.find((f) => /\b(setup|loop)\s*\(/.test(f.text)) || (files || []).find((f) => /^(cpp|c\+\+|arduino|ino|c)$/.test(f.lang) && /\b(setup|loop)\s*\(/.test(f.text)); if (m) { const i = out.indexOf(m); const ino = Object.assign({}, m, { name: "sketch.ino" }); if (i >= 0) out[i] = ino; else out.unshift(ino); } }
    return out.some((f) => /\.ino$/i.test(f.name)) ? out : [];
  }
  /** 📝 Open as a sketch: the answer's sketch files + its wiring -> a new sketch, opened in the 📝 panel with ⚡ Wiring */
  async function toSketch() {
    const a = A(); if (!a) return null;
    const files = sketchFiles(a.files); if (!files.length) return say("📝 no Arduino sketch (.ino) in this answer", true);
    const ino = files.find((f) => /\.ino$/i.test(f.name)), def = ino.name === "sketch.ino" ? "Project" + new Date().toISOString().slice(5, 10).replace("-", "") : ino.name.replace(/\.ino$/i, "");
    const typed = await root.H3Ask.text("📝 Open as a sketch", "The sketch's name - letters, digits, _ and - :", def.replace(/[^A-Za-z0-9_-]/g, "_"));
    if (!typed) return null;
    const name = String(typed).trim().replace(/[^A-Za-z0-9_-]/g, "_");
    const put = files.map((f) => ({ name: /\.ino$/i.test(f.name) ? name + ".ino" : f.name, text: f.text })), wf = a.files.find((f) => f.kind === "wiring");
    try {
      await post("/api/arduino/sketches", { name, template: "blank" });
      await post("/api/arduino/sketch", { name, files: put });
      if (wf) await post("/api/arduino/wiring", { name, wiring: wf.text });
      const AR = root.H3Arduino;
      if (AR) { AR.show(true); await AR.refreshSketches(); await AR.openSketch(name, { reload: true, askFirst: true, quiet: true }); if (root.H3WiringUi) { root.H3WiringUi.reload(name); root.H3WiringUi.show(true); } }
      say(`📝 ${name}: ${put.map((f) => f.name).join(", ")}${wf ? " + its wiring (⚡)" : ""} - ✓ Verify in the 📝 panel`);
      return name;
    } catch (e) { say("📝 " + e.message, true); return null; }
  }
  function wire() {
    const sel = $("cdAnswers"); if (!sel || sel.dataset.wired) return; sel.dataset.wired = "1";
    sel.addEventListener("change", () => { cur = +sel.value || 0; file = 0; mode = "code"; say(""); render(); });
    $("cdTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (!b) return; file = +b.dataset.i; const f = F(); mode = f && f.kind === "blueprint" ? "graph" : f && f.kind === "wiring" ? "wiring" : "code"; say(""); render(); });
    $("cdView").addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-wm]"); if (b) { wmode = b.dataset.wm; render(); } });   // 3.483.0
    if ($("cdToSketch")) $("cdToSketch").addEventListener("click", () => toSketch());
    $("cdPreview").addEventListener("click", () => { mode = "preview"; say(""); render(); });
    $("cdShowCode").addEventListener("click", () => { mode = "code"; say(""); render(); });
    $("cdCopy").addEventListener("click", () => { const f = F(); if (f) copy(f.text, f.name); });
    $("cdCopyT3d").addEventListener("click", () => { const f = F(); if (!f || !root.H3Blueprint) return; const r = root.H3Blueprint.parse(f.text); if (!r.graph) return say("🧩 the graph could not be read: " + r.errors.join("; "), true); root.__cdT3d = root.H3Blueprint.t3d(r.graph); copy(root.__cdT3d, "🧩 Unreal's node text (open the Blueprint's graph in Unreal, click in it, Ctrl+V)"); });
    $("cdRunUe").addEventListener("click", async () => {
      const f = F(); if (!f) return; const b = $("cdRunUe"); b.disabled = true; say("🎮 running in Unreal …");
      try { const j = await post("/api/codedock/ue-python", { code: f.text }); say("🎮 done in Unreal" + (j.result != null && j.result !== "None" ? " - result = " + j.result : "") + (j.output ? "\n" + j.output : "")); }
      catch (e) { say("🎮 " + e.message, true); } finally { b.disabled = false; }
    });
    $("cdSave").addEventListener("click", async () => {
      const a = A(); if (!a) return;
      const def = (a.files.some((f) => f.name === "index.html") ? "app-" : "code-") + new Date().toISOString().slice(0, 16).replace(/[-T:]/g, "");
      const typed = await root.H3Ask.text("💾 Save the files", "Save " + a.files.length + " file(s) into this folder inside your 🧰 folder (/ = straight in it):", def);   // 3.410.0: the app's own dialog
      if (typed === null) return;
      const sub = typed === "/" ? "" : typed;
      try { const j = await post("/api/codedock/save", { files: a.files.map((f) => ({ name: f.name, text: f.text })), sub }); say("💾 saved in " + j.folder + (sub ? "/" + sub : "") + ": " + j.saved.map((s) => s.path + (s.backup ? " (the old one backed up)" : "")).join(", ")); }
      catch (e) { say("💾 " + e.message, true); }
    });
    $("cdClear").addEventListener("click", () => {   // 3.499.0: this answer out (its .bgc too) - the chat keeps it
      const a = A(); if (!a) return;
      if (a.name) root.fetch("/api/codedock/answers/" + encodeURIComponent(a.name), { method: "DELETE" }).catch(() => null);
      answers.splice(cur, 1); cur = Math.min(cur, Math.max(0, answers.length - 1)); file = 0; mode = "code"; say(""); render();
    });
    render(); loadKept();   // 3.499.0: this project's .bgc answers
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  setTimeout(wire, 1500);
  root.H3CodeDock = Object.assign(api, { take, render, open, toSketch, sketchFiles, state: () => ({ answers: answers.length, cur, file, mode, files: (A() || { files: [] }).files.map((f) => f.name) }) });
})(typeof window !== "undefined" ? window : globalThis);
