// Staying signed in: the app reopens the last EditVista dashboard page instead of the login page.
// The website keeps the sign-in in the app's own storage and refreshes it itself, so the dashboard opens
// signed in; if the sign-in has ended, the dashboard sends the person to the login page as usual.
// Pure functions (no Electron), so they are unit-tested in tests/last-page.test.mjs.
'use strict';
const fs = require('node:fs');
const nav = require('./navigation');

// Only the portal dashboards and Work Activity are reopened. Login, invitation and payroll set-up
// pages are never remembered, and query strings (which can carry one-time tokens) are dropped.
const RESUMABLE = /^\/(?:[A-Za-z_]+_db_only|work_activity)(?:\.html)?$/i;

function resumableUrl(url, site) {
  if (!nav.isInternal(url, site)) return '';
  const u = new URL(url);
  if (!RESUMABLE.test(u.pathname)) return '';
  return `${u.origin}${u.pathname}${u.hash}`;
}

// The page to open when the app starts.
function startUrl(file, site, fallback) {
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    return resumableUrl(String(saved?.url || ''), site) || fallback;
  } catch {
    return fallback;
  }
}

// Called on every navigation of the main window. A dashboard page is remembered; the login page
// (signing out, or the sign-in ended) forgets it, so the next start opens the login page.
function remember(file, url, site) {
  const page = resumableUrl(url, site);
  try {
    if (page) fs.writeFileSync(file, JSON.stringify({ url: page }));
    else if (nav.isInternal(url, site) && /\/Login_secure(?:\.html)?\/?$/i.test(new URL(url).pathname)) fs.rmSync(file, { force: true });
  } catch { /* the next start opens the login page */ }
  return page;
}

module.exports = { resumableUrl, startUrl, remember };
