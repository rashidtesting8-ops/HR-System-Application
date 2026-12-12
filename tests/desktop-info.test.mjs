import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{installationId,registerDesktopInfo}=require('../src/desktop-info');
test('installation identifier survives app restarts without collecting hardware identifiers',()=>{
 const directory=mkdtempSync(join(tmpdir(),'ev-device-'));const first=installationId(directory);assert.match(first,/^[0-9a-f-]{36}$/);assert.equal(installationId(directory),first);assert.notEqual(installationId(mkdtempSync(join(tmpdir(),'ev-device-'))),first);
});
test('only top-level HR pages can read desktop metadata; frames and external pages are refused',()=>{
 let handler;const root=mkdtempSync(join(tmpdir(),'ev-info-'));
 registerDesktopInfo({ipcMain:{handle:(name,fn)=>{assert.equal(name,'editvista:desktop-info');handler=fn;}},app:{getPath:()=>root,getVersion:()=> '1.2.0',isPackaged:true},site:'https://hrsystem.editvista.com',nav:require('../src/navigation')});
 const frame={url:'https://hrsystem.editvista.com/emp_dashboard_db_only'};const event={senderFrame:frame,sender:{mainFrame:frame}};
 const info=handler(event);assert.equal(info.version,'1.2.0');assert.equal(info.packaged,true);assert.deepEqual(Object.keys(info).sort(),['installationId','packaged','platform','version']);
 assert.throws(()=>handler({...event,senderFrame:{url:frame.url}}),/unavailable/);frame.url='https://attacker.test/';assert.throws(()=>handler(event),/unavailable/);
});
