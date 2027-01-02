import {deviceScript} from './device.mjs'
import {language} from './language.mjs'
import {shared} from './releases.mjs'
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const read=f=>readFileSync(f,'utf8')
const view=f=>read('view/'+f)
const shell=view('phone.html').replace('%%launchView%%',view('launch.html')).replace('%%launchCSS%%',view('launch.css'))
const icons=JSON.parse(view('icons.json'))
const data=JSON.parse(view('subjects.json'))
const script=['const icons='+JSON.stringify(icons)+';', 'const syllabus='+JSON.stringify(data)+';',shared,view('courses.js'),language,view('language.js'),view('updates.js'),view('appearance.js'),view('release.js'),view('match.js'),view('lookup.js'),view('watching.js'),view('player.js'),view('directory.js'),view('folder.js'),view('find.js'),view('progress.js'),view('tablet.js'),view('phone-player.js'),view('liquid.js'),view('phone.js'),view('mobile-study.js'),deviceScript,view('link-google.js'),view('app.js')].join('\n')
const css=(local)=>{
 const asset=(f,m,href)=>local?'data:'+m+';base64,'+readFileSync('view/'+f).toString('base64'):href
 const font=asset('dm.ttf','font/ttf','/assets/study.ttf')
 const art=asset('hills.webp','image/webp','/assets/landscape.webp')
 return '@font-face{font-family:DM;src:url("'+font+'") format("truetype");font-weight:100 1000;font-display:swap}:root{--mountain:url("'+art+'")}\n'+view('style.css').replace('url(data:image/webp;base64,%%art%%)','var(--mountain)')+'\n'+view('updates.css')+'\n'+view('phone.css')+'\n'+view('study.css')+view('lookup.css')+view('desk.css')+view('polish.css')+view('folder.css')+view('directory.css')+view('player.css')+view('refine.css')+view('phone-player.css')+view('appearance.css')+view('mobile-study.css')+view('liquid.css')+view('tablet.css')
}
const insert=s=>shell.replace('%%boot%%',()=>s)
const licence='\n<!-- '+view('font-license.txt')+'\n'+view('lucide-license.txt')+' -->'
export const phonePage=insert('<link rel="preload" href="/assets/study.ttf" as="font" type="font/ttf" crossorigin><style>'+css(false)+'</style><script>'+script+'</script>')+licence
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const out=process.argv[2]
 if(!out)throw Error('Pass the native resource folder')
 mkdirSync(out,{recursive:true})
 const origin='https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site'
 // No material from an identity page is read or modified. The signed-in
 // shell and the exact offline file are the two allowed launch documents.
 const mount=`(()=>{
 if(window!==window.top||window.leafMounted||!document.getElementById('leafPhone05'))return;
 if(!(location.origin===${JSON.stringify(origin)}&&location.pathname==='/phone/app')&&!(location.protocol==='file:'&&location.pathname.endsWith('/Offline.html')))return;
 const css=document.createElement('style');css.textContent=${JSON.stringify(css(true))};document.head.appendChild(css);
 const client=document.createElement('script');client.textContent=${JSON.stringify(script.replace('/app-icon.png?v=152','data:image/png;base64,'+readFileSync('downloads/icon.png').toString('base64')))};document.body.appendChild(client);
 return !!window.leafMounted;
})()`
 writeFileSync(out+'/Client.js',mount)
 writeFileSync(out+'/Offline.html',insert('<script src="Client.js"></script>')+licence)
 console.log('Bundled '+data.length+' subjects and '+data.flat(1).length+' units in '+Buffer.byteLength(mount)+' bytes')
}
