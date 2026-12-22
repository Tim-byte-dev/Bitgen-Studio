// bitGen Studio — optional Electron shell.
//
// Runs the existing Express server in-process and shows it in a FRAMELESS
// window with a custom title bar, so the app looks like a Windows 11 app
// rather than a browser tab. Nothing here is required: the studio still runs
// perfectly in a browser, and start.bat falls back to that when Electron is
// not installed.
//
// The server is untouched — this file spawns it exactly as start.bat does.
const { app, BrowserWindow, ipcMain, shell, dialog, session, desktopCapturer, screen } = require("electron");
const path = require("path");
const { spawn } = require("child_process");

const PORT = process.env.H3_PORT || 8311;
const ROOT = path.join(__dirname, "..");
// 2.331.0: the installer's portable tools (runtime/: Node, Python, git,
// ffmpeg) come first on PATH for the server and everything it starts - a
// Start-menu / desktop shortcut can launch this directly, no console window
try {
  const dirs = require(path.join(ROOT, "lib", "setupRun")).runtimeDirs().filter((d) => require("fs").existsSync(d));
  const key = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") || "PATH";
  if (dirs.length) process.env[key] = dirs.concat([process.env[key] || ""]).join(path.delimiter);
} catch (e) { console.error("[electron] runtime PATH: " + e.message); }
let server = null;
let win = null;
/* 2.891.0 (Tim: "bitgen crashed again until i reset the dockers and cache"): before the app is ready - a new version, or a
   start that never came up, clears the caches; two in a row also reset the dockers (electron/recover.js) */
const recover = require("./recover");
let RECOVER = { safe: false };
process.on("uncaughtExceptionMonitor", (e) => recover.logLine(ROOT, "app error: " + String((e && e.stack) || e).replace(/\s*\n\s*/g, " | ")));   // 3.504.0
try { RECOVER = recover.start(app, ROOT, require(path.join(ROOT, "package.json")).version, (t) => console.log(t)); }
catch (e) { console.error("[electron] recover: " + e.message); }
try { recover.gpuSwitch(app, ROOT); } catch (e) { console.error("[electron] graphics process: " + e.message); }   // 3.505.0

function startServer() {
  // If something is already serving (a start.bat window, say), reuse it rather
  // than fighting over the port.
  return fetch(`http://127.0.0.1:${PORT}/api/health`).then(
    () => { console.log("[electron] reusing the server already on " + PORT); },
    () => new Promise((resolve, reject) => {
      server = spawn(process.execPath, [path.join(ROOT, "misc", "server.js")], {
        cwd: ROOT,
        // H3_PARENT_PID lets the server notice this process VANISHING — a crash
        // or a task-manager kill never fires before-quit, and on Windows a
        // killed child runs no exit handlers, so without a parent watchdog the
        // ComfyUI it launched would outlive everything as a hidden orphan.
        env: { ...process.env, ELECTRON_RUN_AS_NODE: "1",
               H3_PARENT_PID: String(process.pid) },
        stdio: ["ignore", "pipe", "pipe"],
      });
      // 3.503.0: a console that went away (its window closed) must not take the app down with "EBADF: bad file descriptor, write"
      const relay = (out, d) => { try { out.write("[server] " + d); } catch (e) { /* no console */ } };
      for (const out of [process.stdout, process.stderr]) { try { out.on("error", () => {}); } catch (e) { /* no console */ } }
      server.stdout.on("data", (d) => relay(process.stdout, d));
      server.stderr.on("data", (d) => relay(process.stderr, d));
      // 3.504.0 (Tim: "the entire app crashed", no log): the server going down is written to logs\\electron-crash.log with its last lines
      const lastLines = [];
      for (const s of [server.stdout, server.stderr]) s.on("data", (d) => { lastLines.push(...String(d).split(/\r?\n/).filter((l) => l.trim())); if (lastLines.length > 25) lastLines.splice(0, lastLines.length - 25); });
      server.on("exit", (c, sig) => { if (!c && !sig) return;
        try { console.error("[electron] server exited " + (c || sig)); } catch (e) { /* no console */ }
        recover.logLine(ROOT, "server gone: exit " + (c == null ? sig : c) + " - its last lines: " + lastLines.join(" | ").slice(-3000)); });
      const deadline = Date.now() + 30000;
      const poll = () => {
        fetch(`http://127.0.0.1:${PORT}/api/health`).then(resolve, () => {
          if (Date.now() > deadline) return reject(new Error("server did not start in 30s"));
          setTimeout(poll, 300);
        });
      };
      setTimeout(poll, 300);
    })
  );
}

