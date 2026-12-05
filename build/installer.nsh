; Uninstalling EditVista HR also removes its "start with Windows" entry (written by the app at first start).
; Updates run the old uninstaller too; they keep the entry so the app still starts at the next sign-in.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "EditVista HR"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "EditVista HR"
  ${endIf}
!macroend
