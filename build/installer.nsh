; One per-user installer. Existing tracker pairing/consent data is preserved.
!macro customInstall
 nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File "$INSTDIR\resources\work-tracker\install.ps1" -Quiet -NoAutostart'
 Pop $0
 ${If} $0 != 0
  MessageBox MB_OK|MB_ICONSTOP "Work Tracker could not be installed. Re-run this installer or contact HR."
  Abort
 ${EndIf}
!macroend
!macro customUnInstall
 ${ifNot} ${isUpdated}
  nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File "$INSTDIR\resources\remove-tracker.ps1"'
  Pop $0
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "EditVista HR"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "EditVista HR"
 ${endIf}
!macroend