/* 2.701.0 (Tim: "can u make a splash screen with the video, but add produced and developed by Timothy Nolan Paul, programmed by
   claude opus 5.5 15seconds"): the start-up splash - static/splash.html plays static/splash-neural.webm (15 s; 2.752.0: the brain film, always) in a frameless window while
   the server starts and the studio loads behind it; the studio is shown when BOTH the splash is done (ended / clicked / a key /
   16.5 s at most) and its window is ready. BITGEN_NO_SPLASH=1 (or no splash.html) = no splash.
   2.940.0: Settings ▸ General ▸ "Hide the splash screen" (ui.no_splash, electron/startPrefs.js) = no splash too. */
let splash = null, splashDone = true, winReady = false;
function maybeShowMain() { if (win && !win.isDestroyed() && winReady && splashDone && !win.isVisible()) win.show(); }
function createSplash() {
  const f = path.join(ROOT, "static", "splash.html");
  if (process.env.BITGEN_NO_SPLASH === "1" || require("./startPrefs").noSplash(ROOT) || !require("fs").existsSync(f) || !require("fs").existsSync(path.join(ROOT, "static", "splash-neural.jpg"))) return;   // 2.752.0: the brain film (its picture stands in)
  splashDone = false;
  let w = 1280; try { const d = screen.getPrimaryDisplay().workAreaSize; w = Math.max(640, Math.min(1280, Math.round(d.width * 0.62))); } catch (e) { /* fine */ }
  splash = new BrowserWindow({ width: w, height: Math.round(w * 9 / 16), frame: false, resizable: false, center: true, alwaysOnTop: true,
    backgroundColor: "#000000", icon: path.join(ROOT, "static", "icon.png"), autoHideMenuBar: true, show: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false } });
  const done = () => { if (splashDone) return; splashDone = true; maybeShowMain(); if (splash && !splash.isDestroyed()) splash.close(); };
  splash.on("closed", () => { splash = null; done(); });
  setTimeout(done, 16500);                                  // a video that stalls never holds the studio back
  splash.loadFile(f);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1600, height: 950, minWidth: 1100, minHeight: 700,
    frame: false,                       // frameless: our own title bar
    backgroundColor: "#100e0b",         // matches --ink, so no white flash
    icon: path.join(ROOT, "static", "icon.png"),   // 2.331.0 taskbar / dock icon
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.once("ready-to-show", () => { winReady = true; maybeShowMain(); });   // 2.701.0: after the splash
  // keep external links in the real browser, not in a chromeless app window
  win.webContents.setWindowOpenHandler(({ url }) => {
    // 2.832.0: 🎞 Slides' audience window (the presenter view) is the app's own page - a window of the app, not the browser
    if (url === `http://127.0.0.1:${PORT}/static/slideaudience.html`) return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: "#000000", title: "bitGen Studio - Slides", width: 1280, height: 760 } };
    // 2.926.0 (TM-004): only web and mail links leave the app - never file:, search-ms: or another program's scheme
    if (require("./safeLinks").external(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  // 3.46.0: right-click a misspelt word -> the system dictionary's suggestions (electron/spellMenu.js)
  try { require("./spellMenu").attach(win.webContents, require("electron").Menu); } catch (e) { /* never in the way */ }
  // 2.926.0 (TM-005): the app window stays on bitGen Studio - another site opens in the browser, not in here with h3shell
  win.webContents.on("will-navigate", (e, url) => {
    const L = require("./safeLinks");
    if (L.isApp(url, PORT)) return;
    e.preventDefault();
    if (L.external(url)) shell.openExternal(url);
  });
  // 2.540.6: Ctrl+Shift+R = reload without the cache, like a browser (Tim: "ctrl+shift+r resets it in firefox but not
  // in electron") - the frameless window has no menu to carry it
  win.webContents.on("before-input-event", (e, k) => {
    if (k.type === "keyDown" && (k.control || k.meta) && k.shift && !k.alt && String(k.key || "").toLowerCase() === "r") { e.preventDefault(); win.webContents.reloadIgnoringCache(); }
  });
  win.on("maximize", () => win.webContents.send("h3:maximized", true));
  win.on("unmaximize", () => win.webContents.send("h3:maximized", false));
  // 2.891.0: a crashed / frozen window asks Reload / Reset / Quit (electron/recover.js); a reset start opens ?safe-layout=1
  try {
    recover.watch({ app, win, dialog, root: ROOT, reload: () => { if (!win.isDestroyed()) win.webContents.reload(); },
      resetAndRestart: () => { recover.requestReset(app); app.relaunch(); app.quit(); } });
  } catch (e) { console.error("[electron] recover watch: " + e.message); }
  try { recover.arm(app); } catch (e) { /* read-only profile */ }
  win.loadURL(`http://127.0.0.1:${PORT}/` + (RECOVER.safe ? "?safe-layout=1" : ""));
}

/* ------------------------------------------------------------- SETUP window
   2.220.0 "create a windows 11 look installer using nodejs"; 2.331.0 rebuilt
   (Tim: "on the first page offer comfyui, input with folder select button
   for existing comfyui package, comfyui nodes ... omnivoice ... a list of
   models ... hf token ... Do a gpu check, set up bitgen studio for the
   hardware ... start using bitgen studio immediately after setup" + "make
   it crossplatform"). The page (electron/installer.html) drives
   lib/setupRun.js through these IPC handlers - no PowerShell, the same
   engine on Windows, macOS and Linux (and scripts/setup-cli.js headless).
   Shown when the installer left .setup-pending, when H3_SETUP=1, or - for a
   zip install - while no ComfyUI is set up (lib/comfy.js setupNeeded). */
let setupWin = null;
const Setup = () => require(path.join(ROOT, "lib", "setupRun"));
const setupEmit = (m) => setupWin && !setupWin.isDestroyed() && setupWin.webContents.send("setup:event", m);

function createSetupWindow() {
  setupWin = new BrowserWindow({
    width: 860, height: 720, resizable: false,
    frame: false,                       // frameless: the page's own title bar
    backgroundColor: "#100e0b",
    icon: path.join(ROOT, "static", "icon.png"),
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "installer-preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  setupWin.once("ready-to-show", () => setupWin.show());
  setupWin.loadFile(path.join(__dirname, "installer.html"));
}

async function launchApp() {
  const sw = setupWin;
  setupWin = null;                       // window-all-closed must not fire quit
  try { await startServer(); }
  catch (e) { console.error("[electron] " + e.message); }
  createWindow();
  if (sw && !sw.isDestroyed()) sw.close();
}

ipcMain.handle("setup:detect", () => Setup().detect());
// the native folder picker: an existing folder OR a new one
ipcMain.handle("setup:browse", async (_e, o) => {
  const opt = o && typeof o === "object" ? o : { start: o };
  const r = await dialog.showOpenDialog(setupWin, {
    title: opt.title || "Pick a folder",
    defaultPath: typeof opt.start === "string" && opt.start ? opt.start : path.join(ROOT, "comfy"),
    properties: ["openDirectory", "createDirectory", "promptToCreate"],
  });
  return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
});
ipcMain.handle("setup:inspect", (_e, dir) => Setup().inspectComfy(dir));
ipcMain.handle("setup:packages", (_e, hw, o) => Setup().packages(hw, o));   // 2.519.0: the package page (lib/hwPlan.js)
ipcMain.handle("setup:install", (_e, plan) => Setup().install(plan, setupEmit));
ipcMain.handle("setup:token", (_e, t) => require(path.join(ROOT, "lib", "setupModels")).checkToken(t));
ipcMain.handle("setup:models", (_e, t, o) => Setup().models(t, o));
ipcMain.handle("setup:disk", () => Setup().freeSpace());   // 2.341.0: lib/setupRun.freeSpace (the in-app Models dialog asks too)
ipcMain.handle("setup:download", (_e, ids, t, o) => Setup().download(ids, t, setupEmit, o));   // 2.341.0: o.engine
ipcMain.handle("setup:hfcli", () => Setup().hfCli());                                            // 2.341.0
ipcMain.handle("setup:hfcli-install", () => Setup().hfCliInstall(setupEmit));
ipcMain.handle("setup:finish", () => { Setup().finish(); return launchApp(); });
ipcMain.handle("setup:skip", () => {
  // the never-ask-again marker start.bat and lib/comfy.js already honour
  const fs = require("fs");
  try {
    fs.mkdirSync(path.join(ROOT, "comfy"), { recursive: true });
    fs.writeFileSync(path.join(ROOT, "comfy", ".declined"), "");
  } catch {}
  Setup().finish();
  return launchApp();
});
ipcMain.handle("setup:launch", () => launchApp());

ipcMain.handle("h3:win", (_e, action) => {
  // the setup window borrows minimize/close from the same channel
  if (!win && setupWin) {
    if (action === "minimize") setupWin.minimize();
    else if (action === "close") setupWin.close();
    return false;
  }
  if (!win) return null;
  if (action === "minimize") win.minimize();
  else if (action === "maximize") win.isMaximized() ? win.unmaximize() : win.maximize();
  else if (action === "close") win.close();
  else if (action === "isMaximized") return win.isMaximized();
  return win.isMaximized();
});

// 2.540.5: ⟳ Restart now after an update (Settings ▸ General ▸ Updates) - relaunch is set first, then the normal
// quit runs (before-quit asks the server to shut down cleanly), and Electron starts the app again
ipcMain.handle("h3:relaunch", () => { app.relaunch(); app.quit(); return true; });
// 2.891.0: the page came up (static/safelayout.js, once the dockers are restored) - the next start is a normal one; and
// Settings ▸ Dockers ▸ 🧯 Reset the dockers and the cache (no restart: the caches + layout files now, then ?safe-layout=1)
ipcMain.handle("h3:booted", () => { recover.booted(app); return true; });
ipcMain.handle("h3:resetLayout", async () => {
  const m = await recover.resetNow(session, ROOT);
  if (win && !win.isDestroyed()) win.loadURL(`http://127.0.0.1:${PORT}/?safe-layout=1`);
  return m;
});

app.whenReady().then(async () => {
  // 2.220.0: first-run setup comes before the app — same gate as start.bat's
  // console prompt, H3_SETUP=1 forces it. The setup window hands off to the
  // app via setup:launch / setup:skip; closing it with ✕ launches too (a
  // skip-once: nothing remembered).
  // 2.331.0: the installer's .setup-pending / H3_SETUP=1 / (zip installs)
  // no ComfyUI set up yet - lib/setupRun.js wanted()
  // 2.367.0: the left dock's 📷 / ⏺ (screenshot, screen recording) - which window / screen and the
  // computer's own sound - electron/capture.js
  try {
    require("./capture").register({ ipcMain, session, desktopCapturer, screen, getWin: () => win });
  } catch (e) { console.error("[electron] capture: " + e.message); }
  let showSetup = false;
  try {
    let fallback = false;
    try { fallback = require(path.join(ROOT, "lib", "comfy")).setupNeeded(ROOT); } catch {}
    showSetup = Setup().wanted(fallback);
  } catch (e) { console.error("[electron] setup gate: " + e.message); showSetup = process.env.H3_SETUP === "1"; }
  if (showSetup) { createSetupWindow(); }
  else {
    try { require(path.join(ROOT, "lib", "iconRefresh")).refresh(ROOT); } catch (e) { /* 2.753.1: the new logo on the shortcuts - never in the way */ }
    createSplash();                                         // 2.701.0: the splash while the studio starts
    try { await startServer(); }
    catch (e) { console.error("[electron] " + e.message); }
    // 3.257.0 (Tim: "after bitgen updates clear the cache on restart"): settings/last_update.json 0 = updated, the cache not
    // cleared yet -> the HTTP / code / shader cache, CacheStorage and service workers cleared now, before the window, then 1
    // (lib/updateCache.js - your settings, theme and layout are not touched)
    try { const UC = require(path.join(ROOT, "lib", "updateCache")); UC.atStart(ROOT); const r = await UC.clearSession(ROOT, session); if (r.cleared) console.log("[electron] after an update: the cache cleared (" + r.done.join(", ") + ")"); }
    catch (e) { console.error("[electron] update cache: " + e.message); }
    createWindow();
  }
  app.on("activate", () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});

// The server is left running on purpose when only the window closes on macOS;
// on Windows/Linux quitting means quitting.
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
/* QUITTING MUST GO THROUGH THE SERVER, not over it. server.kill() on Windows is
   TerminateProcess: the server dies with its exit handlers never run, so the
   shutdown sweep in lib/comfy.js — the thing that kills the ComfyUI tree —
   never happens, and a hidden ComfyUI keeps port 8188 and the VRAM. That is
   exactly "i quit our app and launch comfy, it doesn't launch".
   So: hold the quit once, ask the server to shut down cleanly (it sweeps and
   exits itself), give it a moment, then fall back to kill() only if it is
   somehow still alive, and quit for real. */
let quitting = false;
app.on("before-quit", (e) => {
  if (quitting) return;                      // second pass: really quit
  quitting = true;
  e.preventDefault();
  let finished = false;
  const done = () => {
    if (finished) return; finished = true;
    if (server) { try { server.kill(); } catch {} }   // no-op if already gone
    app.quit();
  };
  /* 2.669.0 (Tim: "when bitgen exits run that script, clear all bitgen process and close the terminal window"): the
     server now also runs misc\clear-comfy.bat and ends bitGen Studio's own processes (lib/exitSweep.js) - that takes
     several seconds, so wait for OUR server to exit (at most 60 s) instead of 1.5 s; a server we did not start (a
     browser-mode start.bat window) gets the old 1.5 s. start.bat then reaches its last line, `exit`, and the window goes. */
  const settle = () => {
    if (server && server.exitCode == null && !server.killed) {
      server.once("exit", done);
      setTimeout(done, 60000);
    } else setTimeout(done, 1500);
  };
  try {
    const req = require("http").request(
      { host: "127.0.0.1", port: PORT, path: "/api/shutdown", method: "POST",
        timeout: 4000 },
      settle);                               // let the sweep run
    req.on("error", done);
    req.on("timeout", () => { try { req.destroy(); } catch {} done(); });
    req.end();
  } catch { done(); }
});
