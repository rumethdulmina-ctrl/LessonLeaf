import os,sys,pathlib,plistlib,zipfile,shutil,subprocess
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[2]
os.chdir(root)
build=Path(os.environ['OUT']).resolve()
tools=Path(os.environ['T']).resolve()
codesign=next(tools.glob('apple-codesign-*/rcodesign'))
ref=root/'downloads'
build.mkdir(parents=True,exist_ok=True)
def run(*cmd):subprocess.run(cmd,check=True)
def link(arch,phone):
 platform,minimum=('ios','16.0') if phone else ('macos','13.0')
 variant=arch+'-apple-'+platform+minimum
 obj=build/(variant+'.o')
 run('clang-19','-target',variant,'-c','-Os','-fobjc-arc','-fblocks','-DLEAF_CROSS_BUILD',('native/iphone/main.m' if phone else 'native/mac/LessonLeaf.m'),'-o',obj)
 # Only system framework declarations. All implementation comes from the target OS.
 lib=defaultdict(list)
 for sym in subprocess.check_output(['llvm-nm-19','-u',obj],text=True).split():
  name=sym.split('$_')[-1]
  if sym.startswith(('_objc_','__objc_')) or name=='NSObject':f='/usr/lib/libobjc.A.dylib'
  elif sym.startswith('___stack_') or sym in ['_chmod','__NSConcreteStackBlock','__Block_object_dispose','__Block_object_assign']:f='/usr/lib/libSystem.B.dylib'
  elif sym=='___CFConstantStringClassReference':f='CoreFoundation'
  elif name in ['NSMenu','NSApplication','NSWorkspace','NSMenuItem','NSPasteboard','NSImageView','NSImage','NSWindow','NSScreen','NSAlert']:f='AppKit'
  elif name in ['_NSURLIsExcludedFromBackupKey','NSNumber','NSArray','NSBundle','NSFileManager','NSURL','NSTask','NSString','_NSSearchPathForDirectoriesInDomains','NSDictionary','NSData','NSURLRequest','NSJSONSerialization']:f='Foundation'
  elif name in ['UIWindow','UIWindowScene','UIResponder','UISceneConfiguration','UIViewController','_UIApplicationMain','UIApplication','UIColor','UISelectionFeedbackGenerator']:f='UIKit'
  elif name in ['WKWebView','WKWebViewConfiguration','WKWebsiteDataStore']:f='WebKit'
  elif name=='SFSafariViewController':f='SafariServices'
  else:raise ValueError(sym)
  if not f.startswith('/'):f='/System/Library/Frameworks/'+f+'.framework/'+('' if phone else 'Versions/'+('C' if f=='Foundation' else 'A')+'/')+f
  lib[f].append(sym)
 lib['/usr/lib/libSystem.B.dylib'].append('dyld_stub_binder')
 stubs=[]
 for f,syms in lib.items():
  tbd=build/(variant+Path(f).name+'.tbd')
  target=arch+'-'+platform
  tbd.write_text(f"""--- !tapi-tbd
tbd-version: 4
targets: [ {target} ]
install-name: '{f}'
exports:
  - targets: [ {target} ]
    symbols: {syms}
...
""")
  stubs.append(tbd)
 dest=build/variant
 run('ld64.lld-19','-arch',arch,'-platform_version',platform,minimum,minimum,'-pie','-no_adhoc_codesign','-o',dest,obj,*stubs)
 return dest
def makezip(base,out):
 with zipfile.ZipFile(build/out,'w',zipfile.ZIP_DEFLATED) as z:
  for f in sorted(base.rglob('*')):
   if f.is_file():z.write(f,f.relative_to(base.parent))
 with zipfile.ZipFile(build/out) as z:assert z.testzip() is None
def sign(folder,binary):
 for f in [folder,*folder.rglob('*')]:f.chmod(0o755 if f.is_dir() or f==binary else 0o644)
 run(codesign,'sign',folder)
 run(codesign,'print-signature-info',binary)

# Use an empty staging directory. No provisioning profiles or private files.
mac=build/'mac-root'/'LessonLeaf.app'
ios=build/'Payload'/'LessonLeaf.app'
for path in (mac,ios):
 if path.exists():shutil.rmtree(path)
 path.mkdir(parents=True)
content=mac/'Contents'
res=content/'Resources'
res.mkdir(parents=True)
exe=content/'MacOS'/'LessonLeaf'
exe.parent.mkdir()
run('llvm-lipo-19','-create',link('arm64',False),link('x86_64',False),'-output',exe)
for name in ('Leaf.icns','Phone.png'):shutil.copyfile(root/'native/mac'/name,res/name)
shutil.copyfile(root/'native/mac/Info.plist',content/'Info.plist')
run('node','scripts/device.mjs',res/'Reader.html')
sign(mac,exe)
makezip(mac,'LessonLeaf-0.4.0-Mac.zip')
binary=ios/'LessonLeaf'
shutil.copyfile(link('arm64',True),binary)
shutil.copyfile(res/'Reader.html',ios/'Reader.html')
with zipfile.ZipFile(ref/'LessonLeaf-0.5.1-iPhone.ipa') as z:
 for name in z.namelist():
  if name.endswith('.png') and Path(name).name.startswith('Icon'):(ios/Path(name).name).write_bytes(z.read(name))
 info=plistlib.loads(z.read('Payload/LessonLeaf.app/Info.plist'))
info.update({'CFBundleVersion': '10', 'CFBundleShortVersionString': '0.8.0', 'MinimumOSVersion': '16.0', 'UIStatusBarHidden': True, 'UIViewControllerBasedStatusBarAppearance': True, 'NSPhotoLibraryUsageDescription': 'Choose a screenshot for a private LessonLeaf report.'})
(ios/'Info.plist').write_bytes(plistlib.dumps(info))
sign(ios,binary)
makezip(ios.parent,'LessonLeaf-0.8.0-iPhone.ipa')
