// EditVista HR desktop app (Electron main process).
// The app shows the EditVista website in its own window. It holds no HR data, keys or business rules:
// sign-in, permissions and data all stay with the website and its backend.
'use strict';
const path = require('node:path');
const { app, BrowserWindow, Menu, Tray, nativeImage, shell, session, screen, dialog, Notification, powerMonitor, ipcMain } = require('electron');
const nav = require('./navigation');
const windowState = require('./window-state');
const downloads = require('./downloads');
const autostart = require('./autostart');
const lastPage = require('./last-page');
const { registerDesktopInfo } = require('./desktop-info');
const { registerStartup } = require('./startup-settings');
const { createTrackerLauncher } = require('./tracker-launch');
const { createUpdates } = require('./updates');
const { createManualUpdates } = require('./manual-updates');
const { spawn } = require('node:child_process');
const fs = require('node:fs');

const SITE = nav.siteUrl(process.argv, process.env);
const START = `${SITE}/Login_secure.html`;
const DEV = process.argv.includes('--local') || process.argv.includes('--devtools');
// Keep development/test sign-ins separate from the installed production profile.
if (!app.isPackaged || process.argv.includes('--local')) {
  app.setPath('userData', path.join(app.getPath('appData'), 'EditVista HR Local'));
}
const ICON = path.join(__dirname, '..', 'build', 'icon.png');
const OFFLINE = path.join(__dirname, 'offline.html');
// Network errors that mean "cannot reach the website" (Chromium net error codes).
const OFFLINE_ERRORS = new Set([-2, -7, -21, -100, -101, -102, -104, -105, -106, -109, -118, -130, -137, -138]);

let updates = null, startupSettings = null;
let mainWindow = null, tray = null, quitting = false, trayHintShown = false;
// A clock-in request waiting for an EditVista page to be loaded ({ reason, at }).
let pendingClockIn = null, lockedAt = 0;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { showWindow(); if(app.isPackaged&&!DEV){launchTracker({quiet:true});requestClockIn('startup');} });
  app.whenReady().then(start);
  app.on('before-quit', () => { quitting = true; if(app.isReady())session.defaultSession.flushStorageData(); });
  app.on('window-all-closed', () => app.quit());
}

const secureWebPreferences = () => ({
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true,
  spellcheck: true, devTools: DEV
});

function start() {
  app.setAppUserModelId('com.editvista.hr');
  registerDesktopInfo({ipcMain,app,site:SITE,nav});
  startupSettings=registerStartup({ipcMain,app,site:SITE,nav,trackerPath:trackerExecutable()});
  try{startupSettings.initialize();}catch(_){console.warn('Windows startup settings could not be initialized.');}
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) =>
    callback(nav.permissionAllowed(permission, details.requestingUrl || contents.getURL(), SITE)));
  session.defaultSession.setPermissionCheckHandler((contents, permission, origin) =>
    nav.permissionAllowed(permission, origin, SITE));
  // Downloads go to the Downloads folder like in a browser, with a notification that opens the folder.
  session.defaultSession.on('will-download', (event, item) => {
    const target = downloads.uniquePath(process.env.EDITVISTA_DOWNLOADS || app.getPath('downloads'), item.getFilename());
    item.setSavePath(target);
    item.once('done', (e, state) => {
      if (state !== 'completed' || !Notification.isSupported()) return;
      const note = new Notification({ title: 'Download saved', body: `${path.basename(target)} is in your Downloads folder. Click to show it.`, icon: ICON });
      note.on('click', () => shell.showItemInFolder(target));
      note.show();
    });
  });
  Menu.setApplicationMenu(buildMenu());
  createTray();
  createMainWindow();
  updates = createUpdates({
    updater: require('electron-updater').autoUpdater,
    enabled: app.isPackaged && !DEV && Boolean(require('../package.json').editvistaUpdatePublisher),
    dialog, parent: () => mainWindow,
    prepareRestart: async () => { session.defaultSession.flushStorageData(); await session.defaultSession.cookies.flushStore(); quitting = true; }
  });
  if(app.isPackaged&&!DEV&&!require('../package.json').editvistaUpdatePublisher)updates=createManualUpdates({version:app.getVersion(),directory:path.join(app.getPath('userData'),'updates'),dialog,parent:()=>mainWindow,launchInstaller:file=>new Promise((resolve,reject)=>{const child=spawn(file,[],{detached:true,stdio:'ignore',windowsHide:false});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});}),prepareRestart:async()=>{session.defaultSession.flushStorageData();await session.defaultSession.cookies.flushStore();quitting=true;},quit:()=>app.quit()});
  ipcMain.handle('editvista:check-updates',event=>{if(!event.senderFrame||event.senderFrame!==event.sender.mainFrame||!nav.isInternal(event.senderFrame.url,SITE))throw Error('Updates are unavailable here.');return updates?.check(true);});
  if (app.isPackaged&&!DEV) { launchTracker({quiet:true}); requestClockIn('startup'); }
  // Laptop opened: woke from sleep, or unlocked after being away for a while.
  powerMonitor.on('resume', () => { showWindow(); if(app.isPackaged&&!DEV)launchTracker({quiet:true}); requestClockIn('wake'); });
  powerMonitor.on('lock-screen', () => { lockedAt = Date.now(); });
  powerMonitor.on('unlock-screen', () => {
    const opened = autostart.openedAfterUnlock(lockedAt);
    lockedAt = 0;
    if (opened) { showWindow(); requestClockIn('wake'); }
  });
}

