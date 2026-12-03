/* bitGen Studio — ext/promptdock/ptdocs.js (3.162.0): FILES FOR THE CHAT'S LLM TO ANALYSE, window.H3ChatDocs.
 * Tim: "allow me to add an excel, csv, or document file to the prompt for the llm to analyze".
 *   ＋ / drop a .xlsx / .xlsm / .csv / .tsv / .docx / .pdf / .txt / .md / .json / .html on the Prompt docker -> it is sent to
 *   POST /api/chat/docs (lib/chatDocs.js reads it once: a table's facts + rows, a document's text) and kept with the chat; the
 *   📎 strip over the prompt (#pdDocs) shows what is attached - ✕ takes one off, "✕ all" every one. Every chat turn after that
 *   carries them to the LLM (routes/index.js) until ✕, 🧹 Clear or New chat. A PDF's text is read here with pdf.js
 *   (static/vendor) and sent as "<name>.pdf.txt". A workbook still opens in the ▦ spreadsheet too (promptdock.js pdAdd).
 *   Pure (Node: scripts/test-docs316200.js): isDoc(name), label(doc).
 */
(function (root) {
  "use strict";
  const DOC_RE = /\.(xlsx|xlsm|xls|csv|tsv|docx|pdf|txt|md|markdown|json|html?)$/i;
  const isDoc = (name) => DOC_RE.test(String(name || ""));
  const label = (d) => `📎 ${d.name}${d.about ? " · " + d.about : ""}`;
  const pure = { isDoc, label };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const doc = root.document, $ = (id) => doc.getElementById(id);
  let docs = [];
  const say = (t) => { if (typeof root.chatAdd === "function") root.chatAdd("assistant", t); };
  function paint() {
    const box = $("pdDocs"); if (!box) return;
    box.innerHTML = ""; box.classList.toggle("hidden", !docs.length);
    for (const d of docs) {
      const chip = doc.createElement("span"); chip.className = "pddoc"; chip.title = d.name + " - the chat's LLM reads it with every message until you take it off";
      chip.textContent = label(d);
      const x = doc.createElement("button"); x.type = "button"; x.className = "pddocx"; x.textContent = "✕"; x.title = "Take " + d.name + " off (the LLM stops seeing it)";
      x.onclick = () => remove(d.id); chip.appendChild(x); box.appendChild(chip);
    }
    if (docs.length > 1) { const all = doc.createElement("button"); all.type = "button"; all.className = "ghost pddocall"; all.textContent = "✕ all"; all.title = "Take every attached file off"; all.onclick = () => remove(""); box.appendChild(all); }
  }
  async function refresh() { try { const j = await (await root.fetch("/api/chat/docs")).json(); docs = j.docs || []; } catch (e) { /* the strip stays */ } paint(); return docs; }
  async function remove(id) { try { const j = await (await root.fetch("/api/chat/docs" + (id ? "/" + encodeURIComponent(id) : ""), { method: "DELETE" })).json(); docs = j.docs || []; } catch (e) { /* keep */ } paint(); }
  function pdfjs() {
    return new Promise((ok, no) => {
      if (root.pdfjsLib) return ok(root.pdfjsLib);
      const s = doc.createElement("script"); s.src = "/static/vendor/pdf.min.js"; s.onload = () => ok(root.pdfjsLib); s.onerror = () => no(new Error("pdf.js did not load")); doc.head.appendChild(s);
    }).then((L) => { if (L.GlobalWorkerOptions && !L.GlobalWorkerOptions.workerSrc) L.GlobalWorkerOptions.workerSrc = "/static/vendor/pdf.worker.min.js"; return L; });
  }
  async function pdfText(f) {
    const L = await pdfjs(), pdf = await L.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise, out = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 300); i++) { const c = await (await pdf.getPage(i)).getTextContent(); out.push(`[page ${i}]\n` + c.items.map((x) => x.str).join(" ")); }
    const t = out.join("\n\n").trim();
    if (!t.replace(/\[page \d+\]/g, "").trim()) throw new Error(f.name + " has no text to read (a scanned PDF? its pages are pictures)");
    return new File([t], f.name + ".txt", { type: "text/plain" });
  }
  /** attach files (the ＋ picker / a drop) -> the kept list */
  async function add(files) {
    const list = Array.from(files || []).filter((f) => isDoc(f.name)); if (!list.length) return docs;
    const fd = new FormData(), bad = [];
    for (const f of list) { try { fd.append("file", /\.pdf$/i.test(f.name) ? await pdfText(f) : f, /\.pdf$/i.test(f.name) ? f.name + ".txt" : f.name); } catch (e) { bad.push(String(e.message || e)); } }
    let j = {};
    if (fd.has("file")) { try { j = await (await root.fetch("/api/chat/docs", { method: "POST", body: fd })).json(); } catch (e) { j = { error: String(e.message || e) }; } }
    if (j.docs) docs = j.docs; paint();
    const errs = bad.concat(j.errors || (j.error && !j.added ? [j.error] : []));
    if ((j.added || []).length) say(`📎 ${(j.added || []).map((d) => d.name + " (" + d.about + ")").join(", ")} attached - ask about ${j.added.length === 1 ? "it" : "them"}: the chat's LLM reads ${j.added.length === 1 ? "it" : "them"} with every message (✕ on the 📎 strip takes ${j.added.length === 1 ? "it" : "them"} off).`);
    if (errs.length) say("⚠ " + errs.join("; "));
    return docs;
  }
  root.H3ChatDocs = Object.assign({ add, refresh, remove, list: () => docs.slice() }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", refresh); else refresh();
})(typeof window !== "undefined" ? window : globalThis);
