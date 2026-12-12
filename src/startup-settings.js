'use strict';
const fs=require('node:fs'),path=require('node:path');
const {loginItemSettings}=require('./autostart');
function registerStartup({ipcMain,app,site,nav,trackerPath,execPath=process.execPath,platform=process.platform,argv=process.argv}){
 const available=platform==='win32'&&app.isPackaged&&!argv.includes('--local')&&!argv.includes('--devtools');
 const file=path.join(app.getPath('userData'),'startup-preference.json');
 const authorize=event=>{if(!event.senderFrame||event.senderFrame!==event.sender.mainFrame||!nav.isInternal(event.senderFrame.url,site))throw Error('Startup settings are unavailable here.');};
 const save=enabled=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify({enabled}),{mode:0o600});};
 const apply=enabled=>{
  app.setLoginItemSettings(loginItemSettings(execPath,enabled));
  // HR starts the tracker itself; remove the old independent default startup entry.
  if(trackerPath)app.setLoginItemSettings({openAtLogin:false,path:trackerPath,args:[],name:'EditVistaWorkTracker'});
 };
 function initialize(){if(!available)return;let valid=false;try{valid=typeof JSON.parse(fs.readFileSync(file,'utf8')).enabled==='boolean';}catch(_){}if(!valid){apply(false);save(false);}}
 function get(){if(!available)return{available:false,enabled:false};const state=app.getLoginItemSettings({path:execPath,args:['--autostart']});return{available:true,enabled:Boolean(state.openAtLogin&&state.executableWillLaunchAtLogin!==false)};}
 function set(enabled){if(typeof enabled!=='boolean')throw Error('Choose enabled or disabled.');if(!available)throw Error('Use the installed Windows app to change startup settings.');apply(enabled);save(enabled);const state=get();return{...state,blocked:enabled&&!state.enabled};}
 ipcMain.handle('editvista:startup-get',event=>{authorize(event);return get();});
 ipcMain.handle('editvista:startup-set',(event,enabled)=>{authorize(event);return set(enabled);});
 return{initialize,get,set};
}
module.exports={registerStartup};
