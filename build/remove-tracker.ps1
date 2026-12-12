$ErrorActionPreference='Stop'
# Run only during a complete user-requested uninstall, never during an update.
$installDirectory=Join-Path $env:LOCALAPPDATA 'EditVista\WorkTracker\app'
Get-Process -Name 'EditVistaWorkTracker' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq (Join-Path $installDirectory 'EditVistaWorkTracker.exe') } | Stop-Process -Force
foreach($browserKey in @('Google\Chrome','Microsoft\Edge')) {
 $key="HKCU:\Software\$browserKey\NativeMessagingHosts\com.editvista.worktracker"
 if(Test-Path -LiteralPath $key){Remove-Item -LiteralPath $key}
}
Remove-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name EditVistaWorkTracker -ErrorAction SilentlyContinue
$shortcut=Join-Path ([Environment]::GetFolderPath('Programs')) 'EditVista Work Tracker.lnk'
if(Test-Path -LiteralPath $shortcut){Remove-Item -LiteralPath $shortcut}
# Pairing data and queued reports are retained for recovery. No HR records are deleted.
