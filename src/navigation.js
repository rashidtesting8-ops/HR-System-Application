// Which addresses the app opens itself and which go to the person's normal browser.
// Pure functions (no Electron), so they are unit-tested in tests/navigation.test.mjs.
'use strict';

const DEFAULT_SITE = 'https://hrsystem.editvista.com';
const LOCAL_SITE = 'http://127.0.0.1:4500';

// The website the app shows: the live site, the local copy (--local), or EDITVISTA_URL.
function siteUrl(argv = [], env = {}) {
  const fromEnv = String(env.EDITVISTA_URL || '').trim();
  if (fromEnv) {
    const u = new URL(fromEnv);
    if (!['https:', 'http:'].includes(u.protocol)) throw new Error('EDITVISTA_URL must be an http(s) address.');
    if (u.protocol === 'http:' && !isLoopback(u.hostname)) throw new Error('Only the local copy may use http; use https for any other site.');
    return u.origin;
  }
  return argv.includes('--local') ? LOCAL_SITE : DEFAULT_SITE;
}

function isLoopback(hostname) {
  return ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(String(hostname).toLowerCase());
}

function parse(url) {
  try { return new URL(url); } catch { return null; }
}

// A page of the EditVista website itself.
function isInternal(url, site) {
  const u = parse(url), s = parse(site);
  return Boolean(u && s && u.origin === s.origin);
}

// The app's own offline screen.
function isOfflinePage(url) {
  const u = parse(url);
  return Boolean(u && u.protocol === 'file:' && /\/offline\.html$/i.test(u.pathname));
}

// Addresses that may be handed to the normal browser or mail program.
function isExternalAllowed(url) {
  const u = parse(url);
  return Boolean(u && ['https:', 'http:', 'mailto:'].includes(u.protocol));
}

// What to do when the website navigates the main window.
function decideNavigation(url, site) {
  if (isInternal(url, site) || isOfflinePage(url)) return 'allow';
  if (isExternalAllowed(url)) return 'external';
  return 'block';
}

// What to do when the website opens a new window (target=_blank, window.open).
// Its own pages and its in-memory files (blob: salary slips and CSV previews) open in an app window.
function decideNewWindow(url, site) {
  const u = parse(url);
  if (!u) return 'block';
  if (u.protocol === 'blob:') return isInternal(url.slice(5), site) ? 'app' : 'block';
  if (isInternal(url, site)) return 'app';
  if (isExternalAllowed(url)) return 'external';
  return 'block';
}

// Browser permissions the website may use; everything else (camera, microphone, location...) is refused.
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen', 'notifications']);
function permissionAllowed(permission, requestingUrl, site) {
  return ALLOWED_PERMISSIONS.has(permission) && isInternal(requestingUrl, site);
}

module.exports = { DEFAULT_SITE, LOCAL_SITE, siteUrl, isLoopback, isInternal, isOfflinePage, isExternalAllowed, decideNavigation, decideNewWindow, permissionAllowed };
