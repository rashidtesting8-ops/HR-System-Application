'use strict';
// No remote renderer access: update decisions stay in the Electron main process.
function createUpdates({updater,enabled,dialog,parent,prepareRestart,setTimer=setTimeout,setIntervalTimer=setInterval}) {
 let busy=false,ready=false,manual=false;
 updater.autoDownload=true;updater.autoInstallOnAppQuit=false;updater.allowPrerelease=false;updater.allowDowngrade=false;
 const message=(text)=>dialog.showMessageBox(parent(),{type:'info',title:'EditVista HR updates',message:text});
 updater.on('error',()=>{busy=false;if(manual)void message('Could not check for updates. Please try again later.');manual=false;});
 updater.on('update-not-available',()=>{busy=false;if(manual)void message('You have the latest version of EditVista HR.');manual=false;});
 updater.on('update-downloaded',()=>{busy=false;ready=true;manual=false;void install();});
 async function install(){
  if(!ready)return;
  const result=await dialog.showMessageBox(parent(),{type:'info',title:'EditVista HR update ready',message:'An update is ready to install.',detail:'Save your work before restarting. Your sign-in and tracker connection will be kept.',buttons:['Restart and install','Later'],defaultId:1,cancelId:1});
  if(result.response===0){await prepareRestart();updater.quitAndInstall(false,true);}
 }
 async function check(user=false){
  if(!enabled){if(user)await message('Automatic updates are available in signed release builds.');return;}
  if(ready)return install();
  if(busy){if(user)await message('An update is already being checked or downloaded.');return;}
  busy=true;manual=user;
  try{await updater.checkForUpdates();}catch(_){busy=false;if(manual)await message('Could not check for updates. Please try again later.');manual=false;}
 }
 if(enabled){const first=setTimer(()=>void check(),15000);first?.unref?.();const repeat=setIntervalTimer(()=>void check(),6*60*60*1000);repeat?.unref?.();}
 return {check};
}
module.exports={createUpdates};
