#define UNICODE
#define _UNICODE
#include <windows.h>
#include <shlobj.h>
#include <shellapi.h>

// Use the installed browser's own profile and login UI. Accept no arguments.
static const WCHAR url[]=L"https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/desktop";
static BOOL run(REFKNOWNFOLDERID root, const WCHAR *suffix) {
    PWSTR path = NULL;
    if(FAILED(SHGetKnownFolderPath(root, KF_FLAG_DEFAULT, NULL, &path))) return FALSE;
    WCHAR exe[1024], args[160];
    BOOL fits = lstrlenW(path)+lstrlenW(suffix)<1024;
    if(fits) { lstrcpyW(exe,path); lstrcatW(exe,suffix); }
    CoTaskMemFree(path);
    if(!fits || GetFileAttributesW(exe)==INVALID_FILE_ATTRIBUTES) return FALSE;
    lstrcpyW(args,L"--app="); lstrcatW(args,url);
    return (INT_PTR)ShellExecuteW(NULL,L"open",exe,args,NULL,SW_SHOWNORMAL)>32;
}
int WINAPI WinMain(HINSTANCE instance, HINSTANCE previous, LPSTR input, int show) {
    HRESULT init = CoInitializeEx(NULL, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
    const WCHAR *edge=L"\\Microsoft\\Edge\\Application\\msedge.exe";
    const WCHAR *chrome=L"\\Google\\Chrome\\Application\\chrome.exe";
    BOOL ok=run(&FOLDERID_ProgramFilesX86,edge)||run(&FOLDERID_ProgramFiles,edge)
         ||run(&FOLDERID_ProgramFiles,chrome)||run(&FOLDERID_ProgramFilesX86,chrome)
         ||(INT_PTR)ShellExecuteW(NULL,L"open",url,NULL,NULL,SW_SHOWNORMAL)>32;
    if(!ok)MessageBoxW(NULL,L"Open https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/ in your browser to access your library.",L"LessonLeaf",MB_OK|MB_ICONINFORMATION);
    if(SUCCEEDED(init))CoUninitialize();
    return ok?0:1;
}
