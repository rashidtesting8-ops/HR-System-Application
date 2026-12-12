'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const source=process.argv[2];
if(!source)throw new Error('Pass the reviewed HR source folder.');
const release=path.resolve(source,'integrations/work-activity/release'),zip=path.join(release,'EditVistaWorkTracker-Windows.zip');
const manifest=JSON.parse(fs.readFileSync(path.join(release,'package-manifest.json'),'utf8'));
const hash=crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
if(hash!==manifest['EditVistaWorkTracker-Windows.zip'])throw new Error('Tracker package does not match its reviewed hash.');
const base=path.resolve(__dirname,'../build'),target=path.join(base,'tracker');
if(fs.realpathSync(base)!==base||path.relative(base,target)!=='tracker'||(fs.existsSync(target)&&fs.lstatSync(target).isSymbolicLink()))throw new Error('Unsafe staging directory.');
fs.rmSync(target,{recursive:true,force:true});fs.mkdirSync(target);
// Fixed command; paths travel only as process environment values. No policy changes,
// string-built commands, or third-party archive extraction package are required.
const command=`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root=[IO.Path]::GetFullPath($env:EDITVISTA_TRACKER_STAGE).TrimEnd('\\')+'\\'
$archive=[IO.Compression.ZipFile]::OpenRead($env:EDITVISTA_TRACKER_ZIP)
try {
 foreach($entry in $archive.Entries) {
  $destination=[IO.Path]::GetFullPath((Join-Path $root $entry.FullName))
  if(-not $destination.StartsWith($root,[StringComparison]::OrdinalIgnoreCase)){throw 'Unsafe archive path'}
  if(($entry.ExternalAttributes -band -268435456) -eq -1610612736){throw 'Archive links are not allowed'}
 }
 foreach($entry in $archive.Entries) {
  $destination=[IO.Path]::GetFullPath((Join-Path $root $entry.FullName))
  if($entry.Name -eq ''){[IO.Directory]::CreateDirectory($destination)|Out-Null;continue}
  [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($destination))|Out-Null
  [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$destination,$false)
 }
} finally {$archive.Dispose()}
`;
execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{stdio:'inherit',env:{...process.env,EDITVISTA_TRACKER_ZIP:zip,EDITVISTA_TRACKER_STAGE:target}});
for(const file of ['EditVistaWorkTracker.exe','tracker-config.json','install.ps1','uninstall.ps1'])if(!fs.existsSync(path.join(target,file)))throw new Error('Missing tracker file: '+file);
fs.writeFileSync(path.join(base,'tracker-manifest.json'),JSON.stringify({version:manifest.version,sha256:hash},null,2)+'\n');
console.log('Prepared reviewed Work Tracker '+(manifest.version||'bundled')+'. Nothing installed or started.');
