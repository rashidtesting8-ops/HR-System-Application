import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createUpdates}=require('../src/updates');
const lastPage=require('../src/last-page');
function fixture(enabled=true){
 const updater=new EventEmitter();let checks=0,installs=0,flushes=0,choice=1;const timers=[],messages=[];
 updater.checkForUpdates=async()=>{checks++;};updater.quitAndInstall=()=>{installs++;};
 const api=createUpdates({updater,enabled,parent:()=>null,dialog:{showMessageBox:async(p,m)=>{messages.push(m);return{response:choice};}},prepareRestart:async()=>{flushes++;},setTimer:fn=>timers.push(fn),setIntervalTimer:fn=>timers.push(fn)});
 return{updater,api,timers,messages,choose:n=>{choice=n;},stats:()=>({checks,installs,flushes})};
}
test('local builds never poll releases; signed builds schedule checks and disallow downgrade/forced quit',async()=>{
 const local=fixture(false);assert.equal(local.timers.length,0);await local.api.check();assert.equal(local.stats().checks,0);
 const live=fixture();assert.equal(live.timers.length,2);assert.equal(live.updater.autoDownload,true);assert.equal(live.updater.autoInstallOnAppQuit,false);assert.equal(live.updater.allowDowngrade,false);
 await live.api.check();await live.api.check();assert.equal(live.stats().checks,1);
 live.updater.emit('error',Error('offline'));await live.api.check();assert.equal(live.stats().checks,2);
});
test('update waits for restart approval and flushes saved storage before installing',async()=>{
 const f=fixture();f.updater.emit('update-downloaded');await new Promise(r=>setImmediate(r));assert.equal(f.stats().installs,0);
 f.choose(0);await f.api.check(true);assert.equal(f.stats().flushes,1);assert.equal(f.stats().installs,1);
});
test('dashboard restoration also handles Netlify clean URLs',()=>{
 const site='https://hrsystem.editvista.com';
 assert.equal(lastPage.resumableUrl(site+'/emp_dashboard_db_only#/attendance',site),site+'/emp_dashboard_db_only#/attendance');
 assert.equal(lastPage.resumableUrl(site+'/superadmin_db_only?secret=discarded',site),site+'/superadmin_db_only');
 assert.equal(lastPage.resumableUrl(site+'/login_secure',site),'');
});
import vm from 'node:vm';
import {readFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
test('the packaged main process actually connects its update menu to the updater',async()=>{
 const userData=mkdtempSync(path.join(tmpdir(),'ev-main-start-'));let menu,checks=0;
 const app=new EventEmitter();Object.assign(app,{isPackaged:true,requestSingleInstanceLock:()=>true,whenReady:()=>Promise.resolve(),setAppUserModelId(){},setLoginItemSettings(){},isReady:()=>true,getVersion:()=> '1.2.0',getPath:()=>userData});
 const contents=()=>Object.assign(new EventEmitter(),{setWindowOpenHandler(){},isLoading:()=>false,getURL:()=> 'https://hrsystem.editvista.com',executeJavaScript:async()=>true});
 class Window extends EventEmitter{constructor(){super();this.webContents=contents();}loadURL(){}isMinimized(){return false;}show(){}focus(){} }
 class Tray{setToolTip(){}setContextMenu(){}on(){} }
 const updater=new EventEmitter();updater.checkForUpdates=async()=>{checks++;updater.emit('update-not-available');};
 const electron={ipcMain:{handle(){}},app,BrowserWindow:Window,Tray,nativeImage:{createFromPath:()=>({resize(){return{};}})},Menu:{setApplicationMenu(){},buildFromTemplate:template=>{if(template.some(m=>m.label==='Help'))menu=template;return template;}},shell:{},session:{defaultSession:{setPermissionRequestHandler(){},setPermissionCheckHandler(){},on(){},flushStorageData(){},cookies:{flushStore:async()=>{}}}},screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:1200,height:900}}]},Notification:{isSupported:()=>false},powerMonitor:new EventEmitter(),dialog:{showMessageBox:async()=>({response:1})}};
 const load=id=>id==='electron'?electron:id==='electron-updater'?{autoUpdater:updater}:id==='../package.json'?{editvistaUpdatePublisher:'Test Publisher'}:id.startsWith('./')?require('../src/'+id.slice(2)):require(id);
 vm.runInNewContext(readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),{require:load,__dirname:path.dirname(new URL('../src/main.js',import.meta.url).pathname),process:{argv:[],env:{},execPath:'app.exe'},console});
 await new Promise(r=>setImmediate(r));
 const check=menu.find(m=>m.label==='Help').submenu.find(m=>m.label==='Check for updates');assert.ok(check);check.click();await new Promise(r=>setImmediate(r));assert.equal(checks,1);
});
