Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "LessonLeaf"
OutFile "LessonLeaf-0.5.0-Windows-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\LessonLeaf"
SetCompressor /SOLID lzma
ManifestDPIAware true
VIProductVersion "0.5.0.0"
VIAddVersionKey "ProductName" "LessonLeaf"
VIAddVersionKey "FileDescription" "LessonLeaf setup"
VIAddVersionKey "FileVersion" "0.5.0"
VIAddVersionKey "LegalCopyright" "LessonLeaf"
!define MUI_ICON "app.ico"
!define MUI_UNICON "app.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Install LessonLeaf"
!define MUI_WELCOMEPAGE_TEXT "Setup adds your library and the offline A/L syllabus to the Start menu for this Windows account.$\r$\n$\r$\nYour library opens in an Edge or Chrome app window, or your default browser. Use your usual ChatGPT account to sync."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\LessonLeaf.exe"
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
!define Unkey "Software\Microsoft\Windows\CurrentVersion\Uninstall\LessonLeaf"
Section "LessonLeaf"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File "LessonLeaf.exe"
  File "Syllabus.html"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateDirectory "$SMPROGRAMS\LessonLeaf"
  CreateShortcut "$SMPROGRAMS\LessonLeaf\LessonLeaf.lnk" "$INSTDIR\LessonLeaf.exe"
  CreateShortcut "$SMPROGRAMS\LessonLeaf\LessonLeaf Syllabus.lnk" "$INSTDIR\Syllabus.html" "" "$INSTDIR\LessonLeaf.exe"
  WriteRegStr HKCU "${Unkey}" "DisplayName" "LessonLeaf"
  WriteRegStr HKCU "${Unkey}" "DisplayVersion" "0.5.0"
  WriteRegStr HKCU "${Unkey}" "Publisher" "LessonLeaf"
  WriteRegStr HKCU "${Unkey}" "DisplayIcon" "$INSTDIR\LessonLeaf.exe"
  WriteRegStr HKCU "${Unkey}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${Unkey}" "NoModify" 1
  WriteRegDWORD HKCU "${Unkey}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  Delete "$SMPROGRAMS\LessonLeaf\LessonLeaf.lnk"
  Delete "$SMPROGRAMS\LessonLeaf\LessonLeaf Syllabus.lnk"
  RMDir "$SMPROGRAMS\LessonLeaf"
  Delete "$INSTDIR\LessonLeaf.exe"
  Delete "$INSTDIR\Syllabus.html"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${Unkey}"
SectionEnd
