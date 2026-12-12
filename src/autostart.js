// Start-up and wake rules: the app opens when the person signs in to Windows or opens the laptop,
// and asks the EditVista website to clock them in. The website decides whether that is right: it never
// clocks in someone who is already working or who clocked out themselves earlier that day.
// Pure functions (no Electron), so they are unit-tested in tests/autostart.test.mjs.
'use strict';

const LOGIN_FLAG = '--autostart';
// Read by the website (editvista.js, runDesktopAutoClockIn).
const STORAGE_KEY = 'editvista.desktopAutoClockIn';
const EVENT_NAME = 'editvista:desktop-clock-in';
const LOGIN_ITEM_NAME = 'EditVista HR';
// Unlocking after a short break (Win+L for a coffee) does not bring the window up again.
const AWAY_MINUTES = 30;
const REASONS = new Set(['startup', 'wake']);

// Started by Windows at sign-in (the login item passes --autostart).
function isAutostartLaunch(argv = []) {
  return argv.includes(LOGIN_FLAG);
}

// Only the installed app registers itself; the developer copy (npm start / npm run dev) does not.
function shouldRegisterLoginItem({ isPackaged = false, argv = [] } = {}) {
  return false; // Registration is performed only by an explicit startup preference change.
}

function loginItemSettings(execPath, enabled = false) {
  return { openAtLogin: Boolean(enabled), path: String(execPath), args: [LOGIN_FLAG], name: LOGIN_ITEM_NAME };
}

// Laptop opened: woke from sleep, or unlocked after being away long enough.
function openedAfterUnlock(lockedAt, now = Date.now()) {
  const locked = Number(lockedAt);
  return Number.isFinite(locked) && locked > 0 && now - locked >= AWAY_MINUTES * 60000;
}

// Script run in the EditVista page: store the clock-in request and tell the page.
function clockInScript(reason, at = Date.now()) {
  if (!REASONS.has(reason)) throw new Error('Unknown clock-in reason.');
  const value = JSON.stringify({ at: Math.round(Number(at)), reason });
  return `(()=>{try{localStorage.setItem(${JSON.stringify(STORAGE_KEY)},${JSON.stringify(value)});` +
    `window.dispatchEvent(new Event(${JSON.stringify(EVENT_NAME)}));return true;}catch(error){return false;}})()`;
}

module.exports = { LOGIN_FLAG, STORAGE_KEY, EVENT_NAME, LOGIN_ITEM_NAME, AWAY_MINUTES, isAutostartLaunch, shouldRegisterLoginItem, loginItemSettings, openedAfterUnlock, clockInScript };
