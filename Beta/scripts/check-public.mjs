import assert from 'node:assert/strict'
import {readFileSync as read,readdirSync,lstatSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {version} from './releases.mjs'
const text=f=>read('dist/'+f,'utf8')
const files=text('files/SHA256SUMS.txt').trim().split('\n').map(line=>line.split('  '))
assert.equal(files.length,8)
const allowed=new Set([
 '.well-known/assetlinks.json','lessonleaf-sw.js','library-offline.html','_headers','_redirects','app-icon.png','app.html','index.html','downloads.html','recordings.html',
 'auth.js','login.js','original.html','original.webmanifest','transfer.js','manifest.webmanifest','site.css','telegram.html',
 'assets/classes.json','assets/study.ttf','assets/landscape.webp',
 'assets/phone.html','assets/desktop.html','assets/phone.js','assets/desktop.js',
 'files/SHA256SUMS.txt',...files.map(([,name])=>'files/'+name),
 ...[version,'0.17.2','0.17.1','0.17.0','0.16.0','0.15.2','0.15.1','0.15.0','0.14.1','0.14.0'].map(v=>'release/'+v+'.js')
])
function walk(folder=''){
 for(const item of readdirSync('dist/'+folder)){
  const name=folder+item,stat=lstatSync('dist/'+name)
  if(stat.isDirectory())walk(name+'/')
  else assert(stat.isFile()&&allowed.delete(name),'Unexpected public file or link')
 }
}
walk()
assert.equal(allowed.size,0,'Incomplete release')
for(const [digest,name] of files){
 assert.equal(createHash('sha256').update(read('dist/files/'+name)).digest('hex'),digest)
 assert(text('index.html').includes('/files/'+name))
}
assert.equal(text('index.html'),text('downloads.html'))
assert(text('app.html').includes('Continue with Google'))
assert(text('app.html').includes('href="/original"'))
for(const p of ['/original','/original/phone','/original/desktop'])assert(text('_redirects').includes(p+' /original.html 200'))
assert.equal(JSON.parse(text('original.webmanifest')).start_url,'/original/phone')
assert(text('original.html').includes('Link existing library')&&text('original.html').includes("import('/auth.js')"))
assert(!/%%|<meta name="leaf-library"|private_key|apiKey:\s*["']AIza|signin-with-chatgpt/.test(text('original.html')))
assert(text('login.js').includes('/transfer.js'))
assert(text('index.html').includes('/app?transfer=1'))
for(const path of ['/app','/desktop','/phone','/phone/app'])assert(text('_redirects').includes(path+' /app.html 200'))
assert(text('index.html').includes('Dashboard '+version))
assert(!text('index.html').includes('Continue with Google'))
for(const client of ['desktop','phone'])assert(text('assets/'+client+'.js').includes(version))
assert(!/PRIVATE KEY-----|firebase-adminsdk-|refresh_token"\s*:/.test(text('auth.js')))
if(process.env.NETLIFY==='true'&&process.env.CONTEXT==='production'){
 // Function variables need not be shared with builds. Refuse a conflicting
 // build environment, a missing runtime check, or a bundled key.
 if(process.env.BETA_FIREBASE_PROJECT!==undefined)assert.equal(process.env.BETA_FIREBASE_PROJECT,'lessonleaf-beta')
 if(process.env.BETA_PERSONAL_AUTH!==undefined)assert.equal(process.env.BETA_PERSONAL_AUTH,'1')
 assert(text('auth.js').includes('/api/config')&&text('auth.js').includes('lessonleaf-beta.firebaseapp.com'))
 assert(!/AIza[0-9A-Za-z_-]{35}/.test(text('auth.js')))
 assert(text('_headers').includes('/original.webmanifest\n  Content-Type: application/manifest+json'))
}
console.log('Public release verified. Only the approved dashboard, assets and eight checked packages are present.')
