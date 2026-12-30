#define UNICODE
#define _UNICODE
#include <windows.h>
#include <shlobj.h>
#include <shellapi.h>

// Use the installed browser's own profile and login UI. Accept no arguments.
static const WCHAR url[]=L"https://lessonleaf-google-beta.netlify.app/desktop";
static const WCHAR *action=L"";
static BOOL run(REFKNOWNFOLDERID root, const WCHAR *suffix) {
    PWSTR path = NULL;
    if(FAILED(SHGetKnownFolderPath(root, KF_FLAG_DEFAULT, NULL, &path))) return FALSE;
    WCHAR exe[1024], args[256];
    BOOL fits = lstrlenW(path)+lstrlenW(suffix)<1024;
    if(fits) { lstrcpyW(exe,path); lstrcatW(exe,suffix); }
    CoTaskMemFree(path);
    if(!fits || GetFileAttributesW(exe)==INVALID_FILE_ATTRIBUTES) return FALSE;
    lstrcpyW(args,L"--app="); lstrcatW(args,url); lstrcatW(args,action);
    return (INT_PTR)ShellExecuteW(NULL,L"open",exe,args,NULL,SW_SHOWNORMAL)>32;
}
int WINAPI WinMain(HINSTANCE instance, HINSTANCE previous, LPSTR input, int show) {
    if(lstrcmpA(input,"--resume")==0)action=L"?action=resume";
    if(lstrcmpA(input,"--add")==0)action=L"?action=add";
    if(lstrcmpA(input,"--focus")==0)action=L"?action=focus";
    if(lstrcmpA(input,"--find")==0)action=L"?action=find";
    WCHAR target[256];lstrcpyW(target,url);lstrcatW(target,action);
    HRESULT init = CoInitializeEx(NULL, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
    const WCHAR *edge=L"\\Microsoft\\Edge\\Application\\msedge.exe";
    const WCHAR *chrome=L"\\Google\\Chrome\\Application\\chrome.exe";
    BOOL ok=run(&FOLDERID_ProgramFilesX86,edge)||run(&FOLDERID_ProgramFiles,edge)
         ||run(&FOLDERID_ProgramFiles,chrome)||run(&FOLDERID_ProgramFilesX86,chrome)
         ||(INT_PTR)ShellExecuteW(NULL,L"open",target,NULL,NULL,SW_SHOWNORMAL)>32;
    if(!ok)MessageBoxW(NULL,L"Open https://lessonleaf-google-beta.netlify.app/ in your browser to access your library.",L"LessonLeaf Beta",MB_OK|MB_ICONINFORMATION);
    if(SUCCEEDED(init))CoUninitialize();
    return ok?0:1;
}
