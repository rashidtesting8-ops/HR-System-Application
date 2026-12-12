'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async context=>{
 const exe=path.join(context.appOutDir,'resources','work-tracker','EditVistaWorkTracker.exe');
 if(!fs.existsSync(exe))throw new Error('Prepare the reviewed Work Tracker payload before building.');
 // The same certificate signs both executables; forceCodeSigning makes release failure fatal.
 if(process.env.EDITVISTA_REQUIRE_SIGNING==='1')await context.packager.sign(exe);
};
