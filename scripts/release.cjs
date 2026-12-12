'use strict';
const {execFileSync}=require('node:child_process');
if(!process.env.EDITVISTA_PUBLISHER_NAME||!process.env.CSC_LINK||!process.env.CSC_KEY_PASSWORD)throw new Error('Release requires EDITVISTA_PUBLISHER_NAME, CSC_LINK and CSC_KEY_PASSWORD. Store credentials in CI secrets.');
execFileSync(process.execPath,[require.resolve('electron-builder/cli.js'),'--config','electron-builder.config.cjs','--win','nsis','--publish','always'],{stdio:'inherit',env:{...process.env,EDITVISTA_REQUIRE_SIGNING:'1'}});
