// Unit tests for the app's address rules and window memory. No Electron needed: `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const nav=require('../src/navigation.js'),ws=require('../src/window-state.js');
const SITE='https://hrsystem.editvista.com';

test('the app shows the live site by default, the local copy with --local, or EDITVISTA_URL',()=>{
  assert.equal(nav.siteUrl([],{}),SITE);
  assert.equal(nav.siteUrl(['electron','.','--local'],{}),'http://127.0.0.1:4500');
  assert.equal(nav.siteUrl([],{EDITVISTA_URL:'https://staging.example.com/path'}),'https://staging.example.com');
  assert.throws(()=>nav.siteUrl([],{EDITVISTA_URL:'http://example.com'}),/https/);
  assert.throws(()=>nav.siteUrl([],{EDITVISTA_URL:'file:///C:/x'}),/http/);
});

test('website pages open in the app; other sites go to the normal browser; anything else is blocked',()=>{
  assert.equal(nav.decideNavigation(`${SITE}/HR_Admin_db_only.html#/team-dashboard`,SITE),'allow');
  assert.equal(nav.decideNavigation(`${SITE}/work_activity.html`,SITE),'allow');
  assert.equal(nav.decideNavigation('file:///C:/Program%20Files/EditVista%20HR/resources/app.asar/src/offline.html?target=x',SITE),'allow');
  assert.equal(nav.decideNavigation('https://docs.google.com/x',SITE),'external');
  assert.equal(nav.decideNavigation('https://hrsystem.editvista.com.evil.example/x',SITE),'external','look-alike hosts are not the site');
  assert.equal(nav.decideNavigation('mailto:someone@example.com',SITE),'external');
  assert.equal(nav.decideNavigation('file:///C:/Windows/system32/calc.exe',SITE),'block');
  assert.equal(nav.decideNavigation('javascript:alert(1)',SITE),'block');
});

test('new windows: site pages and its in-memory files (salary slips, CSV) open in the app; others go to the browser',()=>{
  assert.equal(nav.decideNewWindow(`${SITE}/payroll_setup.html#token=x`,SITE),'app');
  assert.equal(nav.decideNewWindow(`blob:${SITE}/0b6c8a3e-1111-4111-8111-111111111111`,SITE),'app');
  assert.equal(nav.decideNewWindow('blob:https://other.example/0b6c',SITE),'block');
  assert.equal(nav.decideNewWindow('https://figma.com/file/x',SITE),'external');
  assert.equal(nav.decideNewWindow('ms-settings:privacy',SITE),'block');
  assert.equal(nav.decideNewWindow('not a url',SITE),'block');
});

test('only clipboard copy, full screen and notifications are allowed, and only for the website',()=>{
  for(const p of ['clipboard-sanitized-write','fullscreen','notifications'])assert.equal(nav.permissionAllowed(p,`${SITE}/x`,SITE),true,p);
  for(const p of ['media','geolocation','openExternal','hid','serial','usb'])assert.equal(nav.permissionAllowed(p,`${SITE}/x`,SITE),false,p);
  assert.equal(nav.permissionAllowed('notifications','https://other.example',SITE),false);
});

test('window size and position are remembered, sanity-checked, and dropped when the screen is gone',()=>{
  const dir=mkdtempSync(join(tmpdir(),'evhr-')),file=join(dir,'w.json');
  assert.deepEqual(ws.load(file),ws.DEFAULTS,'no file yet');
  ws.save(file,{x:100,y:80,width:1200,height:700},true);
  assert.deepEqual(ws.load(file),{width:1200,height:700,x:100,y:80,maximized:true});
  writeFileSync(file,JSON.stringify({width:50,height:'x',x:5,y:5}));assert.equal(ws.load(file).width,ws.DEFAULTS.width,'too small is ignored');
  writeFileSync(file,'not json');assert.deepEqual(ws.load(file),ws.DEFAULTS);
  const screens=[{x:0,y:0,width:1920,height:1040}];
  assert.equal(ws.onScreen({width:1200,height:700,x:100,y:80},screens).x,100);
  assert.equal('x' in ws.onScreen({width:1200,height:700,x:5000,y:80},screens),false,'off-screen position is dropped');
});

test('downloads get a safe file name and never overwrite an existing file',()=>{
  const dl=require('../src/downloads.js');
  assert.equal(dl.safeName('salary-2026-11-Ali.pdf'),'salary-2026-11-Ali.pdf');
  assert.equal(dl.safeName('..\\..\\Windows\\evil.exe'),'.._.._Windows_evil.exe','no folder escape');
  assert.equal(dl.safeName('CON.csv'),'_CON.csv');assert.equal(dl.safeName('report. '),'report');assert.equal(dl.safeName(''),'download');
  const taken=new Set([join('D','slip.pdf'),join('D','slip (1).pdf')]);
  assert.equal(dl.uniquePath('D','slip.pdf',p=>taken.has(p)),join('D','slip (2).pdf'));
  assert.equal(dl.uniquePath('D','new.csv',p=>taken.has(p)),join('D','new.csv'));
});

test('the main process keeps the website isolated from the computer',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(main,/contextIsolation: true/);assert.match(main,/sandbox: true/);assert.match(main,/nodeIntegration: false/);
  assert.doesNotMatch(main,/nodeIntegration: true|contextIsolation: false|sandbox: false/);
  const preload=readFileSync(new URL('../src/preload.js',import.meta.url),'utf8');
  assert.match(preload,/editvista:desktop-info/);
  assert.doesNotMatch(preload,/sendSync|readFile|writeFile|shell|exec/);
  assert.match(main,/requestSingleInstanceLock/);assert.match(main,/setWindowOpenHandler/);assert.match(main,/will-navigate/);
  const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
  assert.equal(pkg.main,'src/main.js');assert.ok(pkg.build.files.includes('src/**'));
});
