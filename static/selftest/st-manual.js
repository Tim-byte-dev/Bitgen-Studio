/* bitGen Studio — static/selftest/st-manual.js (3.365.0): 🔬 the checklist items a script cannot do - each says why, so the self-test
 * never leaves one out quietly. They stay in the 🧪 checklist for a person. Registered with window.H3SelfTest (static/selftest.js). */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  const M = (v, id, why) => ST.manual(v, id, why);
  M("3.385.0", "sam-add-box", "needs the DESKTOP app (no browser prompt there) - test-sam383-ui takes window.prompt away, types into bitGen's own box and checks she is listed as 🗂 <name> - your assistant with no Add row");
  M("3.385.0", "sam-mail", "needs your own mail account and your LLM - test-mail385 checks what she sees (unread / ⚑2-3, 14 days, important first) and her REPLY lines; test-mail385-ui clicks ✍ Draft, edits, 💾 Save to Drafts (never /send), 📂 Open in Mail and ✗ with stand-ins");
  M("3.385.0", "sam-brief-mail", "the brief comes once a day in the morning - test-mail385 checks the mail reaches its ask and its reply cards come back (stand-in LLM)");
  M("3.385.0", "cal-askbox", "needs the DESKTOP app to see the difference - test-mail385-ui clicks 📅 ＋ with window.prompt taken away and makes a calendar through bitGen's own box");
  M("3.384.0", "sam-brief", "the brief is written by Sam's LLM once a day in the morning - leave bitGen open after 9 am (test-brief384 / -ui check the ask, the once-a-day rule, the chat card and the voice call with stand-ins)");
  M("3.384.0", "sam-remind", "needs Sam to have a voice and a reminder to come due - set one 5 minutes ahead (test-brief384-ui checks what she is asked to say)");
  M("3.383.1", "sam-list", "test-sam383-ui clicks the 🎭 box and the list's 🗂 row like a person does - try it with your own mouse");
  M("3.383.0", "sam-add", "Sam answers with your LLM on your computer - add her and pick her 🧠 LLM (test-sam383-ui checks the 🗂 item, the name box and that she is made)");
  M("3.383.0", "sam-know", "what she says depends on your LLM - ask her a few college / ACT questions (test-sam383 checks her 29 notes are found for 12 everyday questions and reach her prompt)");
  M("3.383.0", "sam-cards", "needs your LLM - ask her to book something in the quick prompt (test-sam383-ui checks the cards, the calendar and the saved decision with a stand-in answer)");
  M("3.382.0", "pa-make", "the Assistant answers with your LLM on your computer - make it, pick its 🧠 LLM and ask about your week (test-assistant382-ui checks the button and the talk with a stand-in answer)");
  M("3.382.0", "pa-suggest", "what it suggests depends on your LLM - ask it to book something and use the cards (test-assistant382 / -ui check the SUGGEST lines, the cards and the calendar with stand-ins)");
  M("3.382.0", "pa-remember", "needs your LLM - ask it what you decided after using a card (test-assistant382 checks what goes into its history)");
  M("3.381.0", "cal-new", "typing when in words and the week / month views are checked by test-calendar381-ui against the running app - try your own events and look at them");
  M("3.381.0", "cal-remind", "a reminder needs the clock to reach it - set one 5 minutes ahead and wait for the ⏰ card (test-calendar381-ui checks the card with a stand-in time)");
  M("3.381.0", "cal-ics", "opening the .ics in Outlook / Google Calendar / a phone happens outside bitGen - try it (test-calendar381 checks the file both ways)");
  M("3.372.0", "char-voice", "speaks through your text-to-speech engine (OmniVoice) on your graphics card - seat characters with voice clips in the 👥 Room and listen");
  M("3.365.0", "selftest-admin", "signing in and out of the Community as an admin - by hand");
  M("3.365.0", "selftest-run", "the self-test checking itself proves little - look at a run yourself (its own test is test-selftest365-ui)");
  M("3.365.0", "selftest-confirm", "on tigerart.com.au after /b_admin/ ▸ Update - look at Features after a ✓");
  M("3.364.0", "site-labels", "on tigerart.com.au - press Update on /b_admin/ and look at Features (a ✓ you confirm here shows there)");
  M("3.360.0", "box-brief", "needs the LLM to write the box from your words - try File ▸ 📦 Design a Box from a Brief… with an LLM loaded");
  M("3.358.0", "boxgen-tray-lid", "print the tray's net at 100 % and fold it - a script cannot fold card");
  M("3.358.0", "box-preview-live", "painting on the page while the 📦 preview follows is a hand-and-eye check");
  M("3.359.0", "panel-picker", "clicking faces of the 3D preview - a hand-and-eye check (the panel names are checked in panel-guides)");
  M("3.359.0", "panel-text-folded", "folding the mockup and reading the text upright - the pixels are checked in box-upright");
  M("3.357.0", "box-face-click", "orbiting and clicking faces of the 3D preview - a hand-and-eye check");
  M("3.357.0", "ace-music-flash", "installs a model that needs CMake + a C++ compiler on this PC - run the install yourself");
  M("3.356.0", "net-artwork-print", "print at 100 % on paper and fold it - a script cannot");
  M("3.356.0", "glue-tab", "picking a thin side in the 📏 Sketcher by hand - no script yet");
  M("3.356.0", "net-fold-2d", "dragging fold lines on the flat net - no script yet");
  M("3.355.0", "sheet-seams", "drawing seams in the 📏 Sketcher by hand - no script yet");
})();
