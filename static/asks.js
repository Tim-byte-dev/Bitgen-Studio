/* bitGen Studio — static/asks.js (3.410.0): THE APP'S OWN "ARE YOU SURE?" AND "TYPE A NAME" for every docker (window.H3Ask).
 *
 * Tim's standing rule: never window.prompt / confirm. window.prompt() does nothing in the desktop app (Electron does not
 * implement it - 2.87.0), and a native confirm() takes the keyboard away from the window until it is clicked again
 * (2.91.1). index.html's appConfirm() / askText() are in-page <dialog>s that behave the same in the app and a browser;
 * this file is the one way the dockers reach them (3.410.0 swept the last 30 native calls onto it).
 *   H3Ask.ok(text, title?)            -> Promise<bool>        (#notedlg: OK / Cancel; Esc = Cancel)
 *   H3Ask.text(title, label, value?)  -> Promise<string|null> (#askdlg: the typed line, trimmed; Cancel / Esc / empty = null)
 * Both look the dialogs up when called, so a docker that loads before index.html's script still gets them. */
(function (root) {
  "use strict";
  function ok(text, title) {
    if (typeof root.appConfirm === "function") return Promise.resolve(root.appConfirm(String(text == null ? "" : text), title || "Are you sure?")).then(function (v) { return !!v; });
    return Promise.resolve(false);              // no dialog at all: the safe answer - nothing is deleted or downloaded
  }
  function text(title, label, value) {
    if (typeof root.askText === "function") return Promise.resolve(root.askText(title || "bitGen Studio", label || "", value == null ? "" : String(value)));
    return Promise.resolve(null);
  }
  root.H3Ask = { ok: ok, text: text };
})(typeof window !== "undefined" ? window : globalThis);
