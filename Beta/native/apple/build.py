import os,sys,pathlib,plistlib,zipfile,shutil,subprocess
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[2]
os.chdir(root)
build=Path(os.environ['OUT']).resolve()
tools=Path(os.environ['T']).resolve()
codesign=next(tools.glob('apple-codesign-*/rcodesign'))
ref=Path(os.environ['ARTWORK']).resolve()
def run(*cmd):subprocess.run(cmd,check=True)
def link(arch,phone):
 platform,minimum=('ios','16.0') if phone else ('macos','11.0')
 variant=arch+'-apple-'+platform+minimum
 obj=build/(variant+'.o')
 run('clang-19','-target',variant,'-c','-Os','-fobjc-arc','-fblocks','-DLEAF_CROSS_BUILD','native/apple/'+('Phone' if phone else 'Mac')+'.m','-o',obj)
 # Only system framework declarations. All implementation comes from the target OS.
 lib=defaultdict(list)
 for sym in subprocess.check_output(['llvm-nm-19','-u',obj],text=True).split():
  name=sym.split('$_')[-1]
  if sym.startswith(('_objc_','__objc_')) or name=='NSObject':f='/usr/lib/libobjc.A.dylib'
  elif sym.startswith('___stack_'):f='/usr/lib/libSystem.B.dylib'
  elif sym=='___CFConstantStringClassReference':f='CoreFoundation'
  elif name in ['NSMenu','NSApplication','NSWorkspace']:f='AppKit'
  elif name in ['NSArray','NSBundle','NSFileManager','NSURL','NSTask']:f='Foundation'
  elif name in ['UIWindow','UIResponder','UISceneConfiguration','UIViewController','_UIApplicationMain']:f='UIKit'
  elif name in ['WKWebView','WKWebViewConfiguration']:f='WebKit'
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
run('node','scripts/offline.mjs',build/'resources')
mac=build/'mac-root'/'LessonLeaf Beta.app'
content=mac/'Contents'
res=content/'Resources'
res.mkdir(parents=True,exist_ok=True)
exe=content/'MacOS'/'LessonLeafBeta'
exe.parent.mkdir(exist_ok=True)
mac.parent.chmod(0o755)
run('llvm-lipo-19','-create',link('arm64',False),link('x86_64',False),'-output',exe)
shutil.copyfile(build/'resources/desktop/Syllabus.html',res/'Syllabus.html')
with zipfile.ZipFile(ref/'LessonLeaf-0.3-Mac.zip') as z:(res/'Leaf.icns').write_bytes(z.read('LessonLeaf.app/Contents/Resources/Leaf.icns'))
info=dict(CFBundleName='LessonLeaf Beta',CFBundleDisplayName='LessonLeaf Beta',CFBundleIdentifier='app.lessonleaf.beta.mac',CFBundleShortVersionString='0.14.0',CFBundleVersion='1400',CFBundlePackageType='APPL',CFBundleInfoDictionaryVersion='6.0',CFBundleExecutable='LessonLeafBeta',CFBundleIconFile='Leaf.icns',LSMinimumSystemVersion='11.0',NSHighResolutionCapable=True)
(content/'Info.plist').write_bytes(plistlib.dumps(info))
sign(mac,exe)
makezip(mac,'LessonLeafBeta-0.14.0-Mac.zip')
ios=build/'Payload'/'LessonLeafBeta.app'
ios.mkdir(parents=True,exist_ok=True)
binary=ios/'LessonLeafBeta'
shutil.copyfile(link('arm64',True),binary)
shutil.copyfile(build/'resources/phone/Syllabus.html',ios/'Syllabus.html')
with zipfile.ZipFile(ref/'LessonLeaf-0.5.0-iPhone.ipa') as z:
 for name in z.namelist():
  if name.endswith('.png') and Path(name).name.startswith('Icon'):(ios/Path(name).name).write_bytes(z.read(name))
 info=plistlib.loads(z.read('Payload/LessonLeaf.app/Info.plist'))
info.update(CFBundleExecutable='LessonLeafBeta',CFBundleIdentifier='app.lessonleaf.beta.ios',CFBundleName='LessonLeaf Beta',CFBundleDisplayName='Leaf Beta',CFBundleVersion='1400',CFBundleShortVersionString='0.14.0',MinimumOSVersion='16.0')
info['UIApplicationShortcutItems']=[dict(UIApplicationShortcutItemType=k,UIApplicationShortcutItemTitle=title,UIApplicationShortcutItemIconSymbolName=symbol) for k,title,symbol in [('resume','Resume lesson','play.circle'),('add','Add recording','plus'),('focus','Focus timer','timer'),('syllabus','Offline syllabus','book')]]
(ios/'Info.plist').write_bytes(plistlib.dumps(info))
sign(ios,binary)
makezip(ios.parent,'LessonLeafBeta-0.14.0-iPhone.ipa')
apps=mac.parent/'Applications'
if not apps.is_symlink(): apps.symlink_to('/Applications')
image=build/'beta.img'
dmg=build/'LessonLeafBeta-0.14.0-Mac.dmg'
run('xorriso','-as','mkisofs','-R','-V','LessonLeaf Beta','-hfsplus','-o',image,mac.parent)
# Wrap just the HFS+ partition, omitting the hybrid ISO padding and APM gaps.
import struct
data=image.read_bytes()
start,count=next(struct.unpack_from('>II',data,i+8) for i in range(512,32768,512) if data[i:i+2]==b'PM' and data[i+48:i+57]==b'Apple_HFS')
volume=data[512*start:512*(start+count)]
assert volume[1024:1026] in [b'H+',b'HX']
image=build/'volume.hfs'
image.write_bytes(volume)
run(tools/'dmg','dmg',image,dmg)
# libdmg leaves the sector count unset on whole-volume images.
trailer=bytearray(dmg.read_bytes())
assert trailer[-512:-508]==b'koly' and len(volume)%512==0
struct.pack_into('>Q',trailer,len(trailer)-20,len(volume)//512)
dmg.write_bytes(trailer)
run('dmg2img','-s',dmg,build/'roundtrip.img')
assert image.read_bytes()==(build/'roundtrip.img').read_bytes()
