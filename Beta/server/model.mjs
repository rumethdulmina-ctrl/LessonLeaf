const releaseNotes=[{version:"0.17.3"},{version:"0.17.2"},{version:"0.17.1"},{version:"0.17.0"},{version:"0.16.0"},{version:"0.15.2"},{version:"0.15.1"},{version:"0.15.0"},{version:"0.14.1"},{version:"0.14.0"}]
const dashboardVersion=releaseNotes[0].version
const choices={
 theme:['light','dark','oled'],
 density:['comfortable','compact'],
 text:['normal','larger'],
 completed:['show','hide'],
 charts:['show','hide'],
 accent:['green','blue','purple','rose','amber','slate','custom'],
 custom:['#086b58'],
 typeface:['dm','system','serif','mono'],
 corners:['soft','square','round'],
 surface:['glass','plain'],
 motion:['smooth','reduce'],
 first:[-1,0,1,2,3],
 expand:['auto','all']
}
const initialSettings=Object.fromEntries(Object.entries(choices).map(([k,v])=>[k,v[0]]))
function validSettings(obj){
 return obj&&typeof obj==='object'&&Object.keys(obj).length===Object.keys(choices).length&&
 Object.entries(choices).every(([k,options])=>Object.hasOwn(obj,k)&&(k==='custom'?typeof obj[k]==='string'&&/^#[a-f0-9]{6}$/i.test(obj[k]):options.includes(obj[k])))
}

// Stable subject indexes. Combined Maths retains its two original sections.
const extraSubjects=['Biology','Agricultural Science','ICT','Engineering Technology','Biosystems Technology','Science for Technology','Accounting','Business Studies','Economics','Business Statistics','Geography','History','Political Science','Logic and Scientific Method','Communication and Media Studies','Sinhala','Tamil','English','Buddhist Civilisation','Art','Music','Dance','Drama and Theatre','Home Economics','French','Japanese','Islamic Civilisation','Christian Civilisation','Hindu Civilisation','General English','Other']
const streams={
 'Physical Science':[0,1,2,3],
 'Biological Science':[4,0,1],
 'Technology':[7,9,6],
 'Commerce':[10,11,12],
 'Arts':[14,15,16],
 'Custom':[6]
}
const baseProfile={rev:0,stream:'Physical Science',ids:[0,1,2,3]}
const validProfile=p=>p&&Object.hasOwn(streams,p.stream)&&Array.isArray(p.ids)&&p.ids.length>=1&&p.ids.length<=8&&p.ids.length===new Set(p.ids).size&&p.ids.every(id=>Number.isInteger(id)&&id>=0&&id<4+extraSubjects.length)

// Only parse well-known video URLs. Link metadata never includes tracking parameters.
function linkID(value){
 try{
  const s=String(value).replace(/^\[[^\]]*\]\((https?:\/\/[^\s)]+)\)$/,'$1')
  const u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s)
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port)return ''
  const host=u.hostname.replace(/^(www|m|music)\./,''),p=u.pathname.split('/')
  const id=host==='youtu.be'?p[1]:host==='youtube.com'?(p[1]==='watch'?u.searchParams.get('v'):['shorts','embed','live'].includes(p[1])?p[2]:''):''
  if(id&&/^[a-zA-Z0-9_-]{11}$/.test(id))return id
 }catch{}
 return ''
}

export {extraSubjects,baseProfile,initialSettings,validSettings,validProfile,dashboardVersion}
