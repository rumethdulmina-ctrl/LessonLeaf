import {readFileSync as read,writeFileSync as save,mkdirSync} from 'node:fs'
const dir=process.argv[2]
if(!dir)throw Error('Provide the output directory')
const template=read('native/desktop/syllabus.html','utf8')
const data=JSON.parse(read('view/subjects.json','utf8'))
const origin='https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site'
for(const client of ['desktop','phone']){
 const values={client,origin,icon:read('downloads/icon.png').toString('base64'),data:JSON.stringify(data).replaceAll('<','\\u003c')+';'}
 mkdirSync(dir+'/'+client,{recursive:true})
 save(dir+'/'+client+'/Syllabus.html',template.replace(/%%(\w+)%%/g,(_,k)=>values[k]))
}
