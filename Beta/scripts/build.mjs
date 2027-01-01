import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {shared,version} from './releases.mjs'
import {deviceScript,offlineAssets} from './device.mjs'
import {language} from './language.mjs'
import {dashboardVersion} from '../server/model.mjs'
if(version!==dashboardVersion)throw Error('Client and server releases differ')
const view=f=>readFileSync('view/'+f,'utf8')
const put=(file,data)=>writeFileSync('dist/'+file,data)
mkdirSync('dist/.well-known',{recursive:true})
copyFileSync('native/android/assetlinks.json','dist/.well-known/assetlinks.json')
mkdirSync('dist/assets',{recursive:true})
mkdirSync('dist/release',{recursive:true})
const licence='\n<!-- '+view('font-license.txt')+'\n'+view('lucide-license.txt')+' -->'
const icons=JSON.parse(view('icons.json'))
const data=JSON.parse(view('recordings.json'))
const ids=new Set(data.flatMap(a=>a[4].map(t=>t[0])))
if(ids.size!==894||Array.from(ids).some(x=>!/^[\w-]{11}$/.test(x))||/https?:|t\.me\/|telegram\.org/i.test(JSON.stringify(data)))throw Error('Only the reviewed public catalogue may be bundled.')
put('assets/classes.json',JSON.stringify(data))
copyFileSync('view/dm.ttf','dist/assets/study.ttf')
copyFileSync('view/hills.webp','dist/assets/landscape.webp')
copyFileSync('ui/icon.png','dist/app-icon.png')
copyFileSync('ui/index.html','dist/index.html')
copyFileSync('ui/login.js','dist/login.js')
copyFileSync('ui/transfer.js','dist/transfer.js')
const dataJs='const syllabus='+view('subjects.json')+';'
const css=(...files)=>files.map(f=>view(f+'.css')).join('\n')
const js=(...files)=>files.map(f=>view(f+'.js')).join('\n')
for(const layout of ['desktop','phone']){
 const phone=layout==='phone'
 const styles='@font-face{font-family:DM;src:url("/assets/study.ttf") format("truetype");font-weight:100 1000;font-display:swap}:root{--mountain:url("/assets/landscape.webp")}\n'
  +css('launch','style','updates',...(phone?['phone']:[]),'study','lookup','desk','polish','folder','directory','player','refine',...(phone?['phone-player']:[]),'appearance',...(phone?['mobile-study']:[]))
    .replace('url(data:image/webp;base64,%%art%%)','var(--mountain)')
 const script=['const icons='+JSON.stringify(icons)+';',dataJs,shared,deviceScript,js('courses'),language,js('language','updates','appearance','release','match','lookup','watching','player','directory','folder','find','progress',...(phone?['phone-player','phone','mobile-study']:[]),'app')].join('\n')
 const markup=view(phone?'phone.html':'shell.html').split('<body>')[1].split(phone?'%%boot%%':'<script>')[0]
  .replace('%%launchView%%',()=>view('launch.html')).replace(/%%([\w-]+)%%/g,(_,k)=>{
   if(!icons[k])throw Error(k)
   return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>'
  })
 new Script(script)
 if(/%%|chatgpt\.site|oai-authenticated|signin-with-chatgpt/i.test(script+markup+styles))throw Error('Unexpected legacy link or unresolved variable.')
 put('assets/'+layout+'.html','<style>'+styles+'</style>'+markup+licence)
 put('assets/'+layout+'.js',script)
}
put('release/'+version+'.js',js('study'))
// Keep study tools available for previous dashboards until they reload.
const {reader,worker}=offlineAssets(true)
put('library-offline.html',reader)
put('lessonleaf-sw.js',worker)
put('release/0.17.1.js',js('study'))
put('release/0.17.0.js',js('study'))
put('release/0.16.0.js',js('study'))
put('release/0.15.2.js',js('study'))
put('release/0.15.1.js',js('study'))
put('release/0.15.0.js',js('study'))
put('release/0.14.1.js',js('study'))
put('release/0.14.0.js',js('study'))
put('recordings.html',view('directory.html').replace('%%libraryStyles%%',()=>css('folder','directory','player'))
 .replace('%%libraryScript%%',()=>[dataJs,language,js('language','directory')].join('\n'))+licence)
