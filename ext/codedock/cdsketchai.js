/* ext/codedock/cdsketchai.js — 3.264.0: ✨ THE AI WRITES AND FIXES THE SKETCH in the 📝 sketch panel (window.H3SketchAi) - step 4 of the
 * ESP32 / Arduino IDE (claude/PROPOSAL-ESP32-IDE.md B4). bitGen's own LLM (whatever the prompt docker has loaded) through
 * POST /api/arduino/ai (lib/arduinoAi.js) - it is told the board's facts (the Freenove S3 Lite's pins / LEDs / BOOT, the pins that are not
 * free), the installed libraries and the sketch's files:
 *   ✨ Write   "what should it do?" -> the sketch written / changed to do it
 *   ✨ Fix     after a ✓ Verify / ⬆ Upload that failed (or warned): the errors go with it (cdarduino.js hands them over - lastBuild)
 * The answer is a PREVIEW - why, the libraries it needs (⬇ each), each changed file as a diff - then ✓ Apply & Verify / ✓ Apply / ✗.
 * Nothing changes until Apply. lineDiff / diffHtml are pure.
 * 3.483.0: ✨ Write also brings the WIRING (a ```wiring block - drawn here under the diff, saved with ✓ Apply as the sketch's wiring.json -
 * ext/codedock/cdwiring.js / cdwiringui.js); ✨ New project = a whole new sketch from a description (POST /api/arduino/ai/new - the LLM
 * names it, writes its files and wiring) - ✓ Create makes it and opens it with ⚡ Wiring showing. */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** a line diff (pure): [{t: " " | "-" | "+", s}] - LCS; very long files = all out, all in */
  function lineDiff(a, b) {
    const A = String(a == null ? "" : a).replace(/\n$/, "").split("\n"), B = String(b == null ? "" : b).replace(/\n$/, "").split("\n");
    if (a == null || a === "") return B.map((s) => ({ t: "+", s }));
    if (A.length * B.length > 1500000) return A.map((s) => ({ t: "-", s })).concat(B.map((s) => ({ t: "+", s })));
    const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (A[i] === B[j]) { out.push({ t: " ", s: A[i] }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: "-", s: A[i++] }); else out.push({ t: "+", s: B[j++] }); }
    while (i < n) out.push({ t: "-", s: A[i++] }); while (j < m) out.push({ t: "+", s: B[j++] });
    return out;
  }
  /** the diff as HTML (pure) - unchanged runs folded to 2 lines of context; -> {html, add, del} */
  function diffHtml(ops) {
    let add = 0, del = 0; const keep = new Array(ops.length).fill(false);
    ops.forEach((o, k) => { if (o.t !== " ") { if (o.t === "+") add++; else del++; for (let d = -2; d <= 2; d++) if (ops[k + d]) keep[k + d] = true; } });
    let h = "", skipped = 0;
    ops.forEach((o, k) => {
      if (!keep[k]) { skipped++; return; }
      if (skipped) { h += `<div class="cdiskip">⋯ ${skipped} line${skipped === 1 ? "" : "s"} the same</div>`; skipped = 0; }
      h += `<div class="cdil ${o.t === "+" ? "add" : o.t === "-" ? "del" : ""}">${o.t === " " ? "&nbsp;" : o.t} ${esc(o.s) || "&nbsp;"}</div>`;
    });
    if (skipped) h += `<div class="cdiskip">⋯ ${skipped} line${skipped === 1 ? "" : "s"} the same</div>`;
    return { html: h, add, del };
  }
  const api = { lineDiff, diffHtml };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  let box = null, last = null, answer = null, wmode = "board";
  const q = (id) => box && box.querySelector("#" + id);
  const A = () => root.H3Arduino;
  const getJ = async (u) => { const r = await root.fetch(u); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j; };
  function note(t, bad) { const n = q("cdiNote"); if (n) { n.textContent = t || ""; n.style.color = bad ? "#ff8a80" : ""; } }
  function fixable() { return !!(last && last.problems && last.problems.length) || !!(last && last.ok === false); }
  function paintFix() {
    const b = q("cdiFix"); if (b) { b.disabled = !fixable(); b.title = fixable() ? `Fix it - the ${last.problems.length} problem(s) of the last ✓ Verify / ⬆ Upload go to the AI` : "✓ Verify first - ✨ Fix works from its errors"; }
    const bb = doc.getElementById("cdaAiBtn"); if (bb) bb.classList.toggle("cdhint", fixable() && (!box || box.style.display === "none"));
  }
  function mount(el) {
    if (!el) return;
    if (!el.dataset.built) {
      box = el; el.dataset.built = "1";
      el.innerHTML = `<div class="cdaibar"><b>✨</b><textarea id="cdiAsk" rows="2" spellcheck="true" placeholder="What should the sketch do? e.g. &quot;turn the RGB LED red while BOOT is held, print the button state&quot;"></textarea>
        <div class="cdaibtns"><button type="button" id="cdiWrite" title="The AI writes / changes the sketch to do this (it knows the board's pins) - and its wiring">✨ Write</button><button type="button" id="cdiFix" title="✓ Verify first">✨ Fix</button><button type="button" class="ghost" id="cdiNew" title="✨ A NEW project from what you describe - the AI names it, writes its sketch, the wiring and the parts list (e.g. &quot;a Wi-Fi MIDI controller for my Akai Synthstation 49&quot;)">＋ New project</button></div></div>
        <div class="cdbdim" id="cdiNote"></div><div id="cdiOut"></div>`;
      q("cdiWrite").onclick = () => ask("write");
      q("cdiFix").onclick = () => ask("fix");
      q("cdiNew").onclick = () => ask("new");
      q("cdiAsk").onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ask("write"); } };
      q("cdiOut").onclick = (e) => {
        const b = e.target.closest && e.target.closest("[data-act]"); if (!b) return;
        if (b.dataset.act === "apply") apply(false); else if (b.dataset.act === "applyv") apply(true); else if (b.dataset.act === "drop") drop(); else if (b.dataset.act === "create") create();
        else if (b.dataset.act === "wmode") { wmode = b.dataset.m; paint(); }
        else if (b.dataset.act === "lib" && root.H3ArduinoLibs) root.H3ArduinoLibs.install(b.dataset.name).then(() => paint());
      };
    }
    paintFix();
  }
  /** cdarduino.js hands over each ✓ Verify / ⬆ Upload result */
  function lastBuild(r, j) {
    last = r ? { ok: r.ok, problems: (r.problems || []).filter((p) => p.kind === "error" || p.kind === "warning"), log: ((j && j.lines) || []).slice(-40).join("\n") } : null;
    paintFix();
  }
  async function ask(mode) {
    const text = (q("cdiAsk") || {}).value || "";
    if (mode === "new") {   // 3.483.0: a whole new project - no open sketch needed
      if (!text.trim()) { note("describe the project - what it does, what is wired to it", true); q("cdiAsk").focus(); return null; }
      const T = A().target(), body = { ask: text, fqbn: T.fqbn }; if (T.profile) body.profile = T.profile;
      answer = null; paint(); note("✨ the AI is writing a new project - the sketch, the wiring, the parts…");
      const j = await A().runJob("/api/arduino/ai/new", body);
      if (!j) { note("", false); return null; }
      if (j.state !== "done") { note("✗ " + (j.error || "the AI did not answer"), true); return null; }
      answer = j.result; note(""); await paint(); return answer;
    }
    const sk = A() && A().sketch(); if (!sk) { note("open or make a sketch first (＋ New) - or ＋ New project", true); return null; }
    if (mode === "write" && !text.trim()) { note("say what the sketch should do", true); q("cdiAsk").focus(); return null; }
    if (mode === "fix" && !fixable()) { note("✓ Verify first - ✨ Fix works from its errors", true); return null; }
    if (A().state().dirty) await A().save();
    const T = A().target(), body = { mode, name: sk.name, fqbn: T.fqbn };
    if (T.profile) body.profile = T.profile;
    if (mode === "fix") { body.problems = last.problems; body.log = last.log; } else body.ask = text;
    answer = null; paint(); note(mode === "fix" ? "✨ the AI is fixing it…" : "✨ the AI is writing it…");
    const j = await A().runJob("/api/arduino/ai", body);
    if (!j) { note("", false); return null; }
    if (j.state !== "done") { note("✗ " + (j.error || "the AI did not answer"), true); return null; }
    answer = j.result; note(answer.files.length ? "" : "the AI changed nothing - its answer is below"); await paint(); return answer;
  }
  async function paint() {
    const o = q("cdiOut"); if (!o) return;
    if (box) box.classList.toggle("cdhas", !!answer);   // more room while a preview is up
    if (!answer) { o.innerHTML = ""; return; }
    const sk = A().sketch() || { files: [] };
    let have = {}; try { have = Object.fromEntries(((await getJ("/api/arduino/libs")).libraries || []).map((l) => [l.name.toLowerCase(), l.version])); } catch (e) { have = {}; }
    const need = answer.libraries.filter((n) => !have[n.toLowerCase()]);
    let h = `<div class="cdiwhy">${answer.why ? "💬 " + esc(answer.why) : ""}</div>`;
    if (answer.libraries.length) h += `<div class="cdilibs">📚 it uses: ${answer.libraries.map((n) => have[n.toLowerCase()] ? `<span class="cdbok">✓ ${esc(n)}</span>` : `<button type="button" class="ghost" data-act="lib" data-name="${esc(n)}" title="Install it from the Library Manager">⬇ ${esc(n)}</button>`).join(" ")}</div>`;
    const isNew = answer.mode === "new";
    if (isNew) h = `<div class="cdiwhy">＋ <b>${esc(answer.name)}</b> - a new sketch${answer.why ? " · " + esc(answer.why) : ""}</div>` + h.replace(/^<div class="cdiwhy">[\s\S]*?<\/div>/, "");
    for (const f of answer.files) {
      const old = isNew ? null : (sk.files.find((x) => x.name === f.name) || {}).text, d = diffHtml(lineDiff(old, f.text));
      h += `<details class="cdifile" open><summary><b>${esc(f.name)}</b> ${old == null ? "(new file)" : ""} <span class="cdiadd">+${d.add}</span> <span class="cdidel">-${d.del}</span></summary><div class="cdidiff">${d.html}</div></details>`;
    }
    h += wiringHtml(isNew ? answer.files : mergeFiles(sk.files, answer.files));
    if (isNew) h += `<div class="cdiacts"><button type="button" data-act="create" title="Make the sketch ${esc(answer.name)} with these files and this wiring, and open it">✓ Create ${esc(answer.name)}</button><button type="button" class="ghost" data-act="drop">✗ Discard</button>${need.length ? `<span class="cdbdim"> - it needs ${need.map(esc).join(", ")} (⬇ above)</span>` : ""}</div>`;
    else if (answer.files.length || answer.wiring) h += `<div class="cdiacts"><button type="button" data-act="applyv" title="Put the changes in the sketch, save, then ✓ Verify">✓ Apply &amp; Verify</button><button type="button" class="ghost" data-act="apply">✓ Apply</button><button type="button" class="ghost" data-act="drop">✗ Discard</button>${need.length ? `<span class="cdbdim"> - install ${need.map(esc).join(", ")} first</span>` : ""}</div>`;
    else if (answer.raw) h += `<pre class="cdiraw">${esc(answer.raw)}</pre>`;
    o.innerHTML = h;
  }
  /** 3.483.0: the answer's wiring drawn under its files (the board ⇄ the diagram), with its checks against the new code */
  const mergeFiles = (have, changed) => have.map((f) => changed.find((x) => x.name === f.name) || f).concat(changed.filter((x) => !have.some((f) => f.name === x.name)));
  function wiringHtml(files) {
    const W = root.H3Wiring; if (!answer || !answer.wiring || !W) return "";
    const r = W.parse(answer.wiring); if (!r.w) return `<div class="cdbdim">⚡ the wiring could not be read: ${esc(r.errors[0] || "")}</div>`;
    const P = (A().target() || {}).P, checks = W.check(r.w, P, files);
    return `<details class="cdifile cdiwire" open><summary><b>⚡ Wiring</b> - ${r.w.parts.length} part(s), ${r.w.wires.length} wire(s)${checks.filter((c) => c.level !== "note").length ? ` <span class="cdidel">⚠ ${checks.filter((c) => c.level !== "note").length}</span>` : ""}
      <span class="cdiwm"><button type="button" class="ghost${wmode === "board" ? " on" : ""}" data-act="wmode" data-m="board">🔌 Board</button><button type="button" class="ghost${wmode === "block" ? " on" : ""}" data-act="wmode" data-m="block">▦ Diagram</button></span></summary>
      <div class="cdiwsvg">${W.svg(r.w, P, { mode: wmode })}</div>${W.checksHtml(checks)}<div class="cdiwcols"><div><b>Parts</b>${W.bomHtml(r.w)}</div><div><b>Connections</b>${W.tableHtml(r.w)}</div></div>${r.w.notes.length ? `<ul class="wnotes">${r.w.notes.map((n) => `<li>📝 ${esc(n)}</li>`).join("")}</ul>` : ""}</details>`;
  }
  async function saveWiring(name) {
    if (!answer || !answer.wiring) return false;
    const r = await root.fetch("/api/arduino/wiring", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, wiring: answer.wiring }) });
    if (root.H3WiringUi) root.H3WiringUi.reload(name);
    return r.ok;
  }
  /** ✓ Create: the new project's sketch, its files, its wiring - then open it with ⚡ Wiring showing */
  async function create() {
    if (!answer || answer.mode !== "new") return null;
    const a = answer, post = async (u, b) => { const r = await root.fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j; };
    try {
      await post("/api/arduino/sketches", { name: a.name, template: "blank" });
      await post("/api/arduino/sketch", { name: a.name, files: a.files });
      await saveWiring(a.name);
      await A().refreshSketches(); await A().openSketch(a.name, { reload: true, askFirst: true, quiet: true });
      if (root.H3WiringUi) root.H3WiringUi.show(true);
      A().say(`＋ ${a.name}: ${a.files.map((f) => f.name).join(", ")}${a.wiring ? " + its wiring (⚡)" : ""}${a.libraries.length ? " · it needs " + a.libraries.join(" + ") + " (📚)" : ""}`);
      answer = null; paint(); return a.name;
    } catch (e) { note("✗ " + e.message, true); return null; }
  }
  async function apply(thenVerify) {
    if (!answer || (!answer.files.length && !answer.wiring)) return null;
    const files = answer.files, sk = A().sketch();
    if (files.length) await A().apply(files);
    if (answer.wiring && sk) await saveWiring(sk.name);
    A().say(`✨ applied: ${files.map((f) => f.name).concat(answer.wiring ? ["the wiring"] : []).join(", ")}`); answer = null; paint();
    if (thenVerify) return A().verify();
    return true;
  }
  function drop() { answer = null; paint(); note("✗ discarded"); }
  root.H3SketchAi = Object.assign({ mount, lastBuild, ask, apply, drop, create, state: () => ({ last, answer, wmode }) }, api);
})(typeof window !== "undefined" ? window : globalThis);
