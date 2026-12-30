Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "LessonLeaf Beta"
OutFile "LessonLeafBeta-0.14.0-Windows-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\LessonLeafBeta"
SetCompressor /SOLID lzma
ManifestDPIAware true
VIProductVersion "0.14.0.0"
VIAddVersionKey "ProductName" "LessonLeaf Beta"
VIAddVersionKey "FileDescription" "LessonLeafBeta setup"
VIAddVersionKey "FileVersion" "0.14.0"
VIAddVersionKey "LegalCopyright" "LessonLeaf Beta"
!define MUI_ICON "app.ico"
!define MUI_UNICON "app.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Install LessonLeaf Beta"
!define MUI_WELCOMEPAGE_TEXT "Setup adds your library and the offline A/L syllabus to the Start menu for this Windows account.$\r$\n$\r$\nYour library opens in an Edge or Chrome app window, or your default browser. Use your usual Google account to sync."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\LessonLeafBeta.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "This version needs 64-bit Windows."
    Abort
  ${EndIf}
FunctionEnd
!define Unkey "Software\Microsoft\Windows\CurrentVersion\Uninstall\LessonLeafBeta"
Section "LessonLeaf Beta"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File "LessonLeafBeta.exe"
  File "Syllabus.html"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateDirectory "$SMPROGRAMS\LessonLeafBeta"
  CreateShortcut "$SMPROGRAMS\LessonLeafBeta\LessonLeaf Beta.lnk" "$INSTDIR\LessonLeafBeta.exe"
  CreateShortcut "$SMPROGRAMS\LessonLeafBeta\LessonLeafBeta Syllabus.lnk" "$INSTDIR\Syllabus.html" "" "$INSTDIR\LessonLeafBeta.exe"
  CreateShortcut "$SMPROGRAMS\LessonLeafBeta\Resume lesson.lnk" "$INSTDIR\LessonLeafBeta.exe" "--resume"
  CreateShortcut "$SMPROGRAMS\LessonLeafBeta\Add recording.lnk" "$INSTDIR\LessonLeafBeta.exe" "--add"
  CreateShortcut "$SMPROGRAMS\LessonLeafBeta\Focus timer.lnk" "$INSTDIR\LessonLeafBeta.exe" "--focus"
  CreateShortcut "$SMPROGRAMS\LessonLeafBeta\Find recordings.lnk" "$INSTDIR\LessonLeafBeta.exe" "--find"
  WriteRegStr HKCU "${Unkey}" "DisplayName" "LessonLeaf Beta"
  WriteRegStr HKCU "${Unkey}" "DisplayVersion" "0.14.0"
  WriteRegStr HKCU "${Unkey}" "Publisher" "LessonLeaf Beta"
  WriteRegStr HKCU "${Unkey}" "DisplayIcon" "$INSTDIR\LessonLeafBeta.exe"
  WriteRegStr HKCU "${Unkey}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${Unkey}" "NoModify" 1
  WriteRegDWORD HKCU "${Unkey}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  Delete "$SMPROGRAMS\LessonLeafBeta\LessonLeaf Beta.lnk"
  Delete "$SMPROGRAMS\LessonLeafBeta\LessonLeafBeta Syllabus.lnk"
  Delete "$SMPROGRAMS\LessonLeafBeta\Resume lesson.lnk"
  Delete "$SMPROGRAMS\LessonLeafBeta\Add recording.lnk"
  Delete "$SMPROGRAMS\LessonLeafBeta\Focus timer.lnk"
  Delete "$SMPROGRAMS\LessonLeafBeta\Find recordings.lnk"
  RMDir "$SMPROGRAMS\LessonLeafBeta"
  Delete "$INSTDIR\LessonLeafBeta.exe"
  Delete "$INSTDIR\Syllabus.html"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${Unkey}"
SectionEnd
