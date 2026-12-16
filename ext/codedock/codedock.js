/* ext/codedock/codedock.js — 3.154.0: THE 💻 CODE DOCKER (window.H3CodeDock). Tim: "add a collapsible docker to prompt chat for
 * code. i would like the llm to be able to write apps, and show blueprints for unreal engine" (picked: live preview + save; graphs
 * drawn + copy-paste text). static/index.html chatApplyReply hands every reply to take(): each fenced block is a file -
 *   ```lang name      a file (no name: index.html / style.css / app.js / script.py … by the language)
 *   ```python unreal  Unreal Python - ▶ Run in Unreal (POST /api/codedock/ue-python - the bitGen Bridge's exec_python)
 *   ```blueprint      a graph (cdblueprint.js) - drawn, 🧩 Copy for Unreal = its paste text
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
  /** the files in a reply's text: [{name, lang, kind: file | unreal | blueprint, text}] */
  function filesOf(text) {
    const out = [], used = new Set(), re = /```([^\n`]*)\n([\s\S]*?)```/g; let m;
    while ((m = re.exec(String(text || "")))) {
      const info = m[1].trim().split(/\s+/).filter(Boolean), lang = String(info[0] || "").toLowerCase(); if (SKIP.includes(lang)) continue;
      const body = m[2].replace(/\s+$/, "") + "\n"; if (!body.trim()) continue;
      let kind = "file", name = info.slice(1).find((w) => /[./]/.test(w) && !/^unreal$/i.test(w)) || "";
      if (lang === "blueprint" || lang === "bp" || lang === "t3d-json") kind = "blueprint";
      else if (/^(python|py)$/.test(lang) && (info.some((w) => /^(unreal|ue|ue5|editor)$/i.test(w)) || /^\s*import unreal\b/m.test(body))) kind = "unreal";
      if (!name) {
        if (kind === "blueprint") { let g = ""; try { g = JSON.parse(body).name || ""; } catch (e) { g = ""; } name = (String(g).replace(/[^A-Za-z0-9_-]/g, "") || "graph") + ".blueprint.json"; }
        else if (kind === "unreal") name = "unreal_script.py";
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
  const api = { filesOf, previewDoc };
  if (!doc) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  const KEY = "h3.codedock", esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let answers = [], cur = 0, file = 0, mode = "code";
  try { answers = JSON.parse(root.localStorage.getItem(KEY) || "[]") || []; } catch (e) { answers = []; }
  const keep = () => { try { let a = answers.slice(0, 12); while (a.length > 1 && JSON.stringify(a).length > 400000) a = a.slice(0, -1); root.localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* a full store - the docker still works */ } };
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
    answers.unshift({ at: Date.now(), title, files }); answers = answers.slice(0, 12); keep();
    cur = 0; file = 0; const f0 = files[0];
    mode = f0.kind === "blueprint" ? "graph" : previewDoc(files) && files.some((f) => /\.html?$/.test(f.name)) ? "preview" : "code";
    file = mode === "preview" ? Math.max(0, files.findIndex((f) => f.name === "index.html")) : 0;
    render(); open(); return files.length;
  }
  function render() {
    const sel = $("cdAnswers"); if (!sel) return;
    sel.innerHTML = answers.length ? answers.map((a, i) => `<option value="${i}">${esc(new Date(a.at).toLocaleTimeString().slice(0, 5) + " · " + a.title)}</option>`).join("") : "<option>(no code yet)</option>";
    sel.value = String(cur);
    const a = A(), f = F();
    $("cdTabs").innerHTML = a ? a.files.map((x, i) => `<button type="button" class="ghost cdtab${i === file ? " on" : ""}" data-i="${i}" title="${esc(x.name)} (${esc(x.lang)})">${x.kind === "blueprint" ? "🧩 " : x.kind === "unreal" ? "🎮 " : ""}${esc(x.name)}</button>`).join("") : "";
    const hasApp = !!(a && previewDoc(a.files));
    const show = (id, v) => { const b = $(id); if (b) b.style.display = v ? "" : "none"; };
    show("cdPreview", hasApp && mode !== "preview"); show("cdShowCode", !!f && mode !== "code"); show("cdRunUe", !!f && f.kind === "unreal"); show("cdCopyT3d", !!f && f.kind === "blueprint");
    ["cdCopy", "cdSave", "cdClear"].forEach((id) => show(id, !!a));
    const v = $("cdView");
    if (!a || !f) { v.innerHTML = `<div class="cdempty">Code the chat writes shows here - each fenced block is a file. Turn on 💻 in the Prompt docker so the LLM writes apps as files (they run here with ▶ Preview); 🎮 lets it work in Unreal Engine 5.8 and draw Blueprint graphs.</div>`; return; }
    if (mode === "preview" && hasApp) {
      v.innerHTML = ""; const fr = doc.createElement("iframe"); fr.className = "cdframe"; fr.id = "cdFrame"; fr.setAttribute("sandbox", "allow-scripts allow-forms allow-modals");
      fr.setAttribute("title", "The app, running"); fr.srcdoc = previewDoc(a.files); v.appendChild(fr); return;
    }
    if (mode === "graph" && f.kind === "blueprint" && root.H3Blueprint) {
      const r = root.H3Blueprint.parse(f.text);
      if (r.graph) { v.innerHTML = `<div id="cdGraph" style="padding:6px;min-width:max-content">${root.H3Blueprint.svg(r.graph)}</div>`; if (r.errors.length) say("⚠ " + r.errors.join("; "), true); return; }
      say("🧩 the graph could not be read: " + r.errors.join("; "), true);
    }
    const lines = f.text.replace(/\n$/, "").split("\n");
    v.innerHTML = `<pre class="cdcode" id="cdCode">${lines.map((l, i) => `<span class="ln">${i + 1}</span>${esc(l)}`).join("\n")}</pre>`;
  }
  async function copy(t, what) { try { await root.navigator.clipboard.writeText(t); say("📋 " + what + " copied"); } catch (e) { const ta = doc.createElement("textarea"); ta.value = t; doc.body.appendChild(ta); ta.select(); try { doc.execCommand("copy"); say("📋 " + what + " copied"); } catch (e2) { say("could not copy - select the text and press Ctrl+C", true); } ta.remove(); } }
  function wire() {
    const sel = $("cdAnswers"); if (!sel || sel.dataset.wired) return; sel.dataset.wired = "1";
    sel.addEventListener("change", () => { cur = +sel.value || 0; file = 0; mode = "code"; say(""); render(); });
    $("cdTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (!b) return; file = +b.dataset.i; const f = F(); mode = f && f.kind === "blueprint" ? "graph" : "code"; say(""); render(); });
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
    $("cdClear").addEventListener("click", () => { answers = []; cur = 0; file = 0; keep(); say(""); render(); });
    render();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  setTimeout(wire, 1500);
  root.H3CodeDock = Object.assign(api, { take, render, open, state: () => ({ answers: answers.length, cur, file, mode, files: (A() || { files: [] }).files.map((f) => f.name) }) });
})(typeof window !== "undefined" ? window : globalThis);
