'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const REPO='rashidtesting8-ops/HR-System-Application';
function compare(a,b){const x=String(a).replace(/^v/,'').split('.').map(Number),y=String(b).replace(/^v/,'').split('.').map(Number);for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i]?1:-1;}return 0;}
function releaseInfo(data,current){
 const version=String(data.tag_name||'').replace(/^v/,'');if(data.draft||data.prerelease||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid update release.');
 if(compare(version,current)<=0)return null;
 const asset=data.assets?.find(a=>a.name==='EditVista-HR-Setup.exe'&&a.state==='uploaded');const expected='https://github.com/'+REPO+'/releases/download/'+data.tag_name+'/EditVista-HR-Setup.exe';
 if(!asset||asset.browser_download_url!==expected||!/^sha256:[0-9a-f]{64}$/i.test(asset.digest||'')||!Number.isInteger(asset.size)||asset.size<1||asset.size>300*1024*1024)throw Error('Update verification information is missing.');
 return{version,url:expected,size:asset.size,hash:asset.digest.slice(7).toLowerCase()};
}
function trusted(url){const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(u.hostname);}
async function download(update,directory,fetcher=fetch){
 fs.mkdirSync(directory,{recursive:true});const file=path.join(directory,'EditVista-HR-'+update.version+'-'+crypto.randomUUID()+'.exe');let url=update.url,res;
 for(let i=0;i<6;i++){if(!trusted(url))throw Error('Untrusted update location.');res=await fetcher(url,{redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(300000)});if([301,302,303,307,308].includes(res.status)){const next=res.headers.get('location');await res.body?.cancel();url=new URL(next,url).href;continue;}break;}
 if(!res?.ok||!res.body)throw Error('Update download failed.');
 const handle=await fs.promises.open(file,'wx',0o600),hash=crypto.createHash('sha256');let bytes=0,success=false;
 try{for await(const chunk of res.body){bytes+=chunk.length;if(bytes>update.size)throw Error('Unexpected update size.');hash.update(chunk);let offset=0;while(offset<chunk.length){const written=await handle.write(chunk,offset,chunk.length-offset);if(!written.bytesWritten)throw Error("Update file could not be written.");offset+=written.bytesWritten;}}if(bytes!==update.size||hash.digest('hex')!==update.hash)throw Error('Update checksum verification failed.');success=true;return file;}
 finally{await handle.close();if(!success)await fs.promises.unlink(file).catch(()=>{});}
}
function createManualUpdates({version,directory,dialog,parent,fetcher=fetch,downloadFile=download,launchInstaller,prepareRestart,quit}){
 let busy=false;
 async function check(){if(busy)return;busy=true;const show=options=>dialog.showMessageBox(parent(),{type:'info',title:'EditVista HR updates',...options});
 try{const response=await fetcher('https://api.github.com/repos/'+REPO+'/releases/latest',{headers:{Accept:'application/vnd.github+json'},credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Release check failed.');const update=releaseInfo(await response.json(),version);
 if(!update){await show({message:'EditVista HR '+version+' is up to date.'});return;}
 const answer=await show({message:'EditVista HR '+update.version+' is available.',detail:'This updates HR and Work Tracker together. Your sign-in and tracker pairing are kept.',buttons:['Update now','Later'],defaultId:1,cancelId:1});if(answer.response!==0)return;
 const file=await downloadFile(update,directory,fetcher);
 const install=await show({message:'Update verified. Restart and install?',detail:'Save your work first. Windows may ask you to approve this unsigned installer.',buttons:['Restart and install','Later'],defaultId:1,cancelId:1});if(install.response!==0)return;
 await launchInstaller(file);await prepareRestart();quit();
 }catch(_){await show({type:'error',message:'The update could not be completed. Please check your connection and try again.'});}finally{busy=false;}}
 return{check};
}
module.exports={compare,releaseInfo,trusted,download,createManualUpdates};
