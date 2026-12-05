// Staying signed in: which page the app reopens at start. No Electron needed: `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const lastPage = require('../src/last-page.js');

const SITE = 'https://hrsystem.editvista.com';
const LOGIN = `${SITE}/Login_secure.html`;

test('only dashboards and Work Activity are reopened, without query strings', () => {
  assert.equal(lastPage.resumableUrl(`${SITE}/emp_dashboard_db_only.html#/attendance`, SITE), `${SITE}/emp_dashboard_db_only.html#/attendance`);
  assert.equal(lastPage.resumableUrl(`${SITE}/Superadmin_db_only.html?x=1#/daily-eod`, SITE), `${SITE}/Superadmin_db_only.html#/daily-eod`);
  assert.equal(lastPage.resumableUrl(`${SITE}/work_activity.html`, SITE), `${SITE}/work_activity.html`);
  for (const page of [LOGIN, `${SITE}/set_password.html?token=abc`, `${SITE}/payroll_setup.html`, 'https://evil.example/emp_dashboard_db_only.html', 'file:///C:/offline.html'])
    assert.equal(lastPage.resumableUrl(page, SITE), '', page);
});

test('the app opens the last dashboard, and the login page after signing out', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'ev-last-page-')), 'last-page.json');
  assert.equal(lastPage.startUrl(file, SITE, LOGIN), LOGIN, 'first start');
  lastPage.remember(file, `${SITE}/Manager_Dashboard_db_only.html#/manager/day-end-reports`, SITE);
  assert.equal(lastPage.startUrl(file, SITE, LOGIN), `${SITE}/Manager_Dashboard_db_only.html#/manager/day-end-reports`);
  lastPage.remember(file, 'https://elsewhere.example/', SITE);
  assert.ok(existsSync(file), 'other sites change nothing');
  lastPage.remember(file, `${SITE}/Login_secure.html?workspace=employee`, SITE);
  assert.ok(!existsSync(file), 'signing out forgets the page');
  assert.equal(lastPage.startUrl(file, SITE, LOGIN), LOGIN);
  writeFileSync(file, JSON.stringify({ url: `${SITE}/set_password.html?token=abc` }));
  assert.equal(lastPage.startUrl(file, SITE, LOGIN), LOGIN, 'a tampered file never opens a token page');
  writeFileSync(file, '{not json');
  assert.equal(lastPage.startUrl(file, SITE, LOGIN), LOGIN);
  assert.ok(!readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').includes('mainWindow.loadURL(START)'), 'main window starts from the remembered page');
});
