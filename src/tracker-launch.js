'use strict';
function createTrackerLauncher({executable,exists,spawn,onError}){
 let lastLaunch=0;
 return function launch({quiet=false}={}){
  if(!exists(executable)){if(!quiet)onError('Work Tracker is not installed. Install the latest EditVista HR package.');return false;}
  if(Date.now()-lastLaunch<5000)return true;
  try{const child=spawn(executable,quiet?['--background']:[],{detached:true,stdio:'ignore',windowsHide:true});lastLaunch=Date.now();child.on('error',()=>{lastLaunch=0;if(!quiet)onError('Work Tracker could not be opened.');});child.unref();return true;}catch(_){lastLaunch=0;if(!quiet)onError('Work Tracker could not be opened.');return false;}
 };
}
module.exports={createTrackerLauncher};
