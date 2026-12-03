// EditVista HR desktop app (Electron main process).
// The app shows the EditVista website in its own window. It holds no HR data, keys or business rules:
// sign-in, permissions and data all stay with the website and its backend.
'use strict';
const path = require('node:path');
const { app, BrowserWindow, Menu, shell, session, screen, dialog, Notification } = require('electron');
const nav = require('./navigation');
const windowState = require('./window-state');
const downloads = require('./downloads');

const SITE = nav.siteUrl(process.argv, process.env);
const START = `${SITE}/Login_secure.html`;
const DEV = process.argv.includes('--local') || process.argv.includes('--devtools');
const ICON = path.join(__dirname, '..', 'build', 'icon.png');
const OFFLINE = path.join(__dirname, 'offline.html');
// Network errors that mean "cannot reach the website" (Chromium net error codes).
const OFFLINE_ERRORS = new Set([-2, -7, -21, -100, -101, -102, -104, -105, -106, -109, -118, -130, -137, -138]);

let mainWindow = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.whenReady().then(start);
  app.on('window-all-closed', () => app.quit());
}

const secureWebPreferences = () => ({
  contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true,
  spellcheck: true, devTools: DEV
});

function start() {
  app.setAppUserModelId('com.editvista.hr');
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
  createMainWindow();
}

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
  mainWindow.on('close', remember);
  guard(mainWindow.webContents);
  mainWindow.loadURL(START);
  mainWindow.on('closed', () => { mainWindow = null; });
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
  if (DEV) view.push({ type: 'separator' }, { role: 'toggleDevTools' });
  return Menu.buildFromTemplate([
    { label: 'EditVista', submenu: [
      { label: 'Home', accelerator: 'Alt+Home', click: () => mainWindow?.loadURL(START) },
      { label: 'Back', accelerator: 'Alt+Left', click: () => mainWindow?.webContents.navigationHistory.canGoBack() && mainWindow.webContents.navigationHistory.goBack() },
      { type: 'separator' }, { role: 'quit' }
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: view },
    { label: 'Help', submenu: [
      { label: 'Open EditVista in your browser', click: () => shell.openExternal(START) },
      { label: 'About EditVista HR', click: () => dialog.showMessageBox(mainWindow, {
        type: 'info', title: 'About EditVista HR', icon: ICON,
        message: `EditVista HR ${app.getVersion()}`,
        detail: `Shows ${SITE} in its own window.\nYour data stays with the EditVista website; this app stores only its window size and position.`
      }) }
    ] }
  ]);
}
