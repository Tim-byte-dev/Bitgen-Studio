/* bitGen Studio — static/secure.js (3.605.0): THE SAVED API KEYS CARRIED TO ANOTHER COMPUTER, AND SIGNING A VERSION (window.H3Secure).
 * Tim (2 Jan 2027, verbatim): "when we do an update, can we have digital signing in place so if git gets hacked it doesn't hack everyone. and
 * apparently we have the encryption key next to the encrypted api's".
 *   Settings ▸ General, under the settings files: how the keys are kept, ⤓ Take my keys along / ⤒ Bring keys in (a file with a password)
 *   💬 Community ▸ 🧪 (admins): ✍ Signing - make the signing key, a copy for a USB stick, a spare; H3Secure.sign(version) shows the version's
 *   fingerprint, asks the password, signs on this computer and gives the signature to the Community's server
 *   Passwords are typed into this page's own dialog, sent to this computer's bitGen only and not kept.
 *   H3Secure {ask(o), signBox(call, say, again), sign(version, call, say, why), signInfo()} */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  function el(tag, attrs, kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) { if (v == null) continue; if (k === "text") e.textContent = v; else if (k.startsWith("on")) e[k] = v; else e.setAttribute(k, v); } for (const c of [].concat(kids || [])) if (c != null) e.append(c); return e; }
  const api = (u, b) => fetch(u, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : undefined).then((r) => r.json()).catch(() => ({ error: "bitGen Studio did not answer" }));
  const save = (j, name) => { const u = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: "application/json" })), a = el("a", { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  const day = () => new Date().toISOString().slice(0, 10);

  /** a dialog with a password (o.twice = typed twice, o.file = + a file to choose, o.min = its least length). go(pass, file) -> "" = done, else what is wrong; the dialog stays until it is right or cancelled */
  function ask(o) {
    return new Promise((res) => {
      const P = (id, label) => [el("label", { for: id, style: "display:block;margin:8px 0 3px", text: label }), el("input", { id, type: "password", autocomplete: o.twice ? "new-password" : "off", style: "width:100%;box-sizing:border-box" })];
      const err = el("div", { id: "h3secErr", role: "alert", style: "color:#ff8a7a;margin-top:8px;min-height:1.2em" }), ok = el("button", { class: "go", id: "h3secOk", type: "button", text: o.ok || "OK" }), no = el("button", { class: "ghost", id: "h3secNo", type: "button", text: "Cancel" });
      const d = el("dialog", { id: "h3sec", "aria-labelledby": "h3secT", style: "max-width:460px" }, [el("h3", { id: "h3secT", text: o.title }), ...(o.text || []).map((t) => el("p", { style: "margin:6px 0", text: t })),
        o.print ? el("div", { id: "h3secPrint", "data-noi18n": true, style: "font:600 17px ui-monospace,monospace;letter-spacing:.5px;padding:8px 10px;border:1px solid var(--line,#444);border-radius:6px;user-select:text;text-align:center", text: o.print }) : null, ...(o.after || []).map((t) => el("p", { style: "margin:6px 0", text: t })),
        ...(o.file ? [el("label", { for: "h3secFile", style: "display:block;margin:8px 0 3px", text: o.file }), el("input", { id: "h3secFile", type: "file", accept: ".json,application/json" })] : []), ...P("h3secA", o.label || "Password"), ...(o.twice ? P("h3secB", "The same again") : []), err, el("div", { class: "brow", style: "justify-content:flex-end" }, [no, ok])]);
      let done = false; const end = (v) => { if (done) return; done = true; d.querySelectorAll("input").forEach((i) => { i.value = ""; }); d.close(); d.remove(); res(v); };
      const go = async () => {
        const a = $("h3secA").value, f = o.file ? $("h3secFile").files[0] : null; err.textContent = ""; if (o.file && !f) { err.textContent = "Choose the file first"; return; } if (!a) { err.textContent = "Type the password"; return; } if (o.min && a.length < o.min) { err.textContent = "It needs " + o.min + " characters or more - four words are good"; return; } if (o.twice && a !== $("h3secB").value) { err.textContent = "The two are not the same"; return; }
        let j = null; if (f) { try { j = JSON.parse(await f.text()); } catch (e) { err.textContent = "This file cannot be read"; return; } } ok.disabled = true; const t0 = ok.textContent; ok.textContent = "…"; const w = await o.go(a, j).catch((e) => String(e.message || e)); ok.disabled = false; ok.textContent = t0; if (w) err.textContent = w; else end(true);
      };
      ok.onclick = go; no.onclick = () => end(false); d.addEventListener("cancel", (e) => { e.preventDefault(); end(false); }); d.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "file") { e.preventDefault(); go(); } });
      document.body.append(d); d.showModal(); $("h3secA").focus();
    });
  }

  /* ---------------- Settings ▸ General: the saved API keys */
  const HOW = { windows: "locked to your Windows sign-in on this computer", mac: "kept by this Mac's Keychain", linux: "kept by this desktop's keyring", file: "kept in a file in your home folder, outside bitGen's", open: "still lies open in the settings folder" };
  async function paintKept() {
    const q = $("s_keysHow"); if (!q) return; const j = await api("/api/keys/kept"); q.textContent = j.error ? "" : !j.how ? "No API keys saved yet." : "The key that opens them is " + HOW[j.how] + "." + (j.how === "open" ? " It could not be locked: " + j.why : "") + (j.shut ? " " + j.shut + " saved key(s) cannot be opened here: " + (j.why || "they belong to another computer") + ". Bring them in with the file from the other computer, or type them again." : ""); $("s_keysTake").disabled = !(j.names && j.names.length);
  }
  function boot() {
    const at = $("s_setinfo"); if (!at || $("s_keysRow")) return;
    at.after(el("div", { id: "s_keysRow", style: "margin:0 0 10px" }, [el("div", { class: "hint", id: "s_keysHow" }), el("div", { class: "rowbtns", style: "margin-top:4px" }, [
      el("button", { class: "ghost", id: "s_keysTake", type: "button", text: "⤓ Take my keys along", title: "All saved API keys in one file, locked with a password you choose - for your other computer", onclick: () => ask({ title: "Take my keys along", text: ["All your saved API keys go into one file, locked with a password. Bring it in on the other computer, then delete it."], twice: true, min: 10, ok: "Save the file", label: "A password for the file", go: async (p) => { const j = await api("/api/keys/take", { pass: p }); if (j.error) return j.error; save(j.file, "bitgen-keys-" + day() + ".json"); return ""; } }) }),
      el("button", { class: "ghost", id: "s_keysBring", type: "button", text: "⤒ Bring keys in", title: "The file from your other computer, with its password", onclick: () => ask({ title: "Bring keys in", text: ["The keys in the file are added here. One you have already is replaced."], file: "The file from the other computer", ok: "Bring them in", label: "The file's password", go: async (p, f) => { const j = await api("/api/keys/bring", { pass: p, file: f }); if (j.error) return j.error; paintKept(); if (typeof window.loadConfig === "function") window.loadConfig(); if (typeof window.toast === "function") window.toast(j.names.length + " key(s) brought in"); return ""; } }) })])]));
    paintKept(); const o = $("openSettings"); if (o) o.addEventListener("click", paintKept);
  }

  /* ---------------- 💬 ▸ 🧪 ▸ ✍ Signing */
  const signInfo = () => api("/api/update/sign");
  function signBox(say, again) {
    const box = el("div", { id: "cmSign" }, [el("div", { class: "hint", text: "…" })]), btn = (id, text, title, f, c) => el("button", { type: "button", id, class: c == null ? "ghost" : c, text, title, onclick: f });
    const make = (spare) => ask({ title: spare ? "Make the spare key" : "Make the signing key", twice: true, min: 12, ok: "Make it", label: "A password for it", text: spare ? ["A second key for the day the first is lost or stolen. It is not kept on this computer: its file goes to your downloads - put it on a USB stick, somewhere else than the first one's copy, and delete it here.", "Give it a password of its own."] : ["This key signs the versions of bitGen Studio. It stays on this computer, locked with a password. Nobody can get the password back: write it down on paper."], go: async (p) => { const j = await api("/api/update/sign/make", { pass: p, spare: !!spare }); if (j.error) return j.error; if (j.file) { save(j.file, "bitgen-signing-key-SPARE-" + j.kid + ".json"); box.dataset.spare = j.pub; } say((spare ? "the spare key " : "the signing key ") + j.kid + " is made"); paint(); return ""; } });
    const pubRow = (label, pub) => el("div", { style: "margin:6px 0" }, [el("div", { class: "hint", text: label }), el("code", { "data-noi18n": true, "data-pub": pub, style: "user-select:all;word-break:break-all", text: pub }), " ", btn(null, "Copy", "Copy it", () => { navigator.clipboard.writeText(pub).then(() => say("copied"), () => say("select it and copy it", true)); })]);
    async function paint() {
      const j = await signInfo(); box.textContent = ""; if (j.error) { box.append(el("div", { class: "hint", text: j.error })); return; }
      box.append(el("div", { class: "hint", id: "cmSignState", text: j.on ? "Updates must be signed: no bitGen Studio takes a version without a signature from one of its keys, even if GitHub gives it out." : "Not switched on yet: updates are not checked for a signature. It starts with the version that has your public key in it." }));
      if (!j.has) { box.append(el("div", { class: "rowbtns", style: "margin-top:6px" }, [btn("cmSignMake", "✍ Make the signing key", "On the computer you release from", () => make(false), ""), btn("cmSignLoad", "I have it on a stick", "Bring the key's file in", () => ask({ title: "Bring the signing key in", file: "Its file", ok: "Bring it in", label: "Its password", go: async (p, f) => { const r = await api("/api/update/sign/load", { pass: p, file: f }); if (r.error) return r.error; say("the signing key " + r.kid + " is here"); paint(); return ""; } }))])); return; }
      box.append(el("div", { "data-noi18n": true, text: "✍ " + j.kid + " · " + String(j.made || "").slice(0, 10) }), pubRow(j.known ? "Its public key (this bitGen Studio knows it):" : "Its public key. This one may be shown to anybody; it has to go into bitGen Studio's code:", j.pub)); if (box.dataset.spare) box.append(pubRow("The spare's public key:", box.dataset.spare));
      box.append(el("div", { class: "rowbtns", style: "margin-top:6px" }, [btn("cmSignCopy", "⤓ A copy for the USB stick", "The key's file, still locked with its password", async () => { const r = await api("/api/update/sign/copy", {}); if (r.error) return say(r.error, true); save(r.file, "bitgen-signing-key-" + j.kid + ".json"); say("put it on a USB stick and delete it from your downloads"); }), btn("cmSignSpare", "Make a spare", "A second key for the day this one is lost", () => make(true))]), el("div", { class: "hint", text: "Never put the key's file on GitHub, on the website or into a chat." }));
    }
    paint(); void again; return box;
  }
  /** sign a version: its fingerprint, the password, the signature to the server -> true = signed and handed over */
  async function sign(version, call, say, why) {
    const l = await api("/api/update/sign/look", { version }); if (l.error) { say(l.error, true); return false; }
    return ask({ title: "✍ Sign " + version, text: [why || "With your signature every bitGen Studio can take this version.", "The fingerprint of its " + l.files + " files:"], print: l.fingerprint, after: ["Is it the one you were given with this version? If not, press Cancel: somebody may have changed the files on GitHub."], ok: "It is the same - sign", label: "The signing key's password", go: async (p) => {
      const j = await api("/api/update/sign/do", { version, pass: p, root: l.root }); if (j.error) return j.error; const x = await call("admin_signature", { signature: j.signature }); return x.ok ? "" : /unknown action/i.test(x.error || "") ? "the website does not know signatures yet - press Update on its admin page first" : x.error || "the website did not take it"; } });
  }
  /* ---------------- your own page in a preview: at its own address, in a box that is not the studio (lib/pageGuard.js) */
  window.H3Preview = { show: (frame, html) => api("/api/preview-doc", { html }).then((j) => { frame.removeAttribute("srcdoc"); if (j.url) frame.src = j.url; return j; }) };
  // the ? of a docker: no handler in the markup (the page does not run those)
  document.addEventListener("click", (e) => { const h = e.target && e.target.closest && e.target.closest("[data-h3help]"); if (h && window.H3Help) { e.stopPropagation(); e.preventDefault(); window.H3Help.open(h.dataset.h3help); } }, true);
  document.addEventListener("change", (e) => { const n = e.target && e.target.dataset && e.target.dataset.onchange; if (n === "ltxModePaint" && typeof window.ltxModePaint === "function") window.ltxModePaint(); });
  window.H3Secure = { ask, signBox, sign, signInfo };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
