import {readFileSync,writeFileSync} from 'node:fs'
import {language} from './language.mjs'
import {version} from './releases.mjs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const view=name=>readFileSync(new URL('../view/'+name,import.meta.url),'utf8')
const all=JSON.parse(view('icons.json'))
const icons=Object.fromEntries(['house','notebook-pen','bookmark','book-open','chevron-down','search','refresh-cw'].map(name=>[name,all[name]]))
const common='const openingMarkup='+JSON.stringify(view('launch.html'))+',readerCSS='+JSON.stringify(view('launch.css')+'\n'+view('reader.css'))+',readerLogo='+JSON.stringify(view('leaf.svg'))+',readerIcons='+JSON.stringify(icons)+';\n'+view('device-store.js')+'\n'+view('reader.js')+'\n'
export const deviceScript=common+view('device.js')
export function offlineAssets(beta=false){
 const worker=view('offline-worker.js').replaceAll('%%version%%',version)
  .replace('%%entryPoints%%',JSON.stringify(beta?['/app','/desktop','/phone','/phone/app']:['/','/desktop','/phone','/phone/app']))
 const script=common+language+'\nconst syllabus='+view('subjects.json')+';\nconst readerHome="'+(beta?'/app':'/')+'",readerCheck="'+(beta?'/api/config':'/api/connected')+'";\n'+view('reader-boot.js')
 const reader=`<!doctype html><html lang="en" data-leaf-reader="${version}"><head>
 <meta charset="utf-8"><title>LessonLeaf</title>
 <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
 <meta name="apple-mobile-web-app-capable" content="yes">
 <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
 <meta name="theme-color" content="#09171b">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'">
 <style>body{background:#071a1d;margin:0}</style></head><body>
 <script>${script.replace(/<\/script/gi,'<\\/script')}</script></body></html>`
 return {reader,worker}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))writeFileSync(process.argv[2],offlineAssets().reader)
