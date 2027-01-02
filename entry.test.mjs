// Run after building Main. Exercise both signed-in and public navigations.
import assert from 'node:assert/strict'
import worker from './Main/dist/server/index.js'
const host='https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site'
const client='https://lessonleaf-google-beta.netlify.app'
const browser=(path,headers={},method='GET')=>worker.fetch(new Request(host+path,{headers:{Accept:'text/html','Sec-Fetch-Mode':'navigate',...headers},method}),{})
for(const [src,dest] of [
 ['/','/app'],['/phone','/phone'],['/desktop','/desktop'],['/downloads/','/downloads'],['/recordings','/recordings'],
 ['/phone?action=focus&return_to=https://example.test&token=secret','/phone?action=focus'],
 ['/phone?topic=1-10-2&target=user','/phone?topic=1-10-2'],
 ['/app?email=private&token=abc&action=https://example.test','/app'],
 ['/phone?video=abcdefghijk&title=personal','/phone?video=abcdefghijk'],
 ['/desktop?topic=wrong&legacy=0','/desktop'],
 ['/desktop?action=copy','/original/desktop?action=copy'],
 ['/phone?classVideo=abcdefghijk','/original/phone?classVideo=abcdefghijk']
]){
 for(const headers of [{},{'oai-authenticated-user-id':'test'}]){
  const r=await browser(src,headers)
  assert.equal(r.status,302,src)
  assert.equal(r.headers.get('location'),client+dest+'#')
  assert.equal(r.headers.get('referrer-policy'),'no-referrer')
  assert.match(r.headers.get('cache-control'),/no-store/)
  assert.equal(await r.text(),'')
 }
}
assert.equal((await browser('/phone',{},'HEAD')).status,302)
for(const p of ['/phone/app','/phone?legacy=1','/desktop?legacy=1','/phone?google=1','/transfer']){
 const r=await browser(p)
 assert.equal(r.status,200,p)
 const page=await r.text()
 assert.match(page,/Continue with ChatGPT/)
 if(p.includes('legacy'))assert(page.includes(encodeURIComponent(p)))
}
assert.equal((await browser('/',{'User-Agent':'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15'})).status,200)
assert.equal((await browser('/phone',{'User-Agent':'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/15 Mobile/1 Safari/604.1'})).status,302)
assert.equal((await browser('/api/recordings')).status,401)
assert.equal((await browser('/phone',{'Sec-Fetch-Mode':'cors',Origin:client})).status,401)
assert.equal((await browser('/phone',{'X-LessonLeaf-Google':'synthetic-invalid',Origin:client})).status,401)
console.log('PASS safe redirects, signed-in navigation, legacy return, private APIs and bridge isolation')
