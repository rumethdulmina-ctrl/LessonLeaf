import {readFileSync,writeFileSync} from 'node:fs'
import {language} from './language.mjs'
import {version} from './releases.mjs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const view=name=>readFileSync(new URL('../view/'+name,import.meta.url),'utf8')
const all=JSON.parse(view('icons.json'))
const icons=Object.fromEntries(['house','notebook-pen','bookmark','book-open','chevron-down','search','refresh-cw','timer','chart-no-axes-combined','video','messages-square','flask-conical','atom','sigma','compass','layers','plus','chevron-right','calendar-days','x','circle-play','settings-2','sparkles'].map(name=>[name,all[name]]))
const common='const readerCSS='+JSON.stringify(view('reader.css'))+',readerLogo='+JSON.stringify(view('leaf.svg'))+',readerIcons='+JSON.stringify(icons)+';\n'+view('device-store.js')+'\n'+view('reader.js')+'\n'
export const deviceScript=common+view('device.js')
export function offlineAssets(beta=false){
 const worker=view('offline-worker.js').replaceAll('%%version%%',version)
  .replace('%%entryPoints%%',JSON.stringify(beta?['/app','/desktop','/phone','/phone/app']:['/','/desktop','/phone','/phone/app']))
 const script=view('tablet.js')+'\n'+common+language+'\nconst syllabus='+view('subjects.json')+';\nconst readerHome="'+(beta?'/app':'/')+'",readerCheck="'+(beta?'/api/config':'/api/connected')+'";\n'+view('reader-boot.js')
 const art=readFileSync(new URL('../view/hills.webp',import.meta.url)).toString('base64')
 const reader=`<!doctype html><html lang="en" data-leaf-reader="${version}"><head>
 <meta charset="utf-8"><title>LessonLeaf</title>
 <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
 <meta name="apple-mobile-web-app-capable" content="yes">
 <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
 <meta name="theme-color" content="#0f201d">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'">
 <style>body{background:#0f201d;margin:0;--mountain:url(data:image/webp;base64,${art})}${view('tablet.css')}</style></head><body>
 <script>${script.replace(/<\/script/gi,'<\\/script')}</script></body></html>`
 return {reader,worker}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))writeFileSync(process.argv[2],offlineAssets(true).reader)