// The last dashboard page, so the app opens signed in where the person left off.
const lastPageFile = () => path.join(app.getPath('userData'), 'last-page.json');
const homeUrl = () => lastPage.startUrl(lastPageFile(), SITE, START).replace(/#.*$/, '');

function createMainWindow() {
  const stateFile = path.join(app.getPath('userData'), 'window-state.json');
  const state = windowState.onScreen(windowState.load(stateFile), screen.getAllDisplays().map(d => d.workArea));
  mainWindow = new BrowserWindow({
    ...state, minWidth: 800, minHeight: 560, show: false, icon: ICON,
    title: 'EditVista HR', backgroundColor: '#ffffff', autoHideMenuBar: true,
    webPreferences: secureWebPreferences()
  });
  if (state.maximized) mainWindow.maximize();
  mainWindow.once('ready-to-show', () => mainWindow.show());
  const remember = () => windowState.save(stateFile, mainWindow.getNormalBounds(), mainWindow.isMaximized());
  // Closing the window keeps the app in the system tray, so it is there when the laptop wakes.
  // Quit from the tray menu (or EditVista → Quit) to close it completely.
  mainWindow.on('close', event => {
    remember();
    if (quitting || !tray) return;
    event.preventDefault();
    mainWindow.hide();
    showTrayHint();
  });
  guard(mainWindow.webContents);
  mainWindow.webContents.on('did-finish-load', deliverClockIn);
  const keep = (event, url) => lastPage.remember(lastPageFile(), url, SITE);
  mainWindow.webContents.on('did-navigate', keep);
  mainWindow.webContents.on('did-navigate-in-page', (event, url, isMainFrame) => { if (isMainFrame) keep(event, url); });
  mainWindow.loadURL(lastPage.startUrl(lastPageFile(), SITE, START));
  mainWindow.on('closed', () => { mainWindow = null; });
}

function showWindow() {
  if (!mainWindow) createMainWindow();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  if (tray) return;
  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
  tray.setToolTip('EditVista HR');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open EditVista HR', click: showWindow },
    { type: 'separator' },
    { label: 'Quit EditVista HR', click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on('click', showWindow);
}

function showTrayHint() {
  if (trayHintShown || !Notification.isSupported()) return;
  trayHintShown = true;
  new Notification({
    title: 'EditVista HR is still running',
    body: 'EditVista is in the system tray. Work tracking follows your attendance until you clock out.',
    icon: ICON
  }).show();
}

// Ask the website to clock the person in; it is delivered as soon as an EditVista page is open.
function requestClockIn(reason) {
  pendingClockIn = { reason, at: Date.now() };
  deliverClockIn();
}

function deliverClockIn() {
  const contents = mainWindow?.webContents;
  if (!pendingClockIn || !contents || contents.isLoading() || !nav.isInternal(contents.getURL(), SITE)) return;
  const request = pendingClockIn;
  contents.executeJavaScript(autostart.clockInScript(request.reason, request.at), true)
    .then(stored => { if (stored && pendingClockIn === request) pendingClockIn = null; })
    .catch(() => { /* tried again on the next page load */ });
}

// Rules for every window's web contents: where it may go, what opens elsewhere, and the offline screen.
function guard(contents) {
  contents.on('will-navigate', (event, url) => {
    const decision = nav.decideNavigation(url, SITE);
    if (decision === 'allow') return;
    event.preventDefault();
    if (decision === 'external') shell.openExternal(url);
  });
  contents.on('will-redirect', (event, url) => {
    if (nav.decideNavigation(url, SITE) !== 'allow') event.preventDefault();
  });
  contents.setWindowOpenHandler(({ url }) => {
    const decision = nav.decideNewWindow(url, SITE);
    if (decision === 'app') {
      return { action: 'allow', overrideBrowserWindowOptions: { icon: ICON, autoHideMenuBar: true, webPreferences: secureWebPreferences() } };
    }
    if (decision === 'external') shell.openExternal(url);
    return { action: 'deny' };
  });
  contents.on('did-create-window', child => guard(child.webContents));
  contents.on('did-fail-load', (event, code, description, url, isMainFrame) => {
    if (!isMainFrame || !OFFLINE_ERRORS.has(code) || nav.isOfflinePage(url)) return;
    contents.loadFile(OFFLINE, { query: { target: nav.isInternal(url, SITE) ? url : START, reason: description } });
  });
}

function buildMenu() {
  const view = [
    { role: 'reload' }, { role: 'forceReload' }, { type: 'separator' },
    { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }
  ];
  if (DEV) view.push({ type: 'separator' }, { role: 'toggleDevTools' },
    { label: 'Test: laptop opened (automatic clock-in)', click: () => { showWindow(); requestClockIn('wake'); } });
  return Menu.buildFromTemplate([
    { label: 'EditVista', submenu: [
      { label: 'Home', accelerator: 'Alt+Home', click: () => mainWindow?.loadURL(homeUrl()) },
      { label: 'Back', accelerator: 'Alt+Left', click: () => mainWindow?.webContents.navigationHistory.canGoBack() && mainWindow.webContents.navigationHistory.goBack() },
      { type: 'separator' }, { role: 'quit' }
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: view },
    { label: 'Help', submenu: [
      { label: 'Check for updates', click: () => updates?.check(true) },
      { label: 'Open Work Tracker', click: openTracker },
      { label: 'Open EditVista in your browser', click: () => shell.openExternal(START) },
      { label: 'About EditVista HR', click: () => dialog.showMessageBox(mainWindow, {
        type: 'info', title: 'About EditVista HR', icon: ICON,
        message: `EditVista HR ${app.getVersion()}`,
        detail: `Shows ${SITE} in its own window.\nStart with Windows is optional in your dashboard. Opening the app starts Work Tracker and asks the website to clock you in (never twice, and not after you clocked out yourself).\nYour data stays with the EditVista website; your sign-in is saved in this app’s browser profile.`
      }) }
    ] }
  ]);
}

// The combined installer includes the tracker. Pairing and monitoring consent are
// still completed by the employee in Work Activity; launching never grants consent.
function trackerExecutable(){return path.join(process.env.LOCALAPPDATA||path.join(app.getPath('home'),'AppData','Local'),'EditVista','WorkTracker','app','EditVistaWorkTracker.exe');}
const launchTracker=options=>{
 if(!launchTracker.run)launchTracker.run=createTrackerLauncher({executable:trackerExecutable(),exists:fs.existsSync,spawn,onError:message=>void dialog.showMessageBox(mainWindow,{type:'info',message})});
 return launchTracker.run(options);
};
function openTracker(){launchTracker({quiet:false});}
