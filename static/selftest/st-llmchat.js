/* bitGen Studio — static/selftest/st-llmchat.js (3.365.0): 🔬 the self-test's scripts for ✏ Edit in the 💬 LLM chat (3.364.0). Nothing
 * is sent to the LLM - the chat is opened, its kinds read, and it is put back as it was (open or closed, its docker). The picture
 * is a document of the run's own (closed after). Registered with window.H3SelfTest. */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  const F = "✏ Edit in the LLM chat wherever it is opened";
  const kinds = () => [...document.querySelectorAll("#qpType option")].map((o) => o.value);
  async function prep(t) {
    const Q = window.H3QuickPrompt; if (!Q) t.skip("the 💬 LLM chat (quickchat.js) is not loaded");
    const E = await t.editor();
    const was = { open: Q.isOpen(), ctx: Q.state().ctx, last: Q.state().last };
    t.after(() => { if (Q.isOpen() !== was.open) Q.toggle(was.open); Q.setCtx(was.ctx || "general", true); Q.state().last = was.last; });
    if (Q.isOpen()) Q.toggle(false); await t.sleep(200);
    E.openDoc(800, 500, "selftest-room.png", (g) => { g.fillStyle = "#886"; g.fillRect(0, 0, 800, 500); });
    return { Q, E };
  }
  ST.register({ version: "3.364.0", id: "llmchat-edit", feature: F, needs: ["the image editor"], async run(t) {
    const { Q } = await prep(t);
    Q.setCtx("general", true); Q.state().last = "general";
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    t.log("a picture in the image editor, no docker clicked; 💬 LLM chat opened from the status bar");
    Q.toggle(true); await t.sleep(500);
    const k = kinds(), go = (document.getElementById("qpGo") || {}).textContent || "";
    t.check("it opens as the image editor's chat", Q.state().ctx === "imageedit", Q.state().ctx);
    t.check("✏ Edit is picked first (the button says ✏ Edit)", k[0] === "edit" && /Edit/.test(go), { kinds: k, button: go });
    await t.shot("the LLM chat opened over the image editor", "window");
  } });
  ST.register({ version: "3.364.0", id: "llmchat-follow", feature: F, needs: ["the image editor"], async run(t) {
    const { Q } = await prep(t);
    Q.toggle(true); await t.sleep(300);
    Q.setCtx("general", true); await t.sleep(150);
    const before = Q.state().ctx;
    document.getElementById("imageeditdock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); await t.sleep(300);
    t.log("the chat on 💬 General, then a click into the image editor");
    t.check("a General chat follows the click into the image editor", before === "general" && Q.state().ctx === "imageedit", { before, after: Q.state().ctx });
    t.check("…with the image editor's kinds: ✏ Edit, 🔁 Refine, 🖼 New background, 🖼 Image, 💬 LLM", kinds().join() === "edit,refine,background,image,llm", kinds());
    Q.setCtx("timeline", true); await t.sleep(150);
    document.getElementById("imageeditdock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); await t.sleep(300);
    t.check("a docker's own chat (the timeline's) stays with its docker", Q.state().ctx === "timeline", Q.state().ctx);
  } });
})();
