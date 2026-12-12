'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
function installationId(directory){
 const file=path.join(directory,'desktop-installation.json');
 try{const saved=JSON.parse(fs.readFileSync(file,'utf8')).id;if(/^[0-9a-f-]{36}$/i.test(saved))return saved;}catch(_){}
 const id=randomUUID();fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(file,JSON.stringify({id}),{mode:0o600});return id;
}
function registerDesktopInfo({ipcMain,app,site,nav}){
 ipcMain.handle('editvista:desktop-info',event=>{
  if(!event.senderFrame||event.senderFrame!==event.sender.mainFrame||!nav.isInternal(event.senderFrame.url,site))throw new Error('Desktop information is unavailable here.');
  return {installationId:installationId(app.getPath('userData')),version:app.getVersion(),platform:process.platform,packaged:app.isPackaged};
 });
}
module.exports={installationId,registerDesktopInfo};

