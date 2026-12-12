import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {EventEmitter} from 'node:events';
const require=createRequire(import.meta.url),{registerStartup}=require('../src/startup-settings'),{createTrackerLauncher}=require('../src/tracker-launch');
function fixture(extra={}){
 const dir=mkdtempSync(join(tmpdir(),'ev-startup-')),handlers={},changes=[];let state={openAtLogin:false,executableWillLaunchAtLogin:false};
 const app={isPackaged:true,getPath:()=>dir,setLoginItemSettings:value=>{changes.push(value);if(value.name==='EditVista HR')state={openAtLogin:value.openAtLogin,executableWillLaunchAtLogin:value.openAtLogin};},getLoginItemSettings:()=>state,...extra};
 const api=registerStartup({ipcMain:{handle:(name,fn)=>handlers[name]=fn},app,site:'https://hrsystem.editvista.com',nav:require('../src/navigation'),trackerPath:'tracker.exe',execPath:'hr.exe',platform:'win32',argv:[]});
 const frame={url:'https://hrsystem.editvista.com/emp_dashboard_db_only'},event={senderFrame:frame,sender:{mainFrame:frame}};
 return{api,handlers,changes,dir,event,setState:value=>state=value};
}
test('startup is off initially, enabling is explicit, disabling is reversible and restarts respect OS settings',()=>{
 const f=fixture();f.api.initialize();assert.equal(f.api.get().enabled,false);assert.equal(f.changes.filter(x=>x.openAtLogin).length,0);
 assert.equal(f.handlers['editvista:startup-set'](f.event,true).enabled,true);
 assert.equal(JSON.parse(readFileSync(join(f.dir,'startup-preference.json'))).enabled,true);
 const count=f.changes.length;f.setState({openAtLogin:true,executableWillLaunchAtLogin:false});f.api.initialize();assert.equal(f.changes.length,count,'does not re-enable an OS-disabled entry');assert.equal(f.api.get().enabled,false);
 assert.equal(f.handlers['editvista:startup-set'](f.event,false).enabled,false);assert.equal(f.changes.at(-1).name,'EditVistaWorkTracker');assert.equal(f.changes.at(-1).openAtLogin,false);
});
test('startup IPC rejects child frames, external pages, non-booleans and developer builds',()=>{
 const f=fixture();assert.throws(()=>f.handlers['editvista:startup-set']({...f.event,senderFrame:{url:f.event.senderFrame.url}},true),/unavailable/);
 f.event.senderFrame.url='https://attacker.test';assert.throws(()=>f.handlers['editvista:startup-get'](f.event),/unavailable/);
 assert.throws(()=>f.api.set('true'),/enabled or disabled/);const local=fixture({isPackaged:false});local.api.initialize();assert.deepEqual(local.api.get(),{available:false,enabled:false});assert.throws(()=>local.api.set(true),/installed Windows/);assert.equal(local.changes.length,0);
});
test('Windows policy blocking startup is reported rather than claiming the setting is enabled',()=>{
 const f=fixture({setLoginItemSettings(){},getLoginItemSettings:()=>({openAtLogin:true,executableWillLaunchAtLogin:false})});assert.deepEqual(f.api.set(true),{available:true,enabled:false,blocked:true});
});
test('automatic tracker launch uses a fixed executable, background argument and no shell or credentials',()=>{
 let received;const launch=createTrackerLauncher({executable:'tracker.exe',exists:()=>true,spawn:(...args)=>{received=args;const child=new EventEmitter();child.unref=()=>{};return child;},onError:()=>assert.fail('unexpected error')});assert.equal(launch({quiet:true}),true);assert.deepEqual(received,['tracker.exe',['--background'],{detached:true,stdio:'ignore',windowsHide:true}]);
 let errors=0;const missing=createTrackerLauncher({executable:'tracker.exe',exists:()=>false,spawn:()=>assert.fail('missing binary must not run'),onError:()=>errors++});assert.equal(missing({quiet:true}),false);assert.equal(errors,0);missing();assert.equal(errors,1);
});
