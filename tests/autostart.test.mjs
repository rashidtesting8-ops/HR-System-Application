// Start with Windows, laptop wake and the clock-in request handed to the website. No Electron needed: `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const autostart=require('../src/autostart.js');

test('startup is opt-in and only an explicit enabled value registers the login item',()=>{
  assert.equal(autostart.shouldRegisterLoginItem({isPackaged:true,argv:['app.exe']}),false);
  assert.equal(autostart.shouldRegisterLoginItem({isPackaged:false,argv:['electron','.']}),false,'npm start / npm run dev');
  assert.equal(autostart.shouldRegisterLoginItem({isPackaged:true,argv:['app.exe','--local']}),false);
  assert.equal(autostart.shouldRegisterLoginItem({isPackaged:true,argv:['app.exe','--no-autostart']}),false);
  assert.deepEqual(autostart.loginItemSettings('C:\Apps\EditVista HR.exe',true),{openAtLogin:true,path:'C:\Apps\EditVista HR.exe',args:['--autostart'],name:'EditVista HR'});
  assert.equal(autostart.loginItemSettings('app.exe').openAtLogin,false);
  assert.equal(autostart.isAutostartLaunch(['app.exe','--autostart']),true);
  assert.equal(autostart.isAutostartLaunch(['app.exe']),false);
});

test('unlocking counts as opening the laptop only after 30 minutes away',()=>{
  const now=Date.parse('2026-12-04T09:00:00Z');
  assert.equal(autostart.openedAfterUnlock(now-31*60000,now),true);
  assert.equal(autostart.openedAfterUnlock(now-5*60000,now),false,'short break');
  assert.equal(autostart.openedAfterUnlock(0,now),false,'never locked');
});

test('the page script stores exactly the request the website reads and tells the page',()=>{
  const store=new Map(),events=[];
  const window={dispatchEvent:event=>events.push(event.type)};
  const localStorage={setItem:(key,value)=>store.set(key,value)};
  const at=Date.parse('2026-12-04T04:00:00Z');
  const stored=vm.runInNewContext(autostart.clockInScript('wake',at),{window,localStorage,Event:class{constructor(type){this.type=type;}}});
  assert.equal(stored,true);
  assert.deepEqual(JSON.parse(store.get('editvista.desktopAutoClockIn')),{at,reason:'wake'});
  assert.deepEqual(events,['editvista:desktop-clock-in']);
  assert.throws(()=>autostart.clockInScript('"});alert(1);//'),/Unknown clock-in reason/);
  const failing=vm.runInNewContext(autostart.clockInScript('startup',at),{window,localStorage:{setItem(){throw new Error('blocked');}},Event:class{}});
  assert.equal(failing,false);
});

test('the main process wires start-up, wake, unlock and the tray',async()=>{
  const {readFileSync}=await import('node:fs');
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  for(const part of ["startupSettings.initialize()","requestClockIn('startup')","powerMonitor.on('resume'","powerMonitor.on('unlock-screen'","new Tray(","did-finish-load', deliverClockIn","nav.isInternal(contents.getURL(), SITE)"])
    assert.ok(main.includes(part),part);
  const nsis=readFileSync(new URL('../build/installer.nsh',import.meta.url),'utf8');
  assert.ok(nsis.includes(String.raw`DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "EditVista HR"`));
});
