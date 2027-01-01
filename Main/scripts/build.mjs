import {deviceScript,offlineAssets} from './device.mjs'
import {language} from './language.mjs'
import {createHash} from 'node:crypto'
import {phonePage} from './phone.mjs'
import {shared,version} from './releases.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
const view=f=>read('view/'+f)
const icons=JSON.parse(view('icons.json'))
const head={launchCSS:view('launch.css'),launchView:view('launch.html'),'css':view('style.css').replace('url(data:image/webp;base64,%%art%%)','url("/assets/landscape.webp")')+view('updates.css')+view('study.css')+view('lookup.css')+view('desk.css')+view('polish.css')+view('folder.css')+view('directory.css')+view('player.css')+view('refine.css')+view('appearance.css'),'icons':JSON.stringify(icons),'js':['const syllabus='+JSON.stringify(JSON.parse(view('subjects.json')))+';',shared,view('courses.js'),language,view('language.js'),view('updates.js'),view('appearance.js'),view('release.js'),view('match.js'),view('lookup.js'),view('watching.js'),view('player.js'),view('directory.js'),view('folder.js'),view('find.js'),view('progress.js'),deviceScript,view('link-google.js'),view('app.js')].join('\n')}
const page=view('shell.html').replace(/%%([\w-]+)%%/g,(_,k)=>head[k]||'<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>')+'\n<!-- '+view('font-license.txt')+'\n'+view('lucide-license.txt')+' -->'
const packages={
 windows:['/windows','application/vnd.microsoft.portable-executable','LessonLeaf-0.5.0-Windows-Setup.exe'],
 android:['/android','application/vnd.android.package-archive','LessonLeaf-0.6.0-Android.apk'],
 linux:['/linux','application/vnd.debian.binary-package','LessonLeaf-0.5.0-Linux-all.deb'],
 portable:['/linux-portable','application/gzip','LessonLeaf-0.5.0-Linux.tar.gz']
}
const downloadPage=view('downloads.html').replace(/%%([\w-]+)%%/g,(_,k)=>{
 if(k==='dashboardVersion')return version
 if(k.startsWith('sha-'))return createHash('sha256').update(readFileSync('downloads/'+packages[k.slice(4)][2])).digest('hex')
 if(k==='reportTool')return view('diagnostic.js')
 if(!icons[k])throw Error('Missing icon '+k)
 const size=['smartphone','laptop'].includes(k)?25:18
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>'
})+'\n<!-- '+view('font-license.txt')+'\n'+view('lucide-license.txt')+' -->'
const assets={
 '/.well-known/assetlinks.json':['application/json; charset=utf-8','native/android/assetlinks.json'],
 '/android-050':['application/vnd.android.package-archive','downloads/LessonLeaf-0.5.0-Android.apk',true],
 '/assets/appearance-09.css':['text/css; charset=utf-8','view/polish.css'],
 '/telegram':['text/html; charset=utf-8','view/telegram.html'],
 '/focus-extension':['application/zip','downloads/LessonLeaf-Focus-0.6.zip',true],
 ...Object.fromEntries(Object.values(packages).map(([url,mime,file])=>[url,[mime,'downloads/'+file,true]])),
 '/app-icon.png':['image/png','downloads/icon.png'],
 '/assets/study.ttf':['font/ttf','view/dm.ttf'],
 '/assets/landscape.webp':['image/webp','view/hills.webp'],
 '/assets/home-light.webp':['image/webp','downloads/home-light.webp'],
 '/assets/home-oled.webp':['image/webp','downloads/home-oled.webp'],
 '/assets/phone.png':['image/png','downloads/qr.png'],
 '/assets/dashboard.webp':['image/webp','downloads/preview.webp'],
 '/iphone-081':['application/octet-stream','downloads/LessonLeaf-0.8.1-iPhone.ipa',true],
 '/iphone-080':['application/octet-stream','downloads/LessonLeaf-0.8.0-iPhone.ipa',true],
 '/iphone-070':['application/octet-stream','downloads/LessonLeaf-0.7.0-iPhone.ipa',true],
 '/iphone-060':['application/octet-stream','downloads/LessonLeaf-0.6.0-iPhone.ipa',true],
 '/mac-040':['application/zip','downloads/LessonLeaf-0.4.0-Mac.zip',true],
 '/mac':['application/zip','downloads/LessonLeaf-0.3-Mac.zip',true],
 '/iphone-051':['application/octet-stream','downloads/LessonLeaf-0.5.1-iPhone.ipa',true],
 '/iphone-050':['application/octet-stream','downloads/LessonLeaf-0.5.0-iPhone.ipa',true],
 '/iphone-032':['application/octet-stream','downloads/LessonLeaf-0.3.2-iPhone.ipa',true],
 '/iphone-test':['application/octet-stream','downloads/LessonLeaf-0.3.1-iPhone-LaunchCheck.ipa',true],
 '/iphone-030':['application/octet-stream','downloads/LessonLeaf-0.3-iPhone.ipa',true],
 '/xcode':['application/zip','downloads/LessonLeaf-0.3-Xcode.zip',true]
}
const files=Object.fromEntries(Object.entries(assets).map(([url,[type,path,attachment]])=>[url,{type,body:readFileSync(path).toString('base64'),filename:attachment?path.split('/').pop():null}]))
const classData=view('recordings.json')
const classRows=JSON.parse(classData).flatMap(t=>t[4])
const ids=new Set(classRows.map(row=>row[0]))
if(!classRows.length||ids.size!==classRows.length||classRows.some(([id])=>!/^[a-zA-Z0-9_-]{11}$/.test(id))||/https?:|t\.me\/|telegram\.org/i.test(classData))throw Error('Check class catalogue')
const classPage=view('directory.html')
 .replace('%%libraryStyles%%',()=>view('folder.css')+view('directory.css')+view('player.css'))
 .replace('%%libraryScript%%',()=>['const syllabus='+view('subjects.json')+';',language,view('language.js'),view('directory.js')].join('\n'))
const all={...offlineAssets(),classData,classPage,studioScript:view('study.js'),page,downloadPage,files,phonePage,welcome:view('welcome.html').replace('%%googleLogin%%',()=>view('google-login.js'))}
writeFileSync('dist/server/index.js',Object.entries(all).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';\n').join('')+[shared,read('worker/updates.js'),read('worker/study.js'),read('worker/chat.js'),read('worker/video.js'),read('worker/discovery.js'),read('worker/portable.js'),read('worker/google.js'),read('worker/api.js')].join('\n'))
