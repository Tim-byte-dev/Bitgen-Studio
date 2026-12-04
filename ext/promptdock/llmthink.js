/* bitGen Studio — ext/promptdock/llmthink.js (3.182.0): 💭 HOW HARD THE LLM THINKS (window.H3LlmThink).
 * Tim (verbatim): "add a small icon only button that drops down a list of Highest, High,Medium, Low for the llm (next to llm
 * button) for mode".
 *   💭 (#llmThinkBtn) sits right after 🧠 Start LLM in the prompt docker's row. A click drops a list - Highest / High / Medium /
 *   Low (✓ on the one in use); a pick is saved (config llm.think, lib/llmThink.js) and every next reply uses it. Low = thinking
 *   off (as before - the fastest); Medium / High / Highest let a reasoning model think first (Qwen4: low / high / xhigh effort)
 *   - better answers, slower. The button's tooltip says the level; it is dimmed at Low. Esc or a click elsewhere closes the list.
 * Pure (Node: scripts/test-llmthink3182.js): LEVELS, levelOf, tipOf.
 */
(function (root) {
  "use strict";
  const LEVELS = [["highest", "Highest", "thinks longest - the best answers, the slowest (Qwen4: xhigh)"], ["high", "High", "thinks first (Qwen4: high)"],
    ["medium", "Medium", "a short think (Qwen4: low)"], ["low", "Low", "no thinking - the fastest (as before)"]];
  const levelOf = (v) => (LEVELS.some((l) => l[0] === v) ? v : "low");
  const tipOf = (v) => { const l = LEVELS.find((x) => x[0] === levelOf(v)); return "LLM thinking: " + l[1] + " - " + l[2] + " · click to change"; };
  const pure = { LEVELS, levelOf, tipOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const doc = root.document, $ = (id) => doc.getElementById(id);
  let cur = "low", menu = null;
  function css() {
    if ($("llmThinkCss")) return;
    const s = doc.createElement("style"); s.id = "llmThinkCss";
    s.textContent = "#llmThinkBtn.low{opacity:.55}#llmThinkMenu{position:fixed;z-index:9999;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:3px;box-shadow:0 6px 18px #0008;min-width:120px}"
      + "#llmThinkMenu button{display:flex;gap:6px;width:100%;text-align:left;background:none;border:0;color:inherit;padding:4px 8px;border-radius:4px;cursor:pointer;font:inherit}"
      + "#llmThinkMenu button:hover,#llmThinkMenu button:focus{background:var(--hover,#ffffff14);outline:none}#llmThinkMenu button .ck{width:1em;color:var(--tiger,#f59e2c)}";
    doc.head.appendChild(s);
  }
  function paint() { const b = $("llmThinkBtn"); if (!b) return; b.title = tipOf(cur); b.setAttribute("aria-label", tipOf(cur)); b.classList.toggle("low", cur === "low"); b.dataset.level = cur; }
  function close() { if (menu) { menu.remove(); menu = null; doc.removeEventListener("mousedown", away, true); doc.removeEventListener("keydown", esc, true); } }
  function away(e) { if (menu && !menu.contains(e.target) && e.target !== $("llmThinkBtn")) close(); }
  function esc(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); const b = $("llmThinkBtn"); if (b) b.focus(); } }
  function pick(v) {
    cur = levelOf(v); paint(); close();
    fetch("/api/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ llm: { think: cur } }) }).catch(() => { /* kept next time it loads */ });
  }
  function open() {
    if (menu) { close(); return; }
    css(); const b = $("llmThinkBtn"), r = b.getBoundingClientRect();
    menu = doc.createElement("div"); menu.id = "llmThinkMenu"; menu.setAttribute("role", "menu"); menu.setAttribute("aria-label", "LLM thinking");
    LEVELS.forEach(([v, label, what]) => {
      const it = doc.createElement("button"); it.type = "button"; it.setAttribute("role", "menuitemradio"); it.setAttribute("aria-checked", v === cur ? "true" : "false"); it.dataset.level = v; it.title = what;
      const ck = doc.createElement("span"); ck.className = "ck"; ck.textContent = v === cur ? "✓" : ""; it.appendChild(ck); it.appendChild(doc.createTextNode(label));
      it.onclick = () => pick(v); menu.appendChild(it);
    });
    doc.body.appendChild(menu);
    const h = menu.offsetHeight, w = menu.offsetWidth, below = r.bottom + 4 + h <= root.innerHeight;
    menu.style.top = Math.round(below ? r.bottom + 4 : Math.max(4, r.top - 4 - h)) + "px"; menu.style.left = Math.round(Math.max(4, Math.min(root.innerWidth - w - 4, r.left))) + "px";
    const on = menu.querySelector('[aria-checked="true"]'); if (on) on.focus();
    doc.addEventListener("mousedown", away, true); doc.addEventListener("keydown", esc, true);
  }
  function mount() {
    const st = $("goLlmStart"); if (!st || $("llmThinkBtn")) return !!$("llmThinkBtn");
    css();
    const b = doc.createElement("button"); b.type = "button"; b.className = "ghost ibtn"; b.id = "llmThinkBtn"; b.textContent = "💭"; b.setAttribute("aria-haspopup", "menu");
    b.onclick = open; st.insertAdjacentElement("afterend", b); paint();
    fetch("/api/config").then((r) => r.json()).then((c) => { cur = levelOf(((c && c.llm) || {}).think); paint(); }).catch(() => { /* Low */ });
    return true;
  }
  root.H3LlmThink = Object.assign({ mount, pick, open, close, level: () => cur }, pure);
  // the docker's row is there at load - mounted again if it arrives later
  if (!mount()) { const iv = setInterval(() => { if (mount()) clearInterval(iv); }, 700); setTimeout(() => clearInterval(iv), 60000); }
})(typeof window !== "undefined" ? window : globalThis);