put('telegram.html',view('telegram.html'))
put('manifest.webmanifest',JSON.stringify({name:'LessonLeaf Beta',short_name:'Leaf Beta',start_url:'/app',scope:'/',shortcuts:[{name:'Resume lesson',url:'/app?action=resume'},{name:'Add recording',url:'/app?action=add'},{name:'Find recordings',url:'/app?action=find'},{name:'Focus timer',url:'/app?action=focus'}],display:'standalone',theme_color:'#103e35',background_color:'#f3f8f8',icons:[{src:'/app-icon.png',type:'image/png',sizes:'180x180'}]}))
put('_redirects',['/app','/desktop','/phone','/phone/app'].map(p=>p+' /index.html 200').join('\n')+'\n')
// A signed-out browser needs only the Firebase web config. No server credential
// or user data ever belongs in the static client bundle.
const {BETA_FIREBASE_PROJECT:projectId,BETA_FIREBASE_API_KEY:apiKey,BETA_FIREBASE_APP_ID:appId}=process.env
let web=null
if(process.env.BETA_PERSONAL_AUTH==='1'&&projectId&&apiKey&&appId){
 if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)||!/^AIza[0-9a-zA-Z_-]{35}$/.test(apiKey)||!/^1:[0-9]+:web:[a-f0-9]+$/.test(appId))throw Error('Invalid public Firebase web settings.')
 web={projectId,apiKey,appId,authDomain:projectId+'.firebaseapp.com'}
}
await build({entryPoints:['ui/google.mjs'],define:{__LEAF_WEB_CONFIG__:JSON.stringify(web)},bundle:true,minify:true,format:'esm',outfile:'dist/auth.js',target:'es2022'})
console.log('Built '+version+' for desktop and phone, with '+ids.size+' public video links.')

// Only public installer files listed in the verified manifest are copied.
const {createHash}=await import('node:crypto')
const {existsSync,unlinkSync}=await import('node:fs')
if(existsSync('downloads/files/SHA256SUMS.txt')){
 const sums=readFileSync('downloads/files/SHA256SUMS.txt','utf8')
 const page=readFileSync('ui/downloads.html','utf8').replace(/%%([\w-]+)%%/g,(_,k)=>{
  if(!icons[k])throw Error(k)
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>'
 })
 const entries=sums.trim().split('\n')
 if(entries.length!==8)throw Error('Missing installer')
 mkdirSync('dist/files',{recursive:true})
 const previous='dist/files/LessonLeafBeta-0.14.0-Android.apk'
 if(existsSync(previous))unlinkSync(previous)
 for(const entry of entries){
  const [sum,file]=entry.split('  ')
  if((file!=='LessonLeafBeta-0.15.0-Android.apk'&&!/^LessonLeafBeta-0\.14\.0-(?:iPhone\.ipa|Windows-Setup\.exe|Linux-all\.deb|Linux\.tar\.gz|Mac\.(?:dmg|zip)|Focus\.zip)$/.test(file))||!page.includes('/files/'+file))throw Error('Unexpected package')
  const blob=readFileSync('downloads/files/'+file)
  if(createHash('sha256').update(blob).digest('hex')!==sum)throw Error('Package mismatch')
  put('files/'+file,blob)
 }
 put('files/SHA256SUMS.txt',sums)
 put('downloads.html',page+licence)
 copyFileSync('ui/site.css','dist/site.css')
 if(process.env.NETLIFY==='true'||process.env.LEAF_PUBLIC_BUILD==='1'){
  // Reuse only the original signed-out screen. No dashboard data, tokens,
  // original service credentials or private files belong in this build.
  const paper=readFileSync('../Main/view/welcome.html','utf8')
  const login=readFileSync('../Main/view/google-login.js','utf8')
   .replaceAll(/import\('https:\/\/www[.]gstatic[.]com\/firebasejs\/[^']+'\)/g,"import('/auth.js')")
  if(!login.includes("import('/auth.js')")||login.includes('gstatic.com'))throw Error('Verify Google SDK imports')
  const original=paper.replace('%%googleLogin%%',()=>login)
   .replace('%%heading%%','Your original library').replace('%%purpose%%','Continue with Google to link this device or return to your library.')
   .replace(/<a id="original"[^>]+>[^<]+<\/a>/,'<span hidden id="original"></span>')
   .replace('</head>','<link rel="apple-touch-icon" href="/app-icon.png"><link rel="manifest" href="/original.webmanifest"><meta name="apple-mobile-web-app-capable" content="yes"></head>')
  if(original.includes('%%'))throw Error('Incomplete original login document')
  put('original.html',original)
  put('original.webmanifest',JSON.stringify({name:'LessonLeaf',short_name:'LessonLeaf',start_url:'/original/phone',scope:'/original/',display:'standalone',theme_color:'#103e35',background_color:'#f3f7f5',icons:[{src:'/app-icon.png',type:'image/png',sizes:'180x180'}]}))
  copyFileSync('dist/index.html','dist/app.html')
  put('index.html',page+licence)
  put('_redirects',['/app','/desktop','/phone','/phone/app'].map(p=>p+' /app.html 200').join('\n')+'\n/original /original.html 200\n/original/phone /original.html 200\n/original/desktop /original.html 200\n/downloads /downloads.html 200\n/files/LessonLeafBeta-0.14.0-Android.apk /files/LessonLeafBeta-0.15.0-Android.apk 302\n')
 }
 const mime={apk:'application/vnd.android.package-archive',exe:'application/octet-stream',ipa:'application/octet-stream',dmg:'application/x-apple-diskimage',zip:'application/zip',gz:'application/gzip',deb:'application/vnd.debian.binary-package'}
 put('_headers',entries.map(entry=>{
  const file=entry.split('  ')[1]
  return '/files/'+file+'\n  Content-Type: '+mime[file.split('.').pop()]+'\n  Content-Disposition: attachment; filename="'+file+'"\n  Cache-Control: public, max-age=86400\n'
 }).join('\n'))
}
